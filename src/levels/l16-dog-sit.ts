import { C, ellipsePath, paint, type G } from '../core/draw';
import { clamp, pointInCircle, pointInRect, rect, type Vec2 } from '../core/geom';
import { Drag } from '../core/drag';
import { Level, type LevelDef } from './level';
import { fillBounds } from './kit';
import { drawDog } from './sprites';

const FLOOR_Y = 330;
const DOG = { x: 190, y: FLOOR_Y };
/** 站着时狗头的位置 */
const HEAD = { x: DOG.x - 40, y: FLOOR_Y - 62 };
const MOUTH = { x: HEAD.x, y: HEAD.y + 10 };
/** 头顶上方：零食举到这里，狗抬头看着就会坐下 */
const ABOVE = rect(HEAD.x - 70, HEAD.y - 170, 140, 120);
const TREAT_HOME = { x: 336, y: FLOOR_Y + 14 };
/** 零食在头顶停留这么久，狗就坐下 */
const HOLD_ABOVE_MS = 700;
const DOG_LINES = ['汪！（跳得更欢了）', '它以为你要跟它玩', '蹦蹦蹦！', '汪汪！'];

function drawTreat(g: G, x: number, y: number): void {
  g.save();
  g.translate(x, y);
  for (const sx of [-14, 14]) {
    for (const sy of [-5, 5]) {
      ellipsePath(g, sx, sy, 6, 6);
      paint(g, '#f3d2a8', C.ink, 3);
    }
  }
  g.beginPath();
  g.rect(-14, -5, 28, 10);
  paint(g, '#f3d2a8', null);
  g.beginPath();
  g.moveTo(-14, -5);
  g.lineTo(14, -5);
  g.moveTo(-14, 5);
  g.lineTo(14, 5);
  paint(g, null, C.ink, 3);
  g.restore();
}

/** 第 16 关：让狗狗坐下——零食举过头顶，它抬头就自然坐下 */
class DogSitLevel extends Level {
  private treat = { x: TREAT_HOME.x, y: TREAT_HOME.y };
  private treatVisible = true;
  private sitting = false;
  private eaten = 0;
  private taps = 0;
  private aboveMs = 0;
  private jump = { y: 0 };
  private t = 0;
  private drag = new Drag({
    hit: (p) => this.treatVisible && !this.sitting && pointInCircle(p, this.treat.x, this.treat.y, 34),
    anchor: () => this.treat,
    onMove: (p) => {
      const b = this.host.bounds;
      this.treat.x = clamp(p.x, b.x + 20, b.x + b.w - 20);
      this.treat.y = clamp(p.y, b.y + 20, b.y + b.h - 20);
    },
    onEnd: (p) => this.drop(p),
  });

  private get treatAbove(): boolean {
    return pointInRect(this.treat, ABOVE);
  }

  private drop(p: Vec2): void {
    if (this.sitting) return;
    if (pointInRect(p, ABOVE)) return this.sit();
    if (pointInCircle(p, MOUTH.x, MOUTH.y, 44)) {
      this.eaten++;
      this.treatVisible = false;
      this.toast(this.eaten === 1 ? '一口吞了……还是没坐下' : '又吃了！它更兴奋了');
      this.timers.after(700, () => {
        this.treat.x = TREAT_HOME.x;
        this.treat.y = TREAT_HOME.y;
        this.treatVisible = true;
      });
      return;
    }
    this.tweens.to(this.treat, { x: TREAT_HOME.x, y: TREAT_HOME.y }, 300);
  }

  private sit(): void {
    if (this.sitting) return;
    this.sitting = true;
    this.drag.cancel();
    this.timers.after(600, () => this.win('乖！零食举过头顶，它抬头就坐下了'));
  }

  override update(dt: number): void {
    this.t += dt;
    if (this.drag.dragging && this.treatAbove) {
      this.aboveMs += dt;
      if (this.aboveMs >= HOLD_ABOVE_MS) this.sit();
    } else this.aboveMs = 0;
  }

  override draw(g: G): void {
    const b = this.host.bounds;
    fillBounds(g, b, '#e7f4ff');
    g.fillStyle = '#cfe3b0';
    g.fillRect(b.x - 2, FLOOR_Y, b.w + 4, b.y + b.h - FLOOR_Y + 2);
    // 零食盘
    ellipsePath(g, TREAT_HOME.x, TREAT_HOME.y + 10, 40, 10);
    paint(g, C.white, C.ink, 3);
    const lookUp = this.sitting || (this.drag.dragging && this.treatAbove);
    const bounce = this.sitting || lookUp ? 0 : Math.abs(Math.sin(this.t / 160)) * -14 + this.jump.y;
    drawDog(g, DOG.x, DOG.y + bounce, 1, { sitting: this.sitting, lookUp, happy: true });
    if (this.treatVisible) drawTreat(g, this.treat.x, this.treat.y);
  }

  override pointerDown(p: Vec2): void {
    if (this.drag.down(p)) return;
    if (!this.sitting && pointInRect(p, rect(DOG.x - 80, FLOOR_Y - 100, 150, 100))) {
      this.toast(DOG_LINES[this.taps++ % DOG_LINES.length]);
      this.tweens.to(this.jump, { y: -30 }, 120, undefined, () => this.tweens.to(this.jump, { y: 0 }, 200));
    }
  }

  override pointerMove(p: Vec2): void {
    this.drag.move(p);
  }

  override pointerUp(p: Vec2): void {
    this.drag.up(p);
  }

  override pointerCancel(): void {
    if (!this.drag.dragging) return;
    this.drag.cancel();
    this.tweens.to(this.treat, { x: TREAT_HOME.x, y: TREAT_HOME.y }, 300);
  }

  override debugTargets(): Record<string, Vec2> {
    return {
      treat: { ...this.treat },
      dog: { x: DOG.x, y: FLOOR_Y - 40 },
      mouth: { ...MOUTH },
      aboveHead: { x: HEAD.x, y: HEAD.y - 110 },
    };
  }

  override debugState(): Record<string, unknown> {
    return { sitting: this.sitting, eaten: this.eaten, taps: this.taps, treatVisible: this.treatVisible };
  }
}

export const level16: LevelDef = {
  id: 'dog-sit',
  question: '让狗狗坐下',
  hint: '别喂到嘴边，把零食举到它头顶上方',
  create: (host) => new DogSitLevel(host),
};
