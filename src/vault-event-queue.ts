export class VaultEventQueue {
  private changed = new Set<string>();
  private deleted = new Set<string>();
  private timer: ReturnType<typeof setTimeout> | null = null;
  private flushing = false;
  private disposed = false;
  private consecutiveFailures = 0;

  constructor(
    private readonly debounceMs: () => number,
    private readonly flushCallback: (changed: string[], deleted: string[]) => Promise<boolean>,
    private readonly maxBatchSize = 200
  ) {}

  markChanged(path: string): void {
    if (this.disposed || !path.toLowerCase().endsWith(".md")) return;
    this.deleted.delete(path);
    this.changed.add(path);
    this.schedule();
  }

  markDeleted(path: string): void {
    if (this.disposed || !path.toLowerCase().endsWith(".md")) return;
    this.changed.delete(path);
    this.deleted.add(path);
    this.schedule();
  }

  async flush(): Promise<void> {
    if (this.disposed || this.flushing) return;
    if (this.timer) clearTimeout(this.timer);
    this.timer = null;
    if (this.changed.size === 0 && this.deleted.size === 0) return;
    this.flushing = true;

    const changed = [...this.changed].slice(0, this.maxBatchSize);
    const remaining = Math.max(0, this.maxBatchSize - changed.length);
    const deleted = [...this.deleted].slice(0, remaining);
    for (const path of changed) this.changed.delete(path);
    for (const path of deleted) this.deleted.delete(path);

    const requeue = () => {
      if (this.disposed) return;
      for (const path of changed) {
        if (!this.deleted.has(path)) this.changed.add(path);
      }
      for (const path of deleted) {
        if (!this.changed.has(path)) this.deleted.add(path);
      }
      this.consecutiveFailures += 1;
    };

    try {
      const accepted = await this.flushCallback(changed, deleted);
      if (!accepted) {
        requeue();
      } else {
        this.consecutiveFailures = 0;
      }
    } catch {
      requeue();
    } finally {
      this.flushing = false;
      if (!this.disposed && (this.changed.size || this.deleted.size)) {
        this.schedule();
      }
    }
  }

  clear(): void {
    if (this.timer) clearTimeout(this.timer);
    this.timer = null;
    this.changed.clear();
    this.deleted.clear();
    this.consecutiveFailures = 0;
  }

  dispose(): void {
    this.disposed = true;
    this.clear();
  }

  private schedule(): void {
    if (this.disposed) return;
    if (this.timer) clearTimeout(this.timer);
    const base = Math.max(100, this.debounceMs());
    const delay =
      this.consecutiveFailures > 1
        ? Math.min(30_000, base * 2 ** Math.min(this.consecutiveFailures - 1, 5))
        : base;
    this.timer = setTimeout(() => void this.flush(), delay);
  }
}
