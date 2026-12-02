import { C, paint, polyPath, text, type G } from '../core/draw';
import { clamp, pointInRect, rect, type Vec2 } from '../core/geom';
import { Level, type LevelDef } from './level';
import { fillBounds } from './kit';
import { drawPerson } from './sprites';

const GROUND = 336;
const KID_Y = GROUND;
/** 按下超过这么久算「按住跑」，否则算「点一下」 */
const HOLD_MS = 220;
const RUN_SPEED = 0.05;
/** 逆风跑时风筝上升速度（高度 0..1） */
const RISE = 0.0007;

/** 第 41 关：让风筝飞起来——旗子显示风从左边来，转身迎着风跑 */
class KiteLevel extends Level {
  private kid = { x: 250 };
  /** 1 = 面朝右，-1 = 面朝左 */
  private facing = 1;
  private down = false;
  private downMs = 0;
  private running = false;
  private lift = 0;
  private drags = 0;
  private turns = 0;
  private flying = false;
  private t = 0;

  override update(dt: number): void {
    this.t += dt;
    if (this.down && !this.running) {
      this.downMs += dt;
      if (this.downMs >= HOLD_MS) this.running = true;
    }
    if (!this.running || this.flying) return;
    const b = this.host.bounds;
    this.kid.x = clamp(this.kid.x + this.facing * RUN_SPEED * dt, b.x + 40, b.x + b.w - 40);
    if (this.facing === -1) {
      // 迎着风跑：风筝升起来
      this.lift = Math.min(1, this.lift + RISE * dt);
      if (this.lift >= 1) {
        this.flying = true;
        this.running = false;
        this.timers.after(400, () => this.win('迎着风跑，风筝就飞起来了'));
      }
    }
  }

  override draw(g: G): void {
    const b = this.host.bounds;
    fillBounds(g, b, '#cfeaff');
    g.fillStyle = '#9ed27a';
    g.fillRect(b.x - 2, GROUND, b.w + 4, b.y + b.h - GROUND + 2);
    // 远处的旗子：向右飘（风从左边吹来）
    g.fillStyle = C.ink;
    g.fillRect(58, 120, 4, GROUND - 120);
    const wave = Math.sin(this.t / 160) * 4;
    polyPath(g, [
      [62, 122],
      [112, 128 + wave],
      [62, 150],
    ]);
    paint(g, C.pink, C.ink, 2.5);
    // 风的小线条（从左往右）
    g.strokeStyle = 'rgba(255,255,255,0.8)';
    g.lineWidth = 3;
    g.beginPath();
    for (let i = 0; i < 3; i++) {
      const x = ((this.t * 0.08 + i * 140) % 460) - 40;
      g.moveTo(x, 60 + i * 30);
      g.lineTo(x + 26, 60 + i * 30);
    }
    g.stroke();
    // 风筝：在身后，高度由 lift 决定
    const kx = this.kid.x - this.facing * (70 + this.lift * 40);
    const ky = GROUND - 10 - this.lift * 220;
    const handX = this.kid.x - this.facing * 12;
    g.beginPath();
    g.moveTo(handX, KID_Y - 60);
    g.lineTo(kx, ky + 18);
    paint(g, null, C.ink, 1.5);
    g.save();
    g.translate(kx, ky);
    g.rotate(this.lift < 0.2 ? Math.PI / 2.4 : Math.sin(this.t / 300) * 0.1);
    polyPath(g, [
      [0, -24],
      [18, 0],
      [0, 24],
      [-18, 0],
    ]);
    paint(g, '#ffb020', C.ink, 3);
    g.restore();
    // 小孩（脸朝哪边就往哪边跑）
    g.save();
    g.translate(this.kid.x, 0);
    g.scale(this.facing, 1);
    drawPerson(g, 0, KID_Y, 0.7, { shirt: C.green, mood: this.flying ? 'happy' : 'neutral' });
    polyPath(g, [
      [16, KID_Y - 102],
      [26, KID_Y - 96],
      [16, KID_Y - 90],
    ]);
    paint(g, C.ink, null);
    g.restore();
    if (this.running && this.facing === 1) text(g, '哒哒哒', this.kid.x, KID_Y - 130, { size: 14 });
  }

  override pointerDown(p: Vec2): void {
    if (this.flying) return;
    this.down = true;
    this.downMs = 0;
    this.running = false;
    this.tapOnKid = pointInRect(p, rect(this.kid.x - 30, KID_Y - 120, 60, 124));
  }
  private tapOnKid = false;

  override pointerUp(): void {
    if (!this.down) return;
    this.down = false;
    if (this.running) {
      this.running = false;
      if (this.facing === 1 && !this.flying) {
        this.drags++;
        this.toast(this.drags === 1 ? '风筝在地上拖着走……' : '顺着风跑，风筝飞不起来');
      } else if (!this.flying) {
        this.lift = Math.max(0, this.lift - 0.2);
        this.toast('再跑一会儿！');
      }
      return;
    }
    if (this.tapOnKid) {
      this.facing = this.facing === 1 ? -1 : 1;
      this.turns++;
      this.toast(this.facing === -1 ? '转过身，迎着风' : '又转回来了');
    }
  }

  override pointerCancel(): void {
    this.down = false;
    this.running = false;
  }

  override debugTargets(): Record<string, Vec2> {
    return { kid: { x: this.kid.x, y: KID_Y - 60 }, field: { x: 200, y: 370 } };
  }

  override debugState(): Record<string, unknown> {
    return { facing: this.facing, lift: this.lift, drags: this.drags, flying: this.flying, running: this.running };
  }
}

export const level41: LevelDef = {
  id: 'kite',
  question: '让风筝飞起来',
  hint: '看远处的旗子——风从哪边来？点他转身，迎着风按住跑',
  create: (host) => new KiteLevel(host),
};
