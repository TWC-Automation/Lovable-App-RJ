import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { DraftAutosave } from "../draft-autosave";
import type { DraftRecord } from "../initiative-drafts";
const record = (title: string) =>
  ({ id: "saved-id", draft: { id: "draft-id", title: { text: title } } }) as DraftRecord;
beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

it("marks keystrokes unsaved immediately and debounces to the latest value", async () => {
  const save = vi.fn().mockResolvedValue({ id: "saved-id" });
  const queue = new DraftAutosave({ save, saved: vi.fn(), changed: vi.fn(), failed: vi.fn() });
  queue.queue(record("first"));
  queue.queue(record("latest"));
  expect(queue.pending).toBe(true);
  expect(save).not.toHaveBeenCalled();
  await vi.advanceTimersByTimeAsync(900);
  expect(save).toHaveBeenCalledOnce();
  expect(save.mock.calls[0][0].draft.title.text).toBe("latest");
  expect(queue.pending).toBe(false);
});
it("does not let an old response mark new edits saved or write out of order", async () => {
  let finish!: (value: { id: string }) => void;
  const save = vi
    .fn()
    .mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          finish = resolve;
        }),
    )
    .mockResolvedValue({ id: "saved-id" });
  const queue = new DraftAutosave({ save, saved: vi.fn(), changed: vi.fn(), failed: vi.fn() });
  queue.queue(record("old"));
  await vi.advanceTimersByTimeAsync(900);
  queue.queue(record("new"));
  await vi.advanceTimersByTimeAsync(900);
  expect(save).toHaveBeenCalledOnce();
  expect(queue.pending).toBe(true);
  finish({ id: "saved-id" });
  await vi.runAllTimersAsync();
  expect(save).toHaveBeenCalledTimes(2);
  expect(save.mock.calls[1][0].draft.title.text).toBe("new");
  expect(queue.pending).toBe(false);
});
it("retains failed edits for retry and cancels discarded drafts' delayed writes", async () => {
  const save = vi
    .fn()
    .mockRejectedValueOnce(new Error("offline"))
    .mockResolvedValue({ id: "saved-id" });
  const queue = new DraftAutosave({ save, saved: vi.fn(), changed: vi.fn(), failed: vi.fn() });
  await expect(queue.save(record("keep"))).rejects.toThrow("offline");
  expect(queue.pending).toBe(true);
  await queue.flush();
  expect(queue.pending).toBe(false);
  queue.queue(record("discard"));
  await queue.discard(record("discard"));
  await vi.runAllTimersAsync();
  expect(save).toHaveBeenCalledTimes(2);
});
it("reuses the created ID when edits arrive during the initial save", async () => {
  let finish!: (value: { id: string }) => void;
  const save = vi
    .fn()
    .mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          finish = resolve;
        }),
    )
    .mockResolvedValue({ id: "created-id" });
  const queue = new DraftAutosave({ save, saved: vi.fn(), changed: vi.fn(), failed: vi.fn() });
  const pending = queue.save({ ...record("new"), id: "" });
  await Promise.resolve();
  queue.queue({ ...record("newer"), id: "" });
  finish({ id: "created-id" });
  await pending;
  expect(save.mock.calls[1][0].id).toBe("created-id");
  queue.dispose();
});
