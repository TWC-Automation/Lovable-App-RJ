/**
 * Upload existing chart images / Builder photos from the old app into Cloud
 * Storage, at the same relative paths the database rows point to.
 *
 * Put the downloaded files in a folder laid out like the old buckets:
 *   ./old-files/kpi-images/<slug>/<kpiId>/original-123.png
 *   ./old-files/initiative-intake/intake/<userId>/...png
 *
 *   GOOGLE_CLOUD_PROJECT=<project> FIREBASE_STORAGE_BUCKET=<bucket> \
 *     npx tsx scripts/upload-files.ts ./old-files
 *
 * Each file gets a Firebase download token so the app can display it.
 */
import { randomUUID } from "node:crypto";
import { readdirSync, statSync } from "node:fs";
import { join, relative, sep } from "node:path";
import process from "node:process";
import { adminBucket, bucketPath } from "../src/integrations/firebase/admin.server";

const FOLDERS = ["kpi-images", "initiative-intake"];
const TYPES: Record<string, string> = {
  png: "image/png",
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  webp: "image/webp",
  svg: "image/svg+xml",
};

function walk(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const full = join(dir, name);
    return statSync(full).isDirectory() ? walk(full) : [full];
  });
}

async function main() {
  const root = process.argv[2];
  if (!root) throw new Error("usage: tsx scripts/upload-files.ts <folder>");
  const bucket = await adminBucket();
  let count = 0;
  for (const folder of FOLDERS) {
    const base = join(root, folder);
    let files: string[] = [];
    try {
      files = walk(base);
    } catch {
      console.log(`skip  ${folder}/ (not found under ${root})`);
      continue;
    }
    for (const file of files) {
      const rel = relative(base, file).split(sep).join("/");
      const ext = rel.split(".").pop()?.toLowerCase() ?? "";
      await bucket.upload(file, {
        destination: bucketPath(`${folder}/${rel}`),
        resumable: false,
        metadata: {
          contentType: TYPES[ext] ?? "application/octet-stream",
          metadata: { firebaseStorageDownloadTokens: randomUUID() },
        },
      });
      count++;
      console.log(`ok    ${folder}/${rel}`);
    }
  }
  console.log(`Uploaded ${count} files to gs://${bucket.name}`);
}

main().then(
  () => process.exit(0),
  (e) => {
    console.error(e instanceof Error ? e.message : e);
    process.exit(1);
  },
);
