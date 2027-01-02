// The rules of Chinese chess on a board of 9 by 10. Red is side 0, moves first and sits at the bottom. No page in here.
import type { End, Position, Side } from '../../../shared/board/game';

export const COLS = 9, ROWS = 10, CELLS = 90;
/** What stands on the board: these for red, the same below nought for black. */
export const K = 1, A = 2, B = 3, N = 4, R = 5, C = 6, P = 7;
export const LETTERS = ' KABNRCP';
/** Where a mod may begin differently, and what it may allow. */
export const HOUSE = {
  /** From black's side down to red's. Small letters are black. */
  setup: ['rnbakabnr', '.........', '.c.....c.', 'p.p.p.p.p', '.........', '.........', 'P.P.P.P.P', '.C.....C.', '.........', 'RNBAKABNR'],
  /** Elephants may cross the river. */
  swim: false,
  /** Soldiers may step back. */
  retreat: false,
  /** Draw after so many moves of both sides without anything taken. */
  slow: 120,
};
export const move = (from: number, to: number): number => from * CELLS + to;
export const fromOf = (m: number): number => Math.floor(m / CELLS);
export const toOf = (m: number): number => m % CELLS;
const palace = (c: number, side: number) => { const x = c % 9, y = Math.floor(c / 9); return x >= 3 && x <= 5 && (side ? y <= 2 : y >= 7); };
const home = (c: number, side: number) => (side ? c < 45 : c >= 45);
const DIAG = [[-1, -1], [1, -1], [-1, 1], [1, 1]], LINE = [[0, -1], [-1, 0], [1, 0], [0, 1]];
const LEAP = [[-1, -2], [1, -2], [-1, 2], [1, 2], [-2, -1], [-2, 1], [2, -1], [2, 1]];
const on = (x: number, y: number) => x >= 0 && y >= 0 && x < 9 && y < 10;
/** For every cell: where a piece can go, and what must be empty for that. Made anew when a mod changes the rules. */
export const KING: number[][][] = [[], []], GUARD: number[][][] = [[], []], PAWN: number[][][] = [[], []];
/** Pairs of where to and what is in the way. `HIT` is the same seen from where the horse goes. */
export const BISHOP: number[][][] = [[], []], KNIGHT: number[][] = [], HIT: number[][] = [];
/** From where a soldier of that side gives check to a cell. */
export const PRICK: number[][][] = [[], []];
/** The cells in each of four directions. */
export const RAYS: number[][][] = [];
export function table(): void {
  for (let c = 0; c < CELLS; c++) {
    const x = c % 9, y = Math.floor(c / 9), steps = (ways: number[][], k = 1) => ways.filter(([dx, dy]) => on(x + dx * k, y + dy * k)).map(([dx, dy]) => c + dx * k + dy * k * 9);
    for (const s of [0, 1]) {
      KING[s][c] = steps(LINE).filter((t) => palace(t, s)); GUARD[s][c] = steps(DIAG).filter((t) => palace(t, s));
      BISHOP[s][c] = DIAG.filter(([dx, dy]) => on(x + dx * 2, y + dy * 2) && (HOUSE.swim || home(c + dx * 2 + dy * 18, s))).flatMap(([dx, dy]) => [c + dx * 2 + dy * 18, c + dx + dy * 9]);
      const f = s ? 1 : -1;
      PAWN[s][c] = steps([[0, f], ...(home(c, s) ? [] : [[-1, 0], [1, 0]]), ...(HOUSE.retreat ? [[0, -f]] : [])]);
    }
    KNIGHT[c] = LEAP.filter(([dx, dy]) => on(x + dx, y + dy)).flatMap(([dx, dy]) => [c + dx + dy * 9, c + (Math.abs(dx) === 2 ? dx / 2 : 0) + (Math.abs(dy) === 2 ? (dy / 2) * 9 : 0)]);
    RAYS[c] = LINE.map(([dx, dy]) => { const r: number[] = []; for (let i = 1; on(x + dx * i, y + dy * i); i++) r.push(c + dx * i + dy * i * 9); return r; });
  }
  for (let c = 0; c < CELLS; c++) {
    HIT[c] = [];
    for (let f = 0; f < CELLS; f++) for (let i = 0; i < KNIGHT[f].length; i += 2) if (KNIGHT[f][i] === c) HIT[c].push(f, KNIGHT[f][i + 1]);
    for (const s of [0, 1]) PRICK[s][c] = Array.from({ length: CELLS }, (_, f) => f).filter((f) => PAWN[s][f].includes(c));
  }
}
table();

