import { C, circlePath, paint, roundRectPath, text, type G } from '../core/draw';
import { clamp, pointInCircle, pointInRect, rect, type Vec2 } from '../core/geom';
import { Drag } from '../core/drag';
import { Level, type LevelDef } from './level';
import { fillBounds } from './kit';
import { drawPerson } from './sprites';

const FEET_Y = 330;
const FRIENDS = [
  { x: 50, shirt: C.pink },
  { x: 96, shirt: C.green },
  { x: 142, shirt: '#ffb020' },
  { x: 188, shirt: '#9b6bff' },
];
const SPOT = { x: 232, y: FEET_Y };
const GROUP = rect(16, 210, 250, 150);
const CAM = rect(266, 196, 76, 52);
const SHUTTER = { x: 326, y: 188 };
const TIMER = rect(276, 218, 56, 22);
const PH_HOME = { x: 362, y: 352 };
/** 定时拍照倒计时 */
export const TIMER_MS = 3000;

type Shot = 'none' | 'missing' | 'blur' | 'all';

/** 第 23 关：拍一张所有人的合照——开定时，3 秒内把摄影师拖进队伍 */
class GroupPhotoLevel extends Level {
  private ph = { x: PH_HOME.x, y: PH_HOME.y };
  private inGroup = false;
  private countdown = 0;
  private countSec = 0;
  private countLabel = '';
  private shot: Shot = 'none';
  private shotMs = 0;
  private flash = { a: 0 };
  private shots = 0;
  private blurs = 0;
  private drag = new Drag({
    hit: (p) => !this.inGroup && pointInRect(p, rect(this.ph.x - 26, this.ph.y - 100, 52, 104)),
    anchor: () => this.ph,
    onMove: (p) => {
      const b = this.host.bounds;
      this.ph.x = clamp(p.x, b.x + 20, b.x + b.w - 20);
      this.ph.y = clamp(p.y, b.y + 100, b.y + b.h - 4);
    },
    onEnd: (p) => {
      if (!pointInRect(p, GROUP)) return this.goHome();
      if (this.countdown <= 0) {
        this.toast('那谁来按快门？');
        return this.goHome();
      }
      this.inGroup = true;
      this.tweens.to(this.ph, { x: SPOT.x, y: SPOT.y }, 160);
    },
  });

  private goHome(): void {
    this.tweens.to(this.ph, { x: PH_HOME.x, y: PH_HOME.y }, 300);
  }

  override update(dt: number): void {
    if (this.shotMs > 0) this.shotMs = Math.max(0, this.shotMs - dt);
    if (this.countdown <= 0) return;
    this.countdown -= dt;
    const sec = this.countdown > 0 ? Math.ceil(this.countdown / 1000) : 0;
    if (sec !== this.countSec) {
      this.countSec = sec;
      this.countLabel = sec > 0 ? String(sec) : '';
    }
    if (this.countdown <= 0) this.snap(this.inGroup ? 'all' : 'blur');
  }

  private snap(shot: Shot): void {
    this.shot = shot;
    this.shots++;
    this.shotMs = 1800;
    this.flash.a = 1;
    this.tweens.to(this.flash, { a: 0 }, 300);
    if (shot === 'all') {
      this.timers.after(900, () => this.win('五个人全到齐，摄影师终于在照片里了'));
    } else if (shot === 'blur') {
      this.blurs++;
      this.toast('拍到他狂奔的糊照……再来一次？');
      if (this.drag.dragging) this.drag.cancel();
      this.goHome();
    } else {
      this.toast('照片里永远少一个人：拍照的那个');
    }
  }

