/** 第 41–50 关无头通关测试 + 上一批评审的小修 */
import { describe, expect, it } from 'vitest';
import { play } from './harness';

describe('评审小修（第 33、40 关）', () => {
  it('33 跷跷板：点一下大人不会跳位', () => {
    const h = play('seesaw');
    const a = h.t('adult');
    const before = h.s().torque;
    // 点在大人身上偏一点的位置
    h.tap({ x: a.x + 20, y: a.y });
    expect(h.s().torque).toBe(before);
  });

  it('33 跷跷板：在平衡点 ±12 内松手就能吸附平衡', () => {
    for (const off of [-12, 12]) {
      const h = play('seesaw');
      const bal = h.t('balance');
      h.drag('adult', { x: bal.x + off, y: bal.y });
      expect(h.s().balanced).toBe(true);
    }
  });

  it('40 视频会议：猫踩键盘打出的是中文拟声词，不是英文', async () => {
    const mod = await import('../../src/levels/l40-video-meeting');
    expect(mod.CAT_TYPED).toMatch(/喵/);
    expect(mod.CAT_TYPED).not.toMatch(/[A-Za-z]/);
  });
});

import { LEVELS } from '../../src/levels';
import { CLOUD_MS } from '../../src/levels/l42-laundry';
import { ARRIVE_MS } from '../../src/levels/l45-bus';
import { ROOM_TILT } from '../../src/levels/l47-tilted-room';
import { CODE } from '../../src/levels/l49-parcel-locker';
import { HOLD_MS as HOLD3, WAIT_MS as WAIT3 } from '../../src/levels/l50-dont-press-3';
import type { Shape } from './harness';

describe('关卡顺序（docs/关卡清单.md）第 41–50 关', () => {
  it('41–50 关 id 顺序；第 50 关题目栏可交互', () => {
    expect(LEVELS.slice(40, 50).map((l) => l.id)).toEqual([
      'kite',
      'laundry',
      'falling-phone',
      'bedtime',
      'bus',
      'sheep-pen',
      'tilted-room',
      'microwave',
      'parcel-locker',
      'dont-press-3',
    ]);
    expect(LEVELS[49].titleInteractive).toBe(true);
    expect(LEVELS.filter((l) => l.titleInteractive).map((l) => l.id)).toEqual(['dont-press-3']);
  });
});

