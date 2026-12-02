import { C, paint, roundRectPath, text, type G } from '../core/draw';
import { clamp, pointInRect, rect, type Vec2 } from '../core/geom';
import { Level, type LevelDef } from './level';
import { fillBounds } from './kit';
import { drawHead, SKIN } from './sprites';

const CX = 200;
const FLOOR = 340;
const BAR_HALF = 150;
/** 每边最多几片；减到每边 1 片就举得动 */
const START_PLATES = 3;
const LIGHT = 1;
/** 太重时连点这么多下就提示量力而行 */
const STRAIN_TAPS = 5;
/** 轻了以后连点这么多下举起来 */
const LIFT_TAPS = 4;
const RACK = rect(14, 120, 70, 120);

/** 第 37 关：举起这个杠铃——太重只会脸红发抖，先把多余的杠铃片拿下来 */
class BarbellLevel extends Level {
  private plates = [START_PLATES, START_PLATES];
  private onRack = 0;
  private taps = 0;
  private strain = 0;
  private lift = { k: 0 };
  private lifted = false;
  private held: 0 | 1 | null = null;
  private hand: Vec2 = { x: 0, y: 0 };
  private t = 0;
  private shakeMs = 0;

  private get light(): boolean {
    return this.plates[0] <= LIGHT && this.plates[1] <= LIGHT;
  }

  private barY(): number {
    return FLOOR - 40 - this.lift.k * 150;
  }

  /** 第 side 边最外侧杠铃片的中心 */
  private outer(side: 0 | 1): Vec2 {
    const n = this.plates[side];
    const dir = side === 0 ? -1 : 1;
    return { x: CX + dir * (BAR_HALF - 40 + (n - 1) * 14), y: this.barY() };
  }

  override update(dt: number): void {
    this.t += dt;
    this.shakeMs = Math.max(0, this.shakeMs - dt);
    // 不用力时脸色慢慢恢复
    if (this.shakeMs <= 0) this.strain = Math.max(0, this.strain - dt * 0.0006);
  }

  override draw(g: G): void {
    const b = this.host.bounds;
    fillBounds(g, b, '#e9e4f5');
    g.fillStyle = '#5b6577';
    g.fillRect(b.x - 2, FLOOR, b.w + 4, b.y + b.h - FLOOR + 2);
    // 放杠铃片的架子
    roundRectPath(g, RACK.x, RACK.y, RACK.w, RACK.h, 6);
    paint(g, '#b8c0cc');
    for (let i = 0; i < this.onRack; i++) {
      roundRectPath(g, RACK.x + 10 + (i % 2) * 26, RACK.y + 10 + Math.floor(i / 2) * 30, 22, 26, 4);
      paint(g, '#2c2f36', C.ink, 2);
    }
    text(g, '杠铃片', RACK.x + RACK.w / 2, RACK.y + RACK.h + 14, { size: 12, weight: 'normal' });
    const sh = this.shakeMs > 0 ? Math.sin(this.t / 25) * 3 : 0;
    const by = this.barY();
    // 人：脸越红越用力（只画脸红、发抖）
    const k = this.lift.k;
    g.save();
    g.translate(sh, 0);
    roundRectPath(g, CX - 16, FLOOR - 70, 12, 70, 5);
    paint(g, '#3d4a63');
    roundRectPath(g, CX + 4, FLOOR - 70, 12, 70, 5);
    paint(g, '#3d4a63');
    roundRectPath(g, CX - 28, FLOOR - 150, 56, 84, 18);
    paint(g, C.pink);
    for (const dir of [-1, 1]) {
      g.beginPath();
      g.moveTo(CX + dir * 24, FLOOR - 140);
      g.lineTo(CX + dir * 54, by);
      paint(g, null, C.ink, 14);
      paint(g, null, SKIN, 8);
    }
    drawHead(g, CX, FLOOR - 176, 1, { mood: this.lifted ? 'happy' : this.strain > 0.3 ? 'annoyed' : 'neutral' });
    if (this.strain > 0.05) {
      g.save();
      g.globalAlpha = clamp(this.strain * 0.5, 0, 0.45);
      g.fillStyle = '#ff4040';
      g.beginPath();
      g.arc(CX, FLOOR - 176, 24, 0, Math.PI * 2);
      g.fill();
      g.restore();
    }
    g.restore();
    // 杠铃
    roundRectPath(g, CX - BAR_HALF - 10, by - 4 + sh * (1 - k), BAR_HALF * 2 + 20, 8, 4);
    paint(g, '#cfd6e0');
    for (const side of [0, 1] as const) {
      for (let i = 0; i < this.plates[side]; i++) {
        if (this.held === side && i === this.plates[side] - 1) continue;
        const dir = side === 0 ? -1 : 1;
        const x = CX + dir * (BAR_HALF - 40 + i * 14);
        roundRectPath(g, x - 6, by - 34, 12, 68, 4);
        paint(g, '#2c2f36', C.ink, 2);
      }
    }
    if (this.held !== null) {
      roundRectPath(g, this.hand.x - 6, this.hand.y - 34, 12, 68, 4);
      paint(g, '#2c2f36', C.ink, 2);
    }
    if (this.lifted) text(g, '轻松！', CX, 70, { size: 30, color: C.white, outline: { color: C.ink, width: 6 } });
  }

