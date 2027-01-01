// The rules of chess, and nothing about the page or about how to play well. Squares count from a1 = 0 along the rows to h8 = 63.
// White's pieces are 1 to 6, black's the same below zero. White is side 0, black side 1.

export const PAWN = 1, KNIGHT = 2, BISHOP = 3, ROOK = 4, QUEEN = 5, KING = 6;
export type Side = 0 | 1;
/** Where from, where to and what a pawn becomes, in one number: see `from`, `to` and `turns`. */
export type Move = number;
export const from = (m: Move): number => m & 63;
export const to = (m: Move): number => (m >> 6) & 63;
/** What a pawn turns into with this move, or 0. */
export const turns = (m: Move): number => m >> 12;
export const move = (a: number, b: number, piece = 0): Move => a | (b << 6) | (piece << 12);
export const file = (s: number): number => s & 7;
export const row = (s: number): number => s >> 3;
export const sideOf = (p: number): Side => (p > 0 ? 0 : 1);

/** How the pieces stand at first. */
export const PLAIN = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR';
/** What a mod may change. `hill`: a king who gets to the middle wins. `checks`: so many checks win, 0 is never. */
export const HOUSE = { setup: PLAIN, fifty: 50, repeat: 3, castle: true, double: true, promote: [QUEEN, ROOK, BISHOP, KNIGHT] as number[], hill: false, checks: 0 };
export function tune(h: Partial<typeof HOUSE> | undefined): void { if (h) for (const [k, v] of Object.entries(h)) if (v !== undefined) (HOUSE as Record<string, unknown>)[k] = v; }
export const HILL = [27, 28, 35, 36];

/** Why it is over. The first three have a winner, the others have none. */
export type Why = 'mate' | 'hill' | 'checks' | 'stuck' | 'repeat' | 'fifty' | 'bare';
export interface End { why: Why; /** -1 is nobody. */ won: Side | -1 }
/** All of a game as plain data. */
export interface State {
  /** How it stands, as in `write`. */
  now: string;
  /** How it stood before every move, for the third time. */
  past: string[];
  moves: Move[];
  end: End | null;
}

const LETTERS = '.PNBRQK';
const letter = (p: number): string => (p > 0 ? LETTERS[p] : LETTERS[-p].toLowerCase());
const piece = (c: string): number => { const n = LETTERS.indexOf(c.toUpperCase()); return n < 1 ? 0 : c === c.toUpperCase() ? n : -n; };
const name = (s: number): string => 'abcdefgh'[file(s)] + (row(s) + 1);

// Where everything goes from each square, worked out once.
const steps = (dirs: number[][]): number[][] => Array.from({ length: 64 }, (_, s) => dirs.map(([x, y]) => [file(s) + x, row(s) + y]).filter(([x, y]) => x >= 0 && x < 8 && y >= 0 && y < 8).map(([x, y]) => y * 8 + x));
const lines = (dirs: number[][]): number[][][] => Array.from({ length: 64 }, (_, s) => dirs.map(([x, y]) => { const out: number[] = []; for (let i = file(s) + x, j = row(s) + y; i >= 0 && i < 8 && j >= 0 && j < 8; i += x, j += y) out.push(j * 8 + i); return out; }).filter((l) => l.length));
const STRAIGHT = [[1, 0], [-1, 0], [0, 1], [0, -1]], ASLANT = [[1, 1], [-1, 1], [1, -1], [-1, -1]];
export const HOPS = steps([[1, 2], [2, 1], [-1, 2], [-2, 1], [1, -2], [2, -1], [-1, -2], [-2, -1]]);
export const NEXT = steps([...STRAIGHT, ...ASLANT]);
export const ROWS = lines(STRAIGHT), SLOPES = lines(ASLANT);
/** Where a pawn of each side takes. */
export const BITES = [steps([[-1, 1], [1, 1]]), steps([[-1, -1], [1, -1]])];
/** Which rights to castle are gone once something left or came to a square: 1 and 2 are white's short and long, 4 and 8 black's. */
const KEEPS = Array.from({ length: 64 }, (_, s) => 15 & ~({ 0: 2, 4: 3, 7: 1, 56: 8, 60: 12, 63: 4 }[s] ?? 0));

