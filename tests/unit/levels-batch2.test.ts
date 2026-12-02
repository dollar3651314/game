/**
 * 第 8–20 关无头通关测试 + 关卡顺序。
 * 桩 host 带可控时钟（host.now），用来测快划速度；每关在普通/超高/超宽三种可见区域里各跑一遍。
 */
import { describe, expect, it } from 'vitest';
import type { Rect, Vec2 } from '../../src/core/geom';
import { LEVELS } from '../../src/levels';
import type { Level, LevelHost } from '../../src/levels/level';
import { HOLD_MS, WAIT_MS } from '../../src/levels/l10-dont-press-2';
import { RED_MS } from '../../src/levels/l13-crosswalk';
import { FOG_BACK_MS } from '../../src/levels/l19-foggy-mirror';

type Shape = 'normal' | 'tall' | 'wide';

function boundsFor(shape: Shape, h: number): Rect {
  if (shape === 'tall') return { x: 0, y: -150, w: 400, h: 860 };
  if (shape === 'wide') return { x: -120, y: 0, w: 640, h };
  return { x: 0, y: 0, w: 400, h };
}

function play(id: string, shape: Shape = 'normal') {
  const def = LEVELS.find((l) => l.id === id);
  if (!def) throw new Error(id);
  let now = 1000;
  const out = { won: null as string | null, failed: null as string | null, toasts: [] as string[] };
  const host: LevelHost = {
    bounds: boundsFor(shape, def.designHeight ?? 400),
    unitPx: 1,
    toast: (m) => out.toasts.push(m),
    win: (m) => (out.won = m),
    fail: (m) => (out.failed = m),
    random: () => 0.37,
    vibrate: () => {},
    now: () => now,
  };
  const level: Level = def.create(host);
  level.setup();
  const tick = (ms: number) => {
    for (let left = ms; left > 0; left -= 16) {
      const d = Math.min(16, left);
      now += d;
      level.tick(d);
    }
  };
  const t = (name: string): Vec2 => {
    const p = level.debugTargets()[name];
    if (!p) throw new Error(`no target ${name}`);
    return { ...p };
  };
  const at = (p: Vec2 | string): Vec2 => (typeof p === 'string' ? t(p) : p);
  const h = {
    level,
    out,
    t,
    tick,
    s: () => level.debugState(),
    lastToast: () => out.toasts.at(-1) ?? '',
    tap(p: Vec2 | string) {
      const q = at(p);
      level.pointerDown(q);
      level.pointerUp(q);
    },
    /** 拖动：steps 步，每步间隔 stepMs 毫秒（同时推进关卡时间） */
    drag(from: Vec2 | string, to: Vec2 | string, steps = 8, stepMs = 16) {
      const a = at(from);
      const b = at(to);
      level.pointerDown(a);
      for (let i = 1; i <= steps; i++) {
        tick(stepMs);
        level.pointerMove({ x: a.x + ((b.x - a.x) * i) / steps, y: a.y + ((b.y - a.y) * i) / steps });
      }
      level.pointerUp(b);
    },
    /** 按住 ms 毫秒再松手 */
    hold(p: Vec2 | string, ms: number) {
      const q = at(p);
      level.pointerDown(q);
      tick(ms);
      if (!level.finished) level.pointerUp(q);
    },
  };
  return h;
}

describe('关卡顺序（docs/关卡清单.md）', () => {
  it('1–20 关 id 顺序', () => {
    // 只核对前 20 关；第 21 关起由 levels-batch3.test.ts 核对
    expect(LEVELS.slice(0, 20).map((l) => l.id)).toEqual([
      'sheep',
      'odd-char',
      'dont-press',
      'elephant',
      'clock-in',
      'pour-water',
      'wake-up',
      'find-phone',
      'elevator',
      'dont-press-2',
      'cool-noodles',
      'wifi-cat',
      'crosswalk',
      'heaviest',
      'milk-tea',
      'dog-sit',
      'toothpaste',
      'chips',
      'foggy-mirror',
      'giraffe-fridge',
    ]);
  });

  it('题目不超过 14 字，提示非空', () => {
    for (const l of LEVELS) {
      expect(Array.from(l.question).length).toBeLessThanOrEqual(14);
      expect(l.hint.length).toBeGreaterThan(0);
    }
  });
});

