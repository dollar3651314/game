import { C, circlePath, ellipsePath, paint, polyPath, roundRectPath, type G } from '../core/draw';
import { clamp, pointInRect, rect, type Vec2 } from '../core/geom';
import { Drag } from '../core/drag';
import { Level, type LevelDef } from './level';
import { fillBounds } from './kit';

const POT_HOME = { x: 110, y: 330 };
const CAN_HOME = { x: 220, y: 330 };
const SILL = rect(250, 170, 140, 100);
const SILL_SPOT = { x: 318, y: 236 };

/** 花盆 + 仙人掌，(x, y) 为盆底中心；droop 1 = 蔫了，0 = 挺直 */
function drawCactus(g: G, x: number, y: number, droop: number, wet: boolean): void {
  // 积水的托盘
  ellipsePath(g, x, y + 2, 40, 8);
  paint(g, wet ? '#8fc8f0' : '#c9b08a', C.ink, 3);
  g.save();
  g.translate(x, y - 56);
  g.rotate(droop * 0.55);
  roundRectPath(g, -14, -70 + droop * 8, 28, 76 - droop * 8, 14);
  paint(g, droop > 0.5 ? '#9cb86a' : '#3fa65b');
  roundRectPath(g, -30, -44, 14, 30, 7);
  paint(g, droop > 0.5 ? '#9cb86a' : '#3fa65b');
  g.strokeStyle = C.ink;
  g.lineWidth = 1.5;
  g.beginPath();
  for (let i = 0; i < 4; i++) {
    g.moveTo(-6, -56 + i * 14);
    g.lineTo(-12, -60 + i * 14);
    g.moveTo(6, -50 + i * 14);
    g.lineTo(12, -54 + i * 14);
  }
  g.stroke();
  if (droop < 0.3) {
    circlePath(g, 0, -72, 7);
    paint(g, C.pink, C.ink, 2);
  }
  g.restore();
  polyPath(g, [
    [x - 30, y - 58],
    [x + 30, y - 58],
    [x + 22, y - 2],
    [x - 22, y - 2],
  ]);
  paint(g, '#d9733f');
  // 湿漉漉的土
  ellipsePath(g, x, y - 58, 30, 6);
  paint(g, wet ? '#4a3426' : '#8a6a4a', C.ink, 2.5);
}

function drawCan(g: G, x: number, y: number, tilt: number): void {
  g.save();
  g.translate(x, y);
  g.rotate(-tilt);
  roundRectPath(g, -24, -40, 48, 40, 8);
  paint(g, C.blue);
  g.beginPath();
  g.moveTo(-22, -30);
  g.lineTo(-48, -50);
  paint(g, null, C.ink, 9);
  paint(g, null, C.blue, 4);
  g.beginPath();
  g.arc(16, -40, 14, Math.PI * 1.1, Math.PI * 1.9);
  paint(g, null, C.ink, 4);
  g.restore();
}

/** 第 25 关：让仙人掌精神点——土是湿的别再浇了，搬到有阳光的窗台 */
class CactusLevel extends Level {
  private pot = { x: POT_HOME.x, y: POT_HOME.y, droop: 1 };
  private can = { x: CAN_HOME.x, y: CAN_HOME.y, tilt: 0 };
  private sunny = false;
  private active: Drag | null = null;

  private potDrag = new Drag({
    hit: (p) => !this.sunny && pointInRect(p, rect(this.pot.x - 44, this.pot.y - 150, 88, 156)),
    anchor: () => this.pot,
    onMove: (p) => this.follow(this.pot, p),
    onEnd: (p) => {
      if (pointInRect(p, SILL, 20)) {
        this.sunny = true;
        this.tweens.to(this.pot, { x: SILL_SPOT.x, y: SILL_SPOT.y }, 200, undefined, () =>
          this.tweens.to(this.pot, { droop: 0 }, 700),
        );
        this.timers.after(1000, () => this.win('晒晒太阳，立马精神'));
      } else this.tweens.to(this.pot, { x: POT_HOME.x, y: POT_HOME.y }, 300);
    },
  });

