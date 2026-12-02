import { C, paint, roundRectPath, text, type G } from '../core/draw';
import { clamp, pointInRect, rect, type Vec2 } from '../core/geom';
import { Level, type LevelDef } from './level';
import { fillBounds } from './kit';
import { drawPerson } from './sprites';

export const CODE = '4827';
const PHONE = rect(14, 24, 128, 150);
const BANNER = rect(PHONE.x + 6, PHONE.y + 40, PHONE.w - 12, 44);
const PAD = rect(14, 190, 128, 176);
const KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '清除', '0', '确定'];
const LOCKER = rect(162, 30, 226, 304);
const COLS = 3;
const ROWS = 4;
/** 取件格：最上面一排的右边那格 */
const TARGET = { col: 2, row: 0 };
const FLOOR = 372;
const STOOL_HOME = { x: 196, y: FLOOR };
const SWIPE_AWAY = 60;
type Box = { x: number; y: number; w: number; h: number };
/** 键盘按键和柜格的位置是固定的，预先算好（绘制时不分配） */
const KEY_RECTS: readonly Box[] = KEYS.map((_, i) => {
  const w = (PAD.w - 16) / 3;
  const h = (PAD.h - 46) / 4;
  return { x: PAD.x + 4 + (i % 3) * (w + 4), y: PAD.y + 38 + Math.floor(i / 3) * (h + 2), w, h };
});
const CELLS: readonly Box[] = Array.from({ length: ROWS * COLS }, (_, i) => {
  const w = LOCKER.w / COLS;
  const h = LOCKER.h / ROWS;
  return { x: LOCKER.x + (i % COLS) * w, y: LOCKER.y + Math.floor(i / COLS) * h, w, h };
});

/** 第 49 关：去快递柜取件——划走通知看取件码、输入、够不着就搬小板凳 */
class ParcelLockerLevel extends Level {
  private banner = { x: 0, gone: false };
  private entered = '';
  private open = false;
  private stool = { x: STOOL_HOME.x, y: STOOL_HOME.y };
  private guy = { x: 262, up: 0 };
  private hold: 'banner' | 'stool' | null = null;
  private downX = 0;
  private grab: Vec2 = { x: 0, y: 0 };
  private wrong = 0;
  private reachTries = 0;
  private got = false;
  private climbing = false;

  private cell(col: number, row: number): Box {
    return CELLS[row * COLS + col];
  }

  private keyRect(i: number): Box {
    return KEY_RECTS[i];
  }