describe.each<Shape>(['normal', 'tall', 'wide'])('第 8–20 关通关（%s）', (shape) => {
  it('8 找手机：翻沙发、拉抽屉、问室友都不是，点他手里的手机', () => {
    const h = play('find-phone', shape);
    h.tap('cushion');
    expect(h.lastToast()).toContain('遥控器');
    h.tick(300);
    h.tap('drawer');
    expect(h.lastToast()).toContain('袜子');
    h.tap('roommate');
    expect(h.s().pokes).toBe(1);
    expect(h.out.won).toBeNull();
    h.tap('phone');
    expect(h.out.won).toContain('手里');
  });

  it('9 电梯：狂按电梯楼层反而往上走，走楼梯过关', () => {
    const h = play('elevator', shape);
    h.tap('button');
    h.tap('button');
    expect(h.s().floor).toBeGreaterThan(15);
    expect(h.out.won).toBeNull();
    h.tap('stairs');
    h.tick(900);
    expect(h.out.won).toContain('一层楼');
  });

  it('10 这次也别点：等待被识破、点会被吐槽、按住 2 秒过关', () => {
    const h = play('dont-press-2', shape);
    h.tick(WAIT_MS + 50);
    expect(h.s().waits).toBe(1);
    expect(h.lastToast()).toContain('上次那招');
    expect(h.out.won).toBeNull();
    h.tap('button');
    expect(h.s().presses).toBe(1);
    h.hold('button', 800);
    expect(h.s().presses).toBe(2);
    expect(h.out.won).toBeNull();
    h.hold('button', HOLD_MS + 50);
    expect(h.out.won).toContain('没说别「按」');
  });

  it('10 按住时不会因等待计时被吐槽', () => {
    const h = play('dont-press-2', shape);
    h.tick(WAIT_MS - 500);
    h.level.pointerDown(h.t('button'));
    h.tick(1000);
    expect(h.s().waits).toBe(0);
    h.level.pointerCancel();
    expect(h.s().holding).toBe(false);
  });

  it('11 面太烫：扇风只会手酸，插上风扇插头过关', () => {
    const h = play('cool-noodles', shape);
    const bowl = h.t('bowl');
    h.level.pointerDown(bowl);
    for (let i = 0; i < 12; i++) h.level.pointerMove({ x: bowl.x + (i % 2 ? 60 : -60), y: bowl.y });
    h.level.pointerUp(bowl);
    expect(h.s().fanned).toBeGreaterThan(0);
    expect(h.lastToast()).toContain('手都酸了');
    h.tick(3000);
    expect(h.out.won).toBeNull();
    h.drag('plug', { x: 200, y: 360 });
    h.tick(400);
    expect(h.s().plugged).toBe(false);
    h.drag('plug', 'socket');
    expect(h.s().plugged).toBe(true);
    h.tick(1600);
    expect(h.out.won).toContain('入口');
  });

  it('12 信号：拖手机没用，把猫从路由器上拖下来', () => {
    const h = play('wifi-cat', shape);
    h.drag('phone', 'corner');
    expect(h.lastToast()).toContain('一格');
    expect(h.s().bars).toBe(1);
    h.drag('cat', 'router');
    h.tick(300);
    expect(h.s().catOff).toBe(false);
    h.drag('cat', 'floor');
    expect(h.s().bars).toBe(4);
    h.tick(600);
    expect(h.out.won).toContain('满格');
  });

  it('13 过马路：红灯点他只给提示，绿灯再点安全通过', () => {
    const h = play('crosswalk', shape);
    h.tap('person');
    expect(h.lastToast()).toContain('红灯');
    expect(h.out.failed).toBeNull();
    h.tick(RED_MS - 500);
    h.tap('person');
    expect(h.s().crossing).toBe(false);
    h.tick(600);
    expect(h.s().green).toBe(true);
    h.tap('person');
    expect(h.s().crossing).toBe(true);
    h.tick(1600);
    expect(h.out.won).toContain('安全');
  });

  it('15 奶茶：慢慢戳吸管会弯，快速往下划插进去', () => {
    const h = play('milk-tea', shape);
    // 慢：每 50ms 移动 10
    h.drag('straw', 'below', 16, 50);
    expect(h.s().bends).toBe(1);
    expect(h.s().inside).toBe(false);
    h.tick(1000);
    expect(h.s().bent).toBe(false);
    // 快：3 步共 30ms
    h.drag('straw', 'below', 3, 10);
    expect(h.s().inside).toBe(true);
    h.tick(700);
    expect(h.out.won).toContain('啵');
  });

  it('15 奶茶：拖一半松手回到原位', () => {
    const h = play('milk-tea', shape);
    const s = h.t('straw');
    h.drag(s, { x: s.x, y: s.y + 10 }, 3, 50);
    h.tick(300);
    expect(h.s().tip).toBe(196);
  });

  it('16 狗：点它只会跳，喂到嘴边被吃掉，举到头顶它坐下', () => {
    const h = play('dog-sit', shape);
    h.tap('dog');
    expect(h.s().taps).toBe(1);
    h.drag('treat', 'mouth');
    expect(h.s().eaten).toBe(1);
    expect(h.s().treatVisible).toBe(false);
    h.tick(800);
    expect(h.s().treatVisible).toBe(true);
    h.drag('treat', 'aboveHead');
    expect(h.s().sitting).toBe(true);
    h.tick(700);
    expect(h.out.won).toContain('坐下');
  });

  it('16 狗：举在头顶不松手也会坐下', () => {
    const h = play('dog-sit', shape);
    const from = h.t('treat');
    const to = h.t('aboveHead');
    h.level.pointerDown(from);
    h.level.pointerMove(to);
    h.tick(800);
    expect(h.s().sitting).toBe(true);
  });

  it('17 牙膏：捏不出来，从中间划不算，从尾巴卷到头挤出来', () => {
    const h = play('toothpaste', shape);
    h.tap('middle');
    expect(h.s().squeezes).toBe(1);
    expect(h.lastToast()).toContain('捏');
    h.drag('head', 'tail');
    expect(h.s().progress).toBe(0);
    h.drag('middle', 'head');
    expect(h.s().progress).toBe(0);
    h.drag('tail', 'middle');
    expect(h.s().progress as number).toBeGreaterThan(0.4);
    expect(h.out.won).toBeNull();
    h.drag('middle', 'head');
    expect(h.s().done).toBe(true);
    h.tick(700);
    expect(h.out.won).toContain('牙膏');
  });

  it('18 薯片：「此处撕开」撕不开，翻面从小缺口撕', () => {
    const h = play('chips', shape);
    h.drag('cutFrom', 'cutTo');
    expect(h.s().tries).toBe(1);
    expect(h.lastToast()).toContain('此处撕开');
    h.tap('bag');
    h.tick(400);
    expect(h.s().back).toBe(true);
    h.drag('cutFrom', 'cutTo');
    expect(h.s().torn).toBe(true);
    h.tick(800);
    expect(h.out.won).toContain('背面');
  });

  it('18 薯片：再点一下翻回正面；翻面中不响应', () => {
    const h = play('chips', shape);
    h.tap('bag');
    h.tap('bag');
    expect(h.s().flips).toBe(1);
    h.tick(400);
    h.tap('bag');
    h.tick(400);
    expect(h.s().back).toBe(false);
  });

  it('19 镜子：不开排气扇擦完雾会回来，开了再擦过关', () => {
    const h = play('foggy-mirror', shape);
    const wipe = () => {
      const tl = h.t('mirrorTL');
      const br = h.t('mirrorBR');
      h.level.pointerDown(tl);
      for (let row = 0; row <= 9; row++) {
        const y = tl.y + ((br.y - tl.y) * row) / 9;
        h.level.pointerMove({ x: row % 2 ? tl.x : br.x, y });
        h.level.pointerMove({ x: row % 2 ? br.x : tl.x, y });
      }
      h.level.pointerUp(br);
    };
    wipe();
    expect(h.s().ratio as number).toBeGreaterThan(0.9);
    expect(h.out.won).toBeNull();
    h.tick(FOG_BACK_MS + 1500);
    expect(h.s().fogBacks).toBe(1);
    expect(h.s().ratio as number).toBeLessThan(0.1);
    expect(h.lastToast()).toContain('雾气');
    h.tap('switch');
    expect(h.s().fan).toBe(true);
    wipe();
    h.tick(400);
    expect(h.out.won).toContain('泡沫');
  });

  it('20 长颈鹿：直接塞满了；开门→请出大象→放长颈鹿→关门', () => {
    const h = play('giraffe-fridge', shape);
    h.drag('giraffe', 'fridge');
    expect(h.s().fulls).toBe(1);
    expect(h.lastToast()).toContain('满了');
    h.tick(400);
    h.tap('door');
    expect(h.s().doorOpen).toBe(true);
    h.tick(400);
    h.drag('giraffe', 'fridge');
    expect(h.s().fulls).toBe(2);
    expect(h.lastToast()).toContain('大象');
    h.tick(400);
    h.drag('elephant', 'outside');
    expect(h.s().eleOut).toBe(true);
    h.tick(300);
    h.drag('giraffe', 'fridge');
    expect(h.s().girIn).toBe(true);
    h.tick(400);
    h.tap('door');
    h.tick(600);
    expect(h.out.won).toContain('四步');
  });
});

