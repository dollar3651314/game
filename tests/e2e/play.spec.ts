import { expect, test, type Page } from '@playwright/test';

type Pt = { x: number; y: number };
type State = Record<string, any>;

const state = (page: Page): Promise<State> => page.evaluate(() => (window as any).__zg.state());

async function point(page: Page, name: string): Promise<Pt> {
  let p: Pt | null = null;
  await expect
    .poll(
      async () => {
        const s = await state(page);
        if (s.adBusy) return null;
        p = await page.evaluate((n) => (window as any).__zg.point(n), name);
        return p;
      },
      { message: `等待可点击元素 ${name}` },
    )
    .not.toBeNull();
  return p as unknown as Pt;
}

async function tap(page: Page, name: string): Promise<void> {
  const p = await point(page, name);
  await page.mouse.click(p.x, p.y);
}

async function drag(page: Page, name: string, to: Pt | string): Promise<void> {
  const from = await point(page, name);
  const dest = typeof to === 'string' ? await point(page, to) : to;
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  await page.mouse.move(dest.x, dest.y, { steps: 12 });
  await page.mouse.up();
}

async function expectWon(page: Page): Promise<void> {
  await expect.poll(async () => (await state(page)).won, { timeout: 10_000 }).toBe(true);
}

async function nextLevel(page: Page, expected: number): Promise<void> {
  await tap(page, 'next');
  await expect.poll(async () => (await state(page)).level, { timeout: 10_000 }).toBe(expected);
  await expect.poll(async () => (await state(page)).won).toBe(false);
}

async function open(page: Page, query = ''): Promise<void> {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.goto(`/index.html${query}`);
  await page.evaluate(() => localStorage.clear());
  await page.reload();
  await expect.poll(async () => (await state(page)).scene).toBe('start');
  (page as any).__errors = errors;
}

test('从开始页一路通关全部 8 关', async ({ page }) => {
  await open(page, '?adms=300');
  await tap(page, 'start');
  await expect.poll(async () => (await state(page)).level).toBe(0);

  // 1 数羊：先选错，再点灌木，选 5 只
  await tap(page, 't:opt:4 只');
  await expect.poll(async () => (await state(page)).toast).toContain('再数数');
  await tap(page, 't:bush');
  await expect.poll(async () => (await state(page)).state.bushMoved).toBe(true);
  await tap(page, 't:opt:5 只');
  await expectWon(page);
  await nextLevel(page, 1);

  // 2 找不同
  await tap(page, 't:same');
  await expect.poll(async () => (await state(page)).toast).toContain('一模一样');
  await tap(page, 't:odd');
  await expectWon(page);
  await nextLevel(page, 2);

  // 3 别点：点一下，然后忍住 5 秒
  await tap(page, 't:button');
  await expect.poll(async () => (await state(page)).state.presses).toBe(1);
  await expectWon(page);
  await nextLevel(page, 3);

  // 4 大象进冰箱
  await tap(page, 't:door');
  await expect.poll(async () => (await state(page)).state.step).toBe(1);
  await page.waitForTimeout(400);
  await drag(page, 't:elephant', 't:fridge');
  await expect.poll(async () => (await state(page)).state.step).toBe(2);
  await page.waitForTimeout(300);
  await tap(page, 't:door');
  await expectWon(page);
  await nextLevel(page, 4);

  // 5 打卡：手指滑向按钮它会逃，点日历过关
  const btn = await point(page, 't:button');
  await page.mouse.move(btn.x - 120, btn.y);
  await page.mouse.down();
  await page.mouse.move(btn.x, btn.y, { steps: 8 });
  await page.mouse.up();
  await expect.poll(async () => (await state(page)).state.hops).toBeGreaterThan(0);
  await tap(page, 't:calendar');
  await expectWon(page);
  await nextLevel(page, 5);

  // 6 倒水：按住，水面到绿线中间松手
  const faucet = await point(page, 't:tap');
  await page.mouse.move(faucet.x, faucet.y);
  await page.mouse.down();
  await expect
    .poll(async () => (await state(page)).state.waterTop, { intervals: [5], timeout: 10_000 })
    .toBeLessThanOrEqual(212);
  await page.mouse.up();
  await expectWon(page);
  await nextLevel(page, 6);

  // 7 最重
  await tap(page, 't:opt:same');
  await expect.poll(async () => (await state(page)).toast).toContain('生活零分');
  await tap(page, 't:opt:loan');
  await expectWon(page);
  await nextLevel(page, 7);

  // 8 叫醒同事
  await tap(page, 't:guy');
  await expect.poll(async () => (await state(page)).state.pokes).toBe(1);
  await drag(page, 't:sticker', 't:guy');
  await expectWon(page);
  await expect.poll(async () => (await state(page)).unlocked).toBe(7);
  // 最后一关有分享按钮
  await point(page, 'share');

  expect((page as any).__errors).toEqual([]);
});

test('提示：看完激励视频才显示提示', async ({ page }) => {
  await open(page, '?adms=500');
  await tap(page, 'start');
  await tap(page, 'hint');
  await expect(page.getByTestId('fake-ad')).toBeVisible();
  await expect(page.getByTestId('fake-ad')).toBeHidden();
  await expect.poll(async () => (await state(page)).toast).toContain('提示：灌木丛');
  expect((await state(page)).hintsShown).toBe(1);
  // 同一关再点免费
  await page.waitForTimeout(200);
  await tap(page, 'hint');
  await expect.poll(async () => (await state(page)).hintsShown).toBe(2);
  await expect(page.getByTestId('fake-ad')).toHaveCount(0);
});

test('提示：中途关闭广告不给提示', async ({ page }) => {
  await open(page, '?ad=cancel');
  await tap(page, 'start');
  await tap(page, 'hint');
  await expect.poll(async () => (await state(page)).toast).toContain('看完视频才能拿到提示');
  expect((await state(page)).hintsShown).toBe(0);
});

test('提示：广告出错时降级为免费提示', async ({ page }) => {
  await open(page, '?ad=error');
  await tap(page, 'start');
  await tap(page, 'hint');
  await expect.poll(async () => (await state(page)).toast).toContain('免费送你');
  expect((await state(page)).hintsShown).toBe(1);
});

test('进度保存：刷新后选关页可进入已解锁关卡', async ({ page }) => {
  await open(page);
  await tap(page, 'start');
  await tap(page, 't:bush');
  await tap(page, 't:opt:5 只');
  await expectWon(page);
  await page.reload();
  await expect.poll(async () => (await state(page)).scene).toBe('start');
  await tap(page, 'select');
  await expect.poll(async () => (await state(page)).scene).toBe('select');
  await tap(page, 'level:2');
  await expect.poll(async () => (await state(page)).level).toBe(1);
  // 未解锁的第 3 关点不进去
  await tap(page, 'menu');
  await tap(page, 'level:3');
  await page.waitForTimeout(200);
  expect((await state(page)).scene).toBe('select');
});

test('重来按钮重置关卡', async ({ page }) => {
  await open(page);
  await tap(page, 'start');
  await tap(page, 't:bush');
  await expect.poll(async () => (await state(page)).state.bushMoved).toBe(true);
  await tap(page, 'restart');
  await expect.poll(async () => (await state(page)).state.bushMoved).toBe(false);
});
