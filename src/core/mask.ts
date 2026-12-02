/**
 * 擦除遮罩：把一块矩形区域切成网格，每格记录「覆盖量」0..255（255 = 完全覆盖）。
 * 用于擦雾气、刮东西等；支持「雾气回来」（regrow）。纯逻辑，绘制交给 drawMask。
 */
import type { G } from './draw';

export class EraseMask {
  readonly cells: Uint8Array;
  readonly cw: number;
  readonly ch: number;

  constructor(
    readonly x: number,
    readonly y: number,
    readonly w: number,
    readonly h: number,
    readonly cols = 40,
    readonly rows = 40,
  ) {
    this.cells = new Uint8Array(cols * rows).fill(255);
    this.cw = w / cols;
    this.ch = h / rows;
  }

  /** 以 (px, py) 为圆心、半径 r（设计单位）擦除；返回被擦掉的格数（从有到无） */
  eraseCircle(px: number, py: number, r: number): number {
    const c0 = Math.max(0, Math.floor((px - r - this.x) / this.cw));
    const c1 = Math.min(this.cols - 1, Math.floor((px + r - this.x) / this.cw));
    const r0 = Math.max(0, Math.floor((py - r - this.y) / this.ch));
    const r1 = Math.min(this.rows - 1, Math.floor((py + r - this.y) / this.ch));
    const rr = r * r;
    let n = 0;
    for (let row = r0; row <= r1; row++) {
      const cy = this.y + (row + 0.5) * this.ch;
      for (let col = c0; col <= c1; col++) {
        const cx = this.x + (col + 0.5) * this.cw;
        if ((cx - px) ** 2 + (cy - py) ** 2 > rr) continue;
        const i = row * this.cols + col;
        if (this.cells[i] >= 128) n++;
        this.cells[i] = 0;
      }
    }
    return n;
  }

  /** 沿线段擦除（手指移动较快时避免留下断点） */
  eraseLine(ax: number, ay: number, bx: number, by: number, r: number): number {
    const len = Math.hypot(bx - ax, by - ay);
    const steps = Math.max(1, Math.ceil(len / (r * 0.5)));
    let n = 0;
    for (let i = 1; i <= steps; i++) {
      const t = i / steps;
      n += this.eraseCircle(ax + (bx - ax) * t, ay + (by - ay) * t, r);
    }
    return n;
  }

  /** 所有格子的覆盖量增加 amount（0..255），模拟雾气回来 */
  regrow(amount: number): void {
    const a = Math.max(0, Math.round(amount));
    if (a === 0) return;
    const c = this.cells;
    for (let i = 0; i < c.length; i++) c[i] = Math.min(255, c[i] + a);
  }

  /** 已擦干净（覆盖量 < 128）的格子比例 */
  clearedRatio(): number {
    const c = this.cells;
    let n = 0;
    for (let i = 0; i < c.length; i++) if (c[i] < 128) n++;
    return n / c.length;
  }

  /** 是否每一格都完全覆盖（雾气完全回来了） */
  isFull(): boolean {
    const c = this.cells;
    for (let i = 0; i < c.length; i++) if (c[i] < 255) return false;
    return true;
  }

  fill(v = 255): void {
    this.cells.fill(v);
  }
}

/**
 * 画遮罩：每行把相邻、覆盖量档位相同的格子合并成一个矩形，减少绘制调用。
 * rgb 形如 '235,242,248'；覆盖量按 4 档透明度量化。
 */
const LEVELS = 4;
const STYLE_CACHE = new Map<string, string[]>();

function styles(rgb: string, alpha: number): string[] {
  const key = `${rgb}|${alpha}`;
  let s = STYLE_CACHE.get(key);
  if (!s) {
    s = [];
    for (let k = 0; k <= LEVELS; k++) s.push(`rgba(${rgb},${((alpha * k) / LEVELS).toFixed(3)})`);
    STYLE_CACHE.set(key, s);
  }
  return s;
}

export function drawMask(g: G, m: EraseMask, rgb: string, alpha = 0.92): void {
  const st = styles(rgb, alpha);
  const c = m.cells;
  for (let row = 0; row < m.rows; row++) {
    let col = 0;
    while (col < m.cols) {
      const lv = Math.round((c[row * m.cols + col] / 255) * LEVELS);
      let end = col + 1;
      while (end < m.cols && Math.round((c[row * m.cols + end] / 255) * LEVELS) === lv) end++;
      if (lv > 0) {
        g.fillStyle = st[lv];
        // 略微外扩，避免相邻矩形之间出现细缝
        g.fillRect(m.x + col * m.cw - 0.3, m.y + row * m.ch - 0.3, (end - col) * m.cw + 0.6, m.ch + 0.6);
      }
      col = end;
    }
  }
}
