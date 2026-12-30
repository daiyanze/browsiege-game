// No-limit Texas hold'em for a table that plays until one has everything. Nothing here knows about the page.
import { Rng } from '../../../shared/engine';
import { score, type Card } from './hand';

/** What may be changed to make a game longer or shorter. */
export const HOUSE = {
  seats: 6,
  /** What everybody starts with. */
  stack: 2000,
  /** Hands until the blinds go up. */
  every: 8,
  /** The big blind of each level. The small one is half of it. After the last it doubles every time. */
  blinds: [20, 40, 60, 100, 160, 240, 400, 600, 1000, 1600],
};
export const bigBlind = (hand: number): number => {
  const n = Math.floor((hand - 1) / HOUSE.every), b = HOUSE.blinds;
  return n < b.length ? b[n] : b[b.length - 1] * 2 ** (n - b.length + 1);
};

/** `call` is also a check when there is nothing to call. `to` is the whole bet of this street. */
export type Act = { do: 'fold' } | { do: 'call' } | { do: 'raise'; to: number };
export type Word = 'small' | 'big' | 'fold' | 'check' | 'call' | 'bet' | 'raise';
export interface Said { seat: number; act: Word; street: number; /** The bet of this street afterwards. */ to: number; /** What went in. */ paid: number; /** With the last of it. */ all: boolean }
/** What a table has seen of somebody. */
export interface Seen { hands: number; /** Came in without having to. */ came: number; raised: number; /** After the flop: bets and raises, calls, and folds. */ bets: number; calls: number; folds: number }
export interface Pot { amount: number; seats: number[]; won: number[]; score: number }
export interface State {
  seed: number;
  hand: number;
  button: number;
  big: number;
  stacks: number[];
  /** Before this hand. */
  before: number[];
  hole: Card[][];
  board: Card[];
  deck: Card[];
  /** 0 before the flop, then flop, turn, river. */
  street: number;
  /** In front of everybody in this street, and in the whole hand. */
  bets: number[];
  put: number[];
  folded: boolean[];
  /** How high the bet was when somebody last acted in this street. -1 is not yet. */
  faced: number[];
  /** By how much one has to raise at least. */
  step: number;
  /** Whose decision it is. -1: `next` goes on. */
  ask: number;
  /** Both hands are turned up as soon as nobody can bet any more. */
  open: boolean;
  log: Said[];
  /** Set when the hand is over. */
  end: { pots: Pot[]; /** Whether cards had to be shown. */ shown: boolean; /** What came back because nobody called it. */ out: number[] } | null;
  seen: Seen[];
  /** Who has lost everything, the first to go first. */
  gone: number[];
}

const none = <T>(v: T) => Array.from({ length: HOUSE.seats }, () => v);
export class Game {
  constructor(public s: State) {}

  static start(seed: number): Game {
    const g = new Game({
      seed, hand: 0, button: new Rng(seed ^ 0x5bd1e995).int(HOUSE.seats), big: 0, stacks: none(HOUSE.stack), before: none(0), hole: [], board: [], deck: [], street: 0, bets: none(0), put: none(0),
      folded: none(false), faced: none(-1), step: 0, ask: -1, open: false, log: [], end: null, seen: Array.from({ length: HOUSE.seats }, () => ({ hands: 0, came: 0, raised: 0, bets: 0, calls: 0, folds: 0 })), gone: [],
    });
    g.deal();
    return g;
  }
  /** Who still plays in this tournament. */
  get left(): number[] { return this.s.stacks.map((_, p) => p).filter((p) => !this.s.gone.includes(p)); }
  /** Who still has cards in this hand. */
  get live(): number[] { return this.left.filter((p) => !this.s.folded[p]); }
  get over(): boolean { return this.left.length === 1; }
  private after(p: number, ok: (p: number) => boolean): number { for (let i = 1; i <= HOUSE.seats; i++) { const q = (p + i) % HOUSE.seats; if (ok(q)) return q; } return -1; }

  /** The next hand. `cards` are the top of the deck, for tests: two for every seat, then the board. */
  deal(cards: Card[] = []): void {
    const s = this.s, inside = (p: number) => !s.gone.includes(p);
    s.hand++;
    const rng = new Rng((s.seed ^ Math.imul(s.hand, 0x9e3779b1)) | 0);
    s.deck = [...cards, ...rng.shuffle(Array.from({ length: 52 }, (_, i) => i).filter((c) => !cards.includes(c)))];
    s.button = this.after(s.button, inside);
    s.big = bigBlind(s.hand);
    s.before = [...s.stacks];
    s.hole = Array.from({ length: HOUSE.seats }, (_, p) => { const two = s.deck.splice(0, 2); return inside(p) ? two : []; });
    Object.assign(s, { board: [], street: 0, bets: none(0), put: none(0), folded: none(false).map((_, p) => !inside(p)), faced: none(-1), step: s.big, open: false, log: [], end: null });
    for (const p of this.left) s.seen[p].hands++;
    // With two left, the button is the small blind and speaks first.
    const small = this.left.length === 2 ? s.button : this.after(s.button, inside), big = this.after(small, inside);
    this.pay(small, Math.min(s.stacks[small], s.big / 2), 'small');
    this.pay(big, Math.min(s.stacks[big], s.big), 'big');
    this.turn(big);
  }
  private pay(p: number, n: number, act: Word): void {
    const s = this.s;
    s.stacks[p] -= n; s.bets[p] += n; s.put[p] += n;
    s.log.push({ seat: p, act, street: s.street, to: s.bets[p], paid: n, all: s.stacks[p] === 0 && act !== 'fold' && act !== 'check' });
  }
  /** The bet to be met. A big blind that could not be paid in full still has to be met in full. */
  get high(): number { const s = this.s; return Math.max(...s.bets, s.street === 0 && !s.end ? s.big : 0); }

