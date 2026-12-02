/** 第 31–40 关无头通关测试 + 关卡顺序（普通/超高/超宽三种可见区域各跑一遍） */
import { describe, expect, it } from 'vitest';
import { LEVELS } from '../../src/levels';
import { CROWDED_MS } from '../../src/levels/l32-rush-hour';
import { LINE, STEEP_MS } from '../../src/levels/l35-instant-noodles';
import { play, type Shape } from './harness';

describe('关卡顺序（docs/关卡清单.md）第 31–40 关', () => {
  it('31–40 关 id 顺序', () => {
    expect(LEVELS.slice(30, 40).map((l) => l.id)).toEqual([
      'crow-water',
      'rush-hour',
      'seesaw',
      'boat-sword',
      'instant-noodles',
      'tortoise-hare',
      'barbell',
      'moon-photo',
      'light-bulb',
      'video-meeting',
    ]);
  });
});

describe.each<Shape>(['normal', 'tall', 'wide'])('第 31–40 关通关（%s）', (shape) => {
  it('31 乌鸦：五颗石子丢完水还不够；吸管插进瓶子过关', () => {
    const h = play('crow-water', shape);
    for (let i = 0; i < 5; i++) {
      h.drag('stone', 'mouth');
      h.tick(350);
    }
    expect(h.s().dropped).toBe(5);
    expect(h.lastToast()).toContain('还差');
    expect(h.out.won).toBeNull();
    h.drag('straw', 'mouth');
    expect(h.s().strawIn).toBe(true);
    h.tick(800);
    expect(h.out.won).toContain('吸管');
  });

  it('32 地铁：硬挤被弹回；等空车来了再点他', () => {
    const h = play('rush-hour', shape);
    h.drag('guy', 'door');
    expect(h.s().bounces).toBe(1);
    h.tick(300);
    h.tap('guy');
    expect(h.s().taps).toBe(1);
    expect(h.out.won).toBeNull();
    h.tick(CROWDED_MS + 1800);
    expect(h.s().phase).toBe('empty');
    h.tap('guy');
    h.tick(700);
    expect(h.out.won).toContain('下一班');
  });

  it('33 跷跷板：加玩具不够；把大人挪到平衡点', () => {
    const h = play('seesaw', shape);
    h.drag('toy0', 'kidSide');
    h.drag('toy1', 'kidSide');
    expect(h.s().toys).toBe(2);
    expect(h.s().torque as number).toBeGreaterThan(0);
    expect(h.out.won).toBeNull();
    h.drag('adult', { x: 190, y: h.t('adult').y });
    expect(h.s().balanced).toBe(false);
    h.tick(200);
    h.drag('adult', 'balance');
    expect(h.s().balanced).toBe(true);
    h.tick(800);
    expect(h.out.won).toContain('杠杆');
  });

  it('34 刻舟求剑：点记号不对；点船后冒泡的水面', () => {
    const h = play('boat-sword', shape);
    h.tick(1000);
    h.tap('mark');
    expect(h.s().marks).toBe(1);
    expect(h.lastToast()).toContain('不会跟着船走');
    h.tap('splash');
    h.tick(800);
    expect(h.out.won).toContain('刻舟求剑');
  });

  it('35 泡面：倒水到线 → 盖子翘起 → 书压住 → 等三圈', () => {
    const h = play('instant-noodles', shape);
    h.drag('book', 'lid');
    expect(h.lastToast()).toContain('先倒热水');
    h.tick(300);
    const k = h.t('kettle');
    h.level.pointerDown(k);
    h.tick(400);
    h.level.pointerUp(k);
    expect(h.lastToast()).toContain('内侧线');
    h.level.pointerDown(k);
    while ((h.s().level as number) < LINE + 0.05) h.tick(16);
    h.level.pointerUp(k);
    expect(h.s().poured).toBe(true);
    h.drag('book', 'lid');
    expect(h.s().pressed).toBe(true);
    h.tick(STEEP_MS - 300);
    expect(h.out.won).toBeNull();
    h.tick(400);
    expect(h.out.won).toContain('开吃');
  });

  it('35 泡面：一直倒会溢出失败', () => {
    const h = play('instant-noodles', shape);
    h.level.pointerDown(h.t('kettle'));
    h.tick(2000);
    expect(h.out.failed).toContain('溢');
  });

  it('36 龟兔：叫醒兔子跑两步又睡；乌龟骑上去再叫醒，一起冲线', () => {
    const h = play('tortoise-hare', shape);
    h.tap('rabbit');
    h.tick(800);
    expect(h.s().wakes).toBe(1);
    expect(h.s().asleep).toBe(true);
    h.drag('turtle', 'rabbitBack');
    expect(h.s().riding).toBe(true);
    h.tap('rabbit');
    h.tick(1200);
    expect(h.out.won).toContain('并列第一');
  });

  it('37 杠铃：太重连点只会脸红（量力而行）；减片后举起', () => {
    const h = play('barbell', shape);
    for (let i = 0; i < 5; i++) h.tap('lifter');
    expect(h.lastToast()).toContain('量力而行');
    expect(h.s().lift).toBe(0);
    for (const side of ['plateL', 'plateL', 'plateR', 'plateR']) h.drag(side, 'rack');
    expect(h.s().plates).toEqual([1, 1]);
    for (let i = 0; i < 4; i++) h.tap('lifter');
    expect(h.s().lifted).toBe(true);
    h.tick(600);
    expect(h.out.won).toContain('量力而行');
    // 合规：文案里不出现受伤相关字眼
    for (const m of [...h.out.toasts, h.out.won ?? '']) expect(m).not.toMatch(/伤|疼|痛|血/);
  });

  it('38 摘月亮：跳起来够不着；挪到手指捏住月亮再按快门', () => {
    const h = play('moon-photo', shape);
    h.tap('boy');
    expect(h.lastToast()).toContain('够不着');
    h.tap('shutter');
    expect(h.s().shots).toBe(1);
    expect(h.out.won).toBeNull();
    h.drag('boy', 'align');
    expect(h.s().aligned).toBe(true);
    h.tap('shutter');
    h.tick(800);
    expect(h.out.won).toContain('月亮');
  });

  it('39 换灯泡：不断电直接换判失败', () => {
    const h = play('light-bulb', shape);
    h.drag('newBulb', 'socket');
    expect(h.out.failed).toContain('先关开关');
    expect(h.out.won).toBeNull();
  });

  it('39 换灯泡：关开关 → 换灯泡 → 开灯', () => {
    const h = play('light-bulb', shape);
    h.tap('oldBulb');
    expect(h.lastToast()).toContain('通着电');
    h.tap('switch');
    expect(h.s().on).toBe(false);
    h.drag('newBulb', 'socket');
    expect(h.s().replaced).toBe(true);
    expect(h.out.failed).toBeNull();
    h.tap('switch');
    h.tick(600);
    expect(h.out.won).toContain('先断电');
  });

  it('39 换灯泡：只有安全做法能过（开关开着时换了也不过）', () => {
    const h = play('light-bulb', shape);
    h.tap('switch');
    h.tap('switch');
    expect(h.s().on).toBe(true);
    h.drag('newBulb', 'socket');
    expect(h.out.failed).not.toBeNull();
  });

  it('40 视频会议：直接入会被拦；掰屏幕、挡晾衣架、入会，猫走过键盘', () => {
    const h = play('video-meeting', shape);
    h.tap('join');
    expect(h.lastToast()).toContain('睡裤');
    h.drag('screenTop', 'screenUp');
    expect(h.s().pantsHidden).toBe(true);
    h.tap('join');
    expect(h.lastToast()).toContain('晾衣架');
    h.drag('plant', 'rack');
    expect(h.s().rackCovered).toBe(true);
    h.tap('join');
    expect(h.s().joined).toBe(true);
    h.tick(1800);
    expect(h.out.won).toBeNull();
    h.tick(300);
    expect(h.out.won).toContain('猫');
  });
});
