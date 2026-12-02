import type { KV } from '../core/storage';

export const PROGRESS_KEY = 'zgyk.progress.v1';

export interface ProgressData {
  /** 最近一次所在关卡（0 起） */
  current: number;
  /** 已解锁的最大关卡下标（0 起） */
  unlocked: number;
  /** 已通关的关卡 id */
  cleared: string[];
}

/** 关卡进度：解锁、通关记录、当前关，读写都容错（存储坏了就从头开始）。 */
export class Progress {
  private data: ProgressData;

  constructor(
    private readonly kv: KV,
    private readonly levelIds: readonly string[],
  ) {
    this.data = this.load();
  }

  private load(): ProgressData {
    const fresh: ProgressData = { current: 0, unlocked: 0, cleared: [] };
    let raw: string | null = null;
    try {
      raw = this.kv.get(PROGRESS_KEY);
    } catch {
      return fresh;
    }
    if (!raw) return fresh;
    try {
      const d = JSON.parse(raw) as Partial<ProgressData>;
      const max = this.levelIds.length - 1;
      const int = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? Math.floor(v) : 0);
      const unlocked = Math.min(Math.max(int(d.unlocked), 0), max);
      const current = Math.min(Math.max(int(d.current), 0), unlocked);
      const cleared = Array.isArray(d.cleared)
        ? d.cleared.filter((id): id is string => typeof id === 'string' && this.levelIds.includes(id))
        : [];
      return { current, unlocked, cleared };
    } catch {
      return fresh;
    }
  }

  private save(): void {
    try {
      this.kv.set(PROGRESS_KEY, JSON.stringify(this.data));
    } catch {
      // 存储失败不影响游戏
    }
  }

  get current(): number {
    return this.data.current;
  }
  get unlocked(): number {
    return this.data.unlocked;
  }
  get count(): number {
    return this.levelIds.length;
  }

  isUnlocked(i: number): boolean {
    return i >= 0 && i <= this.data.unlocked;
  }

  isCleared(i: number): boolean {
    return this.data.cleared.includes(this.levelIds[i]);
  }

  get clearedCount(): number {
    return this.data.cleared.length;
  }

  setCurrent(i: number): void {
    if (!this.isUnlocked(i)) return;
    this.data.current = i;
    this.save();
  }

  /** 通关第 i 关：记录并解锁下一关 */
  markCleared(i: number): void {
    const id = this.levelIds[i];
    if (id === undefined) return;
    if (!this.data.cleared.includes(id)) this.data.cleared.push(id);
    this.data.unlocked = Math.max(this.data.unlocked, Math.min(i + 1, this.levelIds.length - 1));
    this.save();
  }

  reset(): void {
    this.data = { current: 0, unlocked: 0, cleared: [] };
    this.save();
  }
}
