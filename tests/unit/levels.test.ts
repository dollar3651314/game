/**
 * 关卡逻辑无头测试：不画图，只用桩 host + 设计坐标里的指针事件把每关打通。
 * 渲染与真实输入链路由 e2e（tests/e2e）覆盖。
 */
import { describe, expect, it } from 'vitest';
import type { Vec2 } from '../../src/core/geom';
import { LEVELS } from '../../src/levels';
import type { Level, LevelHost } from '../../src/levels/level';
import { BAND_BOTTOM, BAND_TOP } from '../../src/levels/l06-pour-water';

interface Harness {
  level: Level;
  won: string | null;
  failed: string | null;
  toasts: string[];
  tap(name: string): void;
  tapAt(p: Vec2): void;
  drag(name: string, to: Vec2): void;
  tick(ms: number): void;
  t(name: string): Vec2;
  s(): Record<string, unknown>;
}

function play(id: string, opts: { tall?: boolean } = {}): Harness {
  const def = LEVELS.find((l) => l.id === id);
  if (!def) throw new Error(id);
  const h = { won: null as string | null, failed: null as string | null, toasts: [] as string[] };
  const host: LevelHost = {
    bounds: opts.tall ? { x: 0, y: -150, w: 400, h: 860 } : { x: 0, y: 0, w: 400, h: def.designHeight ?? 400 },
    unitPx: 1,
    toast: (m) => h.toasts.push(m),
    win: (m) => (h.won = m),
    fail: (m) => (h.failed = m),
    random: () => 0.37,
    vibrate: () => {},
  };
  const level = def.create(host);
  level.setup();
  const t = (name: string) => {
    const p = level.debugTargets()[name];
    if (!p) throw new Error(`no target ${name}`);
    return p;
  };
  const harness: Harness = {
    level,
    get won() {
      return h.won;
    },
    get failed() {
      return h.failed;
    },
    toasts: h.toasts,
    tapAt(p) {
      level.pointerDown(p);
      level.pointerUp(p);
    },
    tap(name) {
      harness.tapAt(t(name));
    },
    drag(name, to) {
      const from = t(name);
      level.pointerDown(from);
      for (let i = 1; i <= 5; i++) {
        level.pointerMove({ x: from.x + ((to.x - from.x) * i) / 5, y: from.y + ((to.y - from.y) * i) / 5 });
      }
      level.pointerUp(to);
    },
    tick(ms) {
      for (let left = ms; left > 0; left -= 16) level.tick(Math.min(16, left));
    },
    t,
    s: () => level.debugState(),
  };
  return harness;
}

describe('关卡表', () => {
  it('60 关、id 唯一、题目简短', () => {
    expect(LEVELS).toHaveLength(60);
    expect(new Set(LEVELS.map((l) => l.id)).size).toBe(60);
    for (const l of LEVELS) {
      expect(l.question.length).toBeLessThanOrEqual(16);
      expect(l.hint.length).toBeGreaterThan(0);
    }
  });
});

