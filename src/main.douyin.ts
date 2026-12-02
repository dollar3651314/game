/** 抖音小游戏入口（打包为 dist/douyin/game.js） */
import { Game } from './game/game';
import { createDouyinPlatform, setupDouyinShareMenu } from './platform/douyin';

setupDouyinShareMenu();
new Game(createDouyinPlatform()).start();
