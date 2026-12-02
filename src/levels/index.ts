import type { LevelDef } from './level';
import { level01 } from './l01-sheep';
import { level02 } from './l02-odd-char';
import { level03 } from './l03-dont-press';
import { level04 } from './l04-elephant';
import { level05 } from './l05-clock-in';
import { level06 } from './l06-pour-water';
import { level07 } from './l07-wake-up';
import { level08 } from './l08-find-phone';
import { level09 } from './l09-elevator';
import { level10 } from './l10-dont-press-2';
import { level11 } from './l11-cool-noodles';
import { level12 } from './l12-wifi-cat';
import { level13 } from './l13-crosswalk';
import { level14 } from './l14-heaviest';
import { level15 } from './l15-milk-tea';
import { level16 } from './l16-dog-sit';
import { level17 } from './l17-toothpaste';
import { level18 } from './l18-chips';
import { level19 } from './l19-foggy-mirror';
import { level20 } from './l20-giraffe';

/**
 * 关卡顺序表（按 docs/关卡清单.md）。新增关卡：新建 lNN-xxx.ts，导出 LevelDef，加到这里。
 * 存档按 id 记录，调整顺序不会丢进度。
 */
export const LEVELS: readonly LevelDef[] = [
  level01,
  level02,
  level03,
  level04,
  level05,
  level06,
  level07,
  level08,
  level09,
  level10,
  level11,
  level12,
  level13,
  level14,
  level15,
  level16,
  level17,
  level18,
  level19,
  level20,
];
