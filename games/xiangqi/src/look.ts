// How the board and the pieces look: two windows of a browser that face each other, with the river between them.
import type { Look } from '../../../shared/board/view';
import { A, B, C, K, N, P, R } from './rules';

/** What is written on the pieces of red and of black. */
export const SIGNS = [[' ', '帅', '仕', '相', '马', '车', '炮', '兵'], [' ', '将', '士', '象', '马', '车', '炮', '卒']];
/** The same as pictures, in a square of 24, filled. What is cut out follows after the bar and is drawn in the colour of the piece. */
const PICTURES: Record<number, [string, string?]> = {
  [K]: ['M3.500 7.500 8 11l4-7 4 7 4.500-3.500L18.500 17h-13zM5.500 18.500h13V21h-13z'],
  [A]: ['M12 20.500 2.800 10.800A13 13 0 0 1 21.200 10.800zM10.800 19h2.400v3.500h-2.400z', 'M12 19 7.600 8.300M12 19V7.300M12 19l4.400-10.700'],
  [B]: ['M6 5.500C3 4.500 1.500 7 1.700 10c.2 3 2.300 4.800 4.600 4.500.6 1.200 1.700 2 3 2.300V19c0 2 1.300 3.300 3.200 3.300 1.700 0 2.900-1 2.900-2.500h-2c0 .5-.4.700-.8.700-.6 0-.9-.4-.9-1.200v-2.500c2.600 0 5-.6 6-2.300 2.300.3 4.400-1.500 4.600-4.500.2-3-1.300-5.500-4.300-4.500C16.500 3.500 14.500 2.500 12 2.500S7.500 3.500 6 5.500z', 'M7 6.500c-1 2.500-.8 5 .3 7M17 6.500c1 2.500.8 5-.3 7M10 9.500v.6M14 9.500v.6'],
  [N]: ['M7 21.500c0-4 2.800-5.500 3.300-8.300-1.300.8-2.600 1-3.600 2.200-.8.9-1.800 1.300-2.800.6-1.200-.9-1.100-2.300-.3-3.500L6.500 8c.2-1.800 1.300-3.300 3-4.200L9.300 1.500l3 1.700c5.200.4 8.200 4 8.200 9.500 0 3.500-.8 6.300-1.300 8.800z', 'M10 7.500v.6'],
  [R]: ['M3 3.500h3.500V6h3.700V3.500h3.600V6h3.700V3.500H21V10l-2.500 2v5.500H5.500V12L3 10zM4 18.800h16v2.700H4z', 'M12 17v-3.500'],
  [C]: ['M2 9.300 16.500 4l3.300 5.200-11 6.300zM17.800 3.500l1.600-.8 3 5-1.500 1zM7 12.200a4.700 4.700 0 1 1 0 9.400 4.700 4.700 0 0 1 0-9.400zM11 19.500h9.500v2.100H10z', 'M7 15.700v2.400M5.800 16.900h2.400'],
  [P]: ['M12 2 20 5v6.500c0 5-3.400 8.500-8 10.500-4.600-2-8-5.500-8-10.500V5z', 'M12 6.500v10M7.500 10.500h9'],
};
const paths = new Map<string, Path2D>();
const path = (d: string): Path2D => { let p = paths.get(d); if (!p) paths.set(d, (p = new Path2D(d))); return p; };
/** 0: signs, 1: pictures with a small sign below. */
let skin = 0;
export const wear = (i: number): void => { skin = i; };
const KAI = '"STKaiti","Kaiti SC","KaiTi","TW-Kai","Noto Serif CJK SC","Noto Serif SC","Songti SC",serif';
const INK = '#1c2b33', RED = '#c4301c', CREAM = '#fff7e6';

