import { C, circlePath, ellipsePath, paint, roundRectPath, text, type G } from '../core/draw';
import { pointInCircle, pointInRect, rect, type Vec2 } from '../core/geom';
import { drawMask, EraseMask } from '../core/mask';
import { Level, type LevelDef } from './level';
import { fillBounds } from './kit';
import { drawHead } from './sprites';

const MIRROR = rect(70, 40, 220, 270);
const SWITCH = rect(326, 170, 44, 64);
const VENT = { x: 350, y: 70 };
const BRUSH = 24;
/** 擦干净这么多就算看清了 */
export const CLEAR_TO_WIN = 0.55;
/** 停手这么久后雾气回来（排气扇没开时） */
export const FOG_BACK_MS = 2000;

/** 第 19 关：看清镜子里的自己——不开排气扇，擦完雾又回来 */
class FoggyMirrorLevel extends Level {
  private mask = new EraseMask(MIRROR.x, MIRROR.y, MIRROR.w, MIRROR.h, 40, 40);
  private fan = false;
  private blade = 0;
  private erasing = false;
  private last: Vec2 = { x: 0, y: 0 };
  private idleMs = 0;
  private ratio = 0;
  private fogBacks = 0;
  private regrowing = false;
  private nearlyToast = false;
  /** 已看清（等待过关动画） */
  private clear = false;

  override update(dt: number): void {
    if (this.fan) this.blade += dt * 0.025;
    if (this.erasing || this.fan || this.clear) {
      this.idleMs = 0;
      return;
    }
    this.idleMs += dt;
    // 一直长到每一格都完全盖满（不能停在半透明）
    if (this.idleMs < FOG_BACK_MS || this.mask.isFull()) {
      this.regrowing = false;
      return;
    }
    if (!this.regrowing) {
      this.regrowing = true;
      this.fogBacks++;
      this.toast(this.fogBacks === 1 ? '雾气又回来了……' : '又糊了！得把湿气排出去');
    }
    this.mask.regrow(dt * 0.3);
    this.ratio = this.mask.clearedRatio();
  }

  override draw(g: G): void {
    const b = this.host.bounds;
    fillBounds(g, b, '#dff3f1');
    // 瓷砖缝
    g.strokeStyle = 'rgba(27,26,23,0.08)';
    g.lineWidth = 2;
    g.beginPath();
    for (let x = Math.floor(b.x / 40) * 40; x < b.x + b.w; x += 40) {
      g.moveTo(x, b.y);
      g.lineTo(x, b.y + b.h);
    }
    for (let y = Math.floor(b.y / 40) * 40; y < b.y + b.h; y += 40) {
      g.moveTo(b.x, y);
      g.lineTo(b.x + b.w, y);
    }
    g.stroke();
    // 洗手台
    roundRectPath(g, 40, 330, 280, 30, 10);
    paint(g, C.white);
    // 排气扇
    circlePath(g, VENT.x, VENT.y, 30);
    paint(g, '#eef2f6');
    g.save();
    g.translate(VENT.x, VENT.y);
    g.rotate(this.blade);
    for (let i = 0; i < 4; i++) {
      g.rotate(Math.PI / 2);
      ellipsePath(g, 12, 0, 11, 5);
      paint(g, '#9aa3ad', C.ink, 2);
    }
    g.restore();
    // 开关
    roundRectPath(g, SWITCH.x, SWITCH.y, SWITCH.w, SWITCH.h, 8);
    paint(g, C.white);
    roundRectPath(g, SWITCH.x + 12, SWITCH.y + (this.fan ? 12 : 30), 20, 22, 4);
    paint(g, this.fan ? C.green : '#cfd6e0', C.ink, 3);
    text(g, '排气', SWITCH.x + SWITCH.w / 2, SWITCH.y + SWITCH.h + 14, { size: 13, weight: 'normal' });
    // 镜子：后面是满嘴泡沫的笑脸
    roundRectPath(g, MIRROR.x - 8, MIRROR.y - 8, MIRROR.w + 16, MIRROR.h + 16, 14);
    paint(g, '#b8c4d0');
    g.save();
    g.beginPath();
    g.rect(MIRROR.x, MIRROR.y, MIRROR.w, MIRROR.h);
    g.clip();
    g.fillStyle = '#cfe7f5';
    g.fillRect(MIRROR.x, MIRROR.y, MIRROR.w, MIRROR.h);
    // 肩膀（穿着 T 恤）
    roundRectPath(g, 104, 214, 152, 130, 46);
    paint(g, C.blue);
    drawHead(g, 180, 170, 2.2, { mood: 'happy', hair: '#3b2a20' });
    // 嘴边的牙膏泡沫
    for (const [fx, fy, r] of [
      [158, 200, 9],
      [172, 206, 8],
      [190, 206, 9],
      [204, 199, 8],
      [212, 210, 6],
    ]) {
      circlePath(g, fx, fy, r);
      paint(g, C.white, C.ink, 2);
    }
    drawMask(g, this.mask, '236,242,246', 0.985);
    g.restore();
    roundRectPath(g, MIRROR.x, MIRROR.y, MIRROR.w, MIRROR.h, 4);
    paint(g, null, C.ink, 4);
  }

