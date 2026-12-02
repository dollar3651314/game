import { circlePath, paint, roundRectPath, type G } from '../core/draw';
import { clamp, pointInCircle, pointInRect, rect, type Vec2 } from '../core/geom';
import { Level, type LevelDef } from './level';
import { drawSheep, fillBounds } from './kit';

const PEN = rect(70, 120, 250, 190);
/** 明显的缺口（右侧围栏）和灌木后面的洞（左下角） */
const GAP1 = { x: PEN.x + PEN.w, y: 200 };
const GAP2 = { x: PEN.x + 46, y: PEN.y + PEN.h };
const BUSH_HOME = { x: GAP2.x, y: GAP2.y + 4 };
const PLANK_HOMES = [
  { x: 330, y: 362 },
  { x: 330, y: 386 },
];
/** 每隔多久溜出去一只 */
export const ESCAPE_MS = 1800;
const SHEEP = 6;

type Held = { kind: 'plank'; i: number } | { kind: 'bush' } | null;

/** 第 46 关：别让羊再跑掉了——补上明显的缺口还不够，灌木后面还有个洞（第 1 关同款灌木） */
class SheepPenLevel extends Level {
  private planks = PLANK_HOMES.map((h) => ({ x: h.x, y: h.y, on: 0 as 0 | 1 | 2 }));
  private bush = { x: BUSH_HOME.x, y: BUSH_HOME.y };
  private bushMoved = false;
  private escaped = 0;
  private timer = ESCAPE_MS;
  private held: Held = null;
  private grab: Vec2 = { x: 0, y: 0 };
  private runner = { k: 0, hole: 0 };

  private get gap1Open(): boolean {
    return !this.planks.some((p) => p.on === 1);
  }

  private get gap2Open(): boolean {
    return !this.planks.some((p) => p.on === 2);
  }

  override update(dt: number): void {
    if (this.finished) return;
    if (!this.gap1Open && !this.gap2Open) return;
    this.timer -= dt;
    if (this.timer > 0) return;
    this.timer = ESCAPE_MS;
    // 有缺口就溜一只：先走明显的缺口，补上后走灌木后面的洞
    const hole = this.gap1Open ? 1 : 2;
    this.escaped++;
    this.runner.hole = hole;
    this.runner.k = 0;
    this.tweens.to(this.runner, { k: 1 }, 700);
    if (hole === 2 && this.escaped >= 1 && !this.bushMoved) this.toast('咩～又溜了一只？从哪儿出去的？');
    if (this.escaped >= SHEEP) this.fail('羊全跑光了……', 1400);
  }

  override draw(g: G): void {
    const b = this.host.bounds;
    fillBounds(g, b, '#bfe7ff');
    g.fillStyle = '#6cc46a';
    g.fillRect(b.x - 2, 90, b.w + 4, b.y + b.h - 88);
    // 围栏（留出两个洞）
    g.strokeStyle = '#8a5a35';
    g.lineWidth = 8;
    g.beginPath();
    g.moveTo(PEN.x, PEN.y);
    g.lineTo(PEN.x + PEN.w, PEN.y);
    g.lineTo(GAP1.x, GAP1.y - 24);
    g.moveTo(GAP1.x, GAP1.y + 24);
    g.lineTo(PEN.x + PEN.w, PEN.y + PEN.h);
    g.lineTo(GAP2.x + 22, GAP2.y);
    g.moveTo(GAP2.x - 22, GAP2.y);
    g.lineTo(PEN.x, PEN.y + PEN.h);
    g.lineTo(PEN.x, PEN.y);
    g.stroke();
    // 圈里的羊
    const inside = SHEEP - this.escaped;
    for (let i = 0; i < inside; i++) drawSheep(g, PEN.x + 60 + (i % 3) * 64, PEN.y + 60 + Math.floor(i / 3) * 70, 0.7);
    // 正在溜出去的那只
    if (this.runner.k > 0 && this.runner.k < 1) {
      const h = this.runner.hole === 1 ? GAP1 : GAP2;
      const dx = this.runner.hole === 1 ? 60 : 0;
      const dy = this.runner.hole === 1 ? 0 : 60;
      drawSheep(g, h.x + dx * this.runner.k, h.y + dy * this.runner.k, 0.6);
    }
    // 跑出去的羊在外面吃草
    for (let i = 0; i < this.escaped; i++) drawSheep(g, 350 + (i % 2) * 30 - 20, 140 + i * 30, 0.4);
    // 木板
    for (const p of this.planks) {
      g.save();
      g.translate(p.x, p.y);
      if (p.on === 1) g.rotate(Math.PI / 2);
      roundRectPath(g, -30, -7, 60, 14, 3);
      paint(g, '#d9a066');
      g.restore();
    }
    // 灌木（第 1 关同款）
    for (const [dx, dy, r] of BUSH) {
      circlePath(g, this.bush.x + dx, this.bush.y + dy, r);
      paint(g, '#2f9a4c');
    }
  }

