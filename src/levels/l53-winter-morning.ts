import { C, circlePath, paint, roundRectPath, text, type G } from '../core/draw';
import { clamp, pointInCircle, pointInRect, rect, type Vec2 } from '../core/geom';
import { Level, type LevelDef } from './level';
import { fillBounds } from './kit';
import { drawHead } from './sprites';

const BED = rect(20, 250, 180, 80);
const FLOOR = 360;
const HEATER_HOME = { x: 336, y: FLOOR };
/** 取暖器离床（被子）至少要这么远：中心 x 不小于这个值 */
export const SAFE_X = 290;
/** 开机后房间变暖要多久 */
export const WARM_MS = 2000;
const CLOCK = { x: 230, y: 236 };
const BLANKET_LINES = ['他又把被子拽了回去', '「再躺一分钟……」'];

/** 第 53 关：冬天早上，起床！——开远处的取暖器，房间暖了他自己起来（取暖器远离床铺） */
class WinterMorningLevel extends Level {
  private heater = { x: HEATER_HOME.x };
  private on = false;
  private warm = 0;
  private held: 'heater' | 'blanket' | null = null;
  private grabX = 0;
  private downAt: Vec2 = { x: 0, y: 0 };
  private moved = 0;
  private pulls = 0;
  private snoozes = 0;
  private unsafe = 0;
  private up = false;

  private get safe(): boolean {
    return this.heater.x >= SAFE_X;
  }

  override update(dt: number): void {
    if (this.up || this.finished) return;
    if (this.on && this.safe && this.held !== 'heater') this.warm = Math.min(1, this.warm + dt / WARM_MS);
    else if (!this.on) this.warm = Math.max(0, this.warm - dt / (WARM_MS * 2));
    // 决定性的一刻再检查一遍：开着、位置安全、没有被拿着
    if (this.warm >= 1 && this.on && this.safe && this.held !== 'heater') {
      this.up = true;
      this.timers.after(600, () => this.win('房间暖和了，他自己就起来了'));
    }
  }

  override draw(g: G): void {
    const b = this.host.bounds;
    const w = this.warm;
    fillBounds(g, b, '#dfe6ee');
    if (w > 0) {
      g.save();
      g.globalAlpha = w * 0.5;
      g.fillStyle = '#ffd9a8';
      g.fillRect(b.x - 2, b.y - 2, b.w + 4, b.h + 4);
      g.restore();
    }
    g.fillStyle = '#c9b08a';
    g.fillRect(b.x - 2, FLOOR, b.w + 4, b.y + b.h - FLOOR + 2);
    // 窗户：结霜，变暖后化开
    roundRectPath(g, 140, 40, 120, 100, 6);
    paint(g, '#bfe7ff');
    g.save();
    g.globalAlpha = 1 - w;
    roundRectPath(g, 144, 44, 112, 92, 4);
    g.fillStyle = '#f4f8ff';
    g.fill();
    g.strokeStyle = '#cfe0f0';
    g.lineWidth = 2;
    g.beginPath();
    for (let i = 0; i < 5; i++) {
      g.moveTo(160 + i * 20, 60);
      g.lineTo(170 + i * 20, 80);
      g.lineTo(160 + i * 20, 100);
    }
    g.stroke();
    g.restore();
    // 床 + 被子里的他
    roundRectPath(g, BED.x, BED.y, BED.w, BED.h, 10);
    paint(g, '#8a5a35');
    roundRectPath(g, BED.x + 6, BED.y - 22, 54, 26, 10);
    paint(g, C.white);
    if (this.up) {
      drawHead(g, 120, 200, 1, { mood: 'happy' });
      roundRectPath(g, 96, 222, 48, 40, 12);
      paint(g, C.green);
    } else drawHead(g, 52, 232, 0.9, { mood: 'sleepy' });
    roundRectPath(g, BED.x + 30, BED.y - 18, BED.w - 34, 46, 18);
    paint(g, '#7aa6d8');
    // 床头闹钟
    circlePath(g, CLOCK.x, CLOCK.y, 16);
    paint(g, C.pink);
    text(g, '7:00', CLOCK.x, CLOCK.y + 1, { size: 10, color: C.white });
    // 取暖器（在房间另一头，远离床铺；开着时只画暖光，不画火）
    const hx = this.heater.x;
    if (this.on) {
      g.save();
      g.globalAlpha = 0.35;
      circlePath(g, hx, FLOOR - 50, 70);
      g.fillStyle = '#ffb86b';
      g.fill();
      g.restore();
    }
    roundRectPath(g, hx - 28, FLOOR - 96, 56, 90, 10);
    paint(g, C.white);
    for (let i = 0; i < 4; i++) {
      roundRectPath(g, hx - 18, FLOOR - 84 + i * 18, 36, 8, 4);
      paint(g, this.on ? '#ff9a4a' : '#cfd6e0', null);
    }
    circlePath(g, hx, FLOOR - 4, 4);
    paint(g, this.on ? C.green : '#9aa3ad', null);
    text(g, '取暖器', hx, FLOOR + 14, { size: 12, weight: 'normal' });
  }

