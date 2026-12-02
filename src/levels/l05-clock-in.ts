import { C, circlePath, paint, roundRectPath, text, type G } from '../core/draw';
import { clamp, pointInRect, rect, rectCenter, type Vec2 } from '../core/geom';
import { Button } from '../core/ui';
import { Ease } from '../core/tween';
import { Level, type LevelDef } from './level';
import { fillBounds } from './kit';

const CAL = rect(300, 20, 80, 84);
const BW = 96;
const BH = 52;
/** 指针离按钮中心多近（设计单位）它就逃跑 */
const FLEE_RADIUS = 80;

/** 第 5 关：打卡按钮会逃跑——其实今天是星期六 */
class ClockInLevel extends Level {
  private btn = new Button(rect(0, 0, BW, BH), '打卡', { fill: C.green, color: C.white, fontSize: 22 });
  private pos = { x: 0, y: 0 };
  private hops = 0;
  private cooldown = 0;

  override setup(): void {
    const b = this.host.bounds;
    this.pos.x = b.x + b.w * 0.55;
    this.pos.y = b.y + b.h * 0.55;
    this.update(0);
  }

  private hop(): void {
    const b = this.host.bounds;
    const r = () => this.host.random();
    const x = clamp(b.x + (0.08 + r() * 0.6) * b.w, b.x + 8, b.x + b.w - BW - 8);
    const y = clamp(b.y + (0.3 + r() * 0.55) * b.h, Math.max(b.y + 8, CAL.y + CAL.h + 16), b.y + b.h - BH - 8);
    this.tweens.to(this.pos, { x, y }, 180, Ease.outQuad);
    this.hops++;
    this.cooldown = 200;
  }

  override update(dt: number): void {
    this.cooldown = Math.max(0, this.cooldown - dt);
    this.btn.rect.x = this.pos.x;
    this.btn.rect.y = this.pos.y;
  }

  override draw(g: G): void {
    fillBounds(g, this.host.bounds, '#f1f1ee');
    // 日历
    roundRectPath(g, CAL.x, CAL.y, CAL.w, CAL.h, 10);
    paint(g, C.white);
    roundRectPath(g, CAL.x, CAL.y, CAL.w, 26, 10);
    paint(g, C.pink);
    text(g, '星期', 340, 34, { size: 14, color: C.white });
    text(g, '六', 340, 76, { size: 30 });
    // 打工人
    g.save();
    g.translate(90, 300);
    circlePath(g, 0, -70, 34);
    paint(g, '#ffd9b8');
    g.beginPath();
    g.moveTo(-30, -86);
    g.quadraticCurveTo(0, -118, 30, -86);
    g.closePath();
    paint(g, C.ink, null);
    circlePath(g, -11, -70, 4);
    paint(g, C.ink, null);
    circlePath(g, 11, -70, 4);
    paint(g, C.ink, null);
    g.beginPath();
    g.moveTo(-10, -52);
    g.quadraticCurveTo(0, -60, 10, -52);
    paint(g, null, C.ink, 3);
    roundRectPath(g, -36, -36, 72, 96, 18);
    paint(g, C.blue);
    g.restore();
    this.btn.draw(g);
  }

  private near(p: Vec2): boolean {
    const c = rectCenter(this.btn.rect);
    return Math.hypot(p.x - c.x, p.y - c.y) < FLEE_RADIUS;
  }

  override pointerDown(p: Vec2): void {
    if (pointInRect(p, CAL, 10)) {
      this.win('周六打什么卡！睡觉去');
      return;
    }
    if (this.btn.contains(p, 10)) {
      this.hop();
      this.toast('打卡按钮：我也想放假');
    }
  }

  override pointerMove(p: Vec2): void {
    if (this.cooldown <= 0 && this.near(p)) this.hop();
  }

  override debugTargets(): Record<string, Vec2> {
    return { calendar: rectCenter(CAL), button: rectCenter(this.btn.rect) };
  }

  override debugState(): Record<string, unknown> {
    return { hops: this.hops };
  }
}

export const level05: LevelDef = {
  id: 'clock-in',
  question: '快！帮他打卡上班',
  hint: '看看右上角的日历，今天是星期几？',
  create: (host) => new ClockInLevel(host),
};
