import { CONFIG } from '../../config';
import { C, paint, roundRectPath, text, type G } from '../../core/draw';
import {
  fitContain,
  pointInRect,
  rect,
  rectCenter,
  toDesign,
  toScreen,
  type Fit,
  type Rect,
  type Vec2,
} from '../../core/geom';
import { Timers } from '../../core/timers';
import { Ease, Tweens } from '../../core/tween';
import { Button, ButtonGroup, Toast } from '../../core/ui';
import { STAGE, type Level, type LevelDef, type LevelHost } from '../../levels/level';
import type { PointerInput, Viewport } from '../../platform/types';
import { drawAdIcon } from '../art';
import type { Game } from '../game';
import { column, type Scene } from '../scene';

const CONFETTI_N = 36;
const CONFETTI_COLORS = [C.bg, C.white, C.green, C.blue, '#9b6bff'];

/** 每局会话里已经解锁过提示的关卡（看过一次广告，本次启动内再点免费） */
const hintUnlocked = new Set<string>();

/** 游戏页：顶栏 + 题目 + 关卡舞台 + 提示按钮 + 过关浮层 */
export class PlayScene implements Scene {
  private readonly def: LevelDef;
  private level!: Level;
  private vp!: Viewport;
  private col: Rect = rect(0, 0, 0, 0);
  private stage: Rect = rect(0, 0, 0, 0);
  private fit: Fit = fitContain(rect(0, 0, STAGE, STAGE), STAGE, STAGE);
  private questionLines: string[] = [];
  private titleRect: Rect = rect(0, 0, 0, 0);
  private questionSize = 28;
  private readonly toast = new Toast();
  private readonly timers = new Timers();
  private readonly tweens = new Tweens();

  private menu = new Button(rect(0, 0, 0, 0), '选关', { fontSize: 16 });
  private restart = new Button(rect(0, 0, 0, 0), '重来', { fontSize: 16 });
  private hint = new Button(rect(0, 0, 0, 0), '提示', { fontSize: 18 });
  private hud = new ButtonGroup([this.menu, this.restart, this.hint]);

  private next = new Button(rect(0, 0, 0, 0), '下一关', { fontSize: 22 });
  private share = new Button(rect(0, 0, 0, 0), '分享给朋友', { fontSize: 18, fill: C.bg });
  private winUi = new ButtonGroup([this.next]);
  private won: { msg: string; pop: number } | null = null;
  private failed = false;
  private levelHasPointer = false;
  private hintsShown = 0;
  /** 过关后经过的时间（彩带动画用） */
  private winT = 0;

  constructor(
    private readonly game: Game,
    private readonly index: number,
  ) {
    this.def = game.levels[index];
    this.hint.icon = drawAdIcon;
  }

  private get isLast(): boolean {
    return this.index === this.game.levels.length - 1;
  }

  // ---------------- 布局 ----------------
  layout(vp: Viewport): void {
    this.vp = vp;
    this.col = column(vp);
    const c = this.col;
    const barH = 44;
    this.menu.rect = rect(c.x + c.w - 64, c.y, 64, barH);
    this.restart.rect = rect(c.x + c.w - 64 - 10 - 64, c.y, 64, barH);
    const qTop = c.y + barH + 14;
    // 题目：优先一行（字号不小于 24），否则两行，再不行就缩字号
    const fitQ = (maxLines: number, minSize: number) => {
      for (let size = 30; size >= minSize; size -= 2) {
        const lines = this.game.wrap(this.def.question, c.w, size);
        if (lines.length <= maxLines) {
          this.questionSize = size;
          this.questionLines = lines;
          return true;
        }
      }
      return false;
    };
    if (!fitQ(1, 24) && !fitQ(2, 16)) {
      this.questionSize = 16;
      this.questionLines = this.game.wrap(this.def.question, c.w, 16);
    }
    const qH = this.questionLines.length * this.questionSize * 1.2;
    this.titleRect = rect(c.x, qTop, c.w, qH);
    const footH = 50;
    const stageTop = qTop + qH + 12;
    this.stage = rect(c.x, stageTop, c.w, c.y + c.h - footH - 12 - stageTop);
    this.hint.rect = rect(c.x + c.w - 112, c.y + c.h - footH + 2, 112, 46);
    const inner = rect(this.stage.x + 4, this.stage.y + 4, this.stage.w - 8, this.stage.h - 8);
    this.fit = fitContain(inner, STAGE, this.def.designHeight ?? STAGE);
    // 过关浮层按钮
    const bw = Math.min(220, this.stage.w - 40);
    const cx = this.stage.x + this.stage.w / 2;
    const by = this.stage.y + this.stage.h * 0.66;
    this.next.rect = rect(cx - bw / 2, by, bw, 58);
    this.share.rect = rect(cx - bw / 2, by + 74, bw, 50);
    this.startLevel();
  }

