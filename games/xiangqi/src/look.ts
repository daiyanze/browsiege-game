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

const GOLD = '#f2b632', SILVER = '#b9c9d1', SLATE = '#56717f', DARK = '#22170f';
/** What sticks out of a piece, so that one knows it without reading it: `a` is its bright colour, `b` the strong one, `r` how large its disc is. All of it lies behind the disc. */
const DRESS: Record<number, (g: CanvasRenderingContext2D, r: number, a: string, b: string) => void> = {
  // A crown.
  [K](g, r, a) {
    shape(g, r, a, [[-0.78, -0.45], [-0.86, -1.3], [-0.42, -0.98], [0, -1.44], [0.42, -0.98], [0.86, -1.3], [0.78, -0.45]]);
    for (const [x, y] of [[-0.86, -1.3], [0, -1.42], [0.86, -1.3]]) ball(g, x * r, y * r, r * 0.11, '#ff5a3c');
  },
  // The hat of an official, with its two wings.
  [A](g, r, a, b) {
    for (const s of [-1, 1]) { g.save(); g.translate(s * r * 0.95, -r * 0.62); g.rotate(s * -0.18); g.beginPath(); g.ellipse(0, 0, r * 0.36, r * 0.17, 0, 0, 7); paint(g, r, a); g.restore(); }
    g.beginPath(); g.roundRect(-r * 0.56, -r * 1.3, r * 1.12, r * 0.9, [r * 0.42, r * 0.42, 0, 0]); paint(g, r, b); ball(g, 0, -r * 1.05, r * 0.13, a);
  },
  // Ears, tusks and a trunk.
  [B](g, r, a, b) {
    for (const s of [-1, 1]) {
      g.beginPath(); g.ellipse(s * r * 0.84, -r * 0.3, r * 0.44, r * 0.66, s * -0.25, 0, 7); paint(g, r, b);
      g.beginPath(); g.ellipse(s * r * 0.96, -r * 0.3, r * 0.2, r * 0.4, s * -0.25, 0, 7); g.fillStyle = a; g.fill();
      shape(g, r, '#fff', [[s * 0.3, 0.8], [s * 0.66, 1.34], [s * 0.62, 0.7]]);
    }
  },
  // Two ears and a mane.
  [N](g, r, a, b) {
    for (const [x, y] of [[0.5, -0.98], [0.82, -0.68], [1.02, -0.32], [1.08, 0.08], [1, 0.46]]) { g.beginPath(); g.arc(x * r, y * r, r * 0.25, 0, 7); paint(g, r, a); }
    for (const x of [-0.5, 0.16]) shape(g, r, b, [[x - 0.26, -0.7], [x - 0.06, -1.46], [x + 0.32, -0.78]]);
  },
  // Battlements and wheels.
  [R](g, r, a, b) {
    shape(g, r, b, [[-0.84, -0.3], [-0.84, -1.24], [-0.48, -1.24], [-0.48, -1], [-0.18, -1], [-0.18, -1.24], [0.18, -1.24], [0.18, -1], [0.48, -1], [0.48, -1.24], [0.84, -1.24], [0.84, -0.3]]);
    for (const s of [-1, 1]) { const x = s * r * 0.84, y = r * 0.74; g.beginPath(); g.arc(x, y, r * 0.38, 0, 7); paint(g, r, a); g.strokeStyle = DARK; g.lineWidth = r * 0.07; g.beginPath(); for (let i = 0; i < 4; i++) { const w = (i * Math.PI) / 4; g.moveTo(x - Math.cos(w) * r * 0.36, y - Math.sin(w) * r * 0.36); g.lineTo(x + Math.cos(w) * r * 0.36, y + Math.sin(w) * r * 0.36); } g.stroke(); }
  },
  // A barrel, and a fuse that burns.
  [C](g, r, a, b) {
    g.save(); g.rotate(0.72); g.beginPath(); g.rect(-r * 0.34, -r * 1.34, r * 0.68, r * 0.9); paint(g, r, b); g.beginPath(); g.roundRect(-r * 0.46, -r * 1.48, r * 0.92, r * 0.3, r * 0.08); paint(g, r, a); g.restore();
    g.strokeStyle = DARK; g.lineWidth = r * 0.11; g.beginPath(); g.moveTo(-r * 0.6, -r * 0.7); g.quadraticCurveTo(-r * 0.7, -r * 1.16, -r * 0.98, -r * 0.98); g.stroke();
    g.fillStyle = '#ff8a1f'; g.beginPath(); for (let i = 0; i < 16; i++) { const w = (i * Math.PI) / 8, l = r * (i % 2 ? 0.13 : 0.32); g.lineTo(-r * 1 + Math.cos(w) * l, -r * 0.98 + Math.sin(w) * l); } g.fill(); ball(g, -r, -r * 0.98, r * 0.1, '#fff3b0');
  },
  // A spear and a helmet with a plume.
  [P](g, r, a, b) {
    g.save(); g.rotate(0.3); g.beginPath(); g.rect(r * 0.8, -r * 1.05, r * 0.14, r * 2.1); paint(g, r, '#9a6a3a'); g.restore();
    g.save(); g.rotate(0.3); shape(g, r, SILVER, [[0.87, -1.66], [1.08, -1.16], [0.87, -0.98], [0.66, -1.16]]); g.restore();
    g.beginPath(); g.ellipse(-r * 0.02, -r * 1.24, r * 0.17, r * 0.26, 0, 0, 7); paint(g, r, '#ff5a3c');
    g.beginPath(); g.arc(0, -r * 0.48, r * 0.72, Math.PI, 0); g.closePath(); paint(g, r, b);
    g.beginPath(); g.roundRect(-r * 0.86, -r * 0.66, r * 1.72, r * 0.2, r * 0.08); paint(g, r, a);
  },
};
function paint(g: CanvasRenderingContext2D, r: number, colour: string): void { g.fillStyle = colour; g.fill(); g.strokeStyle = DARK; g.lineWidth = r * 0.075; g.lineJoin = 'round'; g.stroke(); }
function shape(g: CanvasRenderingContext2D, r: number, colour: string, dots: number[][]): void { g.beginPath(); for (const [x, y] of dots) g.lineTo(x * r, y * r); g.closePath(); paint(g, r, colour); }
function ball(g: CanvasRenderingContext2D, x: number, y: number, r: number, colour: string): void { g.fillStyle = colour; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); }
/** A king is the largest and a soldier the smallest. */
const LARGE: Record<number, number> = { [K]: 0.5, [A]: 0.46, [B]: 0.465, [N]: 0.465, [R]: 0.475, [C]: 0.465, [P]: 0.425 };
/** Who plays red and black: each king has the face of its animal. */
let faces: HTMLImageElement[] = [];

