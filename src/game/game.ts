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

  /** 按当前字体折行 */
  wrap(s: string, maxWidth: number, size: number, weight: 'bold' | 'normal' = 'bold'): string[] {
    const g = this.g;
    g.font = font(size, weight);
    return wrapText(s, maxWidth, (t) => g.measureText(t).width);
  }

  start(): void {
    this.platform.onPointer((e) => {
      if (this.ads.busy) return;
      const p: Vec2 = { x: e.x, y: e.y };
      if (e.phase === 'down') {
        if (this.pointerId !== null) return; // 只处理单指
        this.pointerId = e.id;
        this.scene.pointerDown(p);
      } else if (e.id === this.pointerId) {
        if (e.phase === 'move') this.scene.pointerMove(p);
        else {
          this.pointerId = null;
          this.scene.pointerUp(p);
        }
      }
    });
    this.platform.onResize(() => {
      this.vp = this.platform.viewport();
      this.scene.layout(this.vp);
    });
    this.platform.onVisibility((visible) => {
      this.paused = !visible;
      this.last = this.platform.now();
    });
    this.goStart();
    this.last = this.platform.now();
    const frame = () => {
      const now = this.platform.now();
      // 切后台回来或卡顿时不要一次推进太多
      const dt = Math.min(50, Math.max(0, now - this.last));
      this.last = now;
      if (!this.paused && !this.ads.busy) this.scene.update(dt);
      this.render();
      this.platform.requestFrame(frame);
    };
    this.platform.requestFrame(frame);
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
