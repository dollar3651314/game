/**
 * 公共美术 kit：可复用的小精灵（打工人、老板、猫、狗、大象、长颈鹿、冰箱、手机、大按钮……）。
 * 统一「粗描边 + 平涂」画风，全部用代码绘制，不引用外部图片。
 * 约定：每个函数自己 save/restore，(x, y) 是精灵的落脚点（脚底中心）或文中注明的锚点，s 为缩放。
 */
import { C, circlePath, ellipsePath, paint, polyPath, roundRectPath, text, type G } from '../core/draw';
import type { Rect } from '../core/geom';

export const SKIN = '#ffd9b8';
export const GREY = '#a9b3c1';

export type Mood = 'happy' | 'neutral' | 'sleepy' | 'surprised' | 'annoyed';

export interface PersonOpts {
  shirt?: string;
  pants?: string;
  hair?: string;
  mood?: Mood;
  /** 领带（老板/上班族） */
  tie?: boolean;
  /** 眼镜 */
  glasses?: boolean;
  /** false 时不画手臂（关卡自己画举手等姿势） */
  arms?: boolean;
}

/** 画一张脸（以头中心为原点，半径 24 的头） */
export function drawFace(g: G, mood: Mood = 'neutral'): void {
  g.strokeStyle = C.ink;
  g.lineWidth = 3;
  g.lineCap = 'round';
  switch (mood) {
    case 'sleepy':
      g.beginPath();
      g.moveTo(-13, -2);
      g.quadraticCurveTo(-8, 3, -3, -2);
      g.moveTo(3, -2);
      g.quadraticCurveTo(8, 3, 13, -2);
      g.stroke();
      break;
    case 'surprised':
      for (const ex of [-8, 8]) {
        circlePath(g, ex, -3, 5);
        paint(g, C.white, C.ink, 2.5);
        circlePath(g, ex, -3, 1.8);
        paint(g, C.ink, null);
      }
      break;
    case 'annoyed':
      g.beginPath();
      g.moveTo(-13, -8);
      g.lineTo(-3, -5);
      g.moveTo(13, -8);
      g.lineTo(3, -5);
      g.stroke();
      circlePath(g, -8, 0, 2.5);
      paint(g, C.ink, null);
      circlePath(g, 8, 0, 2.5);
      paint(g, C.ink, null);
      break;
    default:
      circlePath(g, -8, -2, 2.8);
      paint(g, C.ink, null);
      circlePath(g, 8, -2, 2.8);
      paint(g, C.ink, null);
  }
  g.beginPath();
  if (mood === 'happy') {
    g.moveTo(-8, 8);
    g.quadraticCurveTo(0, 16, 8, 8);
  } else if (mood === 'surprised') {
    g.arc(0, 11, 4, 0, Math.PI * 2);
  } else if (mood === 'annoyed') {
    g.moveTo(-6, 12);
    g.quadraticCurveTo(0, 8, 6, 12);
  } else {
    g.moveTo(-6, 10);
    g.lineTo(6, 10);
  }
  g.lineWidth = 3;
  g.stroke();
}

/** 头（含头发和脸），原点为头中心 */
export function drawHead(g: G, x: number, y: number, s = 1, o: PersonOpts = {}): void {
  g.save();
  g.translate(x, y);
  g.scale(s, s);
  circlePath(g, 0, 0, 24);
  paint(g, SKIN);
  g.beginPath();
  g.arc(0, -2, 25, Math.PI * 1.05, Math.PI * 1.95);
  g.quadraticCurveTo(10, -14, -22, -10);
  g.closePath();
  paint(g, o.hair ?? C.ink, C.ink, 3);
  drawFace(g, o.mood);
  if (o.glasses) {
    for (const ex of [-8, 8]) {
      circlePath(g, ex, -2, 7);
      paint(g, null, C.ink, 2.5);
    }
  }
  g.restore();
}

