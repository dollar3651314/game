/** 画布绘制工具：配色、字体栈、常用路径。只依赖标准 CanvasRenderingContext2D 子集。 */

export type G = CanvasRenderingContext2D;

export const C = {
  bg: '#ffd400',
  ink: '#1b1a17',
  card: '#fffaf0',
  pink: '#ff4f7b',
  blue: '#2f7cf6',
  green: '#2bb673',
  soft: '#f3e6b8',
  white: '#ffffff',
} as const;

/**
 * 字体只用系统字体，不打包字体文件（避免授权问题）。
 * 抖音/安卓/iOS/桌面各取所需，最后兜底 sans-serif。
 */
export const FONT_SANS =
  '"PingFang SC","Hiragino Sans GB","HarmonyOS Sans SC","MiSans","Microsoft YaHei","Noto Sans CJK SC","Source Han Sans SC","WenQuanYi Micro Hei",sans-serif';
/** 「找不同」这类需要看清笔画的字用衬线体 */
export const FONT_SERIF = '"Songti SC","STSong","SimSun","Noto Serif CJK SC","Source Han Serif SC",serif';

export function font(size: number, weight: number | 'bold' | 'normal' = 'bold', family = FONT_SANS): string {
  return `${weight} ${Math.round(size)}px ${family}`;
}

export function roundRectPath(g: G, x: number, y: number, w: number, h: number, r: number): void {
  const rr = Math.max(0, Math.min(r, w / 2, h / 2));
  g.beginPath();
  g.moveTo(x + rr, y);
  g.lineTo(x + w - rr, y);
  g.arcTo(x + w, y, x + w, y + rr, rr);
  g.lineTo(x + w, y + h - rr);
  g.arcTo(x + w, y + h, x + w - rr, y + h, rr);
  g.lineTo(x + rr, y + h);
  g.arcTo(x, y + h, x, y + h - rr, rr);
  g.lineTo(x, y + rr);
  g.arcTo(x, y, x + rr, y, rr);
  g.closePath();
}

/** 椭圆路径（不依赖 ctx.ellipse，兼容性更稳） */
export function ellipsePath(g: G, cx: number, cy: number, rx: number, ry: number): void {
  g.beginPath();
  g.save();
  g.translate(cx, cy);
  g.scale(rx, ry);
  g.arc(0, 0, 1, 0, Math.PI * 2);
  g.restore();
  g.closePath();
}

export function circlePath(g: G, cx: number, cy: number, r: number): void {
  g.beginPath();
  g.arc(cx, cy, r, 0, Math.PI * 2);
  g.closePath();
}

export function polyPath(g: G, pts: readonly (readonly [number, number])[]): void {
  g.beginPath();
  pts.forEach(([x, y], i) => (i === 0 ? g.moveTo(x, y) : g.lineTo(x, y)));
  g.closePath();
}

/** 先填充再描边（描边色默认墨色）——统一的「粗描边」画风 */
export function paint(g: G, fill: string | null, stroke: string | null = C.ink, lineWidth = 4): void {
  if (fill) {
    g.fillStyle = fill;
    g.fill();
  }
  if (stroke && lineWidth > 0) {
    g.strokeStyle = stroke;
    g.lineWidth = lineWidth;
    g.lineJoin = 'round';
    g.lineCap = 'round';
    g.stroke();
  }
}

export interface TextOpts {
  size?: number;
  color?: string;
  align?: CanvasTextAlign;
  baseline?: CanvasTextBaseline;
  weight?: number | 'bold' | 'normal';
  family?: string;
  /** 描边（标题用） */
  outline?: { color: string; width: number };
}

export function text(g: G, s: string, x: number, y: number, o: TextOpts = {}): void {
  g.font = font(o.size ?? 16, o.weight ?? 'bold', o.family ?? FONT_SANS);
  g.textAlign = o.align ?? 'center';
  g.textBaseline = o.baseline ?? 'middle';
  if (o.outline) {
    g.strokeStyle = o.outline.color;
    g.lineWidth = o.outline.width;
    g.lineJoin = 'round';
    g.strokeText(s, x, y);
  }
  g.fillStyle = o.color ?? C.ink;
  g.fillText(s, x, y);
}

/**
 * 按宽度折行（逐字符，适合中文；英文单词也按字符断，够用）。
 * measure 可注入，便于单测。
 */
export function wrapText(s: string, maxWidth: number, measure: (t: string) => number): string[] {
  const lines: string[] = [];
  for (const para of s.split('\n')) {
    let line = '';
    for (const ch of Array.from(para)) {
      const next = line + ch;
      if (line && measure(next) > maxWidth) {
        // 避免标点落在行首
        if (/^[，。！？、；：”’）》,.!?;:)]$/.test(ch)) {
          lines.push(next);
          line = '';
          continue;
        }
        lines.push(line);
        line = ch;
      } else {
        line = next;
      }
    }
    if (line || lines.length === 0 || para === '') lines.push(line);
  }
  return lines;
}
