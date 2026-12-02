import { C, ellipsePath, paint, polyPath, roundRectPath, text, type G } from '../core/draw';
import { clamp, pointInCircle, pointInRect, rect, type Vec2 } from '../core/geom';
import { Drag } from '../core/drag';
import { Level, type LevelDef } from './level';
import { fillBounds } from './kit';
import { drawCat } from './sprites';

const FLOOR_Y = 300;
const CLIP_HOME = { x: 70, y: 352 };
const BOX_HOME = { x: 330, y: 120 };
/** 指甲剪靠近猫这么近，它就跑 */
const FLEE_R = 110;

function drawClippers(g: G, x: number, y: number, open: number): void {
  g.save();
  g.translate(x, y);
  g.rotate(-0.4);
  roundRectPath(g, -6, -26, 12, 34, 5);
  paint(g, C.pink);
  g.save();
  g.rotate(-0.3 * open);
  roundRectPath(g, -4, -24, 8, 30, 4);
  paint(g, '#cfd6e0');
  g.restore();
  ellipsePath(g, 0, 16, 10, 8);
  paint(g, C.pink);
  g.restore();
}

/** 纸箱：(x, y) 为底部中心 */
function drawBox(g: G, x: number, y: number, front: boolean): void {
  if (!front) {
    polyPath(g, [
      [x - 50, y - 60],
      [x - 30, y - 74],
      [x + 30, y - 74],
      [x + 50, y - 60],
    ]);
    paint(g, '#b98a56');
  }
  roundRectPath(g, x - 50, y - 60, 100, 60, 4);
  paint(g, '#d9a066');
  g.beginPath();
  g.moveTo(x - 20, y - 60);
  g.lineTo(x - 20, y - 44);
  g.moveTo(x + 20, y - 60);
  g.lineTo(x + 20, y - 44);
  paint(g, null, '#8a5a35', 3);
}

/** 第 22 关：给猫咪剪个指甲——先放纸箱，猫自己钻进去，爪子搭在箱边再剪 */
class CatNailsLevel extends Level {
  private cat = { x: 230, y: FLOOR_Y + 40 };
  private clip = { x: CLIP_HOME.x, y: CLIP_HOME.y, open: 0 };
  private box = { x: BOX_HOME.x, y: BOX_HOME.y };
  private boxDown = false;
  private inBox = false;
  private flees = 0;
  private fleeing = false;
  private done = false;
  private active: Drag | null = null;

  private clipDrag = new Drag({
    hit: (p) => !this.done && pointInCircle(p, this.clip.x, this.clip.y, 36),
    anchor: () => this.clip,
    onMove: (p) => {
      const b = this.host.bounds;
      this.clip.x = clamp(p.x, b.x + 20, b.x + b.w - 20);
      this.clip.y = clamp(p.y, b.y + 20, b.y + b.h - 20);
      if (
        !this.boxDown &&
        !this.fleeing &&
        Math.hypot(this.clip.x - this.cat.x, this.clip.y - (this.cat.y - 30)) < FLEE_R
      ) {
        this.flee();
      }
    },
    onEnd: (p) => {
      if (this.inBox && pointInCircle(p, this.box.x, this.pawY(), 44)) return this.trim();
      this.tweens.to(this.clip, { x: CLIP_HOME.x, y: CLIP_HOME.y }, 300);
    },
  });

  private boxDrag = new Drag({
    hit: (p) => !this.boxDown && pointInRect(p, rect(this.box.x - 56, this.box.y - 80, 112, 86)),
    anchor: () => this.box,
    onMove: (p) => {
      const b = this.host.bounds;
      this.box.x = clamp(p.x, b.x + 60, b.x + b.w - 60);
      this.box.y = clamp(p.y, b.y + 80, b.y + b.h - 4);
    },
    onEnd: (p) => {
      if (p.y > FLOOR_Y - 20) {
        this.boxDown = true;
        const x = clamp(p.x, 120, 320);
        this.tweens.to(this.box, { x, y: FLOOR_Y + 70 }, 200);
        this.toast('猫：纸箱！');
        // 猫见纸箱必进
        this.timers.after(400, () =>
          this.tweens.to(this.cat, { x, y: FLOOR_Y + 50 }, 500, undefined, () => {
            this.inBox = true;
            this.toast('钻进去了，爪子搭在箱边');
          }),
        );
      } else this.tweens.to(this.box, { x: BOX_HOME.x, y: BOX_HOME.y }, 300);
    },
  });

