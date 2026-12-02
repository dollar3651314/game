import { C, circlePath, ellipsePath, paint, polyPath, roundRectPath, text, type G } from '../core/draw';
import { pointInCircle, pointInRect, rect, type Vec2 } from '../core/geom';
import { Ease } from '../core/tween';
import { Level, type LevelDef } from './level';
import { fillBounds } from './kit';
import { drawBubble, drawCat, drawDog, drawPerson, SKIN } from './sprites';

type Who = 'cat' | 'dog' | 'mate' | 'plate';
const PLATE = { x: 150, y: 206 };
const CAT = { x: 64, y: 352 };
const DOG = { x: 336, y: 372 };
const MATE = { x: 304, y: 300 };
const SAY: Record<Who, { text: string; x: number; y: number; w: number; tx: number; ty: number }> = {
  cat: { text: '喵？嘴边很干净哦', x: 96, y: 262, w: 140, tx: 60, ty: 300 },
  dog: { text: '汪！我一直在睡觉', x: 290, y: 318, w: 150, tx: 320, ty: 342 },
  mate: { text: '我在减肥，一口没吃', x: 286, y: 128, w: 160, tx: 300, ty: 156 },
  plate: { text: '只剩一点奶油渣……', x: 150, y: 148, w: 150, tx: 150, ty: 192 },
};
/** 「你」的手离可见区域底边的距离 */
const HAND_UP = 46;
const BUBBLE_MS = 2200;
const HAND_X = 236;
/** 拳头中心离可见区域底边的距离 */
const FIST_UP = HAND_UP - 22;
const FORK_LEN = 122;

/** 第 30 关（高光）：谁偷吃了蛋糕？——顺着奶油脚印往下看，是屏幕前的你 */
class CakeLevel extends Level {
  private asked = { cat: false, dog: false, mate: false };
  private say: Who | null = null;
  private sayMs = 0;
  private hop = { cat: 0, dog: 0, mate: 0 };
  private reveal = { k: 0 };
  private found = false;
  private t = 0;

  private get bottom(): number {
    const b = this.host.bounds;
    return b.y + b.h;
  }

  private get allAsked(): boolean {
    return this.asked.cat && this.asked.dog && this.asked.mate;
  }

  override update(dt: number): void {
    this.t += dt;
    if (this.sayMs > 0) {
      this.sayMs -= dt;
      if (this.sayMs <= 0) this.say = null;
    }
  }

