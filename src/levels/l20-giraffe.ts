import { paint, text, type G } from '../core/draw';
import { clamp, pointInCircle, pointInRect, rect, type Vec2 } from '../core/geom';
import { Drag } from '../core/drag';
import { Level, type LevelDef } from './level';
import { fillBounds } from './kit';
import { drawElephant, drawFridgeBody, drawFridgeDoor, drawGiraffe } from './sprites';

/** 冰箱外框（和第 4 关同一台） */
const BOX = rect(230, 90, 140, 250);
/** 放东西的判定区 */
const INSIDE_ZONE = rect(240, 110, 120, 220);
const ELE_IN = { x: 300, y: 270, s: 0.55 };
const ELE_OUT = { x: 176, y: 352, s: 0.55 };
const GIR_HOME = { x: 84, y: 340, s: 0.9 };
const GIR_IN = { x: 318, y: 318, s: 0.5 };

/** 第 20 关：把长颈鹿装进冰箱——开门、先把大象请出来、放长颈鹿、关门 */
class GiraffeLevel extends Level {
  private door = { open: 0 };
  private doorOpen = false;
  private ele = { ...ELE_IN };
  private eleOut = false;
  private gir = { x: GIR_HOME.x, y: GIR_HOME.y, s: GIR_HOME.s, fold: 0 };
  private girIn = false;
  private fulls = 0;
  private closing = false;
  private active: Drag | null = null;

  private girDrag = new Drag({
    hit: (p) =>
      !this.girIn && pointInRect(p, rect(this.gir.x - 60, this.gir.y - 220 * this.gir.s, 100, 220 * this.gir.s)),
    anchor: () => this.gir,
    onMove: (p) => {
      const b = this.host.bounds;
      this.gir.x = clamp(p.x, b.x + 40, b.x + b.w - 40);
      this.gir.y = clamp(p.y, b.y + 160, b.y + b.h - 4);
    },
    onEnd: (p) => this.dropGiraffe(p),
  });

  private eleDrag = new Drag({
    hit: (p) => this.doorOpen && !this.closing && pointInCircle(p, this.ele.x - 8, this.ele.y, this.eleOut ? 46 : 40),
    anchor: () => this.ele,
    onMove: (p) => {
      const b = this.host.bounds;
      this.ele.x = clamp(p.x, b.x + 40, b.x + b.w - 40);
      this.ele.y = clamp(p.y, b.y + 40, b.y + b.h - 30);
    },
    onEnd: (p) => {
      if (pointInRect(p, INSIDE_ZONE)) {
        this.eleOut = false;
        this.tweens.to(this.ele, { x: ELE_IN.x, y: ELE_IN.y }, 250);
        if (this.girIn) this.toast('长颈鹿已经在里面了');
      } else {
        const first = !this.eleOut;
        this.eleOut = true;
        this.tweens.to(this.ele, { x: ELE_OUT.x, y: ELE_OUT.y }, 250);
        if (first) this.toast('大象：终于出来透口气');
      }
    },
  });

  private dropGiraffe(p: Vec2): void {
    const home = () => this.tweens.to(this.gir, { x: GIR_HOME.x, y: GIR_HOME.y }, 300);
    if (!pointInRect(p, INSIDE_ZONE, 20)) return home();
    if (!this.doorOpen) {
      this.fulls++;
      this.toast('满了！（门还关着呢）');
      return home();
    }
    if (!this.eleOut) {
      this.fulls++;
      this.toast('满了！大象还在里面');
      return home();
    }
    this.girIn = true;
    this.tweens.to(this.gir, { x: GIR_IN.x, y: GIR_IN.y, s: GIR_IN.s, fold: 1 }, 300);
    this.toast('第三步：放进去 ✓ 记得关门');
  }

  private doorHit(p: Vec2): boolean {
    return this.door.open < 0.5 ? pointInRect(p, BOX) : pointInRect(p, rect(338, 90, 60, 250));
  }

  override draw(g: G): void {
    const b = this.host.bounds;
    fillBounds(g, b, '#e8f4ff');
    g.beginPath();
    g.rect(b.x - 10, 330, b.w + 20, b.y + b.h - 330 + 10);
    paint(g, '#d8c7a0');
    drawFridgeBody(g, BOX);
    if (!this.eleOut && !this.eleDrag.dragging) drawElephant(g, this.ele.x, this.ele.y, this.ele.s);
    if (this.girIn) drawGiraffe(g, this.gir.x, this.gir.y, this.gir.s, this.gir.fold);
    drawFridgeDoor(g, BOX, this.door.open);
    if (!this.doorOpen && !this.girIn) text(g, '有人', 300, 296, { size: 18, weight: 'normal' });
    if (!this.girIn) drawGiraffe(g, this.gir.x, this.gir.y, this.gir.s, this.gir.fold);
    if (this.eleOut || this.eleDrag.dragging) drawElephant(g, this.ele.x, this.ele.y, this.ele.s);
  }

  override pointerDown(p: Vec2): void {
    if (this.closing) return;
    if (this.eleDrag.down(p)) {
      this.active = this.eleDrag;
      return;
    }
    if (this.girDrag.down(p)) {
      this.active = this.girDrag;
      return;
    }
    if (!this.doorHit(p)) return;
    if (!this.doorOpen) {
      this.doorOpen = true;
      this.tweens.to(this.door, { open: 1 }, 350);
      this.toast(this.eleOut ? '门开了' : '第一步：开门 ✓ 咦，里面有谁？');
    } else if (this.girIn) {
      this.closing = true;
      this.doorOpen = false;
      this.tweens.to(this.door, { open: 0 }, 350);
      this.timers.after(500, () => this.win('四步搞定！长颈鹿：有点挤，但很凉快'));
    } else {
      this.toast(this.eleOut ? '长颈鹿还在外面排队' : '大象还占着位置呢');
    }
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
    if (a === this.girDrag) this.tweens.to(this.gir, { x: GIR_HOME.x, y: GIR_HOME.y }, 300);
    else this.tweens.to(this.ele, this.eleOut ? { x: ELE_OUT.x, y: ELE_OUT.y } : { x: ELE_IN.x, y: ELE_IN.y }, 250);
  }

  override debugTargets(): Record<string, Vec2> {
    return {
      door: this.door.open < 0.5 ? { x: 300, y: 200 } : { x: 366, y: 215 },
      giraffe: { x: this.gir.x - 10, y: this.gir.y - 70 * this.gir.s },
      elephant: { x: this.ele.x - 8, y: this.ele.y },
      fridge: { x: 300, y: 230 },
      outside: { x: ELE_OUT.x, y: ELE_OUT.y },
    };
  }

  override debugState(): Record<string, unknown> {
    return { doorOpen: this.doorOpen, eleOut: this.eleOut, girIn: this.girIn, fulls: this.fulls };
  }
}

export const level20: LevelDef = {
  id: 'giraffe-fridge',
  question: '把长颈鹿装进冰箱',
  hint: '冰箱里还有上一关的大象，先请它出来',
  create: (host) => new GiraffeLevel(host),
};
