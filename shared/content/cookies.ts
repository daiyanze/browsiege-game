// The cookies that games bet with: which there are, and how a stack of them looks on a table.
import { INK, type P } from './table';

/** What one is worth, its dough, its edge, and what is on it. */
const COOKIES: [number, string, string, string][] = [[1000, '#ffd43b', '#c08a12', '#fff6c2'], [200, '#6d3f22', '#40220f', '#fff3dc'], [50, '#ff86b0', '#b8683a', '#fff'], [10, '#e8a94f', '#a86a26', '#6b3a12'], [1, '#f6dcae', '#c79a58', '#c79a58']];
/** The stacks that make up an amount, the large ones first. Each is a list of kinds from the bottom up. */
export function stacks(n: number, most = 9): number[][] {
  const all: number[][] = [];
  COOKIES.forEach(([worth], kind) => { let k = Math.floor(n / worth); n -= k * worth; while (k > 0) { all.push(Array(Math.min(k, 7)).fill(kind)); k -= 7; } });
  return all.slice(0, most);
}
/** One of them, `r` wide to each side. `flat` is how high it looks for its width: 1 from straight above. */
export function cookie(x: CanvasRenderingContext2D, p: P, r: number, flat: number, kind: number): void {
  const [, top, side, bits] = COOKIES[kind], h = r * flat, d = r * 0.34;
  x.fillStyle = INK; x.beginPath(); x.ellipse(p.x, p.y + d / 2, r + 1, h + d / 2 + 1, 0, 0, 7); x.fill();
  x.fillStyle = side; x.beginPath(); x.ellipse(p.x, p.y + d * 0.6, r, h + d * 0.2, 0, 0, 7); x.fill();
  x.fillStyle = top; x.beginPath(); x.ellipse(p.x, p.y, r, h, 0, 0, 7); x.fill();
  x.fillStyle = bits; for (const [i, j] of [[-0.4, -0.35], [0.38, -0.2], [-0.12, 0.42], [0.45, 0.4], [-0.6, 0.2]]) x.fillRect(p.x + i * r - r * 0.12, p.y + j * h - h * 0.12, r * 0.26, h * 0.26);
}
/** A stack with its shadow. `lean` is how much the table is seen at a slant, 0 to 1. */
export function stack(x: CanvasRenderingContext2D, p: P, kinds: number[], r: number, flat: number, lean: number): void {
  x.fillStyle = '#00000050'; x.beginPath(); x.ellipse(p.x + r * 0.2, p.y + r * 0.45, r * 1.15, r * flat, 0, 0, 7); x.fill();
  kinds.forEach((k, i) => cookie(x, { x: p.x + ((i * 7) % 3 - 1) * r * 0.06, y: p.y - i * r * (0.44 - 0.18 * (1 - lean)) }, r, flat, k));
}