  override draw(g: G): void {
    const b = this.host.bounds;
    const bottom = this.bottom;
    fillBounds(g, b, '#fdebd3');
    // 墙：窗户、挂画
    roundRectPath(g, 24, 40, 96, 80, 6);
    paint(g, '#cfe9ff');
    g.beginPath();
    g.moveTo(72, 40);
    g.lineTo(72, 120);
    paint(g, null, C.ink, 3);
    roundRectPath(g, 170, 50, 60, 46, 4);
    paint(g, '#ffd0dc');
    circlePath(g, 200, 74, 10);
    paint(g, C.bg, null);
    // 地板 + 地毯
    g.fillStyle = '#e3c39a';
    g.fillRect(b.x - 2, 300, b.w + 4, bottom - 298);
    ellipsePath(g, 170, 350, 130, 30);
    paint(g, '#f3a9b8', null);
    // 沙发 + 刷手机的室友
    roundRectPath(g, 244, 200, 140, 80, 18);
    paint(g, '#7aa6d8');
    drawPerson(g, MATE.x, MATE.y - this.hop.mate, 0.85, {
      shirt: C.green,
      mood: this.found ? 'surprised' : 'neutral',
      arms: false,
    });
    roundRectPath(g, 236, 246, 156, 50, 14);
    paint(g, '#6a96c8');
    roundRectPath(g, MATE.x + 14, 214 - this.hop.mate, 16, 24, 3);
    paint(g, C.ink, null);
    // 桌子 + 空蛋糕盘
    roundRectPath(g, 80, 214, 150, 14, 5);
    paint(g, '#b98a56');
    for (const x of [96, 206]) {
      g.fillStyle = '#8a5a35';
      g.fillRect(x, 228, 10, 72);
    }
    ellipsePath(g, PLATE.x, PLATE.y, 42, 10);
    paint(g, C.white);
    ellipsePath(g, PLATE.x, PLATE.y - 1, 28, 5);
    paint(g, null, 'rgba(27,26,23,0.25)', 2);
    for (const [cx, cy] of CRUMBS) {
      circlePath(g, cx, cy, 2.2);
      paint(g, '#c98a4a', null);
    }
    ellipsePath(g, PLATE.x + 14, PLATE.y - 2, 9, 3);
    paint(g, '#fff6e6', null);
    // 奶油脚印：从桌边一路通向屏幕最下方
    const glow = this.allAsked && !this.found ? 0.5 + Math.sin(this.t / 220) * 0.5 : 0;
    let i = 0;
    for (let y = 250; y < bottom - HAND_UP - 34; y += 26, i++) {
      const x = 176 + (i % 2 ? 9 : -9) + Math.min(1, (y - 250) / 120) * 30;
      if (glow > 0) {
        circlePath(g, x, y, 9);
        g.save();
        g.globalAlpha = glow * 0.5;
        g.fillStyle = C.bg;
        g.fill();
        g.restore();
      }
      ellipsePath(g, x, y, 5, 7);
      paint(g, '#fff6e6', 'rgba(27,26,23,0.35)', 1.5);
    }
    // 猫、狗
    drawCat(g, CAT.x, CAT.y - this.hop.cat, 1, { sleeping: false });
    drawDog(g, DOG.x, DOG.y - this.hop.dog, 0.75, { happy: !this.found });
    if (!this.asked.dog && !this.found) {
      const z = Math.sin(this.t / 400) * 3;
      text(g, 'z', 290, 290 + z, { size: 16 });
    }
    // 问过的嫌疑人挂上「不是我」
    this.drawTag(g, this.asked.cat, CAT.x, CAT.y + 16);
    this.drawTag(g, this.asked.dog, DOG.x - 10, Math.min(DOG.y + 16, bottom - HAND_UP - 70));
    this.drawTag(g, this.asked.mate, MATE.x + 40, 190);
    if (this.found) {
      for (const [x, y] of [
        [CAT.x - 20, CAT.y - 74],
        [DOG.x - 40, DOG.y - 96],
        [MATE.x, 150],
      ]) {
        text(g, '！', x, y - this.reveal.k * 6, { size: 30, color: C.pink, outline: { color: C.ink, width: 5 } });
      }
    }
    // 屏幕最下方：拿着叉子的「你」的手
    this.drawHand(g, HAND_X, bottom - FIST_UP - this.reveal.k * 70);
    if (this.say) {
      const s = SAY[this.say];
      drawBubble(g, s.x, s.y, s.w, 34, s.tx, s.ty);
      text(g, s.text, s.x, s.y + 1, { size: 14 });
    }
    if (this.found) {
      g.save();
      g.translate(200, Math.min(200, bottom - 190));
      const k = this.reveal.k;
      g.scale(k, k);
      text(g, '原来是你自己！', 0, 0, { size: 32, weight: 900, color: C.white, outline: { color: C.ink, width: 7 } });
      g.restore();
    }
  }

  private drawTag(g: G, on: boolean, x: number, y: number): void {
    if (!on) return;
    roundRectPath(g, x - 30, y - 11, 60, 22, 11);
    paint(g, C.green, C.ink, 2);
    text(g, '不是我', x, y + 1, { size: 12, color: C.white });
  }

