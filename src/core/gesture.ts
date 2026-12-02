/**
 * 手势小工具（纯逻辑，不依赖平台）：快划速度、沿路径滑动进度、划线切割、绕中心旋转。
 * 关卡把设计坐标里的指针事件喂进来即可；时间由调用方传入（毫秒，单调递增）。
 * 内部用预分配的缓冲区，指针移动时不产生新对象。
 */
import type { Vec2 } from './geom';

// ---------------- 快划：速度与方向 ----------------

/** 采样环形缓冲区长度 */
const SAMPLES = 8;
/** 位移小于这个值的采样算「静止」（按下点、原地抖动） */
const STILL = 0.5;
/** 从静止开始移动时，假定手指最多在第一个移动采样之前一帧才开始动 */
const FRAME_MS = 16;
/** 按下后第一个移动采样无法确定起动时刻时，假定的起动时长上限 */
const FIRST_CAP_MS = 100;
/** runSpeedY 最多回看的时长 */
const RUN_WINDOW_MS = 150;

/**
 * 记录最近几次指针位置，估算滑动速度（设计单位 / 毫秒）。
 * 用法：down(p, t) → move(p, t)… → up(p, t)；任何时候读 vx/vy/speed。
 */
export class SwipeTracker {
  private readonly xs = new Float64Array(SAMPLES);
  private readonly ys = new Float64Array(SAMPLES);
  private readonly ts = new Float64Array(SAMPLES);
  /** 该采样相对上一个采样是否有位移（0 = 静止） */
  private readonly moving = new Uint8Array(SAMPLES);
  private n = 0;
  private head = 0;
  active = false;
  startX = 0;
  startY = 0;
  /** 本次按下以来指针走过的总路程 */
  travel = 0;
  /** 最近一次估算的速度分量 */
  vx = 0;
  vy = 0;
  /**
   * 本次速度是否不可靠：按下后的第一个移动采样，又没有其他采样可推断事件间隔。
   * 需要据此判定快慢的关卡可以等下一个采样（或抬起）再判断。
   */
  uncertain = false;
  /** runSpeedY() 的结果是否只靠按下后的第一个移动采样推断（起动时刻不确定） */
  runUncertain = false;

  /** @param windowMs 只用最近这么长时间内的采样估算速度 */
  constructor(private readonly windowMs = 90) {}

  down(p: Vec2, t: number): void {
    this.active = true;
    this.n = 0;
    this.head = 0;
    this.travel = 0;
    this.vx = 0;
    this.vy = 0;
    this.uncertain = false;
    this.startX = p.x;
    this.startY = p.y;
    this.push(p, t);
  }

  move(p: Vec2, t: number): void {
    if (!this.active) return;
    const last = (this.head + SAMPLES - 1) % SAMPLES;
    this.travel += Math.hypot(p.x - this.xs[last], p.y - this.ys[last]);
    this.push(p, t);
    this.estimate();
  }

  up(p: Vec2, t: number): void {
    if (!this.active) return;
    this.move(p, t);
    this.active = false;
  }

  cancel(): void {
    this.active = false;
  }

  /** 速度大小（设计单位 / 毫秒） */
  get speed(): number {
    return Math.hypot(this.vx, this.vy);
  }

  /** 起点到当前点的位移 */
  get dx(): number {
    return this.xs[(this.head + SAMPLES - 1) % SAMPLES] - this.startX;
  }

  get dy(): number {
    return this.ys[(this.head + SAMPLES - 1) % SAMPLES] - this.startY;
  }

