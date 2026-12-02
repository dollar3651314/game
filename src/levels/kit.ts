/** 关卡共用的小工具：背景、选项按钮布局、常用小精灵。 */
import { C, circlePath, ellipsePath, paint, type G } from '../core/draw';
import { rect, type Rect } from '../core/geom';
import { Button } from '../core/ui';
import { STAGE } from './level';

/** 用纯色铺满舞台可见区域 */
export function fillBounds(g: G, b: Rect, color: string): void {
  g.fillStyle = color;
  g.fillRect(b.x - 2, b.y - 2, b.w + 4, b.h + 4);
}

/** 可见区域里水平方向的安全范围（不超出 0..400） */
export function innerX(b: Rect, pad = 14): { left: number; right: number } {
  return { left: Math.max(b.x, 0) + pad, right: Math.min(b.x + b.w, STAGE) - pad };
}

/** 舞台底部 2 列选项按钮 */
export function optionButtons(b: Rect, labels: readonly string[], fontSize = 20): Button[] {
  const { left, right } = innerX(b);
  const gap = 10;
  const h = 56;
  const rows = Math.ceil(labels.length / 2);
  const w = (right - left - gap) / 2;
  const bottom = b.y + b.h - 18;
  const top = bottom - rows * h - (rows - 1) * gap;
  return labels.map(
    (label, i) =>
      new Button(rect(left + (i % 2) * (w + gap), top + Math.floor(i / 2) * (h + gap), w, h), label, { fontSize }),
  );
}

/** 绵羊（来自原型 SVG） */
export function drawSheep(g: G, x: number, y: number, s = 1): void {
  g.save();
  g.translate(x, y);
  g.scale(s, s);
  for (const [cx, cy, r] of [
    [-14, 0, 16],
    [6, -6, 18],
    [22, 4, 15],
    [2, 10, 15],
  ]) {
    circlePath(g, cx, cy, r);
    paint(g, C.white, C.ink, 4);
  }
  g.fillStyle = C.ink;
  g.fillRect(-12, 18, 6, 16);
  g.fillRect(14, 18, 6, 16);
  ellipsePath(g, -30, -2, 11, 13);
  paint(g, C.ink, null);
  circlePath(g, -33, -5, 2.5);
  paint(g, C.white, null);
  g.restore();
}
