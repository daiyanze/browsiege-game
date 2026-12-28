/** Fonts with Chinese in them, the ones a system has first. */
export const FONT = '"PingFang SC","Hiragino Sans GB","Microsoft YaHei","Noto Sans SC","Noto Sans CJK SC",system-ui,sans-serif';

/** Writes on a canvas, with an edge around the letters unless `edge` is empty. */
export function words(g: CanvasRenderingContext2D, word: string, x: number, y: number, size: number, fill: string, edge = '', align: CanvasTextAlign = 'center'): void {
  g.font = `900 ${size}px ${FONT}`;
  g.textAlign = align;
  g.textBaseline = 'middle';
  g.lineJoin = 'round';
  if (edge) { g.lineWidth = Math.max(5, size * 0.2); g.strokeStyle = edge; g.strokeText(word, x, y); }
  g.fillStyle = fill;
  g.fillText(word, x, y);
}