  override draw(g: G): void {
    const b = this.host.bounds;
    fillBounds(g, b, '#eef2f6');
    g.fillStyle = '#c9c4b8';
    g.fillRect(b.x - 2, FLOOR, b.w + 4, b.y + b.h - FLOOR + 2);
    // 快递柜
    roundRectPath(g, LOCKER.x - 4, LOCKER.y - 4, LOCKER.w + 8, LOCKER.h + 8, 6);
    paint(g, '#5fb3e6');
    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < COLS; c++) {
        const q = this.cell(c, r);
        const isT = c === TARGET.col && r === TARGET.row;
        roundRectPath(g, q.x + 4, q.y + 4, q.w - 8, q.h - 8, 4);
        paint(g, isT && this.open ? '#2c3e66' : '#dff3ff', C.ink, 2.5);
        if (isT && this.open && !this.got) {
          roundRectPath(g, q.x + 18, q.y + 30, q.w - 36, q.h - 40, 4);
          paint(g, '#d9a066');
        }
      }
    }
    // 小板凳
    roundRectPath(g, this.stool.x - 30, this.stool.y - 34, 60, 10, 3);
    paint(g, '#d9733f');
    g.fillStyle = '#8a5a35';
    g.fillRect(this.stool.x - 24, this.stool.y - 24, 8, 24);
    g.fillRect(this.stool.x + 16, this.stool.y - 24, 8, 24);
    // 人（个子不高）
    drawPerson(g, this.guy.x, FLOOR - this.guy.up, 0.62, { shirt: C.green, mood: this.got ? 'happy' : 'neutral' });
    if (this.got) {
      roundRectPath(g, this.guy.x - 16, FLOOR - this.guy.up - 130, 32, 24, 4);
      paint(g, '#d9a066');
    }
    // 手机：短信里的取件码，被通知横幅挡住
    roundRectPath(g, PHONE.x, PHONE.y, PHONE.w, PHONE.h, 12);
    paint(g, C.ink, null);
    roundRectPath(g, PHONE.x + 6, PHONE.y + 8, PHONE.w - 12, PHONE.h - 16, 8);
    paint(g, C.white, null);
    text(g, '【快递】取件码', PHONE.x + PHONE.w / 2, PHONE.y + 32, { size: 13 });
    text(g, CODE, PHONE.x + PHONE.w / 2, PHONE.y + 62, { size: 26, color: C.pink });
    text(g, '请到快递柜取件', PHONE.x + PHONE.w / 2, PHONE.y + 100, { size: 12, weight: 'normal' });
    if (!this.banner.gone) {
      g.save();
      g.beginPath();
      g.rect(PHONE.x + 6, PHONE.y, PHONE.w - 12, PHONE.h);
      g.clip();
      roundRectPath(g, BANNER.x + this.banner.x, BANNER.y, BANNER.w, BANNER.h, 8);
      paint(g, '#3d4a63');
      text(g, '新通知：您有一条', BANNER.x + this.banner.x + BANNER.w / 2, BANNER.y + 15, { size: 11, color: C.white });
      text(g, '消息…（左右划走）', BANNER.x + this.banner.x + BANNER.w / 2, BANNER.y + 31, {
        size: 11,
        color: '#cfd6e0',
      });
      g.restore();
    }
    // 数字键盘
    roundRectPath(g, PAD.x, PAD.y, PAD.w, PAD.h, 10);
    paint(g, '#3d4a63');
    roundRectPath(g, PAD.x + 6, PAD.y + 6, PAD.w - 12, 26, 4);
    paint(g, '#1b2a1b', null);
    text(g, this.entered || '取件码', PAD.x + PAD.w / 2, PAD.y + 20, {
      size: 15,
      color: this.entered ? '#7cf2a2' : '#5c7a5c',
    });
    for (let i = 0; i < KEYS.length; i++) {
      const k = this.keyRect(i);
      roundRectPath(g, k.x, k.y, k.w, k.h, 4);
      paint(g, C.white);
      text(g, KEYS[i], k.x + k.w / 2, k.y + k.h / 2 + 1, { size: KEYS[i].length > 1 ? 12 : 15 });
    }
  }

  override pointerDown(p: Vec2): void {
    if (this.got) return;
    if (!this.banner.gone && pointInRect(p, BANNER)) {
      this.hold = 'banner';
      this.downX = p.x;
      return;
    }
    if (pointInRect(p, rect(this.stool.x - 34, this.stool.y - 40, 68, 42))) {
      this.hold = 'stool';
      this.grab.x = p.x - this.stool.x;
      this.grab.y = p.y - this.stool.y;
      return;
    }
    for (let i = 0; i < KEYS.length; i++) {
      if (pointInRect(p, this.keyRect(i))) return this.press(KEYS[i]);
    }
    const t = this.cell(TARGET.col, TARGET.row);
    if (pointInRect(p, t) || pointInRect(p, rect(this.guy.x - 30, FLOOR - 110, 60, 110))) {
      if (this.open) {
        this.reachTries++;
        this.toast('够不着……太高了');
      } else this.toast('先输取件码');
    }
  }

  private press(k: string): void {
    if (this.open) return;
    if (k === '清除') {
      this.entered = '';
      return;
    }
    if (k === '确定') {
      if (this.entered === CODE) {
        this.open = true;
        this.toast('柜门开了——最上面那格');
        // 板凳已经放好了：直接踩上去取
        if (this.stoolUnder()) this.climb();
      } else {
        this.wrong++;
        this.toast('取件码不对');
        this.entered = '';
      }
      return;
    }
    if (this.entered.length < 4) this.entered += k;
  }

  override pointerMove(p: Vec2): void {
    if (this.hold === 'banner') {
      this.banner.x = p.x - this.downX;
      return;
    }
    if (this.hold !== 'stool') return;
    const b = this.host.bounds;
    this.stool.x = clamp(p.x - this.grab.x, b.x + 34, b.x + b.w - 34);
    this.stool.y = clamp(p.y - this.grab.y, 200, FLOOR);
  }

  override pointerUp(p: Vec2): void {
    const h = this.hold;
    if (!h) return;
    this.pointerMove(p);
    this.hold = null;
    if (h === 'banner') {
      if (Math.abs(this.banner.x) >= SWIPE_AWAY) {
        this.banner.gone = true;
        this.toast('取件码露出来了');
      } else this.tweens.to(this.banner, { x: 0 }, 200);
      return;
    }
    const under = this.stoolUnder();
    if (this.open && under) return this.climb();
    this.stool.y = FLOOR;
    if (under) {
      this.stool.x = this.targetX();
      this.toast('柜门还没开');
    }
  }

  private targetX(): number {
    const t = this.cell(TARGET.col, TARGET.row);
    return t.x + t.w / 2;
  }

  private stoolUnder(): boolean {
    return Math.abs(this.stool.x - this.targetX()) < 40;
  }

  private climb(): void {
    if (this.climbing) return;
    this.climbing = true;
    this.stool.x = this.targetX();
    this.stool.y = FLOOR;
    this.tweens.to(this.guy, { x: this.stool.x, up: 34 }, 400, undefined, () => (this.got = true));
    this.timers.after(900, () => this.win('划通知、输码、搬板凳——快递到手'));
  }

  override pointerCancel(): void {
    if (this.hold === 'banner') this.tweens.to(this.banner, { x: 0 }, 200);
    this.hold = null;
  }

  override debugTargets(): Record<string, Vec2> {
    const t: Record<string, Vec2> = {
      banner: { x: BANNER.x + BANNER.w / 2, y: BANNER.y + BANNER.h / 2 },
      bannerAway: { x: BANNER.x + BANNER.w / 2 + 90, y: BANNER.y + BANNER.h / 2 },
      stool: { x: this.stool.x, y: this.stool.y - 30 },
      underTarget: { x: this.cell(TARGET.col, TARGET.row).x + this.cell(TARGET.col, TARGET.row).w / 2, y: FLOOR - 30 },
      target: { x: this.cell(TARGET.col, TARGET.row).x + 30, y: LOCKER.y + 30 },
    };
    for (let i = 0; i < KEYS.length; i++) {
      const k = this.keyRect(i);
      t[`key:${KEYS[i]}`] = { x: k.x + k.w / 2, y: k.y + k.h / 2 };
    }
    return t;
  }

  override debugState(): Record<string, unknown> {
    return { bannerGone: this.banner.gone, entered: this.entered, open: this.open, got: this.got, wrong: this.wrong };
  }
}

export const level49: LevelDef = {
  id: 'parcel-locker',
  question: '去快递柜取件',
  hint: '先把通知划走看取件码，输完码；太高够不着就搬小板凳',
  create: (host) => new ParcelLockerLevel(host),
};
