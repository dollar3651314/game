import { C, circlePath, paint, roundRectPath, text, type G } from '../core/draw';
import { clamp, pointInCircle, pointInRect, rect, type Vec2 } from '../core/geom';
import { Ease } from '../core/tween';
import { Level, type LevelDef } from './level';
import { drawSheep, fillBounds } from './kit';
import { drawBigButton, drawElephant, drawFridgeBody, drawFridgeDoor, drawPerson } from './sprites';

const FLOOR = 350;
const FRIDGE = rect(12, 150, 86, 196);
const FRIDGE_IN = { x: FRIDGE.x + FRIDGE.w / 2 + 6, y: FRIDGE.y + 150 };
const DOOR = rect(300, 108, 88, FLOOR - 108);
const ELE_HOME = { x: 332, y: 296 };
const DESK = rect(112, 270, 150, 12);
const HINGE = { x: 186, y: DESK.y - 4 };
const LID = 62;
const SAVE = rect(160, 214, 52, 20);
/** 17:59 → 18:00 要多久 */
export const CLOCK_MS = 6000;
const FLEE_R = 40;
const CREDITS = ['别按常理来 · 全 60 关', '谢谢你一路玩到这里', '下班快乐，周末见！'];

/** 第 60 关（大结局）：下班！——保存再合电脑、把大象请回冰箱、18:00 开门下班 */
class ClockOutLevel extends Level {
  private clockMs = CLOCK_MS;
  private six = false;
  private saved = false;
  private lid = { a: 0 };
  private lidDrag = false;
  private lidFrom = 0;
  private lidY = 0;
  private closed = false;
  private fridge = { open: 0 };
  private ele = { x: ELE_HOME.x, y: ELE_HOME.y, s: 0.5 };
  private eleIn = false;
  private eleDrag = false;
  private grab: Vec2 = { x: 0, y: 0 };
  private btn = { x: 250, y: 100 };
  private hops = 0;
  private leaving = false;
  private me = { x: 160, a: 1 };
  private ending = { k: 0, door: 0 };
  private t = 0;
  private bounces = 0;

  override update(dt: number): void {
    this.t += dt;
    if (!this.six) {
      this.clockMs -= dt;
      if (this.clockMs <= 0) {
        this.six = true;
        this.toast('18:00 了！');
      }
    }
  }

  private get ready(): boolean {
    return this.six && this.closed && this.eleIn;
  }

  private lidTop(): Vec2 {
    // a = 0 打开（竖着），1 = 合上（平躺）
    const ang = -Math.PI / 2 + this.lid.a * (Math.PI / 2 - 0.08);
    return { x: HINGE.x + Math.cos(ang) * LID, y: HINGE.y + Math.sin(ang) * LID };
  }

