import { C, circlePath, paint, roundRectPath, text, type G } from '../core/draw';
import { clamp, pointInCircle, pointInRect, rect, type Vec2 } from '../core/geom';
import { Drag } from '../core/drag';
import { Level, type LevelDef } from './level';
import { fillBounds } from './kit';
import { drawHead, drawPhone } from './sprites';

const BED = rect(20, 250, 230, 70);
const HEAD = { x: 64, y: 236 };
const PHONE_HOME = { x: 112, y: 196 };
const CHARGER = { x: 330, y: 268 };
const SWITCH = rect(350, 120, 34, 50);
const GRAB_LINES = ['他：再刷五分钟！', '他一把抢了回去', '他：最后一个视频……'];

/** 第 44 关：都几点了，快睡觉——关灯没用，把手机拿去书桌上充电 */
class BedtimeLevel extends Level {
  private lightOn = true;
  private phone = { x: PHONE_HOME.x, y: PHONE_HOME.y };
  private charging = false;
  private grabs = 0;
  private t = 0;
  private drag = new Drag({
    hit: (p) => !this.charging && pointInRect(p, rect(this.phone.x - 26, this.phone.y - 30, 52, 60)),
    anchor: () => this.phone,
    onMove: (p) => {
      const b = this.host.bounds;
      this.phone.x = clamp(p.x, b.x + 20, b.x + b.w - 20);
      this.phone.y = clamp(p.y, b.y + 30, b.y + b.h - 30);
    },
    onEnd: (p) => {
      if (pointInCircle(p, CHARGER.x, CHARGER.y - 16, 50)) {
        this.charging = true;
        this.phone.x = CHARGER.x;
        this.phone.y = CHARGER.y - 24;
        this.toast('手机充上电了，他打了个哈欠');
        this.timers.after(900, () => this.win('手机要充电，人也要——晚安'));
        return;
      }
      this.grabs++;
      this.toast(GRAB_LINES[(this.grabs - 1) % GRAB_LINES.length]);
      this.tweens.to(this.phone, { x: PHONE_HOME.x, y: PHONE_HOME.y }, 200);
    },
  });

  override update(dt: number): void {
    this.t += dt;
  }

  override draw(g: G): void {
    const b = this.host.bounds;
    fillBounds(g, b, '#e6e0f4');
    g.fillStyle = '#c9b08a';
    g.fillRect(b.x - 2, 330, b.w + 4, b.y + b.h - 328);
    // 墙上的钟 23:50
    roundRectPath(g, 150, 40, 100, 44, 8);
    paint(g, C.ink, null);
    text(g, '23:50', 200, 63, { size: 24, color: '#ff6b6b' });
    // 窗外月亮
    roundRectPath(g, 30, 40, 90, 80, 6);
    paint(g, '#1d2a4a');
    circlePath(g, 90, 70, 12);
    paint(g, '#fff3a0', null);
    // 书桌 + 充电器
    roundRectPath(g, 270, 268, 120, 12, 4);
    paint(g, '#b98a56');
    g.fillStyle = '#8a5a35';
    g.fillRect(282, 280, 8, 50);
    g.fillRect(370, 280, 8, 50);
    roundRectPath(g, CHARGER.x - 10, CHARGER.y - 14, 20, 14, 3);
    paint(g, C.white, C.ink, 2.5);
    g.beginPath();
    g.moveTo(CHARGER.x + 10, CHARGER.y - 8);
    g.quadraticCurveTo(CHARGER.x + 50, CHARGER.y + 10, 384, 220);
    paint(g, null, C.ink, 2.5);
    // 床 + 他（盖着被子）
    roundRectPath(g, BED.x, BED.y, BED.w, BED.h, 10);
    paint(g, '#8a5a35');
    roundRectPath(g, BED.x + 6, BED.y - 20, 60, 26, 10);
    paint(g, C.white);
    const asleep = this.charging;
    drawHead(g, HEAD.x, HEAD.y, 1, { mood: asleep ? 'sleepy' : 'neutral' });
    roundRectPath(g, BED.x + 50, BED.y - 14, BED.w - 56, 40, 14);
    paint(g, '#7aa6d8');
    if (!this.charging) {
      // 手机的光照在脸上
      if (!this.lightOn) {
        g.save();
        g.globalAlpha = 0.35;
        circlePath(g, HEAD.x + 8, HEAD.y - 4, 44);
        g.fillStyle = '#bfe7ff';
        g.fill();
        g.restore();
      }
      g.beginPath();
      g.moveTo(HEAD.x + 26, HEAD.y + 18);
      g.lineTo(this.phone.x - 6, this.phone.y + 20);
      paint(g, null, C.ink, 12);
      paint(g, null, '#7aa6d8', 6);
    }
    drawPhone(g, this.phone.x, this.phone.y, 0.55, { screen: this.charging ? '#2c3e66' : '#bfe7ff' });
    if (this.charging) {
      const z = Math.sin(this.t / 400) * 3;
      text(g, 'Z', HEAD.x + 30, HEAD.y - 46 + z, { size: 20 });
      text(g, 'z', HEAD.x + 46, HEAD.y - 66 - z, { size: 16 });
    }
    // 关灯：整个房间变暗
    if (!this.lightOn) {
      g.save();
      g.globalAlpha = 0.45;
      g.fillStyle = '#0d1226';
      g.fillRect(b.x - 2, b.y - 2, b.w + 4, b.h + 4);
      g.restore();
      if (!this.charging) {
        g.save();
        g.globalAlpha = 0.5;
        circlePath(g, this.phone.x, this.phone.y, 30);
        g.fillStyle = '#bfe7ff';
        g.fill();
        g.restore();
      }
    }
    // 开关
    roundRectPath(g, SWITCH.x, SWITCH.y, SWITCH.w, SWITCH.h, 6);
    paint(g, C.white);
    roundRectPath(g, SWITCH.x + 8, SWITCH.y + (this.lightOn ? 8 : 24), 18, 18, 4);
    paint(g, this.lightOn ? C.bg : '#cfd6e0', C.ink, 2);
  }

  override pointerDown(p: Vec2): void {
    if (this.charging) return;
    if (pointInRect(p, SWITCH, 8)) {
      this.lightOn = !this.lightOn;
      if (!this.lightOn) this.toast('关了灯……手机还亮着，照着他的脸');
      return;
    }
    this.drag.down(p);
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
    this.tweens.to(this.phone, { x: PHONE_HOME.x, y: PHONE_HOME.y }, 200);
  }

  override debugTargets(): Record<string, Vec2> {
    return {
      switch: { x: SWITCH.x + SWITCH.w / 2, y: SWITCH.y + SWITCH.h / 2 },
      phone: { ...this.phone },
      charger: { x: CHARGER.x, y: CHARGER.y - 16 },
    };
  }

  override debugState(): Record<string, unknown> {
    return { lightOn: this.lightOn, charging: this.charging, grabs: this.grabs };
  }
}

export const level44: LevelDef = {
  id: 'bedtime',
  question: '都几点了，快睡觉',
  hint: '关灯没用——把他的手机拿去书桌上充电',
  create: (host) => new BedtimeLevel(host),
};
