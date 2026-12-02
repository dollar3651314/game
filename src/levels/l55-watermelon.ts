import { C, circlePath, ellipsePath, paint, roundRectPath, text, type G } from '../core/draw';
import { pointInRect, rect, type Vec2 } from '../core/geom';
import { Level, type LevelDef } from './level';
import { fillBounds } from './kit';
import { drawDog, drawHead } from './sprites';

const MELON = { x: 200, y: 196, r: 78 };
/** 刀线离瓜心多近算「过中心」 */
export const CENTER_TOL = 16;
/** 两刀夹角离 90° 多少以内算十字 */
export const PERP_TOL = 0.3;
const CLOTH = rect(40, 300, 320, 40);
const TAIL = { x: 300, y: 352 };
const EATERS = [
  { x: 64, y: 120 },
  { x: 336, y: 120 },
  { x: 200, y: 330 },
];

interface Cut {
  a: number;
  x0: number;
  y0: number;
  x1: number;
  y1: number;
}

/** 第 55 关：西瓜平分给大家——掀开桌布还有狗，一共 4 份：过中心划十字两刀 */
class WatermelonLevel extends Level {
  private dog = false;
  private cuts: Cut[] = [];
  private down: Vec2 | null = null;
  private cur: Vec2 = { x: 0, y: 0 };
  private unfair = 0;
  private done = false;
  private clearTimer: number | undefined;
  private t = 0;

  override update(dt: number): void {
    this.t += dt;
  }

  override draw(g: G): void {
    const b = this.host.bounds;
    fillBounds(g, b, '#f3e6d2');
    // 桌子（俯视）
    ellipsePath(g, 200, 210, 170, 120);
    paint(g, '#b98a56');
    // 桌布，下沿露出一截狗尾巴
    roundRectPath(g, CLOTH.x, CLOTH.y - 10, CLOTH.w, CLOTH.h + 10, 8);
    paint(g, '#ffd0dc');
    if (this.dog) drawDog(g, 300, 392, 0.7, { sitting: true, happy: true });
    else {
      g.beginPath();
      g.moveTo(TAIL.x - 6, CLOTH.y + CLOTH.h);
      g.quadraticCurveTo(TAIL.x + 6 + Math.sin(this.t / 150) * 6, TAIL.y + 10, TAIL.x + 16, TAIL.y + 4);
      paint(g, null, C.ink, 9);
      paint(g, null, '#d9a066', 4);
    }
    for (const e of EATERS) drawHead(g, e.x, e.y, 0.9, { mood: this.done ? 'happy' : 'neutral' });
    // 西瓜（俯视）
    circlePath(g, MELON.x, MELON.y, MELON.r);
    paint(g, '#3fa65b');
    g.strokeStyle = '#2b6a37';
    g.lineWidth = 5;
    g.beginPath();
    for (let i = -2; i <= 2; i++) {
      g.moveTo(MELON.x + i * 26, MELON.y - Math.sqrt(MELON.r * MELON.r - i * 26 * i * 26) + 6);
      g.lineTo(MELON.x + i * 26, MELON.y + Math.sqrt(MELON.r * MELON.r - i * 26 * i * 26) - 6);
    }
    g.stroke();
    // 已切的刀口
    g.strokeStyle = '#ff4f7b';
    g.lineWidth = 5;
    g.beginPath();
    for (const c of this.cuts) {
      g.moveTo(MELON.x - Math.cos(c.a) * MELON.r, MELON.y - Math.sin(c.a) * MELON.r);
      g.lineTo(MELON.x + Math.cos(c.a) * MELON.r, MELON.y + Math.sin(c.a) * MELON.r);
    }
    g.stroke();
    // 正在划的刀线
    if (this.down) {
      g.save();
      g.setLineDash([8, 6]);
      g.beginPath();
      g.moveTo(this.down.x, this.down.y);
      g.lineTo(this.cur.x, this.cur.y);
      paint(g, null, C.ink, 3);
      g.restore();
    }
    if (this.done) {
      text(g, '四等分！', 200, 40, { size: 26, color: C.white, outline: { color: C.ink, width: 6 } });
    }
  }

