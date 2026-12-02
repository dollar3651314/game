import { C, circlePath, paint, polyPath, roundRectPath, text, type G } from '../core/draw';
import { clamp, pointInCircle, pointInRect, rect, type Vec2 } from '../core/geom';
import { Level, type LevelDef } from './level';
import { fillBounds } from './kit';

const CONE_HOME = { x: 128, y: 262 };
const BAG_HOME = { x: 64, y: 176 };
const HOME = rect(276, 130, 110, 170);
/** 拿在手上走这么远就化完了（到家要 200 多） */
export const MELT_DIST = 140;
const TAP_MOVE = 10;

function drawCone(g: G, x: number, y: number, melt: number): void {
  polyPath(g, [
    [x - 14, y - 6],
    [x + 14, y - 6],
    [x, y + 30],
  ]);
  paint(g, '#e8b66a');
  const r = 16 * (1 - melt * 0.7);
  if (r > 2) {
    circlePath(g, x, y - 12 + melt * 8, r);
    paint(g, '#ffb7d0', C.ink, 3);
  }
  // 化掉的水滴
  if (melt > 0.15) {
    for (let i = 0; i < 3; i++) {
      circlePath(g, x - 10 + i * 10, y + 8 + melt * (14 + i * 6), 3 + melt * 2);
      paint(g, '#ffb7d0', null);
    }
  }
}

function drawBag(g: G, x: number, y: number, full: boolean): void {
  roundRectPath(g, x - 30, y - 24, 60, 50, 8);
  paint(g, '#5fb3e6');
  g.beginPath();
  g.moveTo(x - 16, y - 24);
  g.quadraticCurveTo(x, y - 46, x + 16, y - 24);
  paint(g, null, C.ink, 4);
  text(g, full ? '冰冰的' : '保温袋', x, y + 2, { size: 13, color: C.white });
}

/** 第 24 关：把冰淇淋带回家——拿着走半路就化；吃掉（在肚子里）或装保温袋 */
class IceCreamLevel extends Level {
  private cone = { x: CONE_HOME.x, y: CONE_HOME.y };
  private bag = { x: BAG_HOME.x, y: BAG_HOME.y };
  private melt = 0;
  private holding: 'cone' | 'bag' | null = null;
  private start: Vec2 = { x: 0, y: 0 };
  private moved = 0;
  private inBag = false;
  private gone = false;
  private melts = 0;
  private eaten = false;

  private follow(o: Vec2, p: Vec2): void {
    const b = this.host.bounds;
    o.x = clamp(p.x, b.x + 20, b.x + b.w - 20);
    o.y = clamp(p.y, b.y + 30, b.y + b.h - 30);
  }

  override draw(g: G): void {
    const b = this.host.bounds;
    fillBounds(g, b, '#ffe8c2');
    g.fillStyle = '#a8d98a';
    g.fillRect(b.x - 2, 300, b.w + 4, b.y + b.h - 298);
    // 回家的小路
    g.strokeStyle = '#e6cf9a';
    g.lineWidth = 26;
    g.lineCap = 'round';
    g.beginPath();
    g.moveTo(130, 310);
    g.bezierCurveTo(170, 390, 260, 380, 320, 306);
    g.stroke();
    // 冰淇淋店
    roundRectPath(g, 14, 96, 142, 206, 6);
    paint(g, C.white);
    polyPath(g, [
      [8, 100],
      [162, 100],
      [150, 70],
      [20, 70],
    ]);
    paint(g, C.pink);
    text(g, '冰淇淋', 85, 86, { size: 17, color: C.white });
    roundRectPath(g, 30, 140, 70, 74, 4);
    paint(g, '#cfe9ff', C.ink, 3);
    roundRectPath(g, 106, 196, 40, 106, 4);
    paint(g, '#b98a56');
    // 家
    polyPath(g, [
      [HOME.x - 8, HOME.y + 30],
      [HOME.x + HOME.w / 2, HOME.y - 20],
      [HOME.x + HOME.w + 8, HOME.y + 30],
    ]);
    paint(g, '#e05a47');
    roundRectPath(g, HOME.x, HOME.y + 30, HOME.w, HOME.h - 30, 4);
    paint(g, '#fff6e0');
    roundRectPath(g, HOME.x + 40, HOME.y + 90, 32, 50, 4);
    paint(g, '#8a5a35');
    text(g, '家', HOME.x + HOME.w / 2, HOME.y + 60, { size: 20 });
    drawBag(g, this.bag.x, this.bag.y, this.inBag);
    if (!this.gone && !this.inBag) drawCone(g, this.cone.x, this.cone.y, this.melt);
    if (this.eaten) {
      text(g, '嗝～', CONE_HOME.x + 6, CONE_HOME.y - 10, {
        size: 22,
        color: C.pink,
        outline: { color: C.white, width: 5 },
      });
    }
  }

