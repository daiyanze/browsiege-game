// Looks for a way to win. It works in small portions, so that a page can go on in between.
import { apply, copy, fits, free, most, rank, run, suit, tidy, won, type Move, type State } from './rules';

/** Columns and spare places in any order are the same position. */
const key = (s: State) => `${s.home.join()}|${s.cells.filter((c) => c >= 0).sort((a, b) => a - b).join()}|${s.cols.map((c) => String.fromCharCode(...c.map((x) => x + 40))).sort().join(' ')}`;

function moves(s: State): [Move, State][] {
  const out: [Move, State][] = [];
  const add = (card: number, to: Move['to'], n: number) => { const m = { card, to, n }, t = copy(s); apply(t, m); tidy(t); out.push([m, t]); };
  const gap = s.cols.findIndex((c) => !c.length), spare = free(s) > 0, most1 = most(s, false), most0 = gap < 0 ? 0 : most(s, true);
  const home = (c: number) => rank(c) === s.home[suit(c)];
  for (let i = 0; i < 8; i++) {
    const c = s.cols[i], end = c.length - 1;
    if (end < 0) continue;
    if (home(c[end])) add(c[end], 'home', 1);
    if (spare) add(c[end], 'cell', 1);
    const l = run(c);
    for (let j = 0; j < 8; j++) {
      const d = s.cols[j];
      if (j === i || !d.length) continue;
      const n = rank(d[d.length - 1]) - rank(c[end]);
      if (n > 0 && n <= l && n <= most1 && fits(c[end + 1 - n], d[d.length - 1])) add(c[end + 1 - n], j, n);
    }
    for (let n = 1; n <= Math.min(l, end, most0); n++) add(c[end + 1 - n], gap, n);
  }
  for (const c of s.cells) {
    if (c < 0) continue;
    if (home(c)) add(c, 'home', 1);
    for (let j = 0; j < 8; j++) { const d = s.cols[j]; if (d.length ? fits(c, d[d.length - 1]) : j === gap) add(c, j, 1); }
  }
  return out;
}

/** How far from the end it looks: what is left, what lies in a wrong order, and what lies on the next card of each suit. */
function guess(s: State): number {
  let h = 0;
  for (const n of s.home) h += (13 - n) * 4;
  for (const c of s.cols) {
    if (!c.length) h -= 3;
    for (let i = 0, low = 99; i < c.length; i++) {
      if (i && !fits(c[i], c[i - 1])) h += 2;
      if (rank(c[i]) > low) h += 2; else low = rank(c[i]);
      if (rank(c[i]) === s.home[suit(c[i])]) h += (c.length - 1 - i) * 2;
    }
  }
  return h + (s.cells.length - free(s)) * 3;
}

interface Node { s: State; g: number; up: Node | null; m: Move | null }
export class Search {
  /** null while it looks and also when it gave up; then `over` is true. False is certain: everything was tried. */
  can: boolean | null = null;
  over = false;
  /** Positions looked at. */
  n = 0;
  /** From the start to the end. After every move all that is safe is put away. */
  path: { from: State; move: Move }[] = [];
  private seen = new Set<string>();
  private heap: Node[][] = [];
  private low = 0;

  constructor(start: State, private cap = 120_000) {
    const s = copy(start);
    tidy(s);
    this.seen.add(key(s));
    this.put({ s, g: 0, up: null, m: null });
  }
  private put(x: Node): void {
    const p = Math.max(0, Math.round(x.g * 0.5 + guess(x.s)) + 40);
    (this.heap[p] ??= []).push(x);
    if (p < this.low) this.low = p;
  }
  /** Looks for at most this many milliseconds. True once it is over. */
  look(ms: number): boolean {
    const until = performance.now() + ms;
    while (!this.over) {
      while (this.low < this.heap.length && !this.heap[this.low]?.length) this.low++;
      const x = this.heap[this.low]?.pop();
      if (!x) { this.end(false); break; }
      if (won(x.s)) { for (let y = x; y.up; y = y.up) this.path.unshift({ from: y.up.s, move: y.m! }); this.end(true); break; }
      if (++this.n > this.cap) { this.end(null); break; }
      for (const [m, s] of moves(x.s)) { const k = key(s); if (!this.seen.has(k)) { this.seen.add(k); this.put({ s, g: x.g + 1, up: x, m }); } }
      if (!(this.n & 15) && performance.now() > until) break;
    }
    return this.over;
  }
  private end(can: boolean | null): void { this.can = can; this.over = true; this.seen.clear(); this.heap = []; }
}
