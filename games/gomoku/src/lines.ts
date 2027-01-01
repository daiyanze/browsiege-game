// What a place is good for, kept up to date while the computer tries things out. For every empty place, side and direction there
// is one number that says what stands around it, and a table says what a plug there would make of it.
import type { Side } from '../../../shared/board/game';
import type { Ground } from './rules';

/** What comes of a plug here, along one line. `LONG` is one too many for the side with the strict rules. */
export const NONE = 0, TWO = 1, OPEN_TWO = 2, THREE = 3, OPEN_THREE = 4, FOUR = 5, OPEN_FOUR = 6, FIVE = 7, LONG = 8;
/** What that is worth to somebody who does not look further ahead. */
const WORTH = [0, 2, 9, 12, 46, 60, 420, 1600, -20];

/** By `need` and whether it has to be exact. Filled as it is asked for. */
const tables = new Map<string, Table>();
class Table {
  readonly far: number;
  private known: Uint8Array;
  readonly pow: number[];
  constructor(private need: number, private exact: boolean) {
    this.far = need;
    this.pow = Array.from({ length: need * 2 }, (_, i) => 3 ** i);
    this.known = new Uint8Array(3 ** (need * 2));
  }
  /** `key` has a digit for each place around: 0 free, 1 one's own, 2 the other one or the edge. */
  of(key: number): number { return this.known[key] ? this.known[key] - 1 : (this.known[key] = this.find(key) + 1) - 1; }
  private digit(key: number, i: number): number { return Math.floor(key / this.pow[i]) % 3; }
  private find(key: number): number {
    const { need, far } = this, line = Array.from({ length: far * 2 + 1 }, (_, i) => (i === far ? 1 : this.digit(key, i < far ? i : i - 1)));
    const runAt = (c: number): number => { let a = c, b = c; while (line[a - 1] === 1) a--; while (line[b + 1] === 1) b++; return a <= far && b >= far ? b - a + 1 : 0; };
    const n = runAt(far);
    if (n === need || (n > need && !this.exact)) return FIVE;
    if (n > need) return LONG;
    let full = 0, best = 0;
    for (let i = 1; i < far * 2; i++) if (line[i] === 0) { line[i] = 1; const r = runAt(i); line[i] = 0; if (r === need || (r > need && !this.exact)) full++; }
    if (full) return full > 1 ? OPEN_FOUR : FOUR;
    for (let i = 0; i < far * 2; i++) if (this.digit(key, i) === 0) best = Math.max(best, this.of(key + this.pow[i]) === FIVE ? 0 : this.of(key + this.pow[i]));
    return best === OPEN_FOUR ? OPEN_THREE : best === FOUR ? THREE : best === OPEN_THREE ? OPEN_TWO : best === THREE ? TWO : NONE;
  }
}
const table = (need: number, exact: boolean): Table => { const k = `${need}${exact}`; let t = tables.get(k); if (!t) tables.set(k, (t = new Table(need, exact))); return t; };

export class Lines {
  readonly n: number;
  readonly board: Int8Array;
  /** By side, then place and direction. */
  readonly made: [Uint8Array, Uint8Array];
  /** What each empty place is worth to each side, and all of them together. */
  readonly worth: [Int32Array, Int32Array];
  readonly sum = [0, 0];
  turn: Side = 0;
  private keys: [Int32Array, Int32Array];
  private tables: [Table, Table];
  private steps: number[];
  /** The places around each one, by direction: -1 beyond the edge. */
  private near: Int16Array;
  constructor(s: Ground) {
    const n = (this.n = s.size), all = n * n, far = s.need;
    this.board = new Int8Array(all).fill(-1);
    this.made = [new Uint8Array(all * 4), new Uint8Array(all * 4)];
    this.worth = [new Int32Array(all), new Int32Array(all)];
    this.keys = [new Int32Array(all * 4), new Int32Array(all * 4)];
    this.tables = [table(s.need, s.rule === 'renju'), table(s.need, false)];
    this.steps = this.tables[0].pow;
    this.near = new Int16Array(all * 4 * far * 2);
    for (let p = 0; p < all; p++) for (let d = 0; d < 4; d++) {
      const [dx, dy] = [[1, 0], [0, 1], [1, 1], [1, -1]][d];
      let key = 0;
      for (let i = 0; i < far * 2; i++) {
        const k = i < far ? i - far : i - far + 1, x = (p % n) + dx * k, y = Math.floor(p / n) + dy * k, out = x < 0 || y < 0 || x >= n || y >= n;
        this.near[(p * 4 + d) * far * 2 + i] = out ? -1 : y * n + x;
        if (out) key += 2 * this.steps[i];
      }
      this.keys[0][p * 4 + d] = this.keys[1][p * 4 + d] = key;
      for (const c of [0, 1]) this.made[c][p * 4 + d] = this.tables[c].of(key);
    }
    for (let p = 0; p < all; p++) this.weigh(p);
    s.board.forEach((who, p) => { if (who >= 0) { this.turn = who as Side; this.put(p); } });
    this.turn = s.turn;
  }
  private weigh(p: number): void {
    for (let c = 0; c < 2; c++) {
      const m = this.made[c], q = p * 4, v = this.board[p] === -1 ? WORTH[m[q]] + WORTH[m[q + 1]] + WORTH[m[q + 2]] + WORTH[m[q + 3]] : 0;
      this.sum[c] += v - this.worth[c][p];
      this.worth[c][p] = v;
    }
  }
  private shift(p: number, who: number, sign: number): void {
    const wide = this.steps.length;
    for (let d = 0; d < 4; d++) for (let i = 0, o = (p * 4 + d) * wide; i < wide; i++) {
      const q = this.near[o + i];
      if (q < 0) continue;
      // Seen from there, this place lies on the other side.
      const by = this.steps[wide - 1 - i] * sign, at = q * 4 + d;
      this.keys[who][at] += by; this.keys[1 - who][at] += 2 * by;
      if (this.board[q] !== -1) continue;
      this.made[0][at] = this.tables[0].of(this.keys[0][at]);
      this.made[1][at] = this.tables[1].of(this.keys[1][at]);
      this.weigh(q);
    }
  }
  put(p: number): void { const who = this.turn; this.board[p] = who; this.weigh(p); this.shift(p, who, 1); this.turn = (1 - who) as Side; }
  back(p: number): void {
    const who = this.board[p];
    this.board[p] = -1;
    this.shift(p, who, -1);
    for (let at = p * 4; at < p * 4 + 4; at++) for (let c = 0; c < 2; c++) this.made[c][at] = this.tables[c].of(this.keys[c][at]);
    this.weigh(p);
    this.turn = who as Side;
  }
  /** The best that a plug of `who` makes at `p`. Too long a row counts only if there is no full one. */
  best(who: number, p: number): number { const m = this.made[who], q = p * 4; let b = 0, long = false; for (let i = q; i < q + 4; i++) if (m[i] === LONG) long = true; else if (m[i] > b) b = m[i]; return b === FIVE || !long ? b : LONG; }
  /** May break the strict rules, so that somebody should look. */
  risky(p: number): boolean { const m = this.made[0], q = p * 4; let n = 0; for (let i = q; i < q + 4; i++) { if (m[i] === LONG || m[i] === OPEN_FOUR) return true; if (m[i] >= OPEN_THREE && m[i] < FIVE) n++; } return n > 1; }
}