/** 站立的人，(x, y) 为脚底中心，身高约 160 */
export function drawPerson(g: G, x: number, y: number, s = 1, o: PersonOpts = {}): void {
  const shirt = o.shirt ?? C.blue;
  const pants = o.pants ?? '#3d4a63';
  g.save();
  g.translate(x, y);
  g.scale(s, s);
  for (const lx of [-17, 4]) {
    roundRectPath(g, lx, -52, 13, 50, 5);
    paint(g, pants, C.ink, 3);
    ellipsePath(g, lx + 6, -2, 10, 5);
    paint(g, C.ink, null);
  }
  if (o.arms !== false) {
    for (const side of [-1, 1]) {
      g.beginPath();
      g.moveTo(side * 22, -104);
      g.lineTo(side * 32, -60);
      paint(g, null, C.ink, 14);
      paint(g, null, shirt, 8);
      circlePath(g, side * 32, -58, 6);
      paint(g, SKIN, C.ink, 2.5);
    }
  }
  roundRectPath(g, -26, -114, 52, 66, 16);
  paint(g, shirt);
  if (o.tie) {
    polyPath(g, [
      [0, -112],
      [6, -104],
      [3, -76],
      [0, -70],
      [-3, -76],
      [-6, -104],
    ]);
    paint(g, C.pink, C.ink, 2);
  }
  drawHead(g, 0, -138, 1, o);
  g.restore();
}

/** 老板：衬衫领带 + 眼镜 */
export function drawBoss(g: G, x: number, y: number, s = 1, mood: Mood = 'neutral'): void {
  drawPerson(g, x, y, s, { shirt: C.white, pants: C.ink, tie: true, glasses: true, mood, hair: '#59606b' });
}

/** 猫，(x, y) 为身体底部中心；sleeping 时团成一团 */
export function drawCat(g: G, x: number, y: number, s = 1, o: { sleeping?: boolean; color?: string } = {}): void {
  const fur = o.color ?? '#f2a65a';
  g.save();
  g.translate(x, y);
  g.scale(s, s);
  // 尾巴
  g.beginPath();
  g.moveTo(26, -10);
  g.quadraticCurveTo(52, -14, 44, -38);
  paint(g, null, C.ink, 11);
  paint(g, null, fur, 5);
  ellipsePath(g, 0, -20, 34, 20);
  paint(g, fur);
  // 头
  const hx = -26;
  const hy = o.sleeping ? -22 : -40;
  for (const ex of [-12, 10]) {
    polyPath(g, [
      [hx + ex - 6, hy - 8],
      [hx + ex, hy - 24],
      [hx + ex + 8, hy - 8],
    ]);
    paint(g, fur, C.ink, 3);
  }
  circlePath(g, hx, hy, 18);
  paint(g, fur);
  g.strokeStyle = C.ink;
  g.lineWidth = 2.5;
  g.beginPath();
  if (o.sleeping) {
    g.moveTo(hx - 11, hy);
    g.quadraticCurveTo(hx - 7, hy + 3, hx - 3, hy);
    g.moveTo(hx + 3, hy);
    g.quadraticCurveTo(hx + 7, hy + 3, hx + 11, hy);
  } else {
    g.arc(hx - 7, hy - 1, 2.6, 0, Math.PI * 2);
    g.moveTo(hx + 9.6, hy - 1);
    g.arc(hx + 7, hy - 1, 2.6, 0, Math.PI * 2);
  }
  g.stroke();
  if (!o.sleeping) {
    g.fillStyle = C.ink;
    g.fill();
  }
  g.beginPath();
  g.moveTo(hx - 3, hy + 7);
  g.quadraticCurveTo(hx, hy + 10, hx + 3, hy + 7);
  g.stroke();
  g.restore();
}

