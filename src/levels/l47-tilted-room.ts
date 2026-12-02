import { C, circlePath, ellipsePath, paint, roundRectPath, type G } from '../core/draw';
import { pointInRect, rect, type Vec2 } from '../core/geom';
import { RotateTracker } from '../core/gesture';
import { Ease } from '../core/tween';
import { Level, type LevelDef } from './level';
import { fillBounds } from './kit';

/** 房间旋转中心 */
const CENTER = { x: 200, y: 220 };
/** 房间初始歪的角度（弧度） */
export const ROOM_TILT = 0.2;
/** 转到这个角度以内松手就吸附摆正 */
export const LEVEL_TOL = 0.06;
const PAINTING = rect(130, 70, 120, 86);
const TANK = rect(262, 210, 100, 70);
const FLOOR_Y = 300;
const DRAG_R = 150;

/** 第 47 关：把墙上的画挂正——画是正的，是整个房间歪了（看鱼缸水面） */
class TiltedRoomLevel extends Level {
  private room = { a: ROOM_TILT };
  private art = { a: 0 };
  private rot = new RotateTracker(CENTER.x, CENTER.y, 20);
  private paintRot = new RotateTracker(PAINTING.x + PAINTING.w / 2, PAINTING.y + PAINTING.h / 2, 8);
  private mode: 'room' | 'painting' | null = null;
  private paintTries = 0;
  private done = false;
  private t = 0;

  override update(dt: number): void {
    this.t += dt;
  }

  /** 屏幕坐标 → 房间坐标 */
  private toRoom(p: Vec2, out: Vec2): Vec2 {
    const c = Math.cos(-this.room.a);
    const s = Math.sin(-this.room.a);
    const dx = p.x - CENTER.x;
    const dy = p.y - CENTER.y;
    out.x = CENTER.x + dx * c - dy * s;
    out.y = CENTER.y + dx * s + dy * c;
    return out;
  }
  private readonly tmp: Vec2 = { x: 0, y: 0 };

  /** 指针（屏幕/设计坐标）是否落在房间地板上 */
  private onFloor(p: Vec2): boolean {
    return this.toRoom(p, this.tmp).y >= FLOOR_Y;
  }

  override draw(g: G): void {
    const b = this.host.bounds;
    fillBounds(g, b, '#2c2f36');
    g.save();
    g.translate(CENTER.x, CENTER.y);
    g.rotate(this.room.a);
    g.translate(-CENTER.x, -CENTER.y);
    // 房间（画得比可见区域大，转起来不露边）
    g.fillStyle = '#f6ead8';
    g.fillRect(-300, -400, 1000, 400 + FLOOR_Y);
    g.fillStyle = '#c58b54';
    g.fillRect(-300, FLOOR_Y, 1000, 600);
    g.strokeStyle = 'rgba(27,26,23,0.15)';
    g.lineWidth = 2;
    g.beginPath();
    for (let x = -280; x < 700; x += 50) {
      g.moveTo(x, FLOOR_Y);
      g.lineTo(x, FLOOR_Y + 600);
    }
    g.stroke();
    // 画（与房间对齐，所以在屏幕上看是歪的）
    g.save();
    g.translate(PAINTING.x + PAINTING.w / 2, PAINTING.y + PAINTING.h / 2);
    g.rotate(this.art.a);
    roundRectPath(g, -PAINTING.w / 2, -PAINTING.h / 2, PAINTING.w, PAINTING.h, 4);
    paint(g, '#8a5a35');
    g.fillStyle = '#bfe7ff';
    g.fillRect(-PAINTING.w / 2 + 10, -PAINTING.h / 2 + 10, PAINTING.w - 20, PAINTING.h - 20);
    circlePath(g, 24, -14, 10);
    paint(g, C.bg, null);
    g.beginPath();
    g.moveTo(-50, 30);
    g.lineTo(-14, -4);
    g.lineTo(20, 30);
    g.closePath();
    paint(g, '#6cc46a', null);
    g.restore();
    // 鱼缸架 + 鱼缸
    roundRectPath(g, TANK.x - 6, TANK.y + TANK.h, TANK.w + 12, FLOOR_Y - TANK.y - TANK.h, 4);
    paint(g, '#8a5a35');
    g.save();
    g.beginPath();
    g.rect(TANK.x, TANK.y, TANK.w, TANK.h);
    g.clip();
    g.fillStyle = '#eaf6ff';
    g.fillRect(TANK.x, TANK.y, TANK.w, TANK.h);
    // 水面永远是水平的（相对屏幕）：在鱼缸里反向旋转后画水
    g.translate(TANK.x + TANK.w / 2, TANK.y + TANK.h / 2);
    g.rotate(-this.room.a);
    g.fillStyle = '#7fc4f0';
    g.fillRect(-120, -14, 240, 120);
    g.strokeStyle = '#4a9fd8';
    g.lineWidth = 3;
    g.beginPath();
    g.moveTo(-120, -14);
    g.lineTo(120, -14);
    g.stroke();
    const fx = Math.sin(this.t / 700) * 20;
    ellipsePath(g, fx, 14, 12, 7);
    paint(g, '#ffb020', C.ink, 2);
    g.restore();
    roundRectPath(g, TANK.x, TANK.y, TANK.w, TANK.h, 4);
    paint(g, null, C.ink, 4);
    g.restore();
  }

