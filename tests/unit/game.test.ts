import { describe, expect, it, vi } from 'vitest';
import { MemoryKV } from '../../src/core/storage';
import { AdPolicy, DEFAULT_AD_POLICY } from '../../src/game/adPolicy';
import { AD_TIMEOUT_MS, AdService } from '../../src/game/ads';
import { PROGRESS_KEY, Progress } from '../../src/game/progress';
import type { RewardedResult } from '../../src/platform/types';
import { CONFIG, HEALTH_ADVICE } from '../../src/config';

const IDS = ['a', 'b', 'c'];

describe('Progress 存档', () => {
  it('初始只解锁第 1 关', () => {
    const p = new Progress(new MemoryKV(), IDS);
    expect(p.isUnlocked(0)).toBe(true);
    expect(p.isUnlocked(1)).toBe(false);
    expect(p.current).toBe(0);
  });
  it('通关解锁下一关并持久化', () => {
    const kv = new MemoryKV();
    const p = new Progress(kv, IDS);
    p.markCleared(0);
    p.setCurrent(1);
    const p2 = new Progress(kv, IDS);
    expect(p2.isUnlocked(1)).toBe(true);
    expect(p2.isCleared(0)).toBe(true);
    expect(p2.current).toBe(1);
    expect(p2.clearedCount).toBe(1);
  });
  it('不能跳到未解锁关；最后一关通关不越界', () => {
    const p = new Progress(new MemoryKV(), IDS);
    p.setCurrent(2);
    expect(p.current).toBe(0);
    p.markCleared(2);
    expect(p.unlocked).toBe(2);
  });
  it('损坏/越界的存档会被修正', () => {
    const kv = new MemoryKV();
    kv.set(PROGRESS_KEY, '{not json');
    expect(new Progress(kv, IDS).unlocked).toBe(0);
    kv.set(PROGRESS_KEY, JSON.stringify({ current: 99, unlocked: 99, cleared: ['a', 'zzz', 3] }));
    const p = new Progress(kv, IDS);
    expect(p.unlocked).toBe(2);
    expect(p.current).toBe(2);
    expect(p.clearedCount).toBe(1);
  });
  it('存储抛异常时不崩溃', () => {
    const kv = {
      get: () => {
        throw new Error('x');
      },
      set: () => {
        throw new Error('x');
      },
    };
    const p = new Progress(kv, IDS);
    expect(() => p.markCleared(0)).not.toThrow();
  });
});

describe('AdPolicy 插屏频控', () => {
  it('启动 30s 内、未满 N 关、60s 间隔内都不弹', () => {
    const p = new AdPolicy(0, DEFAULT_AD_POLICY);
    p.recordWin();
    p.recordWin();
    p.recordWin();
    expect(p.canShowInterstitial(29_000)).toBe(false);
    expect(p.canShowInterstitial(31_000)).toBe(true);
    p.recordInterstitialShown(31_000);
    p.recordWin();
    p.recordWin();
    p.recordWin();
    expect(p.canShowInterstitial(80_000)).toBe(false);
    expect(p.canShowInterstitial(92_000)).toBe(true);
  });
  it('激励视频后 60s 内不弹插屏', () => {
    const p = new AdPolicy(0);
    for (let i = 0; i < 3; i++) p.recordWin();
    p.recordRewardedShown(40_000);
    expect(p.canShowInterstitial(90_000)).toBe(false);
    expect(p.canShowInterstitial(100_000)).toBe(true);
  });
});

describe('AdService 提示流程', () => {
  const mk = (r: RewardedResult | 'throw') => {
    let now = 0;
    const svc = new AdService({
      now: () => now,
      showRewardedAd: () => (r === 'throw' ? Promise.reject(new Error('boom')) : Promise.resolve(r)),
      showInterstitialAd: () => Promise.resolve(true),
    });
    return { svc, setNow: (n: number) => (now = n) };
  };
  it('看完 → granted；中途关 → cancelled；出错 → free（兜底）', async () => {
    expect(await mk('completed').svc.rewardedForHint()).toBe('granted');
    expect(await mk('cancelled').svc.rewardedForHint()).toBe('cancelled');
    expect(await mk('error').svc.rewardedForHint()).toBe('free');
    expect(await mk('throw').svc.rewardedForHint()).toBe('free');
  });
  it('广告期间 busy，结束后释放', async () => {
    const { svc } = mk('completed');
    const p = svc.rewardedForHint();
    expect(svc.busy).toBe(true);
    await p;
    expect(svc.busy).toBe(false);
  });
  it('插屏遵守频控', async () => {
    const { svc, setNow } = mk('completed');
    for (let i = 0; i < 3; i++) svc.recordWin();
    expect(await svc.maybeInterstitial()).toBe(false);
    setNow(31_000);
    expect(await svc.maybeInterstitial()).toBe(true);
  });
});

describe('健康游戏忠告', () => {
  it('是标准四句', () => {
    expect(HEALTH_ADVICE.join('')).toBe(
      '抵制不良游戏，拒绝盗版游戏。注意自我保护，谨防受骗上当。适度游戏益脑，沉迷游戏伤身。合理安排时间，享受健康生活。',
    );
  });
});

