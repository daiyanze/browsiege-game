// Board games for two: what such a game says about itself, and a match of it. Knows no page and no game, so that the tests, the
// computer player in its worker and `bun run auto` use the same. The page around it is page.ts. How to make one is in README.md.

/** 0 moves first and sits at the bottom of the board, 1 at the top. */
export type Side = 0 | 1;
/** `winner` is -1 for a draw. `why` is a name for which the game's words have a line. */
export interface End { winner: Side | -1; why: string }

/**
 * A board with its pieces, which can be moved on. A cell is a number: row * columns + column, and row 0 is at the top, where side 1
 * sits. A move is a whole number of the game's own making, so that two moves from the same cell to the same cell can be different.
 */
export interface Position {
  /** Whose move it is. */
  readonly turn: Side;
  /** All moves so far. */
  readonly log: readonly number[];
  readonly end: End | null;
  /** All moves that are allowed now. None after the end. */
  moves(): number[];
  /** Does one of them. */
  play(move: number): void;
  /** What lies there: 0 for nothing, more than that for a piece of side 0, less for one of side 1. */
  at(cell: number): number;
  /** The cell of a king that is in check, or -1. */
  checked?(): number;
  /** The cells that won it, such as five in a row, which light up. */
  row?(): number[];
  /** Empty cells where one may not go though one would think so, with a name for which the game's words have a line in `whys`. They get a cross. */
  barred?(): { cell: number; why: string }[];
  /** Puts something there or takes it away, for the rules of a mod. Not a move: whoever has the turn keeps it, and `end` is found anew. False if that cannot be. */
  set?(cell: number, code: number): boolean;
}
export interface BoardGame<P extends Position = Position> {
  /** Its folder in games/. */
  id: string;
  /** A mod may have changed them before the page begins, never later. */
  cols: number; rows: number;
  /** Other rules or another beginning, if there are any. The first is the usual one. */
  variants?: readonly string[];
  /** Whether there is a computer better than the hard one, which `think` then knows as level 3. */
  expert?: boolean;
  start(variant?: string): P;
  /** The cell where the piece stands that a move is about, or -1 for one that is put on the board from outside. */
  from(move: number): number;
  to(move: number): number;
  /**
   * What the computer does. `level` is 0, 1 or 2, with `expert` also 3, and 2 is also who gives hints. It counts how much it has looked at and never looks at the clock, so
   * that the same question always has the same answer. `share`, from 0 to 1, is how much of its usual work it may do: less where it has to
   * think on the page itself.
   */
  think(p: P, level: number, seed: number, share: number): number;
  /** How far a side is ahead, in the smallest pieces. The computer agrees to a draw where it is not. Without it nobody offers one. */
  ahead?(p: P, side: Side): number;
}

/** What a mod has put on the board stands among the moves, as numbers below nought. */
const EDIT = 64;
export const edited = (cell: number, code: number): number => -1 - (cell * EDIT + code + EDIT / 2);
/** Everything that has happened, done once more on a new board. */
export function replay<P extends Position>(game: BoardGame<P>, variant: string | undefined, log: readonly number[]): P {
  const p = game.start(variant);
  for (const m of log) if (m >= 0) p.play(m); else { const e = -1 - m; p.set?.(Math.floor(e / EDIT), (e % EDIT) - EDIT / 2); }
  return p;
}
/** What the computer is asked: a position as the way there, how good it is, and its luck. */
export interface Question { variant: string | undefined; log: number[]; level: number; seed: number }
/** The move it makes, after `share` of its usual work. */
export const answer = <P extends Position>(game: BoardGame<P>, q: Question, share: number): number => game.think(replay(game, q.variant, q.log), q.level, q.seed, share);

export type Act = { do: 'move'; m: number } | { do: 'give' } | { do: 'back' } | { do: 'draw' } | { do: 'yes' } | { do: 'no' };
export interface MatchState {
  variant: string;
  /** Moves, and what a mod has changed between them. */
  log: number[];
  /** What somebody has asked the other one for: to take a move back, or for a draw. */
  asked: { what: 'back' | 'draw'; by: Side } | null;
  /** How it ended without a move: somebody gave up, or both agreed. */
  given: End | null;
  /** How long the log was when somebody last said no, so that nobody is asked again and again. */
  no: number;
}
/** One match. Whatever is done to it goes through `act`, so that every device does the same. */
export class Match<P extends Position = Position> {
  p: P;
  s: MatchState;
  constructor(readonly game: BoardGame<P>, variant = game.variants?.[0] ?? '') {
    this.s = { variant, log: [], asked: null, given: null, no: -1 };
    this.p = game.start(variant);
  }
  /** Goes on from what was kept. Throws if that is no match of this game. */
  static from<P extends Position>(game: BoardGame<P>, s: MatchState): Match<P> { const m = new Match(game, s.variant); m.load(s); return m; }
  load(s: MatchState): void { this.s = structuredClone(s); this.p = replay(this.game, s.variant, s.log); }
  get end(): End | null { return this.s.given ?? this.p.end; }
  /** Who has to do something: to move, or to answer. -1 after the end. */
  get mover(): Side | -1 { const { asked } = this.s; return this.end ? -1 : asked ? ((1 - asked.by) as Side) : this.p.turn; }
  /** How many moves were made. */
  get count(): number { return this.s.log.reduce((n, m) => n + +(m >= 0), 0); }
  /** How many moves have to go so that this side can move again and has one less behind it. 0 if it has made none. */
  least(side: Side): number { const n = this.p.turn === side ? 2 : 1; return this.count >= n ? n : 0; }
  /** Whether this side may ask for that now. */
  may(what: 'back' | 'draw', side: Side): boolean {
    if (this.end || this.s.asked || this.p.turn !== side || this.s.no === this.s.log.length) return false;
    return what === 'back' ? this.least(side) > 0 : !!this.game.ahead;
  }
  act(side: number, a: Act): boolean {
    const { s } = this;
    if (side !== this.mover) return false;
    if (s.asked) {
      if (a.do !== 'yes' && a.do !== 'no') return false;
      const { what, by } = s.asked;
      s.asked = null;
      if (a.do === 'no') s.no = s.log.length; else if (what === 'draw') s.given = { winner: -1, why: 'agreed' }; else this.back(this.least(by));
      return true;
    }
    if (a.do === 'move') {
      if (!this.p.moves().includes(a.m)) return false;
      this.p.play(a.m); s.log.push(a.m);
      return true;
    }
    if (a.do === 'give') { s.given = { winner: (1 - side) as Side, why: 'gave' }; return true; }
    if ((a.do !== 'back' && a.do !== 'draw') || !this.may(a.do, side as Side)) return false;
    s.asked = { what: a.do, by: side as Side };
    return true;
  }
  /** Takes back so many moves, without asking anybody. */
  back(n: number): void {
    const { s } = this;
    while (n > 0 && s.log.length) if (s.log.pop()! >= 0) n--;
    s.given = s.asked = null;
    this.p = replay(this.game, s.variant, s.log);
  }
  /** For the rules of a mod. */
  put(cell: number, code: number): boolean {
    if (this.end || !this.p.set?.(cell, code)) return false;
    this.s.log.push(edited(cell, code));
    return true;
  }
  /** What the computer answers when it is asked for something. */
  answer(side: Side): Act { const { asked } = this.s; return { do: asked?.what === 'back' || (this.count >= 20 && this.game.ahead!(this.p, side) <= 0) ? 'yes' : 'no' }; }
}
