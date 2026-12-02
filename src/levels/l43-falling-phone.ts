import { C, ellipsePath, paint, roundRectPath, text, type G } from '../core/draw';
import { clamp, pointInRect, rect, type Vec2 } from '../core/geom';
import { Drag } from '../core/drag';
import { Level, type LevelDef } from './level';
import { fillBounds } from './kit';
import { drawPhone } from './sprites';

const TABLE = rect(20, 220, 210, 14);
const FLOOR = 372;
const SLIDE = 0.006;
const CUSHION_HOME = { x: 330, y: FLOOR };
/** 靠垫落点要在手机正下方多少以内 */
const CATCH_X = 46;

/** 第 43 关：接住要掉的手机——点它反而推下去，把靠垫拖到它下方 */
class FallingPhoneLevel extends Level {
  private phone = { x: 196, y: TABLE.y - 8, a: 0 };
  private falling = false;
  private landed = false;
  private pushed = false;
  private cushion = { x: CUSHION_HOME.x, y: CUSHION_HOME.y, squash: 0 };
  private drag = new Drag({
    hit: (p) => !this.landed && pointInRect(p, rect(this.cushion.x - 52, this.cushion.y - 34, 104, 40)),
    anchor: () => this.cushion,
    onMove: (p) => {
      const b = this.host.bounds;
      this.cushion.x = clamp(p.x, b.x + 50, b.x + b.w - 50);
    },
    onEnd: () => {},
  });

  override update(dt: number): void {
    if (this.falling || this.landed || this.finished) return;
    this.phone.x += dt * SLIDE;
    this.phone.a = Math.max(0, (this.phone.x - (TABLE.x + TABLE.w - 12)) / 30);
    if (this.phone.x > TABLE.x + TABLE.w + 8) this.fall();
  }

  private fall(): void {
    this.falling = true;
    if (this.drag.dragging) this.drag.cancel();
    const caught = Math.abs(this.cushion.x - this.phone.x) <= CATCH_X;
    const y = caught ? FLOOR - 40 : FLOOR - 10;
    this.tweens.to(this.phone, { y, a: Math.PI / 2 }, 420, undefined, () => {
      this.landed = true;
      if (caught) {
        this.tweens.to(this.cushion, { squash: 1 }, 100, undefined, () =>
          this.tweens.to(this.cushion, { squash: 0 }, 160),
        );
        this.timers.after(400, () => this.win('稳稳接住，心跳恢复'));
      } else {
        this.fail(this.pushed ? '手滑了！啪——还好没碎' : '啪！还好没碎……心跳都停了一拍', 1400);
      }
    });
  }

  override draw(g: G): void {
    const b = this.host.bounds;
    fillBounds(g, b, '#f1ece2');
    g.fillStyle = '#d8c7a0';
    g.fillRect(b.x - 2, FLOOR, b.w + 4, b.y + b.h - FLOOR + 2);
    roundRectPath(g, TABLE.x, TABLE.y, TABLE.w, TABLE.h, 4);
    paint(g, '#b98a56');
    g.fillStyle = '#8a5a35';
    g.fillRect(TABLE.x + 16, TABLE.y + TABLE.h, 10, FLOOR - TABLE.y - TABLE.h);
    g.fillRect(TABLE.x + TABLE.w - 26, TABLE.y + TABLE.h, 10, FLOOR - TABLE.y - TABLE.h);
    // 靠垫
    const sq = this.cushion.squash;
    ellipsePath(g, this.cushion.x, this.cushion.y - 16 + sq * 6, 50, 18 - sq * 6);
    paint(g, C.pink);
    // 手机
    g.save();
    g.translate(this.phone.x, this.phone.y);
    g.rotate(this.phone.a);
    drawPhone(g, 0, 0, 0.5, { screen: '#9fd3ff' });
    g.restore();
    if (!this.falling && this.phone.a > 0)
      text(g, '！', this.phone.x + 4, this.phone.y - 40, {
        size: 28,
        color: C.pink,
        outline: { color: C.ink, width: 5 },
      });
  }

  override pointerDown(p: Vec2): void {
    if (this.falling) return;
    if (this.drag.down(p)) return;
    if (pointInRect(p, rect(this.phone.x - 26, this.phone.y - 30, 52, 60))) {
      // 想扶一下，结果手滑推了下去
      this.pushed = true;
      this.phone.x = TABLE.x + TABLE.w + 10;
      this.fall();
    }
  }

  override pointerMove(p: Vec2): void {
    this.drag.move(p);
  }

  override pointerUp(p: Vec2): void {
    this.drag.up(p);
  }

  override pointerCancel(): void {
    this.drag.cancel();
  }

  override debugTargets(): Record<string, Vec2> {
    return {
      phone: { x: this.phone.x, y: this.phone.y },
      cushion: { x: this.cushion.x, y: this.cushion.y - 16 },
      underEdge: { x: TABLE.x + TABLE.w + 10, y: FLOOR - 16 },
    };
  }

  override debugState(): Record<string, unknown> {
    return { falling: this.falling, landed: this.landed, cushionX: this.cushion.x };
  }
}

export const level43: LevelDef = {
  id: 'falling-phone',
  question: '接住要掉的手机',
  hint: '别碰手机——把靠垫拖到它正下方',
  create: (host) => new FallingPhoneLevel(host),
};