// Every piece on every cell has a number of its own; all of them together are the name of a position.
const KEY_A = new Int32Array(15 * CELLS), KEY_B = new Int32Array(15 * CELLS);
{ let s = 0x2545f491; const next = () => { s ^= s << 13; s ^= s >>> 17; s ^= s << 5; return s | 0; }; for (let i = 0; i < KEY_A.length; i++) { KEY_A[i] = next(); KEY_B[i] = next(); } }
export const TURN_A = 0x5bd1e995 | 0, TURN_B = 0x1b873593 | 0;

/** The board alone, quick to change and to change back: what the search works with. */
export class Board {
  readonly b = new Int8Array(CELLS);
  readonly kings = [-1, -1];
  turn: Side = 0;
  a = 0; z = 0;
  /** What a table of values says about both sides together, for red. */
  score = 0;
  /** Values of a piece on a cell, `(piece + 7) * 90 + cell`, if somebody wants them added up. */
  worth: Int16Array | null = null;
  put(c: number, p: number): void {
    const was = this.b[c];
    if (was) { const i = (was + 7) * CELLS + c; this.a ^= KEY_A[i]; this.z ^= KEY_B[i]; if (this.worth) this.score -= this.worth[i]; }
    this.b[c] = p;
    if (p) { const i = (p + 7) * CELLS + c; this.a ^= KEY_A[i]; this.z ^= KEY_B[i]; if (this.worth) this.score += this.worth[i]; if (p === K) this.kings[0] = c; else if (p === -K) this.kings[1] = c; }
  }
  /** Does it and gives what was taken. */
  make(from: number, to: number): number { const took = this.b[to]; this.put(to, this.b[from]); this.put(from, 0); this.pass(); return took; }
  unmake(from: number, to: number, took: number): void { this.put(from, this.b[to]); this.put(to, took); this.pass(); }
  pass(): void { this.turn = (1 - this.turn) as Side; this.a ^= TURN_A; this.z ^= TURN_B; }
  /** The name of the position as one number. */
  get key(): number { return (this.a & 0xfffff) * 4294967296 + (this.z >>> 0); }
  /** Whether the king of that side could be taken. */
  check(side: number): boolean {
    const k = this.kings[side], { b } = this, f = side ? 1 : -1;
    if (k < 0) return true;
    for (const c of PRICK[1 - side][k]) if (b[c] === f * P) return true;
    const h = HIT[k];
    for (let i = 0; i < h.length; i += 2) if (b[h[i]] === f * N && !b[h[i + 1]]) return true;
    for (const ray of RAYS[k]) {
      let i = 0;
      while (i < ray.length && !b[ray[i]]) i++;
      if (i === ray.length) continue;
      const p = b[ray[i]];
      if (p === f * R || p === f * K) return true;
      for (i++; i < ray.length && !b[ray[i]]; i++);
      if (i < ray.length && b[ray[i]] === f * C) return true;
    }
    return HOUSE.swim && BISHOP_AT(b, 1 - side, k, f * B);
  }
  /** All moves of the side to move, also those that leave its king in check. `takes`: only those that take something. Writes them into `out` from `n` on and gives where it stopped. */
  list(out: Int32Array | number[], n = 0, takes = false): number {
    const { b, turn } = this, me = turn ? -1 : 1;
    const put = (c: number, to: number) => { const t = b[to] * me; if (t < 0 || (!t && !takes)) out[n++] = c * CELLS + to; };
    for (let c = 0; c < CELLS; c++) {
      const p = b[c] * me;
      if (p <= 0) continue;
      if (p === R) for (const ray of RAYS[c]) for (let i = 0; i < ray.length; i++) { const t = b[ray[i]]; if (!t) { if (!takes) out[n++] = c * CELLS + ray[i]; } else { if (t * me < 0) out[n++] = c * CELLS + ray[i]; break; } }
      else if (p === C) for (const ray of RAYS[c]) {
        let i = 0;
        for (; i < ray.length && !b[ray[i]]; i++) if (!takes) out[n++] = c * CELLS + ray[i];
        for (i++; i < ray.length; i++) { const t = b[ray[i]]; if (t) { if (t * me < 0) out[n++] = c * CELLS + ray[i]; break; } }
      } else if (p === N) { const k = KNIGHT[c]; for (let i = 0; i < k.length; i += 2) if (!b[k[i + 1]]) put(c, k[i]); }
      else if (p === B) { const k = BISHOP[turn][c]; for (let i = 0; i < k.length; i += 2) if (!b[k[i + 1]]) put(c, k[i]); }
      else for (const to of (p === P ? PAWN : p === A ? GUARD : KING)[turn][c]) put(c, to);
    }
    return n;
  }
}
const BISHOP_AT = (b: Int8Array, side: number, k: number, code: number): boolean => { for (let c = 0; c < CELLS; c++) if (b[c] === code) { const l = BISHOP[side][c]; for (let i = 0; i < l.length; i += 2) if (l[i] === k && !b[l[i + 1]]) return true; } return false; };

