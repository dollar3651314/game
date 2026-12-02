import { C, circlePath, ellipsePath, paint, roundRectPath, text, type G } from '../core/draw';
import { pointInCircle, pointInRect, rect, type Vec2 } from '../core/geom';
import { Level, type LevelDef } from './level';
import { fillBounds } from './kit';

const WELL = rect(140, 120, 120, 250);
const BOTTOM = WELL.y + WELL.h - 26;
const TOP_Y = 100;
const CRANK = { x: 300, y: 86 };
/** 连点这么多下把水桶摇上来 */
export const CRANKS = 8;

function drawFrog(g: G, x: number, y: number, happy: boolean): void {
  ellipsePath(g, x, y, 18, 12);
  paint(g, '#5cc46a');
  for (const dx of [-8, 8]) {
    circlePath(g, x + dx, y - 12, 6);
    paint(g, '#5cc46a', C.ink, 2.5);
    circlePath(g, x + dx, y - 12, 2.5);
    paint(g, C.ink, null);
  }
  g.beginPath();
  if (happy) g.arc(x, y - 1, 7, 0.2, Math.PI - 0.2);
  else {
    g.moveTo(x - 6, y + 2);
    g.lineTo(x + 6, y + 2);
  }
  paint(g, null, C.ink, 2);
}

/** 第 54 关：带青蛙看看外面的天——放下水桶，青蛙跳进去，连点辘轳摇上来 */
class FrogWellLevel extends Level {
  private bucket = { y: TOP_Y + 30 };
  private lowered = false;
  private frogIn = false;
  private frog = { y: BOTTOM, hop: 0 };
  private cranks = 0;
  private jumps = 0;
  private out = false;
  private sky = { k: 0 };
  private crankA = 0;

  override draw(g: G): void {
    const b = this.host.bounds;
    // 井外的天：出来以后整片变亮
    fillBounds(g, b, '#9fd3ff');
    if (this.sky.k > 0) {
      g.save();
      g.globalAlpha = this.sky.k;
      g.fillStyle = '#d8f0ff';
      g.fillRect(b.x - 2, b.y - 2, b.w + 4, b.h + 4);
      circlePath(g, 330, 60, 30);
      paint(g, C.bg, null);
      g.restore();
    }
    g.fillStyle = '#9ed27a';
    g.fillRect(b.x - 2, WELL.y, b.w + 4, b.y + b.h - WELL.y + 2);
    // 井：剖面
    g.fillStyle = '#8f8f99';
    g.fillRect(WELL.x - 18, WELL.y - 10, WELL.w + 36, WELL.h + 20);
    g.fillStyle = '#2c3550';
    g.fillRect(WELL.x, WELL.y - 10, WELL.w, WELL.h + 10);
    g.fillStyle = '#4a7fb0';
    g.fillRect(WELL.x, WELL.y + WELL.h - 16, WELL.w, 16);
    // 井底往上看只有一小块天
    if (!this.out) {
      g.save();
      g.globalAlpha = 0.5;
      circlePath(g, WELL.x + WELL.w / 2, WELL.y + 30, 24);
      g.fillStyle = '#bfe7ff';
      g.fill();
      g.restore();
    }
    // 辘轳
    g.fillStyle = '#8a5a35';
    g.fillRect(WELL.x - 26, 60, 10, WELL.y - 50);
    g.fillRect(WELL.x + WELL.w + 16, 60, 10, WELL.y - 50);
    roundRectPath(g, WELL.x - 26, 66, WELL.w + 52, 14, 6);
    paint(g, '#b98a56');
    g.save();
    g.translate(CRANK.x, CRANK.y);
    g.rotate(this.crankA);
    g.beginPath();
    g.moveTo(0, 0);
    g.lineTo(0, -22);
    paint(g, null, C.ink, 6);
    circlePath(g, 0, -22, 7);
    paint(g, C.pink, C.ink, 2.5);
    g.restore();
    // 绳子 + 水桶
    g.beginPath();
    g.moveTo(200, 74);
    g.lineTo(200, this.bucket.y - 18);
    paint(g, null, C.ink, 2.5);
    roundRectPath(g, 182, this.bucket.y - 18, 36, 32, 4);
    paint(g, '#b98a56');
    // 青蛙
    const fy = this.frogIn ? this.bucket.y - 22 : this.frog.y - this.frog.hop;
    drawFrog(g, 200, fy, this.out);
    if (this.out) text(g, '哇——天这么大！', 200, 40, { size: 20, color: C.white, outline: { color: C.ink, width: 5 } });
  }

  override pointerDown(p: Vec2): void {
    if (this.out) return;
    if (pointInCircle(p, CRANK.x, CRANK.y - 10, 32) || pointInRect(p, rect(WELL.x - 26, 56, WELL.w + 52, 32))) {
      return this.crank();
    }
    if (!this.lowered && pointInRect(p, rect(176, this.bucket.y - 26, 48, 44))) {
      this.lowered = true;
      this.tweens.to(this.bucket, { y: BOTTOM - 4 }, 600, undefined, () => {
        this.frogIn = true;
        this.toast('青蛙跳进了水桶');
      });
      return;
    }
    if (!this.frogIn && pointInRect(p, rect(170, this.frog.y - 30, 60, 44))) {
      this.jumps++;
      this.tweens.to(this.frog, { hop: 90 }, 200, undefined, () => this.tweens.to(this.frog, { hop: 0 }, 260));
      this.toast(this.jumps === 1 ? '跳得再高也出不去' : '只看得见井口那一小块天');
    }
  }

  private crank(): void {
    this.crankA += 0.8;
    if (!this.frogIn) {
      this.toast(this.lowered ? '等青蛙跳进桶里' : '先把水桶放下去');
      return;
    }
    this.cranks++;
    const k = this.cranks / CRANKS;
    this.tweens.to(this.bucket, { y: BOTTOM - 4 - k * (BOTTOM - 4 - (TOP_Y + 30)) }, 120);
    if (this.cranks >= CRANKS) {
      this.out = true;
      this.tweens.to(this.sky, { k: 1 }, 600);
      this.timers.after(900, () => this.win('井外的天，原来这么大'));
    }
  }

  override debugTargets(): Record<string, Vec2> {
    return {
      frog: { x: 200, y: this.frog.y - 10 },
      bucket: { x: 200, y: this.bucket.y },
      crank: { x: CRANK.x, y: CRANK.y - 10 },
    };
  }

  override debugState(): Record<string, unknown> {
    return { lowered: this.lowered, frogIn: this.frogIn, cranks: this.cranks, out: this.out, jumps: this.jumps };
  }
}

export const level54: LevelDef = {
  id: 'frog-well',
  question: '带青蛙看看外面的天',
  hint: '点水桶放下去，青蛙跳进去后连点辘轳把它摇上来',
  create: (host) => new FrogWellLevel(host),
};
