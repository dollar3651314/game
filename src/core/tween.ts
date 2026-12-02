/** 极简补间：把对象上的数字属性在 duration 毫秒内过渡到目标值。 */

export type Easing = (t: number) => number;

export const Ease = {
  linear: (t: number) => t,
  outQuad: (t: number) => 1 - (1 - t) * (1 - t),
  inOutQuad: (t: number) => (t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2),
  outBack: (t: number) => {
    const c1 = 1.70158;
    const c3 = c1 + 1;
    return 1 + c3 * (t - 1) ** 3 + c1 * (t - 1) ** 2;
  },
} satisfies Record<string, Easing>;

type NumKeys<T> = { [K in keyof T]: T[K] extends number ? K : never }[keyof T];

interface Running {
  target: Record<string, number>;
  from: Record<string, number>;
  to: Record<string, number>;
  elapsed: number;
  duration: number;
  ease: Easing;
  done?: () => void;
}

export class Tweens {
  private list: Running[] = [];

  to<T extends object>(
    target: T,
    props: Partial<Pick<T, NumKeys<T>>>,
    duration: number,
    ease: Easing = Ease.outQuad,
    done?: () => void,
  ): void {
    const t = target as unknown as Record<string, number>;
    const to = props as unknown as Record<string, number>;
    // 同一对象同一属性的旧补间作废
    this.list = this.list.filter((r) => r.target !== t || !Object.keys(to).some((k) => k in r.to));
    const from: Record<string, number> = {};
    for (const k of Object.keys(to)) from[k] = t[k];
    if (duration <= 0) {
      Object.assign(t, to);
      done?.();
      return;
    }
    this.list.push({ target: t, from, to, elapsed: 0, duration, ease, done });
  }

  get active(): number {
    return this.list.length;
  }

  clear(): void {
    this.list = [];
  }

  update(dtMs: number): void {
    const finished: Running[] = [];
    for (const r of this.list) {
      r.elapsed = Math.min(r.duration, r.elapsed + dtMs);
      const k = r.ease(r.elapsed / r.duration);
      for (const key of Object.keys(r.to)) {
        r.target[key] = r.from[key] + (r.to[key] - r.from[key]) * k;
      }
      if (r.elapsed >= r.duration) finished.push(r);
    }
    if (finished.length) {
      this.list = this.list.filter((r) => !finished.includes(r));
      for (const r of finished) r.done?.();
    }
  }
}

/** 「摇头」反馈：调用 start() 后 offset() 在 350ms 内左右抖动后归零。 */
export class Shake {
  private left = 0;
  constructor(
    private readonly duration = 350,
    private readonly amp = 8,
  ) {}
  start(): void {
    this.left = this.duration;
  }
  update(dtMs: number): void {
    this.left = Math.max(0, this.left - dtMs);
  }
  offset(): number {
    if (this.left <= 0) return 0;
    const t = 1 - this.left / this.duration;
    return Math.sin(t * Math.PI * 4) * this.amp * (1 - t);
  }
}
