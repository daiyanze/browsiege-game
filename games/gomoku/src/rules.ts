// The rules, without a page and without chance.
import type { End, Position, Side } from '../../../shared/board/game';
import { NEED, SIZE, type Ruleset } from './data';

export type Foul = 'long' | 'fours' | 'threes';
/** What the computer needs to know to go on from here. */
export interface Ground { size: number; need: number; rule: Ruleset; /** Who stands where: 0 and 1 are the sides, -1 is nobody. */ board: Int8Array; turn: Side }
const WAYS = [[1, 0], [0, 1], [1, 1], [1, -1]] as const;

/** A move is the cell it goes to. */
export class Rows implements Position, Ground {
  readonly size = SIZE; readonly need = NEED;
  readonly log: number[] = [];
  board: Int8Array;
  turn: Side = 0;
  end: End | null = null;
  private full: number[] = [];
  /** What is found out only when somebody asks, until something changes. */
  private known: { moves: number[]; barred: { cell: number; why: Foul }[] } | null = null;
  constructor(readonly rule: Ruleset = 'free') { this.board = new Int8Array(this.size ** 2).fill(-1); }
  at(cell: number): number { return [0, 1, -1][this.board[cell] + 1]; }
  row(): number[] { return this.full; }
  moves(): number[] { return this.look().moves; }
  barred(): { cell: number; why: Foul }[] { return this.look().barred; }
  private look() {
    if (this.known) return this.known;
    const moves: number[] = [], barred: { cell: number; why: Foul }[] = [];
    if (!this.end) for (let p = 0; p < this.board.length; p++) if (this.board[p] === -1) { const why = this.strict(this.turn) ? this.foul(p) : null; if (why) barred.push({ cell: p, why }); else moves.push(p); }
    return (this.known = { moves, barred });
  }
  play(p: number): void {
    const who = this.turn, full = this.fills(p, who);
    this.board[p] = who; this.log.push(p); this.turn = (1 - who) as Side; this.known = null;
    if (full) { this.full = full; this.end = { winner: who, why: 'row' }; } else this.room();
  }
  /** Nobody wins when the next one cannot go anywhere. */
  private room(): void { if (!this.moves().length) { this.known = null; this.end = { winner: -1, why: 'full' }; } }
  set(p: number, code: number): boolean {
    if (this.end || !(p >= 0 && p < this.board.length) || !Number.isInteger(p) || ![0, 1, -1].includes(code)) return false;
    const who = code > 0 ? 0 : code < 0 ? 1 : -1;
    this.board[p] = who; this.known = null;
    for (let q = 0; q < this.board.length; q++) { const c = this.board[q], full = c < 0 ? null : this.fills(q, c); if (full) { this.full = full; this.end = { winner: c as Side, why: 'row' }; return true; } }
    this.room();
    return true;
  }
  /** Must have exactly so many in a row, and may not do everything. */
  strict(who: number): boolean { return this.rule === 'renju' && who === 0; }

  /** What is `k` steps from `p`: a side, -1, or 2 beyond the edge. */
  private step(p: number, dx: number, dy: number, k: number): number {
    const n = this.size, x = (p % n) + dx * k, y = Math.floor(p / n) + dy * k;
    return x < 0 || y < 0 || x >= n || y >= n ? 2 : this.board[y * n + x];
  }
  /** How many of `who` stand in a row through `p`, as if there were one, and how far back it begins. */
  private run(p: number, who: number, dx: number, dy: number): { n: number; back: number } {
    let back = 0, on = 0;
    while (this.step(p, dx, dy, -back - 1) === who) back++;
    while (this.step(p, dx, dy, on + 1) === who) on++;
    return { n: back + on + 1, back };
  }
  private wins(p: number, who: number, dx: number, dy: number): boolean { const { n } = this.run(p, who, dx, dy); return this.strict(who) ? n === this.need : n >= this.need; }
  /** The row that `who` would have won with at `p`, or null. */
  fills(p: number, who: number): number[] | null {
    for (const [dx, dy] of WAYS) if (this.wins(p, who, dx, dy)) { const { n, back } = this.run(p, who, dx, dy); return Array.from({ length: n }, (_, i) => p + (i - back) * (dx + dy * this.size)); }
    return null;
  }

  /** The empty places on this line that would make the row full, with the one at `p`. */
  private ends(p: number, who: number, dx: number, dy: number): number[] {
    const out: number[] = [];
    for (const way of [-1, 1]) for (let k = 1; k < this.need; k++) {
      const w = this.step(p, dx, dy, way * k);
      if (w === who) continue;
      if (w !== -1) break;
      const q = p + way * k * (dx + dy * this.size), { n } = this.run(q, who, dx, dy);
      if (n === this.need) out.push(way * k);
      // A row has no gap, so what lies behind the first free place is of no use.
      break;
    }
    return out;
  }
  /** Why the side with the strict rules may not go to `p`, or null. */
  foul(p: number, deep = 0): Foul | null {
    if (this.board[p] !== -1 || this.fills(p, 0)) return null;
    if (WAYS.some(([dx, dy]) => this.run(p, 0, dx, dy).n > this.need)) return 'long';
    this.board[p] = 0;
    let fours = 0, threes = 0;
    const wide = this.size;
    for (const [dx, dy] of WAYS) {
      const ends = this.ends(p, 0, dx, dy);
      // Four side by side with both ends free are one four, all others with two ways to go on are two.
      if (ends.length) { fours += ends.length === 2 && ends[1] - ends[0] !== this.need ? 2 : 1; continue; }
      if (deep > 5) continue;
      // A three counts when one more makes four with both ends free, at a place where that is allowed.
      find: for (const way of [-1, 1]) for (let k = 1; k < this.need - 1; k++) {
        const w = this.step(p, dx, dy, way * k);
        if (w === 0) continue;
        if (w !== -1) break;
        const q = p + way * k * (dx + dy * wide), { n } = this.run(q, 0, dx, dy);
        if (n === this.need - 1) {
          this.board[q] = 0;
          const e = this.ends(q, 0, dx, dy);
          this.board[q] = -1;
          if (e.length === 2 && e[1] - e[0] === this.need && !this.foul(q, deep + 1)) { threes++; break find; }
        }
        break;
      }
    }
    this.board[p] = -1;
    return fours > 1 ? 'fours' : threes > 1 ? 'threes' : null;
  }
}