describe.each([false, true])('关卡通关（tall=%s）', (tall) => {
  it('1 数羊：错误答案摇头，点灌木后选 5 只过关', () => {
    const h = play('sheep', { tall });
    h.tap('opt:4 只');
    expect(h.won).toBeNull();
    expect(h.toasts.at(-1)).toContain('再数数');
    h.tap('bush');
    expect(h.s().bushMoved).toBe(true);
    h.tap('opt:5 只');
    expect(h.won).toContain('眼神真好');
  });

  it('2 找不同：点「己」过关', () => {
    const h = play('odd-char', { tall });
    h.tap('same');
    expect(h.won).toBeNull();
    h.tap('odd');
    expect(h.won).not.toBeNull();
  });

  it('3 别点：点一下会重置计时，5 秒不动过关', () => {
    const h = play('dont-press', { tall });
    h.tick(4000);
    h.tap('button');
    h.tick(4000);
    expect(h.won).toBeNull();
    h.tick(1100);
    expect(h.won).toContain('沉得住气');
  });

  it('4 大象：门关着拖不进去；开门→拖入→关门', () => {
    const h = play('elephant', { tall });
    h.drag('elephant', h.t('fridge'));
    expect(h.s().step).toBe(0);
    h.tick(400);
    h.tap('door');
    expect(h.s().step).toBe(1);
    h.tick(400);
    h.drag('elephant', h.t('fridge'));
    expect(h.s().step).toBe(2);
    h.tick(300);
    h.tap('door');
    expect(h.s().step).toBe(3);
    h.tick(600);
    expect(h.won).toContain('三步搞定');
  });

  it('5 打卡：按钮会逃跑，点日历过关', () => {
    const h = play('clock-in', { tall });
    const before = h.t('button');
    h.tap('button');
    h.tick(300);
    expect(h.s().hops).toBe(1);
    expect(h.t('button')).not.toEqual(before);
    h.tap('calendar');
    expect(h.won).toContain('周六');
  });

  it('6 倒水：太少提示，适量过关', () => {
    const h = play('pour-water', { tall });
    const tap = h.t('tap');
    h.level.pointerDown(tap);
    h.tick(300);
    h.level.pointerUp(tap);
    expect(h.toasts.at(-1)).toContain('还不够');
    h.level.pointerDown(tap);
    while ((h.s().waterTop as number) > (BAND_TOP + BAND_BOTTOM) / 2) h.tick(16);
    h.level.pointerUp(tap);
    expect(h.won).toContain('刚刚好');
  });

  it('6 倒水：一直按着会洒，触发失败重开', () => {
    const h = play('pour-water', { tall });
    h.level.pointerDown(h.t('tap'));
    h.tick(3000);
    expect(h.failed).toContain('洒了');
  });

  it('6 倒水：倒过绿线松手也算失败', () => {
    const h = play('pour-water', { tall });
    const tap = h.t('tap');
    h.level.pointerDown(tap);
    while ((h.s().waterTop as number) > BAND_TOP - 4) h.tick(16);
    h.level.pointerUp(tap);
    expect(h.failed).toContain('太满了');
  });

  it('7 最重：一样重是陷阱，房贷过关', () => {
    const h = play('heaviest', { tall });
    h.tap('opt:same');
    expect(h.toasts.at(-1)).toContain('生活零分');
    h.tap('opt:loan');
    h.tick(700);
    expect(h.won).toContain('最重');
  });

  it('8 叫醒：戳人只会翻身，拖贴纸到身上过关', () => {
    const h = play('wake-up', { tall });
    h.tap('guy');
    expect(h.won).toBeNull();
    h.drag('sticker', { x: 380, y: 380 });
    h.tick(400);
    expect(h.won).toBeNull();
    h.drag('sticker', h.t('guy'));
    expect(h.won).toContain('秒醒');
  });
});

describe('过关后不再重复触发', () => {
  it('win 只调用一次', () => {
    let wins = 0;
    const def = LEVELS[0];
    const level = def.create({
      bounds: { x: 0, y: 0, w: 400, h: 400 },
      unitPx: 1,
      toast: () => {},
      win: () => wins++,
      fail: () => {},
      random: () => 0,
      vibrate: () => {},
    });
    level.setup();
    const p = level.debugTargets()['opt:5 只'];
    level.pointerDown(p);
    level.pointerUp(p);
    level.pointerDown(p);
    level.pointerUp(p);
    expect(wins).toBe(1);
  });
});

describe('第 7 关选对后立即锁定输入', () => {
  it('选房贷后再点其他选项无效', () => {
    const h = play('heaviest');
    h.tap('opt:loan');
    expect(h.s().locked).toBe(true);
    const toasts = h.toasts.length;
    h.tap('opt:same');
    expect(h.s().onPan).toBe('loan');
    expect(h.toasts.length).toBe(toasts);
    h.tick(700);
    expect(h.won).toContain('最重');
  });
});
