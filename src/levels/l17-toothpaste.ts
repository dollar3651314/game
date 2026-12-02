import { C, circlePath, ellipsePath, paint, polyPath, roundRectPath, type G } from '../core/draw';
import { pointInRect, rect, type Vec2 } from '../core/geom';
import { PathFollow } from '../core/gesture';
import { Level, type LevelDef } from './level';
import { fillBounds } from './kit';

const Y = 170;
const TAIL_X = 336;
const HEAD_X = 112;
/** 卷到这个进度就挤出来了 */
const DONE_AT = 0.95;

/** 第 17 关：再挤出一点牙膏——捏不出来，要从尾巴往头部卷 */
class ToothpasteLevel extends Level {
  private path = new PathFollow(
    [
      { x: TAIL_X, y: Y },
      { x: HEAD_X, y: Y },
    ],
    42,
    70,
  );
  private squeezes = 0;
  private down: Vec2 | null = null;
  private moved = 0;
  private done = false;
  private blob = { k: 0 };

  override draw(g: G): void {
    const b = this.host.bounds;
    fillBounds(g, b, '#e6f6f8');
    // 洗手台
    g.fillStyle = C.white;
    g.fillRect(b.x - 2, 250, b.w + 4, b.y + b.h - 248);
    g.beginPath();
    g.moveTo(b.x - 2, 250);
    g.lineTo(b.x + b.w + 2, 250);
    paint(g, null, C.ink, 4);
    // 牙刷：刷头在管口下方
    roundRectPath(g, 20, 284, 260, 16, 8);
    paint(g, C.blue);
    roundRectPath(g, 30, 266, 70, 20, 4);
    paint(g, C.white, C.ink, 3);
    g.strokeStyle = C.ink;
    g.lineWidth = 2;
    g.beginPath();
    for (let x = 38; x <= 92; x += 9) {
      g.moveTo(x, 268);
      g.lineTo(x, 284);
    }
    g.stroke();
    // 挤出来的一颗牙膏
    if (this.blob.k > 0) {
      ellipsePath(g, 64, 260 - 4 * this.blob.k, 26 * this.blob.k, 10 * this.blob.k + 2);
      paint(g, C.white, C.ink, 3);
      ellipsePath(g, 64, 258 - 4 * this.blob.k, 16 * this.blob.k, 4 * this.blob.k);
      paint(g, '#7ad0e6', null);
    }
    // 牙膏管：卷起的部分从尾巴开始
    const p = this.path.progress;
    const rollX = TAIL_X - p * (TAIL_X - HEAD_X);
    const thick = 22 + (1 - p) * 4;
    polyPath(g, [
      [HEAD_X, Y - thick],
      [rollX, Y - thick + 6],
      [rollX, Y + thick - 6],
      [HEAD_X, Y + thick],
    ]);
    paint(g, '#f4f4f4');
    // 管身条纹（不是任何品牌）
    if (rollX - HEAD_X > 50) {
      g.beginPath();
      g.rect(HEAD_X + 16, Y - 6, Math.min(120, rollX - HEAD_X - 40), 12);
      paint(g, C.pink, null);
    }
    // 尾巴的折边 / 卷起来的卷
    if (p < 0.02) {
      g.beginPath();
      g.rect(TAIL_X - 6, Y - 24, 18, 48);
      paint(g, '#dcdcdc');
      g.strokeStyle = C.ink;
      g.lineWidth = 2;
      g.beginPath();
      for (let yy = Y - 20; yy <= Y + 20; yy += 8) {
        g.moveTo(TAIL_X + 1, yy);
        g.lineTo(TAIL_X + 9, yy);
      }
      g.stroke();
    } else {
      const r = 12 + p * 10;
      ellipsePath(g, rollX + 4, Y, r * 0.8, 24);
      paint(g, '#dcdcdc');
      circlePath(g, rollX + 4, Y, r * 0.35);
      paint(g, null, C.ink, 2);
    }
    // 管口 + 盖子（开着）
    roundRectPath(g, HEAD_X - 24, Y - 12, 26, 24, 4);
    paint(g, '#f4f4f4');
    roundRectPath(g, HEAD_X - 34, Y - 6, 12, 12, 3);
    paint(g, '#f4f4f4');
    roundRectPath(g, 150, 226, 30, 24, 6);
    paint(g, C.pink);
  }

  override pointerDown(p: Vec2): void {
    if (this.done) return;
    this.down = p;
    this.moved = 0;
    this.path.down(p);
  }

  override pointerMove(p: Vec2): void {
    if (this.done || !this.down) return;
    this.moved = Math.max(this.moved, Math.hypot(p.x - this.down.x, p.y - this.down.y));
    this.path.move(p);
    if (this.path.progress >= DONE_AT) this.finish();
  }

  override pointerUp(p: Vec2): void {
    if (this.done || !this.down) return;
    this.pointerMove(p);
    this.path.up();
    const wasTap = this.moved < 12;
    this.down = null;
    if (this.done) return;
    if (pointInRect(p, rect(HEAD_X - 30, Y - 40, TAIL_X - HEAD_X + 60, 80))) {
      this.squeezes++;
      if (wasTap) this.toast(this.squeezes === 1 ? '使劲捏……一点都没出来' : '捏扁了也没有');
      else if (this.path.progress < 0.05) this.toast('只挤出一点空气');
    }
  }

  override pointerCancel(): void {
    this.down = null;
    this.path.up();
  }

  private finish(): void {
    if (this.done) return;
    this.done = true;
    this.path.up();
    this.tweens.to(this.blob, { k: 1 }, 450);
    this.timers.after(600, () => this.win('挤出来了！月底的牙膏最珍贵'));
  }

  override debugTargets(): Record<string, Vec2> {
    return {
      tail: { x: TAIL_X, y: Y },
      head: { x: HEAD_X, y: Y },
      middle: { x: (TAIL_X + HEAD_X) / 2, y: Y },
    };
  }

  override debugState(): Record<string, unknown> {
    return { progress: this.path.progress, squeezes: this.squeezes, done: this.done };
  }
}

export const level17: LevelDef = {
  id: 'toothpaste',
  question: '再挤出一点牙膏',
  hint: '从尾巴开始，往管口方向一路划过去，把它卷起来',
  create: (host) => new ToothpasteLevel(host),
};
