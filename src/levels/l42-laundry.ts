import { C, circlePath, ellipsePath, paint, polyPath, roundRectPath, text, type G } from '../core/draw';
import { pointInCircle, pointInRect, rect, type Vec2 } from '../core/geom';
import { Level, type LevelDef } from './level';
import { fillBounds } from './kit';

const ROPE_Y = 120;
/** 乌云多久到 */
export const CLOUD_MS = 8000;
type Item = 'shirt' | 'pants' | 'towel' | 'sock';
const ITEMS: { key: Item; x: number; w: number; h: number; color: string }[] = [
  { key: 'shirt', x: 76, w: 64, h: 70, color: C.blue },
  { key: 'pants', x: 160, w: 50, h: 90, color: '#3d4a63' },
  { key: 'towel', x: 236, w: 56, h: 76, color: '#ffb7d0' },
  { key: 'sock', x: 318, w: 30, h: 48, color: C.white },
];
const CLIP = { x: 318, y: ROPE_Y + 4 };
const BASKET = { x: 200, y: 360 };
const GOT_LABELS = ['0 / 4', '1 / 4', '2 / 4', '3 / 4', '4 / 4'];

/** 第 42 关：快下雨了，收衣服——袜子被夹子夹着，要先点夹子 */
class LaundryLevel extends Level {
  private got = new Set<Item>();
  private fly: Partial<Record<Item, { k: number }>> = {};
  private clipOpen = false;
  /** 已经点到的件数（点到即算收了） */
  private taken = 0;
  private sockTries = 0;
  private left = CLOUD_MS;
  private t = 0;
  private sec = -1;
  private secLabel = '';

  override update(dt: number): void {
    this.t += dt;
    // 全部点到就停表（最后一件还在飞向篮子也不算淋湿）
    if (this.finished || this.taken === ITEMS.length) return;
    this.left -= dt;
    if (this.left <= 0) this.fail('下雨了，衣服全淋湿……重来', 1400);
  }

  private drawItem(g: G, it: (typeof ITEMS)[number], x: number, y: number, s: number): void {
    const key = it.key;
    g.save();
    g.translate(x, y);
    g.scale(s, s);
    if (key === 'shirt') {
      polyPath(g, [
        [-32, 6],
        [-14, 0],
        [14, 0],
        [32, 6],
        [26, 24],
        [18, 20],
        [18, 66],
        [-18, 66],
        [-18, 20],
        [-26, 24],
      ]);
    } else if (key === 'pants') {
      polyPath(g, [
        [-24, 0],
        [24, 0],
        [24, 88],
        [6, 88],
        [0, 30],
        [-6, 88],
        [-24, 88],
      ]);
    } else if (key === 'sock') {
      polyPath(g, [
        [-10, 0],
        [8, 0],
        [8, 34],
        [18, 42],
        [12, 50],
        [-10, 40],
      ]);
    } else {
      g.beginPath();
      g.rect(-28, 0, 56, it.h);
    }
    paint(g, it.color);
    g.restore();
  }

  override draw(g: G): void {
    const b = this.host.bounds;
    // 天色随乌云靠近变暗
    const k = 1 - Math.max(0, this.left) / CLOUD_MS;
    fillBounds(g, b, '#cfeaff');
    if (k > 0.3) {
      g.save();
      g.globalAlpha = (k - 0.3) * 0.5;
      g.fillStyle = '#5b6577';
      g.fillRect(b.x - 2, b.y - 2, b.w + 4, b.h + 4);
      g.restore();
    }
    // 乌云从右边飘来
    const cx = 470 - k * 300;
    for (const [dx, dy, r] of CLOUD) {
      circlePath(g, cx + dx, 50 + dy, r);
      paint(g, '#6b7280', null);
    }
    // 阳台栏杆 + 晾衣绳
    g.fillStyle = '#b8c0cc';
    g.fillRect(b.x - 2, 300, b.w + 4, b.y + b.h - 298);
    g.beginPath();
    g.moveTo(b.x - 2, ROPE_Y);
    g.lineTo(b.x + b.w + 2, ROPE_Y);
    paint(g, null, C.ink, 3);
    for (const it of ITEMS) {
      if (this.got.has(it.key)) continue;
      const f = this.fly[it.key];
      if (f) {
        this.drawItem(g, it, it.x + (BASKET.x - it.x) * f.k, ROPE_Y + (BASKET.y - 40 - ROPE_Y) * f.k, 1 - f.k * 0.5);
        continue;
      }
      this.drawItem(g, it, it.x, ROPE_Y, 1);
      if (it.key !== 'sock' || this.clipOpen) {
        roundRectPath(g, it.x - 4, ROPE_Y - 6, 8, 12, 2);
        paint(g, '#ffd86b', C.ink, 1.5);
      }
    }
    // 袜子上的夹子
    if (!this.got.has('sock')) {
      g.save();
      g.translate(CLIP.x, CLIP.y);
      g.rotate(this.clipOpen ? -0.6 : 0);
      roundRectPath(g, -6, -12, 12, 22, 3);
      paint(g, C.pink, C.ink, 2);
      g.restore();
    }
    // 篮子
    ellipsePath(g, BASKET.x, BASKET.y, 70, 16);
    paint(g, '#c98a4a');
    text(g, GOT_LABELS[this.got.size], BASKET.x, BASKET.y + 2, { size: 14, color: C.white });
    const sec = Math.max(0, Math.ceil(this.left / 1000));
    if (sec !== this.sec) {
      this.sec = sec;
      this.secLabel = String(sec);
    }
    text(g, this.secLabel, 30, 30, { size: 22, color: C.white, outline: { color: C.ink, width: 5 } });
  }

  override pointerDown(p: Vec2): void {
    if (!this.got.has('sock') && !this.clipOpen && pointInCircle(p, CLIP.x, CLIP.y - 2, 20)) {
      this.clipOpen = true;
      this.toast('夹子松开了');
      return;
    }
    for (const it of ITEMS) {
      if (this.got.has(it.key) || this.fly[it.key]) continue;
      if (!pointInRect(p, rect(it.x - it.w / 2 - 6, ROPE_Y, it.w + 12, it.h + 10))) continue;
      if (it.key === 'sock' && !this.clipOpen) {
        this.sockTries++;
        this.toast('扯不下来——夹子夹着呢');
        return;
      }
      const f = { k: 0 };
      this.fly[it.key] = f;
      this.taken++;
      this.tweens.to(f, { k: 1 }, 250, undefined, () => {
        this.got.add(it.key);
        if (this.got.size === ITEMS.length) this.win('全收完了，雨才下来');
      });
      return;
    }
  }

  override debugTargets(): Record<string, Vec2> {
    const t: Record<string, Vec2> = { clip: { x: CLIP.x, y: CLIP.y - 2 } };
    for (const it of ITEMS) if (!this.got.has(it.key)) t[it.key] = { x: it.x, y: ROPE_Y + it.h / 2 + 4 };
    return t;
  }

  override debugState(): Record<string, unknown> {
    return { got: this.got.size, clipOpen: this.clipOpen, sockTries: this.sockTries, left: this.left };
  }
}

const CLOUD: readonly (readonly [number, number, number])[] = [
  [0, 0, 34],
  [36, -10, 40],
  [76, 4, 32],
  [40, 18, 30],
];

export const level42: LevelDef = {
  id: 'laundry',
  question: '快下雨了，收衣服',
  hint: '袜子扯不下来？先点夹子',
  create: (host) => new LaundryLevel(host),
};
