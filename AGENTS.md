# AGENTS.md —— 给 AI agent / 协作者的约定

项目：抖音小游戏「别按常理来」。TypeScript + Canvas 2D，esbuild 打包。详细说明见 README.md。

## 必须遵守

- **平台隔离**：只有 `src/platform/*` 和 `src/main.*.ts` 可以访问 `tt` / `window` / `document` / `localStorage`。其他代码一律走 `Platform` 接口。`npm run lint` 会检查。
- **不用 setTimeout/setInterval**：关卡里用 `this.timers.after()`，场景里用 `Timers`，这样重开/暂停/广告期间行为一致。
- **关卡坐标**：关卡在 400 宽的设计坐标里画和处理输入，框架负责缩放；用 `this.host.bounds` 铺满可见区域。
- **每关要有视觉交互**，文字只放题目和简短反馈（平台规范：避免低质文字类玩法）。
- **新增/修改关卡必须同时更新测试**：`tests/unit/levels.test.ts`（无头通关）和 `tests/e2e/play.spec.ts`（真实点击通关），并实现 `debugTargets()`。
- **不打包字体文件**（授权风险），只用 `src/core/draw.ts` 里的系统字体栈。
- **不要提交**：密钥、个人证件信息、真实姓名、`project.private.config.json`。AppID / 广告位 ID 不是密钥，填在 `platform/douyin/project.config.json` 与 `src/config.ts`。

## 提交前

```bash
npm run lint && npm test && npm run build
```

## 语言

代码注释、提交信息、PR 描述用中文。
