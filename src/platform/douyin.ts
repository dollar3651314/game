/// <reference path="./tt.d.ts" />
import { CONFIG } from '../config';
import type { Platform, PointerInput, RewardedResult, Viewport } from './types';

export interface DouyinAdOptions {
  rewardedVideoAdUnitId: string;
  interstitialAdUnitId: string;
}

/** 抖音小游戏平台实现。仅在抖音运行时（存在全局 tt）中使用。广告位可注入，便于单测。 */
export function createDouyinPlatform(ads: DouyinAdOptions = CONFIG.ads): Platform {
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
  // 每次请求有唯一 token，结果只结算一次；结算后（含 onError、新请求顶替）不再重试 show，
  // 避免「已经按失败处理了，过一会儿视频又弹出来」。
  let rewarded: TTRewardedVideoAd | null = null;
  let pending: { token: number; resolve: (r: RewardedResult) => void } | null = null;
  let seq = 0;
  const settle = (r: RewardedResult) => {
    const p = pending;
    pending = null;
    p?.resolve(r);
  };
  const isCurrent = (token: number) => pending !== null && pending.token === token;
  const getRewarded = (): TTRewardedVideoAd | null => {
    if (!ads.rewardedVideoAdUnitId) return null;
    if (!rewarded) {
      rewarded = tt.createRewardedVideoAd({ adUnitId: ads.rewardedVideoAdUnitId });
      // 官方文档：只有 res.isEnded === true 才发奖励；缺省/false 一律按未看完
      rewarded.onClose((res) => settle(res?.isEnded === true ? 'completed' : 'cancelled'));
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
      let ad: TTRewardedVideoAd | null;
      try {
        ad = getRewarded();
      } catch {
        return Promise.resolve<RewardedResult>('error');
      }
      if (!ad) return Promise.resolve<RewardedResult>('unavailable');
      const a = ad;
      if (pending) settle('cancelled');
      const token = ++seq;
      return new Promise<RewardedResult>((resolve) => {
        pending = { token, resolve };
        const fail = () => {
          if (isCurrent(token)) settle('error');
        };
        a.show().catch(() => {
          // show 失败：只在本次请求仍未结算时重试一次 load → show
          if (!isCurrent(token)) return;
          a.load()
            .then(() => (isCurrent(token) ? a.show() : undefined))
            .catch(fail);
        });
      });
    },
    abandonRewardedAd() {
      settle('error');
    },
    showInterstitialAd() {
      if (!ads.interstitialAdUnitId) return Promise.resolve(false);
      return new Promise<boolean>((resolve) => {
        let ad: TTInterstitialAd;
        try {
          ad = tt.createInterstitialAd({ adUnitId: ads.interstitialAdUnitId });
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