  /**
   * 本段连续移动的平均纵向速度：从「起动时刻」到最近一个移动采样（最多回看 RUN_WINDOW_MS）。
   * 适合判断「这一下划得快不快」，比瞬时速度稳：最新采样是原地抬起/原地事件时也不会算成 0。
   * 起动时刻的推断同 estimate()；只靠按下后的第一个移动采样时置 runUncertain。
   */
  runSpeedY(): number {
    this.runUncertain = false;
    if (this.n < 2) return 0;
    const newest = (this.head + SAMPLES - 1) % SAMPLES;
    const prevOf = (i: number) => (i + SAMPLES - 1) % SAMPLES;
    // 最近一个移动采样（最新采样可能是原地的抬起事件）
    let last = newest;
    if (!this.moving[last]) {
      last = prevOf(newest);
      if (!this.moving[last] || this.n < 3) return 0;
    }
    const backOf = (i: number) => (newest - i + SAMPLES) % SAMPLES;
    // 往回找这段移动的第一个采样 M1（其前一个采样 S 是静止的，或超出窗口/缓冲区）
    let m1 = last;
    while (backOf(m1) + 1 < this.n) {
      const p = prevOf(m1);
      if (!this.moving[p] || this.ts[last] - this.ts[p] > RUN_WINDOW_MS) break;
      m1 = p;
    }
    const s0 = prevOf(m1);
    let t0 = this.ts[s0];
    if (backOf(m1) + 1 < this.n && !this.moving[s0]) {
      // S 静止：起动时刻按一个事件间隔估
      let interval: number;
      if (m1 !== newest) interval = this.ts[(m1 + 1) % SAMPLES] - this.ts[m1];
      else if (backOf(s0) + 1 < this.n) interval = Math.max(FRAME_MS, this.ts[s0] - this.ts[prevOf(s0)]);
      else {
        interval = Math.min(FIRST_CAP_MS, Math.max(FRAME_MS, this.ts[m1] - this.ts[s0]));
        this.runUncertain = true;
      }
      t0 = Math.max(t0, this.ts[m1] - interval);
    }
    return (this.ys[last] - this.ys[s0]) / Math.max(1, this.ts[last] - t0);
  }

  private push(p: Vec2, t: number): void {
    const last = (this.head + SAMPLES - 1) % SAMPLES;
    this.moving[this.head] = this.n > 0 && Math.hypot(p.x - this.xs[last], p.y - this.ys[last]) >= STILL ? 1 : 0;
    this.xs[this.head] = p.x;
    this.ys[this.head] = p.y;
    this.ts[this.head] = t;
    this.head = (this.head + 1) % SAMPLES;
    if (this.n < SAMPLES) this.n++;
  }

  private estimate(): void {
    const newest = (this.head + SAMPLES - 1) % SAMPLES;
    const tNew = this.ts[newest];
    // 从最新采样往回找窗口内最早的采样（至少用上一个采样）；
    // 遇到静止的采样就停：按下后停顿的那段时间不算进滑动时长
    let oldest = (newest + SAMPLES - 1) % SAMPLES;
    for (let k = 2; k < this.n; k++) {
      if (!this.moving[oldest]) break;
      const i = (newest + SAMPLES - k) % SAMPLES;
      if (tNew - this.ts[i] > this.windowMs) break;
      oldest = i;
    }
    let t0 = this.ts[oldest];
    this.uncertain = false;
    if (!this.moving[oldest]) {
      // 手指从静止采样 S 开始动，第一个移动采样是 M1。起动时刻在 (S, M1] 之间，按「一个事件间隔」估：
      // 1) M1 之后已有采样：用 M1 到下一个采样的实际间隔（最准）；
      // 2) 否则 S 前面还有采样：用 S 与前一个采样的间隔（至少一帧）；
      // 3) 否则（S 是按下点、M1 是最新采样）：无法区分「停顿后快划」和「事件稀疏的慢拖」，
      //    用按下以来的时长并限制在 [一帧, FIRST_CAP_MS]，同时标记 uncertain，调用方可等下一个采样再判断。
      const m1 = (oldest + 1) % SAMPLES;
      const back = (newest - oldest + SAMPLES) % SAMPLES;
      let interval: number;
      if (m1 !== newest) {
        interval = this.ts[(m1 + 1) % SAMPLES] - this.ts[m1];
      } else if (back + 1 < this.n) {
        interval = Math.max(FRAME_MS, this.ts[oldest] - this.ts[(oldest + SAMPLES - 1) % SAMPLES]);
      } else {
        interval = Math.min(FIRST_CAP_MS, Math.max(FRAME_MS, this.ts[m1] - this.ts[oldest]));
        this.uncertain = true;
      }
      t0 = Math.max(t0, this.ts[m1] - interval);
    }
    // 同一毫秒内的事件按 1 毫秒算，避免除零（这本身就意味着非常快）
    const dt = Math.max(1, tNew - t0);
    this.vx = (this.xs[newest] - this.xs[oldest]) / dt;
    this.vy = (this.ys[newest] - this.ys[oldest]) / dt;
  }
}

