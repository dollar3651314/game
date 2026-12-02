import { C, circlePath, ellipsePath, paint, polyPath, roundRectPath, text, type G } from '../core/draw';
import { clamp, pointInCircle, pointInRect, rect, type Vec2 } from '../core/geom';
import { Level, type LevelDef } from './level';
import { fillBounds } from './kit';
import { drawFridgeBody, drawFridgeDoor } from './sprites';

const PAN = { x: 190, y: 270 };
const KNOB = { x: 190, y: 352 };
/** 按住旋钮这么久才点着火 */
export const IGNITE_MS = 900;
/** 翻炒时长 */
export const FRY_MS = 1200;
const FRIDGE = rect(316, 96, 76, 210);
type Item = 'oil' | 'egg' | 'fresh' | 'leftover';
const HOMES: Record<Item, Vec2> = {
  oil: { x: 34, y: 180 },
  egg: { x: 84, y: 196 },
  fresh: { x: 52, y: 262 },
  leftover: { x: FRIDGE.x + FRIDGE.w / 2, y: FRIDGE.y + 160 },
};

/** 第 58 关：做一份蛋炒饭——点火 → 倒油 → 打蛋 → 用冰箱里的隔夜饭 → 关火出锅（只有安全做法能过） */
class FriedRiceLevel extends Level {
  private flame = false;
  private igniting = false;
  private igniteMs = 0;
  private knobDown = false;
  private wasOn = false;
  private oil = false;
  private egg = false;
  private frying = false;
  private fryMs = 0;
  private done = false;
  private fridgeOpen = { k: 0 };
  private pos: Record<Item, Vec2> = {
    oil: { ...HOMES.oil },
    egg: { ...HOMES.egg },
    fresh: { ...HOMES.fresh },
    leftover: { ...HOMES.leftover },
  };
  private used = new Set<Item>();
  private held: Item | null = null;
  private grab: Vec2 = { x: 0, y: 0 };
  private noFlame = 0;
  private gasCut = 0;
  private t = 0;

  override update(dt: number): void {
    this.t += dt;
    if (this.igniting) {
      this.igniteMs += dt;
      if (this.igniteMs >= IGNITE_MS) {
        this.igniting = false;
        this.flame = true;
        this.toast('点着了');
      }
    }
    if (this.frying) {
      // 翻炒过程中火被关掉就停下
      if (!this.flame) return;
      this.fryMs += dt;
      if (this.fryMs >= FRY_MS) {
        this.frying = false;
        this.done = true;
        this.toast('粒粒分明！关火出锅');
      }
    }
  }

