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
import { level21 } from './l21-forest-meeting';
import { level22 } from './l22-cat-nails';
import { level23 } from './l23-group-photo';
import { level24 } from './l24-ice-cream';
import { level25 } from './l25-cactus';
import { level26 } from './l26-screen-film';
import { level27 } from './l27-seedlings';
import { level28 } from './l28-blind-date';
import { level29 } from './l29-earphones';
import { level30 } from './l30-cake';
import { level31 } from './l31-crow-water';
import { level32 } from './l32-rush-hour';
import { level33 } from './l33-seesaw';
import { level34 } from './l34-boat-sword';
import { level35 } from './l35-instant-noodles';
import { level36 } from './l36-tortoise-hare';
import { level37 } from './l37-barbell';
import { level38 } from './l38-moon-photo';
import { level39 } from './l39-light-bulb';
import { level40 } from './l40-video-meeting';
import { level41 } from './l41-kite';
import { level42 } from './l42-laundry';
import { level43 } from './l43-falling-phone';
import { level44 } from './l44-bedtime';
import { level45 } from './l45-bus';
import { level46 } from './l46-sheep-pen';
import { level47 } from './l47-tilted-room';
import { level48 } from './l48-microwave';
import { level49 } from './l49-parcel-locker';
import { level50 } from './l50-dont-press-3';
import { level51 } from './l51-checkout';
import { level52 } from './l52-subway-seat';
import { level53 } from './l53-winter-morning';
import { level54 } from './l54-frog-well';
import { level55 } from './l55-watermelon';
import { level56 } from './l56-make-up';
import { level57 } from './l57-lift-cat';
import { level58 } from './l58-fried-rice';
import { level59 } from './l59-unbox';
import { level60 } from './l60-clock-out';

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
  level21,
  level22,
  level23,
  level24,
  level25,
  level26,
  level27,
  level28,
  level29,
  level30,
  level31,
  level32,
  level33,
  level34,
  level35,
  level36,
  level37,
  level38,
  level39,
  level40,
  level41,
  level42,
  level43,
  level44,
  level45,
  level46,
  level47,
  level48,
  level49,
  level50,
  level51,
  level52,
  level53,
  level54,
  level55,
  level56,
  level57,
  level58,
  level59,
  level60,
];
