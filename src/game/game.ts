import { C, font, wrapText, type G } from '../core/draw';
import type { Vec2 } from '../core/geom';
import { LEVELS } from '../levels';
import type { LevelDef } from '../levels/level';
import type { Platform, Viewport } from '../platform/types';
import { AdService } from './ads';
import { Progress } from './progress';
import type { Scene } from './scene';
import { LevelSelectScene } from './scenes/levelSelect';
import { PlayScene } from './scenes/play';
import { StartScene } from './scenes/start';

/** 游戏总控：主循环、场景切换、输入分发。 */
export class Game {
  readonly progress: Progress;
  readonly ads: AdService;
  readonly levels: readonly LevelDef[] = LEVELS;
  private scene!: Scene;
  private sceneName = '';
  private last = 0;
  private paused = false;
  private pointerId: number | null = null;
  private vp: Viewport;

  constructor(readonly platform: Platform) {
    this.progress = new Progress(
      { get: (k) => platform.storageGet(k), set: (k, v) => platform.storageSet(k, v) },
      this.levels.map((l) => l.id),
    );
    this.ads = new AdService(platform);
    this.vp = platform.viewport();
  }

  get g(): G {
    return this.platform.ctx;
  }

  private wrapCache = new Map<string, string[]>();

  /** 按当前字体折行。结果按（文本、宽度、字号）缓存，避免每帧重复测量 */
  wrap(s: string, maxWidth: number, size: number, weight: 'bold' | 'normal' = 'bold'): string[] {
    const key = `${size}|${weight}|${Math.round(maxWidth)}|${s}`;
    const hit = this.wrapCache.get(key);
    if (hit) return hit;
    const g = this.g;
    g.font = font(size, weight);
    const lines = wrapText(s, maxWidth, (t) => g.measureText(t).width);
    if (this.wrapCache.size >= 128) this.wrapCache.clear();
    this.wrapCache.set(key, lines);
    return lines;
  }

  /** 测试用：当前折行缓存条目数 */
  get wrapCacheSize(): number {
    return this.wrapCache.size;
  }

  start(): void {
    this.platform.onPointer((e) => {
      if (this.ads.busy) return;
      const p: Vec2 = { x: e.x, y: e.y };
      // 多点触控：声明了 multiTouch 的关卡额外收到每根手指的事件（带 id）；单指流程照常（按钮等）
      this.scene.touch?.(e);
      if (e.phase === 'down') {
        if (this.pointerId !== null) return; // 只处理单指
        this.pointerId = e.id;
        this.scene.pointerDown(p);
      } else if (e.id === this.pointerId) {
        if (e.phase === 'move') this.scene.pointerMove(p);
        else if (e.phase === 'up') {
          this.pointerId = null;
          this.scene.pointerUp(p);
        } else this.cancelPointer();
      }
    });
    this.platform.onResize(() => {
      this.vp = this.platform.viewport();
      this.scene.layout(this.vp);
    });
    this.platform.onVisibility((visible) => {
      this.paused = !visible;
      this.last = this.platform.now();
      // 切后台时可能收不到 touchend/touchcancel：主动取消当前触摸，避免输入卡死（如倒水一直倒）
      this.cancelPointer();
      // 后台期间计时器可能被冻结，回前台按墙钟检查广告是否超时
      if (visible) this.ads.poll(this.last);
    });
    this.goStart();
    this.last = this.platform.now();
    const frame = () => {
      const now = this.platform.now();
      // 切后台回来或卡顿时不要一次推进太多
      const dt = Math.min(50, Math.max(0, now - this.last));
      this.last = now;
      this.ads.poll(now);
      if (!this.paused && !this.ads.busy) this.scene.update(dt);
      this.render();
      this.platform.requestFrame(frame);
    };
    this.platform.requestFrame(frame);
  }

  /** 取消当前触摸（不算点击） */
  cancelPointer(): void {
    this.scene.touchCancel?.();
    if (this.pointerId === null) return;
    this.pointerId = null;
    this.scene.pointerCancel();
  }

  private render(): void {
    const g = this.g;
    g.fillStyle = C.bg;
    g.fillRect(0, 0, this.vp.width, this.vp.height);
    this.scene.draw(g);
  }

  private go(name: string, scene: Scene): void {
    this.sceneName = name;
    this.scene = scene;
    this.pointerId = null;
    scene.layout(this.vp);
  }

  goStart(): void {
    this.go('start', new StartScene(this));
  }

  goSelect(): void {
    this.go('select', new LevelSelectScene(this));
  }

  goPlay(index: number): void {
    const i = Math.max(0, Math.min(index, this.levels.length - 1));
    this.progress.setCurrent(i);
    this.go('play', new PlayScene(this, i));
  }

  // ---------- 测试钩子（web 入口挂到 window.__zg） ----------
  debugState(): Record<string, unknown> {
    return {
      scene: this.sceneName,
      adBusy: this.ads.busy,
      unlocked: this.progress.unlocked,
      ...(this.scene.debugState?.() ?? {}),
    };
  }

  debugPoint(name: string): Vec2 | null {
    return this.scene.debugPoints?.()[name] ?? null;
  }

  debugPoints(): Record<string, Vec2> {
    return this.scene.debugPoints?.() ?? {};
  }
}
