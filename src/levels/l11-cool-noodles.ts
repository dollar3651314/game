import { C, circlePath, ellipsePath, paint, roundRectPath, text, type G } from '../core/draw';
import { clamp, pointInCircle, pointInRect, rect, type Vec2 } from '../core/geom';
import { Drag } from '../core/drag';
import { Level, type LevelDef } from './level';
import { fillBounds } from './kit';

const BOWL = { x: 150, y: 250 };
const FAN = { x: 318, y: 168 };
const PLUG_HOME = { x: 262, y: 300 };
const SOCKET = { x: 56, y: 150 };
const TABLE_Y = 262;
/** 手动扇风走过多少路程吐槽一次 */
const FAN_STROKE = 320;

/** 第 11 关：面太烫——人力扇风只会手酸，把风扇插上电 */
class CoolNoodlesLevel extends Level {
  private plug = { x: PLUG_HOME.x, y: PLUG_HOME.y };
  private plugged = false;
  /** 热度 1 = 刚出锅，0 = 凉了 */
  private hot = { v: 1 };
  private blade = 0;
  private fanning = false;
  private fanTravel = 0;
  private fanned = 0;
  private last: Vec2 = { x: 0, y: 0 };
  private t = 0;
  private drag = new Drag({
    hit: (p) => !this.plugged && pointInCircle(p, this.plug.x, this.plug.y, 34),
    anchor: () => this.plug,
    onMove: (p) => {
      const b = this.host.bounds;
      this.plug.x = clamp(p.x, b.x + 10, b.x + b.w - 10);
      this.plug.y = clamp(p.y, b.y + 10, b.y + b.h - 10);
    },
    onEnd: (p) => {
      if (pointInCircle(p, SOCKET.x, SOCKET.y, 40)) {
        this.plugged = true;
        this.plug.x = SOCKET.x + 16;
        this.plug.y = SOCKET.y;
        this.toast('呼呼呼——');
        this.tweens.to(this.hot, { v: 0 }, 1400);
        this.timers.after(1500, () => this.win('科技改变生活，面刚好入口'));
      } else this.tweens.to(this.plug, { x: PLUG_HOME.x, y: PLUG_HOME.y }, 300);
    },
  });

  override update(dt: number): void {
    this.t += dt;
    if (this.plugged) this.blade += dt * 0.03;
    // 手扇的那点凉意很快又回来了
    else if (!this.fanning && this.hot.v < 1) this.hot.v = Math.min(1, this.hot.v + dt * 0.0004);
  }

