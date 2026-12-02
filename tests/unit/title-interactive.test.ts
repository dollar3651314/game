/** 题目栏可交互（第 50 关）：框架层面——题目由关卡绘制、题目区域的指针事件交给关卡；普通关卡不受影响 */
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
const INDEX = LEVELS.findIndex((l) => l.titleInteractive);

describe('题目栏可交互', () => {
  for (const vp of [
    { width: 390, height: 844 },
    { width: 320, height: 568 },
    { width: 768, height: 1024 },
  ]) {
    it(`${vp.width}x${vp.height}：「别」在题目栏里（舞台上方），可以拖出来`, () => {
      const f = fakePlatform(vp);
      const game = new Game(f.platform);
      game.start();
      game.goPlay(INDEX);
      f.step();
      const bie = game.debugPoint('t:bie')!;
      const button = game.debugPoint('t:button')!;
      // 「别」在按钮上方很远（题目栏里）
      expect(bie.y).toBeLessThan(button.y - 150);
      expect(bie.y).toBeGreaterThan(44);
      const trash = game.debugPoint('t:trash')!;
      f.pointer({ phase: 'down', id: 1, ...bie });
      for (let i = 1; i <= 6; i++) {
        f.pointer({
          phase: 'move',
          id: 1,
          x: bie.x + ((trash.x - bie.x) * i) / 6,
          y: bie.y + ((trash.y - bie.y) * i) / 6,
        });
      }
      f.pointer({ phase: 'up', id: 1, ...trash });
      expect(st(game).state.removed).toBe(true);
    });
  }

  it('题目由关卡逐字绘制，框架不再整行画题目', () => {
    const f = fakePlatform();
    const game = new Game(f.platform);
    game.start();
    game.goPlay(INDEX);
    f.texts.length = 0;
    f.step();
    expect(f.texts).not.toContain(LEVELS[INDEX].question);
    expect(f.texts).toContain('别');
    expect(f.texts).toContain('千');
  });

  it('普通关卡：框架照常整行画题目，点题目栏不会传给关卡', () => {
    const f = fakePlatform();
    const game = new Game(f.platform);
    game.start();
    game.goPlay(2);
    f.texts.length = 0;
    f.step();
    expect(f.texts).toContain(LEVELS[2].question);
    // 第 3 关：点按钮会被吐槽；点题目栏（舞台外）不算
    f.pointer({ phase: 'down', id: 1, x: 60, y: 75 });
    f.pointer({ phase: 'up', id: 1, x: 60, y: 75 });
    expect(st(game).state.presses).toBe(0);
  });
});
