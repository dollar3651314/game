import { C, circlePath, paint, polyPath, roundRectPath, text, type G } from '../core/draw';
import { pointInCircle, pointInRect, rect, type Vec2 } from '../core/geom';
import { Shake } from '../core/tween';
import { Level, type LevelDef } from './level';
import { fillBounds } from './kit';
import { drawPerson } from './sprites';

const LIFT = rect(160, 120, 124, 210);
const BUTTON = { x: 314, y: 228 };
const STAIRS = rect(28, 150, 92, 180);
const LINES = ['电梯：收到！先上去一趟', '按得越多，它跑得越远', '它好像更兴奋了', '还在往上走……'];

/** 第 9 关：让电梯快点来——狂按反而往上走，走楼梯下一层就到 */
class ElevatorLevel extends Level {
  private floor = 15;
  private label = '▲ 15';
  private presses = 0;
  private door = { open: 0 };
  private walker = { x: 236, a: 1 };
  private leaving = false;
  private shake = new Shake(250, 4);

  override update(dt: number): void {
    this.shake.update(dt);
  }

  override draw(g: G): void {
    const b = this.host.bounds;
    fillBounds(g, b, '#e9eef5');
    g.fillStyle = '#c9d2de';
    g.fillRect(b.x - 2, 330, b.w + 4, b.y + b.h - 328);
    // 楼层牌：当前 2F
    roundRectPath(g, 36, 40, 76, 40, 8);
    paint(g, C.ink, null);
    text(g, '2F', 74, 61, { size: 24, color: C.bg });
    // 楼梯门
    roundRectPath(g, STAIRS.x, STAIRS.y, STAIRS.w, STAIRS.h, 6);
    paint(g, '#5b6577');
    g.save();
    g.translate(STAIRS.x, 0);
    g.scale(1 - this.door.open * 0.85, 1);
    g.translate(-STAIRS.x, 0);
    roundRectPath(g, STAIRS.x, STAIRS.y, STAIRS.w, STAIRS.h, 6);
    paint(g, C.green);
    circlePath(g, STAIRS.x + STAIRS.w - 16, STAIRS.y + 96, 5);
    paint(g, C.white, C.ink, 2);
    g.restore();
    // 楼梯标志
    roundRectPath(g, STAIRS.x + 10, STAIRS.y - 38, STAIRS.w - 20, 30, 6);
    paint(g, C.green, C.ink, 3);
    text(g, '楼梯', STAIRS.x + STAIRS.w / 2, STAIRS.y - 22, { size: 17, color: C.white });
    polyPath(g, [
      [STAIRS.x + 22, STAIRS.y + 50],
      [STAIRS.x + 22, STAIRS.y + 38],
      [STAIRS.x + 38, STAIRS.y + 38],
      [STAIRS.x + 38, STAIRS.y + 26],
      [STAIRS.x + 54, STAIRS.y + 26],
      [STAIRS.x + 54, STAIRS.y + 50],
    ]);
    paint(g, C.white, C.ink, 2);
    // 电梯
    const dx = this.shake.offset();
    roundRectPath(g, LIFT.x - 10, LIFT.y - 10, LIFT.w + 20, LIFT.h + 10, 6);
    paint(g, '#aab4c2');
    g.beginPath();
    g.rect(LIFT.x, LIFT.y, LIFT.w / 2, LIFT.h);
    paint(g, '#d8dee8', C.ink, 3);
    g.beginPath();
    g.rect(LIFT.x + LIFT.w / 2, LIFT.y, LIFT.w / 2, LIFT.h);
    paint(g, '#d8dee8', C.ink, 3);
    // 楼层显示
    roundRectPath(g, LIFT.x + 22 + dx, 72, 80, 34, 6);
    paint(g, C.ink, null);
    text(g, this.label, LIFT.x + 62 + dx, 90, { size: 20, color: '#ff6b3d' });
    // 呼叫按钮
    roundRectPath(g, BUTTON.x - 16, BUTTON.y - 30, 32, 60, 8);
    paint(g, '#cfd6e0');
    circlePath(g, BUTTON.x, BUTTON.y - 8, 10);
    paint(g, this.presses > 0 ? '#ffcf3d' : C.white, C.ink, 3);
    polyPath(g, [
      [BUTTON.x - 5, BUTTON.y - 6],
      [BUTTON.x, BUTTON.y - 12],
      [BUTTON.x + 5, BUTTON.y - 6],
    ]);
    paint(g, C.ink, null);
    circlePath(g, BUTTON.x, BUTTON.y + 14, 10);
    paint(g, C.white, C.ink, 3);
    polyPath(g, [
      [BUTTON.x - 5, BUTTON.y + 11],
      [BUTTON.x, BUTTON.y + 17],
      [BUTTON.x + 5, BUTTON.y + 11],
    ]);
    paint(g, C.ink, null);
    // 人 + 想法气泡：要去 1 楼
    g.save();
    g.globalAlpha = this.walker.a;
    drawPerson(g, this.walker.x, 386, 0.78, { shirt: C.pink, mood: this.leaving ? 'happy' : 'annoyed' });
    g.restore();
    if (!this.leaving) {
      roundRectPath(g, 300, 270, 84, 38, 14);
      paint(g, C.white, C.ink, 3);
      circlePath(g, 290, 300, 5);
      paint(g, C.white, C.ink, 2);
      text(g, '去 1F', 342, 289, { size: 19 });
    }
  }

  override pointerDown(p: Vec2): void {
    if (this.leaving) return;
    if (pointInCircle(p, BUTTON.x, BUTTON.y, 30)) {
      this.presses++;
      this.floor = Math.min(99, this.floor + 1 + (this.presses > 3 ? 1 : 0));
      this.label = `▲ ${this.floor}`;
      this.shake.start();
      this.host.vibrate();
      this.toast(LINES[(this.presses - 1) % LINES.length]);
      return;
    }
    if (pointInRect(p, STAIRS, 6)) {
      this.leaving = true;
      this.tweens.to(this.door, { open: 1 }, 300);
      this.tweens.to(this.walker, { x: STAIRS.x + STAIRS.w / 2 }, 600);
      this.timers.after(450, () => this.tweens.to(this.walker, { a: 0 }, 300));
      this.timers.after(800, () => this.win('一层楼而已，走两步就到'));
    }
  }

  override debugTargets(): Record<string, Vec2> {
    return { button: { x: BUTTON.x, y: BUTTON.y }, stairs: { x: STAIRS.x + STAIRS.w / 2, y: STAIRS.y + 90 } };
  }

  override debugState(): Record<string, unknown> {
    return { floor: this.floor, presses: this.presses, leaving: this.leaving };
  }
}

export const level09: LevelDef = {
  id: 'elevator',
  question: '让电梯快点来',
  hint: '你在 2 楼，要去 1 楼……旁边是什么门？',
  create: (host) => new ElevatorLevel(host),
};
