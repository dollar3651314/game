/// <reference path="./tt.d.ts" />
import { CONFIG } from '../config';
import type { Platform, PointerInput, RewardedResult, Viewport } from './types';

/** 抖音小游戏平台实现。仅在抖音运行时（存在全局 tt）中使用。 */
export function createDouyinPlatform(): Platform {
  const info = tt.getSystemInfoSync();
  // 第一次 createCanvas() 返回的是上屏画布
  const canvas = tt.createCanvas();
  const dpr = info.pixelRatio || 2;
  canvas.width = Math.round(info.windowWidth * dpr);
  canvas.height = Math.round(info.windowHeight * dpr);
  const ctx = canvas.getContext('2d');
  ctx.scale(dpr, dpr);

  const viewport = (): Viewport => {
    let safeTop = info.safeArea?.top ?? info.statusBarHeight ?? 20;
    try {
      const menu = tt.getMenuButtonBoundingClientRect?.();
      if (menu && menu.bottom > 0) safeTop = Math.max(safeTop, menu.bottom);
    } catch {
      // 低版本没有该接口
    }
    const safeBottom = info.safeArea ? Math.max(0, info.windowHeight - info.safeArea.bottom) : 0;
    return { width: info.windowWidth, height: info.windowHeight, pixelRatio: dpr, safeTop, safeBottom };
  };

  // ---------- 激励视频：全局单例，监听只注册一次 ----------
  let rewarded: TTRewardedVideoAd | null = null;
  let pending: ((r: RewardedResult) => void) | null = null;
  const settle = (r: RewardedResult) => {
    const p = pending;
    pending = null;
    p?.(r);
  };
  const getRewarded = (): TTRewardedVideoAd | null => {
    if (!CONFIG.ads.rewardedVideoAdUnitId) return null;
    if (!rewarded) {
      rewarded = tt.createRewardedVideoAd({ adUnitId: CONFIG.ads.rewardedVideoAdUnitId });
      // 官方文档：只有 res.isEnded 为 true 才发奖励；res 缺省时按看完处理（与微信低版本行为一致）
      rewarded.onClose((res) => settle(res === undefined || res.isEnded ? 'completed' : 'cancelled'));
      rewarded.onError(() => settle('error'));
    }
    return rewarded;
  };

  return {
    name: 'douyin',
    ctx,
    viewport,
    onPointer(cb) {
      const emit = (phase: PointerInput['phase']) => (e: TTTouchEvent) => {
        for (const t of e.changedTouches || []) cb({ phase, id: t.identifier, x: t.clientX, y: t.clientY });
      };
      tt.onTouchStart(emit('down'));
      tt.onTouchMove(emit('move'));
      tt.onTouchEnd(emit('up'));
      tt.onTouchCancel(emit('cancel'));
    },
    onResize() {
      // 竖屏固定，抖音小游戏无需处理窗口变化
    },
    onVisibility(cb) {
      tt.onShow?.(() => cb(true));
      tt.onHide?.(() => cb(false));
    },
    requestFrame(cb) {
      requestAnimationFrame(cb);
    },
    now: () => Date.now(),
    storageGet(key) {
      try {
        const v = tt.getStorageSync(key);
        return typeof v === 'string' && v !== '' ? v : null;
      } catch {
        return null;
      }
    },
    storageSet(key, value) {
      try {
        tt.setStorageSync(key, value);
      } catch {
        // 忽略：存储满或不可用
      }
    },
    showRewardedAd() {
      const ad = getRewarded();
      if (!ad) return Promise.resolve<RewardedResult>('error');
      if (pending) settle('cancelled');
      return new Promise<RewardedResult>((resolve) => {
        pending = resolve;
        ad.show()
          .catch(() => ad.load().then(() => ad.show()))
          .catch(() => settle('error'));
      });
    },
    showInterstitialAd() {
      if (!CONFIG.ads.interstitialAdUnitId) return Promise.resolve(false);
      return new Promise<boolean>((resolve) => {
        let ad: TTInterstitialAd;
        try {
          ad = tt.createInterstitialAd({ adUnitId: CONFIG.ads.interstitialAdUnitId });
        } catch {
          resolve(false);
          return;
        }
        let done = false;
        const finish = (shown: boolean) => {
          if (done) return;
          done = true;
          try {
            ad.destroy?.();
          } catch {
            // ignore
          }
          resolve(shown);
        };
        ad.onClose(() => finish(true));
        ad.onError(() => finish(false));
        ad.load()
          .then(() => ad.show())
          .catch(() => finish(false));
      });
    },
    share(opts) {
      try {
        tt.shareAppMessage({ title: opts.title, query: opts.query });
        return true;
      } catch {
        return false;
      }
    },
    vibrateShort() {
      try {
        tt.vibrateShort?.({});
      } catch {
        // ignore
      }
    },
  };
}

/** 打开右上角菜单里的「分享」并设置默认分享文案 */
export function setupDouyinShareMenu(): void {
  try {
    tt.showShareMenu?.({});
    tt.onShareAppMessage?.(() => ({ title: CONFIG.share.title }));
  } catch {
    // ignore
  }
}
