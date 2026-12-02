import { C, paint, roundRectPath, text, type G } from '../../core/draw';
import { pointInRect, rect, rectCenter, type Rect, type Vec2 } from '../../core/geom';
import { Button, ButtonGroup } from '../../core/ui';
import type { Viewport } from '../../platform/types';
import { drawCheck, drawLock, drawTitle } from '../art';
import type { Game } from '../game';
import { column, type Scene } from '../scene';

/** 网格下方留给「已通关 / 翻页」的高度 */
const FOOTER_H = 44;
const PAGER_H = 54;
/** 每页最多 20 关（5 列 × 4 行），关卡多了分页，保证矮屏上格子也够大 */
export const PAGE_SIZE = 20;
/** 关卡多于 16 时改 5 列 */
const colsFor = (n: number): number => (n > 16 ? 5 : 4);

/** 选关页：已解锁可进，已通关打勾 */
export class LevelSelectScene implements Scene {
  private col: Rect = rect(0, 0, 0, 0);
  private cells: Rect[] = [];
  private back = new Button(rect(0, 0, 0, 0), '返回', { fontSize: 17 });
  private prev = new Button(rect(0, 0, 0, 0), '上一页', { fontSize: 15 });
  private next = new Button(rect(0, 0, 0, 0), '下一页', { fontSize: 15 });
  private ui = new ButtonGroup([this.back, this.prev, this.next]);
  private page = 0;
  private pages = 1;
  private countLabel = '';
  private pageLabel = '';
  private downCell = -1;
  /** 矮屏紧凑布局 */
  private compact = false;

  constructor(private readonly game: Game) {
    const n = game.levels.length;
    this.pages = Math.max(1, Math.ceil(n / PAGE_SIZE));
    // 默认翻到当前关所在的那一页
    this.page = Math.min(this.pages - 1, Math.floor(game.progress.current / PAGE_SIZE));
  }

  private get first(): number {
    return this.page * PAGE_SIZE;
  }

  layout(vp: Viewport): void {
    this.col = column(vp);
    const c = this.col;
    this.back.rect = rect(c.x, c.y, 76, 44);
    const gap = 12;
    const total = this.game.levels.length;
    const n = Math.min(PAGE_SIZE, total - this.first);
    const cols = colsFor(Math.min(total, PAGE_SIZE));
    const rows = Math.ceil(Math.min(total, PAGE_SIZE) / cols);
    const footer = this.pages > 1 ? PAGER_H + FOOTER_H : FOOTER_H;
    const fit = (top: number) =>
      Math.min((c.w - gap * (cols - 1)) / cols, (c.y + c.h - top - footer - gap * (rows - 1)) / rows);
    // 屏幕矮（或顶部安全区大）时标题收紧，格子再按剩余高度缩小，保证整页放得下
    this.compact = fit(c.y + 130) < (c.w - gap * (cols - 1)) / cols;
    const top = c.y + (this.compact ? 104 : 130);
    const size = fit(top);
    const left = c.x + (c.w - (size * cols + gap * (cols - 1))) / 2;
    this.cells = [];
    for (let i = 0; i < n; i++) {
      this.cells.push(rect(left + (i % cols) * (size + gap), top + Math.floor(i / cols) * (size + gap), size, size));
    }
    // 翻页按钮放在网格下方
    const gridBottom = top + rows * size + (rows - 1) * gap;
    const by = Math.min(gridBottom + 14, c.y + c.h - footer + 6);
    this.prev.rect = rect(c.x, by, 96, 40);
    this.next.rect = rect(c.x + c.w - 96, by, 96, 40);
    this.prev.visible = this.pages > 1;
    this.next.visible = this.pages > 1;
    this.prev.enabled = this.page > 0;
    this.next.enabled = this.page < this.pages - 1;
    this.countLabel = `已通关 ${this.game.progress.clearedCount} / ${total}`;
    this.pageLabel = `第 ${this.page + 1} 页 / 共 ${this.pages} 页`;
    this.vp = vp;
  }
  private vp!: Viewport;

  private turn(d: number): void {
    this.page = Math.max(0, Math.min(this.pages - 1, this.page + d));
    this.layout(this.vp);
  }

  update(dt: number): void {
    this.ui.update(dt);
  }

  draw(g: G): void {
    const c = this.col;
    this.ui.draw(g);
    drawTitle(g, '选关', c.x + c.w / 2, c.y + (this.compact ? 74 : 82), this.compact ? 34 : 40);
    const p = this.game.progress;
    this.cells.forEach((r, k) => {
      const i = this.first + k;
      const open = p.isUnlocked(i);
      const sink = k === this.downCell ? 3 : 0;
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
      // 底部文字：有翻页按钮时放在两个按钮中间；放不下第二行就不画「更多关卡制作中…」
      const bottom = c.y + c.h;
      const paged = this.pages > 1;
      const below = paged ? this.prev.rect.y + 20 - 36 : last.y + last.h;
      const countY = Math.min(below + 36, bottom - 12);
      text(g, this.countLabel, c.x + c.w / 2, countY, { size: paged ? 14 : 16, weight: 'normal' });
      if (paged) {
        text(g, this.pageLabel, c.x + c.w / 2, countY + 20, {
          size: 12,
          weight: 'normal',
          color: '#6b5a00',
        });
      } else if (countY + 26 <= bottom - 8) {
        text(g, '更多关卡制作中…', c.x + c.w / 2, countY + 26, { size: 14, weight: 'normal', color: '#6b5a00' });
      }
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
    const b = this.ui.pointerUp(p);
    if (b === this.back) {
      this.game.goStart();
      return;
    }
    if (b === this.prev) return this.turn(-1);
    if (b === this.next) return this.turn(1);
    const k = this.cellAt(p);
    const down = this.downCell;
    this.downCell = -1;
    if (k < 0 || k !== down) return;
    const i = this.first + k;
    if (this.game.progress.isUnlocked(i)) this.game.goPlay(i);
  }

  debugState(): Record<string, unknown> {
    return { page: this.page, pages: this.pages };
  }

  debugPoints(): Record<string, Vec2> {
    const pts: Record<string, Vec2> = { back: rectCenter(this.back.rect) };
    this.cells.forEach((r, k) => (pts[`level:${this.first + k + 1}`] = rectCenter(r)));
    if (this.pages > 1) {
      if (this.page > 0) pts.prevPage = rectCenter(this.prev.rect);
      if (this.page < this.pages - 1) pts.nextPage = rectCenter(this.next.rect);
    }
    return pts;
  }
}