  override pointerDown(p: Vec2): void {
    if (this.done) return;
    if (!this.dog && (pointInRect(p, rect(TAIL.x - 20, CLOTH.y, 60, 70)) || pointInRect(p, CLOTH))) {
      this.dog = true;
      this.timers.cancel(this.clearTimer);
      this.clearTimer = undefined;
      this.cuts.length = 0;
      this.toast('桌布下面还有狗狗！一共 4 份');
      return;
    }
    this.down = { x: p.x, y: p.y };
    this.cur.x = p.x;
    this.cur.y = p.y;
  }

  override pointerMove(p: Vec2): void {
    if (!this.down) return;
    this.cur.x = p.x;
    this.cur.y = p.y;
  }

  override pointerUp(p: Vec2): void {
    const d = this.down;
    if (!d) return;
    this.down = null;
    const dx = p.x - d.x;
    const dy = p.y - d.y;
    const len = Math.hypot(dx, dy);
    if (len < MELON.r * 1.6) return;
    // 刀线到瓜心的距离
    const dist = Math.abs(dx * (MELON.y - d.y) - dy * (MELON.x - d.x)) / len;
    if (dist > CENTER_TOL) {
      this.toast('这一刀没过中心，大小不一');
      return;
    }
    const a = Math.atan2(dy, dx);
    if (!this.dog) {
      this.unfair++;
      this.cuts.push({ a, x0: d.x, y0: d.y, x1: p.x, y1: p.y });
      this.toast(this.unfair === 1 ? '三个人怎么切都不公平……' : '还是不公平，有人少了');
      // 只清这一次「不公平」的刀口；掀桌布或再切一刀时取消
      this.timers.cancel(this.clearTimer);
      this.clearTimer = this.timers.after(700, () => {
        this.clearTimer = undefined;
        this.cuts.length = 0;
      });
      return;
    }
    if (this.cuts.length === 0) {
      this.cuts.push({ a, x0: d.x, y0: d.y, x1: p.x, y1: p.y });
      this.toast('第一刀，过中心 ✓');
      return;
    }
    // 第二刀要和第一刀垂直
    let diff = Math.abs(a - this.cuts[0].a) % Math.PI;
    if (diff > Math.PI / 2) diff = Math.PI - diff;
    if (Math.abs(diff - Math.PI / 2) <= PERP_TOL) {
      this.cuts.push({ a, x0: d.x, y0: d.y, x1: p.x, y1: p.y });
      this.done = true;
      this.timers.after(600, () => this.win('十字两刀，四等分——狗狗也是一家人'));
    } else {
      this.toast('两刀要切成十字，才是一样大的四块');
    }
  }

  override pointerCancel(): void {
    this.down = null;
  }

  override debugTargets(): Record<string, Vec2> {
    const R = MELON.r + 30;
    return {
      tail: { x: TAIL.x + 10, y: TAIL.y },
      hL: { x: MELON.x - R, y: MELON.y },
      hR: { x: MELON.x + R, y: MELON.y },
      vT: { x: MELON.x, y: MELON.y - R },
      vB: { x: MELON.x, y: MELON.y + R },
      offA: { x: MELON.x - R, y: MELON.y + 50 },
      offB: { x: MELON.x + R, y: MELON.y + 50 },
    };
  }

  override debugState(): Record<string, unknown> {
    return { dog: this.dog, cuts: this.cuts.length, unfair: this.unfair, done: this.done };
  }
}

export const level55: LevelDef = {
  id: 'watermelon',
  question: '西瓜平分给大家',
  hint: '桌布下面露着一截尾巴——一共几个人？过中心划十字两刀',
  create: (host) => new WatermelonLevel(host),
};
