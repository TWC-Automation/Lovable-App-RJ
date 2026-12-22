import { beforeEach, describe, expect, it, vi } from "vitest";

const fake = vi.hoisted(() => ({
  objects: new Map<string, Buffer>(),
  auth: vi.fn(),
  bucket: vi.fn(),
  failSnapshot: false,
  archive: vi.fn(),
}));
vi.mock("@/integrations/firebase/auth.server", () => ({ verifyRequestAuth: fake.auth }));
vi.mock("@/integrations/firebase/admin.server", () => ({
  bucketPath: (path: string) => `wwle/${path}`,
  adminBucket: fake.bucket,
  adminDb: () => ({
    from: () => {
      const query = { select: () => query, eq: () => query, maybeSingle: fake.archive };
      return query;
    },
  }),
}));
import { handlePresentation, presentationFolder } from "../presentation-storage.server";

const inputs = {
  quarter: 2,
  year: 2027,
  templateVersion: "1",
  includeSummaries: true,
  initiatives: [{ slug: "near-miss", title: "Report near misses", kpis: [] }],
  kpiImages: [],
};
const lookup = (value: unknown = inputs) =>
  new Request("http://localhost/api/presentations", {
    method: "POST",
    body: JSON.stringify(value),
  });
function upload(
  value: unknown = inputs,
  content = "%PDF-1.7\noriginal",
  rendered = { summaries: { Safety: "summary" } },
) {
  const body = new FormData();
  body.set("inputs", JSON.stringify(value));
  body.set("rendered", JSON.stringify(rendered));
  body.set("pdf", new Blob([content], { type: "application/pdf" }), "presentation.pdf");
  return new Request("http://localhost/api/presentations", { method: "PUT", body });
}

beforeEach(() => {
  vi.clearAllMocks();
  fake.objects.clear();
  fake.failSnapshot = false;
  fake.archive.mockResolvedValue({
    data: {
      quarter: inputs.quarter,
      year: inputs.year,
      snapshot: { initiatives: inputs.initiatives, kpiImages: [] },
    },
    error: null,
  });
  fake.auth.mockResolvedValue({ userId: "member:test" });
  fake.bucket.mockResolvedValue({
    file: (path: string) => ({
      download: async () => {
        if (!fake.objects.has(path)) throw { code: 404 };
        return [fake.objects.get(path)];
      },
      save: async (
        content: Buffer | string,
        options: { preconditionOpts?: { ifGenerationMatch: number } },
      ) => {
        if (path.endsWith("/inputs.json") && fake.failSnapshot) throw { code: 503 };
        if (options.preconditionOpts?.ifGenerationMatch === 0 && fake.objects.has(path))
          throw { code: 412 };
        fake.objects.set(path, Buffer.from(content));
      },
      delete: async () => {
        fake.objects.delete(path);
      },
    }),
  });
});

