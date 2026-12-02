import { C, circlePath, ellipsePath, paint, polyPath, roundRectPath, type G } from '../core/draw';
import { pointInCircle, pointInRect, rect, type Vec2 } from '../core/geom';
import { Level, type LevelDef } from './level';
import { fillBounds } from './kit';
import { drawPerson, drawPhone, SKIN } from './sprites';

const CUSHION = rect(30, 196, 66, 40);
const DRAWER = rect(284, 206, 92, 40);
const GUY = { x: 205, y: 340 };
const PHONE = { x: 258, y: 150 };
const GUY_BOX = rect(170, 170, 70, 172);

const GUY_LINES = ['他：别吵，我在找手机', '他：你看见我手机没？', '他：奇怪，刚才还在的'];

/** 第 8 关：帮室友找手机——手机就在他自己手里亮着 */
class FindPhoneLevel extends Level {
  private cushion = { lift: 0 };
  private drawer = { out: 0 };
  private pokes = 0;
  private found = false;
  private t = 0;

  override update(dt: number): void {
    this.t += dt;
  }

  override draw(g: G): void {
    const b = this.host.bounds;
    fillBounds(g, b, '#fde8d0');
    g.fillStyle = '#e3c39a';
    g.fillRect(b.x - 2, 300, b.w + 4, b.y + b.h - 298);
    // 沙发
    roundRectPath(g, 16, 170, 160, 110, 18);
    paint(g, '#7aa6d8');
    roundRectPath(g, 10, 220, 172, 64, 14);
    paint(g, '#6a96c8');
    // 坐垫下藏着遥控器
    if (this.cushion.lift > 0.3) {
      roundRectPath(g, 44, 226, 40, 14, 5);
      paint(g, C.ink, null);
      circlePath(g, 52, 233, 3);
      paint(g, C.pink, null);
    }
    roundRectPath(g, CUSHION.x, CUSHION.y - this.cushion.lift * 40, CUSHION.w, CUSHION.h, 10);
    paint(g, '#a9c8ec');
    roundRectPath(g, 100, 196, 66, 40, 10);
    paint(g, '#a9c8ec');
    // 柜子
    roundRectPath(g, 276, 196, 108, 110, 8);
    paint(g, '#c58b54');
    if (this.drawer.out > 0.3) {
      // 抽屉里一只袜子
      ellipsePath(g, 330, 214 + this.drawer.out * 26, 18, 7);
      paint(g, C.white, C.ink, 3);
    }
    const dx = this.drawer.out * 22;
    roundRectPath(g, DRAWER.x - dx * 0.2, DRAWER.y + dx, DRAWER.w, DRAWER.h, 6);
    paint(g, '#dba06a');
    roundRectPath(g, 320 - dx * 0.2, 222 + dx, 20, 6, 3);
    paint(g, C.ink, null);
    roundRectPath(g, 284, 256, 92, 40, 6);
    paint(g, '#dba06a');
    roundRectPath(g, 320, 272, 20, 6, 3);
    paint(g, C.ink, null);
    // 手电筒光束照向沙发
    const flicker = 0.28 + Math.sin(this.t / 180) * 0.04;
    polyPath(g, [
      [PHONE.x - 8, PHONE.y + 10],
      [40, 300],
      [150, 330],
    ]);
    g.save();
    g.globalAlpha = flicker;
    g.fillStyle = '#fff078';
    g.fill();
    g.restore();
    // 室友：一只手举着手机
    drawPerson(g, GUY.x, GUY.y, 1.05, {
      shirt: C.green,
      arms: false,
      mood: this.found ? 'surprised' : 'annoyed',
    });
    g.beginPath();
    g.moveTo(GUY.x - 22, 228);
    g.lineTo(GUY.x - 36, 284);
    paint(g, null, C.ink, 14);
    paint(g, null, C.green, 8);
    circlePath(g, GUY.x - 37, 288, 6);
    paint(g, SKIN, C.ink, 2.5);
    g.beginPath();
    g.moveTo(GUY.x + 22, 228);
    g.lineTo(PHONE.x - 2, PHONE.y + 22);
    paint(g, null, C.ink, 14);
    paint(g, null, C.green, 8);
    drawPhone(g, PHONE.x, PHONE.y, 0.55, { screen: '#fff6b0' });
    circlePath(g, PHONE.x - 2, PHONE.y + 22, 7);
    paint(g, SKIN, C.ink, 2.5);
    if (this.found) {
      circlePath(g, PHONE.x, PHONE.y, 30);
      paint(g, null, C.pink, 5);
    }
  }

  override pointerDown(p: Vec2): void {
    if (pointInCircle(p, PHONE.x, PHONE.y, 30)) {
      this.found = true;
      this.host.vibrate();
      this.win('手机一直在他手里亮着呢！');
      return;
    }
    if (pointInRect(p, rect(CUSHION.x, CUSHION.y - 40, CUSHION.w, CUSHION.h + 50))) {
      const up = this.cushion.lift < 0.5;
      this.tweens.to(this.cushion, { lift: up ? 1 : 0 }, 250);
      if (up) this.toast('翻出一个遥控器……不是这个');
      return;
    }
    if (pointInRect(p, rect(DRAWER.x - 10, DRAWER.y - 4, DRAWER.w + 10, DRAWER.h + 30))) {
      const out = this.drawer.out < 0.5;
      this.tweens.to(this.drawer, { out: out ? 1 : 0 }, 250);
      if (out) this.toast('一只袜子……另一只也失踪了');
      return;
    }
    if (pointInRect(p, GUY_BOX)) this.toast(GUY_LINES[this.pokes++ % GUY_LINES.length]);
  }

  override debugTargets(): Record<string, Vec2> {
    return {
      cushion: { x: CUSHION.x + CUSHION.w / 2, y: CUSHION.y + 20 - this.cushion.lift * 40 },
      drawer: { x: DRAWER.x + DRAWER.w / 2, y: DRAWER.y + 20 },
      roommate: { x: GUY.x, y: 280 },
      phone: { ...PHONE },
    };
  }

  override debugState(): Record<string, unknown> {
    return { cushion: this.cushion.lift > 0.5, drawer: this.drawer.out > 0.5, pokes: this.pokes, found: this.found };
  }
}

export const level08: LevelDef = {
  id: 'find-phone',
  question: '帮室友找到他的手机',
  hint: '他手里亮着的那个是什么？',
  create: (host) => new FindPhoneLevel(host),
};
