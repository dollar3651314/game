import { C, circlePath, ellipsePath, paint, polyPath, roundRectPath, text, type G } from '../core/draw';
import { pointInRect, rect, type Vec2 } from '../core/geom';
import { LineCut, SwipeTracker } from '../core/gesture';
import { Level, type LevelDef } from './level';
import { fillBounds } from './kit';

const BAG = rect(110, 100, 180, 240);
/** 正面「此处撕开」虚线（右上角）——划过去撕不开 */
const FRONT_CUT = { a: { x: 262, y: 112 }, b: { x: 262, y: 152 } };
/** 背面真正的小缺口（左上角） */
const BACK_CUT = { a: { x: 136, y: 112 }, b: { x: 136, y: 152 } };
const NOTCH_Y = 132;
/** 移动不超过这个距离算「点」，点袋子会翻面 */
const TAP_MOVE = 12;

/** 第 18 关：把薯片撕开——「此处撕开」撕不开，翻到背面从小缺口撕 */
class ChipsLevel extends Level {
  private swipe = new SwipeTracker();
  private cut = new LineCut(FRONT_CUT.a, FRONT_CUT.b);
  private back = false;
  private flip = { k: 1 };
  private flipping = false;
  private tries = 0;
  private flips = 0;
  private torn = false;
  private burst = { k: 0 };
  private wiggle = { x: 0 };

  private drawZigzag(g: G, y: number): void {
    g.beginPath();
    g.moveTo(BAG.x, y);
    for (let x = BAG.x; x < BAG.x + BAG.w; x += 12) {
      g.lineTo(x + 6, y - 6);
      g.lineTo(x + 12, y);
    }
    paint(g, null, C.ink, 3);
  }

  override draw(g: G): void {
    const b = this.host.bounds;
    fillBounds(g, b, '#fff4d6');
    // 爆出来的薯片
    if (this.burst.k > 0) {
      for (let i = 0; i < 6; i++) {
        const a = -Math.PI / 2 - 0.9 + i * 0.36;
        const d = 40 + this.burst.k * 90;
        ellipsePath(g, 140 + Math.cos(a) * d, 120 + Math.sin(a) * d, 16, 11);
        paint(g, '#ffc94a', C.ink, 3);
      }
    }
    g.save();
    g.translate(200 + this.wiggle.x, 0);
    g.scale(this.flip.k, 1);
    g.translate(-200, 0);
    // 袋身
    roundRectPath(g, BAG.x, BAG.y, BAG.w, BAG.h, 18);
    paint(g, this.back ? '#ffb38a' : '#ff7a45');
    this.drawZigzag(g, BAG.y + 18);
    this.drawZigzag(g, BAG.y + BAG.h - 12);
    if (!this.back) {
      // 正面：一大片薯片图案 + 「此处撕开」
      ellipsePath(g, 200, 250, 56, 40);
      paint(g, '#ffc94a', C.ink, 4);
      ellipsePath(g, 186, 240, 12, 6);
      paint(g, '#f0a830', null);
      text(g, '薯片', 200, 192, { size: 36, color: C.white, outline: { color: C.ink, width: 6 } });
      g.save();
      g.setLineDash([5, 5]);
      g.beginPath();
      g.moveTo(FRONT_CUT.a.x, FRONT_CUT.a.y);
      g.lineTo(FRONT_CUT.b.x, FRONT_CUT.b.y);
      paint(g, null, C.white, 3);
      g.restore();
      text(g, '此处撕开', 222, 134, { size: 13, color: C.white });
      polyPath(g, [
        [272, 126],
        [284, 132],
        [272, 138],
      ]);
      paint(g, C.white, null);
    } else {
      // 背面：配料表（只画条纹），左上角一个小缺口
      roundRectPath(g, 140, 200, 120, 100, 8);
      paint(g, C.white, C.ink, 3);
      g.fillStyle = 'rgba(27,26,23,0.25)';
      for (let i = 0; i < 5; i++) g.fillRect(152, 214 + i * 17, 96 - (i % 2) * 30, 6);
      if (!this.torn) {
        polyPath(g, [
          [BAG.x - 1, NOTCH_Y - 7],
          [BAG.x + 10, NOTCH_Y],
          [BAG.x - 1, NOTCH_Y + 7],
        ]);
        paint(g, '#fff4d6', C.ink, 2);
      }
    }
    if (this.torn) {
      // 左上角撕开的口子
      polyPath(g, [
        [BAG.x - 2, BAG.y - 2],
        [BAG.x + 90, BAG.y - 2],
        [BAG.x + 70, NOTCH_Y + 4],
        [BAG.x - 2, NOTCH_Y],
      ]);
      paint(g, '#fff4d6', null);
      circlePath(g, BAG.x + 30, NOTCH_Y - 12, 10);
      paint(g, '#ffc94a', C.ink, 3);
    }
    g.restore();
  }