  override draw(g: G): void {
    const b = this.host.bounds;
    fillBounds(g, b, '#f3e9da');
    g.fillStyle = '#c9b08a';
    g.fillRect(b.x - 2, FLOOR, b.w + 4, b.y + b.h - FLOOR + 2);
    // 傍晚的窗
    roundRectPath(g, 120, 40, 110, 70, 6);
    paint(g, '#ffb86b');
    circlePath(g, 200, 96, 16);
    paint(g, '#ff6b3d', null);
    // 墙上的钟
    roundRectPath(g, 236, 40, 58, 30, 6);
    paint(g, C.ink, null);
    text(g, this.six ? '18:00' : '17:59', 265, 56, { size: 15, color: this.six ? '#7cf2a2' : '#ff6b6b' });
    text(g, '周五', 265, 82, { size: 12 });
    // 墙上挂着「别点我」（第 3/10/50 关）——结局时出现
    if (this.ending.k > 0) {
      g.save();
      g.globalAlpha = Math.min(1, this.ending.k * 2);
      roundRectPath(g, 120, 118, 50, 50, 6);
      paint(g, '#b98a56');
      drawBigButton(g, 145, 140, 18, '', 0, 0);
      g.restore();
    }
    // 冰箱（第 4 关那台）
    drawFridgeBody(g, FRIDGE);
    if (this.eleIn) drawElephant(g, FRIDGE_IN.x, FRIDGE_IN.y, 0.32);
    drawFridgeDoor(g, FRIDGE, this.fridge.open);
    // 门
    roundRectPath(g, DOOR.x, DOOR.y, DOOR.w, DOOR.h, 4);
    paint(g, '#3d4a63');
    if (this.ending.door > 0) {
      g.fillStyle = '#ffd86b';
      g.fillRect(DOOR.x + 4, DOOR.y + 4, (DOOR.w - 8) * this.ending.door, DOOR.h - 4);
      if (this.ending.door > 0.6) drawSheep(g, DOOR.x + 46, FLOOR - 40, 0.75 + Math.sin(this.t / 200) * 0.03);
    }
    g.save();
    g.translate(DOOR.x + DOOR.w, 0);
    g.scale(1 - this.ending.door * 0.9, 1);
    g.translate(-(DOOR.x + DOOR.w), 0);
    roundRectPath(g, DOOR.x, DOOR.y, DOOR.w, DOOR.h, 4);
    paint(g, this.ready ? '#7cd6a0' : '#8a5a35');
    circlePath(g, DOOR.x + 14, DOOR.y + 130, 5);
    paint(g, C.bg, C.ink, 2);
    g.restore();
    if (this.ready && !this.leaving) {
      g.save();
      g.globalAlpha = 0.4 + Math.sin(this.t / 200) * 0.3;
      roundRectPath(g, DOOR.x - 4, DOOR.y - 4, DOOR.w + 8, DOOR.h + 8, 6);
      paint(g, null, C.green, 5);
      g.restore();
    }
    // 堵门的大象
    if (!this.eleIn) drawElephant(g, this.ele.x, this.ele.y, this.ele.s);
    // 桌子 + 笔记本
    roundRectPath(g, DESK.x, DESK.y, DESK.w, DESK.h, 4);
    paint(g, '#b98a56');
    g.fillStyle = '#8a5a35';
    g.fillRect(DESK.x + 10, DESK.y + 12, 8, FLOOR - DESK.y - 12);
    g.fillRect(DESK.x + DESK.w - 18, DESK.y + 12, 8, FLOOR - DESK.y - 12);
    // 打工人
    if (!this.leaving || this.me.a > 0) {
      g.save();
      g.globalAlpha = this.me.a;
      drawPerson(g, this.me.x - (this.leaving ? 0 : 30), FLOOR, 0.62, {
        shirt: C.blue,
        tie: true,
        mood: this.ready || this.leaving ? 'happy' : 'neutral',
      });
      g.restore();
    }
    roundRectPath(g, HINGE.x - 30, DESK.y - 6, 60, 6, 2);
    paint(g, '#cfd6e0');
    if (this.closed) {
      // 合上的笔记本：一块薄板
      roundRectPath(g, HINGE.x - 30, DESK.y - 12, 60, 7, 3);
      paint(g, '#3d4a63');
    } else {
      // 屏幕绕铰链往下合：用屏幕上沿的位置画梯形
      const top = this.lidTop();
      const half = 28 * (1 - this.lid.a * 0.1);
      g.beginPath();
      g.moveTo(HINGE.x - 28, HINGE.y);
      g.lineTo(top.x - half - this.lid.a * 10, top.y);
      g.lineTo(top.x + half - this.lid.a * 10, top.y);
      g.lineTo(HINGE.x + 28, HINGE.y);
      g.closePath();
      paint(g, '#3d4a63');
    }
    if (this.lid.a < 0.2) {
      roundRectPath(g, SAVE.x, SAVE.y, SAVE.w, SAVE.h, 5);
      paint(g, this.saved ? C.green : C.white, C.ink, 2);
      text(g, this.saved ? '已保存' : '保存', SAVE.x + SAVE.w / 2, SAVE.y + 11, {
        size: 11,
        color: this.saved ? C.white : C.ink,
      });
    }
    // 会逃跑的「下班」按钮（第 5 关同款）
    if (!this.leaving) {
      roundRectPath(g, this.btn.x - 34, this.btn.y + 4, 68, 32, 10);
      paint(g, C.ink, null);
      roundRectPath(g, this.btn.x - 34, this.btn.y, 68, 32, 10);
      paint(g, C.green, C.ink, 3);
      text(g, '下班', this.btn.x, this.btn.y + 16, { size: 16, color: C.white });
    }
    // 片尾字幕
    if (this.ending.k > 0) {
      g.save();
      g.globalAlpha = Math.min(1, this.ending.k * 1.5);
      roundRectPath(g, 40, 180, 240, 92, 12);
      paint(g, 'rgba(27,26,23,0.82)', null);
      for (let i = 0; i < CREDITS.length; i++) {
        const k = clamp(this.ending.k * 3 - i, 0, 1);
        g.globalAlpha = k;
        text(g, CREDITS[i], 160, 202 + i * 26 - (1 - k) * 8, {
          size: i === 0 ? 17 : 14,
          color: i === 0 ? C.bg : C.white,
        });
      }
      g.restore();
    }
  }

