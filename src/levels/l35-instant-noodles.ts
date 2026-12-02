import { C, circlePath, paint, roundRectPath, text, type G } from '../core/draw';
import { clamp, pointInCircle, pointInRect, rect, type Vec2 } from '../core/geom';
import { Drag } from '../core/drag';
import { Level, type LevelDef } from './level';
import { fillBounds } from './kit';

const BOWL = { x: 170, rim: 240, bottom: 312, w: 80 };
const KETTLE = { x: 318, y: 170 };
/** 内侧线（水位 0..1） */
export const LINE = 0.7;
/** 超过这个水位就倒太满了 */
export const OVERFLOW = 0.95;
const RATE = 0.0006;
const BOOK_HOME = { x: 62, y: 346 };
/** 压住盖子后等这么久（钟转三圈） */
export const STEEP_MS = 3000;

/** 第 35 关：泡一碗方便面——按住倒水到内侧线，盖子总翘起来，拿书压住，等三圈 */
class InstantNoodlesLevel extends Level {
  private level = 0;
  private pouring = false;
  private poured = false;
  private lid = { a: 0 };
  private book = { x: BOOK_HOME.x, y: BOOK_HOME.y };
  private pressed = false;
  private steep = 0;
  private t = 0;
  private drag = new Drag({
    hit: (p) => !this.pressed && pointInRect(p, rect(this.book.x - 44, this.book.y - 20, 88, 40)),
    anchor: () => this.book,
    onMove: (p) => {
      const b = this.host.bounds;
      this.book.x = clamp(p.x, b.x + 40, b.x + b.w - 40);
      this.book.y = clamp(p.y, b.y + 20, b.y + b.h - 20);
    },
    onEnd: (p) => {
      if (pointInCircle(p, BOWL.x, BOWL.rim - 10, 60)) {
        if (!this.poured) {
          this.toast('先倒热水');
        } else {
          this.pressed = true;
          this.lid.a = 0;
          this.tweens.to(this.book, { x: BOWL.x, y: BOWL.rim - 16 }, 150);
          this.toast('压住了，等它泡好');
          return;
        }
      }
      this.tweens.to(this.book, { x: BOOK_HOME.x, y: BOOK_HOME.y }, 250);
    },
  });

  override update(dt: number): void {
    this.t += dt;
    if (this.pouring) {
      this.level += dt * RATE;
      if (this.level >= OVERFLOW) {
        this.pouring = false;
        this.fail('倒太满，溢出来了！小心烫', 1400);
      }
    }
    // 盖子总是弹起来
    if (this.poured && !this.pressed) this.lid.a = 0.35 + Math.abs(Math.sin(this.t / 260)) * 0.25;
    if (this.pressed && !this.finished) {
      this.steep += dt;
      if (this.steep >= STEEP_MS) this.win('压得稳稳的，开吃！');
    }
  }

