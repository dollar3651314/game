import { C, circlePath, paint, polyPath, roundRectPath, text, type G } from '../core/draw';
import { clamp, pointInRect, rect, type Vec2 } from '../core/geom';
import { Level, type LevelDef } from './level';
import { fillBounds } from './kit';
import { drawPerson } from './sprites';

const NEAR_Y = 300;
const FAR_Y = 176;
const STOP_X = 120;
/** 对面那辆车进站要多久 */
export const ARRIVE_MS = 1500;

function drawBus(g: G, x: number, y: number, dir: 1 | -1, color: string, label: string): void {
  g.save();
  g.translate(x, y);
  g.scale(dir, 1);
  roundRectPath(g, -70, -56, 140, 56, 10);
  paint(g, color);
  for (let i = 0; i < 4; i++) {
    roundRectPath(g, -60 + i * 30, -48, 22, 20, 4);
    paint(g, '#cfe9ff', C.ink, 2);
  }
  for (const wx of [-42, 42]) {
    circlePath(g, wx, 0, 11);
    paint(g, C.ink, null);
  }
  g.restore();
  text(g, label, x, y - 16, { size: 13, color: C.white });
}

/** 第 45 关：追上那辆公交车——它往反方向开，点对面刚进站的那辆 */
class BusLevel extends Level {
  private guy = { x: 150, step: 0 };
  private bus = { x: 270 };
  private other = { x: 520 };
  private taps = 0;
  private boarded = false;

  override setup(): void {
    this.tweens.to(this.other, { x: STOP_X + 10 }, ARRIVE_MS);
  }

  override update(dt: number): void {
    if (this.boarded) return;
    // 离站的车慢慢往右开，永远比他快一点
    this.bus.x = Math.max(this.bus.x + dt * 0.01, this.guy.x + 70);
    this.guy.step = Math.max(0, this.guy.step - dt * 0.004);
  }

  override draw(g: G): void {
    const b = this.host.bounds;
    fillBounds(g, b, '#d8f0ff');
    // 马路（两条车道）+ 对面人行道
    g.fillStyle = '#c9c4b8';
    g.fillRect(b.x - 2, 110, b.w + 4, 40);
    g.fillStyle = '#4a4f57';
    g.fillRect(b.x - 2, 150, b.w + 4, 160);
    g.fillStyle = C.white;
    for (let x = Math.floor(b.x / 40) * 40; x < b.x + b.w; x += 40) g.fillRect(x, 228, 22, 4);
    g.fillStyle = '#c9c4b8';
    g.fillRect(b.x - 2, 310, b.w + 4, b.y + b.h - 308);
    // 站牌：回家方向在左边
    g.fillStyle = C.ink;
    g.fillRect(56, 318, 5, 60);
    roundRectPath(g, 22, 310, 76, 34, 6);
    paint(g, C.white, C.ink, 3);
    polyPath(g, [
      [32, 327],
      [46, 317],
      [46, 337],
    ]);
    paint(g, C.green, null);
    text(g, '回家', 70, 327, { size: 15 });
    // 对面那辆往左开（回家方向）
    drawBus(g, this.other.x, FAR_Y, -1, C.green, '← 回家');
    // 离站的车往右开
    drawBus(g, this.bus.x, NEAR_Y, 1, C.pink, '远方 →');
    drawPerson(g, this.guy.x, 372 - this.guy.step * 6, 0.62, {
      shirt: C.blue,
      mood: this.boarded ? 'happy' : this.taps > 2 ? 'annoyed' : 'neutral',
    });
  }

  override pointerDown(p: Vec2): void {
    if (this.boarded) return;
    if (pointInRect(p, rect(this.other.x - 70, FAR_Y - 60, 140, 70))) {
      if (this.other.x > STOP_X + 40) {
        this.toast('它还没进站');
        return;
      }
      this.boarded = true;
      this.toast('上对面这辆，回家方向');
      this.timers.after(500, () => this.win('追了半天是反方向，坐对面那辆才对'));
      return;
    }
    if (pointInRect(p, rect(this.bus.x - 70, NEAR_Y - 60, 140, 70))) {
      this.toast('看看站牌，它往哪边开？');
      return;
    }
    if (pointInRect(p, rect(this.guy.x - 30, 270, 60, 106))) {
      this.taps++;
      this.guy.step = 1;
      const b = this.host.bounds;
      this.guy.x = clamp(this.guy.x + 14, b.x + 30, b.x + b.w - 30);
      if (this.taps === 6) this.toast('永远差一点……它开的方向对吗？');
    }
  }

  override debugTargets(): Record<string, Vec2> {
    return {
      guy: { x: this.guy.x, y: 330 },
      leaving: { x: this.bus.x, y: NEAR_Y - 30 },
      other: { x: this.other.x, y: FAR_Y - 30 },
    };
  }

  override debugState(): Record<string, unknown> {
    return {
      taps: this.taps,
      boarded: this.boarded,
      arrived: this.other.x <= STOP_X + 40,
      gap: this.bus.x - this.guy.x,
    };
  }
}

export const level45: LevelDef = {
  id: 'bus',
  question: '追上那辆公交车',
  hint: '看站牌：回家方向在左边——那辆车往哪开？',
  create: (host) => new BusLevel(host),
};
