import { C, circlePath, paint, polyPath, roundRectPath, text, type G } from '../core/draw';
import { rectCenter, type Vec2 } from '../core/geom';
import { Button, ButtonGroup } from '../core/ui';
import { Ease } from '../core/tween';
import { Level, type LevelDef } from './level';
import { fillBounds, optionButtons } from './kit';

type Item = 'cotton' | 'iron' | 'same' | 'loan';
const ITEMS: { key: Item; label: string }[] = [
  { key: 'cotton', label: '1 公斤棉花' },
  { key: 'iron', label: '1 公斤铁' },
  { key: 'same', label: '一样重' },
  { key: 'loan', label: '我的房贷' },
];

/** 选项上的小图标，也用来画到秤盘里 */
function drawItem(g: G, key: Item, cx: number, cy: number, size: number): void {
  const s = size / 24;
  g.save();
  g.translate(cx, cy);
  g.scale(s, s);
  switch (key) {
    case 'cotton':
      for (const [x, y, r] of [
        [-6, 2, 7],
        [5, 2, 7],
        [0, -5, 7],
      ]) {
        circlePath(g, x, y, r);
        paint(g, C.white, C.ink, 2);
      }
      break;
    case 'iron':
      polyPath(g, [
        [-8, -8],
        [8, -8],
        [11, 9],
        [-11, 9],
      ]);
      paint(g, '#59606b', C.ink, 2);
      break;
    case 'same':
      roundRectPath(g, -10, -7, 20, 4, 2);
      paint(g, C.ink, null);
      roundRectPath(g, -10, 3, 20, 4, 2);
      paint(g, C.ink, null);
      break;
    case 'loan':
      polyPath(g, [
        [0, -11],
        [11, -2],
        [8, -2],
        [8, 10],
        [-8, 10],
        [-8, -2],
        [-11, -2],
      ]);
      paint(g, C.pink, C.ink, 2);
      text(g, '¥', 0, 4, { size: 10, color: C.white });
      break;
  }
  g.restore();
}

/** 第 14 关：哪个最重？——生活题 */
class HeaviestLevel extends Level {
  private opts = new ButtonGroup();
  private beam = { tilt: 0 };
  private onPan: Item | null = null;
  /** 选对后立刻锁定输入（过关浮层要 600ms 后才出现） */
  private locked = false;

  override setup(): void {
    this.opts.buttons = optionButtons(
      this.host.bounds,
      ITEMS.map((i) => i.label),
      19,
    );
    this.opts.buttons.forEach((b, i) => {
      b.icon = (g, cx, cy, size) => drawItem(g, ITEMS[i].key, cx, cy, size);
    });
  }

  override update(dt: number): void {
    this.opts.update(dt);
  }

  override draw(g: G): void {
    fillBounds(g, this.host.bounds, '#fff6e0');
    g.save();
    g.translate(200, 120);
    g.fillStyle = C.ink;
    g.fillRect(-6, -60, 12, 120);
    g.fillRect(-60, 58, 120, 12);
    // 横梁绕支点旋转，秤盘挂在两端始终竖直
    const a = this.beam.tilt;
    g.save();
    g.translate(0, -60);
    g.rotate(a);
    roundRectPath(g, -150, -6, 300, 12, 6);
    paint(g, C.ink, null);
    g.restore();
    for (const side of [-1, 1]) {
      const hx = side * 130 * Math.cos(a);
      const hy = -60 + side * 130 * Math.sin(a);
      polyPath(g, [
        [hx, hy + 6],
        [hx - 30, hy + 76],
        [hx + 30, hy + 76],
      ]);
      paint(g, C.white, C.ink, 4);
      if (side === -1 && this.onPan) drawItem(g, this.onPan, hx, hy + 58, 30);
      else text(g, '？', hx, hy + 60, { size: 24 });
    }
    g.restore();
    this.opts.draw(g);
  }

  override pointerDown(p: Vec2): void {
    if (this.locked) return;
    this.opts.pointerDown(p);
  }

  override pointerMove(p: Vec2): void {
    this.opts.pointerMove(p);
  }

  override pointerUp(p: Vec2): void {
    if (this.locked) return;
    const btn = this.opts.pointerUp(p);
    if (!btn) return;
    const item = ITEMS[this.opts.buttons.indexOf(btn)].key;
    this.onPan = item;
    if (item === 'loan') {
      this.locked = true;
      // 房贷一放上去，秤直接压到底
      this.tweens.to(this.beam, { tilt: -0.32 }, 450, Ease.outBack);
      this.timers.after(600, () => this.win('压得喘不过气，最重没错'));
      return;
    }
    this.wobble();
    btn.shake.start();
    this.toast(item === 'same' ? '物理满分，生活零分' : '再想想，有更重的');
  }

  override pointerCancel(): void {
    this.opts.cancel();
  }

  private wobble(): void {
    this.tweens.to(this.beam, { tilt: -0.12 }, 150, Ease.outQuad, () =>
      this.tweens.to(this.beam, { tilt: 0.06 }, 150, Ease.inOutQuad, () =>
        this.tweens.to(this.beam, { tilt: 0 }, 200, Ease.outQuad),
      ),
    );
  }

  override debugTargets(): Record<string, Vec2> {
    const t: Record<string, Vec2> = {};
    this.opts.buttons.forEach((b: Button, i) => (t[`opt:${ITEMS[i].key}`] = rectCenter(b.rect)));
    return t;
  }

  override debugState(): Record<string, unknown> {
    return { onPan: this.onPan, tilt: this.beam.tilt, locked: this.locked };
  }
}

export const level14: LevelDef = {
  id: 'heaviest',
  question: '下面哪个最重？',
  designHeight: 540,
  hint: '物理题只是表面，想想生活',
  create: (host) => new HeaviestLevel(host),
};
