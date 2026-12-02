import type { Platform, RewardedResult } from '../platform/types';
import { AdPolicy } from './adPolicy';

/**
 * granted=看完广告给提示；free=广告出错/超时，体验兜底直接给；
 * unavailable=未配置广告位，直接给；cancelled=中途关闭不给
 */
export type HintOutcome = 'granted' | 'free' | 'unavailable' | 'cancelled';

type AdPlatform = Pick<Platform, 'showRewardedAd' | 'showInterstitialAd' | 'now'> &
  Partial<Pick<Platform, 'abandonRewardedAd'>>;

/** 广告超过这么久还没回调就视为卡死，强制结束、恢复输入 */
export const AD_TIMEOUT_MS = 90_000;

interface Running {
  kind: 'rewarded' | 'interstitial';
  startedAt: number;
  finish: (timedOut: boolean) => void;
}

/** 广告调度：把平台广告结果翻译成游戏行为，并执行插屏频控与超时保护。 */
export class AdService {
  readonly policy: AdPolicy;
  private running: Running | null = null;

  constructor(
    private readonly platform: AdPlatform,
    policy?: AdPolicy,
    private readonly timeoutMs = AD_TIMEOUT_MS,
  ) {
    this.policy = policy ?? new AdPolicy(platform.now());
  }

  /** 广告展示中（游戏暂停、屏蔽输入） */
  get busy(): boolean {
    return this.running !== null;
  }

  /**
   * 由主循环每帧调用，切回前台时也调用一次（后台期间计时器可能被冻结，这里按墙钟判断）。
   * 超时则放弃当前广告请求并解除 busy。
   */
  poll(now: number): void {
    const r = this.running;
    if (r && now - r.startedAt >= this.timeoutMs) r.finish(true);
  }

  /** 包一层：平台 Promise 与超时谁先到算谁，结果只结算一次 */
  private run<T>(kind: Running['kind'], start: () => Promise<T>, onTimeout: T, onThrow: T): Promise<T> {
    return new Promise<T>((resolve) => {
      let done = false;
      const running: Running = {
        kind,
        startedAt: this.platform.now(),
        finish: (timedOut) => {
          if (done) return;
          done = true;
          if (this.running === running) this.running = null;
          if (timedOut && kind === 'rewarded') this.platform.abandonRewardedAd?.();
          if (timedOut) resolve(onTimeout);
        },
      };
      this.running = running;
      let p: Promise<T>;
      try {
        p = start();
      } catch {
        p = Promise.resolve(onThrow);
      }
      p.catch(() => onThrow).then((v) => {
        if (done) return;
        running.finish(false);
        resolve(v);
      });
    });
  }

  async rewardedForHint(): Promise<HintOutcome> {
    if (this.busy) return 'cancelled';
    const r: RewardedResult = await this.run<RewardedResult>(
      'rewarded',
      () => this.platform.showRewardedAd(),
      'error',
      'error',
    );
    if (r === 'unavailable') return 'unavailable';
    // 只要尝试展示过（含出错/超时，可能已经露出）都计入「激励视频后 60s 不弹插屏」
    this.policy.recordRewardedShown(this.platform.now());
    if (r === 'error') return 'free';
    return r === 'completed' ? 'granted' : 'cancelled';
  }

  recordWin(): void {
    this.policy.recordWin();
  }

  /** 关卡之间：满足频控才弹插屏；失败/超时静默 */
  async maybeInterstitial(): Promise<boolean> {
    if (this.busy || !this.policy.canShowInterstitial(this.platform.now())) return false;
    const shown = await this.run<boolean>('interstitial', () => this.platform.showInterstitialAd(), true, false);
    if (shown) this.policy.recordInterstitialShown(this.platform.now());
    return shown;
  }
}
