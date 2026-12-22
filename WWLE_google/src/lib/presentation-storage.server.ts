import { createHash, randomUUID } from "node:crypto";
import { adminBucket, adminDb, bucketPath } from "@/integrations/firebase/admin.server";
import { verifyRequestAuth } from "@/integrations/firebase/auth.server";
import { canonicalJson, presentationInputsSchema, presentationImages } from "./presentation-inputs";

import { snapshotEntriesToRows } from "./kpi-image-override";
import type { Initiative } from "./initiatives/model";

const MAX_BYTES = 30 * 1024 * 1024;
const reply = (message: string, status: number) =>
  new Response(message, { status, headers: { "Cache-Control": "no-store" } });

export function presentationFolder(inputs: unknown): string {
  const parsed = presentationInputsSchema.parse(inputs);
  if (parsed.archiveId) {
    return bucketPath(
      `presentations/${parsed.year}/Q${parsed.quarter}/archive-${parsed.archiveId}`,
    );
  }
  const hash = createHash("sha256").update(canonicalJson(parsed)).digest("hex");
  return bucketPath(`presentations/${parsed.year}/Q${parsed.quarter}/${hash}`);
}

async function boundedBody(request: Request): Promise<Uint8Array> {
  const reader = request.body?.getReader();
  if (!reader) throw new Error("Empty request");
  const chunks: Uint8Array[] = [];
  let size = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > MAX_BYTES) {
      await reader.cancel();
      throw new RangeError("Presentation exceeds the 30 MiB upload limit");
    }
    chunks.push(value);
  }
  return Buffer.concat(chunks);
}

export async function handlePresentation(request: Request): Promise<Response> {
  let user;
  try {
    user = await verifyRequestAuth(request);
  } catch {
    return reply("Unauthorized", 401);
  }

  let inputs: ReturnType<typeof presentationInputsSchema.parse>;
  let pdf: Buffer | undefined;
  let rendered: unknown;
  try {
    const bytes = await boundedBody(request);
    if (request.method === "POST") {
      inputs = presentationInputsSchema.parse(JSON.parse(Buffer.from(bytes).toString("utf8")));
    } else if (request.method === "PUT") {
      const form = await new Response(new Uint8Array(bytes), {
        headers: { "Content-Type": request.headers.get("content-type") ?? "" },
      }).formData();
      inputs = presentationInputsSchema.parse(JSON.parse(String(form.get("inputs"))));
      rendered = JSON.parse(String(form.get("rendered")));
      const file = form.get("pdf");
      if (!(file instanceof Blob) || file.type !== "application/pdf")
        return reply("Expected PDF", 415);
      pdf = Buffer.from(await file.arrayBuffer());
      if (pdf.subarray(0, 5).toString() !== "%PDF-") return reply("Invalid PDF", 400);
    } else return reply("Method not allowed", 405);
  } catch (error) {
    return reply(
      error instanceof RangeError ? error.message : "Invalid presentation inputs",
      error instanceof RangeError ? 413 : 400,
    );
  }

  try {
    if (inputs.archiveId) {
      const { data: archive, error } = await adminDb()
        .from("quarter_locks")
        .select("quarter, year, snapshot")
        .eq("id", inputs.archiveId)
        .maybeSingle();
      if (error) throw error;
      if (!archive) return reply("Archived quarter not found", 410);
      const snapshot = archive.snapshot as {
        initiatives?: Initiative[];
        kpiImages?: unknown;
      } | null;
      if (
        archive.quarter !== inputs.quarter ||
        archive.year !== inputs.year ||
        !Array.isArray(snapshot?.initiatives) ||
        canonicalJson(snapshot.initiatives) !== canonicalJson(inputs.initiatives) ||
        canonicalJson(
          presentationImages(snapshot.initiatives, snapshotEntriesToRows(snapshot.kpiImages) ?? []),
        ) !== canonicalJson(inputs.kpiImages)
      ) {
        return reply("Presentation inputs do not match the archived quarter", 409);
      }
    }
    const bucket = await adminBucket();
    const folder = presentationFolder(inputs);
    const snapshot = bucket.file(`${folder}/inputs.json`);
    let copiedFrom: string | undefined;
    const readSaved = async (sourceFolder = folder): Promise<Response | null> => {
      let bytes: Buffer;
      try {
        [bytes] = await bucket.file(`${sourceFolder}/inputs.json`).download();
      } catch (error) {
        if ((error as { code?: number }).code === 404) return null;
        throw error;
      }
      const saved = JSON.parse(bytes.toString("utf8")) as { pdfFile: string; rendered?: unknown };
      if (!/^[a-f0-9-]{36}\.pdf$/.test(saved.pdfFile))
        throw new Error("Invalid stored PDF reference");
      const [content] = await bucket.file(`${sourceFolder}/${saved.pdfFile}`).download();
      if (sourceFolder !== folder) {
        rendered = saved.rendered;
        copiedFrom = sourceFolder;
      }
      return new Response(new Uint8Array(content), {
        headers: {
          "Content-Type": "application/pdf",
          "Cache-Control": "no-store",
          "Content-Disposition": `attachment; filename="TWC-WW-LE-Update-Q${inputs.quarter}-${inputs.year}.pdf"`,
        },
      });
    };
    const existing = await readSaved();
    if (existing) return existing;
    if (inputs.archiveId) {
      // Pin an already exported matching PDF without rendering it again.
      const { archiveId: _archiveId, ...versionedInputs } = inputs;
      const previous = await readSaved(presentationFolder(versionedInputs));
      if (previous) pdf = Buffer.from(await previous.arrayBuffer());
    }
    if (!pdf) return reply("No saved presentation", 404);

    // Publish inputs.json last: readers only see complete PDF/input pairs.
    // A first-writer precondition also protects against simultaneous exports.
    const pdfFile = `${randomUUID()}.pdf`;
    const target = bucket.file(`${folder}/${pdfFile}`);
    await target.save(pdf, {
      contentType: "application/pdf",
      resumable: false,
      preconditionOpts: { ifGenerationMatch: 0 },
    });
    try {
      await snapshot.save(
        JSON.stringify({
          inputs,
          rendered,
          pdfFile,
          ...(copiedFrom ? { copiedFrom } : {}),
          generatedAt: new Date().toISOString(),
          generatedBy: user.userId,
        }),
        {
          contentType: "application/json",
          resumable: false,
          preconditionOpts: { ifGenerationMatch: 0 },
        },
      );
    } catch (error) {
      if ((error as { code?: number }).code !== 412) throw error;
      await target.delete({ ignoreNotFound: true });
    }
    const saved = await readSaved();
    if (!saved) throw new Error("Presentation was not saved");
    return saved;
  } catch (error) {
    console.error("[presentations]", error);
    return reply("Could not access presentation storage. Please retry.", 500);
  }
}