  override draw(g: G): void {
    const b = this.host.bounds;
    fillBounds(g, b, '#d8f0ff');
    g.fillStyle = '#9ed27a';
    g.fillRect(b.x - 2, 300, b.w + 4, b.y + b.h - 298);
    // 远处的山
    g.beginPath();
    g.moveTo(b.x - 2, 300);
    g.lineTo(90, 200);
    g.lineTo(180, 300);
    g.lineTo(260, 170);
    g.lineTo(b.x + b.w + 2, 300);
    g.closePath();
    paint(g, '#b6d8a0', null);
    for (const f of FRIENDS) drawPerson(g, f.x, FEET_Y, 0.6, { shirt: f.shirt, mood: 'happy' });
    // 三脚架相机
    g.strokeStyle = C.ink;
    g.lineWidth = 5;
    g.beginPath();
    g.moveTo(304, 248);
    g.lineTo(280, 340);
    g.moveTo(304, 248);
    g.lineTo(328, 340);
    g.moveTo(304, 248);
    g.lineTo(304, 344);
    g.stroke();
    roundRectPath(g, CAM.x, CAM.y, CAM.w, CAM.h, 8);
    paint(g, '#3d4a63');
    circlePath(g, CAM.x - 2, CAM.y + 24, 15);
    paint(g, '#9fd3ff', C.ink, 4);
    circlePath(g, SHUTTER.x, SHUTTER.y, 9);
    paint(g, C.pink, C.ink, 3);
    roundRectPath(g, TIMER.x, TIMER.y, TIMER.w, TIMER.h, 8);
    paint(g, this.countdown > 0 ? C.bg : C.white, C.ink, 2.5);
    text(g, '定时', TIMER.x + TIMER.w / 2, TIMER.y + 12, { size: 13 });
    if (this.countdown > 0) {
      circlePath(g, CAM.x + 10, CAM.y + 10, 4);
      paint(g, Math.floor(this.countdown / 250) % 2 ? '#ff4040' : '#661111', null);
      text(g, this.countLabel, 304, 150, { size: 44, color: C.white, outline: { color: C.ink, width: 7 } });
    }
    // 摄影师
    drawPerson(g, this.ph.x, this.ph.y, 0.6, {
      shirt: C.blue,
      mood: this.inGroup ? 'happy' : this.drag.dragging ? 'surprised' : 'neutral',
    });
    if (this.flash.a > 0) {
      g.save();
      g.globalAlpha = this.flash.a;
      g.fillStyle = C.white;
      g.fillRect(b.x, b.y, b.w, b.h);
      g.restore();
    }
    if (this.shotMs > 0) this.drawPhoto(g);
  }

  /** 拍出来的照片（拍立得） */
  private drawPhoto(g: G): void {
    g.save();
    g.translate(110, 70);
    g.rotate(-0.06);
    roundRectPath(g, -70, -50, 140, 112, 6);
    paint(g, C.white, C.ink, 3);
    g.fillStyle = '#d8f0ff';
    g.fillRect(-60, -40, 120, 80);
    const n = this.shot === 'missing' ? 4 : 5;
    for (let i = 0; i < n; i++) {
      const x = -48 + i * 24;
      if (this.shot === 'blur' && i === 4) {
        // 糊成一道的摄影师
        g.save();
        g.globalAlpha = 0.5;
        for (let k = 0; k < 4; k++) {
          circlePath(g, x - 8 + k * 6, 6, 7);
          paint(g, '#ffd9b8', null);
        }
        g.restore();
        continue;
      }
      circlePath(g, x, 6, 7);
      paint(g, '#ffd9b8', C.ink, 2);
      g.fillStyle = i === 4 ? C.blue : FRIENDS[i].shirt;
      g.fillRect(x - 7, 14, 14, 16);
    }
    g.restore();
  }

  override pointerDown(p: Vec2): void {
    if (this.drag.down(p)) return;
    if (pointInCircle(p, SHUTTER.x, SHUTTER.y, 22)) {
      if (this.countdown <= 0) this.snap('missing');
      return;
    }
    if (pointInRect(p, TIMER, 6) && this.countdown <= 0) {
      this.countdown = TIMER_MS;
      this.toast('定时 3 秒！快跑！');
    }
  }

  override pointerMove(p: Vec2): void {
    this.drag.move(p);
  }

  override pointerUp(p: Vec2): void {
    this.drag.up(p);
  }

  override pointerCancel(): void {
    if (!this.drag.dragging) return;
    this.drag.cancel();
    this.goHome();
  }

  override debugTargets(): Record<string, Vec2> {
    return {
      shutter: { ...SHUTTER },
      timer: { x: TIMER.x + TIMER.w / 2, y: TIMER.y + TIMER.h / 2 },
      photographer: { x: this.ph.x, y: this.ph.y - 50 },
      group: { x: SPOT.x, y: SPOT.y - 50 },
    };
  }

  override debugState(): Record<string, unknown> {
    return {
      shots: this.shots,
      blurs: this.blurs,
      inGroup: this.inGroup,
      counting: this.countdown > 0,
      shot: this.shot,
    };
  }
}

export const level23: LevelDef = {
  id: 'group-photo',
  question: '拍一张所有人的合照',
  hint: '先点相机上的「定时」，再在 3 秒内把摄影师拖进队伍',
  create: (host) => new GroupPhotoLevel(host),
};
