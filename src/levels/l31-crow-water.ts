import { C, circlePath, ellipsePath, paint, polyPath, roundRectPath, type G } from '../core/draw';
import { clamp, pointInCircle, pointInRect, rect, type Vec2 } from '../core/geom';
import { Level, type LevelDef } from './level';
import { fillBounds } from './kit';

const MOUTH = { x: 214, y: 104 };
const BODY = rect(184, 160, 60, 186);
const NECK = rect(202, 100, 24, 62);
/** 每颗石子让水面升高多少；丢完 5 颗水面仍在瓶颈以下 */
const RISE = 16;
const WATER0 = 316;
const STONES: readonly Vec2[] = [
  { x: 44, y: 368 },
  { x: 74, y: 372 },
  { x: 104, y: 368 },
  { x: 58, y: 346 },
  { x: 90, y: 346 },
];
const STRAW_HOME = { x: 320, y: 372 };

function drawCrow(g: G, x: number, y: number, lean: number): void {
  g.save();
  g.translate(x, y);
  g.rotate(lean * 0.5);
  ellipsePath(g, 0, 0, 34, 22);
  paint(g, '#2a2a33');
  polyPath(g, [
    [-30, -4],
    [-56, 6],
    [-30, 12],
  ]);
  paint(g, '#2a2a33');
  circlePath(g, 28, -16, 15);
  paint(g, '#2a2a33');
  polyPath(g, [
    [40, -20],
    [60, -14],
    [40, -10],
  ]);
  paint(g, '#f0a830', C.ink, 2.5);
  circlePath(g, 31, -19, 3.5);
  paint(g, C.white, null);
  g.restore();
  g.strokeStyle = C.ink;
  g.lineWidth = 3;
  g.beginPath();
  g.moveTo(x - 6, y + 20);
  g.lineTo(x - 8, y + 34);
  g.moveTo(x + 8, y + 20);
  g.lineTo(x + 6, y + 34);
  g.stroke();
}

/** 第 31 关：帮乌鸦喝到水——石子丢完还差一截，把吸管插进瓶子 */
class CrowWaterLevel extends Level {
  private dropped = 0;
  private water = { y: WATER0 };
  private straw = { x: STRAW_HOME.x, y: STRAW_HOME.y, a: 0 };
  private strawIn = false;
  private held: 'stone' | 'straw' | null = null;
  private hand: Vec2 = { x: 0, y: 0 };
  private drink = { k: 0 };

  private nextStone(): Vec2 | null {
    return this.dropped < STONES.length ? STONES[this.dropped] : null;
  }

  override draw(g: G): void {
    const b = this.host.bounds;
    fillBounds(g, b, '#fdf3d8');
    g.fillStyle = '#d9c08a';
    g.fillRect(b.x - 2, 340, b.w + 4, b.y + b.h - 338);
    // 瓶子：细口高瓶
    g.save();
    roundRectPath(g, BODY.x, BODY.y, BODY.w, BODY.h, 16);
    g.rect(NECK.x, NECK.y, NECK.w, NECK.h + 4);
    g.clip();
    g.fillStyle = '#eaf6ff';
    g.fillRect(BODY.x, NECK.y, BODY.w, BODY.y + BODY.h - NECK.y);
    g.fillStyle = '#7fc4f0';
    g.fillRect(BODY.x, this.water.y, BODY.w, BODY.y + BODY.h - this.water.y);
    for (let i = 0; i < this.dropped; i++) {
      circlePath(g, BODY.x + 14 + (i % 3) * 16, BODY.y + BODY.h - 12 - Math.floor(i / 3) * 14, 8);
      paint(g, '#8f8f99', C.ink, 2);
    }
    g.restore();
    roundRectPath(g, BODY.x, BODY.y, BODY.w, BODY.h, 16);
    paint(g, null, C.ink, 4);
    g.beginPath();
    g.moveTo(NECK.x, BODY.y + 2);
    g.lineTo(NECK.x, NECK.y);
    g.moveTo(NECK.x + NECK.w, BODY.y + 2);
    g.lineTo(NECK.x + NECK.w, NECK.y);
    paint(g, null, C.ink, 4);
    // 剩下的石子
    for (let i = this.dropped; i < STONES.length; i++) {
      if (this.held === 'stone' && i === this.dropped) continue;
      circlePath(g, STONES[i].x, STONES[i].y, 12);
      paint(g, '#8f8f99', C.ink, 3);
    }
    if (this.held === 'stone') {
      circlePath(g, this.hand.x, this.hand.y, 12);
      paint(g, '#8f8f99', C.ink, 3);
    }
    // 吸管
    g.save();
    g.translate(this.straw.x, this.straw.y);
    g.rotate(this.straw.a);
    roundRectPath(g, -60, -5, 120, 10, 5);
    paint(g, C.pink, C.ink, 3);
    g.restore();
    drawCrow(g, 130 + this.drink.k * 14, 96 + this.drink.k * 6, this.drink.k);
  }

