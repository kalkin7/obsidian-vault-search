import { afterEach, describe, expect, it, vi } from "vitest";
import { VaultEventQueue } from "../../src/vault-event-queue";

afterEach(() => vi.useRealTimers());

describe("VaultEventQueue", () => {
  it("coalesces changes and preserves a rejected batch", async () => {
    vi.useFakeTimers();
    let accept = false;
    const calls: string[][] = [];
    const queue = new VaultEventQueue(() => 100, async changed => {
      calls.push(changed); return accept;
    });
    queue.markChanged("a.md");
    queue.markChanged("a.md");
    await vi.advanceTimersByTimeAsync(100);
    expect(calls).toEqual([["a.md"]]);
    accept = true;
    await vi.advanceTimersByTimeAsync(100);
    expect(calls).toEqual([["a.md"], ["a.md"]]);
    queue.clear();
  });

  it("limits batches", async () => {
    const batches: string[][] = [];
    const queue = new VaultEventQueue(() => 100, async changed => {
      batches.push(changed); return true;
    }, 2);
    queue.markChanged("a.md"); queue.markChanged("b.md"); queue.markChanged("c.md");
    await queue.flush(); await queue.flush();
    expect(batches.flat().sort()).toEqual(["a.md", "b.md", "c.md"]);
    queue.clear();
  });

  it("dispose stops retry timers and failed delete never clobbers re-created file", async () => {
    vi.useFakeTimers();
    let rejectFlush!: () => void;
    const seen: Array<{ changed: string[]; deleted: string[] }> = [];
    const queue = new VaultEventQueue(() => 100, (changed, deleted) => {
      seen.push({ changed, deleted });
      if (seen.length === 1) {
        return new Promise<boolean>((_, rej) => {
          rejectFlush = rej;
        });
      }
      return Promise.resolve(true);
    });
    queue.markDeleted("note.md");
    const first = queue.flush();
    queue.markChanged("note.md");
    rejectFlush();
    await first;
    await vi.advanceTimersByTimeAsync(100);
    expect(seen[1]).toEqual({ changed: ["note.md"], deleted: [] });

    // clear() resets pending items but keeps the queue usable (used at startup).
    queue.clear();
    queue.markChanged("after-clear.md");
    await vi.advanceTimersByTimeAsync(100);
    expect(seen[2]).toEqual({ changed: ["after-clear.md"], deleted: [] });

    // dispose() permanently disables the queue (used on unload).
    queue.dispose();
    queue.markChanged("after.md");
    await vi.advanceTimersByTimeAsync(5000);
    expect(seen).toHaveLength(3);
  });
});
