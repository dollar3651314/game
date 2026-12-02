import { C, circlePath, ellipsePath, paint, roundRectPath, text, type G } from '../core/draw';
import { clamp, pointInRect, rect, type Vec2 } from '../core/geom';
import { Drag } from '../core/drag';
import { Level, type LevelDef } from './level';
import { fillBounds } from './kit';

const SOIL_Y = 280;
const SPROUTS = [120, 200, 280];
const CAN_HOME = { x: 348, y: 372 };
const FIELD = rect(70, 150, 270, 150);
/** 浇完水后三天三夜的时长 */
export const GROW_MS = 6000;
const DAYS = 3;
/** 往上拔这么多就算拔苗 */
const PULL_DY = 30;
const DAY_LABELS = ['第 1 天', '第 2 天', '第 3 天'];

function drawSprout(g: G, x: number, h: number, wilt: number): void {
  const top = SOIL_Y - h;
  g.beginPath();
  g.moveTo(x, SOIL_Y);
  g.quadraticCurveTo(x + wilt * 30, top + h * 0.3, x + wilt * 26, top + wilt * h * 0.5);
  paint(g, null, C.ink, 7);
  paint(g, null, wilt > 0.5 ? '#b5a24a' : '#3fa65b', 3.5);
  const lx = x + wilt * 26;
  const ly = top + wilt * h * 0.5;
  for (const s of [-1, 1]) {
    ellipsePath(g, lx + s * 10, ly + 6 + wilt * 10, 10, 5);
    paint(g, wilt > 0.5 ? '#c9b25a' : '#5cc46a', C.ink, 2.5);
  }
}

function drawCan(g: G, x: number, y: number, tilt: number): void {
  g.save();
  g.translate(x, y);
  g.rotate(-tilt);
  roundRectPath(g, -22, -36, 44, 36, 8);
  paint(g, C.green);
  g.beginPath();
  g.moveTo(-20, -28);
  g.lineTo(-44, -46);
  paint(g, null, C.ink, 8);
  paint(g, null, C.green, 3.5);
  g.restore();
}

/** 第 27 关：让禾苗快点长高——拔苗助长会蔫，浇水后耐心等三天三夜 */
class SeedlingsLevel extends Level {
  private can = { x: CAN_HOME.x, y: CAN_HOME.y, tilt: 0 };
  private height = { h: 30 };
  private watered = false;
  private growMs = 0;
  private pulling = -1;
  private pullFrom = 0;
  private pulled = -1;
  private wilt = { w: 0 };
  private taps = 0;
  private canDrag = new Drag({
    hit: (p) => !this.watered && pointInRect(p, rect(this.can.x - 48, this.can.y - 50, 76, 56)),
    anchor: () => this.can,
    onMove: (p) => {
      const b = this.host.bounds;
      this.can.x = clamp(p.x, b.x + 40, b.x + b.w - 30);
      this.can.y = clamp(p.y, b.y + 50, b.y + b.h - 4);
      this.can.tilt = pointInRect(this.can, FIELD) ? 0.5 : 0;
    },
    onEnd: () => {
      if (pointInRect(this.can, FIELD)) this.water();
      else {
        this.can.tilt = 0;
        this.tweens.to(this.can, { x: CAN_HOME.x, y: CAN_HOME.y }, 300);
      }
    },
  });

  private water(): void {
    this.watered = true;
    this.can.tilt = 0.6;
    this.toast('浇好水了，接下来……等');
    this.timers.after(700, () => {
      this.can.tilt = 0;
      this.tweens.to(this.can, { x: CAN_HOME.x, y: CAN_HOME.y }, 300);
    });
    this.tweens.to(this.height, { h: 120 }, GROW_MS);
    this.timers.after(GROW_MS + 200, () => this.win('三天三夜，自然长高'));
  }

  override update(dt: number): void {
    if (this.watered) this.growMs = Math.min(GROW_MS, this.growMs + dt);
  }

  /** 0 = 白天，1 = 深夜 */
  private get night(): number {
    if (!this.watered) return 0;
    const phase = (this.growMs / GROW_MS) * DAYS;
    return (1 - Math.cos(phase * Math.PI * 2)) / 2;
  }

