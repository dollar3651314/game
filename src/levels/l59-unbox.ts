import { C, circlePath, paint, roundRectPath, text, type G } from '../core/draw';
import { clamp, pointInCircle, pointInRect, rect, type Vec2 } from '../core/geom';
import { PathFollow } from '../core/gesture';
import { Level, type LevelDef } from './level';
import { fillBounds } from './kit';

const FLOOR = 340;
/** 外层、内层箱子 */
const BOXES = [rect(80, 150, 240, 150), rect(130, 200, 140, 100)];
const MAT_HOME = { x: 70, y: 368 };
const KEY = { x: 52, y: 372 };

/** 第 59 关：拆开这个快递——手撕不开；掀开脚垫拿钥匙，沿胶带缝划开，一层又一层 */
class UnboxLevel extends Level {
  private layer = 0;
  private seam = this.makeSeam(0);
  private mat = { x: MAT_HOME.x, y: MAT_HOME.y };
  private matMoved = false;
  private hasKey = false;
  private hold: 'mat' | 'swipe' | null = null;
  private grab: Vec2 = { x: 0, y: 0 };
  private tries = 0;
  private open = { k: 0 };
  private done = false;

  private makeSeam(i: number): PathFollow {
    const r = BOXES[i];
    // 里面那层画的时候上移了 30
    const y = r.y + 14 - (i === 1 ? 30 : 0);
    return new PathFollow(
      [
        { x: r.x + 10, y },
        { x: r.x + r.w - 10, y },
      ],
      26,
      40,
    );
  }

  override draw(g: G): void {
    const b = this.host.bounds;
    fillBounds(g, b, '#f6ead8');
    g.fillStyle = '#c9b08a';
    g.fillRect(b.x - 2, FLOOR, b.w + 4, b.y + b.h - FLOOR + 2);
    // 门
    roundRectPath(g, 10, 60, 90, FLOOR - 60, 4);
    paint(g, '#b98a56');
    // 钥匙（藏在脚垫下）
    if (!this.hasKey) {
      circlePath(g, KEY.x, KEY.y, 7);
      paint(g, '#ffd86b', C.ink, 2.5);
      g.fillStyle = '#ffd86b';
      g.fillRect(KEY.x + 6, KEY.y - 2, 18, 5);
    }
    // 脚垫
    roundRectPath(g, this.mat.x - 50, this.mat.y - 12, 100, 24, 6);
    paint(g, '#7b5cd6');
    text(g, '欢迎', this.mat.x, this.mat.y + 1, { size: 12, color: C.white });
    // 箱子：外层
    const r0 = BOXES[0];
    if (this.layer === 0) {
      roundRectPath(g, r0.x, r0.y, r0.w, r0.h, 6);
      paint(g, '#d9a066');
      this.drawTape(g, r0, this.seam.progress);
    } else {
      // 外层敞开，露出里面那层
      roundRectPath(g, r0.x, r0.y + 40, r0.w, r0.h - 40, 6);
      paint(g, '#c98a4a');
      const r1 = BOXES[1];
      if (this.layer === 1) {
        roundRectPath(g, r1.x, r1.y - 30, r1.w, r1.h, 6);
        paint(g, '#e6b47a');
        this.drawTape(g, { ...r1, y: r1.y - 30 }, this.seam.progress);
      } else {
        // 最里面：一把开箱小刀
        roundRectPath(g, r1.x, r1.y - 30 + 40, r1.w, r1.h - 40, 6);
        paint(g, '#e6b47a');
        g.save();
        g.translate(200, 180 - this.open.k * 30);
        g.rotate(-0.3);
        roundRectPath(g, -40, -8, 56, 16, 4);
        paint(g, C.pink);
        roundRectPath(g, 16, -5, 26, 10, 2);
        paint(g, '#dfe6ee');
        g.restore();
      }
      roundRectPath(g, r0.x, r0.y + 40, r0.w, 30, 4);
      paint(g, '#d9a066');
    }
    if (this.hasKey) text(g, '钥匙在手', 330, 60, { size: 14, color: C.ink });
  }