  override pointerDown(p: Vec2): void {
    if (this.leaving) return;
    // 「下班」按钮：手指一靠近就跑
    if (pointInCircle(p, this.btn.x, this.btn.y + 16, FLEE_R)) {
      this.hops++;
      const r = this.host.random();
      // 只在窗户和钟附近的墙上跳，不挡电脑和门
      this.tweens.to(this.btn, { x: 130 + r * 150, y: 96 + ((r * 7) % 1) * 34 }, 180, Ease.outQuad);
      this.toast(this.hops === 1 ? '「下班」按钮跑了——还是第 5 关那个' : '按钮下班比你还积极');
      return;
    }
    if (!this.closed && this.lid.a < 0.2 && pointInRect(p, SAVE, 6)) {
      this.saved = true;
      this.toast('已保存');
      return;
    }
    const top = this.lidTop();
    if (!this.closed && pointInCircle(p, top.x, top.y, 30)) {
      this.lidDrag = true;
      this.lidFrom = this.lid.a;
      this.lidY = p.y;
      return;
    }
    if (!this.eleIn && pointInCircle(p, this.ele.x - 10, this.ele.y, 46)) {
      this.eleDrag = true;
      this.grab.x = p.x - this.ele.x;
      this.grab.y = p.y - this.ele.y;
      return;
    }
    if (
      pointInRect(p, FRIDGE, 4) ||
      (this.fridge.open > 0.5 && pointInRect(p, rect(FRIDGE.x + FRIDGE.w - 8, FRIDGE.y, 26, FRIDGE.h)))
    ) {
      this.tweens.to(this.fridge, { open: this.fridge.open < 0.5 ? 1 : 0 }, 300);
      return;
    }
    if (pointInRect(p, DOOR)) this.tryLeave();
  }

  override pointerMove(p: Vec2): void {
    if (this.lidDrag) {
      this.lid.a = clamp(this.lidFrom + (p.y - this.lidY) / 50, 0, 1);
      return;
    }
    if (!this.eleDrag) return;
    const b = this.host.bounds;
    this.ele.x = clamp(p.x - this.grab.x, b.x + 40, b.x + b.w - 40);
    this.ele.y = clamp(p.y - this.grab.y, b.y + 40, b.y + b.h - 20);
  }

  override pointerUp(p: Vec2): void {
    this.pointerMove(p);
    if (this.lidDrag) {
      this.lidDrag = false;
      if (this.lid.a < 0.7) {
        this.tweens.to(this.lid, { a: 0 }, 200);
        return;
      }
      if (!this.saved) {
        // 没保存：屏幕弹回来
        this.bounces++;
        this.toast('还没保存！电脑弹了回来');
        this.tweens.to(this.lid, { a: 0 }, 260, Ease.outBack);
        return;
      }
      this.closed = true;
      this.lid.a = 1;
      this.toast('合上电脑 ✓');
      return;
    }
    if (!this.eleDrag) return;
    this.eleDrag = false;
    if (pointInRect(this.ele, FRIDGE, 20)) {
      if (this.fridge.open < 0.5) {
        this.toast('冰箱门关着呢');
      } else {
        this.eleIn = true;
        this.toast('大象回冰箱了（第 4 关的老朋友）');
        return;
      }
    }
    this.tweens.to(this.ele, { x: ELE_HOME.x, y: ELE_HOME.y }, 300);
  }

  override pointerCancel(): void {
    if (this.lidDrag) this.tweens.to(this.lid, { a: this.closed ? 1 : 0 }, 200);
    if (this.eleDrag) this.tweens.to(this.ele, { x: ELE_HOME.x, y: ELE_HOME.y }, 300);
    this.lidDrag = false;
    this.eleDrag = false;
  }

  private tryLeave(): void {
    if (!this.eleIn) return this.toast('大象堵着门呢');
    if (!this.closed) return this.toast('电脑还没合上');
    if (!this.six) return this.toast('还没到 18:00……');
    this.leaving = true;
    this.me.x = 130;
    this.tweens.to(this.ending, { door: 1 }, 500);
    this.tweens.to(this.me, { x: DOOR.x + 40 }, 900, Ease.inOutQuad, () => this.tweens.to(this.me, { a: 0 }, 300));
    this.timers.after(700, () => this.tweens.to(this.ending, { k: 1 }, 1600));
    this.timers.after(2700, () => this.win('下班！周末愉快——60 关全部通关'));
  }

  override debugTargets(): Record<string, Vec2> {
    const top = this.lidTop();
    return {
      save: { x: SAVE.x + SAVE.w / 2, y: SAVE.y + SAVE.h / 2 },
      lid: top,
      lidDown: { x: top.x, y: top.y + 80 },
      fridge: { x: FRIDGE.x + 40, y: FRIDGE.y + 80 },
      fridgeIn: { x: FRIDGE.x + FRIDGE.w / 2, y: FRIDGE.y + 120 },
      elephant: { x: this.ele.x - 10, y: this.ele.y },
      door: { x: DOOR.x + DOOR.w / 2, y: DOOR.y + 60 },
      button: { x: this.btn.x, y: this.btn.y + 16 },
    };
  }

  override debugState(): Record<string, unknown> {
    return {
      six: this.six,
      saved: this.saved,
      closed: this.closed,
      eleIn: this.eleIn,
      fridgeOpen: this.fridge.open > 0.5,
      leaving: this.leaving,
      hops: this.hops,
      bounces: this.bounces,
    };
  }
}

export const level60: LevelDef = {
  id: 'clock-out',
  question: '下班！',
  hint: '先点「保存」再合上电脑；打开冰箱把大象请回去；18:00 点门',
  create: (host) => new ClockOutLevel(host),
};
