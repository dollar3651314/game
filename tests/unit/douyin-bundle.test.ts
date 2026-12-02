/**
 * 抖音包冒烟测试：用 esbuild 打包 src/main.douyin.ts，在 node vm 里注入假的 tt 运行。
 * 验证：不依赖 DOM、能出帧、能响应 tt 触摸事件、会写存档、注册了分享菜单。
 * （真机上 tt API 的行为仍需在抖音开发者工具 / 真机验证）
 */
import { build } from 'esbuild';
import { runInNewContext } from 'node:vm';
import { describe, expect, it } from 'vitest';

describe('抖音包冒烟', () => {
  it('在假 tt 环境中启动并进入第 1 关', async () => {
    const out = await build({
      entryPoints: ['src/main.douyin.ts'],
      bundle: true,
      format: 'iife',
      target: 'es2017',
      write: false,
    });
    const code = out.outputFiles[0].text;

    const ctx: Record<string | symbol, unknown> = new Proxy(
      {},
      {
        get: (t: Record<string | symbol, unknown>, k) =>
          k in t ? t[k] : k === 'measureText' ? (s: string) => ({ width: String(s).length * 10 }) : () => {},
        set: (t, k, v) => ((t[k] = v), true),
      },
    );
    const store: Record<string, string> = {};
    type TouchCb = (e: unknown) => void;
    const touch: Record<string, TouchCb> = {};
    let shareMenu = false;
    const tt = {
      getSystemInfoSync: () => ({ windowWidth: 390, windowHeight: 844, pixelRatio: 3 }),
      createCanvas: () => ({ width: 0, height: 0, getContext: () => ctx }),
      onTouchStart: (f: TouchCb) => (touch.start = f),
      onTouchMove: (f: TouchCb) => (touch.move = f),
      onTouchEnd: (f: TouchCb) => (touch.end = f),
      onTouchCancel: () => {},
      onShow: () => {},
      onHide: () => {},
      showShareMenu: () => (shareMenu = true),
      onShareAppMessage: () => {},
      setStorageSync: (k: string, v: string) => (store[k] = v),
      getStorageSync: (k: string) => store[k] ?? '',
    };
    const queue: ((t: number) => void)[] = [];
    let frames = 0;
    runInNewContext(code, { tt, requestAnimationFrame: (f: (t: number) => void) => queue.push(f), console });
    const pump = (n: number) => {
      for (let i = 0; i < n; i++) {
        const f = queue.shift();
        if (f) {
          frames++;
          f(Date.now());
        }
      }
    };
    pump(3);
    expect(frames).toBe(3);
    expect(shareMenu).toBe(true);
    // 从上往下扫，点到「开始游戏」为止（进入关卡会写存档）
    for (let y = 300; y < 840 && !store['zgyk.progress.v1']; y += 8) {
      const t = [{ identifier: 1, clientX: 195, clientY: y }];
      touch.start({ touches: t, changedTouches: t });
      touch.end({ touches: [], changedTouches: t });
      pump(1);
    }
    expect(JSON.parse(store['zgyk.progress.v1'])).toMatchObject({ current: 0 });
  });
});
