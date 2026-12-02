import type { G } from '../core/draw';
import type { Rect, Vec2 } from '../core/geom';
import { Timers } from '../core/timers';
import { Tweens } from '../core/tween';

/** 关卡舞台的设计尺寸：所有关卡都在 400x400 的坐标系里画，框架负责等比缩放居中。 */
export const STAGE = 400;

/** 框架提供给关卡的能力（由 PlayScene 实现，单测里可以用桩） */
export interface LevelHost {
  /** 舞台在设计坐标中的可见范围（屏幕比 400x400 高/宽时会超出 0..400） */
  readonly bounds: Rect;
  /** 1 个设计单位 = 多少逻辑像素 */
  readonly unitPx: number;
  toast(msg: string, ms?: number): void;
  /** 过关（重复调用无效） */
  win(msg: string): void;
  /** 失败：提示后自动重开本关 */
  fail(msg: string, restartAfterMs?: number): void;
  /** 随机数（可注入，便于测试） */
  random(): number;
  vibrate(): void;
  /**
   * 题目栏在设计坐标中的位置（通常在舞台上方，y 为负）。
   * 只有 LevelDef.titleInteractive 的关卡需要：由关卡自己绘制题目并处理题目区域的指针事件。
   */
  readonly title?: {
    rect: Rect;
    /** 题目字号（设计单位） */
    size: number;
    lineHeight: number;
    lines: readonly string[];
  };
  /** 当前时间（毫秒，单调递增）。用于手势测速；不提供时用关卡自己累计的帧时间 */
  now?(): number;
}

/**
 * 关卡基类。一关 = 一个子类 + 一个 LevelDef。
 * 生命周期：构造 → setup() → 每帧 tick(dt)/draw(g) → 指针事件 → host.win()/host.fail()
 * 重来/失败时框架直接丢弃实例并重新构造，所以关卡不需要自己写「重置」。
 */
export abstract class Level {
  protected readonly timers = new Timers();
  protected readonly tweens = new Tweens();
  /** 已过关/已失败后不再响应输入 */
  finished = false;
  /** 关卡内累计的帧时间（毫秒） */
  protected clock = 0;

  constructor(protected readonly host: LevelHost) {}

  /** 初始化（可选） */
  setup(): void {}

  /** 框架调用：推进计时器与补间后调用 update */
  tick(dtMs: number): void {
    this.clock += dtMs;
    this.timers.update(dtMs);
    this.tweens.update(dtMs);
    this.update(dtMs);
  }

  /** 每帧逻辑（可选） */
  update(_dtMs: number): void {}

  /** 在设计坐标（400x400）里绘制；画布已经平移缩放好（裁剪在舞台内） */
  abstract draw(g: G): void;

  /**
   * 多点触控（只对 LevelDef.multiTouch 的关卡调用）：每根手指的事件，p 为设计坐标。
   * 单指的 pointerDown/Move/Up 仍会照常调用，关卡二选一处理即可。
   */
  touch(_phase: 'down' | 'move' | 'up' | 'cancel', _id: number, _p: Vec2): void {}

  /** 不裁剪的浮层（设计坐标），只对 titleInteractive 的关卡调用：画题目栏、被拖出舞台的东西 */
  drawOverlay(_g: G): void {}

  pointerDown(_p: Vec2): void {}
  pointerMove(_p: Vec2): void {}
  pointerUp(_p: Vec2): void {}
  /** 触摸被系统取消：结束按下/拖动但不判定结果（默认什么都不做） */
  pointerCancel(): void {}

  /** 测试用：关键可交互点（设计坐标），e2e 通过名字点击 */
  debugTargets(): Record<string, Vec2> {
    return {};
  }

  /** 测试用：关卡内部状态 */
  debugState(): Record<string, unknown> {
    return {};
  }

  /** 指针事件的时间戳（手势测速用） */
  protected now(): number {
    return this.host.now ? this.host.now() : this.clock;
  }

  protected win(msg: string): void {
    if (this.finished) return;
    this.finished = true;
    this.host.win(msg);
  }

  protected fail(msg: string, restartAfterMs = 1200): void {
    if (this.finished) return;
    this.finished = true;
    this.host.fail(msg, restartAfterMs);
  }

  protected toast(msg: string, ms?: number): void {
    this.host.toast(msg, ms);
  }
}

export interface LevelDef {
  /** 稳定 id（存档用，改了会丢进度） */
  id: string;
  /** 题目（显示在舞台上方，尽量短） */
  question: string;
  /** 提示（看完激励视频后显示） */
  hint: string;
  /**
   * 设计区高度（宽固定 400）。默认 400；底部要放选项/按钮的关卡设得更高，
   * 保证矮屏上按钮也不会盖住画面里的可交互物体。
   */
  designHeight?: number;
  /**
   * 题目栏可交互：框架不再绘制题目，改由关卡在 drawOverlay 里按 host.title 自己画，
   * 题目区域的指针事件也交给关卡（坐标同样是设计坐标）。默认关闭，普通关卡不受影响。
   */
  titleInteractive?: boolean;
  /** 需要多点触控（如双指托起）：框架把每根手指的事件转发给 Level.touch() */
  multiTouch?: boolean;
  create(host: LevelHost): Level;
}
