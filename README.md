# 别按常理来

抖音小游戏「别按常理来」：一本正经的题，不正经的答案。反套路脑洞解谜，每关一个画面、一次动手操作。
变现只用激励视频（看视频拿提示）和插屏广告，无内购。

- 技术栈：TypeScript + Canvas 2D + 自研极简场景/关卡框架，esbuild 打包成单个 `game.js`
- 无需任何 GUI 编辑器，所有内容都是代码，方便 AI agent 和人协作
- 同一份游戏代码跑两个平台：抖音小游戏（`tt.*` API）和浏览器（本地试玩 + 自动化测试）

## 快速开始

需要 Node.js 22+。

```bash
npm install
npm run dev          # 本地试玩：浏览器打开 http://localhost:5173/ ，改代码后刷新即可
npm run build        # 构建抖音包 → dist/douyin/
npm test             # 单元测试 + e2e（Playwright 在 web 版里自动通关全部关卡）
npm run lint         # 类型检查 + 平台隔离约定检查
```

浏览器里的广告是**模拟的**（2 秒假广告浮层）。可用 URL 参数模拟异常：
`?ad=cancel`（中途关闭）、`?ad=error`（拉取失败）、`?adms=500`（假广告时长）。

首次跑 e2e 若本机没有 Chromium：`npx playwright install chromium`。

## 导入抖音开发者工具

1. `npm run build`，产物在 `dist/douyin/`：`game.js`、`game.json`、`project.config.json`
2. 打开「抖音开发者工具」→ 小游戏 → 导入项目 → 选择 `dist/douyin` 目录
3. AppID 已写在 `project.config.json`（见下文「需要填写的配置」），导入时工具会自动带出
4. 模拟器预览后，务必用「真机预览」测一遍触摸与广告

> 每次改代码后重新 `npm run build`，开发者工具会自动刷新（或手动点编译）。

## 需要填写的配置（不是密钥，可以提交）

| 内容 | 位置 | 说明 |
| --- | --- | --- |
| 小游戏 AppID | `platform/douyin/project.config.json` 的 `appid` | 已填正式 AppID `tt590f2fb2c77c62cd02`（不是密钥）。临时换成其他 AppID 不用改文件：构建时 `DOUYIN_APPID=tt123... npm run build` |
| 激励视频广告位 ID | `src/config.ts` → `CONFIG.ads.rewardedVideoAdUnitId` | 开放平台开通流量主后创建；为空时「提示」直接免费给 |
| 插屏广告位 ID | `src/config.ts` → `CONFIG.ads.interstitialAdUnitId` | 为空时不弹插屏 |
| 著作权登记号 | `src/config.ts` → `CONFIG.copyright.registrationNo` | 软著下证后填写，显示在开始页「健康游戏忠告」下方；为空显示「（待登记）」 |
| 分享文案 | `src/config.ts` → `CONFIG.share.title` | |

插屏频控按开放平台规则实现（启动 30 秒内不弹、两次插屏间隔 ≥60 秒、激励视频后 ≥60 秒），另外每通过 3 关最多一次，见 `src/game/adPolicy.ts`。

## 目录结构