/** 狗，(x, y) 为脚底中心；sitting 坐下，lookUp 抬头 */
export function drawDog(
  g: G,
  x: number,
  y: number,
  s = 1,
  o: { sitting?: boolean; lookUp?: boolean; happy?: boolean } = {},
): void {
  const fur = '#d9a066';
  g.save();
  g.translate(x, y);
  g.scale(s, s);
  if (o.sitting) {
    ellipsePath(g, 0, -34, 30, 34);
    paint(g, fur);
    for (const lx of [-16, 8]) {
      roundRectPath(g, lx, -22, 12, 22, 5);
      paint(g, fur, C.ink, 3);
    }
  } else {
    for (const lx of [-34, -18, 14, 28]) {
      roundRectPath(g, lx, -30, 11, 30, 5);
      paint(g, fur, C.ink, 3);
    }
    ellipsePath(g, 0, -40, 44, 22);
    paint(g, fur);
  }
  // 尾巴
  g.beginPath();
  g.moveTo(o.sitting ? 26 : 40, o.sitting ? -20 : -48);
  g.quadraticCurveTo(o.sitting ? 46 : 58, o.sitting ? -30 : -60, o.sitting ? 44 : 56, o.sitting ? -48 : -76);
  paint(g, null, C.ink, 10);
  paint(g, null, fur, 4);
  // 头
  const hx = o.sitting ? -6 : -40;
  const hy = o.sitting ? -84 : -62;
  g.save();
  g.translate(hx, hy);
  if (o.lookUp) g.rotate(-0.35);
  ellipsePath(g, -18, -2, 9, 16);
  paint(g, '#8a5a35', C.ink, 3);
  circlePath(g, 0, 0, 22);
  paint(g, fur);
  ellipsePath(g, 18, -2, 9, 16);
  paint(g, '#8a5a35', C.ink, 3);
  ellipsePath(g, 0, 10, 10, 7);
  paint(g, '#f3d2a8', C.ink, 2.5);
  circlePath(g, 0, 6, 4);
  paint(g, C.ink, null);
  for (const ex of [-8, 8]) {
    circlePath(g, ex, -6, 3);
    paint(g, C.ink, null);
  }
  if (o.happy) {
    g.beginPath();
    g.moveTo(-3, 15);
    g.quadraticCurveTo(0, 24, 3, 15);
    paint(g, C.pink, C.ink, 2);
  }
  g.restore();
  g.restore();
}

/** 大象（第 4/20 关），(x, y) 为身体中心 */
export function drawElephant(g: G, x: number, y: number, s = 1): void {
  g.save();
  g.translate(x, y);
  g.scale(s, s);
  ellipsePath(g, 0, 0, 52, 40);
  paint(g, GREY);
  circlePath(g, -50, -14, 30);
  paint(g, GREY);
  g.beginPath();
  g.moveTo(-72, -4);
  g.quadraticCurveTo(-92, 30, -70, 46);
  paint(g, null, C.ink, 12);
  paint(g, null, GREY, 6);
  circlePath(g, -56, -22, 4);
  paint(g, C.ink, null);
  ellipsePath(g, -30, -16, 16, 22);
  paint(g, '#c4ccd6', C.ink, 3);
  for (const lx of [-36, 18]) {
    g.beginPath();
    g.rect(lx, 30, 16, 26);
    paint(g, GREY);
  }
  g.restore();
}

/**
 * 长颈鹿，(x, y) 为脚底中心，站立时高约 240。
 * fold 0..1：脖子折起来的程度（塞进冰箱时用）。
 */
export function drawGiraffe(g: G, x: number, y: number, s = 1, fold = 0): void {
  const body = '#f6c344';
  const spot = '#c97b2a';
  g.save();
  g.translate(x, y);
  g.scale(s, s);
  for (const lx of [-30, -16, 10, 24]) {
    roundRectPath(g, lx, -70, 9, 70, 4);
    paint(g, body, C.ink, 3);
  }
  ellipsePath(g, 0, -80, 42, 24);
  paint(g, body);
  for (const [sx, sy, r] of [
    [-16, -84, 6],
    [6, -76, 7],
    [22, -88, 5],
  ]) {
    circlePath(g, sx, sy, r);
    paint(g, spot, null);
  }
  // 脖子：从身体前端伸出，fold 时向前弯折
  const neckLen = 120 - fold * 70;
  const ang = -Math.PI / 2 - 0.25 + fold * 1.1;
  const nx = -28 + Math.cos(ang) * neckLen;
  const ny = -92 + Math.sin(ang) * neckLen;
  g.beginPath();
  g.moveTo(-28, -92);
  g.lineTo(nx, ny);
  paint(g, null, C.ink, 22);
  paint(g, null, body, 15);
  // 头
  g.save();
  g.translate(nx, ny);
  ellipsePath(g, -10, 0, 20, 12);
  paint(g, body);
  for (const ox of [0, 8]) {
    g.beginPath();
    g.moveTo(ox, -8);
    g.lineTo(ox, -20);
    paint(g, null, C.ink, 3);
    circlePath(g, ox, -21, 3.5);
    paint(g, spot, C.ink, 2);
  }
  circlePath(g, -12, -3, 2.6);
  paint(g, C.ink, null);
  g.restore();
  g.restore();
}

