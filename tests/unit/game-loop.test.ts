/** Game 主循环与输入：用假 Platform 驱动（不画图） */
import { describe, expect, it } from 'vitest';
import { Game } from '../../src/game/game';
import type { Platform, PointerInput, RewardedResult } from '../../src/platform/types';

function fakePlatform(opts: { rewarded?: () => Promise<RewardedResult> } = {}) {
  let now = 0;
  const frames: ((t: number) => void)[] = [];
  let pointer!: (e: PointerInput) => void;
  let visibility!: (v: boolean) => void;
  let measures = 0;
  const ctx = new Proxy({} as Record<string | symbol, unknown>, {
    get: (t, k) =>
      k in t
        ? t[k]
        : k === 'measureText'
          ? (s: string) => (measures++, { width: Array.from(String(s)).length * 14 })
          : () => {},
    set: (t, k, v) => ((t[k] = v), true),
  });
  const store = new Map<string, string>();
  const platform: Platform = {
    name: 'web',
    ctx: ctx as unknown as CanvasRenderingContext2D,
    viewport: () => ({ width: 390, height: 844, pixelRatio: 2, safeTop: 0, safeBottom: 0 }),
    onPointer: (cb) => (pointer = cb),
    onResize: () => {},
    onVisibility: (cb) => (visibility = cb),
    requestFrame: (cb) => frames.push(cb),
    now: () => now,
    storageGet: (k) => store.get(k) ?? null,
    storageSet: (k, v) => store.set(k, v),
    showRewardedAd: opts.rewarded ?? (() => Promise.resolve('completed')),
    abandonRewardedAd: () => {},
    showInterstitialAd: () => Promise.resolve(false),
    share: () => false,
    vibrateShort: () => {},
  };
  const step = (ms = 16, n = 1) => {
    for (let i = 0; i < n; i++) {
      now += ms;
      frames.shift()?.(now);
    }
  };
  return {
    platform,
    step,
    pointer: (e: PointerInput) => pointer(e),
    visibility: (v: boolean) => visibility(v),
    get measures() {
      return measures;
    },
    setNow: (n: number) => (now = n),
  };
}

const st = (g: Game) => g.debugState() as Record<string, any>;

describe('切后台时取消触摸', () => {
  it('倒水按住中切后台：停止倒水、输入不卡死', () => {
    const f = fakePlatform();
    const game = new Game(f.platform);
    game.start();
    game.goPlay(5);
    f.step();
    const tap = game.debugPoint('t:tap')!;
    f.pointer({ phase: 'down', id: 1, ...tap });
    f.step(16, 20);
    expect(st(game).state.pouring).toBe(true);
    // 切后台：收不到 touchend
    f.visibility(false);
    f.visibility(true);
    expect(st(game).state.pouring).toBe(false);
    const level = st(game).state.level;
    f.step(16, 20);
    expect(st(game).state.level).toBe(level);
    // 新的一根手指可以正常操作
    const restart = game.debugPoint('restart')!;
    f.pointer({ phase: 'down', id: 2, ...restart });
    f.pointer({ phase: 'up', id: 2, ...restart });
    expect(st(game).state.level).toBe(0);
  });

  it('cancel 事件不算点击', () => {
    const f = fakePlatform();
    const game = new Game(f.platform);
    game.start();
    f.step();
    const start = game.debugPoint('start')!;
    f.pointer({ phase: 'down', id: 1, ...start });
    f.pointer({ phase: 'cancel', id: 1, ...start });
    expect(st(game).scene).toBe('start');
    f.pointer({ phase: 'down', id: 3, ...start });
    f.pointer({ phase: 'up', id: 3, ...start });
    expect(st(game).scene).toBe('play');
  });
});

describe('广告卡死保护', () => {
  it('激励视频一直不回调：超时后恢复输入', async () => {
    const f = fakePlatform({ rewarded: () => new Promise(() => {}) });
    const game = new Game(f.platform);
    game.start();
    game.goPlay(0);
    f.step();
    const hint = game.debugPoint('hint')!;
    f.pointer({ phase: 'down', id: 1, ...hint });
    f.pointer({ phase: 'up', id: 1, ...hint });
    expect(st(game).adBusy).toBe(true);
    f.step(1000, 91);
    expect(st(game).adBusy).toBe(false);
    await new Promise((r) => setTimeout(r, 0));
    expect(st(game).hintsShown).toBe(1);
  });

  it('后台期间超时：切回前台立即恢复', () => {
    const f = fakePlatform({ rewarded: () => new Promise(() => {}) });
    const game = new Game(f.platform);
    game.start();
    game.goPlay(0);
    f.step();
    const hint = game.debugPoint('hint')!;
    f.pointer({ phase: 'down', id: 1, ...hint });
    f.pointer({ phase: 'up', id: 1, ...hint });
    f.visibility(false);
    f.setNow(200_000);
    f.visibility(true);
    expect(st(game).adBusy).toBe(false);
  });
});

describe('文字折行缓存', () => {
  it('toast 显示期间不会每帧重新测量', () => {
    const f = fakePlatform();
    const game = new Game(f.platform);
    game.start();
    game.goPlay(0);
    f.step();
    const opt = game.debugPoint('t:opt:4 只')!;
    f.pointer({ phase: 'down', id: 1, ...opt });
    f.pointer({ phase: 'up', id: 1, ...opt });
    f.step(16, 3);
    const before = f.measures;
    f.step(16, 30);
    // 每帧只剩 toast 宽度与按钮图标等少量测量，不随折行重复增长
    const perFrame = (f.measures - before) / 30;
    expect(st(game).toast).toContain('再数数');
    expect(perFrame).toBeLessThan(4);
    expect(st(game).wrapCacheSize).toBeGreaterThan(0);
  });
});
