/** 第 51–60 关无头通关测试；安全关（53 取暖器、58 燃气灶）做对抗性测试 */
import { describe, expect, it } from 'vitest';
import { LEVELS } from '../../src/levels';
import { ELDER_MS } from '../../src/levels/l52-subway-seat';
import { SAFE_X, WARM_MS } from '../../src/levels/l53-winter-morning';
import { CRANKS } from '../../src/levels/l54-frog-well';
import { LIFT_DY } from '../../src/levels/l57-lift-cat';
import { FRY_MS, IGNITE_MS } from '../../src/levels/l58-fried-rice';
import { CLOCK_MS } from '../../src/levels/l60-clock-out';
import { play, type Shape } from './harness';

type H = ReturnType<typeof play>;

describe('关卡顺序（docs/关卡清单.md）第 51–60 关', () => {
  it('51–60 关 id 顺序；第 57 关多点触控', () => {
    expect(LEVELS.slice(50, 60).map((l) => l.id)).toEqual([
      'checkout',
      'subway-seat',
      'winter-morning',
      'frog-well',
      'watermelon',
      'make-up',
      'lift-cat',
      'fried-rice',
      'unbox',
      'clock-out',
    ]);
    expect(LEVELS.filter((l) => l.multiTouch).map((l) => l.id)).toEqual(['lift-cat']);
  });

  it('文案：安全关不出现起火/爆炸/受伤字眼', () => {
    for (const id of ['winter-morning', 'fried-rice']) {
      const l = LEVELS.find((x) => x.id === id)!;
      expect(l.question + l.hint).not.toMatch(/起火|着火了|爆炸|烧伤|受伤/);
    }
  });
});

/** 燃气灶：按住旋钮点火 */
const ignite = (h: H) => {
  const k = h.t('knob');
  h.level.pointerDown(k);
  h.tick(IGNITE_MS + 50);
  h.level.pointerUp(k);
};

const twoFingerLift = (h: H, dy: number) => {
  const a = h.t('catFront');
  const b = h.t('catBack');
  h.level.touch('down', 1, a);
  h.level.touch('down', 2, b);
  for (let i = 1; i <= 6; i++) {
    h.level.touch('move', 1, { x: a.x, y: a.y - (dy * i) / 6 });
    h.level.touch('move', 2, { x: b.x, y: b.y - (dy * i) / 6 });
  }
  h.level.touch('up', 1, { x: a.x, y: a.y - dy });
  h.level.touch('up', 2, { x: b.x, y: b.y - dy });
};

