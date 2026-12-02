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

async function waitRestart(page: Page): Promise<void> {
  await expect.poll(async () => (await state(page)).failed).toBe(true);
  await expect.poll(async () => (await state(page)).failed, { timeout: 10_000 }).toBe(false);
}

async function playLevels21to30(page: Page): Promise<void> {
  // 21 森林大会：选错有反馈，选长颈鹿
  await tap(page, 't:opt:zebra');
  await expect.poll(async () => (await state(page)).toast).toContain('就在那儿');
  await tap(page, 't:opt:giraffe');
  await expectWon(page);
  await nextLevel(page, 21);

  // 22 剪指甲：剪刀靠近猫会跑；纸箱放地上，猫钻进去后剪
  await drag(page, 't:clippers', 't:cat');
  await expect.poll(() => st(page, 'flees')).toBe(1);
  await page.waitForTimeout(400);
  await drag(page, 't:box', 't:floor');
  await expect.poll(() => st(page, 'inBox'), { timeout: 5000 }).toBe(true);
  await drag(page, 't:clippers', 't:paw');
  await expectWon(page);
  await nextLevel(page, 22);

  // 23 合照：直接按快门少一个人；开定时再把摄影师拖进队伍
  await tap(page, 't:shutter');
  await expect.poll(() => st(page, 'shot')).toBe('missing');
  await tap(page, 't:timer');
  await expect.poll(() => st(page, 'counting')).toBe(true);
  await drag(page, 't:photographer', 't:group');
  await expect.poll(() => st(page, 'inGroup')).toBe(true);
  await expectWon(page);
  await nextLevel(page, 23);

  // 24 冰淇淋：拖回家半路化完，点一下吃掉
  await drag(page, 't:icecream', 't:home');
  await expect.poll(() => st(page, 'melts')).toBe(1);
  await expect.poll(() => st(page, 'gone')).toBe(false);
  await page.waitForTimeout(200);
  await tap(page, 't:icecream');
  await expectWon(page);
  await nextLevel(page, 24);

  // 25 仙人掌：浇水失败重开，搬到窗台
  await drag(page, 't:can', 't:abovePot');
  await waitRestart(page);
  await drag(page, 't:pot', 't:sill');
  await expectWon(page);
  await nextLevel(page, 25);

  // 26 贴膜：刮一遍剩一个泡；掀角 → 胶带粘灰 → 放下 → 再刮
  const scrape = async () => {
    const card = await point(page, 't:card');
    const top = await point(page, 't:scrapeTop');
    const bottom = await point(page, 't:scrapeBottom');
    await page.mouse.move(card.x, card.y);
    await page.mouse.down();
    await page.mouse.move(top.x, top.y, { steps: 6 });
    await page.mouse.move(bottom.x, bottom.y, { steps: 12 });
    await page.mouse.up();
  };
  await scrape();
  await expect.poll(() => st(page, 'bubbles')).toBe(0);
  await expect.poll(() => st(page, 'dust')).toBe(true);
  await page.waitForTimeout(300);
  await drag(page, 't:corner', 't:cornerTo');
  await expect.poll(() => st(page, 'lifted')).toBe(true);
  await drag(page, 't:tape', 't:dust');
  await expect.poll(() => st(page, 'dust')).toBe(false);
  await page.waitForTimeout(300);
  await tap(page, 't:flap');
  await expect.poll(() => st(page, 'lifted')).toBe(false);
  await scrape();
  await expectWon(page);
  await nextLevel(page, 26);

  // 27 禾苗：往上拔失败重开；浇水后等三天三夜
  await drag(page, 't:sprout', 't:sproutUp');
  await waitRestart(page);
  await drag(page, 't:can', 't:field');
  await expect.poll(() => st(page, 'watered')).toBe(true);
  await expectWon(page);
  await nextLevel(page, 27);

  // 28 相亲：两部手机都收进收纳盒
  await tap(page, 't:personL');
  await expect.poll(() => st(page, 'pokes')).toBe(1);
  await drag(page, 't:phoneL', 't:box');
  await expect.poll(() => st(page, 'stored')).toBe(1);
  await drag(page, 't:phoneR', 't:box');
  await expectWon(page);
  await nextLevel(page, 28);

  // 29 耳机线：拉一头越拉越紧；提着插头到最高处
  await drag(page, 't:budL', 't:budAway');
  await expect.poll(() => st(page, 'tight')).toBe(1);
  await page.waitForTimeout(300);
  await drag(page, 't:plug', 't:top');
  await expect.poll(() => st(page, 'freed')).toBe(true);
  await expectWon(page);
  await nextLevel(page, 29);

  // 30 蛋糕：猫狗室友都说不是自己，点屏幕最下方拿叉子的手
  await tap(page, 't:cat');
  await tap(page, 't:dog');
  await tap(page, 't:roommate');
  await expect.poll(() => st(page, 'asked')).toBe(3);
  await tap(page, 't:hand');
  await expect.poll(() => st(page, 'found')).toBe(true);
  await expectWon(page);
}