  override pointerDown(p: Vec2): void {
    if (this.strawIn) return;
    const s = this.nextStone();
    // 吸管在地上横着放，判定成一个长条
    if (pointInRect(p, rect(this.straw.x - 64, this.straw.y - 18, 128, 36))) this.held = 'straw';
    else if (s && STONES.some((q, i) => i >= this.dropped && pointInCircle(p, q.x, q.y, 20))) this.held = 'stone';
    else return;
    this.hand.x = p.x;
    this.hand.y = p.y;
  }

  override pointerMove(p: Vec2): void {
    if (!this.held) return;
    const b = this.host.bounds;
    this.hand.x = clamp(p.x, b.x + 10, b.x + b.w - 10);
    this.hand.y = clamp(p.y, b.y + 10, b.y + b.h - 10);
    if (this.held === 'straw') {
      this.straw.x = this.hand.x;
      this.straw.y = this.hand.y;
      this.straw.a = -Math.PI / 2;
    }
  }

  override pointerUp(p: Vec2): void {
    const h = this.held;
    if (!h) return;
    this.pointerMove(p);
    this.held = null;
    const atMouth = pointInCircle(this.hand, MOUTH.x, MOUTH.y, 46);
    if (h === 'stone') {
      if (!atMouth) return;
      this.dropped++;
      this.tweens.to(this.water, { y: WATER0 - this.dropped * RISE }, 300);
      if (this.dropped === STONES.length) this.toast('石子丢完了，水还差一大截……');
      else this.toast(`扑通！第 ${this.dropped} 颗`);
      return;
    }
    if (atMouth) {
      this.strawIn = true;
      this.tweens.to(this.straw, { x: MOUTH.x, y: MOUTH.y + 40, a: -Math.PI / 2 + 0.5 }, 200);
      this.tweens.to(this.drink, { k: 1 }, 400);
      this.timers.after(700, () => this.win('现代乌鸦：有吸管，谁还丢石子'));
      return;
    }
    this.tweens.to(this.straw, { x: STRAW_HOME.x, y: STRAW_HOME.y, a: 0 }, 250);
  }

  override pointerCancel(): void {
    if (this.held === 'straw') this.tweens.to(this.straw, { x: STRAW_HOME.x, y: STRAW_HOME.y, a: 0 }, 250);
    this.held = null;
  }

  override debugTargets(): Record<string, Vec2> {
    const s = this.nextStone();
    const t: Record<string, Vec2> = {
      mouth: { ...MOUTH },
      straw: { x: this.straw.x, y: this.straw.y },
    };
    if (s) t.stone = { ...s };
    return t;
  }

  override debugState(): Record<string, unknown> {
    return { dropped: this.dropped, strawIn: this.strawIn, water: this.water.y };
  }
}

export const level31: LevelDef = {
  id: 'crow-water',
  question: '帮乌鸦喝到水',
  hint: '石子不够用——地上那根吸管呢？',
  create: (host) => new CrowWaterLevel(host),
};
