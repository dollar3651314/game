import { C, circlePath, paint, polyPath, roundRectPath, text, type G } from '../core/draw';
import { clamp, pointInCircle, pointInRect, rect, type Vec2 } from '../core/geom';
import { Level, type LevelDef } from './level';
import { fillBounds } from './kit';
import { drawHead } from './sprites';

const PIVOT = { x: 200, y: 296 };
const HALF = 160;
const ADULT_W = 3;
const KID_W = 1;
const KID_D = 150;
const ADULT_D0 = 150;
/** 力矩差在这个范围内松手就吸附到平衡 */
const SNAP = 45;
const TOYS = [
  { label: '球', w: 0.25, home: { x: 300, y: 376 }, color: C.pink },
  { label: '熊', w: 0.35, home: { x: 352, y: 372 }, color: '#c98a4a' },
];

/** 坐着的人：(x, y) 为屁股位置，s 缩放 */
function drawSitter(
  g: G,
  x: number,
  y: number,
  s: number,
  shirt: string,
  mood: 'happy' | 'surprised' | 'neutral',
): void {
  g.save();
  g.translate(x, y);
  g.scale(s, s);
  roundRectPath(g, -20, -62, 40, 58, 14);
  paint(g, shirt);
  g.beginPath();
  g.moveTo(-4, -6);
  g.lineTo(16, 4);
  g.lineTo(16, 30);
  paint(g, null, C.ink, 12);
  paint(g, null, '#3d4a63', 7);
  drawHead(g, 0, -84, 0.95, { mood });
  g.restore();
}

/** 第 33 关：让跷跷板平起来——给小孩那头加东西不够，把大人往支点挪 */
class SeesawLevel extends Level {
  private adultD = ADULT_D0;
  private toysOn = TOYS.map(() => false);
  private toyPos = TOYS.map((t) => ({ x: t.home.x, y: t.home.y }));
  private tilt = { a: 0 };
  private held: number | 'adult' | null = null;
  private balanced = false;
  private grabD = 0;

  /** 小孩一侧的力矩（小孩 + 放上去的玩具） */
  private rightTorque(): number {
    let right = KID_W * KID_D;
    for (let i = 0; i < TOYS.length; i++) if (this.toysOn[i]) right += TOYS[i].w * (KID_D - 18);
    return right;
  }

  /** 正 = 大人那头重 */
  private torque(): number {
    return ADULT_W * this.adultD - this.rightTorque();
  }

  /** 平衡时大人应坐的位置（离支点） */
  private balanceD(): number {
    return this.rightTorque() / ADULT_W;
  }

  override setup(): void {
    this.tilt.a = this.targetTilt();
  }

  private targetTilt(): number {
    return clamp(this.torque() / 600, -0.22, 0.22);
  }

  override update(dt: number): void {
    const t = this.targetTilt();
    this.tilt.a += (t - this.tilt.a) * Math.min(1, dt / 120);
  }

  /** 板上距支点 d（左为正）处的坐标 */
  private onPlank(d: number, up = 0): Vec2 {
    const a = this.tilt.a;
    return {
      x: PIVOT.x - Math.cos(a) * d + Math.sin(a) * up,
      y: PIVOT.y + Math.sin(a) * d - Math.cos(a) * up,
    };
  }

