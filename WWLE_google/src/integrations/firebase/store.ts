// Storage-engine interface behind the query layer in db.server.ts.
// Firestore implements it in production; MemoryStore implements it for tests.

export type Data = Record<string, unknown>;
export interface StoredDoc {
  id: string;
  data: Data;
}

export interface StoreTx {
  /** All docs in a collection (optionally projected to some fields). Reads must come before writes. */
  list(collection: string, fields?: string[]): Promise<StoredDoc[]>;
  /** Fails with DuplicateKeyError if the doc already exists. */
  create(collection: string, id: string, data: Data): void;
  set(collection: string, id: string, data: Data): void;
  delete(collection: string, id: string): void;
}

export interface DocStore {
  list(collection: string, fields?: string[]): Promise<StoredDoc[]>;
  runTransaction<T>(fn: (tx: StoreTx) => Promise<T>): Promise<T>;
  /** Large-value sidecar (Cloud Storage in production). */
  putBlob(path: string, value: string): Promise<void>;
  getBlob(path: string): Promise<string>;
  deleteBlob(path: string): Promise<void>;
}

export class DuplicateKeyError extends Error {
  code = "23505";
  constructor(collection: string, id: string) {
    super(`duplicate key value violates unique constraint (${collection}/${id})`);
  }
}

/** In-memory store with the same semantics. Used by unit tests and local experiments. */
export class MemoryStore implements DocStore {
  collections = new Map<string, Map<string, Data>>();
  blobs = new Map<string, string>();

  private col(name: string) {
    let c = this.collections.get(name);
    if (!c) this.collections.set(name, (c = new Map()));
    return c;
  }

  async list(collection: string, fields?: string[]): Promise<StoredDoc[]> {
    return [...this.col(collection)].map(([id, data]) => ({
      id,
      data: structuredClone(
        fields
          ? Object.fromEntries(fields.filter((f) => f in data).map((f) => [f, data[f]]))
          : data,
      ),
    }));
  }

  async runTransaction<T>(fn: (tx: StoreTx) => Promise<T>): Promise<T> {
    const writes: (() => void)[] = [];
    const created = new Set<string>();
    const tx: StoreTx = {
      list: (c, f) => this.list(c, f),
      create: (c, id, data) => {
        const key = `${c}/${id}`;
        if (this.col(c).has(id) || created.has(key)) throw new DuplicateKeyError(c, id);
        created.add(key);
        writes.push(() => this.col(c).set(id, structuredClone(data)));
      },
      set: (c, id, data) => writes.push(() => this.col(c).set(id, structuredClone(data))),
      delete: (c, id) => writes.push(() => void this.col(c).delete(id)),
    };
    const result = await fn(tx);
    writes.forEach((w) => w());
    return result;
  }

  async putBlob(path: string, value: string) {
    this.blobs.set(path, value);
  }
  async getBlob(path: string) {
    const v = this.blobs.get(path);
    if (v === undefined) throw new Error(`blob not found: ${path}`);
    return v;
  }
  async deleteBlob(path: string) {
    this.blobs.delete(path);
  }
}