  override pointerDown(p: Vec2): void {
    if (this.up) return;
    this.downAt.x = p.x;
    this.downAt.y = p.y;
    this.moved = 0;
    if (pointInRect(p, rect(this.heater.x - 34, FLOOR - 100, 68, 104))) {
      this.held = 'heater';
      this.grabX = p.x - this.heater.x;
      return;
    }
    if (pointInCircle(p, CLOCK.x, CLOCK.y, 26)) {
      this.snoozes++;
      this.toast('他按掉了闹钟：再睡五分钟……');
      return;
    }
    if (pointInRect(p, rect(BED.x + 30, BED.y - 20, BED.w - 30, 50))) this.held = 'blanket';
  }

  override pointerMove(p: Vec2): void {
    if (!this.held) return;
    this.moved = Math.max(this.moved, Math.hypot(p.x - this.downAt.x, p.y - this.downAt.y));
    if (this.held !== 'heater' || this.moved < 8) return;
    if (this.on) {
      // 搬动前先关掉
      this.on = false;
      this.toast('搬动前先关掉取暖器');
    }
    const b = this.host.bounds;
    this.heater.x = clamp(p.x - this.grabX, b.x + 30, b.x + b.w - 30);
  }

  override pointerUp(p: Vec2): void {
    const h = this.held;
    if (!h) return;
    this.pointerMove(p);
    this.held = null;
    if (h === 'blanket') {
      if (this.moved >= 8) {
        this.pulls++;
        this.toast(BLANKET_LINES[(this.pulls - 1) % BLANKET_LINES.length]);
      }
      return;
    }
    if (this.moved >= 8) {
      if (!this.safe) {
        this.unsafe++;
        this.toast('取暖器要离床和被子远一点');
        this.tweens.to(this.heater, { x: HEATER_HOME.x }, 300);
      }
      return;
    }
    // 点一下：开关
    if (!this.on && !this.safe) {
      this.toast('离床太近，不能开');
      return;
    }
    this.on = !this.on;
    this.toast(this.on ? '取暖器开了，房间慢慢暖起来' : '关掉了');
  }

  override pointerCancel(): void {
    this.held = null;
    if (!this.safe) this.tweens.to(this.heater, { x: HEATER_HOME.x }, 300);
  }

  override debugTargets(): Record<string, Vec2> {
    return {
      heater: { x: this.heater.x, y: FLOOR - 50 },
      nearBed: { x: BED.x + BED.w + 20, y: FLOOR - 50 },
      clock: { ...CLOCK },
      blanket: { x: 140, y: BED.y },
      blanketPull: { x: 240, y: BED.y + 10 },
    };
  }

  override debugState(): Record<string, unknown> {
    return {
      on: this.on,
      warm: this.warm,
      up: this.up,
      heaterX: this.heater.x,
      safe: this.safe,
      pulls: this.pulls,
      snoozes: this.snoozes,
      unsafe: this.unsafe,
    };
  }
}

export const level53: LevelDef = {
  id: 'winter-morning',
  question: '冬天早上，起床！',
  hint: '拽被子没用——打开房间另一头的取暖器，等房间暖起来',
  create: (host) => new WinterMorningLevel(host),
};
