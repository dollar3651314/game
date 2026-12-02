import { C, circlePath, ellipsePath, paint, polyPath, roundRectPath, type G } from '../core/draw';
import { pointInCircle, pointInRect, rect, type Vec2 } from '../core/geom';
import { Level, type LevelDef } from './level';
import { fillBounds } from './kit';
import { drawPerson } from './sprites';

const WATER_Y = 220;
/** 剑落水的位置（船后方的涟漪和气泡） */
const SPLASH = { x: 92, y: 262 };
const BOAT_Y = 214;
const DRIFT = 0.012;
const BOAT_MAX = 300;

/** 第 34 关：船上掉的剑在哪？——别看船上的记号，看船后方冒泡的水面 */
class BoatSwordLevel extends Level {
  private boat = { x: 170 };
  private t = 0;
  private marks = 0;
  private sword = { y: 0, k: 0 };
  private found = false;

  override update(dt: number): void {
    this.t += dt;
    if (!this.found) this.boat.x = Math.min(BOAT_MAX, this.boat.x + dt * DRIFT);
  }

  private readonly m: Vec2 = { x: 0, y: BOAT_Y + 12 };

  /** 船舷记号的位置（复用同一个对象） */
  private get mark(): Vec2 {
    this.m.x = this.boat.x + 30;
    return this.m;
  }

  override draw(g: G): void {
    const b = this.host.bounds;
    fillBounds(g, b, '#cfeaff');
    // 远山
    polyPath(g, [
      [b.x - 2, WATER_Y],
      [60, 140],
      [140, WATER_Y],
      [250, 120],
      [b.x + b.w + 2, WATER_Y],
    ]);
    paint(g, '#a6d29a', null);
    g.fillStyle = '#4a9fd8';
    g.fillRect(b.x - 2, WATER_Y, b.w + 4, b.y + b.h - WATER_Y + 2);
    // 水波纹
    g.strokeStyle = 'rgba(255,255,255,0.5)';
    g.lineWidth = 3;
    g.beginPath();
    for (let i = 0; i < 6; i++) {
      const x = ((i * 83 + this.t * 0.02) % 460) - 30;
      g.moveTo(x, 300 + (i % 3) * 30);
      g.quadraticCurveTo(x + 15, 294 + (i % 3) * 30, x + 30, 300 + (i % 3) * 30);
    }
    g.stroke();
    // 剑落水处：一圈圈涟漪 + 冒泡
    if (!this.found) {
      for (let i = 0; i < 3; i++) {
        const k = ((this.t / 900 + i / 3) % 1) * 1;
        g.save();
        g.globalAlpha = 1 - k;
        ellipsePath(g, SPLASH.x, SPLASH.y, 10 + k * 34, 4 + k * 10);
        paint(g, null, C.white, 2.5);
        g.restore();
      }
      for (let i = 0; i < 3; i++) {
        const k = (this.t / 600 + i * 0.33) % 1;
        circlePath(g, SPLASH.x - 8 + i * 8, SPLASH.y - k * 18, 3 + i);
        paint(g, null, C.white, 2);
      }
    } else {
      // 捞上来的剑
      g.save();
      g.translate(SPLASH.x, SPLASH.y - this.sword.k * 70);
      g.rotate(-0.4);
      roundRectPath(g, -4, -50, 8, 70, 3);
      paint(g, '#dfe6ee');
      roundRectPath(g, -14, 18, 28, 6, 3);
      paint(g, '#c98a4a');
      roundRectPath(g, -3, 24, 6, 16, 3);
      paint(g, '#8a5a35');
      g.restore();
    }
    // 船：往右漂
    const x = this.boat.x;
    drawPerson(g, x - 10, BOAT_Y - 4, 0.6, { shirt: '#b98a56', mood: this.found ? 'happy' : 'neutral' });
    polyPath(g, [
      [x - 70, BOAT_Y - 6],
      [x + 70, BOAT_Y - 6],
      [x + 52, BOAT_Y + 26],
      [x - 52, BOAT_Y + 26],
    ]);
    paint(g, '#a86b3c');
    // 船舷上刻的记号
    g.beginPath();
    g.moveTo(this.mark.x - 6, BOAT_Y + 4);
    g.lineTo(this.mark.x + 6, BOAT_Y + 18);
    g.moveTo(this.mark.x + 6, BOAT_Y + 4);
    g.lineTo(this.mark.x - 6, BOAT_Y + 18);
    paint(g, null, C.white, 3);
  }

  override pointerDown(p: Vec2): void {
    if (this.found) return;
    const m = this.mark;
    if (pointInCircle(p, m.x, m.y, 24)) {
      this.marks++;
      this.toast(this.marks === 1 ? '在记号这儿捞？剑可不会跟着船走' : '船一直在往前漂……剑还在原地');
      return;
    }
    if (pointInCircle(p, SPLASH.x, SPLASH.y, 44)) {
      this.found = true;
      this.tweens.to(this.sword, { k: 1 }, 500);
      this.timers.after(700, () => this.win('剑掉在哪就在哪——刻舟求剑，反着来'));
      return;
    }
    if (pointInRect(p, rect(this.boat.x - 70, BOAT_Y - 100, 140, 130))) this.toast('船一直在往右漂');
  }

  override debugTargets(): Record<string, Vec2> {
    return { mark: { ...this.mark }, splash: { ...SPLASH }, boat: { x: this.boat.x - 40, y: BOAT_Y + 10 } };
  }

  override debugState(): Record<string, unknown> {
    return { marks: this.marks, found: this.found, boatX: this.boat.x };
  }
}

export const level34: LevelDef = {
  id: 'boat-sword',
  question: '船上掉的剑在哪？',
  hint: '船在漂，剑不会动——看看船后面冒泡的水面',
  create: (host) => new BoatSwordLevel(host),
};
