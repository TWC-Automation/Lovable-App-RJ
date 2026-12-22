// Firebase Admin (server only), backed by Realtime Database + Cloud Storage.
//
// Shared project: other apps use the same RTDB instance and bucket, so EVERYTHING
// this app writes is namespaced:
//   RTDB:    /wwle/<collection>/<id>
//   Storage: wwle/<folder>/...
// Rules are never deployed from this app (the Admin SDK bypasses them).
//
// On Cloud Run the runtime service account is picked up automatically (ADC).
// Locally: `gcloud auth application-default login`, or USE_MEMORY_DB=1 for a
// throwaway in-memory store.
//
// Config comes from Secret Manager (FIREBASE_DATABASE_URL, FIREBASE_STORAGE_BUCKET),
// same as the other TWC apps, with env-var overrides for local runs.
import process from "node:process";
import { getApps, initializeApp, type App } from "firebase-admin/app";
import { createDb, type Db } from "./db";
import { DuplicateKeyError, MemoryStore, type Data, type DocStore, type StoreTx } from "./store";
import { getSecret } from "./secrets.server";

/** Everything this app owns lives under this prefix (RTDB path and bucket folder). */
export const APP_NAMESPACE = "wwle";

let appPromise: Promise<App> | undefined;

export function projectId(): string | undefined {
  return process.env.GOOGLE_CLOUD_PROJECT || process.env.GCLOUD_PROJECT || undefined;
}

export function adminApp(): Promise<App> {
  appPromise ??= (async () => {
    const [databaseURL, storageBucket] = await Promise.all([
      getSecret("FIREBASE_DATABASE_URL"),
      getSecret("FIREBASE_STORAGE_BUCKET"),
    ]);
    return getApps()[0] ?? initializeApp({ projectId: projectId(), databaseURL, storageBucket });
  })();
  appPromise.catch(() => (appPromise = undefined));
  return appPromise;
}

export async function adminBucket() {
  const { getStorage } = await import("firebase-admin/storage");
  return getStorage(await adminApp()).bucket();
}

/** Bucket path for a file this app owns, e.g. wwle/kpi-images/<path>. */
export const bucketPath = (objectPath: string) =>
  `${APP_NAMESPACE}/${objectPath.replace(/^\/+/, "")}`;

// RTDB keys cannot contain . $ # [ ] /. db.ts already percent-encodes ids
// (encodeURIComponent covers $ # [ ] /); only "." is left, so map it too.
// A literal "%2E" can never occur in an encoded id ("%" itself becomes "%25").
const toKey = (id: string) => id.replace(/\./g, "%2E");
const fromKey = (key: string) => key.replace(/%2E/g, ".");

/** Run one transaction at a time per process so read-then-write sequences stay
 *  consistent. Cloud Run is deployed with max-instances=1 for this reason. */
let chain: Promise<unknown> = Promise.resolve();
function serialize<T>(fn: () => Promise<T>): Promise<T> {
  const run = chain.then(fn, fn);
  chain = run.catch(() => undefined);
  return run;
}

/**
 * Each doc is stored as { j: "<json>" }. RTDB silently drops nulls and empty
 * arrays/objects and turns arrays into objects, so serializing the doc keeps it
 * byte-identical to what Firestore would have returned.
 */
class RtdbStore implements DocStore {
  private async ref(path: string) {
    const { getDatabase } = await import("firebase-admin/database");
    return getDatabase(await adminApp()).ref(`${APP_NAMESPACE}/${path}`);
  }

  async list(collection: string, fields?: string[]) {
    const snap = await (await this.ref(collection)).get();
    const val = (snap.val() ?? {}) as Record<string, { j?: string }>;
    return Object.entries(val).map(([key, v]) => {
      const data = JSON.parse(v.j ?? "{}") as Data;
      return {
        id: fromKey(key),
        data: fields?.length
          ? (Object.fromEntries(fields.filter((f) => f in data).map((f) => [f, data[f]])) as Data)
          : data,
      };
    });
  }

  runTransaction<T>(fn: (tx: StoreTx) => Promise<T>): Promise<T> {
    return serialize(async () => {
      const writes = new Map<string, string | null>(); // "<collection>/<key>" -> json | null
      const creates: { collection: string; id: string }[] = [];
      const tx: StoreTx = {
        list: (collection, fields) => this.list(collection, fields),
        create: (collection, id, data) => {
          creates.push({ collection, id });
          writes.set(`${collection}/${toKey(id)}`, JSON.stringify(data));
        },
        set: (collection, id, data) => {
          writes.set(`${collection}/${toKey(id)}`, JSON.stringify(data));
        },
        delete: (collection, id) => {
          writes.set(`${collection}/${toKey(id)}`, null);
        },
      };
      const result = await fn(tx);

      for (const c of creates) {
        const existing = await (await this.ref(`${c.collection}/${toKey(c.id)}`)).get();
        if (existing.exists()) throw new DuplicateKeyError(c.collection, c.id);
      }
      if (writes.size > 0) {
        const updates: Record<string, { j: string } | null> = {};
        for (const [path, json] of writes) updates[path] = json === null ? null : { j: json };
        // One multi-path update is atomic: all writes land or none do.
        await (await this.ref("")).update(updates);
      }
      return result;
    });
  }

  async putBlob(path: string, value: string) {
    await (await adminBucket())
      .file(bucketPath(path))
      .save(value, { contentType: "application/json", resumable: false });
  }
  async getBlob(path: string) {
    const [buf] = await (await adminBucket()).file(bucketPath(path)).download();
    return buf.toString("utf8");
  }
  async deleteBlob(path: string) {
    await (await adminBucket()).file(bucketPath(path)).delete({ ignoreNotFound: true });
  }
}

let db: Db | undefined;
/**
 * Full-access database handle. Callers must authorize first.
 * USE_MEMORY_DB=1 swaps in a throwaway in-memory store (local dev / tests only).
 */
export function adminDb(): Db {
  if (!db) {
    if (process.env.USE_MEMORY_DB === "1") {
      console.warn("[db] USE_MEMORY_DB=1: data lives in memory and is lost on restart");
      db = createDb(new MemoryStore());
      // Optional seed file: { "<table>": [row, ...], ... }
      const seedFile = process.env.MEMORY_DB_SEED;
      if (seedFile) {
        const memDb = db;
        void import("node:fs/promises").then(async ({ readFile }) => {
          const seed = JSON.parse(await readFile(seedFile, "utf8")) as Record<string, Data[]>;
          for (const [table, rows] of Object.entries(seed)) {
            const { error } = await memDb.from(table).insert(rows);
            if (error) console.error(`[db] seed ${table} failed`, error);
          }
          console.warn(`[db] seeded from ${seedFile}`);
        });
      }
    } else {
      db = createDb(new RtdbStore());
    }
  }
  return db;
}