describe('评审回归', () => {
  it('17 牙膏：沿管子一路点按不会过关', () => {
    const h = play('toothpaste');
    for (const x of [270, 205, 140, 112]) h.tap({ x, y: 170 });
    h.tick(700);
    expect(h.s().progress).toBe(0);
    expect(h.out.won).toBeNull();
  });

  it('15 奶茶：按下停顿 60ms 再快划能插进去', () => {
    const h = play('milk-tea');
    const a = h.t('straw');
    h.level.pointerDown(a);
    h.tick(60);
    for (let i = 1; i <= 8; i++) {
      h.tick(16);
      h.level.pointerMove({ x: a.x, y: a.y + i * 24 });
      if (h.s().inside || h.s().bent) break;
    }
    expect(h.s().inside).toBe(true);
  });

  it('19 镜子：雾气回来要完全盖满，而不是停在半透明', () => {
    const h = play('foggy-mirror');
    const tl = h.t('mirrorTL');
    const br = h.t('mirrorBR');
    h.level.pointerDown(tl);
    for (let row = 0; row <= 9; row++) {
      const y = tl.y + ((br.y - tl.y) * row) / 9;
      h.level.pointerMove({ x: row % 2 ? tl.x : br.x, y });
      h.level.pointerMove({ x: row % 2 ? br.x : tl.x, y });
    }
    h.level.pointerUp(br);
    h.tick(FOG_BACK_MS + 3000);
    expect(h.s().fogFull).toBe(true);
  });

  it('10 「第二次」标签不放在右上角（避免像广告的关闭/跳过按钮）', () => {
    const h = play('dont-press-2');
    const tag = h.t('tag');
    expect(tag.x < 200 || tag.y > 120).toBe(true);
  });
});

