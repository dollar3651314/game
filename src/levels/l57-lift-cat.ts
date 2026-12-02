import { C, circlePath, ellipsePath, paint, polyPath, text, type G } from '../core/draw';
import { clamp, pointInRect, rect, type Vec2 } from '../core/geom';
import { Level, type LevelDef } from './level';
import { fillBounds } from './kit';

const FLOOR = 340;
const CAT = { x: 200, y: FLOOR };
const HIT = rect(CAT.x - 96, FLOOR - 110, 192, 120);
/** 两根手指一起往上抬这么多就抱起来了 */
export const LIFT_DY = 60;
const MAX_TOUCH = 4;

/** 第 57 关：把猫抱起来——单指拖会把猫拉成长条（猫是液体），两指一前一后托住再往上 */
class LiftCatLevel extends Level {
  /** 触点：预分配，避免每次分配 */
  private ids = new Int32Array(MAX_TOUCH).fill(-1);
  private sx = new Float64Array(MAX_TOUCH);
  private sy = new Float64Array(MAX_TOUCH);
  private cy = new Float64Array(MAX_TOUCH);
  private stretch = { v: 0 };
  private lift = { v: 0 };
  private liquids = 0;
  private lifted = false;
  private t = 0;

  private count(): number {
    let n = 0;
    for (let i = 0; i < MAX_TOUCH; i++) if (this.ids[i] >= 0) n++;
    return n;
  }

  override update(dt: number): void {
    this.t += dt;
  }

  override draw(g: G): void {
    const b = this.host.bounds;
    fillBounds(g, b, '#f6ead8');
    g.fillStyle = '#d8c7a0';
    g.fillRect(b.x - 2, FLOOR, b.w + 4, b.y + b.h - FLOOR + 2);
    const st = this.stretch.v;
    const lf = this.lift.v;
    const fur = '#f2a65a';
    const cx = CAT.x;
    const base = FLOOR - lf;
    // 身体：被拉长时变成长条（卡通弹性，表情始终放松）
    const h = 44 + st;
    const w = 92 - st * 0.35;
    // 尾巴
    g.beginPath();
    g.moveTo(cx + w * 0.8, base - 14);
    g.quadraticCurveTo(cx + w + 30, base - 30, cx + w + 10, base - 60);
    paint(g, null, C.ink, 12);
    paint(g, null, fur, 6);
    ellipsePath(g, cx, base - h / 2, w, h / 2);
    paint(g, fur);
    // 头
    const hy = base - h - 8;
    for (const ex of [-18, 18]) {
      polyPath(g, [
        [cx + ex - 10, hy - 14],
        [cx + ex, hy - 38],
        [cx + ex + 10, hy - 14],
      ]);
      paint(g, fur, C.ink, 3);
    }
    circlePath(g, cx, hy, 30);
    paint(g, fur);
    g.strokeStyle = C.ink;
    g.lineWidth = 3;
    g.beginPath();
    g.moveTo(cx - 16, hy - 2);
    g.quadraticCurveTo(cx - 10, hy + 3, cx - 4, hy - 2);
    g.moveTo(cx + 4, hy - 2);
    g.quadraticCurveTo(cx + 10, hy + 3, cx + 16, hy - 2);
    g.moveTo(cx - 5, hy + 10);
    g.quadraticCurveTo(cx, hy + 14, cx + 5, hy + 10);
    g.stroke();
    if (lf > 0) {
      // 两只托着的手
      for (const dx of [-50, 50]) {
        ellipsePath(g, cx + dx, base + 4, 18, 10);
        paint(g, '#ffd9b8', C.ink, 3);
      }
    }
    if (this.lifted) text(g, '呼噜呼噜～', cx, hy - 60, { size: 18 });
  }

  override touch(phase: 'down' | 'move' | 'up' | 'cancel', id: number, p: Vec2): void {
    if (this.lifted) return;
    if (phase === 'down') {
      if (!pointInRect(p, HIT)) return;
      // 同一个 id 已经登记过（丢了 up）：覆盖旧记录，不会一根手指算成两根
      const existing = this.ids.indexOf(id);
      const slot = existing >= 0 ? existing : this.ids.indexOf(-1);
      if (slot < 0) return;
      this.ids[slot] = id;
      this.sx[slot] = p.x;
      this.sy[slot] = p.y;
      this.cy[slot] = p.y;
      return;
    }
    const slot = this.ids.indexOf(id);
    if (slot < 0) return;
    if (phase === 'move') {
      this.cy[slot] = p.y;
      this.apply();
      return;
    }
    // 抬起/取消
    const wasSingle = this.count() === 1;
    this.ids[slot] = -1;
    if (this.count() === 0) {
      if (wasSingle && this.stretch.v > 20) {
        this.liquids++;
        this.toast(this.liquids === 1 ? '猫被拉成了长条……猫是液体！' : '一只手托不住，它又流回去了');
      }
      this.tweens.to(this.stretch, { v: 0 }, 350);
      this.tweens.to(this.lift, { v: 0 }, 250);
    }
  }

  private apply(): void {
    const n = this.count();
    if (n === 0) return;
    let dySum = 0;
    let k = 0;
    for (let i = 0; i < MAX_TOUCH; i++) {
      if (this.ids[i] < 0) continue;
      dySum += this.sy[i] - this.cy[i];
      k++;
    }
    const up = Math.max(0, dySum / k);
    if (n === 1) {
      // 单指：只把猫拉长
      this.stretch.v = clamp(up, 0, 140);
      this.lift.v = 0;
      return;
    }
    this.stretch.v = 0;
    this.lift.v = clamp(up, 0, 100);
    if (up >= LIFT_DY) {
      this.lifted = true;
      this.host.vibrate();
      this.timers.after(600, () => this.win('两只手一前一后托住，稳稳抱起——猫一脸放松'));
    }
  }

  override debugTargets(): Record<string, Vec2> {
    return {
      catFront: { x: CAT.x - 50, y: FLOOR - 30 },
      catBack: { x: CAT.x + 50, y: FLOOR - 30 },
      catFrontUp: { x: CAT.x - 50, y: FLOOR - 130 },
      catBackUp: { x: CAT.x + 50, y: FLOOR - 130 },
    };
  }

  override debugState(): Record<string, unknown> {
    return {
      touches: this.count(),
      stretch: this.stretch.v,
      lift: this.lift.v,
      liquids: this.liquids,
      lifted: this.lifted,
    };
  }
}

export const level57: LevelDef = {
  id: 'lift-cat',
  question: '把猫抱起来',
  multiTouch: true,
  hint: '一根手指拖不起来——用两根手指一前一后托住，一起往上',
  create: (host) => new LiftCatLevel(host),
};