describe.each<Shape>(['normal', 'tall', 'wide'])('第 51–60 关通关（%s）', (shape) => {
  it('51 结账：最短那队卡纸；点自助结账机', () => {
    const h = play('checkout', shape);
    h.tap('short');
    expect(h.lastToast()).toContain('卡纸');
    h.tap('long');
    expect(h.s().asks).toBe(2);
    h.tap('kiosk');
    h.tick(800);
    expect(h.out.won).toContain('自助');
  });

  it('52 座位：坐下不判失败；老人走到面前后点自己起身让座', () => {
    const h = play('subway-seat', shape);
    h.tap('seat');
    expect(h.s().seated).toBe(true);
    expect(h.out.failed).toBeNull();
    h.tap('me');
    expect(h.s().naps).toBe(1);
    expect(h.out.won).toBeNull();
    h.tick(ELDER_MS + 100);
    expect(h.s().arrived).toBe(true);
    h.tap('me');
    expect(h.s().gave).toBe(true);
    h.tick(800);
    expect(h.out.won).toContain('好心情');
  });

  it('53 起床：拽被子、按闹钟都没用；开远处的取暖器', () => {
    const h = play('winter-morning', shape);
    h.drag('blanket', 'blanketPull');
    expect(h.s().pulls).toBe(1);
    h.tap('clock');
    expect(h.s().snoozes).toBe(1);
    h.tap('heater');
    expect(h.s().on).toBe(true);
    h.tick(WARM_MS + 100);
    expect(h.s().up).toBe(true);
    h.tick(700);
    expect(h.out.won).toContain('起来');
  });

  it('54 青蛙：跳不出去；放桶、连点辘轳', () => {
    const h = play('frog-well', shape);
    h.tap('frog');
    expect(h.s().jumps).toBe(1);
    h.tap('crank');
    expect(h.lastToast()).toContain('放下去');
    h.tap('bucket');
    h.tick(700);
    expect(h.s().frogIn).toBe(true);
    for (let i = 0; i < CRANKS - 1; i++) h.tap('crank');
    expect(h.s().out).toBe(false);
    h.tap('crank');
    h.tick(1000);
    expect(h.out.won).toContain('天');
  });

  it('55 西瓜：三个人怎么切都不公平；掀桌布见狗，过中心十字两刀', () => {
    const h = play('watermelon', shape);
    h.drag('hL', 'hR');
    expect(h.s().unfair).toBe(1);
    h.tick(800);
    expect(h.s().cuts).toBe(0);
    h.tap('tail');
    expect(h.s().dog).toBe(true);
    h.drag('offA', 'offB');
    expect(h.s().cuts).toBe(0);
    h.drag('hL', 'hR');
    expect(h.s().cuts).toBe(1);
    h.drag('hL', 'hR');
    expect(h.out.won).toBeNull();
    h.drag('vT', 'vB');
    h.tick(700);
    expect(h.out.won).toContain('四等分');
  });

  it('56 和好：点谁都哼；带伞的人沿长椅拖过去', () => {
    const h = play('make-up', shape);
    h.tap('b');
    h.tap('a');
    expect(h.s().humphs).toBe(2);
    h.drag('a', { x: 200, y: h.t('a').y });
    expect(h.s().together).toBe(false);
    h.drag('a', 'nearB');
    expect(h.s().together).toBe(true);
    h.tick(1000);
    expect(h.out.won).toContain('伞');
  });

  it('57 抱猫：单指拖成长条（猫是液体）；双指托起', () => {
    const h = play('lift-cat', shape);
    const a = h.t('catFront');
    h.level.touch('down', 1, a);
    h.level.touch('move', 1, { x: a.x, y: a.y - 100 });
    expect(h.s().stretch as number).toBeGreaterThan(50);
    h.level.touch('up', 1, { x: a.x, y: a.y - 100 });
    expect(h.s().liquids).toBe(1);
    expect(h.s().lifted).toBe(false);
    h.tick(500);
    twoFingerLift(h, LIFT_DY + 10);
    expect(h.s().lifted).toBe(true);
    h.tick(700);
    expect(h.out.won).toContain('抱起');
  });

  it('57 抱猫：双指但抬得不够高不算；一根手指在猫外面不算', () => {
    const h = play('lift-cat', shape);
    twoFingerLift(h, LIFT_DY - 20);
    expect(h.s().lifted).toBe(false);
    const a = h.t('catFront');
    h.level.touch('down', 1, a);
    h.level.touch('down', 2, { x: 20, y: 20 });
    h.level.touch('move', 1, { x: a.x, y: a.y - 120 });
    h.level.touch('move', 2, { x: 20, y: -100 });
    expect(h.s().lifted).toBe(false);
  });

  it('58 蛋炒饭：点火 → 油 → 蛋 → 隔夜饭 → 关火出锅', () => {
    const h = play('fried-rice', shape);
    ignite(h);
    expect(h.s().flame).toBe(true);
    h.drag('oil', 'pan');
    h.drag('egg', 'pan');
    h.tap('fridge');
    h.tick(400);
    h.drag('leftover', 'pan');
    expect(h.s().frying).toBe(true);
    h.tick(FRY_MS + 50);
    expect(h.s().done).toBe(true);
    expect(h.out.won).toBeNull();
    h.tap('knob');
    h.tick(600);
    expect(h.out.won).toContain('关火');
  });

  it('58 蛋炒饭：用新米饭糊成一坨', () => {
    const h = play('fried-rice', shape);
    ignite(h);
    h.drag('oil', 'pan');
    h.drag('egg', 'pan');
    h.drag('fresh', 'pan');
    expect(h.out.failed).toContain('隔夜饭');
  });

  it('60 下班：门前三个条件；保存再合电脑、大象回冰箱、18:00 点门', () => {
    const h = play('clock-out', shape);
    h.tap('door');
    expect(h.lastToast()).toContain('大象');
    h.tap('button');
    expect(h.s().hops).toBe(1);
    h.drag('lid', 'lidDown');
    expect(h.s().bounces).toBe(1);
    expect(h.s().closed).toBe(false);
    h.tick(400);
    h.tap('save');
    h.drag('lid', 'lidDown');
    expect(h.s().closed).toBe(true);
    h.drag('elephant', 'fridgeIn');
    expect(h.s().eleIn).toBe(false);
    expect(h.lastToast()).toContain('冰箱门关着');
    h.tick(400);
    h.tap('fridge');
    h.tick(400);
    h.drag('elephant', 'fridgeIn');
    expect(h.s().eleIn).toBe(true);
    if (!h.s().six) {
      h.tap('door');
      expect(h.lastToast()).toContain('18:00');
    }
    h.tick(CLOCK_MS);
    h.tap('door');
    expect(h.s().leaving).toBe(true);
    h.tick(3000);
    expect(h.out.won).toContain('下班');
  });
});

