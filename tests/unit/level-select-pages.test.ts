/** 选关页分页：60 关每页 20 关，矮屏上格子也够大 */
import { describe, expect, it } from 'vitest';
import { Game } from '../../src/game/game';
import { PAGE_SIZE } from '../../src/game/scenes/levelSelect';
import { LEVELS } from '../../src/levels';
import type { Platform, PointerInput } from '../../src/platform/types';

function fakePlatform(vp = { width: 390, height: 844 }) {
  const frames: ((t: number) => void)[] = [];
  let now = 0;
  let pointer!: (e: PointerInput) => void;
  const texts: string[] = [];
  const ctx = new Proxy({} as Record<string | symbol, unknown>, {
    get: (t, k) =>
      k in t
        ? t[k]
        : k === 'measureText'
          ? (s: string) => ({ width: Array.from(String(s)).length * 14 })
          : k === 'fillText'
            ? (s: string) => texts.push(String(s))
            : () => {},
    set: (t, k, v) => ((t[k] = v), true),
  });
  const platform: Platform = {
    name: 'web',
    ctx: ctx as unknown as CanvasRenderingContext2D,
    viewport: () => ({ ...vp, pixelRatio: 2, safeTop: 0, safeBottom: 0 }),
    onPointer: (cb) => (pointer = cb),
    onResize: () => {},
    onVisibility: () => {},
    requestFrame: (cb) => frames.push(cb),
    now: () => now,
    storageGet: () => null,
    storageSet: () => {},
    showRewardedAd: () => Promise.resolve('completed'),
    abandonRewardedAd: () => {},
    showInterstitialAd: () => Promise.resolve(false),
    share: () => false,
    vibrateShort: () => {},
  };
  return {
    platform,
    texts,
    step: (n = 1) => {
      for (let i = 0; i < n; i++) {
        now += 16;
        frames.shift()?.(now);
      }
    },
    pointer: (e: PointerInput) => pointer(e),
  };
}

const st = (g: Game) => g.debugState() as Record<string, any>;
const tap = (f: ReturnType<typeof fakePlatform>, p: { x: number; y: number }) => {
  f.pointer({ phase: 'down', id: 1, ...p });
  f.pointer({ phase: 'up', id: 1, ...p });
};

describe('选关页分页', () => {
  it('每页 20 关、共 3 页；翻页后能进对应关卡', () => {
    expect(LEVELS.length / PAGE_SIZE).toBe(3);
    const f = fakePlatform({ width: 320, height: 568 });
    const game = new Game(f.platform);
    game.start();
    for (let i = 0; i < 45; i++) game.progress.markCleared(i);
    game.goSelect();
    f.step();
    expect(st(game).page).toBe(0);
    expect(game.debugPoint('level:21')).toBeNull();
    // 格子在 320x568 上也不小于 44 逻辑像素
    const a = game.debugPoint('level:1')!;
    const b = game.debugPoint('level:2')!;
    expect(b.x - a.x).toBeGreaterThanOrEqual(44);
    tap(f, game.debugPoint('nextPage')!);
    tap(f, game.debugPoint('nextPage')!);
    expect(st(game).page).toBe(2);
    expect(game.debugPoint('nextPage')).toBeNull();
    tap(f, game.debugPoint('level:46')!);
    expect(st(game).scene).toBe('play');
    expect(st(game).level).toBe(45);
  });

  it('打开选关页时默认翻到当前关所在的页', () => {
    const f = fakePlatform();
    const game = new Game(f.platform);
    game.start();
    for (let i = 0; i < 30; i++) game.progress.markCleared(i);
    game.goPlay(30);
    game.goSelect();
    f.step();
    expect(st(game).page).toBe(1);
    tap(f, game.debugPoint('prevPage')!);
    expect(st(game).page).toBe(0);
  });
});
