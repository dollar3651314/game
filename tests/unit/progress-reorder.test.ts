/**
 * 关卡重排后的存档：按 8 关旧顺序存的档（heaviest 在第 7 关、wake-up 在第 8 关），
 * 在新顺序（wake-up 第 7 关、heaviest 第 14 关）下读取不崩、当前关仍是 wake-up。
 * 游戏尚未上线、没有真实旧档，这里只是锁定当前行为。
 */
import { describe, expect, it } from 'vitest';
import { MemoryKV } from '../../src/core/storage';
import { PROGRESS_KEY, Progress } from '../../src/game/progress';
import { LEVELS } from '../../src/levels';

const OLD = ['sheep', 'odd-char', 'dont-press', 'elephant', 'clock-in', 'pour-water', 'heaviest', 'wake-up'];
const NEW = LEVELS.map((l) => l.id);

describe('关卡重排后的存档', () => {
  it('旧顺序 v2 存档：当前关仍是 wake-up，已通关记录保留', () => {
    expect(OLD.indexOf('heaviest')).toBe(6);
    expect(NEW.indexOf('heaviest')).toBe(13);
    const kv = new MemoryKV();
    const old = new Progress(kv, OLD);
    for (let i = 0; i < 7; i++) old.markCleared(i);
    old.setCurrent(7);
    expect(JSON.parse(kv.get(PROGRESS_KEY) ?? '{}').currentId).toBe('wake-up');

    const p = new Progress(kv, NEW);
    expect(NEW[p.current]).toBe('wake-up');
    expect(p.current).toBe(6);
    expect(p.isCleared(NEW.indexOf('heaviest'))).toBe(true);
    expect(p.clearedCount).toBe(7);
    // 当前行为：已通关的 heaviest 会把解锁点推到它的下一关（第 15 关）
    expect(p.unlocked).toBe(14);
    expect(p.isUnlocked(6)).toBe(true);
    // 继续玩不出错
    p.markCleared(6);
    p.setCurrent(7);
    expect(NEW[p.current]).toBe('find-phone');
  });

  it('旧顺序 v1（按下标）存档读取不崩', () => {
    const kv = new MemoryKV();
    kv.set(PROGRESS_KEY, JSON.stringify({ current: 7, unlocked: 7, cleared: OLD.slice(0, 7) }));
    const p = new Progress(kv, NEW);
    expect(p.current).toBeGreaterThanOrEqual(0);
    expect(p.current).toBeLessThanOrEqual(p.unlocked);
    expect(p.clearedCount).toBe(7);
  });
});
