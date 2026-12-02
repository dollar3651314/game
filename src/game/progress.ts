import type { KV } from '../core/storage';

/** 存档键（沿用 v1 键名；数据里用 v 字段区分版本） */
export const PROGRESS_KEY = 'zgyk.progress.v1';

/**
 * 存档格式 v2：以关卡 id 为准，同时冗余存下标（兼容旧版本/便于排查）。
 * 读取时优先用 id 解析，所以以后插入、调整关卡顺序不会让玩家的进度错位。
 */
export interface ProgressSaveV2 {
  v: 2;
  current: number;
  currentId: string;
  unlocked: number;
  unlockedId: string;
  cleared: string[];
}

/** 关卡进度：解锁、通关记录、当前关，读写都容错（存储坏了就从头开始）。 */
export class Progress {
  private currentId: string;
  /** 显式解锁到的关卡 id（与「已通关的下一关」取较远者） */
  private unlockedId: string;
  private cleared: string[];

  constructor(
    private readonly kv: KV,
    private readonly levelIds: readonly string[],
  ) {
    this.currentId = levelIds[0];
    this.unlockedId = levelIds[0];
    this.cleared = [];
    this.load();
  }

  private idx(id: string | undefined): number {
    return id === undefined ? -1 : this.levelIds.indexOf(id);
  }

  private load(): void {
    let raw: string | null = null;
    try {
      raw = this.kv.get(PROGRESS_KEY);
    } catch {
      return;
    }
    if (!raw) return;
    let d: Record<string, unknown>;
    try {
      d = JSON.parse(raw) as Record<string, unknown>;
    } catch {
      return;
    }
    if (!d || typeof d !== 'object') return;
    const max = this.levelIds.length - 1;
    const int = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? Math.floor(v) : 0);
    const byIndex = (v: unknown) => this.levelIds[Math.min(Math.max(int(v), 0), max)];
    const str = (v: unknown) => (typeof v === 'string' ? v : undefined);
    this.cleared = Array.isArray(d.cleared)
      ? d.cleared.filter((id): id is string => typeof id === 'string' && this.levelIds.includes(id))
      : [];
    // v2 用 id；id 不存在（关卡被删）或 v1 旧档时退回下标
    const unlockedId = d.v === 2 && this.idx(str(d.unlockedId)) >= 0 ? (d.unlockedId as string) : byIndex(d.unlocked);
    this.unlockedId = unlockedId;
    const currentId = d.v === 2 && this.idx(str(d.currentId)) >= 0 ? (d.currentId as string) : byIndex(d.current);
    this.currentId = this.idx(currentId) <= this.unlocked ? currentId : this.levelIds[this.unlocked];
  }

  private save(): void {
    const data: ProgressSaveV2 = {
      v: 2,
      current: this.current,
      currentId: this.currentId,
      unlocked: this.unlocked,
      unlockedId: this.levelIds[this.unlocked],
      cleared: this.cleared,
    };
    try {
      this.kv.set(PROGRESS_KEY, JSON.stringify(data));
    } catch {
      // 存储失败不影响游戏
    }
  }

  get current(): number {
    return Math.max(0, this.idx(this.currentId));
  }

  /** 已解锁的最大关卡下标：显式解锁点 与 已通关关卡的下一关 取最远 */
  get unlocked(): number {
    const max = this.levelIds.length - 1;
    let u = Math.max(0, this.idx(this.unlockedId));
    for (const id of this.cleared) u = Math.max(u, Math.min(this.idx(id) + 1, max));
    return u;
  }

  get count(): number {
    return this.levelIds.length;
  }

  isUnlocked(i: number): boolean {
    return i >= 0 && i <= this.unlocked;
  }

  isCleared(i: number): boolean {
    return this.cleared.includes(this.levelIds[i]);
  }

  get clearedCount(): number {
    return this.cleared.length;
  }

  setCurrent(i: number): void {
    if (!this.isUnlocked(i)) return;
    this.currentId = this.levelIds[i];
    this.save();
  }

  /** 通关第 i 关：记录并解锁下一关 */
  markCleared(i: number): void {
    const id = this.levelIds[i];
    if (id === undefined) return;
    if (!this.cleared.includes(id)) this.cleared.push(id);
    this.unlockedId = this.levelIds[this.unlocked];
    this.save();
  }

  reset(): void {
    this.currentId = this.levelIds[0];
    this.unlockedId = this.levelIds[0];
    this.cleared = [];
    this.save();
  }
}