describe('AdService 超时与结算', () => {
  const never = <T>() => new Promise<T>(() => {});

  it('激励视频无回调：90s 后超时解除 busy，按出错兜底并记入频控', async () => {
    let now = 0;
    const abandon = vi.fn();
    const svc = new AdService({
      now: () => now,
      showRewardedAd: () => never(),
      showInterstitialAd: () => Promise.resolve(true),
      abandonRewardedAd: abandon,
    });
    for (let i = 0; i < 3; i++) svc.recordWin();
    now = 40_000;
    const r = svc.rewardedForHint();
    expect(svc.busy).toBe(true);
    now = 40_000 + AD_TIMEOUT_MS - 1;
    svc.poll(now);
    expect(svc.busy).toBe(true);
    now = 40_000 + AD_TIMEOUT_MS;
    svc.poll(now);
    expect(svc.busy).toBe(false);
    expect(await r).toBe('free');
    expect(abandon).toHaveBeenCalledOnce();
    // 激励视频（即使超时）后 60s 内不弹插屏
    expect(svc.policy.canShowInterstitial(now + 30_000)).toBe(false);
  });

  it('超时后平台迟到的结果被忽略，下一次请求正常', async () => {
    let now = 0;
    let lateResolve!: (r: 'completed') => void;
    let first = true;
    const svc = new AdService(
      {
        now: () => now,
        showRewardedAd: () =>
          first ? ((first = false), new Promise((r) => (lateResolve = r))) : Promise.resolve('cancelled' as const),
        showInterstitialAd: () => Promise.resolve(true),
      },
      undefined,
      1000,
    );
    const r = svc.rewardedForHint();
    now = 1000;
    svc.poll(now);
    expect(await r).toBe('free');
    lateResolve('completed');
    await Promise.resolve();
    expect(svc.busy).toBe(false);
    expect(await svc.rewardedForHint()).toBe('cancelled');
  });

  it('插屏无回调也会超时解除 busy', async () => {
    let now = 31_000;
    const svc = new AdService(
      { now: () => now, showRewardedAd: () => never(), showInterstitialAd: () => never() },
      new AdPolicy(0),
      5000,
    );
    for (let i = 0; i < 3; i++) svc.recordWin();
    const r = svc.maybeInterstitial();
    expect(svc.busy).toBe(true);
    now += 5000;
    svc.poll(now);
    await r;
    expect(svc.busy).toBe(false);
  });

  it('未配置广告位 → unavailable，不计入激励视频频控', async () => {
    const svc = new AdService(
      {
        now: () => 100_000,
        showRewardedAd: () => Promise.resolve('unavailable' as const),
        showInterstitialAd: () => Promise.resolve(true),
      },
      new AdPolicy(0),
    );
    for (let i = 0; i < 3; i++) svc.recordWin();
    expect(await svc.rewardedForHint()).toBe('unavailable');
    expect(svc.policy.canShowInterstitial(100_000)).toBe(true);
  });
});

describe('Progress v2（按关卡 id 存档）', () => {
  it('v1 旧档迁移：下标转 id，写回 v2', () => {
    const kv = new MemoryKV();
    kv.set(PROGRESS_KEY, JSON.stringify({ current: 1, unlocked: 1, cleared: ['a'] }));
    const p = new Progress(kv, IDS);
    expect(p.current).toBe(1);
    expect(p.unlocked).toBe(1);
    p.setCurrent(1);
    expect(JSON.parse(kv.get(PROGRESS_KEY) as string)).toMatchObject({
      v: 2,
      currentId: 'b',
      unlockedId: 'b',
      cleared: ['a'],
    });
  });

  it('中间插入新关卡后，进度跟着 id 走，不会错位', () => {
    const kv = new MemoryKV();
    const p = new Progress(kv, ['a', 'b', 'c']);
    p.markCleared(0);
    p.markCleared(1);
    p.setCurrent(2);
    // 新版本在 a 和 b 之间插入 x
    const p2 = new Progress(kv, ['a', 'x', 'b', 'c']);
    expect(p2.current).toBe(3); // 仍然是关卡 c
    expect(p2.isCleared(0)).toBe(true);
    expect(p2.isCleared(2)).toBe(true);
    expect(p2.isCleared(1)).toBe(false);
    expect(p2.isUnlocked(1)).toBe(true); // 插入的新关可玩
    expect(p2.unlocked).toBe(3);
  });

  it('存档里的关卡被删除时退回下标并夹紧', () => {
    const kv = new MemoryKV();
    kv.set(
      PROGRESS_KEY,
      JSON.stringify({ v: 2, current: 2, currentId: 'gone', unlocked: 2, unlockedId: 'gone', cleared: ['a', 'gone'] }),
    );
    const p = new Progress(kv, IDS);
    expect(p.unlocked).toBe(2);
    expect(p.current).toBe(2);
    expect(p.clearedCount).toBe(1);
  });
});

describe('游戏名称', () => {
  it('开始页标题与分享文案使用正式名称「别按常理来」（须与软著名、抖音小游戏名一致）', () => {
    expect(CONFIG.title).toBe('别按常理来');
    expect(CONFIG.share.title.startsWith('别按常理来')).toBe(true);
  });
});
