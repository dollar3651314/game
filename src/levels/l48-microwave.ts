import { C, circlePath, ellipsePath, paint, polyPath, roundRectPath, text, type G } from '../core/draw';
import { clamp, pointInCircle, pointInRect, rect, type Vec2 } from '../core/geom';
import { RotateTracker } from '../core/gesture';
import { Level, type LevelDef } from './level';
import { fillBounds } from './kit';

const OVEN = rect(170, 130, 210, 140);
const CAVITY = rect(OVEN.x + 14, OVEN.y + 16, 140, 108);
const KNOB = { x: OVEN.x + 184, y: OVEN.y + 92 };
const INSIDE = { x: CAVITY.x + CAVITY.w / 2, y: CAVITY.y + CAVITY.h - 22 };
const BOX_HOME = { x: 70, y: 340 };
const BOWL_HOME = { x: 186, y: 346 };
/** 旋钮要转过多少（弧度）才算定到 1 分钟 */
export const KNOB_TURN = Math.PI;
/** 加热演示时长（游戏里的「1 分钟」） */
export const HEAT_MS = 1200;

type Thing = 'box' | 'bowl';

function drawBox(g: G, x: number, y: number, rice: boolean): void {
  roundRectPath(g, x - 36, y - 26, 72, 30, 6);
  paint(g, '#cfd6e0');
  g.strokeStyle = '#9aa3ad';
  g.lineWidth = 2;
  g.beginPath();
  g.moveTo(x - 28, y - 18);
  g.lineTo(x + 28, y - 18);
  g.stroke();
  if (rice) {
    ellipsePath(g, x, y - 26, 30, 7);
    paint(g, C.white, C.ink, 2);
  }
}

function drawBowl(g: G, x: number, y: number, rice: boolean, hot: boolean): void {
  if (rice) {
    ellipsePath(g, x, y - 26, 30, 10);
    paint(g, C.white, C.ink, 2);
  }
  g.beginPath();
  g.moveTo(x - 36, y - 26);
  g.quadraticCurveTo(x - 32, y + 4, x, y + 4);
  g.quadraticCurveTo(x + 32, y + 4, x + 36, y - 26);
  g.closePath();
  paint(g, '#f4f8ff');
  g.strokeStyle = C.blue;
  g.lineWidth = 2;
  g.beginPath();
  g.moveTo(x - 30, y - 14);
  g.lineTo(x + 30, y - 14);
  g.stroke();
  if (hot) {
    g.strokeStyle = '#9aa3ad';
    g.lineWidth = 3;
    g.beginPath();
    for (const dx of [-10, 8]) {
      g.moveTo(x + dx, y - 40);
      g.quadraticCurveTo(x + dx + 8, y - 52, x + dx, y - 64);
    }
    g.stroke();
  }
}

/** 第 48 关：把饭热一热——不锈钢饭盒不能进微波炉；先倒进瓷碗，再放进去转旋钮 */
class MicrowaveLevel extends Level {
  private box = { x: BOX_HOME.x, y: BOX_HOME.y, rice: true };
  private bowl = { x: BOWL_HOME.x, y: BOWL_HOME.y, rice: false };
  private inside: Thing | null = null;
  private held: Thing | null = null;
  private grab: Vec2 = { x: 0, y: 0 };
  private knob = { a: 0 };
  private turning = false;
  private rot = new RotateTracker(KNOB.x, KNOB.y, 6);
  private turned = 0;
  private heating = false;
  private heatMs = 0;
  private sparks = false;
  private emptyTries = 0;
  private t = 0;

  override update(dt: number): void {
    this.t += dt;
    if (!this.heating || this.finished) return;
    this.heatMs += dt;
    if (this.heatMs >= HEAT_MS) this.win('叮！瓷碗加热——安全又好吃');
  }

