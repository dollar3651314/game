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

async function playLevels1to7(page: Page): Promise<void> {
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

  // 7 叫醒同事（原第 8 关）
  await tap(page, 't:guy');
  await expect.poll(async () => (await state(page)).state.pokes).toBe(1);
  await drag(page, 't:sticker', 't:guy');
  await expectWon(page);
  await nextLevel(page, 7);
}

async function playHeaviest(page: Page): Promise<void> {
  // 14 最重（原第 7 关）
  await tap(page, 't:opt:same');
  await expect.poll(async () => (await state(page)).toast).toContain('生活零分');
  await tap(page, 't:opt:loan');
  await expectWon(page);
  await nextLevel(page, 14);
}

/** 慢慢拖：每步之间停顿 delayMs，保证浏览器逐个派发 move 事件 */
async function slowDrag(page: Page, name: string, to: string, steps: number, delayMs: number): Promise<void> {
  const from = await point(page, name);
  const dest = await point(page, to);
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  for (let i = 1; i <= steps; i++) {
    await page.waitForTimeout(delayMs);
    await page.mouse.move(from.x + ((dest.x - from.x) * i) / steps, from.y + ((dest.y - from.y) * i) / steps);
  }
  await page.mouse.up();
}

/** 快划：两步内划到目标 */
async function flick(page: Page, name: string, to: string): Promise<void> {
  const from = await point(page, name);
  const dest = await point(page, to);
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  await page.mouse.move(dest.x, dest.y, { steps: 2 });
  await page.mouse.up();
}

const st = async (page: Page, key: string): Promise<any> => (await state(page)).state[key];