  override pointerDown(p: Vec2): void {
    for (let i = 0; i < this.planks.length; i++) {
      const q = this.planks[i];
      if (q.on === 0 && pointInRect(p, rect(q.x - 36, q.y - 14, 72, 28))) {
        this.held = { kind: 'plank', i };
        this.grab.x = p.x - q.x;
        this.grab.y = p.y - q.y;
        return;
      }
    }
    if (!this.bushMoved && pointInCircle(p, this.bush.x, this.bush.y, 44)) {
      this.held = { kind: 'bush' };
      this.grab.x = p.x - this.bush.x;
      this.grab.y = p.y - this.bush.y;
    }
  }

  override pointerMove(p: Vec2): void {
    if (!this.held) return;
    const b = this.host.bounds;
    const o = this.held.kind === 'bush' ? this.bush : this.planks[this.held.i];
    o.x = clamp(p.x - this.grab.x, b.x + 30, b.x + b.w - 30);
    o.y = clamp(p.y - this.grab.y, b.y + 20, b.y + b.h - 14);
  }

  override pointerUp(p: Vec2): void {
    const h = this.held;
    if (!h) return;
    this.pointerMove(p);
    this.held = null;
    if (h.kind === 'bush') {
      if (Math.hypot(this.bush.x - BUSH_HOME.x, this.bush.y - BUSH_HOME.y) > 40) {
        this.bushMoved = true;
        this.toast('灌木后面还有个洞！');
      } else {
        this.bush.x = BUSH_HOME.x;
        this.bush.y = BUSH_HOME.y;
      }
      return;
    }
    const q = this.planks[h.i];
    if (this.gap1Open && pointInCircle(q, GAP1.x, GAP1.y, 40)) {
      q.on = 1;
      q.x = GAP1.x;
      q.y = GAP1.y;
      if (this.gap2Open) this.toast('补上了……咦，羊还在跑？');
    } else if (this.gap2Open && pointInCircle(q, GAP2.x, GAP2.y, 40)) {
      if (!this.bushMoved) {
        this.toast('灌木挡着呢');
      } else {
        q.on = 2;
        q.x = GAP2.x;
        q.y = GAP2.y;
      }
    }
    if (q.on === 0) {
      q.x = PLANK_HOMES[h.i].x;
      q.y = PLANK_HOMES[h.i].y;
    }
    if (!this.gap1Open && !this.gap2Open) this.win('亡羊补牢，两个洞都补上了');
  }

  override pointerCancel(): void {
    this.held = null;
  }

  override debugTargets(): Record<string, Vec2> {
    const t: Record<string, Vec2> = {
      gap1: { ...GAP1 },
      gap2: { ...GAP2 },
      bush: { ...this.bush },
      bushAway: { x: GAP2.x - 40, y: GAP2.y + 70 },
    };
    const free = this.planks.find((q) => q.on === 0);
    if (free) t.plank = { x: free.x, y: free.y };
    return t;
  }

  override debugState(): Record<string, unknown> {
    return { escaped: this.escaped, gap1Open: this.gap1Open, gap2Open: this.gap2Open, bushMoved: this.bushMoved };
  }
}

const BUSH: readonly (readonly [number, number, number])[] = [
  [-24, 0, 26],
  [10, -8, 30],
  [30, 8, 22],
];

export const level46: LevelDef = {
  id: 'sheep-pen',
  question: '别让羊再跑掉了',
  hint: '还记得第 1 关的灌木吗？挪开它看看后面',
  create: (host) => new SheepPenLevel(host),
};
