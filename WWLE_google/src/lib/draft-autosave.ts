import type { DraftRecord } from "./initiative-drafts";

/** Debounce writes, but never mark a newer edit saved by an older response. */
export class DraftAutosave {
  private dirty = new Map<string, DraftRecord>();
  private timers = new Map<string, ReturnType<typeof setTimeout>>();
  private running = new Map<string, Promise<void>>();
  private ids = new Map<string, string>();
  error: Error | null = null;
  constructor(
    private callbacks: {
      save: (record: DraftRecord) => Promise<{ id: string }>;
      saved: (record: DraftRecord, id: string) => void;
      changed: () => void;
      failed: (error: Error) => void;
    },
    private delay = 900,
  ) {}
  get pending() {
    return this.dirty.size > 0;
  }
  queue(record: DraftRecord) {
    const key = record.draft.id;
    this.dirty.set(key, record);
    this.error = null;
    clearTimeout(this.timers.get(key));
    this.timers.set(
      key,
      setTimeout(() => {
        this.timers.delete(key);
        void this.flushKey(key).catch(() => undefined);
      }, this.delay),
    );
    this.callbacks.changed();
  }
  async save(record: DraftRecord) {
    this.queue(record);
    clearTimeout(this.timers.get(record.draft.id));
    this.timers.delete(record.draft.id);
    await this.flushKey(record.draft.id);
  }
  private async flushKey(key: string): Promise<void> {
    const running = this.running.get(key);
    if (running) {
      await running;
      return this.flushKey(key);
    }
    const record = this.dirty.get(key);
    if (!record) return;
    const task = Promise.resolve().then(async () => {
      try {
        const result = await this.callbacks.save({
          ...record,
          id: record.id || this.ids.get(key) || "",
        });
        this.ids.set(key, result.id);
        if (this.dirty.get(key) === record) this.dirty.delete(key);
        if (!this.pending) this.error = null;
        this.callbacks.saved(record, result.id);
      } catch (reason) {
        this.error = reason instanceof Error ? reason : new Error("Could not save the draft.");
        this.callbacks.failed(this.error);
        throw this.error;
      } finally {
        this.running.delete(key);
        this.callbacks.changed();
      }
    });
    this.running.set(key, task);
    await task;
    if (this.dirty.has(key)) await this.flushKey(key);
  }
  async flush() {
    for (const timer of this.timers.values()) clearTimeout(timer);
    this.timers.clear();
    // One at a time, in the order they were queued: the server numbers drafts by creation
    // time, so saving new drafts in parallel could shuffle them.
    for (const key of [...this.dirty.keys()]) await this.flushKey(key);
  }
  async discard(record: DraftRecord) {
    const key = record.draft.id;
    clearTimeout(this.timers.get(key));
    this.timers.delete(key);
    this.dirty.delete(key);
    await this.running.get(key)?.catch(() => undefined);
    this.callbacks.changed();
    return record.id || this.ids.get(key);
  }
  dispose() {
    for (const timer of this.timers.values()) clearTimeout(timer);
    this.timers.clear();
    this.dirty.clear();
  }
}