/** How a board stands. The computer tries its moves on one of these. */
export class Board {
  at = new Int8Array(64);
  turn: Side = 0;
  rights = 0;
  /** The square a pawn has just jumped over, where one could take it. -1 is none. */
  over = -1;
  /** Moves of either side since something was taken or a pawn went. */
  quiet = 0;
  count = 1;
  /** How often each side has given check, where that counts. */
  checks = [0, 0];
  kings = [-1, -1];

  static read(text: string): Board {
    const b = new Board(), [rows, turn = 'w', rights = HOUSE.castle ? 'KQkq' : '-', over = '-', quiet = '0', count = '1', w = '0', k = '0'] = text.split(' ');
    rows.split('/').forEach((r, i) => { let x = 0; for (const c of r) if (c > '0' && c < '9') x += +c; else if (x < 8) b.set((7 - i) * 8 + x++, piece(c)); });
    b.turn = turn === 'b' ? 1 : 0;
    [...'KQkq'].forEach((c, i) => { const home = i < 2 ? 0 : 56; if (rights.includes(c) && b.at[home + 4] === piece(i < 2 ? 'K' : 'k') && b.at[home + (i % 2 ? 0 : 7)] === piece(i < 2 ? 'R' : 'r')) b.rights |= 1 << i; });
    b.over = over === '-' ? -1 : 'abcdefgh'.indexOf(over[0]) + (+over[1] - 1) * 8;
    b.quiet = +quiet; b.count = +count; b.checks = [+w, +k];
    return b;
  }
  /** The usual line of text for a position, and behind it the checks given so far where they count. */
  write(): string {
    const rows: string[] = [];
    for (let y = 7; y >= 0; y--) { let r = '', gap = 0; for (let x = 0; x < 8; x++) { const p = this.at[y * 8 + x]; if (!p) { gap++; continue; } if (gap) r += gap; gap = 0; r += letter(p); } rows.push(r + (gap || '')); }
    return [rows.join('/'), 'wb'[this.turn], [...'KQkq'].filter((_, i) => this.rights & (1 << i)).join('') || '-', this.over < 0 ? '-' : name(this.over), this.quiet, this.count, ...(HOUSE.checks ? this.checks : [])].join(' ');
  }
  /** Every change of the board goes through here. */
  set(s: number, p: number): void { this.at[s] = p; if (p === KING) this.kings[0] = s; else if (p === -KING) this.kings[1] = s; }

  /** Whether `by` could take what stands on a square. */
  hit(s: number, by: Side): boolean {
    const at = this.at, k = by ? -1 : 1;
    for (const x of HOPS[s]) if (at[x] === KNIGHT * k) return true;
    for (const x of BITES[by ^ 1][s]) if (at[x] === PAWN * k) return true;
    for (const x of NEXT[s]) if (at[x] === KING * k) return true;
    for (const l of ROWS[s]) for (const x of l) { const p = at[x]; if (!p) continue; if (p === ROOK * k || p === QUEEN * k) return true; break; }
    for (const l of SLOPES[s]) for (const x of l) { const p = at[x]; if (!p) continue; if (p === BISHOP * k || p === QUEEN * k) return true; break; }
    return false;
  }
  copy(b: Board): this { this.at.set(b.at); this.turn = b.turn; this.rights = b.rights; this.over = b.over; this.quiet = b.quiet; this.count = b.count; this.checks[0] = b.checks[0]; this.checks[1] = b.checks[1]; this.kings[0] = b.kings[0]; this.kings[1] = b.kings[1]; return this; }
  check(side: Side = this.turn): boolean { return this.hit(this.kings[side], (side ^ 1) as Side); }