/** 冰箱机身与内胆（门另外画，这样可以把东西画在中间） */
export function drawFridgeBody(g: G, r: Rect): void {
  roundRectPath(g, r.x, r.y, r.w, r.h, 14);
  paint(g, C.white, C.ink, 5);
  roundRectPath(g, r.x + 14, r.y + 14, r.w - 28, r.h - 28, 8);
  paint(g, '#cde8ff', C.ink, 3);
  g.beginPath();
  g.moveTo(r.x + 14, r.y + 100);
  g.lineTo(r.x + r.w - 14, r.y + 100);
  paint(g, null, C.ink, 3);
}

/** 冰箱门：绕右侧铰链水平翻开，open 0 = 关，1 = 开 */
export function drawFridgeDoor(g: G, r: Rect, open: number, label = ''): void {
  const hinge = r.x + r.w;
  const sx = 1 - open * 1.12;
  g.save();
  g.translate(hinge, 0);
  g.scale(sx, 1);
  g.translate(-hinge, 0);
  roundRectPath(g, r.x, r.y, r.w, r.h, 14);
  paint(g, '#f7fbff', C.ink, 5);
  roundRectPath(g, r.x + 16, r.y + 60, 10, 70, 5);
  paint(g, C.ink, null);
  if (label) text(g, label, r.x + r.w / 2, r.y + r.h - 44, { size: 18, weight: 'normal' });
  g.restore();
}

/** 手机，(x, y) 为中心，宽 44 高 80（s=1）；bars 信号格 0..4，screen 屏幕颜色 */
export function drawPhone(g: G, x: number, y: number, s = 1, o: { bars?: number; screen?: string } = {}): void {
  g.save();
  g.translate(x, y);
  g.scale(s, s);
  roundRectPath(g, -22, -40, 44, 80, 8);
  paint(g, C.ink, C.ink, 3);
  roundRectPath(g, -18, -34, 36, 66, 4);
  paint(g, o.screen ?? '#9fd3ff', null);
  if (o.bars !== undefined) {
    for (let i = 0; i < 4; i++) {
      g.fillStyle = i < o.bars ? C.ink : 'rgba(27,26,23,0.2)';
      g.fillRect(-14 + i * 6, -22 - i * 3, 4, 6 + i * 3);
    }
  }
  g.restore();
}

/** 「千万别点」系列的大圆按钮（第 3/10 关）。sink 为按下深度，dx 为摇晃偏移 */
export function drawBigButton(g: G, x: number, y: number, r: number, label: string, sink = 0, dx = 0): void {
  circlePath(g, x + dx, y + 10, r);
  paint(g, C.ink, null);
  circlePath(g, x + dx, y + sink, r);
  paint(g, C.pink, C.ink, 5);
  text(g, label, x + dx, y + sink, { size: 40, color: C.white, outline: { color: C.ink, width: 6 } });
}

/** 狮子（头像式），(x, y) 为头中心 */
export function drawLion(g: G, x: number, y: number, s = 1): void {
  g.save();
  g.translate(x, y);
  g.scale(s, s);
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    circlePath(g, Math.cos(a) * 30, Math.sin(a) * 30, 14);
    paint(g, '#d9822b', C.ink, 3);
  }
  circlePath(g, 0, 0, 30);
  paint(g, '#f6c344');
  for (const ex of [-18, 18]) {
    circlePath(g, ex, -24, 7);
    paint(g, '#f6c344', C.ink, 3);
  }
  circlePath(g, -10, -4, 3);
  paint(g, C.ink, null);
  circlePath(g, 10, -4, 3);
  paint(g, C.ink, null);
  ellipsePath(g, 0, 10, 12, 9);
  paint(g, '#fbe2a0', C.ink, 2.5);
  polyPath(g, [
    [-4, 5],
    [4, 5],
    [0, 10],
  ]);
  paint(g, C.ink, null);
  g.restore();
}

