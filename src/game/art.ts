/** 界面用的小图形 */
import { C, paint, polyPath, roundRectPath, text, type G } from '../core/draw';

/** 「看视频」小图标：圆角框 + 三角形 */
export function drawAdIcon(g: G, cx: number, cy: number, size: number): void {
  const w = size;
  const h = size * 0.78;
  roundRectPath(g, cx - w / 2, cy - h / 2, w, h, size * 0.2);
  paint(g, C.pink, C.ink, 2);
  polyPath(g, [
    [cx - size * 0.14, cy - size * 0.2],
    [cx + size * 0.22, cy],
    [cx - size * 0.14, cy + size * 0.2],
  ]);
  paint(g, C.white, null);
}

export function drawLock(g: G, cx: number, cy: number, size: number): void {
  const s = size / 24;
  g.save();
  g.translate(cx, cy);
  g.scale(s, s);
  g.beginPath();
  g.arc(0, -3, 6, Math.PI, 0);
  paint(g, null, C.ink, 3);
  roundRectPath(g, -9, -3, 18, 14, 3);
  paint(g, C.ink, null);
  g.restore();
}

export function drawCheck(g: G, cx: number, cy: number, size: number): void {
  g.beginPath();
  g.arc(cx, cy, size / 2, 0, Math.PI * 2);
  paint(g, C.green, C.ink, 2);
  g.beginPath();
  g.moveTo(cx - size * 0.22, cy);
  g.lineTo(cx - size * 0.05, cy + size * 0.17);
  g.lineTo(cx + size * 0.24, cy - size * 0.16);
  paint(g, null, C.white, Math.max(2, size * 0.12));
}

/** 大标题：墨色字 + 白描边 + 下方投影，做出「胖胖」的效果 */
export function drawTitle(g: G, s: string, cx: number, cy: number, size: number): void {
  text(g, s, cx, cy + size * 0.08, { size, weight: 900, color: C.ink, outline: { color: C.ink, width: size * 0.22 } });
  text(g, s, cx, cy, { size, weight: 900, color: C.ink, outline: { color: C.white, width: size * 0.16 } });
  text(g, s, cx, cy, { size, weight: 900, color: C.ink });
}
