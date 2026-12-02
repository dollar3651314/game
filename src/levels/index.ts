import type { LevelDef } from './level';
import { level01 } from './l01-sheep';
import { level02 } from './l02-odd-char';
import { level03 } from './l03-dont-press';
import { level04 } from './l04-elephant';
import { level05 } from './l05-clock-in';
import { level06 } from './l06-pour-water';
import { level07 } from './l07-heaviest';
import { level08 } from './l08-wake-up';

/** 关卡顺序表。新增关卡：新建 lNN-xxx.ts，导出 LevelDef，加到这里。 */
export const LEVELS: readonly LevelDef[] = [level01, level02, level03, level04, level05, level06, level07, level08];
