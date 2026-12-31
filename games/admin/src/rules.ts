// The rules, on their own: dealing, bidding, what goes together, what beats what, the score. No clock, no screen.
// The state is plain data and chance comes only from the seed, so a hand can be saved, replayed and sent to others.
import { Rng } from '../../../shared/engine';

/** 0 to 51: rank times four plus suit, ranks 3, 4 ... K, A, 2, suits hearts, diamonds, spades, clubs. 52 is the grey joker, 53 the one in colour. */
export type Card = number;
export const RANKS = ['3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K', 'A', '2', 'joker', 'JOKER'] as const;
export const [ACE, TWO, GREY, COLOUR] = [11, 12, 13, 14];
export const rank = (c: Card) => (c < 52 ? c >> 2 : c - 39);
export const suit = (c: Card) => c & 3;

/** What the rules leave open or what may still change. */
export const HOUSE = {
  /** Fewest cards in a run, pairs in a double run, and threes in a plane. */
  run: 5, runs: 3, plane: 2,
  /** The highest bid. It ends the bidding at once. */
  most: 3,
  hand: 17, kitty: 3,
};

export type Kind = 'single' | 'pair' | 'three' | 'three1' | 'three2' | 'run' | 'runs' | 'plane' | 'plane1' | 'plane2' | 'four1' | 'four2' | 'bomb' | 'rocket';
/** `high` is compared within a kind and a number of cards. */
export interface Combo { kind: Kind; high: number; n: number }

const counts = (cards: readonly Card[]): number[] => { const n = new Array<number>(15).fill(0); for (const c of cards) n[rank(c)]++; return n; };
/** Everything these cards can be. Nearly always one thing or none, but 3 3 3 4 4 4 5 5 5 6 6 6 is a plane of four and one of three with its cards. */
export function readings(cards: readonly Card[]): Combo[] {
  const n = cards.length, by = counts(cards), out: Combo[] = [];
  const used = by.flatMap((k, r) => (k ? [r] : [])), low = used[0], high = used[used.length - 1], row = high - low + 1 === used.length && high <= ACE;
  const all = (k: number) => used.every((r) => by[r] === k), add = (kind: Kind, h = high) => { out.push({ kind, high: h, n }); };
  if (!n) return out;
  if (n === 1) add('single');
  if (n === 2 && by[GREY] && by[COLOUR]) add('rocket');
  if (n === 2 && all(2)) add('pair');
  if (n === 4 && all(4)) add('bomb');
  if (row && all(1) && n >= HOUSE.run) add('run');
  if (row && all(2) && n / 2 >= HOUSE.runs) add('runs');
  // Threes in a row, one or more, bare, with a card each, or with a pair each. What goes with them is of other ranks.
  for (const w of [0, 1, 2]) {
    const m = n / (3 + w);
    if (!Number.isInteger(m)) continue;
    for (let a = TWO; a >= 0; a--) {
      if (a + m - 1 > (m > 1 ? ACE : TWO)) continue;
      let ok = true;
      for (let r = a; r < a + m; r++) ok &&= by[r] === 3;
      if (!ok) continue;
      const rest = used.filter((r) => r < a || r >= a + m);
      if (w === 1 && by[GREY] && by[COLOUR]) continue;
      if (w === 2 && rest.some((r) => by[r] !== 2)) continue;
      add(((m > 1 ? ['plane', 'plane1', 'plane2'] : ['three', 'three1', 'three2']) as Kind[])[w], a + m - 1);
      break;
    }
  }
  const four = used.find((r) => by[r] === 4);
  if (four !== undefined) {
    if (n === 6 && !(by[GREY] && by[COLOUR])) add('four1', four);
    if (n === 8 && used.length === 3 && used.every((r) => r === four || by[r] === 2)) add('four2', four);
  }
  return out;
}
export function beats(a: Combo, b: Combo): boolean {
  if (b.kind === 'rocket') return false;
  if (a.kind === 'rocket') return true;
  if (a.kind === b.kind) return a.n === b.n && a.high > b.high;
  return a.kind === 'bomb';
}
/** What these cards are when laid upon `on`, or when they lead. Null when that is not allowed. */
export function read(cards: readonly Card[], on: Combo | null = null): Combo | null { return readings(cards).find((c) => !on || beats(c, on)) ?? null; }

