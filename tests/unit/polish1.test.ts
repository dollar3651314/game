/** 小修回归：57 触点去重、59 双向划胶带与文案、55 清刀口计时器 */
import { describe, expect, it } from 'vitest';
import { LEVELS } from '../../src/levels';
import { play } from './harness';

describe('小修回归', () => {
  it('57 抱猫：同一个 id 重复按下（丢了 up）不会被当成两根手指', () => {
    const h = play('lift-cat');
    const a = h.t('catFront');
    h.level.touch('down', 1, a);
    // 丢失了 up，同一根手指再次按下
    h.level.touch('down', 1, a);
    expect(h.s().touches).toBe(1);
    h.level.touch('move', 1, { x: a.x, y: a.y - 120 });
    expect(h.s().lifted).toBe(false);
    expect(h.s().stretch as number).toBeGreaterThan(50);
  });

  it('59 拆快递：从右往左沿胶带缝划也能划开', () => {
    const h = play('unbox');
    h.drag('mat', 'matAway');
    h.tap('key');
    h.drag('seamTo', 'seamFrom', 10);
    expect(h.s().layer).toBe(1);
    h.drag('seamTo', 'seamFrom', 10);
    h.tick(900);
    expect(h.out.won).not.toBeNull();
  });

  it('59 拆快递：手撕的提示不含受伤字眼', () => {
    const h = play('unbox');
    for (let i = 0; i < 3; i++) h.drag('seamFrom', 'seamTo', 6);
    expect(h.s().tries).toBe(3);
    for (const m of h.out.toasts) expect(m).not.toMatch(/劈|伤|疼|痛|血/);
    const def = LEVELS.find((l) => l.id === 'unbox')!;
    expect(def.hint).not.toMatch(/劈|伤|疼|痛|血/);
  });

  it('55 西瓜：掀桌布前的「不公平」刀口计时器不会删掉掀开后切的有效刀', () => {
    const h = play('watermelon');
    h.drag('hL', 'hR');
    expect(h.s().unfair).toBe(1);
    h.tick(200);
    h.tap('tail');
    h.drag('hL', 'hR');
    expect(h.s().cuts).toBe(1);
    h.tick(800);
    expect(h.s().cuts).toBe(1);
    h.drag('vT', 'vB');
    h.tick(700);
    expect(h.out.won).toContain('四等分');
  });
});
