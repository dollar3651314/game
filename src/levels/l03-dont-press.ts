import { C, circlePath, paint, text, type G } from '../core/draw';
import { pointInCircle, type Vec2 } from '../core/geom';
import { Shake } from '../core/tween';
import { Level, type LevelDef } from './level';
import { fillBounds } from './kit';

const LINES = ['都说了别点！', '你怎么又点？', '手这么欠吗', '冷静，深呼吸'];
export const PATIENCE_MS = 5000;

/** 第 3 关：千万别点——5 秒内什么都不做就过关 */
class DontPressLevel extends Level {
  private presses = 0;
  private pressed = false;
  private timer: number | undefined;
  private shake = new Shake(350, 10);
  /** 按钮呼吸动画 */
  private t = 0;

  private get center(): Vec2 {
    const b = this.host.bounds;
    return { x: 200, y: b.y + b.h / 2 };
  }

  override setup(): void {
    this.arm();
  }

  private arm(): void {
    this.timers.cancel(this.timer);
    this.timer = this.timers.after(PATIENCE_MS, () => this.win('沉得住气，是个人才'));
  }

  override update(dt: number): void {
    this.t += dt;
    this.shake.update(dt);
  }

  override draw(g: G): void {
    fillBounds(g, this.host.bounds, C.card);
    const { x, y } = this.center;
    const r = 116 * (1 + Math.sin(this.t / 300) * 0.02);
    const dx = this.shake.offset();
    const sink = this.pressed ? 6 : 0;
    circlePath(g, x + dx, y + 10, r);
    paint(g, C.ink, null);
    circlePath(g, x + dx, y + sink, r);
    paint(g, C.pink, C.ink, 5);
    text(g, '别点我', x + dx, y + sink, { size: 40, color: C.white, outline: { color: C.ink, width: 6 } });
  }

  override pointerDown(p: Vec2): void {
    if (!pointInCircle(p, this.center.x, this.center.y, 120)) return;
    this.pressed = true;
    this.toast(LINES[this.presses++ % LINES.length]);
    this.shake.start();
    this.host.vibrate();
    this.arm();
  }

  override pointerUp(): void {
    this.pressed = false;
  }

  override pointerCancel(): void {
    this.pressed = false;
  }

  override debugTargets(): Record<string, Vec2> {
    return { button: this.center };
  }

  override debugState(): Record<string, unknown> {
    return { presses: this.presses };
  }
}

export const level03: LevelDef = {
  id: 'dont-press',
  question: '千万别点这个按钮',
  hint: '有时候，什么都不做就是最好的答案',
  create: (host) => new DontPressLevel(host),
};
