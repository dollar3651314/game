/** 第 21–30 关无头通关测试 + 关卡顺序（普通/超高/超宽三种可见区域各跑一遍） */
import { describe, expect, it } from 'vitest';
import { LEVELS } from '../../src/levels';
import { MELT_DIST } from '../../src/levels/l24-ice-cream';
import { GROW_MS } from '../../src/levels/l27-seedlings';
import { TIMER_MS } from '../../src/levels/l23-group-photo';
import { play, type Shape } from './harness';

describe('关卡顺序（docs/关卡清单.md）第 21–30 关', () => {
  it('21–30 关 id 顺序', () => {
    expect(LEVELS.slice(20, 30).map((l) => l.id)).toEqual([
      'forest-meeting',
      'cat-nails',
      'group-photo',
      'ice-cream',
      'cactus',
      'screen-film',
      'seedlings',
      'blind-date',
      'earphones',
      'cake',
    ]);
  });

  it('文案不出现「凶手/犯罪」等破案词（第 30 关合规）', () => {
    const cake = LEVELS.find((l) => l.id === 'cake');
    expect(cake).toBeDefined();
    for (const s of [cake!.question, cake!.hint]) expect(s).not.toMatch(/凶手|犯罪|嫌犯|罪/);
  });
});

describe.each<Shape>(['normal', 'tall', 'wide'])('第 21–30 关通关（%s）', (shape) => {
  it('21 森林大会：选错有反馈，选长颈鹿过关', () => {
    const h = play('forest-meeting', shape);
    h.tap('opt:zebra');
    expect(h.lastToast()).toContain('就在那儿');
    expect(h.out.won).toBeNull();
    h.tap('opt:giraffe');
    h.tick(600);
    expect(h.out.won).toContain('冰箱');
  });

  it('21 森林大会：直接点冰箱也过关', () => {
    const h = play('forest-meeting', shape);
    h.tap('fridge');
    h.tick(600);
    expect(h.out.won).toContain('冰箱');
  });

  it('22 剪指甲：拿剪刀靠近猫会跑；放纸箱，猫钻进去后剪', () => {
    const h = play('cat-nails', shape);
    h.drag('clippers', 'cat');
    expect(h.s().flees).toBe(1);
    expect(h.out.won).toBeNull();
    h.tick(400);
    h.drag('box', 'floor');
    expect(h.s().boxDown).toBe(true);
    h.tick(1200);
    expect(h.s().inBox).toBe(true);
    h.drag('clippers', 'paw');
    h.tick(600);
    expect(h.out.won).toContain('指甲尖');
  });

  it('23 合照：直接按快门少一个人；开定时太慢是糊照；定时后拖进队伍过关', () => {
    const h = play('group-photo', shape);
    h.tap('shutter');
    expect(h.s().shot).toBe('missing');
    expect(h.lastToast()).toContain('少一个人');
    h.drag('photographer', 'group');
    expect(h.lastToast()).toContain('谁来按快门');
    h.tick(400);
    h.tap('timer');
    h.tick(TIMER_MS + 100);
    expect(h.s().blurs).toBe(1);
    expect(h.out.failed).toBeNull();
    h.tick(400);
    h.tap('timer');
    h.tick(500);
    h.drag('photographer', 'group');
    expect(h.s().inGroup).toBe(true);
    h.tick(TIMER_MS);
    expect(h.s().shot).toBe('all');
    h.tick(1000);
    expect(h.out.won).toContain('五个人');
  });

  it('24 冰淇淋：拖回家半路化完；点一下吃掉过关', () => {
    const h = play('ice-cream', shape);
    h.drag('icecream', 'home');
    expect(h.s().melts).toBe(1);
    expect(h.out.won).toBeNull();
    h.tick(1000);
    expect(h.s().gone).toBe(false);
    h.tap('icecream');
    expect(h.out.won).toContain('肚子里');
  });

  it('24 冰淇淋：装进保温袋再带回家也过关', () => {
    const h = play('ice-cream', shape);
    const c = h.t('icecream');
    // 拖一小段不会化完
    h.drag(c, { x: c.x + 20, y: c.y }, 4);
    expect(h.s().melt as number).toBeLessThan(1);
    h.tick(300);
    h.drag('icecream', 'bag');
    expect(h.s().inBag).toBe(true);
    h.drag('bag', 'home');
    expect(h.out.won).toContain('保温袋');
    expect(MELT_DIST).toBeGreaterThan(0);
  });

  it('25 仙人掌：浇水失败；搬到窗台过关', () => {
    const h = play('cactus', shape);
    h.drag('can', 'abovePot');
    expect(h.out.failed).toContain('淹死');
    const h2 = play('cactus', shape);
    h2.drag('pot', 'sill');
    expect(h2.s().sunny).toBe(true);
    h2.tick(1100);
    expect(h2.out.won).toContain('太阳');
  });

  it('26 贴膜：直接刮剩一个泡；掀角→胶带粘灰→放下→刮平', () => {
    const h = play('screen-film', shape);
    const scrape = () => {
      const top = h.t('scrapeTop');
      const bottom = h.t('scrapeBottom');
      const card = h.t('card');
      h.level.pointerDown(card);
      h.level.pointerMove(top);
      for (let i = 1; i <= 10; i++) h.level.pointerMove({ x: top.x, y: top.y + ((bottom.y - top.y) * i) / 10 });
      h.level.pointerUp(bottom);
      h.tick(300);
    };
    scrape();
    expect(h.s().bubbles).toBe(0);
    expect(h.s().dust).toBe(true);
    expect(h.lastToast()).toContain('刮不掉');
    expect(h.out.won).toBeNull();
    h.drag('corner', 'cornerTo');
    expect(h.s().lifted).toBe(true);
    h.drag('tape', 'dust');
    expect(h.s().dust).toBe(false);
    h.tick(300);
    h.tap('flap');
    expect(h.s().lifted).toBe(false);
    h.drag('card', 'scrapeTop');
    h.tick(300);
    scrape();
    h.tick(400);
    expect(h.out.won).toContain('气泡');
  });

  it('26 贴膜：膜掀起来时刮无效', () => {
    const h = play('screen-film', shape);
    h.drag('corner', 'cornerTo');
    h.drag('card', 'scrapeTop');
    expect(h.lastToast()).toContain('先把膜放下来');
  });

  it('27 禾苗：往上拔失败', () => {
    const h = play('seedlings', shape);
    h.drag('sprout', 'sproutUp');
    expect(h.out.failed).toContain('拔苗助长');
  });

  it('27 禾苗：浇水后等三天三夜长高', () => {
    const h = play('seedlings', shape);
    h.tap('sprout');
    expect(h.s().taps).toBe(1);
    h.drag('can', 'field');
    expect(h.s().watered).toBe(true);
    h.tick(GROW_MS / 2);
    expect(h.out.won).toBeNull();
    h.tick(GROW_MS / 2 + 300);
    expect(h.s().height).toBe(120);
    expect(h.out.won).toContain('三天三夜');
  });

  it('28 相亲：点人只会嗯嗯；两部手机都收进盒子过关', () => {
    const h = play('blind-date', shape);
    h.tap('personL');
    expect(h.s().pokes).toBe(1);
    h.drag('phoneL', 'box');
    expect(h.s().stored).toBe(1);
    expect(h.out.won).toBeNull();
    h.drag('phoneR', { x: 380, y: 60 });
    h.tick(300);
    expect(h.s().stored).toBe(1);
    h.drag('phoneR', 'box');
    expect(h.s().chatting).toBe(true);
    h.tick(1000);
    expect(h.out.won).toContain('聊得');
  });

  it('29 耳机线：拉两头越拉越紧；剪刀失败；提插头到高处过关', () => {
    const h = play('earphones', shape);
    h.drag('budL', 'budAway');
    expect(h.s().tight).toBe(1);
    h.tick(300);
    h.drag('plug', { x: 200, y: 200 });
    h.tick(400);
    expect(h.s().freed).toBe(false);
    h.drag('plug', 'top');
    expect(h.s().freed).toBe(true);
    h.tick(1600);
    expect(h.out.won).toContain('自己就开了');
    const h2 = play('earphones', shape);
    h2.drag('scissors', 'knot');
    expect(h2.out.failed).toContain('还能用');
  });

  it('30 蛋糕：猫狗室友都有不在场反应，点屏幕最下方的手过关', () => {
    const h = play('cake', shape);
    h.tap('plate');
    expect(h.s().say).toBe('plate');
    h.tap('cat');
    h.tap('dog');
    expect(h.out.won).toBeNull();
    h.tap('roommate');
    expect(h.s().asked).toBe(3);
    expect(h.lastToast()).toContain('奶油脚印');
    h.tick(2500);
    expect(h.s().say).toBeNull();
    // 手在可见区域的最下方
    const hand = h.t('hand');
    const b = h.level['host'].bounds;
    expect(hand.y).toBeGreaterThan(b.y + b.h - 60);
    h.tap('hand');
    expect(h.s().found).toBe(true);
    h.tick(1400);
    expect(h.out.won).toBe('原来是你自己！');
  });

  it('30 蛋糕：不问嫌疑人直接点手也能过（线索一直在画面里）', () => {
    const h = play('cake', shape);
    h.tap('hand');
    h.tick(1400);
    expect(h.out.won).toBe('原来是你自己！');
  });
});
