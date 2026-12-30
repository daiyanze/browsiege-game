// The battlefield: 13 by 8 cells with six sides, every second row half a cell to the right and one shorter.
export const COLS = 13, ROWS = 8, CELLS = COLS * ROWS;
export const cell = (q: number, r: number) => r * COLS + q;
export const qOf = (c: number) => c % COLS;
export const rOf = (c: number) => Math.floor(c / COLS);
const inside = (q: number, r: number) => r >= 0 && r < ROWS && q >= 0 && q < COLS - (r & 1);
const NEAR: number[][] = Array.from({ length: CELLS }, (_, c) => {
  const q = qOf(c), r = rOf(c), o = r & 1;
  if (!inside(q, r)) return [];
  return [[1, 0], [o, 1], [o - 1, 1], [-1, 0], [o - 1, -1], [o, -1]].map(([a, b]) => [q + a, r + b]).filter(([a, b]) => inside(a, b)).map(([a, b]) => cell(a, b));
});
export const near = (c: number) => NEAR[c];
export const real = (c: number) => inside(qOf(c), rOf(c));
export function gap(a: number, b: number): number {
  const x = (c: number) => qOf(c) - ((rOf(c) - (rOf(c) & 1)) >> 1), dx = x(a) - x(b), dy = rOf(a) - rOf(b);
  return Math.max(Math.abs(dx), Math.abs(dy), Math.abs(dx + dy));
}
/** Steps to every cell that can be walked to, -1 for the others, and where one comes from. */
export function flood(from: number, shut: (c: number) => boolean): { steps: number[]; back: number[] } {
  const steps = new Array(CELLS).fill(-1), back = new Array(CELLS).fill(-1), line = [from];
  steps[from] = 0;
  for (const c of line) for (const n of NEAR[c]) if (steps[n] < 0 && !shut(n)) { steps[n] = steps[c] + 1; back[n] = c; line.push(n); }
  return { steps, back };
}
export function trail(back: number[], to: number): number[] { const out = [to]; while (back[out[0]] >= 0) out.unshift(back[out[0]]); return out; }