export const look: Look = {
  edge: 0.42, size: 0.9,
  last: '#1477b8', may: '#0e8f6e', pick: '#ffb400', cursor: '#7a2ce0', danger: '#ff3b1f',
  board(g, u) {
    const e = 0.42 * u, w = 9 * u, r = u * 0.16;
    /** One window from `y0` to `y1`, with its bar at the outer end. */
    const window = (y0: number, y1: number, bar: string, paper: string, line: string, up: boolean) => {
      g.save();
      g.beginPath(); g.roundRect(-e, y0, w + 2 * e, y1 - y0, r); g.clip();
      g.fillStyle = paper; g.fillRect(-e, y0, w + 2 * e, y1 - y0);
      g.fillStyle = bar; g.fillRect(-e, up ? y0 : y1 - e, w + 2 * e, e);
      const by = up ? y0 + e / 2 : y1 - e / 2, k = e * 0.2;
      g.fillStyle = paper;
      for (const i of [0, 1, 2]) { g.beginPath(); g.arc(-e + e * (0.6 + i * 0.75), by, k, 0, 7); g.fill(); }
      g.beginPath(); g.roundRect(w * 0.3, by - k * 1.1, w * 0.4, k * 2.2, k * 1.1); g.fill();
      g.restore();
      const top = up ? 0.5 : 5.5, x = (c: number) => (c + 0.5) * u, y = (n: number) => (top + n) * u;
      g.strokeStyle = line; g.lineWidth = Math.max(1, u * 0.028); g.lineCap = 'square'; g.beginPath();
      for (let n = 0; n < 5; n++) { g.moveTo(x(0), y(n)); g.lineTo(x(8), y(n)); }
      for (let c = 0; c < 9; c++) { g.moveTo(x(c), y(0)); g.lineTo(x(c), y(4)); }
      const p = up ? 0 : 2;
      g.moveTo(x(3), y(p)); g.lineTo(x(5), y(p + 2)); g.moveTo(x(5), y(p)); g.lineTo(x(3), y(p + 2));
      g.stroke();
      // Where cannons and soldiers begin.
      g.lineWidth = Math.max(1, u * 0.024); g.beginPath();
      const far = u * 0.09, long = u * 0.14, marks = up ? [[1, 2], [7, 2], [0, 3], [2, 3], [4, 3], [6, 3], [8, 3]] : [[1, 2], [7, 2], [0, 1], [2, 1], [4, 1], [6, 1], [8, 1]];
      for (const [c, n] of marks) for (const sx of [-1, 1]) if (c + sx >= 0 && c + sx <= 8) for (const sy of [-1, 1]) { g.moveTo(x(c) + sx * (far + long), y(n) + sy * far); g.lineTo(x(c) + sx * far, y(n) + sy * far); g.lineTo(x(c) + sx * far, y(n) + sy * (far + long)); }
      g.stroke();
    };
    const shore = 0.24 * u;
    // The river.
    g.fillStyle = '#2b83a6'; g.fillRect(-e + r, 4.5 * u, w + 2 * e - 2 * r, u);
    g.strokeStyle = '#ffffff40'; g.lineWidth = Math.max(1, u * 0.03);
    for (const [i, y] of [4.83, 5.0, 5.17].entries()) { g.beginPath(); for (let x = -e + r; x < w + e - r; x += 4) { const yy = y * u + Math.sin(x / u * 3 + i * 2) * u * 0.035; if (x === -e + r) g.moveTo(x, yy); else g.lineTo(x, yy); } g.stroke(); }
    window(-e, 4.5 * u + shore, INK, '#d5dfe3', '#4f646f', true);
    window(5.5 * u - shore, 10 * u + e, RED, '#fbeccf', '#a5643c', false);
    g.fillStyle = '#fff'; g.font = `700 ${u * 0.44}px ${KAI}`; g.textAlign = 'center'; g.textBaseline = 'middle';
    for (const [t, x] of [['楚', 1.5], ['河', 2.5], ['汉', 6.5], ['界', 7.5]] as const) g.fillText(t, x * u, 5.02 * u);
  },
  piece(g, code, u) {
    const black = code < 0, kind = Math.abs(code), r = u * 0.45, sign = SIGNS[+black][kind], face = black ? INK : CREAM, ink = black ? CREAM : RED;
    // A flat disc with a rim below, as if it lay there.
    g.fillStyle = '#0003'; g.beginPath(); g.arc(0, r * 0.16, r, 0, 7); g.fill();
    g.fillStyle = black ? '#0a1216' : '#8f2313'; g.beginPath(); g.arc(0, r * 0.09, r, 0, 7); g.fill();
    g.fillStyle = face; g.beginPath(); g.arc(0, 0, r, 0, 7); g.fill();
    g.strokeStyle = ink; g.lineWidth = r * 0.06; g.beginPath(); g.arc(0, 0, r * 0.86, 0, 7); g.stroke();
    g.fillStyle = ink; g.textAlign = 'center'; g.textBaseline = 'alphabetic';
    const write = (px: number, y: number) => { g.font = `700 ${px}px ${KAI}`; const m = g.measureText(sign); g.fillText(sign, 0, y + (m.actualBoundingBoxAscent - m.actualBoundingBoxDescent) / 2); };
    if (!skin) return write(r * 1.24, 0);
    const [solid, cut] = PICTURES[kind], k = (r * 1.02) / 24;
    g.save(); g.translate(-12 * k, -r * 0.72); g.scale(k, k);
    g.fill(path(solid));
    if (cut) { g.strokeStyle = face; g.lineWidth = 1.7; g.lineCap = 'round'; g.lineJoin = 'round'; g.stroke(path(cut)); }
    g.restore();
    write(r * 0.44, r * 0.56);
  },
};