describe.each<Shape>(['normal', 'tall', 'wide'])('第 41–50 关通关（%s）', (shape) => {
  it('41 风筝：顺风跑风筝在地上拖；点他转身迎风再按住跑', () => {
    const h = play('kite', shape);
    h.hold('field', 1000);
    expect(h.s().drags).toBe(1);
    expect(h.s().lift).toBe(0);
    h.tap('kid');
    expect(h.s().facing).toBe(-1);
    h.hold('field', 1800);
    expect(h.s().flying).toBe(true);
    h.tick(500);
    expect(h.out.won).toContain('迎着风');
  });

  it('42 收衣服：袜子要先点夹子；全收完过关', () => {
    const h = play('laundry', shape);
    h.tap('sock');
    expect(h.s().sockTries).toBe(1);
    for (const k of ['shirt', 'pants', 'towel']) h.tap(k);
    h.tap('clip');
    h.tap('sock');
    h.tick(300);
    expect(h.out.won).toContain('收完');
  });

  it('42 收衣服：乌云到了还没收完就淋湿重来', () => {
    const h = play('laundry', shape);
    h.tap('shirt');
    h.tick(CLOUD_MS + 50);
    expect(h.out.failed).toContain('淋湿');
  });

  it('43 接手机：点手机推下去失败；靠垫拖到下方接住', () => {
    const h = play('falling-phone', shape);
    h.tap('phone');
    h.tick(600);
    expect(h.out.failed).toContain('手滑');
    const h2 = play('falling-phone', shape);
    h2.drag('cushion', 'underEdge');
    h2.tick(9000);
    expect(h2.out.won).toContain('接住');
  });

  it('43 接手机：什么都不做手机自己滑下去', () => {
    const h = play('falling-phone', shape);
    h.tick(9000);
    expect(h.out.failed).not.toBeNull();
  });

  it('44 睡觉：关灯手机还亮；点手机被抢回；拿去充电过关', () => {
    const h = play('bedtime', shape);
    h.tap('switch');
    expect(h.lastToast()).toContain('手机还亮着');
    h.tap('phone');
    expect(h.s().grabs).toBe(1);
    h.drag('phone', 'charger');
    expect(h.s().charging).toBe(true);
    h.tick(1000);
    expect(h.out.won).toContain('充电');
  });

  it('45 公交：连点狂奔永远差一点；点对面进站那辆', () => {
    const h = play('bus', shape);
    for (let i = 0; i < 6; i++) {
      h.tap('guy');
      h.tick(100);
    }
    expect(h.s().taps).toBe(6);
    expect(h.s().gap as number).toBeGreaterThan(60);
    expect(h.lastToast()).toContain('方向');
    h.tick(ARRIVE_MS);
    h.tap('other');
    h.tick(600);
    expect(h.out.won).toContain('反方向');
  });

  it('46 羊圈：补上明显缺口羊还在跑；挪开灌木补第二个洞', () => {
    const h = play('sheep-pen', shape);
    h.drag('plank', 'gap1');
    expect(h.s().gap1Open).toBe(false);
    h.drag('plank', 'gap2');
    expect(h.s().gap2Open).toBe(true);
    expect(h.lastToast()).toContain('灌木挡着');
    h.tick(2000);
    expect(h.s().escaped).toBe(1);
    h.drag('bush', 'bushAway');
    expect(h.s().bushMoved).toBe(true);
    h.drag('plank', 'gap2');
    expect(h.out.won).toContain('亡羊补牢');
  });

  it('47 歪房间：转画会弹回；转房间摆正', () => {
    const h = play('tilted-room', shape);
    expect(h.s().roomA).toBeCloseTo(ROOM_TILT);
    h.drag('paintingEdge', 'paintingTurn');
    h.tick(500);
    expect(h.s().paintTries).toBe(1);
    expect(h.lastToast()).toContain('正的');
    h.drag('floorFrom', 'floorTo', 12);
    expect(Math.abs(h.s().roomA as number)).toBeLessThan(0.06);
    h.tick(600);
    expect(h.out.won).toContain('房间歪了');
  });

  it('47 歪房间：没转到位不算', () => {
    const h = play('tilted-room', shape);
    const a = h.t('floorFrom');
    h.drag(a, { x: a.x + 6, y: a.y - 2 }, 4);
    expect(h.s().done).toBe(false);
  });

  const turnKnob = (h: ReturnType<typeof play>) => {
    h.level.pointerDown(h.t('knobA'));
    for (const k of ['knobB', 'knobC', 'knobD']) {
      const from = h.t(k);
      for (let i = 0; i < 4; i++) h.level.pointerMove(from);
    }
    h.level.pointerUp(h.t('knobD'));
  };

  it('48 微波炉：不锈钢饭盒放进去转旋钮判失败', () => {
    const h = play('microwave', shape);
    h.drag('box', 'oven');
    expect(h.s().inside).toBe('box');
    turnKnob(h);
    expect(h.out.failed).toContain('金属');
  });

  it('48 微波炉：饭倒进瓷碗，碗放进去，转旋钮到 1 分钟', () => {
    const h = play('microwave', shape);
    turnKnob(h);
    expect(h.lastToast()).toContain('空');
    h.drag('box', 'bowl');
    expect(h.s().bowlRice).toBe(true);
    h.tick(300);
    h.drag('bowl', 'oven');
    expect(h.s().inside).toBe('bowl');
    turnKnob(h);
    expect(h.s().heating).toBe(true);
    h.tick(1400);
    expect(h.out.won).toContain('瓷碗');
    expect(h.out.failed).toBeNull();
  });

  it('49 快递柜：划走通知、输码、搬板凳', () => {
    const h = play('parcel-locker', shape);
    h.drag('banner', { ...h.t('banner'), x: h.t('banner').x + 20 });
    h.tick(300);
    expect(h.s().bannerGone).toBe(false);
    h.drag('banner', 'bannerAway');
    expect(h.s().bannerGone).toBe(true);
    for (const d of '1111') h.tap(`key:${d}`);
    h.tap('key:确定');
    expect(h.s().wrong).toBe(1);
    for (const d of CODE) h.tap(`key:${d}`);
    h.tap('key:确定');
    expect(h.s().open).toBe(true);
    h.tap('target');
    expect(h.lastToast()).toContain('够不着');
    h.drag('stool', 'underTarget');
    h.tick(1000);
    expect(h.out.won).toContain('快递到手');
  });

  it('50 别点（终）：等、点、按都不行；拖走「别」再点', () => {
    const h = play('dont-press-3', shape);
    h.tick(WAIT3 + 50);
    expect(h.s().waits).toBe(1);
    h.tap('button');
    expect(h.s().taps).toBe(1);
    h.hold('button', HOLD3 + 50);
    expect(h.s().holds).toBe(1);
    expect(h.lastToast()).toContain('按也不行');
    expect(h.out.won).toBeNull();
    // 「别」拖一点点会弹回
    const bie = h.t('bie');
    h.drag(bie, { x: bie.x + 5, y: bie.y + 5 }, 3);
    h.tick(300);
    expect(h.s().removed).toBe(false);
    h.drag('bie', 'trash');
    expect(h.s().removed).toBe(true);
    expect(h.s().title).toBe('千万点这个按钮');
    h.tick(800);
    h.tap('button');
    expect(h.s().pressed).toBe(true);
    h.tick(1100);
    expect(h.out.won).toContain('三部曲');
  });
});

