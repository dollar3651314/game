import { C, circlePath, ellipsePath, paint, roundRectPath, text, type G } from '../core/draw';
import { pointInCircle, pointInEllipse, pointInRect, rect, type Vec2 } from '../core/geom';
import { Drag } from '../core/drag';
import { Level, type LevelDef } from './level';
import { fillBounds } from './kit';

const LINES = ['zzz……', '翻了个身', '嘴里嘟囔：再睡五分钟', '打呼更响了'];
const HOME = { x: 110, y: 60 };
const DROP = rect(110, 180, 180, 90);

/** 第 8 关：叫醒摸鱼的同事——拖「老板来了」贴纸到他身上 */
class WakeUpLevel extends Level {
  private sticker = { x: HOME.x, y: HOME.y };
  private awake = false;
  private pokes = 0;
  private t = 0;
  private drag = new Drag({
    hit: (p) => !this.awake && pointInRect(p, rect(this.sticker.x - 66, this.sticker.y - 26, 132, 52)),
    anchor: () => this.sticker,
    onMove: (p) => {
      this.sticker.x = p.x;
      this.sticker.y = p.y;
    },
    onEnd: (p) => {
      if (pointInRect(p, DROP)) {
        this.awake = true;
        this.host.vibrate();
        this.win('秒醒！比闹钟好使一百倍');
      } else this.tweens.to(this.sticker, { x: HOME.x, y: HOME.y }, 300);
    },
  });

  override update(dt: number): void {
    this.t += dt;
  }

  private hitGuy(p: Vec2): boolean {
    return pointInEllipse(p, 200, 230, 70, 26) || pointInCircle(p, 160, 222, 32);
  }

  override draw(g: G): void {
    fillBounds(g, this.host.bounds, '#efe9ff');
    g.beginPath();
    g.rect(40, 250, 320, 22);
    paint(g, '#b98a56');
    for (const x of [60, 324]) {
      g.beginPath();
      g.rect(x, 272, 16, 110);
      paint(g, '#b98a56');
    }
    const jump = this.awake ? -18 : 0;
    ellipsePath(g, 200, 230 + jump, 70, 26);
    paint(g, C.blue);
    circlePath(g, 160, 222 + jump, 32);
    paint(g, '#ffd9b8');
    if (this.awake) {
      for (const x of [152, 172]) {
        circlePath(g, x, 220 + jump, 6);
        paint(g, C.white, C.ink, 3);
      }
      text(g, '！', 120, 170, { size: 44, color: C.pink, outline: { color: C.ink, width: 6 } });
    } else {
      g.beginPath();
      g.moveTo(146, 222);
      g.quadraticCurveTo(154, 228, 162, 222);
      g.moveTo(168, 222);
      g.quadraticCurveTo(176, 228, 184, 222);
      paint(g, null, C.ink, 3);
      const bob = Math.sin(this.t / 400) * 4;
      text(g, 'Z', 186, 162 + bob, { size: 26 });
      text(g, 'Z', 212, 130 - bob, { size: 32 });
      text(g, 'Z', 244, 92 + bob, { size: 40 });
    }
    if (!this.awake) {
      g.save();
      g.translate(this.sticker.x, this.sticker.y);
      g.rotate(this.drag.dragging ? -0.06 : 0);
      roundRectPath(g, -62, -22, 124, 44, 10);
      paint(g, C.pink);
      text(g, '老板来了', 0, 1, { size: 20, color: C.white });
      g.restore();
    }
  }

  override pointerDown(p: Vec2): void {
    if (this.drag.down(p)) return;
    if (this.hitGuy(p)) this.toast(LINES[this.pokes++ % LINES.length]);
  }

  override pointerMove(p: Vec2): void {
    this.drag.move(p);
  }

  override pointerUp(p: Vec2): void {
    this.drag.up(p);
  }

  override pointerCancel(): void {
    if (!this.drag.dragging) return;
    this.drag.cancel();
    this.tweens.to(this.sticker, { x: HOME.x, y: HOME.y }, 300);
  }

  override debugTargets(): Record<string, Vec2> {
    return { sticker: { ...this.sticker }, guy: { x: 200, y: 230 } };
  }

  override debugState(): Record<string, unknown> {
    return { awake: this.awake, pokes: this.pokes };
  }
}

export const level08: LevelDef = {
  id: 'wake-up',
  question: '叫醒摸鱼的同事',
  hint: '普通的叫法没用，拖动「老板来了」贴纸到他身上',
  create: (host) => new WakeUpLevel(host),
};
