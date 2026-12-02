/**
 * 我们实际用到的抖音小游戏 tt API 的最小类型声明（手写，非官方）。
 * 依据：developer.open-douyin.com 小游戏文档（新手教程 / 激励视频 / 插屏广告）。
 * 标注「未核实」的字段在官方文档里没查到确切说明，代码里都做了存在性判断。
 */

interface TTTouch {
  identifier: number;
  clientX: number;
  clientY: number;
}

interface TTTouchEvent {
  touches: TTTouch[];
  changedTouches: TTTouch[];
}

interface TTSystemInfo {
  windowWidth: number;
  windowHeight: number;
  pixelRatio: number;
  /** 未核实：抖音小游戏是否返回 safeArea */
  safeArea?: { top: number; bottom: number; left: number; right: number; width: number; height: number };
  statusBarHeight?: number;
}

interface TTRewardedVideoAd {
  show(): Promise<void>;
  load(): Promise<void>;
  onClose(cb: (res?: { isEnded?: boolean; count?: number }) => void): void;
  offClose?(cb: (res?: { isEnded?: boolean; count?: number }) => void): void;
  onError(cb: (err: { errCode?: number; errMsg?: string }) => void): void;
  offError?(cb: (err: { errCode?: number; errMsg?: string }) => void): void;
}

interface TTInterstitialAd {
  show(): Promise<void>;
  load(): Promise<void>;
  onClose(cb: () => void): void;
  onError(cb: (err: { errCode?: number; errMsg?: string }) => void): void;
  destroy?(): void;
}

interface TTCanvas {
  width: number;
  height: number;
  getContext(type: '2d'): CanvasRenderingContext2D;
}

interface TTApi {
  createCanvas(): TTCanvas;
  getSystemInfoSync(): TTSystemInfo;
  onTouchStart(cb: (e: TTTouchEvent) => void): void;
  onTouchMove(cb: (e: TTTouchEvent) => void): void;
  onTouchEnd(cb: (e: TTTouchEvent) => void): void;
  onTouchCancel(cb: (e: TTTouchEvent) => void): void;
  onShow?(cb: () => void): void;
  onHide?(cb: () => void): void;
  setStorageSync(key: string, data: string): void;
  getStorageSync(key: string): unknown;
  createRewardedVideoAd(opts: { adUnitId: string }): TTRewardedVideoAd;
  createInterstitialAd(opts: { adUnitId: string }): TTInterstitialAd;
  shareAppMessage(opts: { title?: string; imageUrl?: string; query?: string }): void;
  showShareMenu?(opts?: Record<string, unknown>): void;
  onShareAppMessage?(cb: () => { title?: string; imageUrl?: string; query?: string }): void;
  /** 未核实：抖音小游戏是否提供该 API（微信/TikTok 同名 API 存在） */
  getMenuButtonBoundingClientRect?(): {
    top: number;
    bottom: number;
    left: number;
    right: number;
    width: number;
    height: number;
  };
  vibrateShort?(opts?: Record<string, unknown>): void;
}

declare const tt: TTApi;
