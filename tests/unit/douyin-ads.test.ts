/** 抖音平台激励视频/插屏流程：用假 tt 驱动 onClose / onError / show 失败等各种时序 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createDouyinPlatform } from '../../src/platform/douyin';

type Cb<T = unknown> = (v: T) => void;

function fakeTT() {
  const rewarded = {
    closeCbs: [] as Cb<{ isEnded?: boolean } | undefined>[],
    errorCbs: [] as Cb<unknown>[],
    show: vi.fn(() => Promise.resolve()),
    load: vi.fn(() => Promise.resolve()),
    onClose(cb: Cb<{ isEnded?: boolean } | undefined>) {
      this.closeCbs.push(cb);
    },
    onError(cb: Cb<unknown>) {
      this.errorCbs.push(cb);
    },
    close(res?: { isEnded?: boolean }) {
      this.closeCbs.forEach((cb) => cb(res));
    },
    error() {
      this.errorCbs.forEach((cb) => cb({ errCode: 1004 }));
    },
  };
  const ctx = new Proxy({}, { get: () => () => {} });
  const tt = {
    getSystemInfoSync: () => ({ windowWidth: 390, windowHeight: 844, pixelRatio: 2 }),
    createCanvas: () => ({ width: 0, height: 0, getContext: () => ctx }),
    createRewardedVideoAd: vi.fn(() => rewarded),
    createInterstitialAd: vi.fn(),
  };
  (globalThis as unknown as { tt: unknown }).tt = tt;
  return { tt, rewarded };
}

const flush = () => new Promise((r) => setTimeout(r, 0));
const ADS = { rewardedVideoAdUnitId: 'test-rewarded', interstitialAdUnitId: 'test-inter' };

afterEach(() => {
  delete (globalThis as unknown as { tt?: unknown }).tt;
});

describe('抖音激励视频', () => {
  it('isEnded === true 才算看完', async () => {
    const { rewarded } = fakeTT();
    const p = createDouyinPlatform(ADS);
    const a = p.showRewardedAd();
    await flush();
    rewarded.close({ isEnded: true });
    expect(await a).toBe('completed');
  });

  it('isEnded 为 false 或 res 缺省都算未看完', async () => {
    const { rewarded } = fakeTT();
    const p = createDouyinPlatform(ADS);
    const a = p.showRewardedAd();
    await flush();
    rewarded.close({ isEnded: false });
    expect(await a).toBe('cancelled');
    const b = p.showRewardedAd();
    await flush();
    rewarded.close(undefined);
    expect(await b).toBe('cancelled');
  });

  it('未配置广告位 → unavailable，不创建广告', async () => {
    const { tt } = fakeTT();
    const p = createDouyinPlatform({ rewardedVideoAdUnitId: '', interstitialAdUnitId: '' });
    expect(await p.showRewardedAd()).toBe('unavailable');
    expect(tt.createRewardedVideoAd).not.toHaveBeenCalled();
  });

  it('show 失败且 onError 已结算为 error 后，不再重试展示', async () => {
    const { rewarded } = fakeTT();
    let releaseLoad!: () => void;
    rewarded.show.mockImplementationOnce(() => Promise.reject(new Error('no fill')));
    rewarded.load.mockImplementationOnce(() => new Promise<void>((r) => (releaseLoad = r)));
    const p = createDouyinPlatform(ADS);
    const a = p.showRewardedAd();
    await flush();
    rewarded.error();
    expect(await a).toBe('error');
    releaseLoad();
    await flush();
    expect(rewarded.show).toHaveBeenCalledTimes(1);
    // 迟到的 onClose 不影响之后的请求
    rewarded.close({ isEnded: true });
    const b = p.showRewardedAd();
    await flush();
    rewarded.close({ isEnded: false });
    expect(await b).toBe('cancelled');
  });

  it('show 失败但 load 成功时重试一次，结果按 onClose 结算', async () => {
    const { rewarded } = fakeTT();
    rewarded.show.mockImplementationOnce(() => Promise.reject(new Error('not loaded')));
    const p = createDouyinPlatform(ADS);
    const a = p.showRewardedAd();
    await flush();
    await flush();
    expect(rewarded.load).toHaveBeenCalledTimes(1);
    expect(rewarded.show).toHaveBeenCalledTimes(2);
    rewarded.close({ isEnded: true });
    expect(await a).toBe('completed');
  });

  it('重试也失败 → error', async () => {
    const { rewarded } = fakeTT();
    rewarded.show.mockImplementation(() => Promise.reject(new Error('x')));
    const p = createDouyinPlatform(ADS);
    expect(await p.showRewardedAd()).toBe('error');
  });

  it('abandonRewardedAd 结算为 error，并阻止后续重试与迟到回调', async () => {
    const { rewarded } = fakeTT();
    let releaseLoad!: () => void;
    rewarded.show.mockImplementationOnce(() => Promise.reject(new Error('x')));
    rewarded.load.mockImplementationOnce(() => new Promise<void>((r) => (releaseLoad = r)));
    const p = createDouyinPlatform(ADS);
    const a = p.showRewardedAd();
    await flush();
    p.abandonRewardedAd();
    expect(await a).toBe('error');
    releaseLoad();
    await flush();
    expect(rewarded.show).toHaveBeenCalledTimes(1);
  });

  it('新请求会把旧的未完成请求结算为 cancelled', async () => {
    const { rewarded } = fakeTT();
    const p = createDouyinPlatform(ADS);
    const a = p.showRewardedAd();
    const b = p.showRewardedAd();
    expect(await a).toBe('cancelled');
    await flush();
    rewarded.close({ isEnded: true });
    expect(await b).toBe('completed');
  });
});

describe('抖音插屏', () => {
  it('load→show→onClose 返回 true；出错返回 false', async () => {
    const { tt } = fakeTT();
    const make = (fail: boolean) => {
      const cbs: { close?: () => void; error?: (e: unknown) => void } = {};
      return {
        cbs,
        ad: {
          load: () => (fail ? Promise.reject(new Error('x')) : Promise.resolve()),
          show: () => Promise.resolve().then(() => cbs.close?.()),
          onClose: (cb: () => void) => (cbs.close = cb),
          onError: (cb: (e: unknown) => void) => (cbs.error = cb),
          destroy: vi.fn(),
        },
      };
    };
    const ok = make(false);
    const bad = make(true);
    tt.createInterstitialAd.mockReturnValueOnce(ok.ad as never).mockReturnValueOnce(bad.ad as never);
    const p = createDouyinPlatform(ADS);
    expect(await p.showInterstitialAd()).toBe(true);
    expect(ok.ad.destroy).toHaveBeenCalled();
    expect(await p.showInterstitialAd()).toBe(false);
  });
});