async function playLevels31to40(page: Page): Promise<void> {
  // 31 乌鸦：丢一颗石子，再把吸管插进瓶子
  await drag(page, 't:stone', 't:mouth');
  await expect.poll(() => st(page, 'dropped')).toBe(1);
  await drag(page, 't:straw', 't:mouth');
  await expectWon(page);
  await nextLevel(page, 31);

  // 32 地铁：硬挤被弹回；等空车再点他
  await drag(page, 't:guy', 't:door');
  await expect.poll(() => st(page, 'bounces')).toBe(1);
  await expect.poll(() => st(page, 'phase'), { timeout: 10_000 }).toBe('empty');
  await tap(page, 't:guy');
  await expectWon(page);
  await nextLevel(page, 32);

  // 33 跷跷板：加一个玩具不够，把大人挪到平衡点
  await drag(page, 't:toy0', 't:kidSide');
  await expect.poll(() => st(page, 'toys')).toBe(1);
  await page.waitForTimeout(300);
  await drag(page, 't:adult', 't:balance');
  await expectWon(page);
  await nextLevel(page, 33);

  // 34 刻舟求剑：点记号不对，点冒泡的水面
  await tap(page, 't:mark');
  await expect.poll(() => st(page, 'marks')).toBe(1);
  await tap(page, 't:splash');
  await expectWon(page);
  await nextLevel(page, 34);

  // 35 泡面：按住倒水到线，书压盖子，等三圈
  const kettle = await point(page, 't:kettle');
  await page.mouse.move(kettle.x, kettle.y);
  await page.mouse.down();
  await expect.poll(() => st(page, 'level'), { intervals: [5], timeout: 10_000 }).toBeGreaterThanOrEqual(0.76);
  await page.mouse.up();
  await expect.poll(() => st(page, 'poured')).toBe(true);
  await drag(page, 't:book', 't:lid');
  await expect.poll(() => st(page, 'pressed')).toBe(true);
  await expectWon(page);
  await nextLevel(page, 35);

  // 36 龟兔：乌龟骑到兔子背上，再叫醒兔子
  await drag(page, 't:turtle', 't:rabbitBack');
  await expect.poll(() => st(page, 'riding')).toBe(true);
  await tap(page, 't:rabbit');
  await expectWon(page);
  await nextLevel(page, 36);

  // 37 杠铃：连点只会脸红；两边各拿下两片再连点
  for (let i = 0; i < 5; i++) await tap(page, 't:lifter');
  await expect.poll(async () => (await state(page)).toast).toContain('量力而行');
  for (const side of ['t:plateL', 't:plateL', 't:plateR', 't:plateR']) {
    await drag(page, side, 't:rack');
    await page.waitForTimeout(50);
  }
  await expect.poll(() => st(page, 'plates')).toEqual([1, 1]);
  for (let i = 0; i < 4; i++) await tap(page, 't:lifter');
  await expectWon(page);
  await nextLevel(page, 37);

  // 38 摘月亮：挪到手指捏住月亮，按快门
  await drag(page, 't:boy', 't:align');
  await expect.poll(() => st(page, 'aligned')).toBe(true);
  await tap(page, 't:shutter');
  await expectWon(page);
  await nextLevel(page, 38);

  // 39 换灯泡：关开关 → 换灯泡 → 开灯
  await tap(page, 't:switch');
  await expect.poll(() => st(page, 'on')).toBe(false);
  await drag(page, 't:newBulb', 't:socket');
  await expect.poll(() => st(page, 'replaced')).toBe(true);
  await tap(page, 't:switch');
  await expectWon(page);
  await nextLevel(page, 39);

  // 40 视频会议：直接入会被拦；掰屏幕、挡晾衣架、入会
  await tap(page, 't:join');
  await expect.poll(async () => (await state(page)).toast).toContain('睡裤');
  await drag(page, 't:screenTop', 't:screenUp');
  await expect.poll(() => st(page, 'pantsHidden')).toBe(true);
  await drag(page, 't:plant', 't:rack');
  await expect.poll(() => st(page, 'rackCovered')).toBe(true);
  await tap(page, 't:join');
  await expect.poll(() => st(page, 'joined')).toBe(true);
  await expectWon(page);
}