  override draw(g: G): void {
    const b = this.host.bounds;
    fillBounds(g, b, '#f1ece2');
    // 台面
    g.fillStyle = '#cfd6e0';
    g.fillRect(b.x - 2, 300, b.w + 4, b.y + b.h - 298);
    roundRectPath(g, 0, 210, 120, 12, 4);
    paint(g, '#b98a56');
    // 冰箱
    drawFridgeBody(g, FRIDGE);
    if (this.fridgeOpen.k > 0.5 && !this.used.has('leftover') && this.held !== 'leftover') this.drawItem(g, 'leftover');
    drawFridgeDoor(g, FRIDGE, this.fridgeOpen.k);
    // 灶台 + 卡通小火苗
    roundRectPath(g, 110, 296, 160, 40, 8);
    paint(g, '#3d4a63');
    if (this.flame) {
      for (let i = 0; i < 5; i++) {
        const x = PAN.x - 32 + i * 16;
        const h = 10 + Math.sin(this.t / 80 + i) * 3;
        polyPath(g, [
          [x - 5, 298],
          [x, 298 - h],
          [x + 5, 298],
        ]);
        paint(g, '#5fb3e6', null);
      }
    }
    // 锅
    ellipsePath(g, PAN.x, PAN.y, 64, 22);
    paint(g, '#2c2f36');
    g.beginPath();
    g.moveTo(PAN.x + 60, PAN.y - 4);
    g.lineTo(PAN.x + 120, PAN.y - 14);
    paint(g, null, C.ink, 8);
    if (this.oil) {
      ellipsePath(g, PAN.x, PAN.y - 2, 48, 14);
      paint(g, 'rgba(255,216,107,0.6)', null);
    }
    if (this.egg) {
      ellipsePath(g, PAN.x - 14, PAN.y - 4, 18, 9);
      paint(g, C.white, null);
      circlePath(g, PAN.x - 14, PAN.y - 4, 5);
      paint(g, '#ffb020', null);
    }
    if (this.frying || this.done) {
      for (let i = 0; i < 26; i++) {
        const x = PAN.x - 40 + ((i * 37) % 80) + (this.frying ? Math.sin(this.t / 60 + i) * 2 : 0);
        const y = PAN.y - 10 + ((i * 17) % 16);
        g.fillStyle = i % 4 === 0 ? '#ffb020' : '#fff6e0';
        g.fillRect(x, y, 4, 3);
      }
    }
    // 旋钮（按住点火，点一下关火）
    circlePath(g, KNOB.x, KNOB.y, 18);
    paint(g, this.flame ? C.pink : C.white);
    g.save();
    g.translate(KNOB.x, KNOB.y);
    g.rotate(this.flame || this.igniting ? -1.2 : 0);
    g.fillStyle = C.ink;
    g.fillRect(-3, -16, 6, 16);
    g.restore();
    text(g, this.flame ? '关火' : '按住点火', KNOB.x, KNOB.y + 30, { size: 12 });
    if (this.igniting) {
      g.beginPath();
      g.arc(KNOB.x, KNOB.y, 24, -Math.PI / 2, -Math.PI / 2 + (Math.PI * 2 * this.igniteMs) / IGNITE_MS);
      paint(g, null, C.green, 4);
    }
    // 台面上的食材
    for (const it of ITEMS) {
      if (it === 'leftover' || this.used.has(it)) continue;
      this.drawItem(g, it);
    }
    if (this.held === 'leftover') this.drawItem(g, 'leftover');
  }

  private drawItem(g: G, it: Item): void {
    const p = this.pos[it];
    if (it === 'oil') {
      roundRectPath(g, p.x - 10, p.y - 40, 20, 40, 5);
      paint(g, 'rgba(255,216,107,0.9)');
      text(g, '油', p.x, p.y - 18, { size: 11 });
    } else if (it === 'egg') {
      ellipsePath(g, p.x, p.y - 12, 12, 15);
      paint(g, '#fff6e0');
    } else {
      g.beginPath();
      g.moveTo(p.x - 26, p.y - 20);
      g.quadraticCurveTo(p.x - 22, p.y + 2, p.x, p.y + 2);
      g.quadraticCurveTo(p.x + 22, p.y + 2, p.x + 26, p.y - 20);
      g.closePath();
      paint(g, it === 'fresh' ? C.white : '#dfe6ee');
      ellipsePath(g, p.x, p.y - 22, 22, 7);
      paint(g, C.white, C.ink, 2);
      if (it === 'fresh') {
        g.strokeStyle = '#9aa3ad';
        g.lineWidth = 2.5;
        g.beginPath();
        g.moveTo(p.x - 6, p.y - 30);
        g.quadraticCurveTo(p.x, p.y - 40, p.x - 6, p.y - 50);
        g.stroke();
      }
      text(g, it === 'fresh' ? '新米饭' : '隔夜饭', p.x, p.y + 14, { size: 11 });
    }
  }

  private hitItem(p: Vec2): Item | null {
    for (const it of ITEMS) {
      if (this.used.has(it)) continue;
      if (it === 'leftover' && this.fridgeOpen.k < 0.5) continue;
      const q = this.pos[it];
      if (pointInRect(p, rect(q.x - 28, q.y - 46, 56, 62))) return it;
    }
    return null;
  }

  override pointerDown(p: Vec2): void {
    if (this.finished) return;
    if (pointInCircle(p, KNOB.x, KNOB.y, 30)) {
      this.knobDown = true;
      this.wasOn = this.flame;
      if (!this.flame) {
        this.igniting = true;
        this.igniteMs = 0;
      }
      return;
    }
    const it = this.hitItem(p);
    if (it) {
      this.held = it;
      this.grab.x = p.x - this.pos[it].x;
      this.grab.y = p.y - this.pos[it].y;
      return;
    }
    if (
      pointInRect(p, FRIDGE, 6) ||
      (this.fridgeOpen.k > 0.5 && pointInRect(p, rect(FRIDGE.x + FRIDGE.w - 10, FRIDGE.y, 30, FRIDGE.h)))
    ) {
      this.tweens.to(this.fridgeOpen, { k: this.fridgeOpen.k < 0.5 ? 1 : 0 }, 300);
    }
  }

