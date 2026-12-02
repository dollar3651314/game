import { C, circlePath, paint, roundRectPath, text, type G } from '../core/draw';
import { clamp, pointInRect, rect, type Vec2 } from '../core/geom';
import { Level, type LevelDef } from './level';
import { fillBounds } from './kit';
import { drawHeart, drawPerson, drawPhone, SKIN } from './sprites';

const TABLE_Y = 282;
const BOX = rect(160, 262, 80, 34);
const PEOPLE = [
  { x: 100, shirt: '#9b6bff', hair: '#3b2a20', phone: { x: 150, y: 236 } },
  { x: 300, shirt: '#ffb020', hair: C.ink, phone: { x: 250, y: 236 } },
];
const LINES = ['嗯嗯。', '哦。', '哈哈。（没抬头）', '嗯，挺好的。'];

/** 第 28 关：帮他把相亲聊下去——两部手机都收进收纳盒，两人抬头聊开 */
class BlindDateLevel extends Level {
  private phones = PEOPLE.map((p) => ({ x: p.phone.x, y: p.phone.y, stored: false }));
  private holding = -1;
  private grab: Vec2 = { x: 0, y: 0 };
  private chatting = false;
  private pokes = 0;
  private t = 0;

  override update(dt: number): void {
    this.t += dt;
  }

  override draw(g: G): void {
    const b = this.host.bounds;
    fillBounds(g, b, '#f6e6d4');
    // 咖啡馆的窗与吊灯
    roundRectPath(g, 130, 30, 140, 110, 8);
    paint(g, '#cfe9ff');
    g.beginPath();
    g.moveTo(200, 30);
    g.lineTo(200, 140);
    paint(g, null, C.ink, 3);
    for (let i = 0; i < PEOPLE.length; i++) {
      const p = PEOPLE[i];
      const ph = this.phones[i];
      drawPerson(g, p.x, 352, 1, {
        shirt: p.shirt,
        hair: p.hair,
        arms: false,
        mood: this.chatting ? 'happy' : 'sleepy',
      });
      if (!ph.stored && i !== this.holding) {
        // 手臂托着手机
        g.beginPath();
        g.moveTo(p.x + (i === 0 ? 20 : -20), 252);
        g.lineTo(ph.x, ph.y + 18);
        paint(g, null, C.ink, 13);
        paint(g, null, p.shirt, 7);
        circlePath(g, ph.x, ph.y + 20, 6);
        paint(g, SKIN, C.ink, 2.5);
      }
    }
    // 桌子
    // 桌布一直垂到地面，挡住两人的腿（坐着）
    roundRectPath(g, 40, TABLE_Y, 320, 100, 8);
    paint(g, C.white);
    g.fillStyle = 'rgba(255,79,123,0.18)';
    for (let x = 52; x < 350; x += 28) g.fillRect(x, TABLE_Y + 4, 12, 92);
    roundRectPath(g, 36, TABLE_Y - 4, 328, 14, 6);
    paint(g, '#b98a56');
    g.fillStyle = '#d8c7a0';
    g.fillRect(b.x - 2, TABLE_Y + 100, b.w + 4, b.y + b.h - TABLE_Y - 98);
    // 咖啡
    for (const x of [86, 314]) {
      roundRectPath(g, x - 14, TABLE_Y - 26, 28, 26, 6);
      paint(g, C.white);
    }
    // 手机收纳盒
    roundRectPath(g, BOX.x, BOX.y, BOX.w, BOX.h, 6);
    paint(g, '#5fb3e6');
    text(g, '手机收纳', BOX.x + BOX.w / 2, BOX.y + 18, { size: 13, color: C.white });
    for (const ph of this.phones) {
      if (ph.stored) continue;
      drawPhone(g, ph.x, ph.y, 0.5, { screen: '#9fd3ff' });
    }
    if (this.chatting) {
      const k = Math.sin(this.t / 300) * 4;
      drawHeart(g, 200, 160 + k, 1.4);
      drawHeart(g, 170, 200 - k, 0.9);
      drawHeart(g, 232, 196 + k, 1);
      text(g, '你也喜欢爬山？', 120, 140, { size: 14 });
      text(g, '对呀！', 300, 150, { size: 14 });
    }
  }

  override pointerDown(p: Vec2): void {
    if (this.chatting) return;
    for (let i = 0; i < this.phones.length; i++) {
      const ph = this.phones[i];
      if (!ph.stored && pointInRect(p, rect(ph.x - 30, ph.y - 34, 60, 68))) {
        this.holding = i;
        this.grab.x = p.x - ph.x;
        this.grab.y = p.y - ph.y;
        return;
      }
    }
    if (PEOPLE.some((q) => pointInRect(p, rect(q.x - 40, 160, 80, 120)))) {
      this.toast(LINES[this.pokes++ % LINES.length]);
    }
  }

  override pointerMove(p: Vec2): void {
    if (this.holding < 0) return;
    const b = this.host.bounds;
    const ph = this.phones[this.holding];
    ph.x = clamp(p.x - this.grab.x, b.x + 20, b.x + b.w - 20);
    ph.y = clamp(p.y - this.grab.y, b.y + 30, b.y + b.h - 30);
  }

  override pointerUp(p: Vec2): void {
    if (this.holding < 0) return;
    this.pointerMove(p);
    const i = this.holding;
    this.holding = -1;
    const ph = this.phones[i];
    const home = PEOPLE[i].phone;
    // 手机中心要真正落在盒子里，并且确实被挪过去（不是原地碰一下）
    if (pointInRect(ph, BOX, 4) && Math.hypot(ph.x - home.x, ph.y - home.y) >= 15) {
      ph.stored = true;
      if (this.phones.every((q) => q.stored)) {
        this.chatting = true;
        this.timers.after(900, () => this.win('放下手机，两人聊得停不下来'));
      } else this.toast('收好一部，还有一部');
      return;
    }
    this.tweens.to(ph, { x: home.x, y: home.y }, 250);
  }

  override pointerCancel(): void {
    if (this.holding < 0) return;
    const ph = this.phones[this.holding];
    const home = PEOPLE[this.holding].phone;
    this.holding = -1;
    this.tweens.to(ph, { x: home.x, y: home.y }, 250);
  }

  override debugTargets(): Record<string, Vec2> {
    return {
      phoneL: { x: this.phones[0].x, y: this.phones[0].y },
      phoneR: { x: this.phones[1].x, y: this.phones[1].y },
      box: { x: BOX.x + BOX.w / 2, y: BOX.y + BOX.h / 2 },
      personL: { x: PEOPLE[0].x, y: 210 },
    };
  }

  override debugState(): Record<string, unknown> {
    return { stored: this.phones.filter((p) => p.stored).length, chatting: this.chatting, pokes: this.pokes };
  }
}

export const level28: LevelDef = {
  id: 'blind-date',
  question: '帮他把相亲聊下去',
  hint: '两个人都在看手机——把两部手机都收进桌上的收纳盒',
  create: (host) => new BlindDateLevel(host),
};
