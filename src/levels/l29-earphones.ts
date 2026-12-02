import { C, circlePath, ellipsePath, paint, roundRectPath, type G } from '../core/draw';
import { clamp, pointInCircle, type Vec2 } from '../core/geom';
import { Level, type LevelDef } from './level';
import { fillBounds } from './kit';

const KNOT = { x: 200, y: 236 };
const BUD_L = { x: 128, y: 310 };
const BUD_R = { x: 276, y: 316 };
const PLUG_HOME = { x: 204, y: 344 };
const SCISSORS_HOME = { x: 340, y: 360 };
/** 插头提到这个高度以上，线团就能悬空转开 */
export const LIFT_Y = 110;
const UNTANGLE_MS = 1300;
/** 线团的圈（相对线团中心的椭圆：dx, dy, rx, ry, 角度） */
const LOOPS: readonly (readonly [number, number, number, number, number])[] = [
  [-10, -6, 30, 16, 0.3],
  [8, 4, 26, 18, -0.5],
  [0, -12, 22, 12, 1.2],
  [-14, 10, 20, 14, 2.1],
  [12, -8, 18, 24, 0.8],
  [4, 12, 28, 10, -1.3],
];

type Hold = 'budL' | 'budR' | 'plug' | 'scissors' | null;

function drawBud(g: G, x: number, y: number): void {
  circlePath(g, x, y, 11);
  paint(g, C.white, C.ink, 3);
  circlePath(g, x, y, 4);
  paint(g, '#cfd6e0', null);
}

/** 第 29 关：解开耳机线——拉两头越拉越紧，剪刀不行，提着插头到高处让它自己转开 */
class EarphonesLevel extends Level {
  private bud = [
    { x: BUD_L.x, y: BUD_L.y },
    { x: BUD_R.x, y: BUD_R.y },
  ];
  private plug = { x: PLUG_HOME.x, y: PLUG_HOME.y };
  private scissors = { x: SCISSORS_HOME.x, y: SCISSORS_HOME.y };
  private tight = 0;
  private hold: Hold = null;
  private grab: Vec2 = { x: 0, y: 0 };
  private untangle = { u: 0 };
  private spin = 0;
  private freed = false;

  /** 线团中心：插头被提高时线团挂在插头下方 */
  private knotX = KNOT.x;
  private knotY = KNOT.y;

  override update(dt: number): void {
    const lifted = this.plug.y < KNOT.y - 20;
    const tx = lifted ? this.plug.x : KNOT.x;
    const ty = lifted ? this.plug.y + 80 : KNOT.y;
    this.knotX += (tx - this.knotX) * Math.min(1, dt / 80);
    this.knotY += (ty - this.knotY) * Math.min(1, dt / 80);
    if (this.freed) this.spin += dt * 0.02 * (1 - this.untangle.u);
  }

  override draw(g: G): void {
    const b = this.host.bounds;
    fillBounds(g, b, '#efe6da');
    g.fillStyle = '#d8c7a0';
    g.fillRect(b.x - 2, 380, b.w + 4, b.y + b.h - 378);
    const u = this.untangle.u;
    const kx = this.knotX;
    const ky = this.knotY;
    g.strokeStyle = C.ink;
    g.lineCap = 'round';
    if (u >= 1) {
      // 解开了：一根线垂下来，分成两只耳机
      g.lineWidth = 4;
      g.beginPath();
      g.moveTo(this.plug.x, this.plug.y);
      g.lineTo(this.plug.x, this.plug.y + 140);
      g.lineTo(this.plug.x - 26, this.plug.y + 200);
      g.moveTo(this.plug.x, this.plug.y + 140);
      g.lineTo(this.plug.x + 26, this.plug.y + 200);
      g.stroke();
      drawBud(g, this.plug.x - 26, this.plug.y + 206);
      drawBud(g, this.plug.x + 26, this.plug.y + 206);
    } else {
      // 连接线：线团 → 插头 / 两只耳机
      g.lineWidth = 4;
      g.beginPath();
      g.moveTo(kx, ky);
      g.lineTo(this.plug.x, this.plug.y);
      for (const bd of this.bud) {
        g.moveTo(kx, ky);
        g.lineTo(bd.x, bd.y);
      }
      g.stroke();
      // 线团（越拉越紧 → 越小越密）
      const k = (1 - this.tight * 0.12) * (1 - u * 0.6);
      g.save();
      g.translate(kx, ky);
      g.rotate(this.spin);
      g.lineWidth = 3.5;
      for (const [dx, dy, rx, ry, a] of LOOPS) {
        g.save();
        g.translate(dx * k, dy * k);
        g.rotate(a);
        ellipsePath(g, 0, 0, rx * k, ry * k);
        g.stroke();
        g.restore();
      }
      g.restore();
      for (const bd of this.bud) drawBud(g, bd.x, bd.y);
    }
    // 插头
    roundRectPath(g, this.plug.x - 7, this.plug.y - 22, 14, 26, 4);
    paint(g, C.white, C.ink, 3);
    g.fillStyle = '#cfd6e0';
    g.fillRect(this.plug.x - 2, this.plug.y - 36, 4, 14);
    // 剪刀
    if (!this.freed) {
      g.save();
      g.translate(this.scissors.x, this.scissors.y);
      g.rotate(-0.6);
      for (const s of [-1, 1]) {
        g.beginPath();
        g.moveTo(0, 0);
        g.lineTo(s * 6, -40);
        paint(g, null, '#9aa3ad', 5);
        circlePath(g, s * 10, 14, 9);
        paint(g, null, C.pink, 5);
      }
      g.restore();
    }
  }

