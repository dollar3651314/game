import { C, circlePath, ellipsePath, paint, roundRectPath, text, type G } from '../core/draw';
import { clamp, pointInRect, rect, type Vec2 } from '../core/geom';
import { SwipeTracker } from '../core/gesture';
import { Level, type LevelDef } from './level';
import { fillBounds } from './kit';

/** 封口膜所在高度 */
const LID_Y = 230;
const STRAW_LEN = 160;
const TIP_HOME = 196;
/** 插进去需要的向下速度（设计单位 / 毫秒） */
export const FAST_SPEED = 0.6;

/** 第 15 关：给奶茶插吸管——慢慢戳会弯，要快速用力往下划 */
class MilkTeaLevel extends Level {
  private straw = { tip: TIP_HOME, bend: 0 };
  private swipe = new SwipeTracker();
  private grabbed = false;
  /** 已抵住封口膜、等下一个事件确认速度 */
  private pending = false;
  private grabTip = 0;
  private bends = 0;
  private inside = false;
  private pop = { k: 0 };

  override draw(g: G): void {
    const b = this.host.bounds;
    fillBounds(g, b, '#ffe9f0');
    g.fillStyle = '#f0c9a8';
    g.fillRect(b.x - 2, 384, b.w + 4, b.y + b.h - 382);
    // 杯子 + 奶茶 + 珍珠
    g.beginPath();
    g.moveTo(132, LID_Y);
    g.lineTo(268, LID_Y);
    g.lineTo(252, 386);
    g.lineTo(148, 386);
    g.closePath();
    paint(g, '#f4f8ff');
    g.beginPath();
    g.moveTo(136, LID_Y + 26);
    g.lineTo(264, LID_Y + 26);
    g.lineTo(251, 382);
    g.lineTo(149, 382);
    g.closePath();
    paint(g, '#d7a67a', null);
    for (let i = 0; i < 9; i++) {
      circlePath(g, 160 + (i % 5) * 20 + (i > 4 ? 10 : 0), 366 - (i > 4 ? 16 : 0), 7);
      paint(g, '#3b2a20', null);
    }
    // 吸管（插进去以后画在封口膜后面）
    if (this.inside) this.drawStraw(g);
    // 封口膜
    ellipsePath(g, 200, LID_Y, 70, 12);
    paint(g, this.inside ? '#ffd0dc' : '#ffe0e8', C.ink, 4);
    if (!this.inside) {
      g.strokeStyle = 'rgba(255,79,123,0.5)';
      g.lineWidth = 2;
      g.beginPath();
      g.arc(200, LID_Y, 22, 0, Math.PI * 2);
      g.stroke();
      this.drawStraw(g);
    } else if (this.pop.k > 0 && this.pop.k < 1) {
      text(g, '啵!', 250, LID_Y - 40 - this.pop.k * 20, {
        size: 30,
        color: C.pink,
        outline: { color: C.white, width: 5 },
      });
    }
  }

  private drawStraw(g: G): void {
    const tip = this.straw.tip;
    const top = tip - STRAW_LEN;
    g.save();
    if (this.straw.bend > 0) {
      // 弯折：下半截歪向一边
      const mid = tip - 40;
      roundRectPath(g, 193, top, 14, mid - top, 6);
      paint(g, '#7ec8e3');
      g.translate(200, mid);
      g.rotate(this.straw.bend * 0.9);
      roundRectPath(g, -7, 0, 14, 40, 6);
      paint(g, '#7ec8e3');
    } else {
      roundRectPath(g, 193, top, 14, STRAW_LEN, 6);
      paint(g, '#7ec8e3');
      g.beginPath();
      g.moveTo(193, tip - 6);
      g.lineTo(200, tip + 6);
      g.lineTo(207, tip - 6);
      paint(g, '#7ec8e3', C.ink, 3);
    }
    g.restore();
  }

  override pointerDown(p: Vec2): void {
    if (this.inside || this.straw.bend > 0) return;
    // 吸管附近、封口膜上方都可以开始往下划
    if (!pointInRect(p, rect(120, this.straw.tip - STRAW_LEN - 20, 160, LID_Y - (this.straw.tip - STRAW_LEN - 20))))
      return;
    this.grabbed = true;
    this.grabTip = this.straw.tip;
    this.swipe.down(p, this.now());
  }

  override pointerMove(p: Vec2): void {
    if (!this.grabbed) return;
    this.swipe.move(p, this.now());
    if (this.pending) return this.judge();
    const want = this.grabTip + Math.max(0, this.swipe.dy);
    if (want < LID_Y) {
      this.straw.tip = clamp(want, TIP_HOME - 30, LID_Y);
      return;
    }
    // 碰到封口膜：看这一下划得快不快（本段移动的平均速度）。
    // 若只有按下后的第一个移动事件、起动时刻不确定，先抵住膜，等下一个事件（继续移动或原地抬起）再判断：
    // 下一个事件的时间间隔就是事件节奏，用它估起动时刻。
    this.straw.tip = LID_Y;
    this.swipe.runSpeedY();
    if (this.swipe.runUncertain) {
      this.pending = true;
      return;
    }
    this.judge();
  }

  private judge(): void {
    this.grabbed = false;
    this.pending = false;
    const fast = this.swipe.runSpeedY() >= FAST_SPEED;
    this.swipe.cancel();
    if (fast) {
      this.inside = true;
      this.host.vibrate();
      this.tweens.to(this.straw, { tip: LID_Y + 130 }, 120);
      this.tweens.to(this.pop, { k: 1 }, 600);
      this.timers.after(650, () => this.win('啵！插吸管就要有这股气势'));
      return;
    }
    this.bends++;
    this.straw.tip = LID_Y;
    this.tweens.to(this.straw, { bend: 1 }, 150);
    this.toast(this.bends === 1 ? '吸管弯了……' : '又弯了！要有气势');
    this.timers.after(700, () => {
      this.straw.bend = 0;
      this.tweens.to(this.straw, { tip: TIP_HOME }, 200);
    });
  }

  override pointerUp(p: Vec2): void {
    if (!this.grabbed) return;
    this.pointerMove(p);
    if (!this.grabbed) return;
    this.grabbed = false;
    this.swipe.cancel();
    this.tweens.to(this.straw, { tip: TIP_HOME }, 200);
  }

  override pointerCancel(): void {
    if (!this.grabbed) return;
    this.grabbed = false;
    this.pending = false;
    this.swipe.cancel();
    this.tweens.to(this.straw, { tip: TIP_HOME }, 200);
  }

  override debugTargets(): Record<string, Vec2> {
    return {
      straw: { x: 200, y: this.straw.tip - 40 },
      below: { x: 200, y: LID_Y + 110 },
    };
  }

  override debugState(): Record<string, unknown> {
    return { bends: this.bends, inside: this.inside, tip: this.straw.tip, bent: this.straw.bend > 0 };
  }
}

export const level15: LevelDef = {
  id: 'milk-tea',
  question: '给奶茶插上吸管',
  hint: '慢慢戳会弯，用力快速往下一划',
  create: (host) => new MilkTeaLevel(host),
};
