import type { Vec2 } from './geom';

export interface DragOptions {
  /** 按下点是否命中可拖物体 */
  hit: (p: Vec2) => boolean;
  /** 拖动开始，返回 false 可拒绝本次拖动 */
  onStart?: (p: Vec2) => boolean | void;
  /** 拖动中：p 为指针位置，grab 为按下时指针相对物体锚点的偏移已扣除后的位置 */
  onMove?: (p: Vec2) => void;
  onEnd?: (p: Vec2) => void;
  /** 物体锚点（用于保持抓取偏移）；不提供则物体中心跟手 */
  anchor?: () => Vec2;
}

/**
 * 拖动辅助：把 down/move/up 转成拖动回调。
 * 每个方法返回 true 表示事件被消费（关卡可据此决定是否继续处理）。
 */
export class Drag {
  private active = false;
  private grab: Vec2 = { x: 0, y: 0 };

  constructor(private readonly opt: DragOptions) {}

  get dragging(): boolean {
    return this.active;
  }

  down(p: Vec2): boolean {
    if (!this.opt.hit(p)) return false;
    if (this.opt.onStart?.(p) === false) return false;
    const a = this.opt.anchor?.();
    this.grab = a ? { x: p.x - a.x, y: p.y - a.y } : { x: 0, y: 0 };
    this.active = true;
    return true;
  }

  move(p: Vec2): boolean {
    if (!this.active) return false;
    this.opt.onMove?.({ x: p.x - this.grab.x, y: p.y - this.grab.y });
    return true;
  }

  up(p: Vec2): boolean {
    if (!this.active) return false;
    this.active = false;
    this.opt.onEnd?.({ x: p.x - this.grab.x, y: p.y - this.grab.y });
    return true;
  }

  cancel(): void {
    this.active = false;
  }
}