  private pawY(): number {
    return this.box.y - 62;
  }

  private flee(): void {
    this.fleeing = true;
    this.flees++;
    this.host.vibrate();
    this.toast(this.flees === 1 ? '猫：休想！（嗖地跑开）' : '它又跑了……得先让它自己安静下来');
    const x = this.cat.x > 200 ? 110 : 300;
    this.tweens.to(this.cat, { x }, 280, undefined, () => (this.fleeing = false));
  }

  private trim(): void {
    this.done = true;
    this.clip.x = this.box.x + 14;
    this.clip.y = this.pawY() - 6;
    this.tweens.to(this.clip, { open: 1 }, 120, undefined, () => this.tweens.to(this.clip, { open: 0 }, 120));
    this.timers.after(500, () => this.win('咔嚓，只剪指甲尖——猫全程很放松'));
  }

  override draw(g: G): void {
    const b = this.host.bounds;
    fillBounds(g, b, '#fdf0e0');
    g.fillStyle = '#e6cfa8';
    g.fillRect(b.x - 2, FLOOR_Y, b.w + 4, b.y + b.h - FLOOR_Y + 2);
    // 柜子上放着空纸箱
    roundRectPath(g, 260, 120, 140, 14, 4);
    paint(g, '#b98a56');
    if (this.inBox) {
      drawBox(g, this.box.x, this.box.y, false);
      drawCat(g, this.cat.x, this.cat.y - 26, 0.9);
      drawBox(g, this.box.x, this.box.y, true);
      // 搭在箱边的两只爪子
      for (const dx of [-14, 14]) {
        ellipsePath(g, this.box.x + dx, this.pawY(), 9, 7);
        paint(g, '#f2a65a', C.ink, 2.5);
      }
    } else {
      drawCat(g, this.cat.x, this.cat.y, 1);
      drawBox(g, this.box.x, this.box.y, false);
    }
    drawClippers(g, this.clip.x, this.clip.y, this.clip.open);
    if (this.done) text(g, '♪', this.cat.x - 50, this.cat.y - 110, { size: 26 });
  }

  override pointerDown(p: Vec2): void {
    if (this.clipDrag.down(p)) this.active = this.clipDrag;
    else if (this.boxDrag.down(p)) this.active = this.boxDrag;
  }

  override pointerMove(p: Vec2): void {
    this.active?.move(p);
  }

  override pointerUp(p: Vec2): void {
    this.active?.up(p);
    this.active = null;
  }

  override pointerCancel(): void {
    const a = this.active;
    this.active = null;
    if (!a?.dragging) return;
    a.cancel();
    if (a === this.clipDrag) this.tweens.to(this.clip, { x: CLIP_HOME.x, y: CLIP_HOME.y }, 300);
    else this.tweens.to(this.box, { x: BOX_HOME.x, y: BOX_HOME.y }, 300);
  }

  override debugTargets(): Record<string, Vec2> {
    return {
      clippers: { x: this.clip.x, y: this.clip.y },
      box: { x: this.box.x, y: this.box.y - 30 },
      cat: { x: this.cat.x, y: this.cat.y - 30 },
      floor: { x: 220, y: FLOOR_Y + 60 },
      paw: { x: this.box.x, y: this.pawY() },
    };
  }

  override debugState(): Record<string, unknown> {
    return { flees: this.flees, boxDown: this.boxDown, inBox: this.inBox, done: this.done };
  }
}

export const level22: LevelDef = {
  id: 'cat-nails',
  question: '给猫咪剪个指甲',
  hint: '猫见纸箱必进——先把柜子上的纸箱放到地上',
  create: (host) => new CatNailsLevel(host),
};