  override draw(g: G): void {
    const b = this.host.bounds;
    fillBounds(g, b, '#fff1dc');
    g.fillStyle = '#c58b54';
    g.fillRect(b.x - 2, 316, b.w + 4, b.y + b.h - 314);
    // 墙上的钟：压住后转三圈
    circlePath(g, 70, 80, 34);
    paint(g, C.white);
    const turns = (this.steep / STEEP_MS) * 3;
    g.save();
    g.translate(70, 80);
    g.rotate(turns * Math.PI * 2);
    g.beginPath();
    g.moveTo(0, 0);
    g.lineTo(0, -26);
    paint(g, null, C.pink, 4);
    g.restore();
    g.beginPath();
    g.moveTo(70, 80);
    g.lineTo(84, 80);
    paint(g, null, C.ink, 4);
    // 碗
    const top = BOWL.bottom - this.level * (BOWL.bottom - BOWL.rim);
    g.beginPath();
    g.moveTo(BOWL.x - BOWL.w, BOWL.rim);
    g.lineTo(BOWL.x + BOWL.w, BOWL.rim);
    g.lineTo(BOWL.x + BOWL.w - 16, BOWL.bottom);
    g.lineTo(BOWL.x - BOWL.w + 16, BOWL.bottom);
    g.closePath();
    paint(g, C.white);
    g.save();
    g.clip();
    g.fillStyle = '#f5d48a';
    g.fillRect(BOWL.x - BOWL.w, BOWL.bottom - 26, BOWL.w * 2, 26);
    g.fillStyle = 'rgba(160,210,240,0.75)';
    g.fillRect(BOWL.x - BOWL.w, top, BOWL.w * 2, BOWL.bottom - top);
    g.restore();
    // 内侧线
    const lineY = BOWL.bottom - LINE * (BOWL.bottom - BOWL.rim);
    g.save();
    g.setLineDash([6, 4]);
    g.beginPath();
    g.moveTo(BOWL.x - BOWL.w + 10, lineY);
    g.lineTo(BOWL.x + BOWL.w - 10, lineY);
    paint(g, null, C.pink, 2.5);
    g.restore();
    g.beginPath();
    g.moveTo(BOWL.x - BOWL.w, BOWL.rim);
    g.lineTo(BOWL.x - BOWL.w + 16, BOWL.bottom);
    g.lineTo(BOWL.x + BOWL.w - 16, BOWL.bottom);
    g.lineTo(BOWL.x + BOWL.w, BOWL.rim);
    paint(g, null, C.ink, 4);
    // 盖子（倒完水后盖上，但总翘起来）
    if (this.poured) {
      g.save();
      g.translate(BOWL.x + BOWL.w, BOWL.rim);
      g.rotate(-this.lid.a);
      roundRectPath(g, -BOWL.w * 2 - 4, -8, BOWL.w * 2 + 8, 10, 4);
      paint(g, '#f2f2f2');
      g.restore();
    } else {
      roundRectPath(g, 262, 296, 70, 14, 4);
      paint(g, '#f2f2f2');
    }
    // 热水壶
    g.save();
    g.translate(KETTLE.x, KETTLE.y);
    g.rotate(this.pouring ? -0.6 : 0);
    roundRectPath(g, -30, -30, 60, 64, 16);
    paint(g, C.blue);
    g.beginPath();
    g.moveTo(-28, -12);
    g.lineTo(-52, -26);
    paint(g, null, C.ink, 10);
    paint(g, null, C.blue, 5);
    g.beginPath();
    g.arc(0, -30, 16, Math.PI, 0);
    paint(g, null, C.ink, 5);
    g.restore();
    if (this.pouring) {
      g.strokeStyle = 'rgba(160,210,240,0.9)';
      g.lineWidth = 6;
      g.beginPath();
      g.moveTo(KETTLE.x - 54, KETTLE.y + 8);
      g.quadraticCurveTo(BOWL.x + 50, KETTLE.y + 20, BOWL.x + 30, top);
      g.stroke();
    }
    // 书
    roundRectPath(g, this.book.x - 40, this.book.y - 16, 80, 32, 4);
    paint(g, '#7b5cd6');
    text(g, '书', this.book.x, this.book.y + 1, { size: 15, color: C.white });
    if (this.pressed && this.steep < STEEP_MS) text(g, '泡面中…', BOWL.x, 196, { size: 16 });
  }

  override pointerDown(p: Vec2): void {
    if (this.drag.down(p)) return;
    if (!this.poured && pointInRect(p, rect(KETTLE.x - 60, KETTLE.y - 50, 100, 94))) this.pouring = true;
  }

  override pointerMove(p: Vec2): void {
    this.drag.move(p);
  }

  override pointerUp(p: Vec2): void {
    if (this.drag.up(p)) return;
    if (!this.pouring) return;
    this.pouring = false;
    if (this.level < LINE - 0.04) {
      this.toast('还没到内侧线，再倒点');
      return;
    }
    this.poured = true;
    this.toast('盖上盖子……咦，又弹起来了');
  }

  override pointerCancel(): void {
    this.pouring = false;
    if (!this.drag.dragging) return;
    this.drag.cancel();
    this.tweens.to(this.book, { x: BOOK_HOME.x, y: BOOK_HOME.y }, 250);
  }

  override debugTargets(): Record<string, Vec2> {
    return { kettle: { ...KETTLE }, book: { ...this.book }, lid: { x: BOWL.x, y: BOWL.rim - 10 } };
  }

  override debugState(): Record<string, unknown> {
    return { level: this.level, poured: this.poured, pressed: this.pressed, steep: this.steep };
  }
}

export const level35: LevelDef = {
  id: 'instant-noodles',
  question: '泡一碗方便面',
  hint: '按住热水壶倒到内侧线；盖子老翘，拿书压住',
  create: (host) => new InstantNoodlesLevel(host),
};