async function playLevels41to50(page: Page): Promise<void> {
  // 41 风筝：顺风跑风筝在地上拖；点他转身，再按住跑
  const field = await point(page, 't:field');
  await page.mouse.move(field.x, field.y);
  await page.mouse.down();
  await page.waitForTimeout(700);
  await page.mouse.up();
  await expect.poll(() => st(page, 'drags')).toBe(1);
  await tap(page, 't:kid');
  await expect.poll(() => st(page, 'facing')).toBe(-1);
  await page.mouse.move(field.x, field.y);
  await page.mouse.down();
  await expect.poll(() => st(page, 'flying'), { timeout: 10_000 }).toBe(true);
  await page.mouse.up();
  await expectWon(page);
  await nextLevel(page, 41);

  // 42 收衣服：袜子先点夹子
  await tap(page, 't:sock');
  await expect.poll(() => st(page, 'sockTries')).toBe(1);
  for (const k of ['t:shirt', 't:pants', 't:towel', 't:clip', 't:sock']) await tap(page, k);
  await expectWon(page);
  await nextLevel(page, 42);

  // 43 接手机：靠垫拖到它下方，等它掉下来
  await drag(page, 't:cushion', 't:underEdge');
  await expect.poll(() => st(page, 'landed'), { timeout: 12_000 }).toBe(true);
  await expectWon(page);
  await nextLevel(page, 43);

  // 44 睡觉：关灯没用；手机拿去书桌充电
  await tap(page, 't:switch');
  await expect.poll(() => st(page, 'lightOn')).toBe(false);
  await drag(page, 't:phone', 't:charger');
  await expectWon(page);
  await nextLevel(page, 44);

  // 45 公交：狂奔追不上；点对面进站的那辆
  for (let i = 0; i < 3; i++) await tap(page, 't:guy');
  await expect.poll(() => st(page, 'taps')).toBe(3);
  await page.waitForTimeout(1600);
  await tap(page, 't:other');
  await expectWon(page);
  await nextLevel(page, 45);

  // 46 羊圈：补缺口 → 挪灌木 → 补第二个洞
  await drag(page, 't:plank', 't:gap1');
  await expect.poll(() => st(page, 'gap1Open')).toBe(false);
  await drag(page, 't:bush', 't:bushAway');
  await expect.poll(() => st(page, 'bushMoved')).toBe(true);
  await drag(page, 't:plank', 't:gap2');
  await expectWon(page);
  await nextLevel(page, 46);

  // 47 歪房间：拖地板绕中心把房间转正
  await drag(page, 't:floorFrom', 't:floorTo');
  await expect.poll(() => st(page, 'done')).toBe(true);
  await expectWon(page);
  await nextLevel(page, 47);

  // 48 微波炉：饭倒进瓷碗 → 碗放进去 → 顺时针拧旋钮
  await drag(page, 't:box', 't:bowl');
  await expect.poll(() => st(page, 'bowlRice')).toBe(true);
  await page.waitForTimeout(300);
  await drag(page, 't:bowl', 't:oven');
  await expect.poll(() => st(page, 'inside')).toBe('bowl');
  const knob = [];
  for (const k of ['t:knobA', 't:knobB', 't:knobC', 't:knobD']) knob.push(await point(page, k));
  await page.mouse.move(knob[0].x, knob[0].y);
  await page.mouse.down();
  for (let i = 1; i < 4; i++) await page.mouse.move(knob[i].x, knob[i].y, { steps: 4 });
  await page.mouse.up();
  await expect.poll(() => st(page, 'heating')).toBe(true);
  await expectWon(page);
  await nextLevel(page, 48);

  // 49 快递柜：划走通知 → 输码 → 搬板凳
  await drag(page, 't:banner', 't:bannerAway');
  await expect.poll(() => st(page, 'bannerGone')).toBe(true);
  for (const d of '4827') await tap(page, `t:key:${d}`);
  await tap(page, 't:key:确定');
  await expect.poll(() => st(page, 'open')).toBe(true);
  await drag(page, 't:stool', 't:underTarget');
  await expectWon(page);
  await nextLevel(page, 49);

  // 50 别点（终）：点不行；把题目里的「别」拖出来扔掉，再点
  await tap(page, 't:button');
  await expect.poll(() => st(page, 'taps')).toBe(1);
  await drag(page, 't:bie', 't:trash');
  await expect.poll(() => st(page, 'removed')).toBe(true);
  await expect.poll(() => st(page, 'title')).toBe('千万点这个按钮');
  await page.waitForTimeout(500);
  await tap(page, 't:button');
  await expectWon(page);
}

