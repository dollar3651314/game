import { C, circlePath, ellipsePath, paint, polyPath, roundRectPath, text, type G } from '../core/draw';
import { clamp, pointInCircle, pointInRect, rect, type Vec2 } from '../core/geom';
import { Ease } from '../core/tween';
import { Level, type LevelDef } from './level';
import { fillBounds } from './kit';
import { drawCat, drawHead } from './sprites';

const PREVIEW = rect(30, 12, 340, 154);
const VIEW_TOP = PREVIEW.y + 24;
const JOIN = rect(PREVIEW.x + PREVIEW.w - 74, PREVIEW.y + PREVIEW.h - 30, 66, 24);
const DESK_Y = 318;
const HINGE = { x: 280, y: DESK_Y - 4 };
const SCREEN_LEN = 66;
const RACK = rect(312, 196, 78, 104);
const PLANT_HOME = { x: 52, y: 380 };
/** 屏幕掰到这个角度以上，预览只拍到上半身 */
export const TILT_OK = 0.8;
const PJ = '#7aa6d8';

/** 第 40 关（高光）：一分钟后开视频会议——掰屏幕、挡晾衣架、入会；结尾猫走过键盘 */
class VideoMeetingLevel extends Level {
  private tilt = { v: 0 };
  private tilting = false;
  private tiltFrom = 0;
  private tiltY = 0;
  private plant = { x: PLANT_HOME.x, y: PLANT_HOME.y };
  private plantHeld = false;
  private grab: Vec2 = { x: 0, y: 0 };
  private rackCovered = false;
  private joined = false;
  private cat = { x: 150, a: 0 };
  private typed = { n: 0 };
  private tries = 0;
  private secLeft = 59;
  private meetMs = 59_000;
  private clockLabel = '会议 00:59';
  private t = 0;

  private get pantsHidden(): boolean {
    return this.tilt.v >= TILT_OK;
  }

  private screenTop(out: Vec2): Vec2 {
    const a = -0.55 + this.tilt.v * 0.5;
    out.x = HINGE.x + Math.sin(a) * SCREEN_LEN;
    out.y = HINGE.y - Math.cos(a) * SCREEN_LEN;
    return out;
  }
  private readonly top: Vec2 = { x: 0, y: 0 };

  override update(dt: number): void {
    this.t += dt;
    if (!this.joined && this.meetMs > 1000) {
      this.meetMs -= dt;
      const s = Math.max(1, Math.ceil(this.meetMs / 1000));
      if (s !== this.secLeft) {
        this.secLeft = s;
        this.clockLabel = `会议 00:${s < 10 ? '0' : ''}${s}`;
      }
    }
  }

  override draw(g: G): void {
    const b = this.host.bounds;
    fillBounds(g, b, '#f6ead8');
    g.fillStyle = '#d8c7a0';
    g.fillRect(b.x - 2, 360, b.w + 4, b.y + b.h - 358);
    this.drawRack(g, RACK.x, RACK.y, 1);
    // 绿植（放到晾衣架前就挡住了）
    this.drawPlant(g, this.plant.x, this.plant.y, 1);
    // 人：上身衬衫领带，下身睡裤
    this.drawMe(g, 172, DESK_Y + 42, 1, this.joined);
    // 桌子
    roundRectPath(g, 70, DESK_Y, 260, 12, 4);
    paint(g, '#b98a56');
    g.fillStyle = '#8a5a35';
    g.fillRect(84, DESK_Y + 12, 8, 360 - DESK_Y - 12);
    g.fillRect(308, DESK_Y + 12, 8, 360 - DESK_Y - 12);
    // 笔记本：底座 + 可以掰的屏幕
    roundRectPath(g, HINGE.x - 50, DESK_Y - 8, 100, 8, 3);
    paint(g, '#cfd6e0');
    const top = this.screenTop(this.top);
    g.beginPath();
    g.moveTo(HINGE.x - 46, HINGE.y);
    g.lineTo(top.x - 46, top.y);
    g.lineTo(top.x + 46, top.y);
    g.lineTo(HINGE.x + 46, HINGE.y);
    g.closePath();
    paint(g, '#3d4a63');
    circlePath(g, top.x, top.y + 6, 3);
    paint(g, '#7cf2a2', null);
    // 屏幕上沿的把手提示
    if (!this.pantsHidden && !this.joined) {
      const k = (Math.sin(this.t / 300) + 1) / 2;
      g.save();
      g.globalAlpha = 0.4 + k * 0.4;
      roundRectPath(g, top.x - 20, top.y - 6, 40, 6, 3);
      paint(g, C.bg, null);
      g.restore();
    }
    // 走过键盘的猫
    if (this.joined) drawCat(g, this.cat.x, DESK_Y - 6, 0.6);
    this.drawPreview(g);
  }

