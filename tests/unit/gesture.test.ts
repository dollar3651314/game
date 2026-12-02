import { describe, expect, it } from 'vitest';
import {
  LineCut,
  PathFollow,
  polylineLength,
  projectOnPolyline,
  RotateTracker,
  segmentsIntersect,
  SwipeTracker,
  wrapAngle,
} from '../../src/core/gesture';
import { EraseMask, drawMask } from '../../src/core/mask';

describe('SwipeTracker 快划测速', () => {
  it('快速向下划速度大，慢慢拖速度小', () => {
    const fast = new SwipeTracker();
    fast.down({ x: 0, y: 0 }, 0);
    fast.move({ x: 0, y: 60 }, 10);
    fast.up({ x: 0, y: 120 }, 20);
    expect(fast.vy).toBeCloseTo(6, 5);
    expect(fast.speed).toBeGreaterThan(5);
    expect(fast.dy).toBe(120);
    expect(fast.travel).toBe(120);
    expect(fast.active).toBe(false);

    const slow = new SwipeTracker();
    slow.down({ x: 0, y: 0 }, 0);
    for (let i = 1; i <= 10; i++) slow.move({ x: 0, y: i * 10 }, i * 50);
    expect(slow.vy).toBeCloseTo(0.2, 5);
  });

  it('只用最近窗口内的采样：先慢后快按快算', () => {
    const t = new SwipeTracker(90);
    t.down({ x: 0, y: 0 }, 0);
    t.move({ x: 0, y: 5 }, 500);
    t.move({ x: 0, y: 105 }, 520);
    expect(t.vy).toBeCloseTo(5, 5);
  });

  it('同一毫秒内的事件不会除零', () => {
    const t = new SwipeTracker();
    t.down({ x: 0, y: 0 }, 100);
    t.move({ x: 30, y: 40 }, 100);
    expect(Number.isFinite(t.speed)).toBe(true);
    expect(t.speed).toBe(50);
  });

  it('环形缓冲区写满后仍正确', () => {
    const t = new SwipeTracker(1000);
    t.down({ x: 0, y: 0 }, 0);
    for (let i = 1; i <= 30; i++) t.move({ x: i * 2, y: 0 }, i * 10);
    expect(t.vx).toBeCloseTo(0.2, 5);
    expect(t.dx).toBe(60);
  });

  it('未按下时 move 无效', () => {
    const t = new SwipeTracker();
    t.move({ x: 10, y: 10 }, 10);
    expect(t.travel).toBe(0);
  });
});

describe('线段相交 / 划线切割', () => {
  it('交叉、不相交、端点接触、共线', () => {
    const v = (x: number, y: number) => ({ x, y });
    expect(segmentsIntersect(v(0, 0), v(10, 10), v(0, 10), v(10, 0))).toBe(true);
    expect(segmentsIntersect(v(0, 0), v(10, 0), v(0, 5), v(10, 5))).toBe(false);
    expect(segmentsIntersect(v(0, 0), v(10, 0), v(10, 0), v(10, 10))).toBe(true);
    expect(segmentsIntersect(v(0, 0), v(10, 0), v(5, 0), v(20, 0))).toBe(true);
    expect(segmentsIntersect(v(0, 0), v(4, 0), v(5, 0), v(20, 0))).toBe(false);
  });

  it('LineCut：轨迹穿过目标线段才算', () => {
    const cut = new LineCut({ x: 100, y: 0 }, { x: 100, y: 50 });
    cut.down({ x: 50, y: 25 });
    expect(cut.move({ x: 90, y: 25 })).toBe(false);
    expect(cut.move({ x: 120, y: 30 })).toBe(true);
    expect(cut.crossed).toBe(true);
    cut.up();
    cut.down({ x: 50, y: 80 });
    expect(cut.move({ x: 150, y: 80 })).toBe(false);
    expect(cut.crossed).toBe(false);
  });
});