// ---------------- 划线切割 ----------------

const cross = (ax: number, ay: number, bx: number, by: number): number => ax * by - ay * bx;

/** 线段 ab 与线段 cd 是否相交（含端点接触） */
export function segmentsIntersect(a: Vec2, b: Vec2, c: Vec2, d: Vec2): boolean {
  const d1 = cross(d.x - c.x, d.y - c.y, a.x - c.x, a.y - c.y);
  const d2 = cross(d.x - c.x, d.y - c.y, b.x - c.x, b.y - c.y);
  const d3 = cross(b.x - a.x, b.y - a.y, c.x - a.x, c.y - a.y);
  const d4 = cross(b.x - a.x, b.y - a.y, d.x - a.x, d.y - a.y);
  if (((d1 > 0 && d2 < 0) || (d1 < 0 && d2 > 0)) && ((d3 > 0 && d4 < 0) || (d3 < 0 && d4 > 0))) return true;
  const on = (p: Vec2, q: Vec2, r: Vec2, v: number) =>
    v === 0 &&
    Math.min(p.x, q.x) <= r.x &&
    r.x <= Math.max(p.x, q.x) &&
    Math.min(p.y, q.y) <= r.y &&
    r.y <= Math.max(p.y, q.y);
  return on(c, d, a, d1) || on(c, d, b, d2) || on(a, b, c, d3) || on(a, b, d, d4);
}

/**
 * 「划过」检测：逐段喂入指针轨迹，判断是否有一段穿过目标线段（如撕口、刀线）。
 * 只保存上一个点，不分配内存。
 */
export class LineCut {
  private px = 0;
  private py = 0;
  private has = false;
  private readonly prev: Vec2 = { x: 0, y: 0 };
  crossed = false;

  constructor(
    public a: Vec2,
    public b: Vec2,
  ) {}

  down(p: Vec2): void {
    this.has = true;
    this.crossed = false;
    this.px = p.x;
    this.py = p.y;
  }

  /** 返回这一段是否穿过目标线段 */
  move(p: Vec2): boolean {
    if (!this.has) return false;
    this.prev.x = this.px;
    this.prev.y = this.py;
    this.px = p.x;
    this.py = p.y;
    const hit = segmentsIntersect(this.prev, p, this.a, this.b);
    if (hit) this.crossed = true;
    return hit;
  }

  up(): void {
    this.has = false;
  }
}

// ---------------- 沿路径滑动 ----------------

export interface Projection {
  /** 投影点沿折线的弧长 */
  s: number;
  /** 到折线的距离 */
  dist: number;
}

/** 折线总长 */
export function polylineLength(pts: readonly Vec2[]): number {
  let len = 0;
  for (let i = 1; i < pts.length; i++) len += Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y);
  return len;
}

/** 把点投影到折线上，结果写进 out（避免分配） */
export function projectOnPolyline(p: Vec2, pts: readonly Vec2[], out: Projection): Projection {
  let best = Infinity;
  let bestS = 0;
  let acc = 0;
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1];
    const b = pts[i];
    const ex = b.x - a.x;
    const ey = b.y - a.y;
    const len2 = ex * ex + ey * ey;
    const len = Math.sqrt(len2);
    const t = len2 > 0 ? Math.max(0, Math.min(1, ((p.x - a.x) * ex + (p.y - a.y) * ey) / len2)) : 0;
    const qx = a.x + ex * t;
    const qy = a.y + ey * t;
    const d = Math.hypot(p.x - qx, p.y - qy);
    if (d < best) {
      best = d;
      bestS = acc + len * t;
    }
    acc += len;
  }
  out.s = bestS;
  out.dist = best;
  return out;
}

