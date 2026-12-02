import { C, circlePath, ellipsePath, paint, roundRectPath, text, type G } from '../core/draw';
import { clamp, pointInRect, rect, type Vec2 } from '../core/geom';
import { Drag } from '../core/drag';
import { Level, type LevelDef } from './level';
import { fillBounds } from './kit';

const START = { x: 110, y: 270 };
const INSIDE = { x: 300, y: 270 };
const FRIDGE = rect(240, 110, 120, 220);
const HINGE_X = 370;

function drawElephant(g: G, x: number, y: number, s: number): void {
  const grey = '#a9b3c1';
  g.save();
  g.translate(x, y);
  g.scale(s, s);
  ellipsePath(g, 0, 0, 52, 40);
  paint(g, grey);
  circlePath(g, -50, -14, 30);
  paint(g, grey);
  g.beginPath();
  g.moveTo(-72, -4);
  g.quadraticCurveTo(-92, 30, -70, 46);
  paint(g, null, C.ink, 12);
  paint(g, null, grey, 6);
  circlePath(g, -56, -22, 4);
  paint(g, C.ink, null);
  ellipsePath(g, -30, -16, 16, 22);
  paint(g, '#c4ccd6', C.ink, 3);
  for (const lx of [-36, 18]) {
    g.beginPath();
    g.rect(lx, 30, 16, 26);
    paint(g, grey);
  }
  g.restore();
}

/** 第 4 关：把大象装进冰箱——开门、拖进去、关门 */
class ElephantLevel extends Level {
  /** 0 门关着 / 1 门开了 / 2 大象进去了 / 3 门关上 */
  private step = 0;
  private ele = { x: START.x, y: START.y, s: 1 };
  /** 0 = 关，1 = 开 */
  private door = { open: 0 };
  private drag = new Drag({
    hit: (p) => this.step < 2 && Math.hypot(p.x - (this.ele.x - 15), p.y - this.ele.y) < 72,
    anchor: () => this.ele,
    onMove: (p) => {
      const b = this.host.bounds;
      this.ele.x = clamp(p.x, b.x + 40, b.x + b.w - 40);
      this.ele.y = clamp(p.y, b.y + 40, b.y + b.h - 40);
    },
    onEnd: (p) => this.dropElephant(p),
  });

  private dropElephant(p: Vec2): void {
    if (this.step === 0) {
      this.toast('门还关着呢');
      this.tweens.to(this.ele, { x: START.x, y: START.y }, 300);
      return;
    }
    if (this.step === 1 && pointInRect(p, FRIDGE)) {
      this.step = 2;
      this.tweens.to(this.ele, { x: INSIDE.x, y: INSIDE.y, s: 0.55 }, 250);
      this.toast('第二步：放进去 ✓ 记得关门');
    }
  }

  private doorHit(p: Vec2): boolean {
    return this.door.open < 0.5 ? pointInRect(p, rect(230, 90, 140, 250)) : pointInRect(p, rect(338, 90, 60, 250));
  }

  override draw(g: G): void {
    const b = this.host.bounds;
    fillBounds(g, b, '#e8f4ff');
    g.beginPath();
    g.rect(b.x - 10, 330, b.w + 20, b.y + b.h - 330 + 10);
    paint(g, '#d8c7a0');
    // 冰箱
    roundRectPath(g, 230, 90, 140, 250, 14);
    paint(g, C.white, C.ink, 5);
    roundRectPath(g, 244, 104, 112, 222, 8);
    paint(g, '#cde8ff', C.ink, 3);
    g.beginPath();
    g.moveTo(244, 190);
    g.lineTo(356, 190);
    paint(g, null, C.ink, 3);
    const inside = this.step >= 2;
    if (inside) drawElephant(g, this.ele.x, this.ele.y, this.ele.s);
    // 门：绕右侧铰链水平缩放，打开时 scaleX → -0.12
    const sx = 1 - this.door.open * 1.12;
    g.save();
    g.translate(HINGE_X, 0);
    g.scale(sx, 1);
    g.translate(-HINGE_X, 0);
    roundRectPath(g, 230, 90, 140, 250, 14);
    paint(g, '#f7fbff', C.ink, 5);
    roundRectPath(g, 246, 150, 10, 70, 5);
    paint(g, C.ink, null);
    if (this.step === 0) text(g, '点我开门', 300, 296, { size: 18, weight: 'normal' });
    g.restore();
    if (!inside) drawElephant(g, this.ele.x, this.ele.y, this.ele.s);
  }

  override pointerDown(p: Vec2): void {
    if (this.drag.down(p)) return;
    if (!this.doorHit(p)) return;
    if (this.step === 0) {
      this.step = 1;
      this.tweens.to(this.door, { open: 1 }, 350);
      this.toast('第一步：开门 ✓');
    } else if (this.step === 1) {
      this.toast('先把大象放进去');
    } else if (this.step === 2) {
      this.step = 3;
      this.tweens.to(this.door, { open: 0 }, 350);
      this.timers.after(500, () => this.win('三步搞定，冰箱表示压力很大'));
    }
  }

  override pointerMove(p: Vec2): void {
    this.drag.move(p);
  }

  override pointerUp(p: Vec2): void {
    this.drag.up(p);
  }

  override pointerCancel(): void {
    if (!this.drag.dragging) return;
    this.drag.cancel();
    // 拖到一半被打断：放回起点（已经放进冰箱的不受影响）
    if (this.step < 2) this.tweens.to(this.ele, { x: START.x, y: START.y }, 300);
  }

  override debugTargets(): Record<string, Vec2> {
    return {
      door: this.door.open < 0.5 ? { x: 300, y: 215 } : { x: 366, y: 215 },
      elephant: { x: this.ele.x, y: this.ele.y },
      fridge: { x: 300, y: 230 },
    };
  }

  override debugState(): Record<string, unknown> {
    return { step: this.step };
  }
}

export const level04: LevelDef = {
  id: 'elephant',
  question: '把大象装进冰箱，分几步？',
  hint: '开门 → 拖大象进去 → 关门',
  create: (host) => new ElephantLevel(host),
};