  override draw(g: G): void {
    const b = this.host.bounds;
    fillBounds(g, b, '#bfe7ff');
    const n = this.night;
    if (n > 0.01) {
      g.save();
      g.globalAlpha = n * 0.85;
      g.fillStyle = '#1d2a4a';
      g.fillRect(b.x - 2, b.y - 2, b.w + 4, SOIL_Y - b.y + 4);
      g.restore();
    }
    // 太阳 / 月亮
    if (n < 0.5) {
      circlePath(g, 320, 70, 30);
      paint(g, C.bg);
    } else {
      circlePath(g, 80, 70, 24);
      paint(g, '#fff6c8');
      circlePath(g, 90, 64, 20);
      g.fillStyle = '#2a3a5e';
      g.fill();
    }
    if (this.watered) {
      const day = Math.min(DAYS, Math.floor((this.growMs / GROW_MS) * DAYS) + 1);
      text(g, DAY_LABELS[day - 1], 200, 40, { size: 20, color: n > 0.5 ? C.white : C.ink });
    }
    // 田
    g.fillStyle = '#9ed27a';
    g.fillRect(b.x - 2, SOIL_Y + 30, b.w + 4, b.y + b.h - SOIL_Y - 28);
    roundRectPath(g, 70, SOIL_Y - 6, 270, 40, 12);
    paint(g, this.watered ? '#6b4a32' : '#8a6a4a');
    for (let i = 0; i < SPROUTS.length; i++) {
      const x = SPROUTS[i];
      if (i === this.pulled) {
        // 被拔起来的那棵：根露在外面
        drawSprout(g, x, 60, this.wilt.w);
        g.beginPath();
        g.moveTo(x, SOIL_Y);
        g.lineTo(x - 6, SOIL_Y + 12);
        g.moveTo(x, SOIL_Y);
        g.lineTo(x + 6, SOIL_Y + 12);
        paint(g, null, '#d9c7a0', 2.5);
      } else drawSprout(g, x, this.height.h, 0);
    }
    drawCan(g, this.can.x, this.can.y, this.can.tilt);
    if (this.can.tilt > 0.4) {
      for (let i = 0; i < 5; i++) {
        circlePath(g, this.can.x - 46 - (i % 2) * 6, this.can.y - 40 + i * 12, 3);
        paint(g, '#5fb3e6', null);
      }
    }
  }

  private sproutAt(p: Vec2): number {
    return SPROUTS.findIndex((x) => pointInRect(p, rect(x - 26, SOIL_Y - this.height.h - 10, 52, this.height.h + 20)));
  }

  override pointerDown(p: Vec2): void {
    if (this.canDrag.down(p)) return;
    if (this.watered) return;
    const i = this.sproutAt(p);
    if (i < 0) return;
    this.pulling = i;
    this.pullFrom = p.y;
  }

  override pointerMove(p: Vec2): void {
    if (this.canDrag.move(p)) return;
    if (this.pulling < 0 || this.pullFrom - p.y < PULL_DY) return;
    this.pulled = this.pulling;
    this.pulling = -1;
    this.tweens.to(this.wilt, { w: 1 }, 500);
    this.fail('拔苗助长，适得其反', 1500);
  }

  override pointerUp(p: Vec2): void {
    if (this.canDrag.up(p)) return;
    if (this.pulling >= 0) {
      this.taps++;
      this.toast('长得好慢啊……');
    }
    this.pulling = -1;
  }

  override pointerCancel(): void {
    this.pulling = -1;
    if (!this.canDrag.dragging) return;
    this.canDrag.cancel();
    this.can.tilt = 0;
    this.tweens.to(this.can, { x: CAN_HOME.x, y: CAN_HOME.y }, 300);
  }

  override debugTargets(): Record<string, Vec2> {
    return {
      sprout: { x: SPROUTS[1], y: SOIL_Y - 14 },
      sproutUp: { x: SPROUTS[1], y: SOIL_Y - 100 },
      can: { x: this.can.x, y: this.can.y - 18 },
      field: { x: 220, y: 200 },
    };
  }

  override debugState(): Record<string, unknown> {
    return { watered: this.watered, height: this.height.h, pulled: this.pulled >= 0, taps: this.taps };
  }
}

export const level27: LevelDef = {
  id: 'seedlings',
  question: '让禾苗快点长高',
  hint: '别拔！浇水，然后耐心等',
  create: (host) => new SeedlingsLevel(host),
};