  /** 缠满的胶带；已划开的部分画成缝 */
  private drawTape(g: G, r: { x: number; y: number; w: number; h: number }, prog: number): void {
    g.fillStyle = 'rgba(200,170,110,0.9)';
    g.fillRect(r.x, r.y + 6, r.w, 16);
    g.fillRect(r.x + r.w / 2 - 8, r.y, 16, r.h);
    g.fillRect(r.x, r.y + r.h / 2 - 8, r.w, 16);
    if (prog > 0) {
      g.beginPath();
      g.moveTo(r.x + 10, r.y + 14);
      g.lineTo(r.x + 10 + (r.w - 20) * prog, r.y + 14);
      paint(g, null, C.ink, 3);
    }
  }

  private seamRect(): { x: number; y: number; w: number; h: number } {
    const r = BOXES[Math.min(this.layer, 1)];
    const y = this.layer === 1 ? r.y - 30 : r.y;
    return { x: r.x - 20, y: y - 20, w: r.w + 40, h: 70 };
  }

  override pointerDown(p: Vec2): void {
    if (this.done) return;
    if (!this.matMoved && pointInRect(p, rect(this.mat.x - 54, this.mat.y - 16, 108, 32))) {
      this.hold = 'mat';
      this.grab.x = p.x - this.mat.x;
      this.grab.y = p.y - this.mat.y;
      return;
    }
    if (this.matMoved && !this.hasKey && pointInCircle(p, KEY.x + 8, KEY.y, 24)) {
      this.hasKey = true;
      this.toast('拿到钥匙，可以当小刀用');
      return;
    }
    if (this.layer < 2 && pointInRect(p, this.seamRect())) {
      this.hold = 'swipe';
      if (this.hasKey) this.seam.down(p);
    }
  }

  override pointerMove(p: Vec2): void {
    if (this.hold === 'mat') {
      const b = this.host.bounds;
      this.mat.x = clamp(p.x - this.grab.x, b.x + 50, b.x + b.w - 50);
      this.mat.y = clamp(p.y - this.grab.y, 300, b.y + b.h - 12);
      return;
    }
    if (this.hold === 'swipe' && this.hasKey) {
      this.seam.move(p);
      if (this.seam.progress >= 0.95) this.openLayer();
    }
  }

  override pointerUp(p: Vec2): void {
    const h = this.hold;
    if (!h) return;
    this.pointerMove(p);
    this.hold = null;
    if (h === 'mat') {
      if (Math.hypot(this.mat.x - MAT_HOME.x, this.mat.y - MAT_HOME.y) > 40) {
        this.matMoved = true;
        this.toast('脚垫下面有把钥匙！');
      } else {
        this.mat.x = MAT_HOME.x;
        this.mat.y = MAT_HOME.y;
      }
      return;
    }
    this.seam.up();
    if (!this.hasKey) {
      this.tries++;
      this.toast(this.tries === 1 ? '胶带太结实了，手撕不开' : '指甲都劈了也撕不开……找个工具？');
    }
  }

  private openLayer(): void {
    this.seam.up();
    this.hold = null;
    this.layer++;
    if (this.layer === 1) {
      this.seam = this.makeSeam(1);
      this.toast('打开了……里面还有一层');
      return;
    }
    this.done = true;
    this.tweens.to(this.open, { k: 1 }, 500);
    this.timers.after(800, () => this.win('最里面是一把开箱小刀——早买早用上'));
  }

  override pointerCancel(): void {
    this.hold = null;
    this.seam.up();
  }

  override debugTargets(): Record<string, Vec2> {
    const s = this.seam.pts;
    return {
      mat: { ...this.mat },
      matAway: { x: 200, y: 372 },
      key: { x: KEY.x + 8, y: KEY.y },
      seamFrom: { x: s[0].x, y: s[0].y },
      seamTo: { x: s[1].x, y: s[1].y },
    };
  }

  override debugState(): Record<string, unknown> {
    return { layer: this.layer, hasKey: this.hasKey, matMoved: this.matMoved, tries: this.tries, done: this.done };
  }
}

export const level59: LevelDef = {
  id: 'unbox',
  question: '拆开这个快递',
  hint: '手撕不开——门口脚垫下面有东西；拿到后沿胶带缝划开',
  create: (host) => new UnboxLevel(host),
};