  /** 第一人称的手：袖子 + 拳头 + 沾着奶油的叉子；(x, y) 为拳头中心 */
  private drawHand(g: G, x: number, y: number): void {
    const wob = this.found ? 0 : Math.sin(this.t / 700) * 0.04;
    g.save();
    g.translate(x, y);
    g.rotate(-0.18 + wob);
    roundRectPath(g, -4, -96, 8, 80, 3);
    paint(g, '#cfd6e0');
    for (const dx of [-8, -3, 2, 7]) {
      roundRectPath(g, dx - 1.5, -116, 3, 24, 1.5);
      paint(g, '#cfd6e0', C.ink, 1.5);
    }
    polyPath(g, [
      [-12, -100],
      [12, -100],
      [10, -88],
      [-10, -88],
    ]);
    paint(g, '#cfd6e0');
    // 叉子上的奶油
    ellipsePath(g, 0, -112, 13, 9);
    paint(g, '#fff6e6', C.ink, 2.5);
    circlePath(g, 4, -122, 4);
    paint(g, C.pink, C.ink, 2);
    roundRectPath(g, -40, 10, 80, 60, 14);
    paint(g, '#ffb020');
    ellipsePath(g, 0, 0, 26, 22);
    paint(g, SKIN);
    g.beginPath();
    for (const dy of [-8, 0, 8]) {
      g.moveTo(-18, dy);
      g.lineTo(-6, dy);
    }
    paint(g, null, C.ink, 2);
    g.restore();
  }

  private ask(who: Who, msg?: string): void {
    this.say = who;
    this.sayMs = BUBBLE_MS;
    if (who !== 'plate') {
      const first = !this.asked[who];
      this.asked[who] = true;
      this.hop[who] = 0;
      this.tweens.to(this.hop, { [who]: 14 } as Partial<typeof this.hop>, 120, Ease.outQuad, () =>
        this.tweens.to(this.hop, { [who]: 0 } as Partial<typeof this.hop>, 180),
      );
      if (first && this.allAsked) this.toast('都不是它们……顺着奶油脚印往下看');
    }
    if (msg) this.toast(msg);
  }

  override pointerDown(p: Vec2): void {
    if (this.found) return;
    // 先判嫌疑对象，再判手：手的判定区只覆盖画出来的拳头和叉子
    if (pointInCircle(p, CAT.x, CAT.y - 30, 44)) return this.ask('cat');
    if (pointInRect(p, rect(DOG.x - 60, DOG.y - 80, 100, 84))) return this.ask('dog');
    if (pointInRect(p, rect(MATE.x - 40, 160, 90, 110))) return this.ask('mate');
    if (this.hitHand(p)) {
      this.found = true;
      this.say = null;
      this.host.vibrate();
      this.tweens.to(this.reveal, { k: 1 }, 500, Ease.outBack);
      this.timers.after(1300, () => this.win('原来是你自己！'));
      return;
    }
    if (pointInCircle(p, PLATE.x, PLATE.y, 44)) return this.ask('plate');
  }

  /** 拳头（圆）+ 叉子（线段附近）——与 drawHand 的几何一致 */
  private hitHand(p: Vec2): boolean {
    const fx = HAND_X;
    const fy = this.bottom - FIST_UP;
    if (pointInCircle(p, fx, fy, 30)) return true;
    // 叉子：从拳头沿 -0.18 弧度方向向上 122
    const tx = fx + Math.sin(-0.18) * FORK_LEN;
    const ty = fy - Math.cos(-0.18) * FORK_LEN;
    const ex = tx - fx;
    const ey = ty - fy;
    const k = Math.max(0, Math.min(1, ((p.x - fx) * ex + (p.y - fy) * ey) / (ex * ex + ey * ey)));
    return Math.hypot(p.x - (fx + ex * k), p.y - (fy + ey * k)) <= 16;
  }

  override debugTargets(): Record<string, Vec2> {
    const bottom = this.bottom;
    return {
      cat: { x: CAT.x, y: CAT.y - 30 },
      dog: { x: DOG.x - 10, y: DOG.y - 40 },
      roommate: { x: MATE.x, y: 210 },
      plate: { ...PLATE },
      hand: { x: HAND_X, y: bottom - FIST_UP - 8 },
    };
  }

  override debugState(): Record<string, unknown> {
    return { asked: Object.values(this.asked).filter(Boolean).length, say: this.say, found: this.found };
  }
}

const CRUMBS: readonly (readonly [number, number])[] = [
  [134, 204],
  [158, 208],
  [170, 202],
  [142, 210],
];

export const level30: LevelDef = {
  id: 'cake',
  question: '谁偷吃了蛋糕？',
  hint: '猫狗室友都不是——奶油脚印通向哪儿？看看屏幕最下面',
  create: (host) => new CakeLevel(host),
};
