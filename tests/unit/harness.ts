/** 关卡无头测试用的桩 host（带可控时钟）与输入辅助 */
import type { Rect, Vec2 } from '../../src/core/geom';
import { LEVELS } from '../../src/levels';
import type { Level, LevelHost } from '../../src/levels/level';

export type Shape = 'normal' | 'tall' | 'wide';

function boundsFor(shape: Shape, h: number): Rect {
  if (shape === 'tall') return { x: 0, y: -150, w: 400, h: 860 };
  if (shape === 'wide') return { x: -120, y: 0, w: 640, h };
  return { x: 0, y: 0, w: 400, h };
}

export function play(id: string, shape: Shape = 'normal') {
  const def = LEVELS.find((l) => l.id === id);
  if (!def) throw new Error(id);
  let now = 1000;
  const out = { won: null as string | null, failed: null as string | null, toasts: [] as string[] };
  const host: LevelHost = {
    bounds: boundsFor(shape, def.designHeight ?? 400),
    unitPx: 1,
    toast: (m) => out.toasts.push(m),
    win: (m) => (out.won = m),
    fail: (m) => (out.failed = m),
    random: () => 0.37,
    vibrate: () => {},
    now: () => now,
  };
  const level: Level = def.create(host);
  level.setup();
  const tick = (ms: number) => {
    for (let left = ms; left > 0; left -= 16) {
      const d = Math.min(16, left);
      now += d;
      level.tick(d);
    }
  };
  const t = (name: string): Vec2 => {
    const p = level.debugTargets()[name];
    if (!p) throw new Error(`no target ${name}`);
    return { ...p };
  };
  const at = (p: Vec2 | string): Vec2 => (typeof p === 'string' ? t(p) : p);
  const h = {
    level,
    out,
    t,
    tick,
    s: () => level.debugState(),
    lastToast: () => out.toasts.at(-1) ?? '',
    tap(p: Vec2 | string) {
      const q = at(p);
      level.pointerDown(q);
      level.pointerUp(q);
    },
    /** 拖动：steps 步，每步间隔 stepMs 毫秒（同时推进关卡时间） */
    drag(from: Vec2 | string, to: Vec2 | string, steps = 8, stepMs = 16) {
      const a = at(from);
      const b = at(to);
      level.pointerDown(a);
      for (let i = 1; i <= steps; i++) {
        tick(stepMs);
        level.pointerMove({ x: a.x + ((b.x - a.x) * i) / steps, y: a.y + ((b.y - a.y) * i) / steps });
      }
      level.pointerUp(b);
    },
    /** 按住 ms 毫秒再松手 */
    hold(p: Vec2 | string, ms: number) {
      const q = at(p);
      level.pointerDown(q);
      tick(ms);
      if (!level.finished) level.pointerUp(q);
    },
  };
  return h;
}
