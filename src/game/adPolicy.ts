/**
 * 插屏广告频控（纯逻辑，便于单测）。
 * 平台规则（抖音开放平台「插屏广告」文档）：
 *  1. 小游戏启动后 30s 内不能展示插屏；
 *  2. 两次插屏间隔 ≥ 60s；
 *  3. 激励视频展示后，插屏需间隔 ≥ 60s。
 * 另外加一条自己的体验规则：每通过 N 关最多弹一次。
 */
export interface AdPolicyOptions {
  launchGraceMs: number;
  interstitialGapMs: number;
  afterRewardedGapMs: number;
  everyNLevels: number;
}

export const DEFAULT_AD_POLICY: AdPolicyOptions = {
  launchGraceMs: 30_000,
  interstitialGapMs: 60_000,
  afterRewardedGapMs: 60_000,
  everyNLevels: 3,
};

export class AdPolicy {
  private lastInterstitial = -Infinity;
  private lastRewarded = -Infinity;
  private winsSinceInterstitial = 0;

  constructor(
    private readonly launchedAt: number,
    private readonly opt: AdPolicyOptions = DEFAULT_AD_POLICY,
  ) {}

  recordWin(): void {
    this.winsSinceInterstitial++;
  }

  recordRewardedShown(now: number): void {
    this.lastRewarded = now;
  }

  recordInterstitialShown(now: number): void {
    this.lastInterstitial = now;
    this.winsSinceInterstitial = 0;
  }

  canShowInterstitial(now: number): boolean {
    if (this.opt.everyNLevels <= 0) return false;
    if (this.winsSinceInterstitial < this.opt.everyNLevels) return false;
    if (now - this.launchedAt < this.opt.launchGraceMs) return false;
    if (now - this.lastInterstitial < this.opt.interstitialGapMs) return false;
    if (now - this.lastRewarded < this.opt.afterRewardedGapMs) return false;
    return true;
  }
}