export const look: Look = {
  edge: 0.12, size: 0.98, reach: 1.52, stretch: 1.4,
  sides(_who, both) { faces = both.map((f) => f[0]); },
  last: '#1477b8', may: '#0e8f6e', pick: '#ffb400', cursor: '#7a2ce0', danger: '#ff3b1f',
  board(g, u, _flip, f) {
    const { ux, uy, left, top, right, bottom, high, low } = f!, wide = right - left, shore = 0.2 * uy, thin = Math.max(1, u * 0.03);
    /** One window of the browser from `y0` to `y1`. Its bar is at the outer end, and who plays there sits in it on an upright phone. */
    const window = (y0: number, y1: number, bar: string, paper: string, line: string, up: boolean) => {
      g.fillStyle = paper; g.beginPath(); g.roundRect(left, y0, wide, y1 - y0, up ? [0, 0, u * 0.2, u * 0.2] : [u * 0.2, u * 0.2, 0, 0]); g.fill();
      const b = up ? Math.max(high, top + 4) - y0 : y1 - Math.min(low, bottom - 4), by = up ? y0 + b / 2 : y1 - b / 2, k = Math.min(b * 0.22, 5);
      g.fillStyle = bar; g.fillRect(left, up ? y0 : y1 - b, wide, b);
      if (b < 30) { g.fillStyle = paper; for (const i of [0, 1, 2]) { g.beginPath(); g.arc(left + 16 + i * k * 3.6, by, k, 0, 7); g.fill(); } g.beginPath(); g.roundRect(left + wide * 0.3, by - k, wide * 0.4, k * 2, k); g.fill(); }
      const from = up ? 0.5 : 5.5, x = (c: number) => (c + 0.5) * ux, y = (n: number) => (from + n) * uy;
      g.strokeStyle = line; g.lineWidth = thin; g.lineCap = 'square'; g.beginPath();
      for (let n = 0; n < 5; n++) { g.moveTo(x(0), y(n)); g.lineTo(x(8), y(n)); }
      for (let c = 0; c < 9; c++) { g.moveTo(x(c), y(0)); g.lineTo(x(c), y(4)); }
      const p = up ? 0 : 2;
      g.moveTo(x(3), y(p)); g.lineTo(x(5), y(p + 2)); g.moveTo(x(5), y(p)); g.lineTo(x(3), y(p + 2));
      // Where cannons and soldiers begin.
      const near = u * 0.09, long = u * 0.14, marks = up ? [[1, 2], [7, 2], [0, 3], [2, 3], [4, 3], [6, 3], [8, 3]] : [[1, 2], [7, 2], [0, 1], [2, 1], [4, 1], [6, 1], [8, 1]];
      for (const [c, n] of marks) for (const sx of [-1, 1]) if (c + sx >= 0 && c + sx <= 8) for (const sy of [-1, 1]) { g.moveTo(x(c) + sx * (near + long), y(n) + sy * near); g.lineTo(x(c) + sx * near, y(n) + sy * near); g.lineTo(x(c) + sx * near, y(n) + sy * (near + long)); }
      g.stroke();
    };
    // The river.
    g.fillStyle = '#2b83a6'; g.fillRect(left, 4.3 * uy, wide, 1.4 * uy);
    g.strokeStyle = '#ffffff40'; g.lineWidth = thin;
    for (const [i, y] of [4.83, 5.0, 5.17].entries()) { g.beginPath(); for (let x = left; x < right + 4; x += 4) g.lineTo(x, y * uy + Math.sin(x / u * 3 + i * 2) * u * 0.035); g.stroke(); }
    window(top, 4.5 * uy + shore, INK, '#d5dfe3', '#4f646f', true);
    window(5.5 * uy - shore, bottom, RED, '#fbeccf', '#a5643c', false);
    g.fillStyle = '#fff'; g.font = `700 ${Math.min(u * 0.52, uy * 0.5)}px ${KAI}`; g.textAlign = 'center'; g.textBaseline = 'middle';
    for (const [t, x] of [['楚', 1.5], ['河', 2.5], ['汉', 6.5], ['界', 7.5]] as const) g.fillText(t, x * ux, 5.02 * uy);
  },
  piece(g, code, u) {
    const black = code < 0, kind = Math.abs(code), r = u * LARGE[kind], sign = SIGNS[+black][kind], face = black ? INK : CREAM, ink = black ? CREAM : RED, bright = kind === K || !black ? GOLD : SILVER;
    g.translate(0, u * 0.06);
    g.fillStyle = '#0003'; g.beginPath(); g.ellipse(0, r * 0.34, r * 1.06, r * 0.9, 0, 0, 7); g.fill();
    DRESS[kind](g, r, bright, black ? SLATE : RED);
    // A thick disc, as if it lay there.
    g.beginPath(); g.arc(0, r * 0.15, r, 0, 7); paint(g, r, black ? '#0a1216' : '#8f2313');
    g.beginPath(); g.arc(0, 0, r, 0, 7); paint(g, r, face);
    g.strokeStyle = bright; g.lineWidth = r * 0.09; g.beginPath(); g.arc(0, 0, r * 0.87, 0, 7); g.stroke();
    // The trunk lies on it.
    if (kind === B) { g.lineCap = 'round'; for (const [w, c] of [[0.34, DARK], [0.2, black ? SLATE : RED]] as const) { g.strokeStyle = c; g.lineWidth = r * w; g.beginPath(); g.moveTo(0, r * 0.86); g.quadraticCurveTo(0, r * 1.3, r * 0.34, r * 1.22); g.stroke(); } }
    g.fillStyle = ink; g.textAlign = 'center'; g.textBaseline = 'alphabetic';
    const write = (px: number, y: number) => { g.font = `700 ${px}px ${KAI}`; const m = g.measureText(sign); g.fillText(sign, 0, y + (m.actualBoundingBoxAscent - m.actualBoundingBoxDescent) / 2); };
    const animal = kind === K ? faces[+black] : undefined;
    if (animal) {
      const h = r * 2, w = (h * animal.naturalWidth) / animal.naturalHeight;
      g.save(); g.beginPath(); g.arc(0, 0, r * 0.82, 0, 7); g.clip(); g.fillStyle = black ? SLATE : '#ffe1a0'; g.fillRect(-r, -r, r * 2, r * 2);
      g.imageSmoothingEnabled = false; g.drawImage(animal, -w / 2, -h * 0.6, w, h); g.restore();
      g.beginPath(); g.arc(0, r * 0.8, r * 0.37, 0, 7); paint(g, r, face); g.fillStyle = ink;
      return write(r * 0.52, r * 0.8);
    }
    if (!skin) return write(r * 1.3, 0);
    const [solid, cut] = PICTURES[kind], k = (r * 1.02) / 24;
    g.save(); g.translate(-12 * k, -r * 0.72); g.scale(k, k);
    g.fill(path(solid));
    if (cut) { g.strokeStyle = face; g.lineWidth = 1.7; g.lineCap = 'round'; g.lineJoin = 'round'; g.stroke(path(cut)); }
    g.restore();
    write(r * 0.44, r * 0.56);
  },
};
