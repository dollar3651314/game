import { C, circlePath, paint, roundRectPath, text, type G } from '../core/draw';
import { clamp, pointInRect, rect, type Vec2 } from '../core/geom';
import { Drag } from '../core/drag';
import { Level, type LevelDef } from './level';
import { fillBounds } from './kit';
import { drawPerson, SKIN } from './sprites';

const GUY_HOME = { x: 200, y: 376 };
const DOOR = rect(146, 128, 108, 172);
/** 挤满人的这班车再停这么久就开走 */
export const CROWDED_MS = 4000;
const SWAP_MS = 1600;
const HEADS: readonly (readonly [number, number])[] = [
  [160, 160],
  [190, 150],
  [222, 158],
  [244, 172],
  [170, 196],
  [204, 188],
  [236, 204],
  [158, 236],
  [196, 228],
  [228, 244],
];

type Phase = 'crowded' | 'swap' | 'empty' | 'boarding';

/** 第 32 关：挤上早高峰的地铁——硬挤会被弹回来，等下一班空车 */
class RushHourLevel extends Level {
  private guy = { x: GUY_HOME.x, y: GUY_HOME.y };
  private phase: Phase = 'crowded';
  private left = CROWDED_MS;
  private train = { x: 0 };
  private bounces = 0;
  private taps = 0;
  private drag = new Drag({
    hit: (p) => this.phase !== 'boarding' && pointInRect(p, rect(this.guy.x - 30, this.guy.y - 112, 60, 116)),
    anchor: () => this.guy,
    onMove: (p) => {
      const b = this.host.bounds;
      this.guy.x = clamp(p.x, b.x + 30, b.x + b.w - 30);
      this.guy.y = clamp(p.y, 250, b.y + b.h - 4);
    },
    onEnd: (p) => {
      if (this.phase === 'empty' && pointInRect(p, DOOR, 30)) return this.board();
      if (pointInRect(p, DOOR, 30)) {
        this.bounces++;
        this.host.vibrate();
        this.toast(this.bounces === 1 ? '挤不进去，被弹了回来' : '门口一堵人墙……');
      }
      this.tweens.to(this.guy, { x: GUY_HOME.x, y: GUY_HOME.y }, 250);
    },
  });

  override update(dt: number): void {
    if (this.phase === 'crowded') {
      this.left -= dt;
      if (this.left <= 0) {
        this.phase = 'swap';
        // 满载的车开走，空车进站
        this.tweens.to(this.train, { x: 460 }, SWAP_MS / 2, undefined, () => {
          this.train.x = -460;
          this.tweens.to(this.train, { x: 0 }, SWAP_MS / 2, undefined, () => {
            this.phase = 'empty';
            this.toast('空车来了');
          });
        });
      }
    }
  }

  private board(): void {
    this.phase = 'boarding';
    this.tweens.to(this.guy, { x: 200, y: 296 }, 300);
    this.timers.after(600, () => this.win('不挤也不慢：下一班，宽宽敞敞'));
  }

  override draw(g: G): void {
    const b = this.host.bounds;
    fillBounds(g, b, '#e9eef5');
    // 站台屏幕
    roundRectPath(g, 250, 24, 130, 52, 8);
    paint(g, C.ink, null);
    text(g, this.phase === 'crowded' ? '下一班 约1分钟' : '列车进站', 315, 50, { size: 15, color: '#7cf2a2' });
    // 车厢
    g.save();
    g.translate(this.train.x, 0);
    roundRectPath(g, b.x - 40, 100, b.w + 80, 220, 18);
    paint(g, '#cfd6e0');
    g.fillStyle = C.green;
    g.fillRect(b.x - 40, 290, b.w + 80, 12);
    for (const wx of [40, 290]) {
      roundRectPath(g, wx, 130, 70, 70, 8);
      paint(g, '#bfe7ff', C.ink, 3);
    }
    roundRectPath(g, DOOR.x, DOOR.y, DOOR.w, DOOR.h, 6);
    paint(g, '#eaf6ff');
    if (this.phase === 'crowded' || (this.phase === 'swap' && this.train.x > 0)) {
      for (const [hx, hy] of HEADS) {
        circlePath(g, hx, hy, 15);
        paint(g, SKIN, C.ink, 2.5);
      }
      for (const wx of [56, 82, 306, 332]) {
        circlePath(g, wx, 166, 12);
        paint(g, SKIN, C.ink, 2.5);
      }
    }
    g.restore();
    // 站台
    g.fillStyle = '#b8c0cc';
    g.fillRect(b.x - 2, 320, b.w + 4, b.y + b.h - 318);
    g.fillStyle = C.bg;
    g.fillRect(b.x - 2, 322, b.w + 4, 6);
    drawPerson(g, this.guy.x, this.guy.y, 0.7, {
      shirt: C.blue,
      tie: true,
      mood: this.phase === 'boarding' ? 'happy' : this.bounces > 0 ? 'annoyed' : 'neutral',
    });
  }

  override pointerDown(p: Vec2): void {
    if (this.drag.down(p)) return;
  }

  override pointerMove(p: Vec2): void {
    this.drag.move(p);
  }

  override pointerUp(p: Vec2): void {
    const moved = this.drag.dragging && Math.hypot(this.guy.x - GUY_HOME.x, this.guy.y - GUY_HOME.y) > 10;
    if (this.drag.dragging && !moved) {
      // 点一下他
      this.drag.cancel();
      if (this.phase === 'empty') return this.board();
      if (this.phase !== 'boarding') {
        this.taps++;
        this.toast('门口全是人……要不等等？');
      }
      return;
    }
    this.drag.up(p);
  }

  override pointerCancel(): void {
    if (!this.drag.dragging) return;
    this.drag.cancel();
    this.tweens.to(this.guy, { x: GUY_HOME.x, y: GUY_HOME.y }, 250);
  }

  override debugTargets(): Record<string, Vec2> {
    return { guy: { x: this.guy.x, y: this.guy.y - 56 }, door: { x: DOOR.x + DOOR.w / 2, y: DOOR.y + 120 } };
  }

  override debugState(): Record<string, unknown> {
    return { phase: this.phase, bounces: this.bounces, taps: this.taps };
  }
}

export const level32: LevelDef = {
  id: 'rush-hour',
  question: '挤上早高峰的地铁',
  hint: '硬挤没用，看看站台屏幕——等下一班',
  create: (host) => new RushHourLevel(host),
};