  private drawRack(g: G, x: number, y: number, s: number): void {
    g.save();
    g.translate(x, y);
    g.scale(s, s);
    g.strokeStyle = C.ink;
    g.lineWidth = 4;
    g.beginPath();
    g.moveTo(8, 104);
    g.lineTo(20, 0);
    g.moveTo(70, 104);
    g.lineTo(58, 0);
    g.moveTo(14, 10);
    g.lineTo(64, 10);
    g.stroke();
    roundRectPath(g, 18, 10, 22, 40, 3);
    paint(g, '#ffb7d0', C.ink, 2);
    roundRectPath(g, 44, 10, 14, 26, 3);
    paint(g, '#9b6bff', C.ink, 2);
    g.restore();
  }

  private drawPlant(g: G, x: number, y: number, s: number): void {
    g.save();
    g.translate(x, y);
    g.scale(s, s);
    for (let i = 0; i < 5; i++) {
      ellipsePath(g, -24 + i * 12, -62 - (i % 2) * 18, 12, 30);
      paint(g, '#3fa65b', C.ink, 2.5);
    }
    polyPath(g, [
      [-22, -34],
      [22, -34],
      [16, 0],
      [-16, 0],
    ]);
    paint(g, '#d9733f');
    g.restore();
  }

  /** 我：(x, y) 为脚底中心 */
  private drawMe(g: G, x: number, y: number, s: number, happy: boolean): void {
    g.save();
    g.translate(x, y);
    g.scale(s, s);
    // 睡裤（带小点点）
    for (const lx of [-17, 4]) {
      roundRectPath(g, lx, -58, 13, 56, 5);
      paint(g, PJ, C.ink, 3);
      g.fillStyle = C.white;
      g.fillRect(lx + 4, -46, 3, 3);
      g.fillRect(lx + 6, -26, 3, 3);
    }
    // 衬衫 + 领带
    roundRectPath(g, -26, -120, 52, 66, 16);
    paint(g, C.white);
    polyPath(g, [
      [0, -118],
      [6, -110],
      [3, -80],
      [0, -74],
      [-3, -80],
      [-6, -110],
    ]);
    paint(g, C.blue, C.ink, 2);
    drawHead(g, 0, -144, 1, { mood: happy ? 'happy' : 'neutral' });
    g.restore();
  }

  private drawPreview(g: G): void {
    const P = PREVIEW;
    roundRectPath(g, P.x, P.y, P.w, P.h, 12);
    paint(g, '#2c2f36');
    text(g, '摄像头预览', P.x + 56, P.y + 13, { size: 13, color: C.white });
    circlePath(g, P.x + 12, P.y + 12, 4);
    paint(g, '#7cf2a2', null);
    text(g, this.clockLabel, P.x + P.w - 50, P.y + 13, { size: 13, color: '#ffd86b' });
    g.save();
    g.beginPath();
    g.rect(P.x + 6, VIEW_TOP, P.w - 12, P.y + P.h - 6 - VIEW_TOP);
    g.clip();
    g.fillStyle = '#f6ead8';
    g.fillRect(P.x + 6, VIEW_TOP, P.w - 12, P.h);
    // 屏幕往上掰 → 镜头朝上 → 画面里的东西往下移
    const shift = this.tilt.v * 40;
    if (!this.rackCovered) this.drawRack(g, P.x + 236, VIEW_TOP + 12 + shift, 0.9);
    else this.drawPlant(g, P.x + 266, VIEW_TOP + 120 + shift, 1);
    this.drawMe(g, P.x + 150, VIEW_TOP + 150 + shift, 0.75, this.joined);
    if (this.joined && this.typed.n > 0) {
      roundRectPath(g, P.x + 12, VIEW_TOP + 8, 150, 26, 8);
      paint(g, C.white, C.ink, 2);
      text(g, CAT_TYPED.slice(0, Math.ceil(this.typed.n * CAT_TYPED.length)), P.x + 87, VIEW_TOP + 22, { size: 13 });
    }
    g.restore();
    roundRectPath(g, JOIN.x, JOIN.y, JOIN.w, JOIN.h, 12);
    paint(g, this.joined ? '#59606b' : C.green, C.ink, 2.5);
    text(g, this.joined ? '已入会' : '入会', JOIN.x + JOIN.w / 2, JOIN.y + 13, { size: 14, color: C.white });
  }