/** What was before: enough to see that a position has come again, and who gave check all the time. */
interface Past { key: number; /** Whether the side to move was in check. */ check: boolean }
export class Game implements Position {
  readonly board = new Board();
  readonly log: number[] = [];
  /** Positions since something was taken: none from before can come again. The last one is that of now. */
  past: Past[] = [];
  end: End | null = null;
  private all: number[] | null = null;
  constructor() {
    HOUSE.setup.forEach((row, y) => [...row].forEach((ch, x) => { const p = LETTERS.indexOf(ch.toUpperCase()); if (p > 0) this.board.put(y * 9 + x, ch === ch.toUpperCase() ? p : -p); }));
    this.note(true);
  }
  get turn(): Side { return this.board.turn; }
  at(c: number): number { return this.board.b[c]; }
  checked(): number { return this.past[this.past.length - 1].check ? this.board.kings[this.turn] : -1; }
  moves(): number[] { return this.end ? [] : [...this.free()]; }
  private free(): number[] {
    if (this.all) return this.all;
    const { board } = this, side = board.turn, list: number[] = [];
    board.list(list);
    return (this.all = list.filter((m) => { const from = fromOf(m), to = toOf(m), took = board.make(from, to), ok = !board.check(side); board.unmake(from, to, took); return ok; }));
  }
  play(m: number): void {
    if (!this.moves().includes(m)) throw new Error(`not allowed: ${m}`);
    const took = this.board.make(fromOf(m), toOf(m));
    this.log.push(m);
    this.note(!!took);
  }
  set(c: number, p: number): boolean {
    const { board } = this, was = board.b[c];
    if (this.end || Math.abs(p) === K || Math.abs(was) === K || Math.abs(p) > P) return false;
    board.put(c, p);
    // Nobody may stand there to be taken when it is not even their turn.
    if (board.check(1 - board.turn)) { board.put(c, was); return false; }
    this.note(true);
    return true;
  }
  /** Looks at where the match stands now. `fresh`: nothing from before can come again. */
  private note(fresh: boolean): void {
    const { board } = this;
    this.all = null;
    if (fresh) this.past = [];
    this.past.push({ key: board.key, check: board.check(board.turn) });
    this.end = this.over();
  }
  private over(): End | null {
    const { board, past } = this, now = past[past.length - 1], other = (1 - board.turn) as Side;
    if (!this.free().length) return { winner: other, why: now.check ? 'mate' : 'stuck' };
    if (!board.b.some((p) => Math.abs(p) >= N)) return { winner: -1, why: 'bare' };
    const same = past.flatMap((p, i) => (p.key === now.key ? [i] : []));
    if (same.length >= 3) { const by = checker(past, same[0]); return by < 0 ? { winner: -1, why: 'repeat' } : { winner: (1 - (by ? other : board.turn)) as Side, why: 'forever' }; }
    if (past.length > HOUSE.slow) return { winner: -1, why: 'slow' };
    return null;
  }
}
/**
 * Between two times of the same position: who gave check with every single move. 0 is the side to move, 1 the other one, and -1 nobody or
 * both, which is a draw.
 */
export function checker(past: readonly Past[], from: number): number {
  const n = past.length - 1;
  let mine = true, theirs = true;
  // In the last one it is me to move, so the other side has made the move that led there.
  for (let i = n; i > from; i--) if (!past[i].check) { if ((n - i) % 2) mine = false; else theirs = false; }
  return mine === theirs ? -1 : theirs ? 1 : 0;
}
