/**
 * 由游戏循环驱动的计时器（毫秒）。不用 setTimeout，
 * 这样关卡重开/切场景时可以一次性清空，单测里也能手动推进时间。
 */
export class Timers {
  private items: { id: number; left: number; fn: () => void }[] = [];
  private seq = 0;

  after(ms: number, fn: () => void): number {
    const id = ++this.seq;
    this.items.push({ id, left: ms, fn });
    return id;
  }

  cancel(id: number | undefined): void {
    if (id === undefined) return;
    this.items = this.items.filter((t) => t.id !== id);
  }

  clear(): void {
    this.items = [];
  }

  get size(): number {
    return this.items.length;
  }

  update(dtMs: number): void {
    const due: { fn: () => void }[] = [];
    for (const t of this.items) {
      t.left -= dtMs;
      if (t.left <= 0) due.push(t);
    }
    if (due.length === 0) return;
    this.items = this.items.filter((t) => t.left > 0);
    for (const t of due) t.fn();
  }
}
