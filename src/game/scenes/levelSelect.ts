import { C, paint, roundRectPath, text, type G } from '../../core/draw';
import { pointInRect, rect, rectCenter, type Rect, type Vec2 } from '../../core/geom';
import { Button, ButtonGroup } from '../../core/ui';
import type { Viewport } from '../../platform/types';
import { drawCheck, drawLock, drawTitle } from '../art';
import type { Game } from '../game';
import { column, type Scene } from '../scene';

/** 关卡多于 16 时改 5 列，保证 20 关在矮屏上也放得下 */
const colsFor = (n: number): number => (n > 16 ? 5 : 4);

/** 选关页：已解锁可进，已通关打勾 */
export class LevelSelectScene implements Scene {
  private col: Rect = rect(0, 0, 0, 0);
  private cells: Rect[] = [];
  private back = new Button(rect(0, 0, 0, 0), '返回', { fontSize: 17 });
  private ui = new ButtonGroup([this.back]);
  private downCell = -1;

  constructor(private readonly game: Game) {}

  layout(vp: Viewport): void {
    this.col = column(vp);
    const c = this.col;
    this.back.rect = rect(c.x, c.y, 76, 44);
    const gap = 12;
    const cols = colsFor(this.game.levels.length);
    const size = (c.w - gap * (cols - 1)) / cols;
    const top = c.y + 130;
    this.cells = this.game.levels.map((_, i) =>
      rect(c.x + (i % cols) * (size + gap), top + Math.floor(i / cols) * (size + gap), size, size),
    );
  }

  update(dt: number): void {
    this.ui.update(dt);
  }

  draw(g: G): void {
    const c = this.col;
    this.ui.draw(g);
    drawTitle(g, '选关', c.x + c.w / 2, c.y + 82, 40);
    const p = this.game.progress;
    this.cells.forEach((r, i) => {
      const open = p.isUnlocked(i);
      const sink = i === this.downCell ? 3 : 0;
      roundRectPath(g, r.x, r.y + 4, r.w, r.h, 16);
      paint(g, C.ink, null);
      roundRectPath(g, r.x, r.y + sink, r.w, r.h, 16);
      paint(g, open ? C.card : '#d9c46a', C.ink, 3);
      if (open) text(g, String(i + 1), r.x + r.w / 2, r.y + r.h / 2 + sink, { size: r.w * 0.42, weight: 900 });
      else drawLock(g, r.x + r.w / 2, r.y + r.h / 2, r.w * 0.36);
      if (p.isCleared(i)) {
        // 格子小（5 列）时对勾也跟着缩小，避免盖住关卡号
        const cs = Math.min(20, r.w * 0.3);
        drawCheck(g, r.x + r.w - cs * 0.6, r.y + cs * 0.6 + sink, cs);
      }
    });
    const last = this.cells[this.cells.length - 1];
    if (last) {
      text(g, `已通关 ${p.clearedCount} / ${this.game.levels.length}`, c.x + c.w / 2, last.y + last.h + 36, {
        size: 16,
        weight: 'normal',
      });
      text(g, '更多关卡制作中…', c.x + c.w / 2, last.y + last.h + 62, { size: 14, weight: 'normal', color: '#6b5a00' });
    }
  }

  private cellAt(p: Vec2): number {
    return this.cells.findIndex((r) => pointInRect(p, r));
  }

  pointerDown(p: Vec2): void {
    if (this.ui.pointerDown(p)) return;
    this.downCell = this.cellAt(p);
  }

  pointerMove(p: Vec2): void {
    this.ui.pointerMove(p);
  }

  pointerCancel(): void {
    this.ui.cancel();
    this.downCell = -1;
  }

  pointerUp(p: Vec2): void {
    if (this.ui.pointerUp(p) === this.back) {
      this.game.goStart();
      return;
    }
    const i = this.cellAt(p);
    const down = this.downCell;
    this.downCell = -1;
    if (i < 0 || i !== down) return;
    if (this.game.progress.isUnlocked(i)) this.game.goPlay(i);
  }

  debugPoints(): Record<string, Vec2> {
    const pts: Record<string, Vec2> = { back: rectCenter(this.back.rect) };
    this.cells.forEach((r, i) => (pts[`level:${i + 1}`] = rectCenter(r)));
    return pts;
  }
}