```
src/
  config.ts              广告位 ID、著作权登记号、健康游戏忠告文本
  main.douyin.ts         抖音入口
  main.web.ts            浏览器入口（挂测试钩子 window.__zg）
  platform/
    types.ts             平台接口 Platform（画布、触摸、存储、广告、分享）
    douyin.ts            抖音实现（tt.createCanvas / onTouch* / createRewardedVideoAd …）
    web.ts               浏览器实现（假广告浮层）
    tt.d.ts              用到的 tt API 的最小类型声明
  core/                  与平台无关的小工具
    geom.ts              几何、命中检测、舞台等比缩放
    draw.ts              配色、系统字体栈、路径、文字折行
    ui.ts                按钮、按钮组、Toast
    tween.ts timers.ts   补间、摇头动画、由主循环驱动的计时器
    drag.ts              拖动辅助
    gesture.ts           手势小工具：快划测速、沿路径滑动、划线切割、绕中心旋转
    mask.ts              擦除遮罩（擦雾气、刮开，支持雾气回来）
  game/
    game.ts              主循环、场景切换、输入分发
    scenes/              start（开始页 + 健康游戏忠告）/ levelSelect（选关）/ play（游戏页）
    progress.ts          进度存档
    ads.ts adPolicy.ts   提示广告流程、插屏频控
  levels/
    level.ts             关卡基类 Level、LevelDef、LevelHost
    kit.ts               关卡共用小工具（背景、底部选项按钮、绵羊）
    sprites.ts           公共美术 kit：打工人/老板/猫/狗/大象/长颈鹿/狮子/斑马/猴子/冰箱/手机/大按钮/对话气泡/爱心
    l01-*.ts … l60-*.ts  60 个关卡（文件编号 = 当前关卡位置）
    index.ts             关卡顺序表（按 docs/关卡清单.md）
platform/douyin/         game.json、project.config.json 模板
tests/unit/              Vitest 单元测试（框架逻辑、手势/遮罩 + 每关无头通关）
tests/e2e/               Playwright：web 版真实点击/拖动通关（390x844、320x568、768x1024 各一遍）
tools/                   build.mjs（esbuild）、serve.mjs、lint.mjs
```

## 怎么加一关

1. 新建 `src/levels/l61-xxx.ts`：

```ts
import { C, circlePath, paint, type G } from '../core/draw';
import { pointInCircle, type Vec2 } from '../core/geom';
import { Level, type LevelDef } from './level';
import { fillBounds } from './kit';

class MyLevel extends Level {
  override draw(g: G): void {
    fillBounds(g, this.host.bounds, C.card);   // 铺满舞台背景
    circlePath(g, 200, 200, 60);                // 400x400 设计坐标
    paint(g, C.pink);
  }
  override pointerDown(p: Vec2): void {         // p 已是设计坐标
    if (pointInCircle(p, 200, 200, 60)) this.win('过关文案');
    else this.toast('点错啦');
  }
  override debugTargets() {                     // 给测试用的可点击点
    return { ball: { x: 200, y: 200 } };
  }
}

export const level61: LevelDef = {
  id: 'my-level',               // 存档用，定了别改
  question: '题目尽量短',
  hint: '看完广告后显示的提示',
  create: (host) => new MyLevel(host),
};
```

2. 在 `src/levels/index.ts` 的 `LEVELS` 里加上 `level61`
3. 在 `tests/unit/levels-batch6.test.ts`（或新建的单测文件，桩 host 见 `tests/unit/harness.ts`）和 `tests/e2e/play.spec.ts` 里补上这一关的通关步骤
4. `npm run dev` 试玩，`npm test` 全绿再提交

关卡可用的能力：`this.toast()`、`this.win()`、`this.fail()`（提示后自动重开）、`this.timers.after()`、`this.tweens.to()`、`Drag`、`Button/ButtonGroup`、`this.host.random()`；
题目栏要参与玩法（如第 50 关拖走题目里的字）时在 LevelDef 设 `titleInteractive: true`：框架不再画题目，关卡在 `drawOverlay()` 里按 `host.title` 自己画，题目区域的指针事件也交给关卡；
需要双指等多点触控时设 `multiTouch: true`：框架把每根手指的事件（带 id，设计坐标）转发给 `Level.touch()`（抖音按 changedTouches、浏览器按 pointerId 区分手指）；
手势用 `core/gesture.ts`（`SwipeTracker` 测速时传 `this.now()`）、擦除用 `core/mask.ts`，角色道具优先复用 `levels/sprites.ts`。
底部要放选项按钮的关卡把 `designHeight` 设大一些（如 540），保证矮屏上按钮不挡画面。

**内容规范**：抖音平台不鼓励「低质文字类」玩法。每关必须有画面和动手交互（点、拖、按住、等待……），文字只用于题目和简短反馈。

## 尚未决定

- 开源许可证：仓库暂未包含 LICENSE，待确认。
