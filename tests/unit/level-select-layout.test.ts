/** 选关页布局：矮屏 + 较大的顶部安全区时，底部文字不能画到屏幕外 */
import { describe, expect, it } from 'vitest';
import { MemoryKV } from '../../src/core/storage';
import type { Game } from '../../src/game/game';
import { Progress } from '../../src/game/progress';
import { LevelSelectScene } from '../../src/game/scenes/levelSelect';
import { LEVELS } from '../../src/levels';

function drawTexts(vp: { width: number; height: number; safeTop: number; safeBottom: number }) {
  const texts: { s: string; y: number }[] = [];
  const ctx = new Proxy({} as Record<string | symbol, unknown>, {
    get: (t, k) =>
      k in t
        ? t[k]
        : k === 'fillText'
          ? (s: string, _x: number, y: number) => texts.push({ s, y })
          : k === 'measureText'
            ? (s: string) => ({ width: String(s).length * 10 })
            : () => {},
    set: (t, k, v) => ((t[k] = v), true),
  });
  const game = {
    levels: LEVELS,
    progress: new Progress(
      new MemoryKV(),
      LEVELS.map((l) => l.id),
    ),
  } as unknown as Game;
  const scene = new LevelSelectScene(game);
  scene.layout({ ...vp, pixelRatio: 2 });
  scene.draw(ctx as unknown as CanvasRenderingContext2D);
  return texts;
}

describe('选关页底部文字', () => {
  for (const vp of [
    { width: 320, height: 568, safeTop: 0, safeBottom: 0 },
    { width: 320, height: 568, safeTop: 44, safeBottom: 0 },
    { width: 320, height: 568, safeTop: 60, safeBottom: 34 },
    { width: 390, height: 844, safeTop: 47, safeBottom: 34 },
  ]) {
    it(`${vp.width}x${vp.height} 顶部安全区 ${vp.safeTop}：所有文字都在可见范围内`, () => {
      const texts = drawTexts(vp);
      expect(texts.some((t) => t.s.startsWith('已通关'))).toBe(true);
      for (const t of texts) {
        expect(t.y).toBeGreaterThan(vp.safeTop);
        expect(t.y).toBeLessThan(vp.height - vp.safeBottom - 6);
      }
    });
  }
});
