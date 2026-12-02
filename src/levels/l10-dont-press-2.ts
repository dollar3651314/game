import { C, paint, roundRectPath, text, type G } from '../core/draw';
import { pointInCircle, type Vec2 } from '../core/geom';
import { Shake } from '../core/tween';
import { Level, type LevelDef } from './level';
import { fillBounds } from './kit';
import { drawBigButton } from './sprites';

const LINES = ['说了别点！', '又点？这次也不行', '点是不行的', '手还是这么欠'];
/** 等这么久会被识破（上一关的招） */
export const WAIT_MS = 5000;
/** 按住这么久过关 */
export const HOLD_MS = 2000;
/** 「第二次」便利贴相对按钮中心的位置 */
const TAG_DX = -132;
const TAG_DY = 126;

/** 第 10 关：这次也千万别点——等待被识破，点会被吐槽，按住 2 秒才过 */
class DontPress2Level extends Level {
  private presses = 0;
  private waits = 0;
  private holding = false;
  private holdMs = 0;
  private timer: number | undefined;
  private shake = new Shake(350, 10);
  private t = 0;

  private readonly c: Vec2 = { x: 200, y: 200 };

  /** 按钮中心（复用同一个对象，避免每帧分配） */
  private get center(): Vec2 {
    const b = this.host.bounds;
    this.c.y = Math.max(200, b.y + b.h / 2);
    return this.c;
  }

  override setup(): void {
    this.arm();
  }

  /** 什么都不做也不行：每 5 秒吐槽一次并重新计时 */
  private arm(): void {
    this.timers.cancel(this.timer);
    this.timer = this.timers.after(WAIT_MS, () => {
      this.waits++;
      this.toast('你以为还是上次那招？');
      this.shake.start();
      this.arm();
    });
  }

  override update(dt: number): void {
    this.t += dt;
    this.shake.update(dt);
    if (!this.holding) return;
    this.holdMs += dt;
    if (this.holdMs >= HOLD_MS) {
      this.holding = false;
      this.host.vibrate();
      this.win('我说别「点」，没说别「按」');
    }
  }

  override draw(g: G): void {
    fillBounds(g, this.host.bounds, C.card);
    const { x, y } = this.center;
    // 系列标签：歪贴在按钮左下方的便利贴（不放右上角，避免像广告的关闭/跳过按钮）
    g.save();
    g.translate(x + TAG_DX, y + TAG_DY);
    g.rotate(-0.14);
    roundRectPath(g, -46, -20, 92, 40, 4);
    paint(g, '#fff3a0', C.ink, 3);
    g.fillStyle = 'rgba(255,255,255,0.7)';
    g.fillRect(-16, -26, 32, 12);
    text(g, '第二次', 0, 1, { size: 18 });
    g.restore();
    const r = 116 * (1 + Math.sin(this.t / 300) * 0.02);
    const k = Math.min(1, this.holdMs / HOLD_MS);
    drawBigButton(g, x, y, r, '别点我', this.holding ? 6 + k * 3 : 0, this.shake.offset());
    if (this.holding && this.holdMs > 300) {
      // 按住时按钮边缘慢慢亮起一圈（暗示「按」和「点」不一样）
      g.beginPath();
      g.arc(x, y + 6, r + 12, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * k);
      paint(g, null, C.green, 8);
    }
  }

  override pointerDown(p: Vec2): void {
    const c = this.center;
    if (!pointInCircle(p, c.x, c.y, 120)) return;
    this.holding = true;
    this.holdMs = 0;
    this.timers.cancel(this.timer);
  }

  override pointerUp(): void {
    if (!this.holding) return;
    this.holding = false;
    this.holdMs = 0;
    // 按一下就松：算「点」
    this.toast(LINES[this.presses++ % LINES.length]);
    this.shake.start();
    this.host.vibrate();
    this.arm();
  }

  override pointerCancel(): void {
    this.holding = false;
    this.holdMs = 0;
    this.arm();
  }

  override debugTargets(): Record<string, Vec2> {
    const c = this.center;
    return { button: { ...c }, tag: { x: c.x + TAG_DX, y: c.y + TAG_DY } };
  }

  override debugState(): Record<string, unknown> {
    return { presses: this.presses, waits: this.waits, holding: this.holding, holdMs: this.holdMs };
  }
}

export const level10: LevelDef = {
  id: 'dont-press-2',
  question: '这次也千万别点',
  hint: '「点」不行，「等」也不行……那「按住」呢？',
  create: (host) => new DontPress2Level(host),
};