  override pointerDown(p: Vec2): void {
    if (this.joined) return;
    if (pointInRect(p, JOIN, 8)) return this.join();
    const top = this.screenTop(this.top);
    if (pointInCircle(p, top.x, top.y, 36)) {
      this.tilting = true;
      this.tiltFrom = this.tilt.v;
      this.tiltY = p.y;
      return;
    }
    if (!this.rackCovered && pointInRect(p, rect(this.plant.x - 34, this.plant.y - 96, 68, 100))) {
      this.plantHeld = true;
      this.grab.x = p.x - this.plant.x;
      this.grab.y = p.y - this.plant.y;
    }
  }

  override pointerMove(p: Vec2): void {
    if (this.tilting) {
      this.tilt.v = clamp(this.tiltFrom + (this.tiltY - p.y) / 60, 0, 1);
      return;
    }
    if (!this.plantHeld) return;
    const b = this.host.bounds;
    this.plant.x = clamp(p.x - this.grab.x, b.x + 30, b.x + b.w - 30);
    this.plant.y = clamp(p.y - this.grab.y, 200, b.y + b.h - 4);
  }

  override pointerUp(p: Vec2): void {
    this.pointerMove(p);
    if (this.tilting) {
      this.tilting = false;
      if (this.pantsHidden) this.toast('预览里只剩上半身了');
      return;
    }
    if (!this.plantHeld) return;
    this.plantHeld = false;
    if (pointInRect(this.plant, rect(RACK.x - 30, RACK.y, RACK.w + 60, RACK.h + 90))) {
      this.rackCovered = true;
      this.tweens.to(this.plant, { x: RACK.x + RACK.w / 2, y: RACK.y + RACK.h + 6 }, 200);
      this.toast('晾衣架挡住了');
      return;
    }
    this.tweens.to(this.plant, { x: PLANT_HOME.x, y: PLANT_HOME.y }, 250);
  }

  override pointerCancel(): void {
    this.tilting = false;
    if (this.plantHeld) {
      this.plantHeld = false;
      this.tweens.to(this.plant, { x: PLANT_HOME.x, y: PLANT_HOME.y }, 250);
    }
  }

  private join(): void {
    this.tries++;
    if (!this.pantsHidden) {
      this.toast(this.tries === 1 ? '等等！预览里能看到睡裤——把屏幕往上掰一点' : '睡裤还在镜头里');
      return;
    }
    if (!this.rackCovered) {
      this.toast('身后的晾衣架入镜了，挡一挡');
      return;
    }
    this.joined = true;
    this.toast('入会成功，形象满分……');
    // 彩蛋：一只猫走过键盘
    this.tweens.to(this.cat, { x: 340 }, 1600, Ease.inOutQuad);
    this.timers.after(500, () => this.tweens.to(this.typed, { n: 1 }, 800));
    this.timers.after(1900, () => this.win('形象满分——除了那只走过键盘的猫'));
  }

  override debugTargets(): Record<string, Vec2> {
    const top = this.screenTop({ x: 0, y: 0 });
    return {
      screenTop: top,
      screenUp: { x: top.x, y: top.y - 80 },
      plant: { x: this.plant.x, y: this.plant.y - 50 },
      rack: { x: RACK.x + RACK.w / 2, y: RACK.y + RACK.h - 4 },
      join: { x: JOIN.x + JOIN.w / 2, y: JOIN.y + JOIN.h / 2 },
    };
  }

  override debugState(): Record<string, unknown> {
    return {
      tilt: this.tilt.v,
      pantsHidden: this.pantsHidden,
      rackCovered: this.rackCovered,
      joined: this.joined,
      tries: this.tries,
    };
  }
}

/** 猫踩键盘打出的字（中文拟声，不用英文） */
export const CAT_TYPED = '（猫踩键盘）喵喵喵～';

export const level40: LevelDef = {
  id: 'video-meeting',
  question: '一分钟后开视频会议',
  hint: '把笔记本屏幕往上掰，挪绿植挡住晾衣架，再点入会',
  create: (host) => new VideoMeetingLevel(host),
};