  override pointerMove(p: Vec2): void {
    if (!this.held) return;
    const b = this.host.bounds;
    const q = this.pos[this.held];
    q.x = clamp(p.x - this.grab.x, b.x + 20, b.x + b.w - 20);
    q.y = clamp(p.y - this.grab.y, b.y + 50, b.y + b.h - 10);
  }

  override pointerUp(p: Vec2): void {
    if (this.knobDown) {
      this.knobDown = false;
      if (this.igniting) {
        // 没按够就松手：没点着，燃气随即关闭
        this.igniting = false;
        this.gasCut++;
        this.toast('没点着，已关闭燃气——按住久一点');
        return;
      }
      // 这次按下时火本来就开着，才算「关火」（刚点着的那一下松手不关）
      if (this.wasOn && this.flame && pointInCircle(p, KNOB.x, KNOB.y, 30)) this.turnOff();
      return;
    }
    const it = this.held;
    if (!it) return;
    this.pointerMove(p);
    this.held = null;
    if (pointInCircle(this.pos[it], PAN.x, PAN.y, 70)) this.add(it);
    else this.home(it);
  }

  private home(it: Item): void {
    this.tweens.to(this.pos[it], { x: HOMES[it].x, y: HOMES[it].y }, 250);
  }

  private add(it: Item): void {
    // 每一步都在决定的这一刻检查：火开着、顺序对
    if (!this.flame) {
      this.noFlame++;
      this.toast('先点火');
      return this.home(it);
    }
    if (it === 'oil') {
      this.oil = true;
      this.used.add(it);
      return;
    }
    if (!this.oil) {
      this.toast('先倒油');
      return this.home(it);
    }
    if (it === 'egg') {
      this.egg = true;
      this.used.add(it);
      return;
    }
    if (!this.egg) {
      this.toast('先打个蛋');
      return this.home(it);
    }
    if (it === 'fresh') {
      this.used.add(it);
      this.fail('新米饭水分大，糊成一坨了——试试冰箱里的隔夜饭', 1600);
      return;
    }
    this.used.add(it);
    this.frying = true;
    this.fryMs = 0;
    this.toast('翻炒中……');
  }

  private turnOff(): void {
    this.flame = false;
    if (this.done) {
      this.toast('关火，出锅');
      this.timers.after(500, () => this.win('隔夜饭炒饭，粒粒分明——关火出锅'));
    } else this.toast('关火了');
  }

  override pointerCancel(): void {
    if (this.igniting) {
      this.igniting = false;
      this.gasCut++;
    }
    this.knobDown = false;
    if (this.held) this.home(this.held);
    this.held = null;
  }

  override debugTargets(): Record<string, Vec2> {
    const t: Record<string, Vec2> = {
      knob: { ...KNOB },
      pan: { x: PAN.x, y: PAN.y - 10 },
      fridge: { x: FRIDGE.x + 30, y: FRIDGE.y + 60 },
    };
    for (const it of ITEMS) if (!this.used.has(it)) t[it] = { x: this.pos[it].x, y: this.pos[it].y - 20 };
    return t;
  }

  override debugState(): Record<string, unknown> {
    return {
      flame: this.flame,
      oil: this.oil,
      egg: this.egg,
      frying: this.frying,
      done: this.done,
      fridge: this.fridgeOpen.k > 0.5,
      noFlame: this.noFlame,
      gasCut: this.gasCut,
    };
  }
}

const ITEMS: readonly Item[] = ['oil', 'egg', 'fresh', 'leftover'];

export const level58: LevelDef = {
  id: 'fried-rice',
  question: '做一份蛋炒饭',
  hint: '按住旋钮点火 → 倒油 → 打蛋 → 冰箱里的隔夜饭 → 炒好关火',
  create: (host) => new FriedRiceLevel(host),
};