async function playLevels51to60(page: Page): Promise<void> {
  // 51 结账：最短那队卡纸，点自助结账机
  await tap(page, 't:short');
  await expect.poll(async () => (await state(page)).toast).toContain('卡纸');
  await tap(page, 't:kiosk');
  await expectWon(page);
  await nextLevel(page, 51);

  // 52 座位：先坐下，老人走到面前后起身让座
  await tap(page, 't:seat');
  await expect.poll(() => st(page, 'seated')).toBe(true);
  await expect.poll(() => st(page, 'arrived'), { timeout: 10_000 }).toBe(true);
  await tap(page, 't:me');
  await expectWon(page);
  await nextLevel(page, 52);

  // 53 起床：打开远处的取暖器
  await tap(page, 't:clock');
  await expect.poll(() => st(page, 'snoozes')).toBe(1);
  await tap(page, 't:heater');
  await expect.poll(() => st(page, 'on')).toBe(true);
  await expectWon(page);
  await nextLevel(page, 53);

  // 54 青蛙：放桶，连点辘轳
  await tap(page, 't:bucket');
  await expect.poll(() => st(page, 'frogIn')).toBe(true);
  for (let i = 0; i < 8; i++) await tap(page, 't:crank');
  await expectWon(page);
  await nextLevel(page, 54);

  // 55 西瓜：掀桌布见狗，十字两刀
  await tap(page, 't:tail');
  await expect.poll(() => st(page, 'dog')).toBe(true);
  await drag(page, 't:hL', 't:hR');
  await expect.poll(() => st(page, 'cuts')).toBe(1);
  await drag(page, 't:vT', 't:vB');
  await expectWon(page);
  await nextLevel(page, 55);

  // 56 和好：带伞的人拖到另一个人身边
  await drag(page, 't:a', 't:nearB');
  await expectWon(page);
  await nextLevel(page, 56);

  // 57 抱猫：两根手指（CDP 触摸事件）一前一后往上托
  const a = await point(page, 't:catFront');
  const b = await point(page, 't:catBack');
  const a2 = await point(page, 't:catFrontUp');
  const b2 = await point(page, 't:catBackUp');
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('Input.dispatchTouchEvent', {
    type: 'touchStart',
    touchPoints: [
      { x: a.x, y: a.y, id: 1 },
      { x: b.x, y: b.y, id: 2 },
    ],
  });
  for (let i = 1; i <= 8; i++) {
    const k = i / 8;
    await cdp.send('Input.dispatchTouchEvent', {
      type: 'touchMove',
      touchPoints: [
        { x: a.x, y: a.y + (a2.y - a.y) * k, id: 1 },
        { x: b.x, y: b.y + (b2.y - b.y) * k, id: 2 },
      ],
    });
  }
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await expect.poll(() => st(page, 'lifted')).toBe(true);
  await expectWon(page);
  await nextLevel(page, 57);

  // 58 蛋炒饭：按住点火 → 油 → 蛋 → 冰箱隔夜饭 → 关火
  const knob = await point(page, 't:knob');
  await page.mouse.move(knob.x, knob.y);
  await page.mouse.down();
  await expect.poll(() => st(page, 'flame')).toBe(true);
  await page.mouse.up();
  await drag(page, 't:oil', 't:pan');
  await expect.poll(() => st(page, 'oil')).toBe(true);
  await drag(page, 't:egg', 't:pan');
  await expect.poll(() => st(page, 'egg')).toBe(true);
  await tap(page, 't:fridge');
  await expect.poll(() => st(page, 'fridge')).toBe(true);
  await page.waitForTimeout(350);
  await drag(page, 't:leftover', 't:pan');
  await expect.poll(() => st(page, 'done')).toBe(true);
  await tap(page, 't:knob');
  await expectWon(page);
  await nextLevel(page, 58);

  // 59 拆快递：掀脚垫拿钥匙，沿胶带缝划开两层
  await drag(page, 't:mat', 't:matAway');
  await expect.poll(() => st(page, 'matMoved')).toBe(true);
  await tap(page, 't:key');
  await expect.poll(() => st(page, 'hasKey')).toBe(true);
  await drag(page, 't:seamFrom', 't:seamTo');
  await expect.poll(() => st(page, 'layer')).toBe(1);
  await drag(page, 't:seamFrom', 't:seamTo');
  await expectWon(page);
  await nextLevel(page, 59);

  // 60 下班：保存再合电脑、大象回冰箱、18:00 点门
  await tap(page, 't:save');
  await expect.poll(() => st(page, 'saved')).toBe(true);
  await drag(page, 't:lid', 't:lidDown');
  await expect.poll(() => st(page, 'closed')).toBe(true);
  await tap(page, 't:fridge');
  await expect.poll(() => st(page, 'fridgeOpen')).toBe(true);
  await page.waitForTimeout(350);
  await drag(page, 't:elephant', 't:fridgeIn');
  await expect.poll(() => st(page, 'eleIn')).toBe(true);
  await expect.poll(() => st(page, 'six'), { timeout: 10_000 }).toBe(true);
  await tap(page, 't:door');
  await expectWon(page);
}

async function playAll(page: Page): Promise<void> {
  // 60 关一路通关要两三分钟，单独放宽超时
  test.setTimeout(360_000);
  await open(page, '?adms=300');
  await tap(page, 'start');
  await expect.poll(async () => (await state(page)).level).toBe(0);
  await playLevels1to7(page);
  await playLevels8to20(page);
  await nextLevel(page, 20);
  await playLevels21to30(page);
  await nextLevel(page, 30);
  await playLevels31to40(page);
  await nextLevel(page, 40);
  await playLevels41to50(page);
  await nextLevel(page, 50);
  await playLevels51to60(page);
  await expect.poll(async () => (await state(page)).unlocked).toBe(59);
  // 最后一关有分享按钮
  await point(page, 'share');
  expect((page as any).__errors).toEqual([]);
}

test('从开始页一路通关全部 60 关', async ({ page }) => {
  await playAll(page);
});

for (const vp of [
  { width: 320, height: 568 },
  { width: 768, height: 1024 },
]) {
  test.describe(`屏幕 ${vp.width}x${vp.height}`, () => {
    test.use({ viewport: vp });
    test(`${vp.width}x${vp.height} 一路通关全部 60 关`, async ({ page }) => {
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