describe('评审回归：15 奶茶 停顿 × 事件间隔 × 速度', () => {
  for (const pause of [0, 40, 120, 300]) {
    for (const gap of [8, 16, 33, 50, 100]) {
      for (const speed of [0.45, 0.8, 1.5]) {
        it(`停顿 ${pause}ms、间隔 ${gap}ms、速度 ${speed} → ${speed >= 0.8 ? '插进去' : '弯了'}`, () => {
          const h = play('milk-tea');
          const a = h.t('straw');
          h.level.pointerDown(a);
          h.tick(pause);
          let y = a.y;
          for (let i = 0; i < 40 && !h.s().inside && !h.s().bent; i++) {
            h.tick(gap);
            y += speed * gap;
            h.level.pointerMove({ x: a.x, y });
          }
          h.level.pointerUp({ x: a.x, y });
          expect(h.s().inside).toBe(speed >= 0.8);
        });
      }
    }
  }
});

describe('评审回归：15 奶茶 划过封口后原地抬起', () => {
  // 停顿 × 速度 × 事件间隔；越过封口膜后手指不再移动，过一个事件间隔原地抬起
  for (const pause of [0, 30, 60, 89, 120, 300]) {
    for (const speed of [0.3, 0.45, 1.5, 4, 10]) {
      for (const gap of [8, 16, 33, 100]) {
        it(`停顿 ${pause}ms、速度 ${speed}、间隔 ${gap}ms → ${speed >= 1.5 ? '插进去' : '弯了'}`, () => {
          const h = play('milk-tea');
          const a = h.t('straw');
          h.level.pointerDown(a);
          h.tick(pause);
          let y = a.y;
          // 移动直到吸管头越过封口膜（再动就会被判定）
          for (let i = 0; i < 60 && y - a.y < 40; i++) {
            h.tick(gap);
            y += speed * gap;
            h.level.pointerMove({ x: a.x, y });
          }
          h.tick(gap);
          h.level.pointerUp({ x: a.x, y });
          expect(h.s().inside).toBe(speed >= 1.5);
          expect(h.s().bends).toBe(speed >= 1.5 ? 0 : 1);
        });
      }
    }
  }
});
