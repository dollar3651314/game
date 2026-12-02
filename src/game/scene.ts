import type { G } from '../core/draw';
import type { Rect, Vec2 } from '../core/geom';
import type { PointerInput, Viewport } from '../platform/types';

export interface Scene {
  /** 屏幕尺寸变化或进入场景时调用 */
  layout(vp: Viewport): void;
  update(dtMs: number): void;
  draw(g: G): void;
  pointerDown(p: Vec2): void;
  pointerMove(p: Vec2): void;
  pointerUp(p: Vec2): void;
  /** 触摸被系统取消（切后台、来电等）：清理按下/拖动状态，不触发点击 */
  pointerCancel(): void;
  /** 多点触控（可选）：每根手指的原始事件，坐标为逻辑像素 */
  touch?(e: PointerInput): void;
  /** 取消全部触点（切后台等） */
  touchCancel?(): void;
  /** 测试用：可点击元素的屏幕坐标（逻辑像素） */
  debugPoints?(): Record<string, Vec2>;
  debugState?(): Record<string, unknown>;
}

/** 竖屏内容列：最宽 430，左右至少 16 的边距 */
export function column(vp: Viewport): Rect {
  const w = Math.min(vp.width - 32, 430);
  const top = vp.safeTop + 10;
  return { x: (vp.width - w) / 2, y: top, w, h: vp.height - vp.safeBottom - 10 - top };
}
