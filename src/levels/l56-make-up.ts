import { C, paint, roundRectPath, type G } from '../core/draw';
import { clamp, pointInRect, rect, type Vec2 } from '../core/geom';
import { Level, type LevelDef } from './level';
import { fillBounds } from './kit';
import { drawHeart, drawPerson } from './sprites';

const BENCH_Y = 300;
const B_X = 316;
const A_HOME = 84;
/** 带伞的人挪到离对方这么近，伞就能罩住两个人 */
export const SHARE_GAP = 70;
const HUMPH = ['哼！', '（扭过头去）', '哼，不理你'];
const DROPS = 26;

/** 第 56 关：让他们和好——下雨了，把带伞的人沿长椅拖过去，一把伞罩住两个人 */
class MakeUpLevel extends Level {
  private a = { x: A_HOME };
  private dragging = false;
  private grabX = 0;
  private humphs = 0;
  private together = false;
  private t = 0;

  override update(dt: number): void {
    this.t += dt;
  }

  override draw(g: G): void {
    const b = this.host.bounds;
    fillBounds(g, b, '#9aa9bb');
    g.fillStyle = '#6f8f5a';
    g.fillRect(b.x - 2, 340, b.w + 4, b.y + b.h - 338);
    // 雨
    g.strokeStyle = 'rgba(255,255,255,0.7)';
    g.lineWidth = 2;
    g.beginPath();
    for (let i = 0; i < DROPS; i++) {
      const x = b.x + ((i * 61) % b.w);
      const y = b.y + ((i * 37 + this.t * 0.4) % b.h);
      g.moveTo(x, y);
      g.lineTo(x - 3, y + 12);
    }
    g.stroke();
    // 长椅
    roundRectPath(g, 30, BENCH_Y, 340, 14, 5);
    paint(g, '#b98a56');
    g.fillStyle = '#8a5a35';
    g.fillRect(50, BENCH_Y + 14, 10, 30);
    g.fillRect(340, BENCH_Y + 14, 10, 30);
    // B：背对着，被雨淋
    g.save();
    g.translate(B_X, 0);
    g.scale(this.together ? -1 : 1, 1);
    drawPerson(g, 0, BENCH_Y + 40, 0.75, { shirt: '#ffb020', mood: this.together ? 'happy' : 'annoyed' });
    g.restore();
    // A：带伞，背对着
    const ax = this.a.x;
    g.save();
    g.translate(ax, 0);
    g.scale(this.together ? 1 : -1, 1);
    drawPerson(g, 0, BENCH_Y + 40, 0.75, { shirt: C.blue, mood: this.together ? 'happy' : 'annoyed' });
    g.restore();
    // 伞：罩住两个人时伞面变大
    const ux = this.together ? (ax + B_X) / 2 : ax;
    const ur = this.together ? 100 : 60;
    g.beginPath();
    g.moveTo(ax + 12, BENCH_Y - 40);
    g.lineTo(ux, BENCH_Y - 130);
    paint(g, null, C.ink, 4);
    g.beginPath();
    g.arc(ux, BENCH_Y - 120, ur, Math.PI, 0);
    g.closePath();
    paint(g, C.pink);
    if (this.together) {
      const k = Math.sin(this.t / 300) * 4;
      drawHeart(g, (ax + B_X) / 2, BENCH_Y - 70 + k, 1.2);
    }
  }

  override pointerDown(p: Vec2): void {
    if (this.together) return;
    if (pointInRect(p, rect(this.a.x - 34, BENCH_Y - 100, 68, 140))) {
      this.dragging = true;
      this.grabX = p.x - this.a.x;
      this.downX = p.x;
      return;
    }
    if (pointInRect(p, rect(B_X - 34, BENCH_Y - 100, 68, 140))) this.toast(HUMPH[this.humphs++ % HUMPH.length]);
  }
  private downX = 0;

  override pointerMove(p: Vec2): void {
    if (!this.dragging) return;
    this.a.x = clamp(p.x - this.grabX, A_HOME, B_X - 40);
  }

  override pointerUp(p: Vec2): void {
    if (!this.dragging) return;
    this.pointerMove(p);
    this.dragging = false;
    if (Math.abs(p.x - this.downX) < 6) {
      this.toast(HUMPH[this.humphs++ % HUMPH.length]);
      return;
    }
    if (B_X - this.a.x <= SHARE_GAP) {
      this.together = true;
      this.a.x = B_X - 56;
      this.timers.after(900, () => this.win('一把伞，两个人，和好了'));
    }
  }

  override pointerCancel(): void {
    this.dragging = false;
  }

  override debugTargets(): Record<string, Vec2> {
    return {
      a: { x: this.a.x, y: BENCH_Y - 20 },
      b: { x: B_X, y: BENCH_Y - 20 },
      nearB: { x: B_X - 56, y: BENCH_Y - 20 },
    };
  }

  override debugState(): Record<string, unknown> {
    return { ax: this.a.x, humphs: this.humphs, together: this.together };
  }
}

export const level56: LevelDef = {
  id: 'make-up',
  question: '让他们和好',
  hint: '下雨了，只有一个人带伞——把他沿长椅拖到另一个人身边',
  create: (host) => new MakeUpLevel(host),
};
