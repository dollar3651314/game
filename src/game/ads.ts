import type { Platform, RewardedResult } from '../platform/types';
import { AdPolicy } from './adPolicy';

/** granted=看完广告给提示；free=广告出错/未配置，体验兜底直接给；cancelled=中途关闭不给 */
export type HintOutcome = 'granted' | 'free' | 'cancelled';

type AdPlatform = Pick<Platform, 'showRewardedAd' | 'showInterstitialAd' | 'now'>;

/** 广告调度：把平台广告结果翻译成游戏行为，并执行插屏频控。 */
export class AdService {
  /** 广告展示中（游戏暂停、屏蔽输入） */
  busy = false;
  readonly policy: AdPolicy;

  constructor(
    private readonly platform: AdPlatform,
    policy?: AdPolicy,
  ) {
    this.policy = policy ?? new AdPolicy(platform.now());
  }

  async rewardedForHint(): Promise<HintOutcome> {
    if (this.busy) return 'cancelled';
    this.busy = true;
    let r: RewardedResult;
    try {
      r = await this.platform.showRewardedAd();
    } catch {
      r = 'error';
    } finally {
      this.busy = false;
    }
    if (r === 'error') return 'free';
    this.policy.recordRewardedShown(this.platform.now());
    return r === 'completed' ? 'granted' : 'cancelled';
  }

  recordWin(): void {
    this.policy.recordWin();
  }

  /** 关卡之间：满足频控才弹插屏；失败静默 */
  async maybeInterstitial(): Promise<boolean> {
    if (this.busy || !this.policy.canShowInterstitial(this.platform.now())) return false;
    this.busy = true;
    try {
      const shown = await this.platform.showInterstitialAd();
      if (shown) this.policy.recordInterstitialShown(this.platform.now());
      return shown;
    } catch {
      return false;
    } finally {
      this.busy = false;
    }
  }
}