describe('安全关对抗性测试：53 取暖器', () => {
  it('把取暖器拖到床边：放不下、弹回安全位置，过不了', () => {
    const h = play('winter-morning');
    h.drag('heater', 'nearBed');
    expect(h.s().unsafe).toBe(1);
    h.tick(400);
    expect(h.s().heaterX as number).toBeGreaterThanOrEqual(SAFE_X);
  });

  it('开着拖动：一拿起来就自动关掉，暖和进度不再增加', () => {
    const h = play('winter-morning');
    h.tap('heater');
    h.tick(WARM_MS / 2);
    const from = h.t('heater');
    h.level.pointerDown(from);
    h.level.pointerMove({ x: from.x - 40, y: from.y });
    expect(h.s().on).toBe(false);
    const w = h.s().warm as number;
    h.tick(WARM_MS);
    expect(h.s().warm as number).toBeLessThanOrEqual(w);
    expect(h.s().up).toBe(false);
    h.level.pointerCancel();
  });

  it('暖到一半关掉：不会起床；只有开着且位置安全才行', () => {
    const h = play('winter-morning');
    h.tap('heater');
    h.tick(WARM_MS - 300);
    h.tap('heater');
    expect(h.s().on).toBe(false);
    h.tick(WARM_MS * 3);
    expect(h.s().up).toBe(false);
    expect(h.out.won).toBeNull();
  });

  it('随机乱拖乱点 300 次：只要赢了，取暖器一定是开着且在安全位置', () => {
    let seed = 7;
    const rnd = () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648;
    for (let n = 0; n < 300; n++) {
      const h = play('winter-morning');
      for (let k = 0; k < 6 && !h.out.won; k++) {
        const r = rnd();
        if (r < 0.4) h.tap('heater');
        else if (r < 0.8) h.drag('heater', { x: rnd() * 400, y: 300 }, 4);
        else h.tick(rnd() * WARM_MS);
      }
      h.tick(WARM_MS + 800);
      if (h.out.won) {
        expect(h.s().heaterX as number).toBeGreaterThanOrEqual(SAFE_X);
        expect(h.s().on).toBe(true);
      }
    }
  });
});

describe('安全关对抗性测试：58 燃气灶', () => {
  it('按旋钮没按够就松手：没点着，燃气立即关闭', () => {
    const h = play('fried-rice');
    const k = h.t('knob');
    h.level.pointerDown(k);
    h.tick(IGNITE_MS / 2);
    h.level.pointerUp(k);
    expect(h.s().flame).toBe(false);
    expect(h.s().gasCut).toBe(1);
    h.tick(IGNITE_MS * 2);
    expect(h.s().flame).toBe(false);
  });

  it('按着旋钮时被打断（切后台）：燃气也关闭', () => {
    const h = play('fried-rice');
    h.level.pointerDown(h.t('knob'));
    h.tick(IGNITE_MS / 2);
    h.level.pointerCancel();
    h.tick(IGNITE_MS * 2);
    expect(h.s().flame).toBe(false);
  });

  it('没开火放食材：一律退回', () => {
    const h = play('fried-rice');
    h.drag('oil', 'pan');
    expect(h.s().oil).toBe(false);
    expect(h.s().noFlame).toBe(1);
  });

  it('炒好了不关火：不算完成（不留无人看管的火）', () => {
    const h = play('fried-rice');
    ignite(h);
    h.drag('oil', 'pan');
    h.drag('egg', 'pan');
    h.tap('fridge');
    h.tick(400);
    h.drag('leftover', 'pan');
    h.tick(FRY_MS * 5);
    expect(h.s().done).toBe(true);
    expect(h.out.won).toBeNull();
  });

  it('翻炒中途关火：暂停，不会炒好；也不能先关火再「完成」', () => {
    const h = play('fried-rice');
    ignite(h);
    h.drag('oil', 'pan');
    h.drag('egg', 'pan');
    h.tap('fridge');
    h.tick(400);
    h.drag('leftover', 'pan');
    h.tick(FRY_MS / 2);
    h.tap('knob');
    expect(h.s().flame).toBe(false);
    h.tick(FRY_MS * 3);
    expect(h.s().done).toBe(false);
    expect(h.out.won).toBeNull();
    ignite(h);
    h.tick(FRY_MS);
    expect(h.s().done).toBe(true);
    h.tap('knob');
    h.tick(600);
    expect(h.out.won).toContain('关火');
  });

  it('顺序不对（先蛋后油、先饭后蛋）：退回，不前进', () => {
    const h = play('fried-rice');
    ignite(h);
    h.drag('egg', 'pan');
    expect(h.s().egg).toBe(false);
    h.drag('oil', 'pan');
    h.tap('fridge');
    h.tick(400);
    h.drag('leftover', 'pan');
    expect(h.s().frying).toBe(false);
  });
});