  override draw(g: G): void {
    const b = this.host.bounds;
    fillBounds(g, b, '#f6ead8');
    g.fillStyle = '#e8d3b5';
    g.fillRect(b.x - 2, 290, b.w + 4, b.y + b.h - 288);
    // 微波炉
    roundRectPath(g, OVEN.x, OVEN.y, OVEN.w, OVEN.h, 12);
    paint(g, '#e8edf2');
    g.fillStyle = this.heating ? '#fff3a0' : '#3d4a63';
    g.fillRect(CAVITY.x, CAVITY.y, CAVITY.w, CAVITY.h);
    if (this.inside === 'box') drawBox(g, INSIDE.x, INSIDE.y + 14, this.box.rice);
    if (this.inside === 'bowl') drawBowl(g, INSIDE.x, INSIDE.y + 14, this.bowl.rice, this.heating && this.heatMs > 600);
    // 门：没加热时开着（画在左侧），加热时关上（半透明）
    if (this.heating) {
      g.save();
      g.globalAlpha = 0.35;
      g.fillStyle = '#2c2f36';
      g.fillRect(CAVITY.x, CAVITY.y, CAVITY.w, CAVITY.h);
      g.restore();
      roundRectPath(g, CAVITY.x - 4, CAVITY.y - 4, CAVITY.w + 8, CAVITY.h + 8, 6);
      paint(g, null, C.ink, 3);
    } else {
      polyPath(g, [
        [OVEN.x, OVEN.y + 6],
        [OVEN.x - 40, OVEN.y + 20],
        [OVEN.x - 40, OVEN.y + OVEN.h - 20],
        [OVEN.x, OVEN.y + OVEN.h - 6],
      ]);
      paint(g, '#cfd6e0');
    }
    // 小火花（只画小火花警示）
    if (this.sparks) {
      for (let i = 0; i < 4; i++) {
        const a = this.t / 60 + i * 1.6;
        const x = INSIDE.x + Math.cos(a) * 30;
        const y = INSIDE.y - 10 + Math.sin(a) * 14;
        polyPath(g, [
          [x, y - 7],
          [x + 3, y],
          [x, y + 7],
          [x - 3, y],
        ]);
        paint(g, '#ffd86b', '#ff6b3d', 1.5);
      }
    }
    // 面板：时间 + 旋钮
    roundRectPath(g, KNOB.x - 20, OVEN.y + 22, 40, 26, 4);
    paint(g, C.ink, null);
    text(g, this.heating ? '1:00' : this.turned > 0 ? '0:30' : '0:00', KNOB.x, OVEN.y + 36, {
      size: 13,
      color: '#7cf2a2',
    });
    circlePath(g, KNOB.x, KNOB.y, 18);
    paint(g, C.white);
    g.save();
    g.translate(KNOB.x, KNOB.y);
    g.rotate(this.knob.a);
    g.beginPath();
    g.moveTo(0, 0);
    g.lineTo(0, -16);
    paint(g, null, C.pink, 4);
    g.restore();
    // 桌上的东西
    if (this.inside !== 'box') drawBox(g, this.box.x, this.box.y, this.box.rice);
    if (this.inside !== 'bowl') drawBowl(g, this.bowl.x, this.bowl.y, this.bowl.rice, false);
    text(g, '不锈钢', BOX_HOME.x, BOX_HOME.y + 18, { size: 12, weight: 'normal' });
    text(g, '瓷碗', BOWL_HOME.x, BOWL_HOME.y + 18, { size: 12, weight: 'normal' });
  }

  private posOf(t: Thing): Vec2 {
    return t === 'box' ? this.box : this.bowl;
  }

  private hitThing(p: Vec2, t: Thing): boolean {
    const o = this.inside === t ? INSIDE : this.posOf(t);
    return pointInRect(p, rect(o.x - 40, o.y - 40, 80, 50));
  }

  override pointerDown(p: Vec2): void {
    if (this.heating || this.finished) return;
    if (pointInCircle(p, KNOB.x, KNOB.y, 34)) {
      this.turning = true;
      this.rot.down(p);
      return;
    }
    for (const t of THINGS) {
      if (!this.hitThing(p, t)) continue;
      this.held = t;
      const o = this.posOf(t);
      if (this.inside === t) {
        this.inside = null;
        o.x = INSIDE.x;
        o.y = INSIDE.y + 14;
      }
      this.grab.x = p.x - o.x;
      this.grab.y = p.y - o.y;
      return;
    }
  }