/** What to give along with threes and fours: loose and low cards first, twos and jokers last. */
function wings(by: Card[][], body: (r: number) => boolean, many: number, size: number): Card[] | null {
  const from = by.map((g, r) => ({ g, r })).filter(({ g, r }) => g.length >= size && !body(r) && (size === 1 || r <= TWO)).sort((a, b) => +(a.r >= TWO) - +(b.r >= TWO) || a.g.length - b.g.length || a.r - b.r);
  const out: Card[] = [];
  let left = many;
  for (const { g, r } of from) {
    if (r === COLOUR && out.some((c) => rank(c) === GREY)) continue;
    for (let i = 0; i + size <= g.length && left > 0 && (size === 1 || i === 0); i += size) { out.push(...g.slice(i, i + size)); left--; }
  }
  return left ? null : out;
}
/** Every combination in a hand, without telling suits apart, each with the cards it can best do without. */
export function combos(hand: readonly Card[]): Card[][] {
  const by: Card[][] = RANKS.map(() => []), out: Card[][] = [];
  for (const c of hand) by[rank(c)].push(c);
  const give = (body: Card[], a: number, b: number, many: number) => { for (const size of [1, 2]) { const w = wings(by, (r) => r >= a && r <= b, many, size); if (w) out.push([...body, ...w]); } };
  by.forEach((g, r) => {
    for (let n = 1; n <= g.length; n++) out.push(g.slice(0, n));
    if (g.length >= 3) give(g.slice(0, 3), r, r, 1);
    if (g.length === 4) give(g, r, r, 2);
  });
  if (by[GREY].length && by[COLOUR].length) out.push([by[GREY][0], by[COLOUR][0]]);
  for (const [w, least] of [[1, HOUSE.run], [2, HOUSE.runs], [3, HOUSE.plane]]) for (let a = 0; a <= ACE; a++) {
    const row: Card[] = [];
    for (let b = a; b <= ACE && by[b].length >= w; b++) {
      row.push(...by[b].slice(0, w));
      if (b - a + 1 < least) continue;
      out.push([...row]);
      if (w === 3) give(row, a, b, b - a + 1);
    }
  }
  return out;
}

export type Phase = 'bid' | 'play' | 'over';
export type Act = { do: 'no' } | { do: 'bid'; n: number } | { do: 'play'; cards: Card[] };
/** `again`: nobody wanted to be the admin, so there is a new deal. `admin`: somebody is, and takes the kitty. `lead`: the others passed. */
export interface Said { seat: number; act: Act['do'] | 'again' | 'admin' | 'lead'; phase: Phase; cards?: Card[]; n?: number }
export interface State {
  seed: number;
  hands: Card[][];
  kitty: Card[];
  phase: Phase;
  /** Whose decision it is. */
  ask: number;
  /** Who bids first. */
  first: number;
  bids: (number | null)[];
  /** The highest bid, and what the hand is worth before doubling. */
  bid: number;
  admin: number;
  top: { seat: number; cards: Card[]; as: Combo } | null;
  passes: number;
  /** How often it has doubled so far, as a factor. */
  times: number;
  played: Card[];
  /** How often each has laid cards. */
  laid: number[];
  log: Said[];
  end: { admin: boolean; spring: boolean; points: number[]; winner: number } | null;
}

export const SEATS = [0, 1, 2];
export class Game {
  /** Only thought of by a computer player. */
  trial = false;
  constructor(public s: State) {}

  /** `first` bids first. Without it, chance decides. */
  static deal(seed: number, first = -1): Game {
    const rng = new Rng(seed), at = Math.floor(rng.next() * 3), deck = rng.shuffle(Array.from({ length: 54 }, (_, i) => i)), H = HOUSE.hand;
    return Game.of(SEATS.map((p) => deck.slice(p * H, p * H + H).sort((a, b) => b - a)), deck.slice(3 * H), first >= 0 ? first : at, seed);
  }
  static of(hands: Card[][], kitty: Card[], first = 0, seed = 0): Game {
    return new Game({ seed, hands: hands.map((h) => [...h]), kitty: [...kitty], phase: 'bid', ask: first, first, bids: [null, null, null], bid: 0, admin: -1, top: null, passes: 0, times: 1, played: [], laid: [0, 0, 0], log: [], end: null });
  }

