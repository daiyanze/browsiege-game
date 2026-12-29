// Looks for a way to win any of the games. It works in small portions, so that a page can go on in between.
import { copy, tidy, type Move, type Rules, type State } from './kit';

interface Node { s: State; g: number; up: Node | null; m: Move[] }
export class Search {
  /** null while it looks and also when it gave up; then `over` is true. False is certain: everything was tried. */
  can: boolean | null = null;
  over = false;
  /** Positions looked at. */
  n = 0;
  /** From the start to the end. After every entry all that is safe is done. */
  path: Move[][] = [];
  private seen = new Set<string>();
  private heap: Node[][] = [];
  private low = 0;
  /** For a beam: those of this depth still to be looked at, the ones after them, and whether any were left out. */
  private row: Node[] = [];
  private next: { x: Node; h: number }[] = [];
  private cut = false;

  constructor(private g: Rules, start: State, private mode: number, private cap = g.cap) {
    const s = copy(start);
    tidy(g, s, mode);
    this.seen.add(g.key(s, mode));
    if (!g.lost?.(s)) this.put({ s, g: 0, up: null, m: [] });
  }
  private put(x: Node): void {
    if (this.g.beam) { this.next.push({ x, h: this.g.guess(x.s, this.mode) }); return; }
    const p = Math.max(0, Math.round(x.g * (this.g.step ?? 0.5) + this.g.guess(x.s, this.mode)) + 80);
    (this.heap[p] ??= []).push(x);
    if (p < this.low) this.low = p;
  }
  private take(): Node | undefined {
    const { beam } = this.g;
    if (!beam) { while (this.low < this.heap.length && !this.heap[this.low]?.length) this.low++; return this.heap[this.low]?.pop(); }
    if (!this.row.length) {
      this.next.sort((a, b) => a.h - b.h);
      this.cut ||= this.next.length > beam;
      this.row = this.next.slice(0, beam).map((e) => e.x).reverse();
      this.next = [];
    }
    return this.row.pop();
  }
  /** Looks for at most this many milliseconds. True once it is over. */
  look(ms: number): boolean {
    const until = performance.now() + ms, { g, mode } = this;
    while (!this.over) {
      const x = this.take();
      if (!x) { this.end(this.cut ? null : false); break; }
      if (g.won(x.s)) { for (let y = x; y.up; y = y.up) this.path.unshift(y.m); this.end(true); break; }
      if (++this.n > this.cap) { this.end(null); break; }
      for (const m of g.tries(x.s, mode)) {
        const s = copy(x.s);
        for (const one of m) g.run(s, one, mode);
        tidy(g, s, mode);
        const k = g.key(s, mode);
        if (!this.seen.has(k)) { this.seen.add(k); if (!g.lost?.(s)) this.put({ s, g: x.g + 1, up: x, m }); }
      }
      if (!(this.n & 15) && performance.now() > until) break;
    }
    return this.over;
  }
  private end(can: boolean | null): void { this.can = can; this.over = true; this.seen.clear(); this.heap = []; this.row = []; this.next = []; }
}
