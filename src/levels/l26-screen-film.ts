import { C, circlePath, paint, polyPath, roundRectPath, text, type G } from '../core/draw';
import { clamp, pointInCircle, pointInRect, rect, type Vec2 } from '../core/geom';
import { Level, type LevelDef } from './level';
import { fillBounds } from './kit';

const PHONE = rect(140, 66, 120, 236);
const CORNER = { x: PHONE.x + PHONE.w - 4, y: PHONE.y + 4 };
/** 掀起后翻过来的角（点它/拖它放回去） */
const FLAP = { x: PHONE.x + PHONE.w - 46, y: PHONE.y + 46 };
const DUST = { x: 226, y: 132 };
const CARD_HOME = { x: 88, y: 352 };
const TAPE_HOME = { x: 324, y: 352 };
const BUBBLES: readonly Vec2[] = [
  { x: 168, y: 104 },
  { x: 200, y: 170 },
  { x: 176, y: 236 },
  { x: 232, y: 214 },
  { x: 210, y: 276 },
];
/** 刮卡半宽 / 半高（刮过的气泡消失） */
const CARD_HW = 56;
const CARD_HH = 24;

type Hold = 'card' | 'tape' | 'corner' | 'flap' | null;

/** 第 26 关：贴膜不留气泡——中间那个泡底下有灰：掀角、胶带粘灰、放下、再刮 */
class ScreenFilmLevel extends Level {
  private card = { x: CARD_HOME.x, y: CARD_HOME.y };
  private tape = { x: TAPE_HOME.x, y: TAPE_HOME.y };
  private bubbles = BUBBLES.map(() => true);
  private lifted = false;
  private dust = true;
  private hold: Hold = null;
  private grab: Vec2 = { x: 0, y: 0 };
  private down: Vec2 = { x: 0, y: 0 };
  private dustToast = false;
  private scrapes = 0;
  private done = false;
  private liftToast = false;

  private get left(): number {
    return this.bubbles.reduce((n, b) => n + (b ? 1 : 0), 0);
  }

  override draw(g: G): void {
    const b = this.host.bounds;
    fillBounds(g, b, '#f1ece2');
    // 手机
    roundRectPath(g, PHONE.x - 10, PHONE.y - 12, PHONE.w + 20, PHONE.h + 26, 18);
    paint(g, C.ink);
    roundRectPath(g, PHONE.x, PHONE.y, PHONE.w, PHONE.h, 6);
    paint(g, '#2c3e66', null);
    // 灰尘
    if (this.dust) {
      circlePath(g, DUST.x, DUST.y, 3);
      paint(g, '#c9c4b8', null);
    }
    // 保护膜
    g.save();
    g.globalAlpha = 0.45;
    if (this.lifted) {
      polyPath(g, [
        [PHONE.x, PHONE.y],
        [PHONE.x + PHONE.w - 90, PHONE.y],
        [PHONE.x + PHONE.w, PHONE.y + 90],
        [PHONE.x + PHONE.w, PHONE.y + PHONE.h],
        [PHONE.x, PHONE.y + PHONE.h],
      ]);
    } else {
      g.beginPath();
      g.rect(PHONE.x, PHONE.y, PHONE.w, PHONE.h);
    }
    g.fillStyle = '#dff3ff';
    g.fill();
    g.restore();
    if (this.lifted) {
      // 翻起来的角
      polyPath(g, [
        [PHONE.x + PHONE.w - 90, PHONE.y],
        [PHONE.x + PHONE.w, PHONE.y + 90],
        [FLAP.x - 20, FLAP.y + 20],
      ]);
      paint(g, '#eef8ff', C.ink, 2.5);
    } else {
      // 右上角的小拉片
      polyPath(g, [
        [CORNER.x - 16, CORNER.y - 4],
        [CORNER.x + 4, CORNER.y - 4],
        [CORNER.x + 4, CORNER.y + 16],
      ]);
      paint(g, C.pink, C.ink, 2);
      // 气泡
      g.strokeStyle = 'rgba(255,255,255,0.9)';
      g.lineWidth = 2.5;
      for (let i = 0; i < BUBBLES.length; i++) {
        if (!this.bubbles[i]) continue;
        g.beginPath();
        g.arc(BUBBLES[i].x, BUBBLES[i].y, 9, 0, Math.PI * 2);
        g.stroke();
      }
      if (this.dust) {
        g.beginPath();
        g.arc(DUST.x, DUST.y, 11, 0, Math.PI * 2);
        g.stroke();
      }
    }
    // 胶带
    if (!this.done) {
      circlePath(g, this.tape.x, this.tape.y, 22);
      paint(g, '#f6e7a8');
      circlePath(g, this.tape.x, this.tape.y, 10);
      paint(g, '#f1ece2', C.ink, 3);
    }
    // 刮卡
    roundRectPath(g, this.card.x - 50, this.card.y - 15, 100, 30, 8);
    paint(g, C.blue);
    text(g, '刮卡', this.card.x, this.card.y + 1, { size: 14, color: C.white });
  }