  private host(): LevelHost {
    const fit = this.fit;
    // 题目栏在设计坐标里的位置（给 titleInteractive 的关卡自己绘制、拖动题目用）
    const t = this.titleRect;
    const tl = toDesign(fit, { x: t.x, y: t.y });
    return {
      title: {
        rect: rect(tl.x, tl.y, t.w / fit.scale, t.h / fit.scale),
        size: this.questionSize / fit.scale,
        lineHeight: (this.questionSize * 1.2) / fit.scale,
        lines: this.questionLines,
      },
      bounds: fit.visible,
      unitPx: fit.scale,
      toast: (msg, ms) => this.toast.show(msg, ms),
      win: (msg) => this.onWin(msg),
      fail: (msg, after = 1200) => {
        this.failed = true;
        this.toast.show(msg, after + 200);
        this.timers.after(after, () => this.startLevel());
      },
      random: Math.random,
      vibrate: () => this.game.platform.vibrateShort(),
      now: () => this.game.platform.now(),
    };
  }

  private startLevel(): void {
    this.timers.clear();
    this.won = null;
    this.failed = false;
    this.levelHasPointer = false;
    this.touches.clear();
    this.level = this.def.create(this.host());
    this.level.setup();
  }

  private onWin(msg: string): void {
    if (this.won) return;
    this.won = { msg, pop: 0 };
    this.winT = 0;
    this.tweens.to(this.won, { pop: 1 }, 380, Ease.outBack);
    this.game.progress.markCleared(this.index);
    this.game.ads.recordWin();
    this.next.label = this.isLast ? '再玩一遍' : '下一关';
    this.winUi.buttons = this.isLast ? [this.next, this.share] : [this.next];
    this.toast.hide();
  }

  private async goNext(): Promise<void> {
    await this.game.ads.maybeInterstitial();
    this.game.goPlay(this.isLast ? 0 : this.index + 1);
  }

  private async askHint(): Promise<void> {
    const show = () => {
      this.hintsShown++;
      this.toast.show(`提示：${this.def.hint}`, 3600);
    };
    if (hintUnlocked.has(this.def.id)) return show();
    const r = await this.game.ads.rewardedForHint();
    if (r === 'cancelled') {
      this.toast.show('看完视频才能拿到提示哦', 2000);
      return;
    }
    hintUnlocked.add(this.def.id);
    if (r === 'free') {
      this.hintsShown++;
      this.toast.show(`视频暂时没加载出来，这次免费送你——${this.def.hint}`, 4200);
      return;
    }
    if (r === 'unavailable') {
      this.hintsShown++;
      this.toast.show(`直接送你一次提示：${this.def.hint}`, 4200);
      return;
    }
    show();
  }

  // ---------------- 帧 ----------------
  update(dt: number): void {
    this.timers.update(dt);
    this.tweens.update(dt);
    this.toast.update(dt);
    this.hud.update(dt);
    this.winUi.update(dt);
    if (this.won) this.winT += dt;
    this.level.tick(dt);
  }