  override draw(g: G): void {
    const b = this.host.bounds;
    fillBounds(g, b, '#fff1dc');
    // 墙上插座
    roundRectPath(g, SOCKET.x - 24, SOCKET.y - 24, 48, 48, 8);
    paint(g, C.white, C.ink, 3);
    for (const dy of [-7, 7]) {
      roundRectPath(g, SOCKET.x - 3, SOCKET.y + dy - 4, 6, 8, 2);
      paint(g, C.ink, null);
    }
    // 桌子
    g.beginPath();
    g.rect(b.x - 2, TABLE_Y, b.w + 4, 22);
    paint(g, '#c58b54');
    g.fillStyle = '#e8d3b5';
    g.fillRect(b.x - 2, TABLE_Y + 24, b.w + 4, b.y + b.h - TABLE_Y - 22);
    // 电线：风扇底座 → 插头
    g.beginPath();
    g.moveTo(FAN.x, TABLE_Y);
    g.quadraticCurveTo((FAN.x + this.plug.x) / 2, Math.max(TABLE_Y, this.plug.y) + 40, this.plug.x, this.plug.y);
    paint(g, null, C.ink, 4);
    // 插头
    roundRectPath(g, this.plug.x - 14, this.plug.y - 12, 28, 24, 6);
    paint(g, '#59606b');
    g.fillStyle = '#d9d9d9';
    g.fillRect(this.plug.x + 14, this.plug.y - 8, 8, 4);
    g.fillRect(this.plug.x + 14, this.plug.y + 4, 8, 4);
    // 风扇
    g.beginPath();
    g.moveTo(FAN.x, FAN.y + 30);
    g.lineTo(FAN.x, TABLE_Y - 8);
    paint(g, null, C.ink, 8);
    ellipsePath(g, FAN.x, TABLE_Y - 4, 30, 9);
    paint(g, '#cfd6e0');
    circlePath(g, FAN.x, FAN.y, 40);
    paint(g, '#e8f4ff');
    g.save();
    g.translate(FAN.x, FAN.y);
    for (let i = 0; i < 3; i++) {
      g.rotate((Math.PI * 2) / 3);
      g.save();
      g.rotate(this.blade);
      ellipsePath(g, 18, 0, 17, 9);
      paint(g, C.blue, C.ink, 2.5);
      g.restore();
    }
    g.restore();
    circlePath(g, FAN.x, FAN.y, 6);
    paint(g, C.ink, null);
    // 一碗面
    g.beginPath();
    g.moveTo(BOWL.x - 70, BOWL.y - 30);
    g.quadraticCurveTo(BOWL.x - 68, BOWL.y + 12, BOWL.x, BOWL.y + 12);
    g.quadraticCurveTo(BOWL.x + 68, BOWL.y + 12, BOWL.x + 70, BOWL.y - 30);
    g.closePath();
    paint(g, C.white);
    ellipsePath(g, BOWL.x, BOWL.y - 30, 70, 12);
    paint(g, '#f5d48a');
    g.strokeStyle = '#d9a640';
    g.lineWidth = 3;
    g.beginPath();
    for (let i = -3; i <= 3; i++) {
      g.moveTo(BOWL.x + i * 15 - 6, BOWL.y - 36);
      g.quadraticCurveTo(BOWL.x + i * 15, BOWL.y - 26, BOWL.x + i * 15 + 6, BOWL.y - 34);
    }
    g.stroke();
    roundRectPath(g, BOWL.x - 30, BOWL.y - 60, 4, 50, 2);
    paint(g, '#b98a56', null);
    roundRectPath(g, BOWL.x - 20, BOWL.y - 64, 4, 54, 2);
    paint(g, '#b98a56', null);
    // 热气
    if (this.hot.v > 0.02) {
      g.save();
      g.globalAlpha = Math.min(1, this.hot.v);
      g.strokeStyle = '#9aa3ad';
      g.lineWidth = 4;
      g.lineCap = 'round';
      g.beginPath();
      for (let i = 0; i < 3; i++) {
        const x = BOWL.x - 30 + i * 30;
        const w = Math.sin(this.t / 250 + i) * 6;
        g.moveTo(x, BOWL.y - 50);
        g.bezierCurveTo(x + 12 + w, BOWL.y - 70, x - 12 - w, BOWL.y - 90, x + w, BOWL.y - 70 - 50 * this.hot.v);
      }
      g.stroke();
      g.restore();
      text(g, '烫!', BOWL.x + 60, BOWL.y - 100, { size: 20, color: C.pink });
    }
  }

  override pointerDown(p: Vec2): void {
    if (this.drag.down(p)) return;
    if (pointInRect(p, rect(BOWL.x - 100, BOWL.y - 150, 200, 170))) {
      this.fanning = true;
      this.last.x = p.x;
      this.last.y = p.y;
    }
  }

  override pointerMove(p: Vec2): void {
    if (this.drag.move(p) || !this.fanning) return;
    const d = Math.hypot(p.x - this.last.x, p.y - this.last.y);
    this.last.x = p.x;
    this.last.y = p.y;
    this.fanTravel += d;
    this.hot.v = Math.max(0.75, this.hot.v - d * 0.0005);
    if (this.fanTravel >= FAN_STROKE) {
      this.fanTravel = 0;
      this.fanned++;
      this.toast(this.fanned === 1 ? '呼呼……手都酸了，面还是烫' : '手都酸了，换个思路？');
    }
  }

  override pointerUp(p: Vec2): void {
    this.drag.up(p);
    this.fanning = false;
  }

  override pointerCancel(): void {
    this.fanning = false;
    if (!this.drag.dragging) return;
    this.drag.cancel();
    this.tweens.to(this.plug, { x: PLUG_HOME.x, y: PLUG_HOME.y }, 300);
  }

  override debugTargets(): Record<string, Vec2> {
    return { plug: { ...this.plug }, socket: { ...SOCKET }, bowl: { x: BOWL.x, y: BOWL.y - 60 } };
  }

  override debugState(): Record<string, unknown> {
    return { plugged: this.plugged, heat: this.hot.v, fanned: this.fanned };
  }
}

export const level11: LevelDef = {
  id: 'cool-noodles',
  question: '面太烫了，让它快点凉',
  hint: '桌上那台风扇，好像没插电',
  create: (host) => new CoolNoodlesLevel(host),
};