  override pointerDown(p: Vec2): void {
    if (this.gone) return;
    if (!this.inBag && pointInCircle(p, this.cone.x, this.cone.y - 4, 34)) this.holding = 'cone';
    else if (pointInRect(p, rect(this.bag.x - 36, this.bag.y - 46, 72, 76))) this.holding = 'bag';
    else return;
    this.start.x = p.x;
    this.start.y = p.y;
    this.moved = 0;
  }

  override pointerMove(p: Vec2): void {
    if (!this.holding) return;
    this.moved = Math.max(this.moved, Math.hypot(p.x - this.start.x, p.y - this.start.y));
    if (this.moved < TAP_MOVE) return;
    if (this.holding === 'bag') return this.follow(this.bag, p);
    this.follow(this.cone, p);
    this.melt = Math.min(1, Math.hypot(this.cone.x - CONE_HOME.x, this.cone.y - CONE_HOME.y) / MELT_DIST);
    if (this.melt >= 1) this.meltAway();
  }

  override pointerUp(p: Vec2): void {
    const h = this.holding;
    if (!h) return;
    this.pointerMove(p);
    this.holding = null;
    if (this.gone) return;
    if (h === 'cone') {
      if (this.moved < TAP_MOVE) return this.eat();
      if (pointInRect(this.cone, rect(this.bag.x - 40, this.bag.y - 50, 80, 90))) {
        this.inBag = true;
        this.toast('装进保温袋，可以出发了');
        return;
      }
      this.tweens.to(this.cone, { x: CONE_HOME.x, y: CONE_HOME.y }, 250);
      this.melt = 0;
      return;
    }
    if (this.inBag && pointInRect(this.bag, HOME, 10)) {
      this.gone = true;
      this.win('保温袋护送，到家还是冰的');
      return;
    }
    if (this.moved >= TAP_MOVE) {
      if (!this.inBag) this.toast('空袋子带回家有什么用');
      this.tweens.to(this.bag, { x: BAG_HOME.x, y: BAG_HOME.y }, 250);
    }
  }

  override pointerCancel(): void {
    if (this.holding === 'cone' && !this.gone) {
      this.melt = 0;
      this.tweens.to(this.cone, { x: CONE_HOME.x, y: CONE_HOME.y }, 250);
    } else if (this.holding === 'bag') this.tweens.to(this.bag, { x: BAG_HOME.x, y: BAG_HOME.y }, 250);
    this.holding = null;
  }

  private meltAway(): void {
    this.holding = null;
    this.gone = true;
    this.melts++;
    this.toast('半路化完了……只剩一根蛋筒');
    this.timers.after(900, () => {
      this.gone = false;
      this.melt = 0;
      this.cone.x = CONE_HOME.x;
      this.cone.y = CONE_HOME.y;
    });
  }

  private eat(): void {
    this.gone = true;
    this.eaten = true;
    this.win('带回家了——在肚子里');
  }

  override debugTargets(): Record<string, Vec2> {
    return {
      icecream: { x: this.cone.x, y: this.cone.y - 4 },
      bag: { x: this.bag.x, y: this.bag.y },
      home: { x: HOME.x + HOME.w / 2, y: HOME.y + 100 },
    };
  }

  override debugState(): Record<string, unknown> {
    return { melt: this.melt, melts: this.melts, inBag: this.inBag, gone: this.gone, eaten: this.eaten };
  }
}

export const level24: LevelDef = {
  id: 'ice-cream',
  question: '把冰淇淋带回家',
  hint: '路太远会化——要么现在就吃掉，要么用店里的保温袋',
  create: (host) => new IceCreamLevel(host),
};