  draw(g: G): void {
    const c = this.col;
    // 顶栏：关卡号 + 进度点
    const n = this.game.levels.length;
    const pillW = 92;
    roundRectPath(g, c.x, c.y + 4, pillW, 36, 18);
    paint(g, C.ink, null);
    text(g, `第 ${this.index + 1} 关`, c.x + pillW / 2, c.y + 23, { size: 19, color: C.bg });
    const dotsL = c.x + pillW + 10;
    const dotsR = this.restart.rect.x - 10;
    const dw = (dotsR - dotsL - (n - 1) * 4) / n;
    if (dw >= 6) {
      for (let i = 0; i < n; i++) {
        roundRectPath(g, dotsL + i * (dw + 4), c.y + 18, dw, 8, 4);
        paint(g, i <= this.index ? C.ink : 'rgba(27,26,23,0.18)', null);
      }
    } else if (dotsR - dotsL > 16) {
      // 关卡多、屏幕窄时放不下一关一个点，改成连续进度条
      roundRectPath(g, dotsL, c.y + 18, dotsR - dotsL, 8, 4);
      paint(g, 'rgba(27,26,23,0.18)', null);
      roundRectPath(g, dotsL, c.y + 18, Math.max(8, ((dotsR - dotsL) * (this.index + 1)) / n), 8, 4);
      paint(g, C.ink, null);
    }
    // 题目（titleInteractive 的关卡自己画题目，见下方 drawOverlay）
    if (!this.def.titleInteractive) {
      const qTop = c.y + 44 + 14;
      this.questionLines.forEach((l, i) =>
        text(g, l, c.x, qTop + (i + 0.5) * this.questionSize * 1.2, {
          size: this.questionSize,
          align: 'left',
          weight: 900,
        }),
      );
    }
    // 舞台
    const s = this.stage;
    g.save();
    roundRectPath(g, s.x, s.y, s.w, s.h, 26);
    g.fillStyle = C.card;
    g.fill();
    g.clip();
    g.save();
    g.translate(this.fit.offsetX, this.fit.offsetY);
    g.scale(this.fit.scale, this.fit.scale);
    this.level.draw(g);
    g.restore();
    if (this.won) this.drawWin(g);
    this.toast.draw(g, s.x + s.w / 2, s.y + 14, s.w * 0.88, (m, w) => this.game.wrap(m, w, 15, 'normal'));
    g.restore();
    roundRectPath(g, s.x, s.y, s.w, s.h, 26);
    paint(g, null, C.ink, 4);
    if (this.def.titleInteractive) {
      // 不裁剪的关卡浮层：题目栏 + 被拖出舞台的东西
      g.save();
      g.translate(this.fit.offsetX, this.fit.offsetY);
      g.scale(this.fit.scale, this.fit.scale);
      this.level.drawOverlay(g);
      g.restore();
    }
    // 底栏
    text(g, '卡住了？看个短视频拿提示', c.x, this.hint.rect.y + 23, {
      size: 13,
      align: 'left',
      weight: 'normal',
      color: 'rgba(27,26,23,0.75)',
    });
    this.hud.draw(g);
  }

  private drawWin(g: G): void {
    const s = this.stage;
    const k = this.won ? this.won.pop : 1;
    g.save();
    g.globalAlpha = Math.min(1, k * 1.5);
    g.fillStyle = this.isLast ? 'rgba(255,79,123,0.94)' : 'rgba(47,124,246,0.94)';
    g.fillRect(s.x, s.y, s.w, s.h);
    g.restore();
    const cx = s.x + s.w / 2;
    if (this.isLast) this.drawConfetti(g);
    const titleY = s.y + s.h * 0.3;
    g.save();
    g.translate(cx, titleY);
    g.scale(k, k);
    text(g, this.isLast ? '全部通关！' : '过关！', 0, 0, {
      size: 46,
      weight: 900,
      color: C.white,
      outline: { color: C.ink, width: 8 },
    });
    g.restore();
    const msg = this.isLast
      ? `${this.game.levels.length} 关全部通关！谢谢你一路玩到这里，你的脑回路够弯。分享给朋友，看他能撑到第几关。`
      : (this.won?.msg ?? '');
    const lines = this.game.wrap(msg, Math.min(300, s.w - 48), 17, 'normal');
    lines.forEach((l, i) => text(g, l, cx, titleY + 56 + i * 26, { size: 17, weight: 'normal', color: C.white }));
    this.winUi.draw(g);
  }

