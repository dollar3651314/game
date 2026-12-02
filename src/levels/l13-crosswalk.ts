import { C, circlePath, paint, roundRectPath, text, type G } from '../core/draw';
import { pointInRect, rect, type Vec2 } from '../core/geom';
import { Level, type LevelDef } from './level';
import { fillBounds } from './kit';
import { drawPerson } from './sprites';

/** 红灯时长 */
export const RED_MS = 6000;
/** 红灯剩这么多时车辆开始在斑马线前停下（车先停，人再走） */
const CARS_STOP_MS = 1800;
const ROAD_TOP = 150;
const ROAD_BOTTOM = 290;
const ZEBRA_L = 150;
const ZEBRA_R = 250;
const START_Y = 386;
const END_Y = 128;
const RED_LINES = ['红灯停，绿灯行，等一等', '还是红灯哦，安全第一', '不着急，看倒计时'];

interface Car {
  x: number;
  y: number;
  dir: 1 | -1;
  color: string;
}

/** 第 13 关：安全地过马路——这关的「坑」是别着急，等绿灯再走 */
class CrosswalkLevel extends Level {
  private left = RED_MS;
  private green = false;
  private taps = 0;
  private walker = { y: START_Y };
  private crossing = false;
  private countSec = 6;
  private countLabel = '6';
  private cars: Car[] = [
    { x: 40, y: 200, dir: 1, color: C.blue },
    { x: 330, y: 254, dir: -1, color: C.pink },
  ];

  override update(dt: number): void {
    if (!this.green) {
      this.left -= dt;
      const sec = Math.max(1, Math.ceil(this.left / 1000));
      if (sec !== this.countSec) {
        this.countSec = sec;
        this.countLabel = String(sec);
      }
      if (this.left <= 0) {
        this.green = true;
        this.toast('绿灯亮了');
      }
    }
    const stopping = this.left <= CARS_STOP_MS;
    const b = this.host.bounds;
    for (const car of this.cars) {
      const front = car.x + car.dir * 36;
      // 车头快到斑马线时停车（已经在斑马线上的车继续开走）
      const nearZebra =
        car.dir === 1 ? front > ZEBRA_L - 30 && front < ZEBRA_L : front < ZEBRA_R + 30 && front > ZEBRA_R;
      if (stopping && nearZebra) continue;
      car.x += car.dir * dt * 0.22;
      if (car.dir === 1 && car.x > b.x + b.w + 60) car.x = b.x - 60;
      if (car.dir === -1 && car.x < b.x - 60) car.x = b.x + b.w + 60;
    }
  }

  override draw(g: G): void {
    const b = this.host.bounds;
    fillBounds(g, b, '#d9e7c8');
    g.fillStyle = '#c9c4b8';
    g.fillRect(b.x - 2, ROAD_TOP - 40, b.w + 4, 40);
    g.fillRect(b.x - 2, ROAD_BOTTOM, b.w + 4, 50);
    g.fillStyle = '#4a4f57';
    g.fillRect(b.x - 2, ROAD_TOP, b.w + 4, ROAD_BOTTOM - ROAD_TOP);
    // 斑马线
    g.fillStyle = C.white;
    for (let y = ROAD_TOP + 8; y < ROAD_BOTTOM - 8; y += 24) g.fillRect(ZEBRA_L, y, ZEBRA_R - ZEBRA_L, 12);
    // 车
    for (const car of this.cars) {
      roundRectPath(g, car.x - 36, car.y - 18, 72, 36, 10);
      paint(g, car.color);
      roundRectPath(g, car.x - 14 + car.dir * 6, car.y - 13, 26, 26, 5);
      paint(g, '#cfe9ff', C.ink, 2.5);
    }
    // 人行信号灯
    g.fillStyle = C.ink;
    g.fillRect(346, 300, 8, 90);
    roundRectPath(g, 318, 220, 64, 86, 10);
    paint(g, '#2d2f33');
    circlePath(g, 350, 246, 16);
    paint(g, this.green ? '#3a3a3a' : '#ff4040', null);
    circlePath(g, 350, 284, 16);
    paint(g, this.green ? '#2bd673' : '#3a3a3a', null);
    if (!this.green) text(g, this.countLabel, 350, 247, { size: 18, color: C.white });
    // 行人
    drawPerson(g, 200, this.walker.y, 0.62, { shirt: '#ffb020', mood: this.crossing ? 'happy' : 'neutral' });
  }

  override pointerDown(p: Vec2): void {
    if (this.crossing) return;
    if (!pointInRect(p, rect(160, this.walker.y - 112, 80, 116))) return;
    if (!this.green) {
      this.toast(RED_LINES[this.taps++ % RED_LINES.length]);
      return;
    }
    this.crossing = true;
    this.tweens.to(this.walker, { y: END_Y }, 1400);
    this.timers.after(1500, () => this.win('绿灯行，安全到达对面'));
  }

  override debugTargets(): Record<string, Vec2> {
    return { person: { x: 200, y: this.walker.y - 56 } };
  }

  override debugState(): Record<string, unknown> {
    return { green: this.green, taps: this.taps, crossing: this.crossing, left: this.left };
  }
}

export const level13: LevelDef = {
  id: 'crosswalk',
  question: '安全地过马路',
  hint: '别着急，等绿灯亮了再点他',
  create: (host) => new CrosswalkLevel(host),
};
