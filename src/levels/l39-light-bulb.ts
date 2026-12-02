import { C, circlePath, paint, polyPath, roundRectPath, text, type G } from '../core/draw';
import { clamp, pointInCircle, pointInRect, rect, type Vec2 } from '../core/geom';
import { Drag } from '../core/drag';
import { Level, type LevelDef } from './level';
import { fillBounds } from './kit';

const SOCKET = { x: 200, y: 96 };
const SWITCH = rect(318, 190, 48, 70);
const NEW_HOME = { x: 96, y: 330 };

/** 灯泡，(x, y) 为灯头顶部中心 */
function drawBulb(g: G, x: number, y: number, state: 'broken' | 'off' | 'on'): void {
  if (state === 'on') {
    g.save();
    g.globalAlpha = 0.35;
    circlePath(g, x, y + 40, 70);
    g.fillStyle = '#fff3a0';
    g.fill();
    g.restore();
  }
  roundRectPath(g, x - 10, y, 20, 18, 3);
  paint(g, '#b8c0cc');
  circlePath(g, x, y + 38, 24);
  paint(g, state === 'on' ? '#fff3a0' : state === 'broken' ? '#9aa3ad' : '#eef6ff');
  if (state === 'broken') {
    g.beginPath();
    g.moveTo(x - 8, y + 26);
    g.lineTo(x + 2, y + 36);
    g.lineTo(x - 4, y + 44);
    g.lineTo(x + 8, y + 52);
    paint(g, null, C.ink, 2.5);
  }
}

/** 第 39 关：把坏灯泡换掉——必须先关开关断电，再换灯泡，最后开灯 */
class LightBulbLevel extends Level {
  private on = true;
  private replaced = false;
  private bulb = { x: NEW_HOME.x, y: NEW_HOME.y };
  private oldDrop = { y: SOCKET.y };
  private toggles = 0;
  private drag = new Drag({
    hit: (p) => !this.replaced && pointInCircle(p, this.bulb.x, this.bulb.y + 30, 34),
    anchor: () => this.bulb,
    onMove: (p) => {
      const b = this.host.bounds;
      this.bulb.x = clamp(p.x, b.x + 30, b.x + b.w - 30);
      this.bulb.y = clamp(p.y, b.y + 10, b.y + b.h - 60);
    },
    onEnd: (p) => {
      if (pointInCircle(p, SOCKET.x, SOCKET.y + 20, 50)) {
        if (this.on) {
          // 不断电直接换：失败并给出安全提示
          this.fail('危险！换灯泡前一定要先关开关断电', 1800);
          return;
        }
        this.replaced = true;
        this.bulb.x = SOCKET.x;
        this.bulb.y = SOCKET.y;
        this.tweens.to(this.oldDrop, { y: 320 }, 400);
        this.toast('换好了，开灯试试');
        return;
      }
      this.tweens.to(this.bulb, { x: NEW_HOME.x, y: NEW_HOME.y }, 250);
    },
  });

  override draw(g: G): void {
    const b = this.host.bounds;
    fillBounds(g, b, this.on && this.replaced ? '#fff8dc' : '#d9dce6');
    g.fillStyle = '#c9b08a';
    g.fillRect(b.x - 2, 360, b.w + 4, b.y + b.h - 358);
    // 天花板电线
    g.beginPath();
    g.moveTo(SOCKET.x, b.y - 2);
    g.lineTo(SOCKET.x, SOCKET.y);
    paint(g, null, C.ink, 4);
    polyPath(g, [
      [SOCKET.x - 30, SOCKET.y + 4],
      [SOCKET.x + 30, SOCKET.y + 4],
      [SOCKET.x + 16, SOCKET.y - 14],
      [SOCKET.x - 16, SOCKET.y - 14],
    ]);
    paint(g, '#59606b');
    // 旧灯泡（换下来后掉进纸盒）
    if (!this.replaced) drawBulb(g, SOCKET.x, SOCKET.y + 2, 'broken');
    else drawBulb(g, 250, this.oldDrop.y - 30, 'broken');
    // 桌子
    roundRectPath(g, 40, 374, 160, 12, 4);
    paint(g, '#b98a56');
    // 新灯泡
    drawBulb(g, this.bulb.x, this.bulb.y + (this.replaced ? 2 : 0), this.replaced ? (this.on ? 'on' : 'off') : 'off');
    if (!this.replaced) text(g, '新灯泡', NEW_HOME.x, NEW_HOME.y + 80, { size: 12, weight: 'normal' });
    // 开关
    roundRectPath(g, SWITCH.x, SWITCH.y, SWITCH.w, SWITCH.h, 8);
    paint(g, C.white);
    roundRectPath(g, SWITCH.x + 12, SWITCH.y + (this.on ? 10 : 34), 24, 26, 5);
    paint(g, this.on ? C.green : '#cfd6e0', C.ink, 3);
    text(g, this.on ? '开' : '关', SWITCH.x + SWITCH.w / 2, SWITCH.y + SWITCH.h + 14, { size: 14 });
    if (this.on && !this.replaced) {
      // 通电中的提示：电线上的小闪电
      const bx = SOCKET.x + 34;
      const by = SOCKET.y - 40;
      polyPath(g, [
        [bx + 4, by],
        [bx - 6, by + 14],
        [bx + 1, by + 14],
        [bx - 4, by + 26],
        [bx + 8, by + 10],
        [bx + 1, by + 10],
      ]);
      paint(g, '#ffb020', C.ink, 2);
    }
  }

  override pointerDown(p: Vec2): void {
    if (this.drag.down(p)) return;
    if (pointInRect(p, SWITCH, 10)) {
      this.on = !this.on;
      this.toggles++;
      if (this.on && this.replaced) {
        this.timers.after(500, () => this.win('先断电再换，安全又亮堂'));
      } else this.toast(this.on ? '开了（灯还是坏的）' : '断电了，可以安全换灯泡');
      return;
    }
    if (!this.replaced && pointInCircle(p, SOCKET.x, SOCKET.y + 40, 30)) {
      this.toast(this.on ? '还通着电呢！先关开关' : '把新灯泡拖上去换掉它');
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
    this.tweens.to(this.bulb, { x: NEW_HOME.x, y: NEW_HOME.y }, 250);
  }

  override debugTargets(): Record<string, Vec2> {
    return {
      switch: { x: SWITCH.x + SWITCH.w / 2, y: SWITCH.y + SWITCH.h / 2 },
      newBulb: { x: this.bulb.x, y: this.bulb.y + 30 },
      socket: { x: SOCKET.x, y: SOCKET.y + 50 },
      oldBulb: { x: SOCKET.x, y: SOCKET.y + 40 },
    };
  }

  override debugState(): Record<string, unknown> {
    return { on: this.on, replaced: this.replaced, toggles: this.toggles };
  }
}

export const level39: LevelDef = {
  id: 'light-bulb',
  question: '把坏灯泡换掉',
  hint: '安全第一：先关开关断电，再换灯泡，最后开灯',
  create: (host) => new LightBulbLevel(host),
};