  /** What can be bid now. */
  bids(): number[] { return Array.from({ length: HOUSE.most - this.s.bid }, (_, i) => this.s.bid + 1 + i); }
  /** Whether cards may be laid now, and as what. */
  fits(cards: readonly Card[]): Combo | null { return read(cards, this.s.top?.as ?? null); }
  /** What can be laid now by whoever is asked. */
  moves(): Card[][] { return combos(this.s.hands[this.s.ask]).filter((c) => this.fits(c)); }
  friends(a: number, b: number): boolean { return a === b || (this.s.admin >= 0 && a !== this.s.admin && b !== this.s.admin); }

  /** Does what `seat` wants. False when that is not allowed, and then nothing changes. */
  act(seat: number, a: Act): boolean {
    const s = this.s;
    if (seat !== s.ask || s.phase === 'over') return false;
    if (s.phase === 'bid') {
      if (a.do === 'play' || (a.do === 'bid' && !this.bids().includes(a.n))) return false;
      const n = a.do === 'bid' ? a.n : 0;
      s.bids[seat] = n;
      s.log.push({ seat, act: a.do, phase: 'bid', ...(n && { n }) });
      if (n) { s.bid = n; s.admin = seat; }
      if (n < HOUSE.most && s.bids.includes(null)) { s.ask = (seat + 1) % 3; return true; }
      if (s.admin < 0) this.again(); else this.begin();
      return true;
    }
    if (a.do === 'no') {
      if (!s.top) return false;
      s.log.push({ seat, act: 'no', phase: 'play' });
      s.ask = (seat + 1) % 3;
      if (++s.passes === 2) { s.top = null; s.passes = 0; s.log.push({ seat: s.ask, act: 'lead', phase: 'play' }); }
      return true;
    }
    if (a.do !== 'play' || new Set(a.cards).size !== a.cards.length || !a.cards.every((c) => s.hands[seat].includes(c))) return false;
    const as = this.fits(a.cards);
    if (!as) return false;
    s.log.push({ seat, act: 'play', phase: 'play', cards: [...a.cards] });
    s.hands[seat] = s.hands[seat].filter((c) => !a.cards.includes(c));
    s.played.push(...a.cards);
    s.laid[seat]++;
    s.top = { seat, cards: [...a.cards], as };
    s.passes = 0;
    if (as.kind === 'bomb' || as.kind === 'rocket') s.times *= 2;
    if (s.hands[seat].length) s.ask = (seat + 1) % 3; else this.finish(seat);
    return true;
  }
  /** Nobody wants to: the cards are dealt anew, and the next one is asked first. */
  private again(): void {
    const s = this.s, next = Game.deal((Math.imul(s.seed + 1, 48271) ^ 0x5bd1e995) & 0x7fffffff, (s.first + 1) % 3).s;
    const log = [...s.log, { seat: next.first, act: 'again', phase: 'bid' } as Said];
    Object.assign(s, next, { log });
  }
  private begin(): void {
    const s = this.s;
    s.hands[s.admin] = [...s.hands[s.admin], ...s.kitty].sort((a, b) => b - a);
    s.phase = 'play';
    s.ask = s.admin;
    s.log.push({ seat: s.admin, act: 'admin', phase: 'play', n: s.bid });
  }
  private finish(winner: number): void {
    const s = this.s, admin = winner === s.admin;
    // The other side never got to play at all, or the admin only once.
    const spring = admin ? SEATS.every((p) => p === s.admin || !s.laid[p]) : s.laid[s.admin] === 1;
    if (spring) s.times *= 2;
    const each = s.bid * s.times * (admin ? 1 : -1);
    s.end = { admin, spring, winner, points: SEATS.map((p) => (p === s.admin ? 2 * each : -each)) };
    s.phase = 'over';
  }
}

/** What one seat may know. The computer players and, one day, the other devices get nothing else. */
export interface View {
  me: number; hand: Card[]; count: number[]; phase: Phase; first: number; bids: State['bids']; bid: number; admin: number;
  /** The three cards, empty while they lie face down. */
  kitty: Card[];
  top: State['top']; passes: number; played: Card[]; laid: number[]; times: number;
}
export function view(g: Game, me: number): View {
  const s = g.s;
  return { me, hand: s.hands[me], count: s.hands.map((h) => h.length), phase: s.phase, first: s.first, bids: s.bids, bid: s.bid, admin: s.phase === 'bid' ? -1 : s.admin, kitty: s.phase === 'bid' ? [] : s.kitty, top: s.top, passes: s.passes, played: s.played, laid: s.laid, times: s.times };
}
