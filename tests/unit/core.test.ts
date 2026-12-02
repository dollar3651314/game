import { describe, expect, it, vi } from 'vitest';
import { Drag } from '../../src/core/drag';
import { wrapText } from '../../src/core/draw';
import {
  fitContain,
  pointInCircle,
  pointInEllipse,
  pointInPolygon,
  pointInRect,
  rect,
  toDesign,
  toScreen,
} from '../../src/core/geom';
import { Timers } from '../../src/core/timers';
import { Ease, Shake, Tweens } from '../../src/core/tween';
import { Button, ButtonGroup, Toast } from '../../src/core/ui';

describe('geom 命中检测', () => {
  it('矩形（含 padding）', () => {
    const r = rect(10, 10, 20, 20);
    expect(pointInRect({ x: 10, y: 10 }, r)).toBe(true);
    expect(pointInRect({ x: 31, y: 20 }, r)).toBe(false);
    expect(pointInRect({ x: 31, y: 20 }, r, 2)).toBe(true);
  });
  it('圆与椭圆', () => {
    expect(pointInCircle({ x: 3, y: 4 }, 0, 0, 5)).toBe(true);
    expect(pointInCircle({ x: 4, y: 4 }, 0, 0, 5)).toBe(false);
    expect(pointInEllipse({ x: 9, y: 0 }, 0, 0, 10, 2)).toBe(true);
    expect(pointInEllipse({ x: 0, y: 3 }, 0, 0, 10, 2)).toBe(false);
    expect(pointInEllipse({ x: 0, y: 0 }, 0, 0, 0, 2)).toBe(false);
  });
  it('多边形（梯形杯子）', () => {
    const cup = [
      { x: 130, y: 160 },
      { x: 270, y: 160 },
      { x: 252, y: 360 },
      { x: 148, y: 360 },
    ];
    expect(pointInPolygon({ x: 200, y: 300 }, cup)).toBe(true);
    expect(pointInPolygon({ x: 135, y: 350 }, cup)).toBe(false);
  });
  it('fitContain 等比居中 + 坐标互转', () => {
    const fit = fitContain(rect(0, 100, 200, 400), 400, 400);
    expect(fit.scale).toBe(0.5);
    expect(fit.offsetY).toBe(200);
    expect(fit.visible.y).toBe(-200);
    expect(fit.visible.h).toBe(800);
    const p = { x: 123, y: 456 };
    const back = toScreen(fit, toDesign(fit, p));
    expect(back.x).toBeCloseTo(p.x);
    expect(back.y).toBeCloseTo(p.y);
  });
});

describe('Timers', () => {
  it('到点触发、可取消、clear 清空', () => {
    const t = new Timers();
    const a = vi.fn();
    const b = vi.fn();
    t.after(100, a);
    const id = t.after(100, b);
    t.cancel(id);
    t.update(99);
    expect(a).not.toHaveBeenCalled();
    t.update(1);
    expect(a).toHaveBeenCalledOnce();
    expect(b).not.toHaveBeenCalled();
    t.after(10, a);
    t.clear();
    t.update(100);
    expect(a).toHaveBeenCalledOnce();
  });
  it('回调里再注册计时器不会丢', () => {
    const t = new Timers();
    const inner = vi.fn();
    t.after(10, () => t.after(10, inner));
    t.update(10);
    t.update(10);
    expect(inner).toHaveBeenCalledOnce();
  });
});

describe('Tweens / Shake', () => {
  it('线性补间到目标值并回调', () => {
    const tw = new Tweens();
    const o = { x: 0, y: 10 };
    const done = vi.fn();
    tw.to(o, { x: 100 }, 200, Ease.linear, done);
    tw.update(100);
    expect(o.x).toBeCloseTo(50);
    expect(o.y).toBe(10);
    tw.update(150);
    expect(o.x).toBe(100);
    expect(done).toHaveBeenCalledOnce();
    expect(tw.active).toBe(0);
  });
  it('同属性新补间覆盖旧补间', () => {
    const tw = new Tweens();
    const o = { x: 0 };
    tw.to(o, { x: 100 }, 100, Ease.linear);
    tw.to(o, { x: -100 }, 100, Ease.linear);
    tw.update(100);
    expect(o.x).toBe(-100);
  });
  it('Shake 结束后归零', () => {
    const s = new Shake(100, 8);
    s.start();
    s.update(30);
    expect(s.offset()).not.toBe(0);
    s.update(100);
    expect(s.offset()).toBe(0);
  });
});

describe('Drag', () => {
  it('命中才开始，保持抓取偏移', () => {
    const obj = { x: 50, y: 50 };
    const end = vi.fn();
    const d = new Drag({
      hit: (p) => Math.hypot(p.x - obj.x, p.y - obj.y) < 20,
      anchor: () => obj,
      onMove: (p) => Object.assign(obj, p),
      onEnd: end,
    });
    expect(d.down({ x: 0, y: 0 })).toBe(false);
    expect(d.move({ x: 1, y: 1 })).toBe(false);
    expect(d.down({ x: 55, y: 50 })).toBe(true);
    d.move({ x: 105, y: 80 });
    expect(obj).toEqual({ x: 100, y: 80 });
    d.up({ x: 105, y: 80 });
    expect(end).toHaveBeenCalledWith({ x: 100, y: 80 });
    expect(d.dragging).toBe(false);
  });
  it('onStart 返回 false 拒绝拖动', () => {
    const d = new Drag({ hit: () => true, onStart: () => false });
    expect(d.down({ x: 0, y: 0 })).toBe(false);
  });
});

describe('UI', () => {
  it('ButtonGroup：按下和抬起在同一按钮才算点击', () => {
    const a = new Button(rect(0, 0, 100, 40), 'A');
    const b = new Button(rect(0, 100, 100, 40), 'B');
    const g = new ButtonGroup([a, b]);
    expect(g.pointerDown({ x: 10, y: 10 })).toBe(a);
    expect(a.pressed).toBe(true);
    expect(g.pointerUp({ x: 10, y: 110 })).toBe(null);
    expect(a.pressed).toBe(false);
    g.pointerDown({ x: 10, y: 110 });
    expect(g.pointerUp({ x: 12, y: 112 })).toBe(b);
  });
  it('隐藏/禁用的按钮不响应', () => {
    const a = new Button(rect(0, 0, 100, 40), 'A');
    a.visible = false;
    expect(a.contains({ x: 5, y: 5 })).toBe(false);
  });
  it('Toast 计时与淡出', () => {
    const t = new Toast();
    t.show('hi', 1000);
    expect(t.visible).toBe(true);
    t.update(500);
    expect(t.alpha()).toBe(1);
    t.update(500);
    expect(t.visible).toBe(false);
  });
});

describe('wrapText', () => {
  const measure = (s: string) => Array.from(s).length * 10;
  it('按宽度折行', () => {
    expect(wrapText('一二三四五六七', 30, measure)).toEqual(['一二三', '四五六', '七']);
  });
  it('标点不落在行首，也不产生空行', () => {
    expect(wrapText('一二三。', 30, measure)).toEqual(['一二三。']);
    expect(wrapText('一二三，四五', 30, measure)).toEqual(['一二三，', '四五']);
  });
  it('保留换行', () => {
    expect(wrapText('一\n二', 100, measure)).toEqual(['一', '二']);
  });
});
