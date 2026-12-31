/** The chart as a picture to share, drawn on a canvas: pillars, five elements, the reading in brief. */
import { ELEMENTS } from '../engine/ganzhi';

export interface ChartImage {
  title: string;
  /** Birth date and time; empty unless the person chose to include them. */
  subtitle: string;
  /** `stem`/`branch` null: not known. */
  pillars: {
    label: string;
    stem: { char: string; element: number } | null;
    branch: { char: string; element: number } | null;
  }[];
  elements: { name: string; share: number }[];
  lines: string[];
}

export const WIDTH = 1080;
export const HEIGHT = 1350; // 4:5, what phones and chats show without cropping
const MARGIN = 72;
// the light theme of styles.css: one look, readable wherever the picture ends up
const PAPER = '#f2f5f4';
const CARD = '#ffffff';
const TEXT = '#17231f';
const MUTED = '#55635e';
const COLORS: Record<(typeof ELEMENTS)[number], string> = {
  wood: '#287a42',
  fire: '#bd3c37',
  earth: '#8b6420',
  metal: '#626b78',
  water: '#2b6cb0',
};

const color = (element: number): string => COLORS[ELEMENTS[element] ?? 'metal'];
const font = (px: number, weight = 400): string =>
  `${weight} ${px}px system-ui, "PingFang SC", "Noto Sans CJK SC", sans-serif`;
const serif = (px: number): string => `600 ${px}px "Songti SC", "Noto Serif CJK SC", serif`;

export function drawChartImage(g: CanvasRenderingContext2D, data: ChartImage): void {
  const inner = WIDTH - 2 * MARGIN;
  const text = (s: string, x: number, y: number, f: string, c = TEXT, width = inner): void => {
    g.font = f;
    g.fillStyle = c;
    g.fillText(s, x, y, width);
  };
  g.fillStyle = PAPER;
  g.fillRect(0, 0, WIDTH, HEIGHT);
  g.textAlign = 'left';
  text(data.title, MARGIN, 120, font(56, 700));
  text(data.subtitle, MARGIN, 180, font(32), MUTED);

  const column = inner / 4;
  g.textAlign = 'center';
  data.pillars.forEach((p, i) => {
    const x = MARGIN + column * i;
    g.fillStyle = CARD;
    g.fillRect(x + 8, 220, column - 16, 420);
    const mid = x + column / 2;
    text(p.label, mid, 280, font(30, 600), MUTED, column - 24);
    for (const [part, y] of [
      [p.stem, 440],
      [p.branch, 590],
    ] as const) {
      text(part?.char ?? '–', mid, y, serif(128), part ? color(part.element) : MUTED);
    }
  });

  g.textAlign = 'left';
  data.elements.forEach((e, i) => {
    const y = 720 + i * 70;
    text(e.name, MARGIN, y + 28, font(32, 600), color(i), 160);
    g.fillStyle = color(i);
    g.fillRect(MARGIN + 180, y, Math.max(2, (inner - 320) * e.share), 34);
    text(`${Math.round(e.share * 100)}%`, WIDTH - MARGIN - 110, y + 28, font(30), TEXT, 110);
  });
  data.lines.forEach((line, i) => {
    text(line, MARGIN, 1120 + i * 56, font(34));
  });
  text('auspex', MARGIN, HEIGHT - 48, font(28), MUTED);
}

/** The PNG; rejects where the browser gives no canvas. */
export function chartPng(data: ChartImage): Promise<Blob> {
  const canvas = Object.assign(document.createElement('canvas'), { width: WIDTH, height: HEIGHT });
  const g = canvas.getContext('2d');
  return new Promise((resolve, reject) => {
    if (!g) return reject(new Error('no canvas'));
    drawChartImage(g, data);
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error('no image'))), 'image/png');
  });
}
