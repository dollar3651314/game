import { C, paint, roundRectPath, text, type G } from '../core/draw';
import { pointInRect, rect, type Vec2 } from '../core/geom';
import { Level, type LevelDef } from './level';
import { fillBounds } from './kit';
import { drawHeart, drawPerson } from './sprites';

const SEAT_Y = 300;
const SEAT = rect(122, 236, 56, 64);
const ME_STAND = { x: 250, y: 380 };
const ELDER_FROM = 460;
const ELDER_STOP = 232;
/** 老人走到座位前要多久 */
export const ELDER_MS = 3500;
const SEATED = [
  { x: 66, shirt: '#9b6bff' },
  { x: 216, shirt: '#ffb020' },
];

/** 第 52 关：抢到地铁上的座位——反转成让座（老人形象体面） */
class SubwaySeatLevel extends Level {
  private me = { x: ME_STAND.x, y: ME_STAND.y };
  private seated = false;
  private elder = { x: ELDER_FROM, sit: 0 };
  private arrived = false;
  private gave = false;
  private naps = 0;
  private t = 0;

  override setup(): void {
    this.tweens.to(this.elder, { x: ELDER_STOP + 40 }, ELDER_MS, undefined, () => {
      this.arrived = true;
      if (this.seated) this.toast('一位拄拐的老人走到了你面前');
    });
  }

  override update(dt: number): void {
    this.t += dt;
  }

  override draw(g: G): void {
    const b = this.host.bounds;
    fillBounds(g, b, '#e9eef5');
    // 车窗
    for (const x of [40, 160, 280]) {
      roundRectPath(g, x, 80, 90, 70, 8);
      paint(g, '#bfe7ff');
    }
    g.fillStyle = '#b8c0cc';
    g.fillRect(b.x - 2, 360, b.w + 4, b.y + b.h - 358);
    // 长椅
    roundRectPath(g, 30, SEAT_Y - 10, 230, 20, 6);
    paint(g, C.green);
    for (const s of SEATED) drawPerson(g, s.x, SEAT_Y + 50, 0.62, { shirt: s.shirt, mood: 'neutral' });
    if (!this.seated && !this.gave) {
      roundRectPath(g, SEAT.x, SEAT.y + 40, SEAT.w, 20, 6);
      paint(g, '#7cd6a0', C.ink, 2.5);
      text(g, '空位', SEAT.x + SEAT.w / 2, SEAT.y + 30, { size: 13 });
    }
    // 老人：灰发、开衫、手杖，体面地慢慢走来
    const ex = this.gave ? SEAT.x + SEAT.w / 2 : this.elder.x;
    const ey = this.gave ? SEAT_Y + 50 : 380;
    drawPerson(g, ex, ey, this.gave ? 0.62 : 0.7, {
      shirt: '#8a6a4a',
      pants: '#59606b',
      hair: '#d6d6d6',
      glasses: true,
      mood: this.gave ? 'happy' : 'neutral',
    });
    if (!this.gave) {
      g.beginPath();
      g.moveTo(ex + 26, 330);
      g.lineTo(ex + 30, 380);
      paint(g, null, '#8a5a35', 4);
    }
    // 我
    drawPerson(g, this.me.x, this.me.y, this.seated ? 0.62 : 0.7, {
      shirt: C.blue,
      mood: this.gave ? 'happy' : this.seated ? 'sleepy' : 'neutral',
    });
    if (this.gave) {
      drawHeart(g, 200, 200 + Math.sin(this.t / 300) * 4, 1.2);
      text(g, '谢谢你呀', ex, 196, { size: 14 });
    }
  }

  override pointerDown(p: Vec2): void {
    if (this.gave) return;
    if (!this.seated && pointInRect(p, SEAT, 10)) {
      this.seated = true;
      this.me.x = SEAT.x + SEAT.w / 2;
      this.me.y = SEAT_Y + 50;
      this.toast(this.arrived ? '一屁股坐下了……面前站着位老人家' : '抢到了！一屁股坐下');
      return;
    }
    if (this.seated && pointInRect(p, rect(this.me.x - 28, this.me.y - 100, 56, 104))) {
      if (!this.arrived) {
        this.naps++;
        this.toast('（坐着打了个盹）');
        return;
      }
      // 起身让座
      this.gave = true;
      this.seated = false;
      this.me.x = ELDER_STOP + 60;
      this.me.y = ME_STAND.y;
      this.timers.after(700, () => this.win('座位没抢到，好心情抢到了'));
      return;
    }
    if (pointInRect(p, rect(this.elder.x - 30, 270, 60, 110))) this.toast('老人家拄着拐，慢慢走过来');
  }

  override debugTargets(): Record<string, Vec2> {
    return {
      seat: { x: SEAT.x + SEAT.w / 2, y: SEAT.y + 40 },
      me: { x: this.me.x, y: this.me.y - 50 },
      elder: { x: this.elder.x, y: 330 },
    };
  }

  override debugState(): Record<string, unknown> {
    return { seated: this.seated, arrived: this.arrived, gave: this.gave, naps: this.naps };
  }
}

export const level52: LevelDef = {
  id: 'subway-seat',
  question: '抢到地铁上的座位',
  hint: '先坐下也行——等老人家走到面前，点自己起身让座',
  create: (host) => new SubwaySeatLevel(host),
};
