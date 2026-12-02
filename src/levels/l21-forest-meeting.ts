import { C, circlePath, ellipsePath, paint, roundRectPath, text, type G } from '../core/draw';
import { pointInRect, rect, rectCenter, type Vec2 } from '../core/geom';
import { ButtonGroup } from '../core/ui';
import { Level, type LevelDef } from './level';
import { fillBounds, optionButtons } from './kit';
import { drawElephant, drawFridgeBody, drawFridgeDoor, drawLion, drawMonkey, drawZebra } from './sprites';

type Who = 'zebra' | 'giraffe' | 'elephant' | 'monkey';
const OPTS: { key: Who; label: string }[] = [
  { key: 'zebra', label: '斑马' },
  { key: 'giraffe', label: '长颈鹿' },
  { key: 'elephant', label: '大象' },
  { key: 'monkey', label: '猴子' },
];
/** 角落里的冰箱（第 20 关那台） */
const FRIDGE = rect(44, 150, 84, 190);

/** 第 21 关：森林开大会，谁没来？——长颈鹿还在冰箱里（接第 20 关） */
class ForestMeetingLevel extends Level {
  private opts = new ButtonGroup();
  private door = { open: 0.1 };
  private found = false;
  private t = 0;

  override setup(): void {
    this.opts.buttons = optionButtons(
      this.host.bounds,
      OPTS.map((o) => o.label),
    );
  }

  override update(dt: number): void {
    this.t += dt;
    this.opts.update(dt);
  }

  override draw(g: G): void {
    const b = this.host.bounds;
    fillBounds(g, b, '#cfeec3');
    // 远处的树
    for (const [x, y, r] of [
      [140, 70, 40],
      [250, 58, 46],
      [360, 80, 38],
    ]) {
      g.fillStyle = '#8a5a35';
      g.fillRect(x - 6, y + r - 10, 12, 50);
      circlePath(g, x, y, r);
      paint(g, '#4fae5b');
    }
    // 会议横幅
    roundRectPath(g, 150, 120, 140, 32, 8);
    paint(g, C.white, C.ink, 3);
    text(g, '森林大会', 220, 137, { size: 18 });
    // 讲台 + 狮子主持
    roundRectPath(g, 190, 230, 60, 60, 6);
    paint(g, '#b98a56');
    drawLion(g, 220, 200, 0.95);
    // 到场的动物
    drawZebra(g, 186, 372, 0.75);
    drawElephant(g, 330, 330, 0.55);
    drawMonkey(g, 270, 380, 0.8);
    // 角落的冰箱：门缝里露出长颈鹿的脖子
    drawFridgeBody(g, FRIDGE);
    drawFridgeDoor(g, FRIDGE, this.door.open);
    // 门缝（左侧）里探出长颈鹿的脖子和头
    const out = this.found ? 1 : 0.55 + Math.sin(this.t / 500) * 0.05;
    const hx = FRIDGE.x + 6 - 30 * out;
    const hy = FRIDGE.y + 40 - 30 * out;
    g.beginPath();
    g.moveTo(FRIDGE.x + 12, FRIDGE.y + 90);
    g.lineTo(hx + 6, hy + 6);
    paint(g, null, C.ink, 14);
    paint(g, null, '#f6c344', 8);
    ellipsePath(g, hx, hy, 13, 8);
    paint(g, '#f6c344', C.ink, 3);
    for (const ox of [2, 9]) {
      g.beginPath();
      g.moveTo(hx + ox, hy - 6);
      g.lineTo(hx + ox, hy - 15);
      paint(g, null, C.ink, 2.5);
    }
    circlePath(g, hx - 4, hy - 2, 2);
    paint(g, C.ink, null);
    if (this.found) text(g, '！', hx + 4, hy - 34, { size: 28, color: C.pink, outline: { color: C.ink, width: 5 } });
    this.opts.draw(g);
  }

  private find(msg: string): void {
    this.found = true;
    this.tweens.to(this.door, { open: 0.5 }, 300);
    this.host.vibrate();
    this.timers.after(500, () => this.win(msg));
  }

  override pointerDown(p: Vec2): void {
    if (this.found) return;
    if (this.opts.pointerDown(p)) return;
    if (pointInRect(p, FRIDGE, 6) || pointInRect(p, rect(FRIDGE.x - 40, FRIDGE.y - 20, 50, 80))) {
      this.find('找到了！它还在上一关的冰箱里');
    }
  }

  override pointerMove(p: Vec2): void {
    this.opts.pointerMove(p);
  }

  override pointerUp(p: Vec2): void {
    if (this.found) return;
    const btn = this.opts.pointerUp(p);
    if (!btn) return;
    const who = OPTS[this.opts.buttons.indexOf(btn)].key;
    if (who === 'giraffe') return this.find('长颈鹿还在冰箱里——上一关你关的门');
    btn.shake.start();
    this.toast(who === 'elephant' ? '大象：我刚从冰箱出来，到了！' : '它不是就在那儿吗？');
  }

  override pointerCancel(): void {
    this.opts.cancel();
  }

  override debugTargets(): Record<string, Vec2> {
    const t: Record<string, Vec2> = { fridge: { x: FRIDGE.x + FRIDGE.w / 2, y: FRIDGE.y + 110 } };
    this.opts.buttons.forEach((b, i) => (t[`opt:${OPTS[i].key}`] = rectCenter(b.rect)));
    return t;
  }

  override debugState(): Record<string, unknown> {
    return { found: this.found };
  }
}

export const level21: LevelDef = {
  id: 'forest-meeting',
  question: '森林开大会，谁没来？',
  designHeight: 540,
  hint: '还记得上一关吗？角落里的冰箱门缝……',
  create: (host) => new ForestMeetingLevel(host),
};
