// How the computer plays, for its own board, for hints, and for the balance: it looks at every move and at what it clears at once.
import { ALL, COLOURS, FILE, H, N, POP, W, colour, kind, movable, skillOf, special } from './data';
import { beside, fits, groups, swaps, type Input, type Person, type Sim } from './sim';

/** What it is worth to have this stone burst. */
function worth(sim: Sim, p: Person, i: number): number {
  const { s } = sim, c = p.cells, k = colour(c[i]);
  if (c[i] < 0) return 0;
  let n = 1 + (special(c[i]) ? 4 : 0);
  if (s.mode === 'level') {
    if (k >= 0 && s.want[k] > 0) n += 2.5;
    if (p.dust[i] > 0) n += 3;
    // A download wants to come down.
    if (s.files) for (let j = i - W; j >= 0; j -= W) if (kind(c[j]) === FILE) n += 2.5;
  }
  for (const j of beside(i)) if (c[j] >= 0 && !movable(c[j])) n += 1;
  return n;
}
/** What a board gives after a change, as it lies there, without what falls afterwards. */
function value(sim: Sim, p: Person, c: number[], a: number, b: number): number {
  let n = 0;
  for (const g of groups(c, a, b)) {
    for (const i of g.all) n += i === a ? worth(sim, p, b) + (p.dust[a] > 0 ? 1 : 0) : i === b ? worth(sim, p, a) + (p.dust[b] > 0 ? 1 : 0) : worth(sim, p, i);
    n += g.made === ALL ? 9 : g.made === POP ? 6 : g.made ? 4 : 0;
    for (const i of g.all) { const k = special(c[i]); if (k) n += k === POP ? 6 : 5; }
  }
  return n;
}
function rate(sim: Sim, p: Person, a: number, b: number): number {
  const c = p.cells, [x, y] = [c[a], c[b]];
  if (kind(x) === ALL || kind(y) === ALL) { const v = kind(x) === ALL ? y : x; return kind(v) === ALL ? 90 : c.reduce((n, q, i) => n + (colour(q) === kind(v) ? worth(sim, p, i) : 0), special(v) ? 30 : 0); }
  if (special(x) && special(y)) return 24;
  const t = [...c]; t[a] = y; t[b] = x;
  return value(sim, p, t, a, b);
}
/** The best move there is, or null. */
export function best(sim: Sim, p: Person): [number, number] | null {
  let top = -1, out: [number, number] | null = null;
  for (const [a, b] of swaps(p.cells)) { const v = rate(sim, p, a, b) + ((a * 7 + b) % 5) * 0.01 + Math.floor(a / W) * 0.05; if (v > top) { top = v; out = [a, b]; } }
  return out;
}
/** What the computer does next. `sharp` is how often it sees the best, else it takes one of the others. */
export function choose(sim: Sim, p: Person, sharp: number): Input | null {
  const n = p.n + 1;
  if (sim.full(p) && sim.rnd() < 0.4 + sharp * 0.6) { const t = aim(sim, p); if (t) return { n, do: 'skill', a: t[0], b: t[1] }; }
  const all = swaps(p.cells);
  if (!all.length) return null;
  const [a, b] = (sim.rnd() < sharp && best(sim, p)) || sim.pick(all);
  return { n, do: 'swap', a, b };
}
/** Where to point with what one's animal can do. Null to keep it for later. */
export function aim(sim: Sim, p: Person): [number, number] | null {
  const c = p.cells, k = skillOf(p.hero), sum = (l: number[]) => l.reduce((n, i) => n + worth(sim, p, i), 0);
  const top = (f: (i: number) => number): [number, number] => { let v = -1, at = 0; for (let i = 0; i < N; i++) { const q = c[i] < 0 ? -1 : f(i); if (q > v) { v = q; at = i; } } return [at, -1]; };
  if (k === 'lines' || k === 'rest' || k === 'hop') return [-1, -1];
  if (k === 'smash') return top((i) => sum([i, ...beside(i)]));
  if (k === 'lift') return top((i) => sum(Array.from({ length: H }, (_, y) => y * W + (i % W))));
  const each = Array.from({ length: COLOURS }, (_, v) => c.reduce((n, q, i) => n + (colour(q) === v ? worth(sim, p, i) : 0), 0));
  if (k === 'eat') return top((i) => (colour(c[i]) < 0 ? -1 : each[colour(c[i])] * 0.2 + worth(sim, p, i)));
  if (k === 'paint') return top((i) => { if (colour(c[i]) < 0) return -1; const t = [...c]; for (let y = -1; y < 2; y++) for (let x = -1; x < 2; x++) { const a = (i % W) + x, b = Math.floor(i / W) + y; if (a >= 0 && a < W && b >= 0 && b < H && colour(t[b * W + a]) >= 0) t[b * W + a] = colour(c[i]) | special(t[b * W + a]); } return value(sim, p, t, -1, -1) + (sim.s.want[colour(c[i])] > 0 ? 12 : 0); });
  // Two that change places wherever they are: for each place the colour that would do most there.
  let v = 0, out: [number, number] | null = null;
  const stones = c.flatMap((q, i) => (movable(q) && kind(q) < COLOURS ? [i] : []));
  for (let t = 0; t < 260 && stones.length > 1; t++) { const a = sim.pick(stones), b = sim.pick(stones); if (colour(c[a]) === colour(c[b])) continue; const q = [...c]; q[a] = c[b]; q[b] = c[a]; const r = value(sim, p, q, a, b); if (r > v) { v = r; out = [a, b]; } }
  return out;
}
export { fits };