  /** 全部通关的彩带：从舞台上方飘落（不分配新对象） */
  private drawConfetti(g: G): void {
    const s = this.stage;
    const t = this.winT;
    for (let i = 0; i < CONFETTI_N; i++) {
      const x = s.x + ((((i * 53 + Math.sin(t / 400 + i) * 20) % s.w) + s.w) % s.w);
      const y = s.y + ((i * 41 + t * (0.06 + (i % 5) * 0.012)) % (s.h + 20)) - 10;
      g.save();
      g.translate(x, y);
      g.rotate(t / 300 + i);
      g.fillStyle = CONFETTI_COLORS[i % CONFETTI_COLORS.length];
      g.fillRect(-5, -3, 10, 6);
      g.restore();
    }
  }

  // ---------------- 输入 ----------------
  pointerDown(p: Vec2): void {
    if (this.won) {
      this.winUi.pointerDown(p);
      return;
    }
    if (this.hud.pointerDown(p)) return;
    if (this.failed || this.level.finished) return;
    const inTitle = !!this.def.titleInteractive && pointInRect(p, this.titleRect, 6);
    if (!inTitle && !pointInRect(p, this.stage)) return;
    this.levelHasPointer = true;
    this.level.pointerDown(toDesign(this.fit, p));
  }

  /** 多点触控：只对 multiTouch 关卡转发；按下必须落在舞台内 */
  private touches = new Set<number>();

  touch(e: PointerInput): void {
    if (!this.def.multiTouch) return;
    if (e.phase === 'down') {
      if (this.won || this.failed || this.level.finished || !pointInRect(e, this.stage)) return;
      this.touches.add(e.id);
    } else if (!this.touches.has(e.id)) return;
    if (e.phase === 'up' || e.phase === 'cancel') this.touches.delete(e.id);
    if (this.level.finished && e.phase !== 'up' && e.phase !== 'cancel') return;
    this.level.touch(e.phase, e.id, toDesign(this.fit, e));
  }

  touchCancel(): void {
    for (const id of this.touches) this.level.touch('cancel', id, { x: 0, y: 0 });
    this.touches.clear();
  }

  pointerCancel(): void {
    this.hud.cancel();
    this.winUi.cancel();
    if (this.levelHasPointer) {
      this.levelHasPointer = false;
      this.level.pointerCancel();
    }
  }

  pointerMove(p: Vec2): void {
    if (this.won) return this.winUi.pointerMove(p);
    this.hud.pointerMove(p);
    if (this.levelHasPointer && !this.level.finished) this.level.pointerMove(toDesign(this.fit, p));
  }

  pointerUp(p: Vec2): void {
    if (this.won) {
      const b = this.winUi.pointerUp(p);
      if (b === this.next) void this.goNext();
      else if (b === this.share && !this.game.platform.share({ title: CONFIG.share.title })) {
        this.toast.show('当前环境不支持分享，去抖音里试试吧');
      }
      return;
    }
    const b = this.hud.pointerUp(p);
    if (b === this.menu) return this.game.goSelect();
    if (b === this.restart) return this.startLevel();
    if (b === this.hint) {
      void this.askHint();
      return;
    }
    if (this.levelHasPointer) {
      this.levelHasPointer = false;
      if (!this.level.finished) this.level.pointerUp(toDesign(this.fit, p));
    }
  }

  // ---------------- 测试钩子 ----------------
  debugPoints(): Record<string, Vec2> {
    const pts: Record<string, Vec2> = {
      menu: rectCenter(this.menu.rect),
      restart: rectCenter(this.restart.rect),
      hint: rectCenter(this.hint.rect),
    };
    if (this.won) {
      pts.next = rectCenter(this.next.rect);
      if (this.isLast) pts.share = rectCenter(this.share.rect);
    }
    for (const [k, v] of Object.entries(this.level.debugTargets())) pts[`t:${k}`] = toScreen(this.fit, v);
    return pts;
  }

  debugState(): Record<string, unknown> {
    return {
      level: this.index,
      levelId: this.def.id,
      won: !!this.won,
      failed: this.failed,
      toast: this.toast.visible ? this.toast.message : '',
      hintsShown: this.hintsShown,
      wrapCacheSize: this.game.wrapCacheSize,
      viewport: { w: this.vp.width, h: this.vp.height },
      state: this.level.debugState(),
    };
  }
}