async function playLevels8to20(page: Page): Promise<void> {
  // 8 找手机：翻沙发垫是遥控器，点他手里亮着的手机
  await tap(page, 't:cushion');
  await expect.poll(async () => (await state(page)).toast).toContain('遥控器');
  await tap(page, 't:phone');
  await expectWon(page);
  await nextLevel(page, 8);

  // 9 电梯：按按钮楼层往上走，走楼梯
  await tap(page, 't:button');
  await expect.poll(() => st(page, 'floor')).toBeGreaterThan(15);
  await tap(page, 't:stairs');
  await expectWon(page);
  await nextLevel(page, 9);

  // 10 这次也别点：点一下被吐槽，按住 2 秒过关
  await tap(page, 't:button');
  await expect.poll(() => st(page, 'presses')).toBe(1);
  const big = await point(page, 't:button');
  await page.mouse.move(big.x, big.y);
  await page.mouse.down();
  await expectWon(page);
  await page.mouse.up();
  await nextLevel(page, 10);

  // 11 面太烫：把风扇插头拖进插座
  await drag(page, 't:plug', 't:socket');
  await expect.poll(() => st(page, 'plugged')).toBe(true);
  await expectWon(page);
  await nextLevel(page, 11);

  // 12 信号：拖手机没用，把猫拖到地上
  await drag(page, 't:phone', 't:corner');
  await expect.poll(async () => (await state(page)).toast).toContain('一格');
  await drag(page, 't:cat', 't:floor');
  await expectWon(page);
  await nextLevel(page, 12);

  // 13 过马路：红灯点只给提示，等绿灯再点
  await tap(page, 't:person');
  await expect.poll(async () => (await state(page)).toast).toContain('红灯');
  await expect.poll(() => st(page, 'green'), { timeout: 10_000 }).toBe(true);
  await tap(page, 't:person');
  await expectWon(page);
  await nextLevel(page, 13);

  await playHeaviest(page);

  // 15 奶茶：慢慢戳吸管弯了，快速往下划插进去
  await slowDrag(page, 't:straw', 't:below', 16, 45);
  await expect.poll(() => st(page, 'bends')).toBe(1);
  await expect.poll(() => st(page, 'bent')).toBe(false);
  await page.waitForTimeout(300);
  await flick(page, 't:straw', 't:below');
  await expect.poll(() => st(page, 'inside')).toBe(true);
  await expectWon(page);
  await nextLevel(page, 15);

  // 16 狗：喂到嘴边被吃，举到头顶它坐下
  await drag(page, 't:treat', 't:mouth');
  await expect.poll(() => st(page, 'eaten')).toBe(1);
  await expect.poll(() => st(page, 'treatVisible')).toBe(true);
  await drag(page, 't:treat', 't:aboveHead');
  await expectWon(page);
  await nextLevel(page, 16);

  // 17 牙膏：捏不出来，从尾巴往管口划
  await tap(page, 't:middle');
  await expect.poll(() => st(page, 'squeezes')).toBe(1);
  await drag(page, 't:tail', 't:head');
  await expectWon(page);
  await nextLevel(page, 17);

  // 18 薯片：照「此处撕开」划撕不开，点袋子翻面，从背面缺口划开
  await drag(page, 't:cutFrom', 't:cutTo');
  await expect.poll(() => st(page, 'tries')).toBe(1);
  await tap(page, 't:bag');
  await expect.poll(() => st(page, 'back')).toBe(true);
  await expect.poll(() => st(page, 'flipping')).toBe(false);
  await drag(page, 't:cutFrom', 't:cutTo');
  await expectWon(page);
  await nextLevel(page, 18);

  // 19 镜子：先开排气扇，再来回擦
  await tap(page, 't:switch');
  await expect.poll(() => st(page, 'fan')).toBe(true);
  const tl = await point(page, 't:mirrorTL');
  const br = await point(page, 't:mirrorBR');
  await page.mouse.move(tl.x, tl.y);
  await page.mouse.down();
  for (let row = 0; row <= 9; row++) {
    const y = tl.y + ((br.y - tl.y) * row) / 9;
    await page.mouse.move(row % 2 ? tl.x : br.x, y, { steps: 4 });
    if (row < 9) await page.mouse.move(row % 2 ? tl.x : br.x, tl.y + ((br.y - tl.y) * (row + 1)) / 9, { steps: 2 });
  }
  await page.mouse.up();
  await expectWon(page);
  await nextLevel(page, 19);

  // 20 长颈鹿：直接塞满了；开门 → 拖出大象 → 放长颈鹿 → 关门
  await drag(page, 't:giraffe', 't:fridge');
  await expect.poll(() => st(page, 'fulls')).toBe(1);
  await page.waitForTimeout(350);
  await tap(page, 't:door');
  await expect.poll(() => st(page, 'doorOpen')).toBe(true);
  await page.waitForTimeout(400);
  await drag(page, 't:elephant', 't:outside');
  await expect.poll(() => st(page, 'eleOut')).toBe(true);
  await page.waitForTimeout(300);
  await drag(page, 't:giraffe', 't:fridge');
  await expect.poll(() => st(page, 'girIn')).toBe(true);
  await page.waitForTimeout(350);
  await tap(page, 't:door');
  await expectWon(page);
}

async function playAll(page: Page): Promise<void> {
  await open(page, '?adms=300');
  await tap(page, 'start');
  await expect.poll(async () => (await state(page)).level).toBe(0);
  await playLevels1to7(page);
  await playLevels8to20(page);
  await expect.poll(async () => (await state(page)).unlocked).toBe(19);
  // 最后一关有分享按钮
  await point(page, 'share');
  expect((page as any).__errors).toEqual([]);
}

test('从开始页一路通关全部 20 关', async ({ page }) => {
  await playAll(page);
});

for (const vp of [
  { width: 320, height: 568 },
  { width: 768, height: 1024 },
]) {
  test.describe(`屏幕 ${vp.width}x${vp.height}`, () => {
    test.use({ viewport: vp });
    test(`${vp.width}x${vp.height} 一路通关全部 20 关`, async ({ page }) => {
      await playAll(page);
    });
  });
}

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