describe('PathFollow 沿路径滑动', () => {
  const pts = [
    { x: 300, y: 100 },
    { x: 100, y: 100 },
  ];

  it('投影与长度', () => {
    expect(polylineLength(pts)).toBe(200);
    const out = { s: 0, dist: 0 };
    projectOnPolyline({ x: 250, y: 120 }, pts, out);
    expect(out.s).toBe(50);
    expect(out.dist).toBe(20);
    const l = [
      { x: 0, y: 0 },
      { x: 10, y: 0 },
      { x: 10, y: 10 },
    ];
    projectOnPolyline({ x: 12, y: 8 }, l, out);
    expect(out.s).toBe(18);
  });

  it('从起点顺着划到终点：进度 1', () => {
    const f = new PathFollow(pts, 30, 60);
    expect(f.down({ x: 300, y: 105 })).toBe(true);
    for (let x = 290; x >= 100; x -= 10) f.move({ x, y: 100 + ((x / 10) % 2) * 10 });
    expect(f.done).toBe(true);
  });

  it('从中间/终点开始不算，反方向不算', () => {
    const f = new PathFollow(pts, 30, 60);
    expect(f.down({ x: 150, y: 100 })).toBe(false);
    f.move({ x: 100, y: 100 });
    expect(f.progress).toBe(0);
    f.up();
    f.down({ x: 300, y: 100 });
    f.move({ x: 320, y: 100 });
    expect(f.progress).toBe(0);
  });

  it('离开路径就断开，进度保留，可以接着划', () => {
    const f = new PathFollow(pts, 30, 60);
    f.down({ x: 300, y: 100 });
    f.move({ x: 220, y: 100 });
    expect(f.progress).toBeCloseTo(0.4);
    f.move({ x: 200, y: 200 });
    expect(f.following).toBe(false);
    f.move({ x: 150, y: 100 });
    expect(f.progress).toBeCloseTo(0.4);
    f.up();
    expect(f.down({ x: 225, y: 100 })).toBe(true);
    f.move({ x: 100, y: 100 });
    expect(f.done).toBe(true);
  });

  it('浏览器合并的大步移动只要贴着路径就算', () => {
    const f = new PathFollow(pts, 30, 60);
    f.down({ x: 300, y: 100 });
    f.move({ x: 100, y: 100 });
    expect(f.done).toBe(true);
  });
});

describe('RotateTracker 绕中心旋转', () => {
  it('累计角度，跨过 ±π 不跳变', () => {
    const r = new RotateTracker(0, 0);
    r.down({ x: 100, y: 0 });
    for (let i = 1; i <= 36; i++) {
      const a = (i / 36) * Math.PI * 2;
      r.move({ x: Math.cos(a) * 100, y: Math.sin(a) * 100 });
    }
    expect(r.total).toBeCloseTo(Math.PI * 2, 5);
  });

  it('逆时针为负，离中心太近的点忽略', () => {
    const r = new RotateTracker(0, 0, 20);
    r.down({ x: 100, y: 0 });
    expect(r.move({ x: 1, y: 1 })).toBe(0);
    r.move({ x: 0, y: -100 });
    expect(r.total).toBeCloseTo(-Math.PI / 2, 5);
  });

  it('wrapAngle', () => {
    expect(wrapAngle(Math.PI * 1.5)).toBeCloseTo(-Math.PI / 2);
    expect(wrapAngle(-Math.PI * 1.5)).toBeCloseTo(Math.PI / 2);
    expect(wrapAngle(Math.PI)).toBeCloseTo(Math.PI);
  });
});