  override pointerDown(p: Vec2): void {
    if (this.done) return;
    const r = this.toRoom(p, this.tmp);
    if (pointInRect(r, PAINTING, 8)) {
      this.mode = 'painting';
      this.paintRot.down(r);
      return;
    }
    // 只有从地板上起手才转房间（防止随手一划误过关）
    if (!this.onFloor(p)) return;
    this.mode = 'room';
    this.rot.down(p);
  }

  override pointerMove(p: Vec2): void {
    if (this.mode === 'painting') {
      this.art.a += this.paintRot.move(this.toRoom(p, this.tmp));
    } else if (this.mode === 'room') {
      this.room.a += this.rot.move(p);
    }
  }

  override pointerUp(p: Vec2): void {
    const m = this.mode;
    if (!m) return;
    this.pointerMove(p);
    this.mode = null;
    if (m === 'painting') {
      this.paintRot.up();
      if (Math.abs(this.art.a) > 0.02) {
        this.paintTries++;
        this.toast(this.paintTries === 1 ? '它自己弹回去了：「我是正的！」' : '画说它是正的……那歪的是谁？');
      }
      this.tweens.to(this.art, { a: 0 }, 400, Ease.outBack);
      return;
    }
    this.rot.up();
    if (Math.abs(this.room.a) <= LEVEL_TOL) {
      this.done = true;
      this.tweens.to(this.room, { a: 0 }, 200);
      this.timers.after(500, () => this.win('原来是整个房间歪了——现在都正了'));
    }
  }

  override pointerCancel(): void {
    this.mode = null;
    this.tweens.to(this.art, { a: 0 }, 300);
  }

  override debugTargets(): Record<string, Vec2> {
    // 绕中心画弧把房间转正：起点在中心正下方偏右，终点转过 -room.a
    const a0 = Math.PI / 2 - 0.4;
    const a1 = a0 - this.room.a;
    const pc = { x: PAINTING.x + PAINTING.w / 2, y: PAINTING.y + PAINTING.h / 2 };
    const c = Math.cos(this.room.a);
    const s = Math.sin(this.room.a);
    const toScreen = (x: number, y: number) => ({
      x: CENTER.x + (x - CENTER.x) * c - (y - CENTER.y) * s,
      y: CENTER.y + (x - CENTER.x) * s + (y - CENTER.y) * c,
    });
    return {
      floorFrom: { x: CENTER.x + Math.cos(a0) * DRAG_R, y: CENTER.y + Math.sin(a0) * DRAG_R },
      floorTo: { x: CENTER.x + Math.cos(a1) * DRAG_R, y: CENTER.y + Math.sin(a1) * DRAG_R },
      paintingEdge: toScreen(pc.x + 50, pc.y + 30),
      paintingTurn: toScreen(pc.x + 30, pc.y + 50),
    };
  }

  override debugState(): Record<string, unknown> {
    return { roomA: this.room.a, paintTries: this.paintTries, done: this.done };
  }
}

export const level47: LevelDef = {
  id: 'tilted-room',
  question: '把墙上的画挂正',
  hint: '看鱼缸：水面和缸沿不平行——歪的是整个房间，拖地板把房间转正',
  create: (host) => new TiltedRoomLevel(host),
};