describe('评审回归（PR #6）', () => {
  const turn = (h: ReturnType<typeof play>) => {
    h.level.pointerDown(h.t('knobA'));
    for (const k of ['knobB', 'knobC', 'knobD']) for (let i = 0; i < 4; i++) h.level.pointerMove(h.t(k));
    h.level.pointerUp(h.t('knobD'));
  };

  it('48 微波炉：先放空饭盒再放瓷碗——饭盒还在里面，拧旋钮必须失败', () => {
    const h = play('microwave');
    h.drag('box', 'bowl');
    h.tick(300);
    h.drag('box', 'oven');
    h.drag('bowl', 'oven');
    turn(h);
    expect(h.out.won).toBeNull();
    expect(h.out.failed).toContain('金属');
  });

  it('48 微波炉：先放瓷碗再塞饭盒——饭盒放不进去，加热是安全的', () => {
    const h = play('microwave');
    h.drag('box', 'bowl');
    h.tick(300);
    h.drag('bowl', 'oven');
    h.drag('box', 'oven');
    expect(h.s().inside).toBe('bowl');
    expect(h.lastToast()).toContain('已经有');
    h.tick(300);
    turn(h);
    h.tick(1400);
    expect(h.out.failed).toBeNull();
    expect(h.out.won).toContain('瓷碗');
  });

  it('48 微波炉：交换——拿出瓷碗换成饭盒会失败；拿出饭盒换成瓷碗能过', () => {
    const h = play('microwave');
    h.drag('box', 'bowl');
    h.tick(300);
    h.drag('bowl', 'oven');
    h.drag('bowl', { x: 186, y: 330 });
    h.tick(300);
    h.drag('box', 'oven');
    expect(h.s().inside).toBe('box');
    turn(h);
    expect(h.out.failed).toContain('金属');

    const h2 = play('microwave');
    h2.drag('box', 'bowl');
    h2.tick(300);
    h2.drag('box', 'oven');
    h2.drag('box', { x: 70, y: 326 });
    h2.tick(300);
    h2.drag('bowl', 'oven');
    expect(h2.s().inside).toBe('bowl');
    turn(h2);
    h2.tick(1400);
    expect(h2.out.won).toContain('瓷碗');
  });

  it('48 微波炉：饭盒（有饭）和瓷碗都往里放——仍然只能放一个；饭盒在里面必失败', () => {
    const h = play('microwave');
    h.drag('box', 'oven');
    h.drag('bowl', 'oven');
    expect(h.s().inside).toBe('box');
    turn(h);
    expect(h.out.failed).toContain('金属');
  });

  it('47 歪房间：不在地板上起手的随机拖动，一次都不会误过关；地板上起手仍能转', () => {
    let seed = 12345;
    const rnd = () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648;
    let wins = 0;
    let offFloor = 0;
    for (let n = 0; n < 400; n++) {
      const h = play('tilted-room');
      const from = { x: rnd() * 400, y: rnd() * 400 };
      if ((h.level as unknown as { onFloor(p: { x: number; y: number }): boolean }).onFloor(from)) continue;
      offFloor++;
      const to = { x: rnd() * 400, y: rnd() * 400 };
      h.drag(from, to, 6);
      h.tick(600);
      if (h.out.won) wins++;
    }
    expect(offFloor).toBeGreaterThan(150);
    expect(wins).toBe(0);
    const h = play('tilted-room');
    h.drag('floorFrom', 'floorTo', 12);
    h.tick(600);
    expect(h.out.won).toContain('房间歪了');
  });

  it('42 收衣服：最后一件在 7.9 秒点下去，飞行动画中倒计时到了也不算淋湿', () => {
    const h = play('laundry');
    for (const k of ['shirt', 'pants', 'towel']) h.tap(k);
    h.tap('clip');
    h.tick(CLOUD_MS - 100);
    h.tap('sock');
    h.tick(400);
    expect(h.out.failed).toBeNull();
    expect(h.out.won).toContain('收完');
  });

  it('49 快递柜：先把板凳放好再输码，开门后自动踩上去取件', () => {
    const h = play('parcel-locker');
    h.drag('stool', 'underTarget');
    h.drag('banner', 'bannerAway');
    for (const d of CODE) h.tap(`key:${d}`);
    h.tap('key:确定');
    h.tick(1000);
    expect(h.out.won).toContain('快递到手');
  });

  it('50 别点：扔掉的「别」不再画在浮层（不会盖住提示条）', () => {
    const h = play('dont-press-3');
    h.drag('bie', 'trash');
    h.tick(100);
    const texts: string[] = [];
    const ctx = new Proxy({} as Record<string | symbol, unknown>, {
      get: (t, k) => (k in t ? t[k] : k === 'fillText' ? (s: string) => texts.push(s) : () => {}),
      set: (t, k, v) => ((t[k] = v), true),
    });
    h.level.drawOverlay(ctx as unknown as CanvasRenderingContext2D);
    expect(texts).not.toContain('别');
    expect(texts).toContain('千');
  });
});