describe('EraseMask 擦除遮罩', () => {
  it('擦圆、擦线、比例', () => {
    const m = new EraseMask(0, 0, 100, 100, 10, 10);
    expect(m.clearedRatio()).toBe(0);
    const n = m.eraseCircle(50, 50, 10);
    expect(n).toBeGreaterThan(0);
    expect(m.clearedRatio()).toBeCloseTo(n / 100);
    // 再擦同一处不重复计数
    expect(m.eraseCircle(50, 50, 10)).toBe(0);
    m.eraseLine(5, 5, 95, 5, 6);
    for (let c = 0; c < 10; c++) expect(m.cells[c]).toBe(0);
  });

  it('越界擦除安全', () => {
    const m = new EraseMask(0, 0, 100, 100, 10, 10);
    expect(m.eraseCircle(-50, -50, 10)).toBe(0);
    m.eraseCircle(0, 0, 15);
    expect(m.cells[0]).toBe(0);
  });

  it('雾气回来：regrow 逐渐覆盖', () => {
    const m = new EraseMask(0, 0, 100, 100, 10, 10);
    m.fill(0);
    expect(m.clearedRatio()).toBe(1);
    m.regrow(100);
    expect(m.clearedRatio()).toBe(1);
    m.regrow(100);
    expect(m.clearedRatio()).toBe(0);
    m.regrow(1000);
    expect(m.cells[0]).toBe(255);
  });

  it('drawMask 合并同档位的相邻格子', () => {
    const m = new EraseMask(0, 0, 100, 100, 10, 10);
    let rects = 0;
    const g = { fillStyle: '', fillRect: () => rects++ } as unknown as CanvasRenderingContext2D;
    drawMask(g, m, '255,255,255');
    expect(rects).toBe(10);
    m.fill(0);
    rects = 0;
    drawMask(g, m, '255,255,255');
    expect(rects).toBe(0);
    m.fill(255);
    m.eraseCircle(55, 55, 4);
    rects = 0;
    drawMask(g, m, '255,255,255');
    expect(rects).toBe(11);
  });
});

describe('评审回归：按下后停顿再快划', () => {
  // 按下 → 停顿 pause 毫秒 → 以 1.5 单位/毫秒向下快划，事件按帧率派发
  for (const hz of [60, 120]) {
    for (const pause of [0, 40, 60, 120]) {
      it(`${hz}Hz、停顿 ${pause}ms 后快划仍判为快`, () => {
        const frame = 1000 / hz;
        const t = new SwipeTracker();
        t.down({ x: 0, y: 0 }, 1000);
        let now = 1000 + pause;
        // 停顿期间手指不动，可能还会收到原地的 move
        for (let k = frame; k < pause; k += frame) t.move({ x: 0, y: 0 }, 1000 + k);
        let y = 0;
        for (let i = 0; i < 6; i++) {
          now += frame;
          y += 1.5 * frame;
          t.move({ x: 0, y }, now);
          expect(t.vy).toBeGreaterThan(0.75);
        }
      });
    }
  }

  it('慢慢拖（停顿后）仍判为慢', () => {
    const t = new SwipeTracker();
    t.down({ x: 0, y: 0 }, 0);
    for (let i = 1; i <= 12; i++) t.move({ x: 0, y: i * 9 }, 60 + i * 45);
    expect(t.vy).toBeLessThan(0.3);
  });
});

describe('评审回归：PathFollow 只靠移动前进', () => {
  const pts = [
    { x: 300, y: 100 },
    { x: 100, y: 100 },
  ];

  it('按下不前进；沿路径一路点按不前进', () => {
    const f = new PathFollow(pts, 30, 60);
    for (const x of [300, 270, 240, 210, 180, 150, 120, 100]) {
      f.down({ x, y: 100 });
      f.move({ x, y: 100 });
      f.up();
    }
    expect(f.progress).toBe(0);
  });

  it('每次移动的前进量不超过手指实际移动距离（不能跳到折返的远段）', () => {
    // U 形路径：两条平行段相距 40，弧长相距 240
    const u = [
      { x: 0, y: 0 },
      { x: 100, y: 0 },
      { x: 100, y: 40 },
      { x: 0, y: 40 },
    ];
    const f = new PathFollow(u, 25, 30);
    expect(f.down({ x: 0, y: 0 })).toBe(true);
    f.move({ x: 10, y: 0 });
    // 手指往下挪 40，投影跳到第三段的开头（弧长约 230）
    f.move({ x: 10, y: 40 });
    expect(f.reached).toBeLessThanOrEqual(10 + 40 + 1);
  });
});

