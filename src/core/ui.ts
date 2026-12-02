import { C, font, paint, roundRectPath, text, type G } from './draw';
import { pointInRect, type Rect, type Vec2 } from './geom';
import { Shake } from './tween';

export interface ButtonStyle {
  fill?: string;
  color?: string;
  fontSize?: number;
  radius?: number;
  border?: number;
  shadow?: number;
}

/** 粗描边、带「按下」阴影的按钮。坐标系由调用方决定（屏幕或关卡舞台）。 */
export class Button {
  pressed = false;
  visible = true;
  enabled = true;
  readonly shake = new Shake();
  /** 绘制在文字左侧的小图标（可选） */
  icon?: (g: G, cx: number, cy: number, size: number) => void;

  constructor(
    public rect: Rect,
    public label: string,
    public style: ButtonStyle = {},
  ) {}

  contains(p: Vec2, pad = 4): boolean {
    return this.visible && this.enabled && pointInRect(p, this.rect, pad);
  }

  update(dtMs: number): void {
    this.shake.update(dtMs);
  }

  draw(g: G): void {
    if (!this.visible) return;
    const { x, y, w, h } = this.rect;
    const s = this.style;
    const shadow = s.shadow ?? 4;
    const dy = this.pressed ? shadow - 1 : 0;
    const dx = this.shake.offset();
    const r = s.radius ?? 14;
    const border = s.border ?? 3;
    g.save();
    g.globalAlpha = this.enabled ? 1 : 0.5;
    if (shadow > 0) {
      roundRectPath(g, x + dx, y + shadow, w, h, r);
      paint(g, C.ink, null);
    }
    roundRectPath(g, x + dx, y + dy, w, h, r);
    paint(g, s.fill ?? C.card, C.ink, border);
    const size = s.fontSize ?? 18;
    const cy = y + dy + h / 2;
    if (this.icon) {
      g.font = font(size);
      const tw = g.measureText(this.label).width;
      const iconSize = size * 1.1;
      const total = iconSize + 6 + tw;
      const left = x + dx + (w - total) / 2;
      this.icon(g, left + iconSize / 2, cy, iconSize);
      text(g, this.label, left + iconSize + 6 + tw / 2, cy + 1, { size, color: s.color ?? C.ink });
    } else {
      text(g, this.label, x + dx + w / 2, cy + 1, { size, color: s.color ?? C.ink });
    }
    g.restore();
  }
}

/**
 * 按钮按下/抬起跟踪：down 命中则记为按下，up 时仍在按钮上才算点击。
 */
export class ButtonGroup {
  private down: Button | null = null;
  constructor(public buttons: Button[] = []) {}

  pointerDown(p: Vec2): Button | null {
    for (let i = this.buttons.length - 1; i >= 0; i--) {
      const b = this.buttons[i];
      if (b.contains(p)) {
        b.pressed = true;
        this.down = b;
        return b;
      }
    }
    return null;
  }

  pointerMove(p: Vec2): void {
    if (this.down) this.down.pressed = this.down.contains(p, 12);
  }

  /** 返回被点击的按钮（按下与抬起都在同一按钮上） */
  pointerUp(p: Vec2): Button | null {
    const b = this.down;
    this.down = null;
    if (!b) return null;
    b.pressed = false;
    return b.contains(p, 12) ? b : null;
  }

  /** 取消按下状态（不算点击） */
  cancel(): void {
    if (this.down) this.down.pressed = false;
    this.down = null;
  }

  update(dtMs: number): void {
    for (const b of this.buttons) b.update(dtMs);
  }

  draw(g: G): void {
    for (const b of this.buttons) b.draw(g);
  }
}

/** 顶部浮现的黑色提示条 */
export class Toast {
  message = '';
  private left = 0;
  private total = 0;

  show(message: string, ms = 1600): void {
    this.message = message;
    this.left = ms;
    this.total = ms;
  }

  get visible(): boolean {
    return this.left > 0;
  }

  hide(): void {
    this.left = 0;
  }

  update(dtMs: number): void {
    this.left = Math.max(0, this.left - dtMs);
  }

  /** 0..1，用于淡入淡出 */
  alpha(): number {
    if (this.left <= 0) return 0;
    const fade = 200;
    const elapsed = this.total - this.left;
    return Math.min(1, elapsed / fade, this.left / fade);
  }

  draw(g: G, cx: number, top: number, maxW: number, wrap: (s: string, w: number) => string[]): void {
    const a = this.alpha();
    if (a <= 0) return;
    const size = 15;
    const lines = wrap(this.message, maxW - 28);
    const lineH = size * 1.4;
    g.font = font(size);
    const w = Math.min(maxW, Math.max(...lines.map((l) => g.measureText(l).width)) + 28);
    const h = lines.length * lineH + 16;
    g.save();
    g.globalAlpha = a;
    roundRectPath(g, cx - w / 2, top, w, h, 14);
    paint(g, C.ink, null);
    lines.forEach((l, i) => text(g, l, cx, top + 8 + lineH * (i + 0.5), { size, color: C.white, weight: 'normal' }));
    g.restore();
  }
}
