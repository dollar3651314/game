/** 多点触控（第 57 关）：框架把每根手指的事件转发给声明了 multiTouch 的关卡 */
import { describe, expect, it } from 'vitest';
import { Game } from '../../src/game/game';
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
const INDEX = LEVELS.findIndex((l) => l.multiTouch);

function lift(f: ReturnType<typeof fakePlatform>, game: Game, dy: number) {
  const a = game.debugPoint('t:catFront')!;
  const b = game.debugPoint('t:catBack')!;
  f.pointer({ phase: 'down', id: 11, ...a });
  f.pointer({ phase: 'down', id: 12, ...b });
  for (let i = 1; i <= 5; i++) {
    f.pointer({ phase: 'move', id: 11, x: a.x, y: a.y - (dy * i) / 5 });
    f.pointer({ phase: 'move', id: 12, x: b.x, y: b.y - (dy * i) / 5 });
  }
  f.pointer({ phase: 'up', id: 11, x: a.x, y: a.y - dy });
  f.pointer({ phase: 'up', id: 12, x: b.x, y: b.y - dy });
}

describe('多点触控', () => {
  for (const vp of [
    { width: 390, height: 844 },
    { width: 320, height: 568 },
    { width: 768, height: 1024 },
  ]) {
    it(`${vp.width}x${vp.height}：两根手指（不同 id）一起往上，猫被抱起`, () => {
      const f = fakePlatform(vp);
      const game = new Game(f.platform);
      game.start();
      game.goPlay(INDEX);
      f.step();
      lift(f, game, 140);
      expect(st(game).state.lifted).toBe(true);
    });
  }

  it('只有一根手指：只会拉长，不会抱起', () => {
    const f = fakePlatform();
    const game = new Game(f.platform);
    game.start();
    game.goPlay(INDEX);
    f.step();
    const a = game.debugPoint('t:catFront')!;
    f.pointer({ phase: 'down', id: 5, ...a });
    f.pointer({ phase: 'move', id: 5, x: a.x, y: a.y - 140 });
    expect(st(game).state.touches).toBe(1);
    f.pointer({ phase: 'up', id: 5, x: a.x, y: a.y - 140 });
    expect(st(game).state.lifted).toBe(false);
    expect(st(game).state.liquids).toBe(1);
  });

  it('切后台：所有触点被取消', () => {
    const f = fakePlatform();
    const game = new Game(f.platform);
    game.start();
    game.goPlay(INDEX);
    f.step();
    const a = game.debugPoint('t:catFront')!;
    const b = game.debugPoint('t:catBack')!;
    f.pointer({ phase: 'down', id: 1, ...a });
    f.pointer({ phase: 'down', id: 2, ...b });
    expect(st(game).state.touches).toBe(2);
    game.cancelPointer();
    expect(st(game).state.touches).toBe(0);
  });

  it('普通关卡不受影响：第二根手指被忽略', () => {
    const f = fakePlatform();
    const game = new Game(f.platform);
    game.start();
    game.goPlay(2);
    f.step();
    const btn = game.debugPoint('t:button')!;
    f.pointer({ phase: 'down', id: 1, x: 10, y: 10 });
    f.pointer({ phase: 'down', id: 2, ...btn });
    f.pointer({ phase: 'up', id: 2, ...btn });
    expect(st(game).state.presses).toBe(0);
  });
});