  override pointerDown(p: Vec2): void {
    if (this.freed) return;
    let o: Vec2 | null = null;
    if (pointInCircle(p, this.plug.x, this.plug.y - 10, 30)) {
      this.hold = 'plug';
      o = this.plug;
    } else if (pointInCircle(p, this.bud[0].x, this.bud[0].y, 28)) {
      this.hold = 'budL';
      o = this.bud[0];
    } else if (pointInCircle(p, this.bud[1].x, this.bud[1].y, 28)) {
      this.hold = 'budR';
      o = this.bud[1];
    } else if (pointInCircle(p, this.scissors.x, this.scissors.y, 34)) {
      this.hold = 'scissors';
      o = this.scissors;
    }
    if (!o) return;
    this.grab.x = p.x - o.x;
    this.grab.y = p.y - o.y;
  }

  private target(): Vec2 | null {
    switch (this.hold) {
      case 'plug':
        return this.plug;
      case 'budL':
        return this.bud[0];
      case 'budR':
        return this.bud[1];
      case 'scissors':
        return this.scissors;
      default:
        return null;
    }
  }

  override pointerMove(p: Vec2): void {
    const o = this.target();
    if (!o) return;
    const b = this.host.bounds;
    o.x = clamp(p.x - this.grab.x, b.x + 16, b.x + b.w - 16);
    o.y = clamp(p.y - this.grab.y, b.y + 40, b.y + b.h - 16);
  }

  override pointerUp(p: Vec2): void {
    const h = this.hold;
    if (!h) return;
    this.pointerMove(p);
    this.hold = null;
    if (h === 'budL' || h === 'budR') {
      const i = h === 'budL' ? 0 : 1;
      const home = i === 0 ? BUD_L : BUD_R;
      if (Math.hypot(this.bud[i].x - home.x, this.bud[i].y - home.y) > 30) {
        this.tight = Math.min(4, this.tight + 1);
        this.host.vibrate();
        this.toast(this.tight === 1 ? '越拉越紧了！' : '打成死结的节奏……');
      }
      this.tweens.to(this.bud[i], { x: home.x, y: home.y }, 250);
    } else if (h === 'scissors') {
      if (Math.hypot(this.scissors.x - this.knotX, this.scissors.y - this.knotY) < 60) {
        this.fail('耳机：我还能用！（别剪）', 1400);
      } else this.tweens.to(this.scissors, { x: SCISSORS_HOME.x, y: SCISSORS_HOME.y }, 250);
    } else if (this.plug.y <= LIFT_Y) {
      this.freed = true;
      this.toast('提起来，转呀转……');
      this.tweens.to(this.untangle, { u: 1 }, UNTANGLE_MS);
      this.timers.after(UNTANGLE_MS + 200, () => this.win('提起来转一转，自己就开了'));
    } else {
      this.tweens.to(this.plug, { x: PLUG_HOME.x, y: PLUG_HOME.y }, 300);
    }
  }

  override pointerCancel(): void {
    const h = this.hold;
    this.hold = null;
    if (h === 'plug') this.tweens.to(this.plug, { x: PLUG_HOME.x, y: PLUG_HOME.y }, 300);
    else if (h === 'scissors') this.tweens.to(this.scissors, { x: SCISSORS_HOME.x, y: SCISSORS_HOME.y }, 250);
    else if (h === 'budL') this.tweens.to(this.bud[0], { x: BUD_L.x, y: BUD_L.y }, 250);
    else if (h === 'budR') this.tweens.to(this.bud[1], { x: BUD_R.x, y: BUD_R.y }, 250);
  }

  override debugTargets(): Record<string, Vec2> {
    return {
      budL: { ...this.bud[0] },
      budAway: { x: 50, y: 370 },
      plug: { x: this.plug.x, y: this.plug.y - 10 },
      top: { x: 200, y: 50 },
      scissors: { ...this.scissors },
      knot: { x: this.knotX, y: this.knotY },
    };
  }

  override debugState(): Record<string, unknown> {
    return { tight: this.tight, freed: this.freed, untangled: this.untangle.u >= 1 };
  }
}

export const level29: LevelDef = {
  id: 'earphones',
  question: '解开这团耳机线',
  hint: '别拉两头，也别剪——捏着插头提到最高处',
  create: (host) => new EarphonesLevel(host),
};
