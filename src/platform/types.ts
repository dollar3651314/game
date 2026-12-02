/**
 * 平台接口：游戏代码只通过它和运行环境打交道。
 * - douyin.ts：抖音小游戏（tt.* API）
 * - web.ts：浏览器（本地试玩 + Playwright 测试；广告用 2 秒假广告模拟）
 * 约定：除 src/platform/ 与入口文件外，任何代码不得直接访问 tt / window / document。
 */

export type PointerPhase = 'down' | 'move' | 'up' | 'cancel';

export interface PointerInput {
  phase: PointerPhase;
  /** 触点 id（多点触控时区分手指） */
  id: number;
  /** 逻辑像素坐标（与 Viewport.width/height 同一单位） */
  x: number;
  y: number;
}

export interface Viewport {
  /** 逻辑像素宽高 */
  width: number;
  height: number;
  /** 设备像素比 */
  pixelRatio: number;
  /** 顶部不可用区域（刘海/状态栏/抖音右上角胶囊按钮），逻辑像素 */
  safeTop: number;
  /** 底部不可用区域（Home 指示条），逻辑像素 */
  safeBottom: number;
}

/**
 * 激励视频结果：completed=看完（发奖励），cancelled=中途关闭，error=拉取/播放失败或超时，
 * unavailable=未配置广告位（没有尝试展示）
 */
export type RewardedResult = 'completed' | 'cancelled' | 'error' | 'unavailable';

export interface Platform {
  readonly name: 'douyin' | 'web';
  /** 已按 pixelRatio 设好尺寸的 2D 上下文；坐标系为逻辑像素（内部已 scale） */
  readonly ctx: CanvasRenderingContext2D;
  viewport(): Viewport;
  onPointer(cb: (e: PointerInput) => void): void;
  onResize(cb: () => void): void;
  /** 小游戏切到后台/回到前台 */
  onVisibility(cb: (visible: boolean) => void): void;
  requestFrame(cb: (timeMs: number) => void): void;
  now(): number;
  storageGet(key: string): string | null;
  storageSet(key: string, value: string): void;
  /** 同一时间只有一个请求；每个请求的 Promise 只结算一次 */
  showRewardedAd(): Promise<RewardedResult>;
  /** 放弃当前激励视频请求（超时用）：之后不再重试展示，迟到的回调被忽略 */
  abandonRewardedAd(): void;
  /** 返回是否真的展示了 */
  showInterstitialAd(): Promise<boolean>;
  /** 发起分享；返回 false 表示当前平台不支持（调用方给出提示） */
  share(opts: { title: string; query?: string }): boolean;
  vibrateShort(): void;
}
