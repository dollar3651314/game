import { C, circlePath, paint, roundRectPath, text, type G } from '../core/draw';
import { clamp, pointInCircle, pointInRect, rect, type Vec2 } from '../core/geom';
import { Level, type LevelDef } from './level';
import { fillBounds } from './kit';
import { drawPerson, SKIN } from './sprites';

const MOON = { x: 300, y: 92, r: 20 };
const ROOF = 330;
const S = 1.3;
/** 捏起的手指相对人脚底中心的位置 */
const PINCH_DX = 36;
const PINCH_Y = MOON.y + 6;
const VIEW = rect(24, 24, 352, 300);
const SHUTTER = { x: 200, y: 368 };
/** 手指对准月亮的容差 */
export const ALIGN_TOL = 12;

/** 第 38 关：帮他摘下月亮——借位：在取景框里把他挪到手指正好「捏住」月亮，再按快门 */
class MoonPhotoLevel extends Level {
  private boy = { x: 120, jump: 0 };
  private dragging = false;
  private grabDX = 0;
  private downX = 0;
  private moved = 0;
  private flash = { a: 0 };
  private shots = 0;
  private done = false;
  private t = 0;

  private get pinchX(): number {
    return this.boy.x + PINCH_DX;
  }

  private get aligned(): boolean {
    return Math.abs(this.pinchX - MOON.x) <= ALIGN_TOL;
  }

  override update(dt: number): void {
    this.t += dt;
  }

  override draw(g: G): void {
    const b = this.host.bounds;
    fillBounds(g, b, '#1d2a4a');
    // 星星
    g.fillStyle = '#fff6c8';
    for (let i = 0; i < 14; i++) {
      const x = ((i * 97 + 31) % 380) + 10;
      const y = ((i * 53 + 17) % 200) + 20;
      const tw = (Math.sin(this.t / 300 + i) + 1) / 2;
      g.fillRect(x, y, 2 + tw * 1.5, 2 + tw * 1.5);
    }
    circlePath(g, MOON.x, MOON.y, MOON.r);
    paint(g, '#fff3a0', null);
    // 屋顶
    g.fillStyle = '#2c3550';
    g.fillRect(b.x - 2, ROOF, b.w + 4, b.y + b.h - ROOF + 2);
    for (let x = 0; x < 400; x += 46) {
      roundRectPath(g, x + 8, ROOF + 6, 30, 22, 3);
      paint(g, '#ffd86b', null);
    }
    // 男孩：一只手举高，两根手指捏着
    const fy = ROOF - this.boy.jump;
    drawPerson(g, this.boy.x, fy, S, { shirt: C.pink, mood: this.done ? 'happy' : 'neutral', arms: false });
    g.beginPath();
    g.moveTo(this.boy.x - 26, fy - 128);
    g.lineTo(this.boy.x - 40, fy - 72);
    paint(g, null, C.ink, 16);
    paint(g, null, C.pink, 10);
    const px = this.pinchX;
    const py = PINCH_Y - this.boy.jump;
    g.beginPath();
    g.moveTo(this.boy.x + 26, fy - 128);
    g.lineTo(px - 4, py + 22);
    paint(g, null, C.ink, 16);
    paint(g, null, C.pink, 10);
    circlePath(g, px - 4, py + 24, 9);
    paint(g, SKIN, C.ink, 3);
    for (const dx of [-6, 6]) {
      g.beginPath();
      g.moveTo(px - 4 + dx * 0.3, py + 16);
      g.lineTo(px + dx, py + (this.aligned ? 6 : 2));
      paint(g, null, C.ink, 7);
      paint(g, null, SKIN, 3);
    }
    if (this.aligned && !this.done) {
      circlePath(g, MOON.x, MOON.y, MOON.r + 8);
      paint(g, null, 'rgba(124,242,162,0.9)', 3);
    }
    // 取景框
    g.strokeStyle = C.white;
    g.lineWidth = 4;
    g.beginPath();
    const L = 28;
    for (const [x, y, sx, sy] of CORNERS) {
      const cx = VIEW.x + x * VIEW.w;
      const cy = VIEW.y + y * VIEW.h;
      g.moveTo(cx + sx * L, cy);
      g.lineTo(cx, cy);
      g.lineTo(cx, cy + sy * L);
    }
    g.stroke();
    text(g, '取景框', VIEW.x + 46, VIEW.y + 18, { size: 13, color: C.white });
    circlePath(g, VIEW.x + VIEW.w - 22, VIEW.y + 16, 5);
    paint(g, Math.floor(this.t / 500) % 2 ? '#ff4040' : '#661111', null);
    // 相机底部 + 快门
    g.fillStyle = 'rgba(27,26,23,0.85)';
    g.fillRect(b.x - 2, 340, b.w + 4, b.y + b.h - 338);
    circlePath(g, SHUTTER.x, SHUTTER.y, 22);
    paint(g, C.white, C.ink, 4);
    circlePath(g, SHUTTER.x, SHUTTER.y, 14);
    paint(g, C.pink, null);
    if (this.flash.a > 0) {
      g.save();
      g.globalAlpha = this.flash.a;
      g.fillStyle = C.white;
      g.fillRect(b.x, b.y, b.w, b.h);
      g.restore();
    }
  }

  override pointerDown(p: Vec2): void {
    if (this.done) return;
    if (pointInCircle(p, SHUTTER.x, SHUTTER.y, 32)) return this.snap();
    if (pointInRect(p, rect(this.boy.x - 50, ROOF - 220, 110, 222))) {
      this.dragging = true;
      this.grabDX = p.x - this.boy.x;
      this.downX = p.x;
      this.moved = 0;
    }
  }

  override pointerMove(p: Vec2): void {
    if (!this.dragging) return;
    this.moved = Math.max(this.moved, Math.abs(p.x - this.downX));
    this.boy.x = clamp(p.x - this.grabDX, 50, 340);
  }

  override pointerUp(p: Vec2): void {
    if (!this.dragging) return;
    this.pointerMove(p);
    this.dragging = false;
    if (this.moved < 8) {
      this.tweens.to(this.boy, { jump: 30 }, 150, undefined, () => this.tweens.to(this.boy, { jump: 0 }, 200));
      this.toast('跳起来也够不着……从相机里看看？');
    }
  }

  override pointerCancel(): void {
    this.dragging = false;
  }

  private snap(): void {
    this.shots++;
    this.flash.a = 1;
    this.tweens.to(this.flash, { a: 0 }, 350);
    if (this.aligned) {
      this.done = true;
      this.timers.after(700, () => this.win('借位成功：照片里，他把月亮摘下来了'));
    } else this.toast('照片里差一点——把他挪到手指正好捏住月亮');
  }

  override debugTargets(): Record<string, Vec2> {
    return {
      boy: { x: this.boy.x, y: ROOF - 80 },
      // 让手指捏住月亮的位置
      align: { x: MOON.x - PINCH_DX, y: ROOF - 80 },
      shutter: { ...SHUTTER },
    };
  }

  override debugState(): Record<string, unknown> {
    return { aligned: this.aligned, shots: this.shots, done: this.done, boyX: this.boy.x };
  }
}

const CORNERS: readonly (readonly [number, number, number, number])[] = [
  [0, 0, 1, 1],
  [1, 0, -1, 1],
  [0, 1, 1, -1],
  [1, 1, -1, -1],
];

export const level38: LevelDef = {
  id: 'moon-photo',
  question: '帮他摘下月亮',
  hint: '借位拍照：在取景框里把他挪到手指正好捏住月亮，再按快门',
  create: (host) => new MoonPhotoLevel(host),
};