  override pointerDown(p: Vec2): void {
    if (this.lifted) return;
    for (const side of [0, 1] as const) {
      if (this.plates[side] <= LIGHT) continue;
      const o = this.outer(side);
      if (pointInRect(p, rect(o.x - 18, o.y - 40, 36, 80))) {
        this.held = side;
        this.hand.x = p.x;
        this.hand.y = p.y;
        return;
      }
    }
    if (pointInRect(p, rect(CX - 70, FLOOR - 210, 140, 210))) this.push();
  }

  private push(): void {
    this.taps++;
    this.shakeMs = 220;
    if (!this.light) {
      this.strain = Math.min(1, this.strain + 0.2);
      if (this.taps % STRAIN_TAPS === 0) this.toast('纹丝不动……量力而行，先减点重量');
      return;
    }
    this.lift.k = Math.min(1, this.lift.k + 1 / LIFT_TAPS);
    if (this.lift.k >= 1) {
      this.lifted = true;
      this.strain = 0;
      this.timers.after(500, () => this.win('先减重量，再稳稳举起——量力而行'));
    }
  }

  override pointerMove(p: Vec2): void {
    if (this.held === null) return;
    this.hand.x = p.x;
    this.hand.y = p.y;
  }

  override pointerUp(p: Vec2): void {
    const side = this.held;
    if (side === null) return;
    this.pointerMove(p);
    this.held = null;
    const o = this.outer(side);
    if (Math.hypot(this.hand.x - o.x, this.hand.y - o.y) > 50) {
      this.plates[side]--;
      this.onRack++;
      if (this.light) this.toast('轻多了，再试试');
    }
  }

  override pointerCancel(): void {
    this.held = null;
  }

  override debugTargets(): Record<string, Vec2> {
    const t: Record<string, Vec2> = {
      lifter: { x: CX, y: FLOOR - 110 },
      rack: { x: RACK.x + RACK.w / 2, y: RACK.y + 60 },
    };
    if (this.plates[0] > LIGHT) t.plateL = this.outer(0);
    if (this.plates[1] > LIGHT) t.plateR = this.outer(1);
    return t;
  }

  override debugState(): Record<string, unknown> {
    return { plates: [...this.plates], taps: this.taps, strain: this.strain, lift: this.lift.k, lifted: this.lifted };
  }
}

export const level37: LevelDef = {
  id: 'barbell',
  question: '举起这个杠铃',
  hint: '太重了，先把两边多余的杠铃片拖下来',
  create: (host) => new BarbellLevel(host),
};