/**
 * 沿路径滑动进度（0..1）：手指必须从「当前进度附近」开始、贴着路径、顺着方向往前划。
 * 离开路径或往回划不增加进度；松手后进度保留（可以分几次划完）。
 */
export class PathFollow {
  readonly length: number;
  /** 已达到的弧长 */
  reached = 0;
  private engaged = false;
  /** 手指当前沿路径的位置（弧长），每次移动最多前进手指实际移动的距离 */
  private cursor = 0;
  private lx = 0;
  private ly = 0;
  private readonly proj: Projection = { s: 0, dist: 0 };

  /**
   * @param pts 路径折线（从起点到终点）
   * @param tolerance 离路径多远仍算「贴着」
   * @param maxJump 按下点最多可以领先当前进度多少（防止从中间直接按到终点附近开始）
   */
  constructor(
    readonly pts: readonly Vec2[],
    readonly tolerance = 30,
    readonly maxJump = 60,
  ) {
    this.length = polylineLength(pts);
  }

  get progress(): number {
    return this.length > 0 ? Math.min(1, this.reached / this.length) : 1;
  }

  get done(): boolean {
    return this.progress >= 1;
  }

  /** 按下：只有在当前进度点附近按下才开始跟随；只记录起点，不前进。返回是否开始 */
  down(p: Vec2): boolean {
    projectOnPolyline(p, this.pts, this.proj);
    this.engaged = this.proj.dist <= this.tolerance && this.proj.s <= this.reached + this.maxJump;
    this.cursor = this.proj.s;
    this.lx = p.x;
    this.ly = p.y;
    return this.engaged;
  }

  /** 移动：返回本次前进的弧长（只有真正顺着路径移动才前进） */
  move(p: Vec2): number {
    if (!this.engaged) return 0;
    projectOnPolyline(p, this.pts, this.proj);
    if (this.proj.dist > this.tolerance) {
      this.engaged = false;
      return 0;
    }
    // 单次前进量不超过手指实际移动的距离：浏览器合并的大步移动沿直线仍算数，
    // 但不会因为投影跳到折返的远段而跳过中间的路径
    const limit = Math.hypot(p.x - this.lx, p.y - this.ly) + 1;
    this.lx = p.x;
    this.ly = p.y;
    const from = this.cursor;
    this.cursor = Math.max(from - limit, Math.min(this.proj.s, from + limit));
    if (this.cursor <= from || this.cursor <= this.reached) return 0;
    const d = this.cursor - this.reached;
    this.reached = Math.min(this.length, this.cursor);
    return d;
  }

  up(): void {
    this.engaged = false;
  }

  get following(): boolean {
    return this.engaged;
  }
}

// ---------------- 绕中心旋转 ----------------

/** 把角度差规整到 (-π, π] */
export function wrapAngle(a: number): number {
  let r = a % (Math.PI * 2);
  if (r > Math.PI) r -= Math.PI * 2;
  else if (r <= -Math.PI) r += Math.PI * 2;
  return r;
}

/**
 * 绕中心旋转：累计手指绕 (cx, cy) 转过的角度（弧度，顺时针为正，y 向下的坐标系）。
 * 离中心太近的点忽略（角度不稳定）。
 */
export class RotateTracker {
  /** 累计转角 */
  total = 0;
  private last = 0;
  private active = false;

  constructor(
    public cx: number,
    public cy: number,
    private readonly minRadius = 12,
  ) {}

  down(p: Vec2): void {
    this.active = Math.hypot(p.x - this.cx, p.y - this.cy) >= this.minRadius;
    this.last = Math.atan2(p.y - this.cy, p.x - this.cx);
  }

  /** 返回本次转过的角度 */
  move(p: Vec2): number {
    if (Math.hypot(p.x - this.cx, p.y - this.cy) < this.minRadius) return 0;
    const a = Math.atan2(p.y - this.cy, p.x - this.cx);
    if (!this.active) {
      this.active = true;
      this.last = a;
      return 0;
    }
    const d = wrapAngle(a - this.last);
    this.last = a;
    this.total += d;
    return d;
  }

  up(): void {
    this.active = false;
  }
}