  /** Everything the pieces of the side to move could do if their king were safe anyway. `loud`: only what takes, or makes a queen. */
  tries(loud = false, out: Move[] = []): Move[] {
    const { at, turn } = this, k = turn ? -1 : 1, last = turn ? 0 : 7, first = turn ? 6 : 1;
    const pawn = (a: number, b: number) => { if (row(b) === last) for (const p of HOUSE.promote) { if (!loud || p === HOUSE.promote[0]) out.push(move(a, b, p)); } else out.push(move(a, b)); };
    for (let s = 0; s < 64; s++) {
      const p = at[s] * k;
      if (p <= 0) continue;
      if (p === PAWN) {
        const f = s + 8 * k;
        if (f >= 0 && f < 64 && !at[f]) {
          if (!loud || row(f) === last) pawn(s, f);
          if (!loud && HOUSE.double && row(s) === first && !at[f + 8 * k]) out.push(move(s, f + 8 * k));
        }
        for (const b of BITES[turn][s]) if (at[b] * k < 0 || b === this.over) pawn(s, b);
      } else if (p === KNIGHT || p === KING) {
        for (const b of (p === KNIGHT ? HOPS : NEXT)[s]) if (loud ? at[b] * k < 0 : at[b] * k <= 0) out.push(move(s, b));
      } else {
        if (p !== BISHOP) for (const l of ROWS[s]) for (const b of l) { const q = at[b] * k; if (!q) { if (!loud) out.push(move(s, b)); continue; } if (q < 0) out.push(move(s, b)); break; }
        if (p !== ROOK) for (const l of SLOPES[s]) for (const b of l) { const q = at[b] * k; if (!q) { if (!loud) out.push(move(s, b)); continue; } if (q < 0) out.push(move(s, b)); break; }
      }
    }
    const own = turn ? this.rights >> 2 : this.rights & 3, h = turn ? 56 : 0, foe = (turn ^ 1) as Side;
    if (!loud && own && !this.hit(h + 4, foe)) {
      if (own & 1 && !at[h + 5] && !at[h + 6] && !this.hit(h + 5, foe)) out.push(move(h + 4, h + 6));
      if (own & 2 && !at[h + 3] && !at[h + 2] && !at[h + 1] && !this.hit(h + 3, foe)) out.push(move(h + 4, h + 2));
    }
    return out;
  }
  /** Does one of the `tries` and tells what was taken. The king may be open to attack afterwards: look at `check` of who moved. */
  go(m: Move): number {
    const { at, turn } = this, k = turn ? -1 : 1, a = from(m), b = to(m), p = at[a] * k;
    let took = at[b];
    this.set(a, 0);
    if (p === PAWN && b === this.over) { took = at[b - 8 * k]; this.set(b - 8 * k, 0); }
    this.set(b, (turns(m) || p) * k);
    if (p === KING && Math.abs(a - b) === 2) { const long = b < a; this.set(long ? b - 2 : b + 1, 0); this.set(long ? b + 1 : b - 1, ROOK * k); }
    this.over = p === PAWN && Math.abs(a - b) === 16 && [b - 1, b + 1].some((x) => row(x) === row(b) && at[x] === -PAWN * k) ? (a + b) >> 1 : -1;
    this.rights &= KEEPS[a] & KEEPS[b];
    this.quiet = took || p === PAWN ? 0 : this.quiet + 1;
    if (turn) this.count++;
    this.turn = (turn ^ 1) as Side;
    return took;
  }
}

/** The same position for the third time is a draw: what stands where, whose move it is and what they may do, not how long it took. */
const same = (text: string): string => { const t = text.split(' '); return [...t.slice(0, 4), ...t.slice(6)].join(' '); };

/** What is wrong with a board, or ''. All the rest counts on this: a king each, no pawn at an end, and nobody who could take a king. */
export function wrong(b: Board): string {
  for (const k of [KING, -KING]) if (b.at.filter((p) => p === k).length !== 1) return 'needs exactly one K and one k';
  for (let s = 0; s < 64; s++) if (Math.abs(b.at[s]) === PAWN && (row(s) === 0 || row(s) === 7)) return 'has a pawn in the first or the last row';
  return b.check((b.turn ^ 1) as Side) ? 'lets the side to move take the king' : '';
}