  override pointerMove(p: Vec2): void {
    if (this.turning) {
      // 只能顺时针拧
      this.knob.a = Math.max(0, this.knob.a + this.rot.move(p));
      if (this.knob.a >= KNOB_TURN) this.start();
      return;
    }
    if (!this.held) return;
    const b = this.host.bounds;
    const o = this.posOf(this.held);
    o.x = clamp(p.x - this.grab.x, b.x + 40, b.x + b.w - 40);
    o.y = clamp(p.y - this.grab.y, b.y + 40, b.y + b.h - 10);
  }

  private start(): void {
    this.turning = false;
    this.rot.up();
    this.turned++;
    // 安全检查看实际位置：不锈钢饭盒只要在炉腔里就打火花
    if (this.inside === 'box' || pointInRect(this.box, CAVITY, 10)) {
      this.sparks = true;
      this.host.vibrate();
      this.fail('冒火花了！金属（不锈钢）不能进微波炉', 1600);
      return;
    }
    if (this.inside !== 'bowl' || !this.bowl.rice) {
      this.knob.a = 0;
      this.toast(this.inside === 'bowl' ? '空碗热什么呀' : '里面是空的');
      this.emptyTries++;
      return;
    }
    this.heating = true;
  }

  override pointerUp(p: Vec2): void {
    if (this.turning) {
      this.turning = false;
      this.rot.up();
      if (this.knob.a > 0 && !this.heating && !this.finished) {
        this.toast('再多拧一点（拧到 1 分钟）');
        this.tweens.to(this.knob, { a: 0 }, 250);
      }
      return;
    }
    const h = this.held;
    if (!h) return;
    this.pointerMove(p);
    this.held = null;
    const o = this.posOf(h);
    if (pointInRect(o, CAVITY, 20)) {
      // 一次只能放一样：里面已经有别的东西就放不进去
      if (this.inside && this.inside !== h) {
        this.toast('微波炉里已经有东西了，一次放一样');
        const home = h === 'box' ? BOX_HOME : BOWL_HOME;
        this.tweens.to(o, { x: home.x, y: home.y }, 250);
        return;
      }
      this.inside = h;
      if (h === 'box') this.toast('放进去了……');
      return;
    }
    if (h === 'box' && this.box.rice && pointInCircle(o, this.bowl.x, this.bowl.y - 20, 50)) {
      this.box.rice = false;
      this.bowl.rice = true;
      this.toast('饭倒进瓷碗了');
    }
    const home = h === 'box' ? BOX_HOME : BOWL_HOME;
    this.tweens.to(o, { x: home.x, y: home.y }, 250);
  }

  override pointerCancel(): void {
    this.turning = false;
    if (this.held) {
      const o = this.posOf(this.held);
      const home = this.held === 'box' ? BOX_HOME : BOWL_HOME;
      this.tweens.to(o, { x: home.x, y: home.y }, 250);
    }
    this.held = null;
  }

  override debugTargets(): Record<string, Vec2> {
    const r = 24;
    return {
      box: this.inside === 'box' ? { x: INSIDE.x, y: INSIDE.y - 10 } : { x: this.box.x, y: this.box.y - 14 },
      bowl: this.inside === 'bowl' ? { x: INSIDE.x, y: INSIDE.y - 10 } : { x: this.bowl.x, y: this.bowl.y - 14 },
      oven: { x: INSIDE.x, y: INSIDE.y },
      knob: { ...KNOB },
      // 顺时针拧旋钮：上 → 右 → 下 → 左
      knobA: { x: KNOB.x, y: KNOB.y - r },
      knobB: { x: KNOB.x + r, y: KNOB.y },
      knobC: { x: KNOB.x, y: KNOB.y + r },
      knobD: { x: KNOB.x - r, y: KNOB.y },
    };
  }

  override debugState(): Record<string, unknown> {
    return {
      inside: this.inside,
      bowlRice: this.bowl.rice,
      heating: this.heating,
      knob: this.knob.a,
      emptyTries: this.emptyTries,
    };
  }
}

const THINGS: readonly Thing[] = ['box', 'bowl'];

export const level48: LevelDef = {
  id: 'microwave',
  question: '把饭热一热',
  hint: '不锈钢饭盒不能进微波炉——先把饭倒进瓷碗',
  create: (host) => new MicrowaveLevel(host),
};
