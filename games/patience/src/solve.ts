// Looks for a way to win any of the games. It works in small portions, so that a page can go on in between.
import { copy, tidy, type Move, type Rules, type State } from './kit';
import type { Quick } from './quick';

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
  /** Where a game has a search of its own: the start, and which of all searches has it now. */
  private start: State;
  private static has: Search | null = null;

  constructor(private g: Rules, start: State, private mode: number, private cap = g.cap) {
    const s = copy(start);
    tidy(g, s, mode);
    this.start = s;
    if (g.quick) return;
    this.seen.add(g.key(s, mode));
    if (!g.lost?.(s)) this.put({ s, g: 0, up: null, m: [] });
  }
  private put(x: Node): void {
    const p = Math.max(0, Math.round(x.g * (this.g.step ?? 0.5) + this.g.guess(x.s, this.mode)) + 80);
    (this.heap[p] ??= []).push(x);
    if (p < this.low) this.low = p;
  }
  private take(): Node | undefined {
    while (this.low < this.heap.length && !this.heap[this.low]?.length) this.low++;
    return this.heap[this.low]?.pop();
  }
  /** Looks for at most this many milliseconds. True once it is over. */
  look(ms: number): boolean {
    const until = performance.now() + ms, { g, mode } = this;
    if (g.quick) return this.lookQuick(g.quick, until);
    while (!this.over) {
      const x = this.take();
      if (!x) { this.end(false); break; }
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
  private lookQuick(q: Quick, until: number): boolean {
    // Another one took it in between, so this one has to begin again. It comes to the same.
    if (!this.over && Search.has !== this) { Search.has = this; q.begin(this.start); }
    while (!this.over) {
      const can = q.look(16, this.cap);
      this.n = q.n();
      if (can !== undefined) { if (can) this.path = q.path(); this.end(can); } else if (performance.now() > until) break;
    }
    return this.over;
  }
  private end(can: boolean | null): void { this.can = can; this.over = true; this.seen.clear(); this.heap = []; }
}