/** A game as it is played. */
export class Game {
  board: Board;
  private known: Move[] | null = null;
  constructor(readonly s: State) { this.board = Board.read(s.now); }
  static start(text = HOUSE.setup): Game { const g = new Game({ now: Board.read(text).write(), past: [], moves: [], end: null }); g.settle(); return g; }
  get turn(): Side { return this.board.turn; }
  get checked(): boolean { return this.board.check(); }
  /** What the side to move may do. */
  moves(at = -1): Move[] {
    if (this.s.end) return [];
    const b = this.board, t = new Board();
    this.known ??= b.tries().filter((m) => { t.copy(b).go(m); return !t.check(b.turn); });
    return at < 0 ? this.known : this.known.filter((m) => from(m) === at);
  }
  /** Moves. False, and nothing changes, where it is not allowed. */
  act(side: number, m: Move): boolean {
    if (this.s.end || side !== this.turn || !this.moves().includes(m)) return false;
    const b = this.board;
    this.s.past.push(this.s.now);
    this.s.moves.push(m);
    b.go(m);
    if (b.check()) b.checks[side]++;
    this.settle();
    return true;
  }
  /** For a mod: puts a piece on a square, or takes one away with 0. Kings stay out of it. False where that would make no sense. */
  put(s: number, p: number): boolean {
    if (this.s.end || !(Math.abs(p) < KING) || Math.abs(this.board.at[s]) === KING) return false;
    const b = new Board().copy(this.board);
    b.set(s, p);
    if (wrong(b)) return false;
    // Reading it anew finds out who can still castle.
    this.board = Board.read(b.write());
    this.settle();
    return true;
  }
  /** Works out anew what may be done, and whether it is over. Also for a mod that has changed the board. */
  settle(): void {
    const b = this.board, s = this.s;
    this.known = null;
    // A pawn can only be taken in passing if that leaves the king safe. Else two positions would look different that are not.
    if (b.over >= 0 && !this.moves().some((m) => to(m) === b.over && Math.abs(b.at[from(m)]) === PAWN)) b.over = -1;
    s.now = b.write();
    s.end = this.over();
  }
  private over(): End | null {
    const b = this.board, foe = (b.turn ^ 1) as Side, now = same(this.s.now);
    if (HOUSE.hill) for (const w of [foe, b.turn]) if (HILL.includes(b.kings[w])) return { why: 'hill', won: w };
    if (!this.moves().length) return b.check() ? { why: 'mate', won: foe } : { why: 'stuck', won: -1 };
    if (HOUSE.checks) for (const w of [foe, b.turn]) if (b.checks[w] >= HOUSE.checks) return { why: 'checks', won: w };
    if (!HOUSE.hill && !HOUSE.checks && bare(b)) return { why: 'bare', won: -1 };
    if (1 + this.s.past.filter((p) => same(p) === now).length >= HOUSE.repeat) return { why: 'repeat', won: -1 };
    return b.quiet >= HOUSE.fifty * 2 ? { why: 'fifty', won: -1 } : null;
  }
  /** A move that may be done now as it is written down: Nf3, exd5, O-O, e8=Q#. */
  note(m: Move): string {
    const b = this.board, p = Math.abs(b.at[from(m)]), a = from(m), z = to(m);
    let t: string;
    if (p === KING && Math.abs(a - z) === 2) t = z > a ? 'O-O' : 'O-O-O';
    else {
      const takes = b.at[z] !== 0 || (p === PAWN && file(a) !== file(z));
      const twins = p === PAWN ? [] : this.moves().filter((x) => to(x) === z && from(x) !== a && Math.abs(b.at[from(x)]) === p).map(from);
      const who = p === PAWN ? (takes ? name(a)[0] : '') : LETTERS[p] + (!twins.length ? '' : twins.every((x) => file(x) !== file(a)) ? name(a)[0] : twins.every((x) => row(x) !== row(a)) ? name(a)[1] : name(a));
      t = who + (takes ? 'x' : '') + name(z) + (turns(m) ? `=${LETTERS[turns(m)]}` : '');
    }
    const g = new Game({ now: this.s.now, past: [], moves: [], end: null });
    g.board.go(m);
    return g.board.check() ? t + (new Game({ now: g.board.write(), past: [], moves: [], end: null }).moves().length ? '+' : '#') : t;
  }
}
/** Neither side has enough left to mate, whatever the other does. */
export function bare(b: Board): boolean {
  let small = 0; const shades = new Set<number>();
  for (let s = 0; s < 64; s++) {
    const p = Math.abs(b.at[s]);
    if (!p || p === KING) continue;
    if (p === KNIGHT) small++; else if (p === BISHOP) { small++; shades.add((file(s) + row(s)) % 2); } else return false;
    if (p === KNIGHT) shades.add(2 + small);
  }
  return small < 2 || (shades.size === 1 && !shades.has(3));
}
