import { C, circlePath, paint, roundRectPath, text, type G } from '../core/draw';
import { clamp, pointInCircle, pointInRect, rect, type Vec2 } from '../core/geom';
import { Drag } from '../core/drag';
import { Level, type LevelDef } from './level';
import { fillBounds } from './kit';
import { drawCat, drawPhone } from './sprites';

const ROUTER = rect(254, 118, 92, 30);
const CAT_HOME = { x: 304, y: 122 };
const PHONE_HOME = { x: 110, y: 280 };
const FLOOR_Y = 340;
const PHONE_LINES = ['这里也只有一格', '举高也没用', '还是一格……', '换个角落？还是一格'];

/** 第 12 关：网速太慢——猫趴在路由器上取暖，把猫抱下来 */
class WifiCatLevel extends Level {
  private phone = { x: PHONE_HOME.x, y: PHONE_HOME.y };
  private cat = { x: CAT_HOME.x, y: CAT_HOME.y };
  private catOff = false;
  private moves = 0;
  private activeDrag: Drag | null = null;
  private t = 0;

  private phoneDrag = new Drag({
    hit: (p) => pointInRect(p, rect(this.phone.x - 30, this.phone.y - 48, 60, 96)),
    anchor: () => this.phone,
    onMove: (p) => {
      const b = this.host.bounds;
      this.phone.x = clamp(p.x, b.x + 26, b.x + b.w - 26);
      this.phone.y = clamp(p.y, b.y + 44, b.y + b.h - 44);
    },
    onEnd: () => {
      if (this.catOff) return;
      this.toast(PHONE_LINES[this.moves++ % PHONE_LINES.length]);
    },
  });

  private catDrag = new Drag({
    hit: (p) => !this.catOff && pointInCircle(p, this.cat.x, this.cat.y - 24, 50),
    anchor: () => this.cat,
    onMove: (p) => {
      const b = this.host.bounds;
      this.cat.x = clamp(p.x, b.x + 40, b.x + b.w - 40);
      this.cat.y = clamp(p.y, b.y + 40, b.y + b.h - 10);
    },
    onEnd: (p) => {
      if (pointInRect(p, ROUTER, 40)) {
        this.tweens.to(this.cat, { x: CAT_HOME.x, y: CAT_HOME.y }, 250);
        this.toast('猫：我就喜欢这儿');
        return;
      }
      this.catOff = true;
      this.tweens.to(this.cat, { x: clamp(p.x, 60, 340), y: FLOOR_Y + 30 }, 300);
      this.host.vibrate();
      this.timers.after(500, () => this.win('信号满格！猫：那里暖和嘛'));
    },
  });

  override update(dt: number): void {
    this.t += dt;
  }

  override draw(g: G): void {
    const b = this.host.bounds;
    fillBounds(g, b, '#eaf2e3');
    g.fillStyle = '#d8c7a0';
    g.fillRect(b.x - 2, FLOOR_Y, b.w + 4, b.y + b.h - FLOOR_Y + 2);
    // 墙上的置物架 + 路由器
    roundRectPath(g, 230, 148, 150, 12, 4);
    paint(g, '#b98a56');
    for (const ax of [266, 334]) {
      g.beginPath();
      g.moveTo(ax, ROUTER.y + 4);
      g.lineTo(ax + (ax < 300 ? -8 : 8), ROUTER.y - 34);
      paint(g, null, C.ink, 5);
    }
    roundRectPath(g, ROUTER.x, ROUTER.y, ROUTER.w, ROUTER.h, 8);
    paint(g, C.white);
    for (let i = 0; i < 4; i++) {
      circlePath(g, ROUTER.x + 18 + i * 14, ROUTER.y + 15, 3);
      paint(g, this.catOff || Math.sin(this.t / 200 + i) > 0 ? C.green : '#bcd8c4', null);
    }
    // 窗户
    roundRectPath(g, 40, 40, 120, 100, 6);
    paint(g, '#cfe9ff');
    g.beginPath();
    g.moveTo(100, 40);
    g.lineTo(100, 140);
    paint(g, null, C.ink, 3);
    // 猫
    drawCat(g, this.cat.x, this.cat.y, 0.9, { sleeping: !this.catOff && !this.catDrag.dragging });
    if (!this.catOff && !this.catDrag.dragging) {
      const bob = Math.sin(this.t / 400) * 3;
      text(g, 'z', 262, 76 + bob, { size: 18 });
      text(g, 'Z', 276, 58 - bob, { size: 24 });
    }
    // 手机
    drawPhone(g, this.phone.x, this.phone.y, 1, { bars: this.catOff ? 4 : 1 });
    text(g, this.catOff ? '5G' : '…', this.phone.x + 2, this.phone.y + 10, { size: 15 });
  }

  override pointerDown(p: Vec2): void {
    if (this.catDrag.down(p)) this.activeDrag = this.catDrag;
    else if (this.phoneDrag.down(p)) this.activeDrag = this.phoneDrag;
  }

  override pointerMove(p: Vec2): void {
    this.activeDrag?.move(p);
  }

  override pointerUp(p: Vec2): void {
    this.activeDrag?.up(p);
    this.activeDrag = null;
  }

  override pointerCancel(): void {
    this.activeDrag?.cancel();
    this.activeDrag = null;
    if (!this.catOff) this.tweens.to(this.cat, { x: CAT_HOME.x, y: CAT_HOME.y }, 250);
  }

  override debugTargets(): Record<string, Vec2> {
    return {
      phone: { ...this.phone },
      cat: { x: this.cat.x, y: this.cat.y - 24 },
      router: { x: ROUTER.x + ROUTER.w / 2, y: ROUTER.y + 15 },
      floor: { x: 200, y: FLOOR_Y + 20 },
      corner: { x: 320, y: 280 },
    };
  }

  override debugState(): Record<string, unknown> {
    return { catOff: this.catOff, bars: this.catOff ? 4 : 1, moves: this.moves };
  }
}

export const level12: LevelDef = {
  id: 'wifi-cat',
  question: '网速太慢，把信号弄满格',
  hint: '路由器上趴着的那位，好像挡住了什么',
  create: (host) => new WifiCatLevel(host),
};
