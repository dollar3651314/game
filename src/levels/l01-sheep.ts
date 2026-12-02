import { C, circlePath, paint, type G } from '../core/draw';
import { pointInCircle, rectCenter, type Vec2 } from '../core/geom';
import { ButtonGroup } from '../core/ui';
import { Level, type LevelDef } from './level';
import { drawSheep, fillBounds, optionButtons } from './kit';

const BUSH: [number, number, number][] = [
  [280, 300, 34],
  [320, 292, 38],
  [300, 318, 30],
];

/** 第 1 关：数羊——灌木丛后面藏着第 5 只 */
class SheepLevel extends Level {
  private bush = { dx: 0, dy: 0 };
  private bushMoved = false;
  private opts = new ButtonGroup();

  override setup(): void {
    this.opts.buttons = optionButtons(this.host.bounds, ['3 只', '4 只', '5 只', '6 只']);
  }

  override update(dt: number): void {
    this.opts.update(dt);
  }

  override draw(g: G): void {
    const b = this.host.bounds;
    fillBounds(g, b, '#bfe7ff');
    circlePath(g, 330, 70, 34);
    paint(g, C.bg);
    // 草地：左右延伸到可见区域外
    const l = b.x - 10;
    const r = b.x + b.w + 10;
    const bottom = b.y + b.h + 10;
    g.beginPath();
    g.moveTo(l, 240);
    g.lineTo(0, 230);
    g.quadraticCurveTo(200, 190, 400, 230);
    g.lineTo(r, 240);
    g.lineTo(r, bottom);
    g.lineTo(l, bottom);
    g.closePath();
    paint(g, '#6cc46a');
    drawSheep(g, 80, 230, 1);
    drawSheep(g, 190, 260, 1.1);
    drawSheep(g, 300, 225, 0.9);
    drawSheep(g, 120, 300, 0.9);
    drawSheep(g, 300, 300, 0.9); // 害羞的那只
    for (const [x, y, rr] of BUSH) {
      circlePath(g, x + this.bush.dx, y + this.bush.dy, rr);
      paint(g, '#2f9a4c');
    }
    this.opts.draw(g);
  }

  private hitBush(p: Vec2): boolean {
    return BUSH.some(([x, y, r]) => pointInCircle(p, x + this.bush.dx, y + this.bush.dy, r));
  }

  override pointerDown(p: Vec2): void {
    if (this.opts.pointerDown(p)) return;
    if (!this.bushMoved && this.hitBush(p)) {
      this.bushMoved = true;
      this.tweens.to(this.bush, { dx: 70, dy: 40 }, 400);
      this.toast('咩～被发现了');
    }
  }

  override pointerMove(p: Vec2): void {
    this.opts.pointerMove(p);
  }

  override pointerUp(p: Vec2): void {
    const btn = this.opts.pointerUp(p);
    if (!btn) return;
    if (btn.label === '5 只') this.win('眼神真好，藏起来的也算');
    else {
      btn.shake.start();
      this.toast('再数数？有一只很害羞');
    }
  }

  override pointerCancel(): void {
    this.opts.cancel();
  }

  override debugTargets(): Record<string, Vec2> {
    const t: Record<string, Vec2> = { bush: { x: 300 + this.bush.dx, y: 300 + this.bush.dy } };
    for (const b of this.opts.buttons) t[`opt:${b.label}`] = rectCenter(b.rect);
    return t;
  }

  override debugState(): Record<string, unknown> {
    return { bushMoved: this.bushMoved };
  }
}

export const level01: LevelDef = {
  id: 'sheep',
  question: '草地上一共有几只羊？',
  designHeight: 540,
  hint: '灌木丛后面好像有东西在动……点它试试',
  create: (host) => new SheepLevel(host),
};