  override draw(g: G): void {
    const b = this.host.bounds;
    fillBounds(g, b, '#d8f0ff');
    g.fillStyle = '#9ed27a';
    g.fillRect(b.x - 2, 330, b.w + 4, b.y + b.h - 328);
    polyPath(g, [
      [PIVOT.x, PIVOT.y],
      [PIVOT.x - 26, 336],
      [PIVOT.x + 26, 336],
    ]);
    paint(g, '#b98a56');
    g.save();
    g.translate(PIVOT.x, PIVOT.y);
    g.rotate(-this.tilt.a);
    roundRectPath(g, -HALF - 10, -8, HALF * 2 + 20, 14, 6);
    paint(g, '#e05a47');
    g.restore();
    const ad = this.onPlank(this.adultD, 4);
    drawSitter(g, ad.x, ad.y, 1.1, C.blue, this.balanced ? 'happy' : 'neutral');
    const kd = this.onPlank(-KID_D, 4);
    drawSitter(g, kd.x, kd.y, 0.7, C.bg, this.balanced ? 'happy' : 'surprised');
    for (let i = 0; i < TOYS.length; i++) {
      const t = TOYS[i];
      const p = this.toysOn[i] ? this.onPlank(-(KID_D - 18) - i * 16, 12) : this.toyPos[i];
      circlePath(g, p.x, p.y, 12);
      paint(g, t.color, C.ink, 3);
      text(g, t.label, p.x, p.y + 1, { size: 11, color: C.white });
    }
    if (this.balanced) text(g, '平了！', 200, 120, { size: 30, color: C.white, outline: { color: C.ink, width: 6 } });
  }

  override pointerDown(p: Vec2): void {
    if (this.balanced) return;
    const ad = this.onPlank(this.adultD, 40);
    if (pointInRect(p, rect(ad.x - 34, ad.y - 70, 68, 110))) {
      this.held = 'adult';
      // 记住抓取偏移：点一下不会让人跳位
      this.grabD = PIVOT.x - p.x - this.adultD;
      return;
    }
    for (let i = 0; i < TOYS.length; i++) {
      if (!this.toysOn[i] && pointInCircle(p, this.toyPos[i].x, this.toyPos[i].y, 26)) {
        this.held = i;
        return;
      }
    }
  }

  override pointerMove(p: Vec2): void {
    if (this.held === null) return;
    if (this.held === 'adult') {
      this.adultD = clamp(PIVOT.x - p.x - this.grabD, 24, HALF);
      return;
    }
    this.toyPos[this.held].x = p.x;
    this.toyPos[this.held].y = p.y;
  }

  override pointerUp(p: Vec2): void {
    const h = this.held;
    if (h === null) return;
    this.pointerMove(p);
    this.held = null;
    if (h === 'adult') {
      if (Math.abs(this.torque()) <= SNAP) {
        this.adultD = this.balanceD();
        this.balanced = true;
        this.timers.after(700, () => this.win('大人往中间坐，一下就平了——杠杆原理'));
      } else if (this.torque() > 0) this.toast('还是太重，再往中间挪');
      else this.toast('挪过头了，小朋友那边沉下去了');
      return;
    }
    // 玩具放到小孩那一侧
    if (p.x > PIVOT.x + 40 && p.y < 330) {
      this.toysOn[h] = true;
      if (this.torque() > SNAP) this.toast('加上也没用，还差得远');
    } else {
      this.toyPos[h].x = TOYS[h].home.x;
      this.toyPos[h].y = TOYS[h].home.y;
    }
  }

  override pointerCancel(): void {
    if (typeof this.held === 'number') {
      this.toyPos[this.held].x = TOYS[this.held].home.x;
      this.toyPos[this.held].y = TOYS[this.held].home.y;
    }
    this.held = null;
  }

  override debugTargets(): Record<string, Vec2> {
    const ad = this.onPlank(this.adultD, 40);
    const t: Record<string, Vec2> = {
      adult: { x: ad.x, y: ad.y },
      // 让力矩平衡的位置（只看 x）
      // 从大人当前抓取点出发、横向移动多少就到平衡点（向左移动 = 离支点更远）
      balance: { x: ad.x + (this.adultD - this.balanceD()), y: ad.y },
      kidSide: { x: PIVOT.x + 110, y: 240 },
    };
    TOYS.forEach((_, i) => {
      if (!this.toysOn[i]) t[`toy${i}`] = { ...this.toyPos[i] };
    });
    return t;
  }

  override debugState(): Record<string, unknown> {
    return { torque: this.torque(), balanced: this.balanced, toys: this.toysOn.filter(Boolean).length };
  }
}

export const level33: LevelDef = {
  id: 'seesaw',
  question: '让跷跷板平起来',
  hint: '加东西不够——把大人往支点那边挪',
  create: (host) => new SeesawLevel(host),
};