  /** What the one who is asked may do. `least` and `most` are whole bets, both 0 when no raise is allowed. */
  can(p = this.s.ask): { call: number; least: number; most: number } {
    const s = this.s, high = this.high, call = Math.min(high - s.bets[p], s.stacks[p]), most = s.bets[p] + s.stacks[p];
    // A raise that is less than a whole one does not let those raise again who have already spoken.
    const again = s.faced[p] < 0 || high - s.faced[p] >= s.step;
    const worth = this.live.some((q) => q !== p && s.stacks[q] > 0);
    return most > high && again && worth ? { call, least: Math.min(most, high + s.step), most } : { call, least: 0, most: 0 };
  }
  act(p: number, a: Act): boolean {
    const s = this.s;
    if (s.ask !== p || s.end) return false;
    const { call, least, most } = this.can(p), high = this.high, seen = s.seen[p];
    if (a.do === 'fold') {
      s.folded[p] = true;
      if (s.street) seen.folds++;
      this.pay(p, 0, 'fold');
    } else if (a.do === 'call') {
      if (call) { if (s.street) seen.calls++; else this.came(p); }
      this.pay(p, call, call ? 'call' : 'check');
    } else {
      if (!most || !(a.to >= least && a.to <= most) || a.to !== Math.floor(a.to)) return false;
      if (s.street) seen.bets++; else { if (!s.log.some((e) => e.seat === p && e.act === 'raise')) seen.raised++; this.came(p); }
      const was = Math.max(...s.bets);
      this.pay(p, a.to - s.bets[p], was || !s.street ? 'raise' : 'bet');
      s.step = Math.max(s.step, a.to - high);
    }
    s.faced[p] = this.high;
    this.turn(p);
    return true;
  }
  /** Once in a hand. */
  private came(p: number): void { if (!this.s.log.some((e) => e.seat === p && (e.act === 'call' || e.act === 'raise'))) this.s.seen[p].came++; }
  /** Who speaks after `p`, if anybody has to. */
  private turn(p: number): void {
    const s = this.s, high = this.high;
    const others = (q: number) => this.live.some((r) => r !== q && s.stacks[r] > 0);
    s.ask = this.live.length < 2 ? -1 : this.after(p, (q) => !s.folded[q] && s.stacks[q] > 0 && (s.bets[q] < high ? Math.max(...this.live.filter((r) => r !== q).map((r) => s.bets[r])) > s.bets[q] || others(q) : s.faced[q] < 0 && others(q)));
  }

  /** When nobody is asked: the bets go to the middle, and the next cards or the end follow. */
  next(): void {
    const s = this.s;
    if (s.ask >= 0 || s.end) return;
    // What nobody has met goes back.
    const most = s.put.indexOf(Math.max(...s.put)), second = Math.max(...s.put.filter((_, p) => p !== most));
    const back = s.put[most] - second;
    if (back > 0) { s.stacks[most] += back; s.put[most] -= back; s.bets[most] -= back; }
    s.bets.fill(0);
    if (this.live.length < 2 || s.street === 3) return this.finish();
    s.open = this.live.filter((p) => s.stacks[p] > 0).length < 2;
    s.street++;
    s.board.push(...s.deck.splice(0, s.street === 1 ? 3 : 1));
    s.faced.fill(-1);
    s.step = s.big;
    this.turn(s.button);
  }
  private finish(): void {
    const s = this.s, live = this.live, shown = live.length > 1;
    const value = s.hole.map((h, p) => (live.includes(p) && shown ? score([...h, ...s.board]) : 0));
    const pots: Pot[] = [];
    let from = 0;
    for (const to of [...new Set(live.map((p) => s.put[p]))].sort((a, b) => a - b)) {
      const amount = s.put.reduce((n, x) => n + Math.max(0, Math.min(x, to) - from), 0);
      const seats = live.filter((p) => s.put[p] >= to), best = Math.max(...seats.map((p) => value[p]));
      from = to;
      if (amount) pots.push({ amount, seats, won: seats.filter((p) => value[p] === best), score: best });
    }
    for (const pot of pots) {
      // What cannot be shared goes to the first after the button.
      const order = [...pot.won].sort((a, b) => (a - s.button + HOUSE.seats - 1) % HOUSE.seats - (b - s.button + HOUSE.seats - 1) % HOUSE.seats), each = Math.floor(pot.amount / order.length);
      order.forEach((p, i) => { s.stacks[p] += each + (i < pot.amount - each * order.length ? 1 : 0); });
    }
    // Of those who lose the last of it together, whoever had more is placed better.
    const out = this.left.filter((p) => !s.stacks[p]).sort((a, b) => s.before[a] - s.before[b]);
    s.gone.push(...out);
    s.open = shown;
    s.end = { pots, shown, out };
  }
  /** 1 is the winner. 0 while still playing. */
  place(p: number): number { const at = this.s.gone.indexOf(p); return at >= 0 ? HOUSE.seats - at : this.over ? 1 : 0; }
}

/** What one seat may know. The computer players get nothing else, and over a network nothing else may be sent. */
export interface View extends Omit<State, 'seed' | 'deck' | 'hole'> { me: number; hole: Card[]; /** The hands that are turned up. */ shown: (Card[] | null)[]; high: number; can: { call: number; least: number; most: number }; seats: number[] }
export function view(g: Game, me: number): View {
  const { seed: _seed, deck: _deck, hole, ...rest } = g.s;
  return { ...structuredClone(rest), me, hole: [...hole[me]], shown: hole.map((h, p) => (g.s.open && g.live.includes(p) ? [...h] : null)), high: g.high, can: g.can(me), seats: g.left };
}
