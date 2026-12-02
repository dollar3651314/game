import { C, paint, polyPath, roundRectPath, type G } from '../core/draw';
import { rect, rectCenter, type Vec2 } from '../core/geom';
import { Button } from '../core/ui';
import { Level, type LevelDef } from './level';
import { fillBounds } from './kit';

const CUP: [number, number][] = [
  [130, 160],
  [270, 160],
  [252, 360],
  [148, 360],
];
const CUP_BOTTOM = 360;
/** 绿线区间（水面 y 坐标） */
export const BAND_TOP = 196;
export const BAND_BOTTOM = 220;
/** 水位超过这个就洒了 */
export const SPILL_LEVEL = 200;
/** 每毫秒涨多少（设计单位），≈ 原型的 1.6/帧 @60fps */
export const POUR_RATE = 0.096;

/** 第 6 关：给老板倒水——按住倒，水面停在绿线之间松手 */
class PourWaterLevel extends Level {
  private level = 0;
  private pouring = false;
  private btn!: Button;

  override setup(): void {
    const b = this.host.bounds;
    const w = 180;
    const h = 56;
    this.btn = new Button(rect(200 - w / 2, b.y + b.h - h - 18, w, h), '按住倒水', { fontSize: 22 });
  }

  override update(dt: number): void {
    if (!this.pouring) return;
    this.level += POUR_RATE * dt;
    if (this.level > SPILL_LEVEL) {
      this.stopPour();
      this.fail('洒了！老板的键盘湿了');
    }
  }

  private stopPour(): void {
    this.pouring = false;
    this.btn.pressed = false;
  }

  private release(): void {
    if (!this.pouring) return;
    this.stopPour();
    const top = CUP_BOTTOM - this.level;
    if (top <= BAND_BOTTOM && top >= BAND_TOP) this.win('刚刚好，老板很满意');
    else if (top > BAND_BOTTOM) this.toast('还不够，老板皱眉了');
    else this.fail('太满了！老板：你是想让我端着洗脸？');
  }

  override draw(g: G): void {
    fillBounds(g, this.host.bounds, '#eaf7ff');
    // 水龙头
    roundRectPath(g, 150, 30, 100, 40, 10);
    paint(g, '#c9d1da');
    g.beginPath();
    g.rect(190, 70, 20, 40);
    paint(g, '#c9d1da');
    const top = CUP_BOTTOM - this.level;
    if (this.pouring) {
      g.fillStyle = '#5fb6ff';
      g.fillRect(194, 110, 12, Math.max(0, top - 110));
    }
    // 水（裁剪在杯子里）
    g.save();
    polyPath(g, CUP);
    g.clip();
    g.fillStyle = '#5fb6ff';
    g.fillRect(120, top, 160, this.level);
    g.restore();
    // 绿线区间
    g.save();
    g.globalAlpha = 0.28;
    g.fillStyle = C.green;
    g.fillRect(128, BAND_TOP, 146, BAND_BOTTOM - BAND_TOP);
    g.restore();
    g.save();
    g.setLineDash?.([8, 6]);
    for (const y of [BAND_TOP, BAND_BOTTOM]) {
      g.beginPath();
      g.moveTo(128, y);
      g.lineTo(272, y);
      paint(g, null, C.green, 3);
    }
    g.restore();
    polyPath(g, CUP);
    paint(g, null, C.ink, 5);
    this.btn.draw(g);
  }

  override pointerDown(p: Vec2): void {
    if (!this.btn.contains(p, 8)) return;
    this.pouring = true;
    this.btn.pressed = true;
  }

  override pointerMove(p: Vec2): void {
    // 手指滑出按钮也算松手
    if (this.pouring && !this.btn.contains(p, 16)) this.release();
  }

  override pointerUp(): void {
    this.release();
  }

  /** 切后台等导致触摸被取消：停止倒水，不判定 */
  override pointerCancel(): void {
    this.stopPour();
  }

  override debugTargets(): Record<string, Vec2> {
    return { tap: rectCenter(this.btn.rect) };
  }

  override debugState(): Record<string, unknown> {
    return { level: this.level, waterTop: CUP_BOTTOM - this.level, pouring: this.pouring };
  }
}

export const level06: LevelDef = {
  id: 'pour-water',
  question: '给老板倒杯水，倒满会挨骂',
  designHeight: 470,
  hint: '按住按钮，水面到两条绿线之间就松手',
  create: (host) => new PourWaterLevel(host),
};
