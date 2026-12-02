import { C, circlePath, paint, roundRectPath, text, type G } from '../core/draw';
import { pointInCircle, rect, type Rect, type Vec2 } from '../core/geom';
import { Ease, Shake } from '../core/tween';
import { Level, type LevelDef } from './level';
import { fillBounds } from './kit';
import { drawBigButton } from './sprites';

export const QUESTION = '千万别点这个按钮';
const BIE = QUESTION.indexOf('别');
/** 什么都不做这么久会被吐槽 */
export const WAIT_MS = 5000;
/** 按住这么久算「按」 */
export const HOLD_MS = 2000;
const TAP_LINES = ['点也不行', '都说了别点', '这次是真的别点'];
const CONFETTI = 18;
const COLORS = [C.pink, C.blue, C.green, C.bg, '#9b6bff'];

interface Glyph {
  ch: string;
  /** 原位置 */
  x0: number;
  y0: number;
  /** 去掉「别」以后的位置 */
  x1: number;
  y1: number;
}

/** 按题目栏的字号把每个字排好（中文字宽按 1em） */
function layout(text: string, r: Rect, size: number, lineH: number): { x: number; y: number }[] {
  const perLine = Math.max(1, Math.floor(r.w / size));
  return Array.from(text, (_, i) => ({
    x: r.x + (i % perLine) * size,
    y: r.y + (Math.floor(i / perLine) + 0.5) * lineH,
  }));
}

/** 第 50 关（高光·三部曲终章）：千万别点这个按钮——把题目里的「别」拖出来扔掉，再点 */
class DontPress3Level extends Level {
  private glyphs: Glyph[] = [];
  private size = 30;
  private titleRect: Rect = rect(0, -60, 400, 40);
  private waits = 0;
  private taps = 0;
  private holds = 0;
  private holding = false;
  private holdMs = 0;
  private timer: number | undefined;
  private shake = new Shake(350, 10);
  private t = 0;
  /** 「别」的状态 */
  private bie = { x: 0, y: 0, rot: 0, a: 1 };
  private dragging = false;
  private grab: Vec2 = { x: 0, y: 0 };
  private removed = false;
  private gap = { k: 0 };
  private pressed = false;
  private confetti = { k: 0 };
  private readonly c: Vec2 = { x: 200, y: 200 };

  private get center(): Vec2 {
    const b = this.host.bounds;
    this.c.y = Math.max(210, b.y + b.h / 2 + 10);
    return this.c;
  }

  private get hinting(): boolean {
    return !this.removed && this.waits + this.taps + this.holds >= 3;
  }

  override setup(): void {
    const t = this.host.title;
    if (t) {
      this.titleRect = t.rect;
      this.size = t.size;
    }
    const lineH = t ? t.lineHeight : this.size * 1.2;
    const before = layout(QUESTION, this.titleRect, this.size, lineH);
    const after = layout(QUESTION.replace('别', ''), this.titleRect, this.size, lineH);
    this.glyphs = Array.from(QUESTION, (ch, i) => {
      const j = i < BIE ? i : i - 1;
      const to = i === BIE ? before[i] : after[j];
      return { ch, x0: before[i].x, y0: before[i].y, x1: to.x, y1: to.y };
    });
    this.bie.x = before[BIE].x;
    this.bie.y = before[BIE].y;
    this.arm();
  }

  private arm(): void {
    this.timers.cancel(this.timer);
    if (this.removed) return;
    this.timer = this.timers.after(WAIT_MS, () => {
      this.waits++;
      this.toast(this.waits === 1 ? '等也不行了——这次不吃这套' : '还在等？没用的');
      this.shake.start();
      this.arm();
    });
  }

  override update(dt: number): void {
    this.t += dt;
    this.shake.update(dt);
    if (!this.holding) return;
    this.holdMs += dt;
    if (this.holdMs >= HOLD_MS && !this.removed) {
      this.holding = false;
      this.holdMs = 0;
      this.holds++;
      this.shake.start();
      this.host.vibrate();
      this.toast(this.holds === 1 ? '按也不行了！' : '按多久都不行');
      this.arm();
    }
  }

  override draw(g: G): void {
    const b = this.host.bounds;
    fillBounds(g, b, C.card);
    const { x, y } = this.center;
    // 系列便利贴：第三次
    g.save();
    g.translate(x - 132, y + 126);
    g.rotate(-0.14);
    roundRectPath(g, -46, -20, 92, 40, 4);
    paint(g, '#fff3a0', C.ink, 3);
    g.fillStyle = 'rgba(255,255,255,0.7)';
    g.fillRect(-16, -26, 32, 12);
    text(g, '第三次', 0, 1, { size: 18 });
    g.restore();
    const r = 116 * (1 + Math.sin(this.t / 300) * 0.02);
    const k = Math.min(1, this.holdMs / HOLD_MS);
    const sink = this.pressed ? 9 : this.holding ? 6 + k * 3 : 0;
    drawBigButton(g, x, y, r, '点我', sink, this.shake.offset());
    if (this.holding && this.holdMs > 300) {
      g.beginPath();
      g.arc(x, y + 6, r + 12, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * k);
      paint(g, null, C.green, 8);
    }
    if (this.removed && !this.pressed) {
      // 题目改好了：按钮周围亮一圈，邀请你点
      g.save();
      g.globalAlpha = 0.35 + Math.sin(this.t / 200) * 0.25;
      circlePath(g, x, y, r + 14);
      paint(g, null, C.green, 6);
      g.restore();
    }
    if (this.removed && this.bie.a > 0) this.drawBie(g);
    // 彩带
    if (this.confetti.k > 0) {
      const ck = this.confetti.k;
      for (let i = 0; i < CONFETTI; i++) {
        const a = (i / CONFETTI) * Math.PI * 2;
        const d = 40 + ck * (150 + (i % 3) * 30);
        const px = x + Math.cos(a) * d;
        const py = y + Math.sin(a) * d + ck * ck * 60;
        g.save();
        g.translate(px, py);
        g.rotate(a + ck * 6);
        g.fillStyle = COLORS[i % COLORS.length];
        g.fillRect(-6, -3, 12, 6);
        g.restore();
      }
    }
  }

