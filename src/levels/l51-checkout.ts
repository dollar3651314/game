import { C, paint, polyPath, roundRectPath, text, type G } from '../core/draw';
import { pointInRect, rect, type Vec2 } from '../core/geom';
import { Level, type LevelDef } from './level';
import { fillBounds } from './kit';
import { drawPerson } from './sprites';

const LANES = [
  { x: 64, people: 4 },
  { x: 160, people: 1, jammed: true },
  { x: 256, people: 3 },
];
const KIOSK = rect(326, 110, 60, 96);
const SHIRTS = [C.pink, C.green, '#ffb020', '#9b6bff'];
const LANE_LINES = ['排到天荒地老', '前面的人推着满满一车', '这队一动不动'];

/** 第 51 关：结账排哪队最快？——最短那队收银机卡纸了，去角落的自助结账机 */
class CheckoutLevel extends Level {
  private asks = 0;
  private me = { x: 200, y: 380 };
  private done = false;
  private t = 0;

  override update(dt: number): void {
    this.t += dt;
  }

  override draw(g: G): void {
    const b = this.host.bounds;
    fillBounds(g, b, '#f1f5f9');
    g.fillStyle = '#dde3ea';
    g.fillRect(b.x - 2, 240, b.w + 4, b.y + b.h - 238);
    text(g, '超市', 200, 30, { size: 18, color: '#59606b' });
    for (const lane of LANES) {
      // 收银台
      roundRectPath(g, lane.x - 34, 110, 68, 40, 6);
      paint(g, '#cfd6e0');
      roundRectPath(g, lane.x - 14, 86, 28, 24, 4);
      paint(g, C.ink, null);
      if (lane.jammed) {
        // 卡住的小票纸
        g.save();
        g.translate(lane.x + 4, 84);
        g.rotate(Math.sin(this.t / 200) * 0.1);
        polyPath(g, [
          [-6, 0],
          [6, 0],
          [10, -30],
          [-2, -36],
          [-10, -26],
        ]);
        paint(g, C.white, C.ink, 2);
        g.restore();
        text(g, '卡纸', lane.x, 64, { size: 13, color: C.pink });
      }
      for (let i = 0; i < lane.people; i++) {
        drawPerson(g, lane.x, 214 + i * 40, 0.42, {
          shirt: SHIRTS[i % SHIRTS.length],
          mood: lane.jammed ? 'annoyed' : 'neutral',
        });
      }
    }
    // 角落里没人的自助结账机
    roundRectPath(g, KIOSK.x, KIOSK.y, KIOSK.w, KIOSK.h, 8);
    paint(g, C.white);
    roundRectPath(g, KIOSK.x + 8, KIOSK.y + 10, KIOSK.w - 16, 34, 4);
    paint(g, '#9fd3ff', C.ink, 2);
    text(g, '自助', KIOSK.x + KIOSK.w / 2, KIOSK.y + 64, { size: 14 });
    text(g, '结账', KIOSK.x + KIOSK.w / 2, KIOSK.y + 82, { size: 14 });
    // 我（推着小篮子）
    drawPerson(g, this.me.x, this.me.y, 0.5, { shirt: C.blue, mood: this.done ? 'happy' : 'neutral' });
    roundRectPath(g, this.me.x + 14, this.me.y - 46, 26, 18, 3);
    paint(g, '#ffd86b', C.ink, 2);
  }

  override pointerDown(p: Vec2): void {
    if (this.done) return;
    if (pointInRect(p, KIOSK, 10)) {
      this.done = true;
      this.tweens.to(this.me, { x: KIOSK.x + KIOSK.w / 2, y: KIOSK.y + KIOSK.h + 70 }, 500);
      this.timers.after(700, () => this.win('自助结账，秒结——没人排的才最快'));
      return;
    }
    for (let i = 0; i < LANES.length; i++) {
      const lane = LANES[i];
      if (!pointInRect(p, rect(lane.x - 40, 60, 80, 290))) continue;
      this.asks++;
      if (lane.jammed) this.toast('最短的这队……收银机卡纸了，一动不动');
      else this.toast(LANE_LINES[this.asks % LANE_LINES.length]);
      return;
    }
  }

  override debugTargets(): Record<string, Vec2> {
    return {
      short: { x: LANES[1].x, y: 200 },
      long: { x: LANES[0].x, y: 200 },
      kiosk: { x: KIOSK.x + KIOSK.w / 2, y: KIOSK.y + KIOSK.h / 2 },
    };
  }

  override debugState(): Record<string, unknown> {
    return { asks: this.asks, done: this.done };
  }
}

export const level51: LevelDef = {
  id: 'checkout',
  question: '结账排哪队最快？',
  hint: '最短那队的收银机卡纸了——看看角落',
  create: (host) => new CheckoutLevel(host),
};
