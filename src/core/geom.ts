/** 基础几何类型与命中检测。坐标系：x 向右，y 向下。 */

export interface Vec2 {
  x: number;
  y: number;
}

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export const vec = (x: number, y: number): Vec2 => ({ x, y });

export const rect = (x: number, y: number, w: number, h: number): Rect => ({ x, y, w, h });

export const rectCenter = (r: Rect): Vec2 => ({ x: r.x + r.w / 2, y: r.y + r.h / 2 });

export const dist2 = (a: Vec2, b: Vec2): number => (a.x - b.x) ** 2 + (a.y - b.y) ** 2;

export const clamp = (v: number, lo: number, hi: number): number => Math.min(hi, Math.max(lo, v));

export const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;

export function pointInRect(p: Vec2, r: Rect, pad = 0): boolean {
  return p.x >= r.x - pad && p.x <= r.x + r.w + pad && p.y >= r.y - pad && p.y <= r.y + r.h + pad;
}

export function pointInCircle(p: Vec2, cx: number, cy: number, r: number): boolean {
  return (p.x - cx) ** 2 + (p.y - cy) ** 2 <= r * r;
}

export function pointInEllipse(p: Vec2, cx: number, cy: number, rx: number, ry: number): boolean {
  if (rx <= 0 || ry <= 0) return false;
  return ((p.x - cx) / rx) ** 2 + ((p.y - cy) / ry) ** 2 <= 1;
}

/** 射线法判断点是否在多边形内（多边形顶点按顺序给出）。 */
export function pointInPolygon(p: Vec2, pts: readonly Vec2[]): boolean {
  let inside = false;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const a = pts[i];
    const b = pts[j];
    if (a.y > p.y !== b.y > p.y && p.x < ((b.x - a.x) * (p.y - a.y)) / (b.y - a.y) + a.x) {
      inside = !inside;
    }
  }
  return inside;
}

/**
 * 把一个「设计坐标」矩形（如 400x400 的关卡舞台）等比缩放、居中放进屏幕矩形。
 * 返回缩放系数、偏移，以及屏幕矩形在设计坐标里的可见范围（可能比设计区更大）。
 */
export interface Fit {
  scale: number;
  offsetX: number;
  offsetY: number;
  /** 屏幕矩形覆盖到的设计坐标范围 */
  visible: Rect;
}

export function fitContain(screen: Rect, designW: number, designH: number): Fit {
  const scale = Math.min(screen.w / designW, screen.h / designH);
  const offsetX = screen.x + (screen.w - designW * scale) / 2;
  const offsetY = screen.y + (screen.h - designH * scale) / 2;
  return {
    scale,
    offsetX,
    offsetY,
    visible: {
      x: (screen.x - offsetX) / scale,
      y: (screen.y - offsetY) / scale,
      w: screen.w / scale,
      h: screen.h / scale,
    },
  };
}

export const toDesign = (fit: Fit, p: Vec2): Vec2 => ({
  x: (p.x - fit.offsetX) / fit.scale,
  y: (p.y - fit.offsetY) / fit.scale,
});

export const toScreen = (fit: Fit, p: Vec2): Vec2 => ({
  x: p.x * fit.scale + fit.offsetX,
  y: p.y * fit.scale + fit.offsetY,
});