describe("quarter presentation storage", () => {
  it("rejects unsigned requests before reading storage", async () => {
    fake.auth.mockRejectedValue(new Error("Unauthorized"));
    expect((await handlePresentation(lookup())).status).toBe(401);
    expect(fake.bucket).not.toHaveBeenCalled();
  });
  it("validates quarter/path inputs and PDF content", async () => {
    expect((await handlePresentation(lookup({ ...inputs, quarter: 5 }))).status).toBe(400);
    expect((await handlePresentation(lookup({ ...inputs, year: "../2027" }))).status).toBe(400);
    expect((await handlePresentation(upload(inputs, "not a PDF"))).status).toBe(400);
    expect(fake.objects.size).toBe(0);
  });
  it("stores inputs and generated output under the quarter and reuses identical PDF bytes", async () => {
    expect((await handlePresentation(lookup())).status).toBe(404);
    const first = await handlePresentation(upload());
    expect(first.status).toBe(200);
    expect(await first.text()).toBe("%PDF-1.7\noriginal");
    const folder = presentationFolder(inputs);
    expect(folder).toMatch(/^wwle\/presentations\/2027\/Q2\/[a-f0-9]{64}$/);
    const snapshot = JSON.parse(fake.objects.get(`${folder}/inputs.json`)!.toString());
    expect(snapshot.inputs).toEqual(inputs);
    expect(snapshot.rendered.summaries.Safety).toBe("summary");
    expect(snapshot.generatedBy).toBe("member:test");
    expect((await handlePresentation(lookup())).headers.get("Content-Type")).toBe(
      "application/pdf",
    );
    expect(await (await handlePresentation(upload(inputs, "%PDF-1.7\nreplacement"))).text()).toBe(
      "%PDF-1.7\noriginal",
    );
    expect(fake.objects.size).toBe(2);
  });
  it("creates different versions for content, quarter, chart, settings and template changes", () => {
    const base = presentationFolder(inputs);
    for (const change of [
      { quarter: 1 },
      { year: 2028 },
      { templateVersion: "2" },
      { includeSummaries: false },
      { initiatives: [{ title: "Changed" }] },
      {
        kpiImages: [
          {
            initiative_slug: "near-miss",
            kpi_id: "kpi",
            original_url: "new.png",
            stylized_url: null,
            selected: "original",
          },
        ],
      },
    ])
      expect(presentationFolder({ ...inputs, ...change })).not.toBe(base);
    const reordered = Object.fromEntries(Object.entries(inputs).reverse());
    expect(presentationFolder(reordered)).toBe(base);
  });
  it("keeps PDF and inputs paired during simultaneous first exports", async () => {
    const responses = await Promise.all([
      handlePresentation(upload(inputs, "%PDF-1.7\none", { summaries: { Safety: "one" } })),
      handlePresentation(upload(inputs, "%PDF-1.7\ntwo", { summaries: { Safety: "two" } })),
    ]);
    const texts = await Promise.all(responses.map((r) => r.text()));
    expect(texts[0]).toBe(texts[1]);
    const snapshot = JSON.parse(
      fake.objects.get(`${presentationFolder(inputs)}/inputs.json`)!.toString(),
    );
    expect(texts[0]).toBe(`%PDF-1.7\n${snapshot.rendered.summaries.Safety}`);
    expect(fake.objects.size).toBe(2);
  });
  it("does not advertise a partial upload as a cached export", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => undefined);
    fake.failSnapshot = true;
    expect((await handlePresentation(upload())).status).toBe(500);
    expect((await handlePresentation(lookup())).status).toBe(404);
    log.mockRestore();
  });
  it("rejects oversized requests", async () => {
    const request = new Request("http://localhost/api/presentations", {
      method: "POST",
      body: "x".repeat(30 * 1024 * 1024 + 1),
    });
    expect((await handlePresentation(request)).status).toBe(413);
    expect(fake.bucket).not.toHaveBeenCalled();
  });
});

const archiveId = "785d3c75-06de-4a4f-b486-93254bfd5a65";
describe("fixed archived presentations", () => {
  it("pins a matching previously saved PDF without generation and keeps it across template changes", async () => {
    await handlePresentation(upload());
    const archived = { ...inputs, archiveId };
    expect(await (await handlePresentation(lookup(archived))).text()).toBe("%PDF-1.7\noriginal");
    const folder = presentationFolder(archived);
    expect(folder).toBe(`wwle/presentations/2027/Q2/archive-${archiveId}`);
    const snapshot = JSON.parse(fake.objects.get(`${folder}/inputs.json`)!.toString());
    expect(snapshot.copiedFrom).toBe(presentationFolder(inputs));
    expect(snapshot.rendered.summaries.Safety).toBe("summary");
    expect(
      await (await handlePresentation(lookup({ ...archived, templateVersion: "99" }))).text(),
    ).toBe("%PDF-1.7\noriginal");
    expect(fake.objects.size).toBe(4);
  });
  it("saves a missing older archive once and never replaces its PDF", async () => {
    const archived = { ...inputs, archiveId };
    expect((await handlePresentation(lookup(archived))).status).toBe(404);
    await handlePresentation(upload(archived));
    expect(await (await handlePresentation(upload(archived, "%PDF-1.7\nnew"))).text()).toBe(
      "%PDF-1.7\noriginal",
    );
    expect(fake.objects.size).toBe(2);
  });
  it("does not substitute live data or another quarter for the archived snapshot", async () => {
    expect((await handlePresentation(lookup({ ...inputs, archiveId, quarter: 1 }))).status).toBe(
      409,
    );
    expect(
      (
        await handlePresentation(
          upload({ ...inputs, archiveId, initiatives: [{ title: "Live Q2 edit" }] }),
        )
      ).status,
    ).toBe(409);
    expect(
      (
        await handlePresentation(
          lookup({
            ...inputs,
            archiveId,
            kpiImages: [
              {
                initiative_slug: "near-miss",
                kpi_id: "kpi",
                original_url: "live.png",
                stylized_url: null,
                selected: "original",
              },
            ],
          }),
        )
      ).status,
    ).toBe(409);
    expect(fake.objects.size).toBe(0);
  });
  it("reports a missing/reverted archive as gone, not as permission to generate", async () => {
    fake.archive.mockResolvedValueOnce({ data: null, error: null });
    expect((await handlePresentation(lookup({ ...inputs, archiveId }))).status).toBe(410);
    expect(fake.bucket).not.toHaveBeenCalled();
  });
});