  override pointerDown(p: Vec2): void {
    if (this.clear) return;
    if (pointInRect(p, SWITCH, 8) || pointInCircle(p, VENT.x, VENT.y, 30)) {
      this.fan = !this.fan;
      this.toast(this.fan ? '排气扇开了，呼——' : '排气扇关了');
      if (this.fan) this.check();
      return;
    }
    if (!pointInRect(p, MIRROR, 10)) return;
    this.erasing = true;
    this.regrowing = false;
    this.last.x = p.x;
    this.last.y = p.y;
    this.mask.eraseCircle(p.x, p.y, BRUSH);
    this.check();
  }

  override pointerMove(p: Vec2): void {
    if (!this.erasing) return;
    this.mask.eraseLine(this.last.x, this.last.y, p.x, p.y, BRUSH);
    this.last.x = p.x;
    this.last.y = p.y;
    this.check();
  }

  override pointerUp(): void {
    this.erasing = false;
  }

  override pointerCancel(): void {
    this.erasing = false;
  }

  private check(): void {
    this.ratio = this.mask.clearedRatio();
    if (this.ratio < CLEAR_TO_WIN) return;
    if (this.fan) {
      if (this.clear) return;
      this.clear = true;
      this.erasing = false;
      this.timers.after(300, () => this.win('看清了：满嘴泡沫，笑得挺灿烂'));
    } else if (!this.nearlyToast) {
      this.nearlyToast = true;
      this.toast('擦干净了……先别高兴太早');
    }
  }

  override debugTargets(): Record<string, Vec2> {
    return {
      switch: { x: SWITCH.x + SWITCH.w / 2, y: SWITCH.y + SWITCH.h / 2 },
      mirror: { x: MIRROR.x + MIRROR.w / 2, y: MIRROR.y + MIRROR.h / 2 },
      mirrorTL: { x: MIRROR.x + 12, y: MIRROR.y + 12 },
      mirrorBR: { x: MIRROR.x + MIRROR.w - 12, y: MIRROR.y + MIRROR.h - 12 },
    };
  }

  override debugState(): Record<string, unknown> {
    return {
      fan: this.fan,
      ratio: this.ratio,
      fogBacks: this.fogBacks,
      regrowing: this.regrowing,
      fogFull: this.mask.isFull(),
    };
  }
}

export const level19: LevelDef = {
  id: 'foggy-mirror',
  question: '看清镜子里的自己',
  hint: '雾气会回来——先打开墙上的排气扇再擦',
  create: (host) => new FoggyMirrorLevel(host),
};