  override pointerDown(p: Vec2): void {
    if (this.torn || this.flipping) return;
    this.swipe.down(p, this.now());
    this.cut.a = this.back ? BACK_CUT.a : FRONT_CUT.a;
    this.cut.b = this.back ? BACK_CUT.b : FRONT_CUT.b;
    this.cut.down(p);
  }

  override pointerMove(p: Vec2): void {
    if (!this.swipe.active) return;
    this.swipe.move(p, this.now());
    if (!this.cut.move(p)) return;
    this.swipe.cancel();
    this.cut.up();
    if (this.back) this.tear();
    else this.fakeTear();
  }

  override pointerUp(p: Vec2): void {
    if (!this.swipe.active) return;
    this.pointerMove(p);
    if (!this.swipe.active) return;
    this.swipe.cancel();
    this.cut.up();
    if (this.swipe.travel < TAP_MOVE && pointInRect(p, BAG)) this.turnOver();
    else if (this.swipe.travel >= TAP_MOVE && pointInRect(p, BAG, 30) && this.back) this.toast('从小缺口那儿撕');
  }

  override pointerCancel(): void {
    this.swipe.cancel();
    this.cut.up();
  }

  private fakeTear(): void {
    this.tries++;
    this.host.vibrate();
    this.toast(this.tries === 1 ? '撕不开！「此处撕开」骗了我一辈子' : '还是撕不开……袋子背面看过没？');
    this.tweens.to(this.wiggle, { x: 8 }, 60, undefined, () =>
      this.tweens.to(this.wiggle, { x: -8 }, 80, undefined, () => this.tweens.to(this.wiggle, { x: 0 }, 60)),
    );
  }

  private turnOver(): void {
    this.flipping = true;
    this.flips++;
    this.tweens.to(this.flip, { k: 0 }, 140, undefined, () => {
      this.back = !this.back;
      this.tweens.to(this.flip, { k: 1 }, 140, undefined, () => (this.flipping = false));
    });
  }

  private tear(): void {
    this.torn = true;
    this.host.vibrate();
    this.tweens.to(this.burst, { k: 1 }, 500);
    this.timers.after(700, () => this.win('原来缺口在背面！咔嚓，开了'));
  }

  override debugTargets(): Record<string, Vec2> {
    const c = this.back ? BACK_CUT : FRONT_CUT;
    // 撕的手势：从袋外侧水平划过撕口
    const dir = this.back ? 1 : -1;
    return {
      bag: { x: 200, y: 290 },
      cutFrom: { x: c.a.x - dir * 50, y: NOTCH_Y },
      cutTo: { x: c.a.x + dir * 50, y: NOTCH_Y },
    };
  }

  override debugState(): Record<string, unknown> {
    return { back: this.back, flipping: this.flipping, tries: this.tries, flips: this.flips, torn: this.torn };
  }
}

export const level18: LevelDef = {
  id: 'chips',
  question: '把这包薯片撕开',
  hint: '「此处撕开」不靠谱，点一下袋子翻到背面看看',
  create: (host) => new ChipsLevel(host),
};