  /** 题目栏（在舞台外面，由框架以不裁剪的方式调用） */
  override drawOverlay(g: G): void {
    const s = this.size;
    const k = this.gap.k;
    for (let i = 0; i < this.glyphs.length; i++) {
      if (i === BIE) continue;
      const gl = this.glyphs[i];
      text(g, gl.ch, gl.x0 + (gl.x1 - gl.x0) * k, gl.y0 + (gl.y1 - gl.y0) * k, {
        size: s,
        weight: 900,
        align: 'left',
      });
    }
    // 扔掉以后「别」在舞台层里掉落（draw 里画，位于提示条之下）
    if (this.bie.a <= 0 || this.removed) return;
    this.drawBie(g);
  }

  private drawBie(g: G): void {
    const s = this.size;
    // 「别」：提示时轻轻晃，拖动时带阴影
    const wob = this.hinting && !this.dragging ? Math.sin(this.t / 90) * (Math.sin(this.t / 1300) > 0.4 ? 0.12 : 0) : 0;
    g.save();
    g.globalAlpha = this.bie.a;
    g.translate(this.bie.x + s / 2, this.bie.y);
    g.rotate(this.bie.rot + wob);
    if (this.dragging) {
      text(g, '别', -s / 2 + 3, 4, { size: s * 1.15, weight: 900, align: 'left', color: 'rgba(27,26,23,0.25)' });
    }
    text(g, '别', -s / 2, 0, {
      size: this.dragging ? s * 1.15 : s,
      weight: 900,
      align: 'left',
      color: this.hinting || this.dragging ? C.pink : C.ink,
    });
    g.restore();
  }

  private overBie(p: Vec2): boolean {
    const s = this.size;
    return (
      !this.removed &&
      p.x >= this.bie.x - 8 &&
      p.x <= this.bie.x + s + 8 &&
      p.y >= this.bie.y - s * 0.6 - 8 &&
      p.y <= this.bie.y + s * 0.6 + 8
    );
  }

  override pointerDown(p: Vec2): void {
    if (this.pressed) return;
    if (this.overBie(p)) {
      this.dragging = true;
      this.grab.x = p.x - this.bie.x;
      this.grab.y = p.y - this.bie.y;
      this.timers.cancel(this.timer);
      return;
    }
    const c = this.center;
    if (!pointInCircle(p, c.x, c.y, 120)) return;
    this.holding = true;
    this.holdMs = 0;
    this.timers.cancel(this.timer);
  }

  override pointerMove(p: Vec2): void {
    if (!this.dragging) return;
    this.bie.x = p.x - this.grab.x;
    this.bie.y = p.y - this.grab.y;
  }

  override pointerUp(p: Vec2): void {
    if (this.dragging) {
      this.pointerMove(p);
      this.dragging = false;
      const home = this.glyphs[BIE];
      const far = Math.hypot(this.bie.x - home.x0, this.bie.y - home.y0) > this.size * 1.5;
      if (far) return this.throwAway();
      this.tweens.to(this.bie, { x: home.x0, y: home.y0 }, 200, Ease.outBack);
      this.arm();
      return;
    }
    if (!this.holding) return;
    this.holding = false;
    this.holdMs = 0;
    if (this.removed) return this.press();
    this.taps++;
    this.toast(TAP_LINES[(this.taps - 1) % TAP_LINES.length]);
    this.shake.start();
    this.host.vibrate();
    this.arm();
  }

  private throwAway(): void {
    this.removed = true;
    this.timers.cancel(this.timer);
    const b = this.host.bounds;
    // 「别」被扔掉：转着掉出画面
    this.tweens.to(this.bie, { y: b.y + b.h + 60, rot: 2.6, a: 0 }, 700, Ease.inOutQuad);
    this.tweens.to(this.gap, { k: 1 }, 450, Ease.outBack);
    this.toast('题目变成了：千万点这个按钮');
  }

  private press(): void {
    this.pressed = true;
    this.host.vibrate();
    this.tweens.to(this.confetti, { k: 1 }, 900, Ease.outQuad);
    this.timers.after(1000, () => this.win('题目都说了「千万点」——三部曲完结！'));
  }

  override pointerCancel(): void {
    this.holding = false;
    this.holdMs = 0;
    if (this.dragging) {
      this.dragging = false;
      const home = this.glyphs[BIE];
      this.tweens.to(this.bie, { x: home.x0, y: home.y0 }, 200);
    }
    this.arm();
  }

  override debugTargets(): Record<string, Vec2> {
    const c = this.center;
    return {
      button: { ...c },
      bie: { x: this.bie.x + this.size / 2, y: this.bie.y },
      // 扔到舞台左下角（按钮外）
      trash: { x: 60, y: c.y + 40 },
    };
  }

  override debugState(): Record<string, unknown> {
    return {
      waits: this.waits,
      taps: this.taps,
      holds: this.holds,
      removed: this.removed,
      pressed: this.pressed,
      title: this.removed ? QUESTION.replace('别', '') : QUESTION,
    };
  }
}

export const level50: LevelDef = {
  id: 'dont-press-3',
  question: QUESTION,
  titleInteractive: true,
  hint: '等、点、按都不行……题目里的「别」字，能拖走吗？',
  create: (host) => new DontPress3Level(host),
};