  override pointerDown(p: Vec2): void {
    if (this.done) return;
    this.down.x = p.x;
    this.down.y = p.y;
    this.liftToast = false;
    if (pointInRect(p, rect(this.card.x - 54, this.card.y - 20, 108, 40))) this.hold = 'card';
    else if (pointInCircle(p, this.tape.x, this.tape.y, 30)) this.hold = 'tape';
    else if (!this.lifted && pointInCircle(p, CORNER.x, CORNER.y, 30)) this.hold = 'corner';
    else if (this.lifted && pointInCircle(p, FLAP.x, FLAP.y, 40)) this.hold = 'flap';
    else return;
    const o = this.hold === 'card' ? this.card : this.hold === 'tape' ? this.tape : p;
    this.grab.x = p.x - o.x;
    this.grab.y = p.y - o.y;
  }

  override pointerMove(p: Vec2): void {
    if (!this.hold || this.done) return;
    const b = this.host.bounds;
    const x = clamp(p.x - this.grab.x, b.x + 20, b.x + b.w - 20);
    const y = clamp(p.y - this.grab.y, b.y + 20, b.y + b.h - 20);
    if (this.hold === 'card') {
      this.card.x = x;
      this.card.y = y;
      this.scrape();
    } else if (this.hold === 'tape') {
      this.tape.x = x;
      this.tape.y = y;
    } else if (this.hold === 'corner' && Math.hypot(p.x - this.down.x, p.y - this.down.y) > 40) {
      this.hold = null;
      this.lifted = true;
      this.toast(this.dust ? '掀起来了：底下有一粒灰！' : '掀起来了');
    }
  }

  override pointerUp(p: Vec2): void {
    const h = this.hold;
    if (!h || this.done) return;
    this.pointerMove(p);
    this.hold = null;
    if (h === 'tape') {
      if (this.lifted && this.dust && pointInCircle(this.tape, DUST.x, DUST.y, 34)) {
        this.dust = false;
        this.toast('粘走了！把膜放下来');
      } else if (!this.lifted && pointInRect(this.tape, PHONE)) {
        this.toast('灰在膜底下，粘不到');
      }
      this.tweens.to(this.tape, { x: TAPE_HOME.x, y: TAPE_HOME.y }, 250);
    } else if (h === 'flap') {
      this.lifted = false;
      this.toast('放下来了，再刮一遍');
    } else if (h === 'card') {
      this.tweens.to(this.card, { x: CARD_HOME.x, y: CARD_HOME.y }, 250);
      if (this.left === 0 && this.dust && !this.lifted && !this.dustToast) {
        this.dustToast = true;
        this.toast('总有一个泡刮不掉……泡里好像有东西');
      }
    }
  }

  override pointerCancel(): void {
    if (this.hold === 'card') this.tweens.to(this.card, { x: CARD_HOME.x, y: CARD_HOME.y }, 250);
    if (this.hold === 'tape') this.tweens.to(this.tape, { x: TAPE_HOME.x, y: TAPE_HOME.y }, 250);
    this.hold = null;
  }

  private scrape(): void {
    if (!pointInRect(this.card, PHONE, 20)) return;
    if (this.lifted) {
      // 每次拖动只提示一次
      if (!this.liftToast) this.toast('先把膜放下来');
      this.liftToast = true;
      return;
    }
    this.bubbles.forEach((on, i) => {
      if (on && Math.abs(BUBBLES[i].x - this.card.x) < CARD_HW && Math.abs(BUBBLES[i].y - this.card.y) < CARD_HH) {
        this.bubbles[i] = false;
        this.scrapes++;
      }
    });
    if (this.left === 0 && !this.dust) {
      this.done = true;
      this.hold = null;
      this.timers.after(300, () => this.win('一个气泡都没有，强迫症狂喜'));
    }
  }

  override debugTargets(): Record<string, Vec2> {
    return {
      card: { ...this.card },
      tape: { ...this.tape },
      corner: { ...CORNER },
      cornerTo: { x: CORNER.x - 60, y: CORNER.y + 60 },
      flap: { ...FLAP },
      dust: { ...DUST },
      scrapeTop: { x: PHONE.x + PHONE.w / 2, y: PHONE.y + 20 },
      scrapeBottom: { x: PHONE.x + PHONE.w / 2, y: PHONE.y + PHONE.h - 16 },
    };
  }

  override debugState(): Record<string, unknown> {
    return { bubbles: this.left, dust: this.dust, lifted: this.lifted, done: this.done };
  }
}

export const level26: LevelDef = {
  id: 'screen-film',
  question: '贴膜，一个气泡都不留',
  hint: '那个泡里有灰：拖右上角掀开膜，用胶带粘掉，放下再刮',
  create: (host) => new ScreenFilmLevel(host),
};
