import type { Platform, PointerInput, RewardedResult, Viewport } from './types';

/**
 * 浏览器平台实现：本地试玩与 Playwright 测试用。
 * 广告用一个 2 秒的假广告浮层模拟。URL 参数可模拟异常：
 *   ?ad=cancel  激励视频「中途关闭」
 *   ?ad=error   激励视频「拉取失败」
 *   ?adms=200   假广告时长（毫秒）
 */
export function createWebPlatform(root: HTMLElement = document.body): Platform {
  const canvas = document.createElement('canvas');
  canvas.style.cssText =
    'display:block;width:100%;height:100%;touch-action:none;user-select:none;-webkit-user-select:none';
  root.appendChild(canvas);
  const ctx = canvas.getContext('2d') as CanvasRenderingContext2D;
  const params = new URLSearchParams(location.search);
  const adMode = params.get('ad');
  const adMs = Number(params.get('adms')) || 2000;

  let vp: Viewport = { width: 0, height: 0, pixelRatio: 1, safeTop: 0, safeBottom: 0 };
  const resize = () => {
    const dpr = Math.min(window.devicePixelRatio || 1, 3);
    const w = root.clientWidth || window.innerWidth;
    const h = root.clientHeight || window.innerHeight;
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    vp = { width: w, height: h, pixelRatio: dpr, safeTop: 0, safeBottom: 0 };
  };
  resize();
  const resizeCbs: (() => void)[] = [];
  window.addEventListener('resize', () => {
    resize();
    resizeCbs.forEach((cb) => cb());
  });

  /** 假广告浮层 */
  const fakeAd = (label: string, outcome: RewardedResult): Promise<RewardedResult> =>
    new Promise((resolve) => {
      if (outcome === 'error') {
        setTimeout(() => resolve('error'), 300);
        return;
      }
      const el = document.createElement('div');
      el.setAttribute('data-testid', 'fake-ad');
      el.style.cssText =
        'position:fixed;inset:0;z-index:99;background:rgba(20,20,20,.92);color:#fff;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:12px;font:bold 20px system-ui,sans-serif';
      const sec = document.createElement('div');
      el.innerHTML = `<div>${label}（模拟）</div>`;
      el.appendChild(sec);
      document.body.appendChild(el);
      const start = performance.now();
      const total = outcome === 'cancelled' ? Math.min(600, adMs) : adMs;
      const tick = () => {
        const left = Math.max(0, total - (performance.now() - start));
        const n = Math.ceil(left / 1000);
        sec.textContent =
          outcome === 'cancelled'
            ? '用户提前关闭…'
            : label.includes('激励')
              ? `${n} 秒后获得奖励`
              : `${n} 秒后自动关闭`;
        if (left <= 0) {
          el.remove();
          resolve(outcome);
        } else requestAnimationFrame(tick);
      };
      tick();
    });

  return {
    name: 'web',
    ctx,
    viewport: () => vp,
    onPointer(cb) {
      const emit = (phase: PointerInput['phase']) => (e: PointerEvent) => {
        const r = canvas.getBoundingClientRect();
        if (phase === 'down') {
          try {
            canvas.setPointerCapture(e.pointerId);
          } catch {
            // ignore
          }
        }
        e.preventDefault();
        cb({ phase, id: e.pointerId, x: e.clientX - r.left, y: e.clientY - r.top });
      };
      canvas.addEventListener('pointerdown', emit('down'));
      canvas.addEventListener('pointermove', emit('move'));
      canvas.addEventListener('pointerup', emit('up'));
      canvas.addEventListener('pointercancel', emit('cancel'));
    },
    onResize(cb) {
      resizeCbs.push(cb);
    },
    onVisibility(cb) {
      document.addEventListener('visibilitychange', () => cb(document.visibilityState === 'visible'));
    },
    requestFrame(cb) {
      requestAnimationFrame(cb);
    },
    now: () => performance.now(),
    storageGet(key) {
      try {
        return localStorage.getItem(key);
      } catch {
        return null;
      }
    },
    storageSet(key, value) {
      try {
        localStorage.setItem(key, value);
      } catch {
        // 隐私模式等
      }
    },
    showRewardedAd() {
      const outcome: RewardedResult = adMode === 'error' ? 'error' : adMode === 'cancel' ? 'cancelled' : 'completed';
      return fakeAd('激励视频广告', outcome);
    },
    abandonRewardedAd() {
      // 假广告总会自己结束，无需处理
    },
    async showInterstitialAd() {
      await fakeAd('插屏广告', 'completed');
      return true;
    },
    share() {
      return false;
    },
    vibrateShort() {
      try {
        navigator.vibrate?.(15);
      } catch {
        // ignore
      }
    },
  };
}
