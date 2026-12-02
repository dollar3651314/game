import { C, FONT_SERIF, paint, roundRectPath, text, type G } from '../core/draw';
import { pointInRect, rect, rectCenter, type Rect, type Vec2 } from '../core/geom';
import { Shake } from '../core/tween';
import { Level, STAGE, type LevelDef } from './level';
import { fillBounds } from './kit';

const N = 5;

/** 第 2 关：在一堆「已」里找出「己」 */
class OddCharLevel extends Level {
  private odd = 0;
  private cells: { r: Rect; shake: Shake }[] = [];
  private downIdx = -1;
  private found = false;

  override setup(): void {
    this.odd = Math.floor(this.host.random() * N * N) % (N * N);
    const b = this.host.bounds;
    const side = Math.min(b.w, b.h, STAGE + 60) - 32;
    const x0 = b.x + (b.w - side) / 2;
    const y0 = b.y + (b.h - side) / 2;
    const gap = 6;
    const cell = (side - gap * (N - 1)) / N;
    for (let i = 0; i < N * N; i++) {
      const cx = x0 + (i % N) * (cell + gap);
      const cy = y0 + Math.floor(i / N) * (cell + gap);
      this.cells.push({ r: rect(cx, cy, cell, cell), shake: new Shake() });
    }
  }

  override update(dt: number): void {
    for (const c of this.cells) c.shake.update(dt);
  }

  override draw(g: G): void {
    fillBounds(g, this.host.bounds, C.card);
    this.cells.forEach((c, i) => {
      const dx = c.shake.offset();
      const { x, y, w, h } = c.r;
      const pressed = i === this.downIdx;
      roundRectPath(g, x + dx, y, w, h, 12);
      paint(g, this.found && i === this.odd ? C.green : pressed ? '#e6d59a' : C.soft, null);
      text(g, i === this.odd ? '己' : '已', x + dx + w / 2, y + h / 2 + 2, {
        size: w * 0.62,
        family: FONT_SERIF,
        weight: 'normal',
        color: this.found && i === this.odd ? C.white : C.ink,
      });
    });
  }

  private cellAt(p: Vec2): number {
    return this.cells.findIndex((c) => pointInRect(p, c.r));
  }

  override pointerDown(p: Vec2): void {
    this.downIdx = this.cellAt(p);
  }

  override pointerUp(p: Vec2): void {
    const i = this.cellAt(p);
    const down = this.downIdx;
    this.downIdx = -1;
    if (i < 0 || i !== down) return;
    if (i === this.odd) {
      this.found = true;
      this.win('己已巳，傻傻分不清？你分清了');
    } else {
      this.cells[i].shake.start();
      this.toast('这个是「已」，一模一样哦');
    }
  }

  override pointerCancel(): void {
    this.downIdx = -1;
  }

  override debugTargets(): Record<string, Vec2> {
    const other = (this.odd + 7) % (N * N);
    return { odd: rectCenter(this.cells[this.odd].r), same: rectCenter(this.cells[other].r) };
  }

  override debugState(): Record<string, unknown> {
    return { odd: this.odd };
  }
}

export const level02: LevelDef = {
  id: 'odd-char',
  question: '找出那个不一样的字',
  hint: '仔细看口子有没有封上：已、己、巳',
  create: (host) => new OddCharLevel(host),
};
