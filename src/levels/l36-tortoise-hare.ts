import { C, circlePath, ellipsePath, paint, roundRectPath, text, type G } from '../core/draw';
import { clamp, pointInCircle, type Vec2 } from '../core/geom';
import { Level, type LevelDef } from './level';
import { fillBounds } from './kit';

const GROUND = 330;
const FINISH_X = 368;
const RABBIT_MAX = 316;
const CRAWL = 0.004;
const TURTLE_MAX = 170;

function drawRabbit(g: G, x: number, y: number, asleep: boolean): void {
  g.save();
  g.translate(x, y);
  for (const dx of [-6, 6]) {
    ellipsePath(g, -22 + dx, -58, 6, 20);
    paint(g, C.white, C.ink, 3);
  }
  ellipsePath(g, 4, -16, 30, 18);
  paint(g, C.white);
  circlePath(g, -22, -34, 15);
  paint(g, C.white);
  g.strokeStyle = C.ink;
  g.lineWidth = 2.5;
  g.beginPath();
  if (asleep) {
    g.moveTo(-30, -36);
    g.quadraticCurveTo(-26, -32, -22, -36);
  } else {
    g.arc(-26, -36, 2.5, 0, Math.PI * 2);
  }
  g.stroke();
  circlePath(g, -36, -31, 2.5);
  paint(g, C.pink, null);
  circlePath(g, 34, -18, 6);
  paint(g, C.white, C.ink, 2.5);
  g.restore();
}

function drawTurtle(g: G, x: number, y: number): void {
  g.save();
  g.translate(x, y);
  for (const lx of [-14, 10]) {
    ellipsePath(g, lx, -3, 7, 5);
    paint(g, '#7bc46a', C.ink, 2.5);
  }
  circlePath(g, 26, -10, 8);
  paint(g, '#7bc46a', C.ink, 2.5);
  circlePath(g, 29, -12, 1.8);
  paint(g, C.ink, null);
  g.beginPath();
  g.arc(0, -4, 22, Math.PI, 0);
  g.closePath();
  paint(g, '#3c8f4a');
  g.strokeStyle = '#2b6a37';
  g.lineWidth = 2;
  g.beginPath();
  g.moveTo(-10, -4);
  g.lineTo(-6, -18);
  g.lineTo(6, -18);
  g.lineTo(10, -4);
  g.stroke();
  g.restore();
}

/** 第 36 关：龟兔赛跑，让大家都开心——乌龟骑到兔子背上，一起冲线 */
class TortoiseHareLevel extends Level {
  private rabbit = { x: 232, hop: 0 };
  private asleep = true;
  private turtle = { x: 60, y: GROUND };
  private riding = false;
  private dragging = false;
  private grab: Vec2 = { x: 0, y: 0 };
  private wakes = 0;
  private racing = false;
  private t = 0;

  override update(dt: number): void {
    this.t += dt;
    if (!this.riding && !this.dragging && !this.racing)
      this.turtle.x = Math.min(TURTLE_MAX, this.turtle.x + dt * CRAWL);
  }

  override draw(g: G): void {
    const b = this.host.bounds;
    fillBounds(g, b, '#d8f0ff');
    g.fillStyle = '#9ed27a';
    g.fillRect(b.x - 2, GROUND, b.w + 4, b.y + b.h - GROUND + 2);
    g.fillStyle = '#e6cf9a';
    g.fillRect(b.x - 2, GROUND, b.w + 4, 16);
    // 终点线
    for (let i = 0; i < 8; i++) {
      g.fillStyle = i % 2 ? C.ink : C.white;
      g.fillRect(FINISH_X, GROUND - 120 + i * 15, 10, 15);
    }
    roundRectPath(g, FINISH_X - 30, GROUND - 150, 64, 26, 6);
    paint(g, C.pink);
    text(g, '终点', FINISH_X + 2, GROUND - 136, { size: 14, color: C.white });
    // 树
    g.fillStyle = '#8a5a35';
    g.fillRect(262, 170, 18, GROUND - 170);
    circlePath(g, 270, 150, 54);
    paint(g, '#4fae5b');
    const rx = this.rabbit.x;
    const ry = GROUND - this.rabbit.hop;
    drawRabbit(g, rx, ry, this.asleep);
    if (this.asleep && !this.racing) {
      const z = Math.sin(this.t / 400) * 3;
      text(g, 'Z', rx - 34, ry - 82 + z, { size: 18 });
      text(g, 'z', rx - 22, ry - 98 - z, { size: 14 });
    }
    if (this.riding) drawTurtle(g, rx + 2, ry - 30);
    else drawTurtle(g, this.turtle.x, this.turtle.y);
    if (this.racing && this.rabbit.x >= FINISH_X - 30) {
      text(g, '并列第一！', 200, 90, { size: 30, color: C.white, outline: { color: C.ink, width: 6 } });
    }
  }

  override pointerDown(p: Vec2): void {
    if (this.racing) return;
    if (!this.riding && pointInCircle(p, this.turtle.x + 6, this.turtle.y - 10, 30)) {
      this.dragging = true;
      this.grab.x = p.x - this.turtle.x;
      this.grab.y = p.y - this.turtle.y;
      return;
    }
    if (pointInCircle(p, this.rabbit.x - 4, GROUND - 26, 40)) this.wake();
  }

  override pointerMove(p: Vec2): void {
    if (!this.dragging) return;
    const b = this.host.bounds;
    this.turtle.x = clamp(p.x - this.grab.x, b.x + 30, b.x + b.w - 30);
    this.turtle.y = clamp(p.y - this.grab.y, b.y + 40, b.y + b.h - 4);
  }

  override pointerUp(p: Vec2): void {
    if (!this.dragging) return;
    this.pointerMove(p);
    this.dragging = false;
    if (Math.hypot(this.turtle.x - this.rabbit.x, this.turtle.y - (GROUND - 30)) < 56) {
      this.riding = true;
      this.toast('乌龟爬上了兔子的背');
      return;
    }
    this.tweens.to(this.turtle, { y: GROUND }, 200);
  }

  override pointerCancel(): void {
    if (!this.dragging) return;
    this.dragging = false;
    this.tweens.to(this.turtle, { y: GROUND }, 200);
  }

  private wake(): void {
    if (this.riding) {
      this.racing = true;
      this.asleep = false;
      this.tweens.to(this.rabbit, { x: FINISH_X - 10 }, 900);
      this.timers.after(1100, () => this.win('一起冲线，并列第一——大家都开心'));
      return;
    }
    if (!this.asleep) return;
    this.wakes++;
    this.asleep = false;
    const to = Math.min(RABBIT_MAX, this.rabbit.x + 40);
    this.tweens.to(this.rabbit, { x: to }, 500);
    this.timers.after(700, () => {
      this.asleep = true;
      this.toast(this.wakes === 1 ? '跑两步，又睡着了' : '就差一点……又睡了');
    });
  }

  override debugTargets(): Record<string, Vec2> {
    return {
      rabbit: { x: this.rabbit.x - 4, y: GROUND - 26 },
      turtle: { x: this.turtle.x + 6, y: this.turtle.y - 10 },
      rabbitBack: { x: this.rabbit.x + 6, y: GROUND - 40 },
    };
  }

  override debugState(): Record<string, unknown> {
    return { wakes: this.wakes, riding: this.riding, racing: this.racing, asleep: this.asleep };
  }
}

export const level36: LevelDef = {
  id: 'tortoise-hare',
  question: '龟兔赛跑，让大家都开心',
  hint: '把乌龟拖到兔子背上，再叫醒兔子',
  create: (host) => new TortoiseHareLevel(host),
};