/** 斑马，(x, y) 为脚底中心 */
export function drawZebra(g: G, x: number, y: number, s = 1): void {
  g.save();
  g.translate(x, y);
  g.scale(s, s);
  for (const lx of [-30, -16, 12, 26]) {
    roundRectPath(g, lx, -50, 9, 50, 4);
    paint(g, C.white, C.ink, 3);
  }
  ellipsePath(g, 0, -62, 40, 22);
  paint(g, C.white);
  g.save();
  ellipsePath(g, 0, -62, 40, 22);
  g.clip();
  g.fillStyle = C.ink;
  for (let i = -3; i <= 3; i++) g.fillRect(i * 12 - 3, -86, 6, 48);
  g.restore();
  // 脖子 + 头
  g.beginPath();
  g.moveTo(-30, -70);
  g.lineTo(-46, -104);
  paint(g, null, C.ink, 18);
  paint(g, null, C.white, 11);
  ellipsePath(g, -54, -108, 18, 11);
  paint(g, C.white);
  ellipsePath(g, -66, -106, 7, 7);
  paint(g, '#59606b', null);
  circlePath(g, -50, -112, 2.6);
  paint(g, C.ink, null);
  g.restore();
}

/** 猴子，(x, y) 为脚底中心（坐姿） */
export function drawMonkey(g: G, x: number, y: number, s = 1): void {
  const fur = '#9a6235';
  g.save();
  g.translate(x, y);
  g.scale(s, s);
  g.beginPath();
  g.moveTo(18, -14);
  g.quadraticCurveTo(48, -10, 40, -44);
  paint(g, null, C.ink, 9);
  paint(g, null, fur, 4);
  ellipsePath(g, 0, -26, 22, 26);
  paint(g, fur);
  for (const ex of [-26, 26]) {
    circlePath(g, ex, -68, 10);
    paint(g, '#f3d2a8', C.ink, 3);
  }
  circlePath(g, 0, -66, 24);
  paint(g, fur);
  ellipsePath(g, 0, -60, 16, 14);
  paint(g, '#f3d2a8', null);
  circlePath(g, -7, -68, 2.8);
  paint(g, C.ink, null);
  circlePath(g, 7, -68, 2.8);
  paint(g, C.ink, null);
  g.beginPath();
  g.moveTo(-6, -55);
  g.quadraticCurveTo(0, -50, 6, -55);
  paint(g, null, C.ink, 2.5);
  g.restore();
}

/** 对话气泡：尾巴指向 (tx, ty)，气泡中心在 (x, y) */
export function drawBubble(g: G, x: number, y: number, w: number, h: number, tx: number, ty: number): void {
  roundRectPath(g, x - w / 2, y - h / 2, w, h, 12);
  paint(g, C.white, C.ink, 3);
  const bx = Math.max(x - w / 2 + 14, Math.min(x + w / 2 - 14, tx));
  const by = ty > y ? y + h / 2 : y - h / 2;
  g.beginPath();
  g.moveTo(bx - 7, by);
  g.lineTo(tx, ty);
  g.lineTo(bx + 7, by);
  paint(g, C.white, null);
  g.beginPath();
  g.moveTo(bx - 7, by);
  g.lineTo(tx, ty);
  g.lineTo(bx + 7, by);
  paint(g, null, C.ink, 3);
}

/** 爱心，(x, y) 为中心 */
export function drawHeart(g: G, x: number, y: number, s = 1): void {
  g.save();
  g.translate(x, y);
  g.scale(s, s);
  g.beginPath();
  g.moveTo(0, 8);
  g.bezierCurveTo(-16, -2, -10, -16, 0, -8);
  g.bezierCurveTo(10, -16, 16, -2, 0, 8);
  g.closePath();
  paint(g, C.pink, C.ink, 2.5);
  g.restore();
}