describe('评审回归：事件间隔大时的起动时刻', () => {
  it('事件每 100ms 一次的中速拖动（中间有原地事件）不判为快', () => {
    const t = new SwipeTracker();
    t.down({ x: 0, y: 0 }, 0);
    t.move({ x: 0, y: 0 }, 100);
    t.move({ x: 0, y: 50 }, 200);
    expect(t.vy).toBeLessThanOrEqual(0.5 + 1e-9);
    t.move({ x: 0, y: 100 }, 300);
    expect(t.vy).toBeLessThanOrEqual(0.5 + 1e-9);
  });
});

describe('评审回归：按下后第一个移动事件来得晚（没有更早的采样）', () => {
  it('事件间隔 100ms 的 0.45 单位/毫秒拖动不判为快', () => {
    for (const pause of [0, 60, 300]) {
      const t = new SwipeTracker();
      t.down({ x: 0, y: 0 }, 0);
      t.move({ x: 0, y: 45 }, pause + 100);
      expect(t.vy).toBeLessThan(0.6);
      t.move({ x: 0, y: 90 }, pause + 200);
      expect(t.vy).toBeLessThan(0.6);
    }
  });

  // 停顿 × 事件间隔 × 速度：从第二个移动事件起（或第一个事件时间确定时）判快慢必须正确
  for (const pause of [0, 40, 120, 300]) {
    for (const gap of [8, 16, 33, 50, 100]) {
      for (const speed of [0.45, 0.8, 1.5]) {
        it(`停顿 ${pause}ms、间隔 ${gap}ms、速度 ${speed}`, () => {
          const t = new SwipeTracker();
          t.down({ x: 0, y: 0 }, 1000);
          for (let i = 1; i <= 6; i++) {
            t.move({ x: 0, y: speed * gap * i }, 1000 + pause + gap * i);
            if (i === 1 && t.uncertain) continue;
            expect(t.vy >= 0.6).toBe(speed >= 0.8);
          }
          expect(t.uncertain).toBe(false);
        });
      }
    }
  }
});

describe('runSpeedY 本段移动平均速度', () => {
  it('原地抬起（最新采样无位移）不会算成 0，按下一个事件的间隔估起动时刻', () => {
    const t = new SwipeTracker();
    t.down({ x: 0, y: 0 }, 0);
    t.move({ x: 0, y: 60 }, 300 + 16);
    expect(t.runSpeedY()).toBeGreaterThan(0);
    expect(t.runUncertain).toBe(true);
    t.up({ x: 0, y: 60 }, 300 + 32);
    expect(t.runSpeedY()).toBeCloseTo(60 / 16, 5);
    expect(t.runUncertain).toBe(false);
  });

  it('慢拖（100ms 一次）原地抬起仍是慢', () => {
    const t = new SwipeTracker();
    t.down({ x: 0, y: 0 }, 0);
    t.move({ x: 0, y: 45 }, 400);
    t.up({ x: 0, y: 45 }, 500);
    expect(t.runSpeedY()).toBeCloseTo(0.45, 5);
  });

  it('无法区分时偏向判快：越过后立刻原地抬起（间隔≈0）', () => {
    const t = new SwipeTracker();
    t.down({ x: 0, y: 0 }, 0);
    t.move({ x: 0, y: 45 }, 400);
    t.up({ x: 0, y: 45 }, 400);
    expect(t.runSpeedY()).toBeGreaterThan(0.6);
  });

  it('只看最近 150ms：先慢后快按后段算', () => {
    const t = new SwipeTracker();
    t.down({ x: 0, y: 0 }, 0);
    for (let i = 1; i <= 5; i++) t.move({ x: 0, y: i * 2 }, i * 50);
    for (let i = 1; i <= 4; i++) t.move({ x: 0, y: 10 + i * 24 }, 250 + i * 16);
    expect(t.runSpeedY()).toBeGreaterThan(0.6);
  });
});