  private canDrag = new Drag({
    hit: (p) => !this.sunny && pointInRect(p, rect(this.can.x - 50, this.can.y - 56, 86, 60)),
    anchor: () => this.can,
    onMove: (p) => {
      this.follow(this.can, p);
      this.can.tilt = this.overPot() ? 0.5 : 0;
    },
    onEnd: () => {
      if (this.overPot()) {
        this.can.tilt = 0.6;
        this.fail('浇水？它快被淹死了！土还湿着呢', 1400);
      } else {
        this.can.tilt = 0;
        this.tweens.to(this.can, { x: CAN_HOME.x, y: CAN_HOME.y }, 300);
      }
    },
  });

  private follow(o: Vec2, p: Vec2): void {
    const b = this.host.bounds;
    o.x = clamp(p.x, b.x + 30, b.x + b.w - 30);
    o.y = clamp(p.y, b.y + 60, b.y + b.h - 6);
  }

  private overPot(): boolean {
    return Math.abs(this.can.x - 40 - this.pot.x) < 60 && this.can.y < this.pot.y && this.can.y > this.pot.y - 200;
  }

  override draw(g: G): void {
    const b = this.host.bounds;
    fillBounds(g, b, '#e8e2f4');
    // 窗户与阳光
    roundRectPath(g, 260, 30, 120, 140, 6);
    paint(g, '#bfe7ff');
    circlePath(g, 340, 70, 20);
    paint(g, C.bg, null);
    g.beginPath();
    g.moveTo(320, 30);
    g.lineTo(320, 170);
    g.moveTo(260, 100);
    g.lineTo(380, 100);
    paint(g, null, C.ink, 3);
    g.save();
    g.globalAlpha = 0.35;
    polyPath(g, [
      [262, 60],
      [378, 60],
      [390, 240],
      [250, 240],
    ]);
    g.fillStyle = '#fff3a0';
    g.fill();
    g.restore();
    roundRectPath(g, 246, 236, 150, 14, 4);
    paint(g, C.white);
    // 屋里的阴影角落 + 柜子
    g.fillStyle = 'rgba(27,26,23,0.06)';
    g.fillRect(b.x - 2, b.y - 2, 250 - b.x, b.h + 4);
    g.fillStyle = '#d8c7a0';
    g.fillRect(b.x - 2, 334, b.w + 4, b.y + b.h - 332);
    drawCactus(g, this.pot.x, this.pot.y, this.pot.droop, true);
    drawCan(g, this.can.x, this.can.y, this.can.tilt);
    if (this.can.tilt > 0.4) {
      for (let i = 0; i < 4; i++) {
        circlePath(g, this.can.x - 50 - i * 3, this.can.y - 40 + i * 12, 3);
        paint(g, '#5fb3e6', null);
      }
    }
  }

  override pointerDown(p: Vec2): void {
    if (this.canDrag.down(p)) this.active = this.canDrag;
    else if (this.potDrag.down(p)) this.active = this.potDrag;
  }

  override pointerMove(p: Vec2): void {
    this.active?.move(p);
  }

  override pointerUp(p: Vec2): void {
    this.active?.up(p);
    this.active = null;
  }

  override pointerCancel(): void {
    const a = this.active;
    this.active = null;
    if (!a?.dragging) return;
    a.cancel();
    if (a === this.potDrag) this.tweens.to(this.pot, { x: POT_HOME.x, y: POT_HOME.y }, 300);
    else {
      this.can.tilt = 0;
      this.tweens.to(this.can, { x: CAN_HOME.x, y: CAN_HOME.y }, 300);
    }
  }

  override debugTargets(): Record<string, Vec2> {
    return {
      pot: { x: this.pot.x, y: this.pot.y - 40 },
      can: { x: this.can.x, y: this.can.y - 20 },
      sill: { x: SILL_SPOT.x, y: SILL_SPOT.y - 40 },
      abovePot: { x: this.pot.x + 40, y: this.pot.y - 120 },
    };
  }

  override debugState(): Record<string, unknown> {
    return { sunny: this.sunny, droop: this.pot.droop };
  }
}

export const level25: LevelDef = {
  id: 'cactus',
  question: '让这盆仙人掌精神点',
  hint: '土是湿的、托盘还积着水——它缺的不是水，是阳光',
  create: (host) => new CactusLevel(host),
};
