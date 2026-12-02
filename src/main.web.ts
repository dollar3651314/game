/** 浏览器入口（本地试玩 / e2e 测试），打包为 dist/web/game.js */
import { Game } from './game/game';
import { createWebPlatform } from './platform/web';

const root = document.getElementById('app') ?? document.body;
const game = new Game(createWebPlatform(root));
game.start();

// e2e 测试钩子：只读状态 + 可点击元素坐标
(window as unknown as { __zg: unknown }).__zg = {
  state: () => game.debugState(),
  point: (name: string) => game.debugPoint(name),
  points: () => game.debugPoints(),
};
