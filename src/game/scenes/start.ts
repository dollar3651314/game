import { CONFIG, HEALTH_ADVICE } from '../../config';
import { C, ellipsePath, paint, roundRectPath, text, type G } from '../../core/draw';
import { rect, rectCenter, type Rect, type Vec2 } from '../../core/geom';
import { Button, ButtonGroup } from '../../core/ui';
import { drawSheep } from '../../levels/kit';
import type { Viewport } from '../../platform/types';
import { drawTitle } from '../art';
import type { Game } from '../game';
import { column, type Scene } from '../scene';

/** 开始页：标题、开始/选关按钮、健康游戏忠告、著作权登记号 */
export class StartScene implements Scene {
  private col: Rect = rect(0, 0, 0, 0);
  private play = new Button(rect(0, 0, 0, 0), '开始游戏', { fill: C.pink, color: C.white, fontSize: 24 });
  private select = new Button(rect(0, 0, 0, 0), '选关', { fontSize: 20 });
  private ui = new ButtonGroup([this.play, this.select]);
  private advice: Rect = rect(0, 0, 0, 0);
  private t = 0;

  constructor(private readonly game: Game) {
    const cur = game.progress.current;
    if (cur > 0) this.play.label = `继续第 ${cur + 1} 关`;
  }

  layout(vp: Viewport): void {
    this.col = column(vp);
    const c = this.col;
    const adviceH = CONFIG.copyright.holder ? 140 : 122;
    this.advice = rect(c.x, c.y + c.h - adviceH, c.w, adviceH);
    const bw = Math.min(260, c.w);
    const by = this.advice.y - 24 - 56 - 14 - 52;
    this.play.rect = rect(c.x + (c.w - bw) / 2, by, bw, 60);
    this.select.rect = rect(c.x + (c.w - bw) / 2, by + 60 + 16, bw, 50);
  }

  update(dt: number): void {
    this.t += dt;
    this.ui.update(dt);
  }

  draw(g: G): void {
    const c = this.col;
    const titleY = c.y + Math.min(140, c.h * 0.17);
    // 按标题字数定字号（含描边留白），换名后不会溢出屏幕
    const size = Math.min(72, c.w / (CONFIG.title.length + 0.8));
    drawTitle(g, CONFIG.title, c.x + c.w / 2, titleY, size);
    text(g, '一本正经的题，不正经的答案', c.x + c.w / 2, titleY + size * 0.95, { size: 16, weight: 'normal' });

    // 坑 + 探头的羊
    const pitY = (titleY + size + this.play.rect.y) / 2 + 20;
    const cx = c.x + c.w / 2;
    const peek = Math.sin(this.t / 500) * 6;
    ellipsePath(g, cx, pitY, 92, 24);
    paint(g, C.ink, null);
    g.save();
    g.beginPath();
    g.rect(c.x, pitY - 140, c.w, 140);
    g.clip();
    drawSheep(g, cx + 12, pitY - 22 + peek, 1.3);
    g.restore();
    text(g, '坑', cx + 70, pitY - 30, { size: 22, color: C.pink, outline: { color: C.ink, width: 5 } });

    this.ui.draw(g);

    // 健康游戏忠告
    const a = this.advice;
    roundRectPath(g, a.x, a.y, a.w, a.h, 16);
    paint(g, 'rgba(255,250,240,0.85)', C.ink, 2);
    text(g, '健康游戏忠告', a.x + a.w / 2, a.y + 20, { size: 15 });
    const lineH = 20;
    const half = Math.ceil(HEALTH_ADVICE.length / 2);
    // 每行两句；按卡片宽度自适应字号，保证不溢出
    const longest = Math.max(...HEALTH_ADVICE.map((s) => s.length)) * 2;
    const adviceSize = Math.max(10, Math.min(13, Math.floor((a.w - 24) / longest)));
    for (let i = 0; i < half; i++) {
      const line = HEALTH_ADVICE.slice(i * 2, i * 2 + 2).join('');
      text(g, line, a.x + a.w / 2, a.y + 46 + i * lineH, { size: adviceSize, weight: 'normal' });
    }
    const reg = CONFIG.copyright.registrationNo || '（待登记）';
    text(g, `著作权登记号：${reg}`, a.x + a.w / 2, a.y + 46 + half * lineH + 8, { size: 12, weight: 'normal' });
    if (CONFIG.copyright.holder) {
      text(g, `著作权人：${CONFIG.copyright.holder}`, a.x + a.w / 2, a.y + 46 + half * lineH + 26, {
        size: 12,
        weight: 'normal',
      });
    }
  }

  pointerDown(p: Vec2): void {
    this.ui.pointerDown(p);
  }

  pointerMove(p: Vec2): void {
    this.ui.pointerMove(p);
  }

  pointerCancel(): void {
    this.ui.cancel();
  }

  pointerUp(p: Vec2): void {
    const b = this.ui.pointerUp(p);
    if (b === this.play) this.game.goPlay(this.game.progress.current);
    else if (b === this.select) this.game.goSelect();
  }

  debugPoints(): Record<string, Vec2> {
    return { start: rectCenter(this.play.rect), select: rectCenter(this.select.rect) };
  }
}
