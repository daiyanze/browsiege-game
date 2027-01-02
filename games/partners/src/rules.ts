// The rules, on their own: dealing, what beats what, the forks and hooks, the end. No clock, no screen.
// The state is plain data and chance comes only from the seed, so a hand can be saved, replayed and sent to others.
import { Rng } from '../../../shared/engine';

/** 0 to 51: rank times four plus suit. Ranks go 3, 4 ... K, A, 2. Suits: hearts, diamonds, spades, clubs. */
export type Card = number;
export const RANKS = ['3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K', 'A', '2'] as const;
export const [FOUR, TEN, ACE, TWO] = [1, 7, 11, 12];
export const rank = (c: Card) => c >> 2;
export const suit = (c: Card) => c & 3;
export const HEART3 = 0;
export const REDS = [TEN * 4, TEN * 4 + 1] as const;
export const isRed10 = (c: Card) => c === REDS[0] || c === REDS[1];

/** What the rules leave open or what may still change. */
export const HOUSE = {
  /** Fewest cards in a run, and fewest pairs in a double run. */
  run: 3, runs: 3,
  /** So many shuffles are made and the plainest is dealt. 1 is pure chance, in which half of all hands hold three of a kind. */
  shuffles: 5,
  /** Points for every opponent who is caught: who still holds cards when it is over. */
  each: 1,
  /** So many times that when the holder of both red tens is out before anybody else. */
  spring: 2,
};

export type Kind = 'single' | 'pair' | 'run' | 'runs' | 'bomb' | 'four' | 'reds';
export interface Combo { kind: Kind; /** Compared within a kind. */ high: number; n: number; blackTens?: boolean }
/** 4 4 A, above every other bomb of three. */
const TOP_BOMB = 99;

export function read(cards: readonly Card[]): Combo | null {
  const n = cards.length;
  if (!n) return null;
  if (n === 1) return { kind: 'single', high: rank(cards[0]), n };
  const r = cards.map(rank).sort((a, b) => a - b);
  const same = r[0] === r[n - 1];
  if (n === 2) {
    if (!same) return null;
    if (cards.every(isRed10)) return { kind: 'reds', high: 0, n };
    const c: Combo = { kind: 'pair', high: r[0], n };
    if (r[0] === TEN && !cards.some(isRed10)) c.blackTens = true;
    return c;
  }
  if (same) return n === 3 ? { kind: 'bomb', high: r[0], n } : n === 4 ? { kind: 'four', high: r[0], n } : null;
  if (n === 3 && r[0] === FOUR && r[1] === FOUR && r[2] === ACE) return { kind: 'bomb', high: TOP_BOMB, n };
  if (r[n - 1] === TWO) return null;
  if (n >= HOUSE.run && r.every((x, i) => !i || x === r[i - 1] + 1)) return { kind: 'run', high: r[n - 1], n };
  if (n % 2 === 0 && n / 2 >= HOUSE.runs && r.every((x, i) => x === r[0] + (i >> 1))) return { kind: 'runs', high: r[n - 1], n };
  return null;
}

export function beats(a: Combo, b: Combo): boolean {
  if (b.kind === 'reds') return !!a.blackTens;
  if (a.kind === 'reds') return true;
  if (a.kind === b.kind) return a.n === b.n && a.high > b.high;
  if (a.kind === 'four') return true;
  return a.kind === 'bomb' && b.kind !== 'runs' && b.kind !== 'four';
}

/** Every combination in a hand, without telling apart the same thing in other suits. Black tens go before red ones. */
export function combos(hand: readonly Card[]): Card[][] {
  const by: Card[][] = RANKS.map(() => []);
  for (const c of hand) by[rank(c)].push(c);
  for (const g of by) if (g.length > 1) g.sort((a, b) => suit(b) - suit(a));
  const out: Card[][] = [];
  by.forEach((g, r) => {
    for (let n = 1; n <= g.length; n++) out.push(g.slice(0, n));
    if (r === TEN) {
      const red = g.filter(isRed10);
      if (red.length && red.length < g.length) out.push([red[0]]);
      if (red.length === 2 && g.length > 2) out.push(red);
      if (red.length && g.length - red.length === 2) out.push([g[0], red[0]]);
    }
  });
  if (by[FOUR].length > 1 && by[ACE].length) out.push([by[FOUR][0], by[FOUR][1], by[ACE][0]]);
  for (const [w, least] of [[1, HOUSE.run], [2, HOUSE.runs]]) for (let a = 0; a <= ACE; a++) {
    const run: Card[] = [];
    for (let b = a; b <= ACE && by[b].length >= w; b++) { run.push(...by[b].slice(0, w)); if (b - a + 1 >= least) out.push([...run]); }
  }
  return out;
}

/** How lucky a hand looks: three and four of a kind, 4 4 A and long runs. Red tens do not count, so the teams stay pure chance. */
export function splendour(hand: readonly Card[]): number {
  const n = RANKS.map((_, r) => hand.filter((c) => rank(c) === r).length);
  let run = 0;
  let longest = 0;
  for (let r = 0; r <= ACE; r++) { run = n[r] ? run + 1 : 0; longest = Math.max(longest, run); }
  return n.reduce((v, k) => v + (k === 4 ? 5 : k === 3 ? 2 : 0), 0) + +(n[FOUR] > 1 && n[ACE] > 0) + Math.max(0, longest - 4);
}

export type Phase = 'show' | 'raise' | 'yield' | 'play' | 'fork' | 'hook' | 'over';
export type Act =
  | { do: 'no' }                     // not now: keep quiet, pass, let it be
  | { do: 'show' }                   // turn up the red tens
  | { do: 'call'; cards: Card[] }    // with a bomb in hand, make the holders turn them up
  | { do: 'raise' } | { do: 'yield' }
  | { do: 'play'; cards: Card[] }
  | { do: 'fork' } | { do: 'hook' };
export interface Said { seat: number; act: Act['do'] | 'lead'; phase: Phase; cards?: Card[] }
/** Whether everybody may know. Who could have shown, doubled or cut in and did not is nobody's business. */
export const isPublic = (e: Said) => e.act !== 'no' || e.phase === 'play';
/**
 * How the places of the red tens decide a hand.
 * classic: as it is played where the game comes from. They lose only third and fourth, or alone only as the very last. They have the better of it.
 * bounty:  the same, but who beats them gets so much more that in the long run nobody is ahead.
 * even:    their places added up: less than five wins, five is a draw, more loses. Alone, first wins, second is a draw, third and fourth lose.
 */
export const RULES = ['classic', 'bounty', 'even'] as const;
export type Rule = (typeof RULES)[number];

/** How a hand ended. Nobody has won a draw. */
export interface End {
  won: number[];
  /** Who was caught by the side that won. */
  caught: number[];
  gave: boolean; spring: boolean;
  /** By how much the points were doubled in all. */
  times: number;
  points: number[];
}
export interface State {
  seed: number;
  hands: Card[][];
  /** Who was dealt the red ten of hearts and of diamonds. Nobody may look here before they are out. */
  reds: [number, number];
  rule: Rule;
  phase: Phase;
  /** Whose decision it is. */
  ask: number;
  /** Seats still to be asked in this phase. */
  queue: number[];
  first: number;
  top: { seat: number; cards: Card[] } | null;
  passes: number;
  /** Who is out of cards, in order. */
  out: number[];
  open: boolean;
  times: number;
  /** The team that doubled first. */
  bold: number;
  called: { seat: number; cards: Card[] } | null;
  played: Card[];
  /** Which of the two red tens has been seen on the table. */
  seen: [boolean, boolean];
  /** How often one seat has beaten another. */
  beat: number[][];
  /** While one red ten has been seen: how often each seat let its holder's weak cards be, let strong ones be, beat weak ones, beat strong ones. */
  met: number[][];
  log: Said[];
  end: End | null;
}

const SEATS = [0, 1, 2, 3];
export class Game {
  /** Only thought of by a computer player. */
  trial = false;
  constructor(public s: State) {}

  /** `first` leads. Without it, whoever has the three of hearts. */
  static deal(seed: number, first = -1, rule: Rule = 'classic'): Game {
    const rng = new Rng(seed);
    let best: Card[][] = [];
    let least = Infinity;
    for (let n = 0; n < HOUSE.shuffles; n++) {
      const deck = rng.shuffle(Array.from({ length: 52 }, (_, i) => i));
      const hands = SEATS.map((p) => deck.slice(p * 13, p * 13 + 13));
      // Squared, so that one splendid hand weighs more than two fair ones. All seats count alike.
      const v = hands.reduce((sum, h) => sum + splendour(h) ** 2, 0);
      if (v < least) { least = v; best = hands; }
    }
    return Game.of(best.map((h) => h.sort((a, b) => b - a)), first, seed, rule);
  }
  static of(hands: Card[][], first = -1, seed = 0, rule: Rule = 'classic'): Game {
    const has = (c: Card) => hands.findIndex((h) => h.includes(c));
    const lead = first >= 0 ? first : has(HEART3);
    const g = new Game({
      seed, hands: hands.map((h) => [...h]), reds: [has(REDS[0]), has(REDS[1])], rule, phase: 'show', ask: 0, queue: [], first: lead, top: null, passes: 0, out: [],
      open: false, times: 1, bold: -1, called: null, played: [], seen: [false, false], beat: SEATS.map(() => [0, 0, 0, 0]), met: SEATS.map(() => [0, 0, 0, 0]), log: [], end: null,
    });
    g.askAll('show', SEATS.map((i) => (lead + i) % 4).filter((p) => g.canShow(p) || g.bombs(p).length));
    return g;
  }

  /** 1 for those with a red ten, 0 for the others. */
  team(p: number): number { return +(this.s.reds[0] === p || this.s.reds[1] === p); }
  get solo(): boolean { return this.s.reds[0] === this.s.reds[1]; }
  canShow(p: number): boolean { return this.team(p) === 1; }
  /** What somebody without a red ten could call with. */
  bombs(p: number): Card[][] { return this.team(p) ? [] : combos(this.s.hands[p]).filter((c) => { const k = read(c)!.kind; return k === 'bomb' || k === 'four'; }); }

  private askAll(phase: Phase, seats: number[]): void {
    this.s.phase = phase;
    this.s.queue = seats;
    this.nextAsked();
  }
  private nextAsked(): void {
    const s = this.s;
    if (s.queue.length) { s.ask = s.queue.shift()!; return; }
    if (s.phase === 'yield') { this.askRaise(); return; }
    s.phase = 'play';
    s.ask = s.first;
  }
  private askRaise(): void { this.askAll('raise', SEATS.map((i) => (this.s.first + i) % 4).filter((p) => this.team(p) !== this.s.bold)); }

  /** Whether cards may be laid now. */
  fits(cards: readonly Card[]): boolean {
    const c = read(cards);
    if (!c) return false;
    return !this.s.top || beats(c, read(this.s.top.cards)!);
  }
  /** What can be laid now by whoever is asked. */
  moves(): Card[][] { return combos(this.s.hands[this.s.ask]).filter((c) => this.fits(c)); }

  /** Does what `seat` wants. False when that is not allowed, and then nothing changes. */
  act(seat: number, a: Act): boolean {
    const s = this.s;
    if (seat !== s.ask || s.phase === 'over') return false;
    const say = (cards?: Card[]) => { s.log.push({ seat, act: a.do, phase: s.phase, ...(cards && { cards }) }); };
    switch (s.phase) {
      case 'show':
        if (a.do === 'no') { say(); this.nextAsked(); return true; }
        if (a.do === 'show' && this.canShow(seat)) { s.bold = 1; say(); }
        else if (a.do === 'call' && this.bombs(seat).some((b) => b.length === a.cards.length && rank(b[0]) === rank(a.cards[0])) && a.cards.every((c) => s.hands[seat].includes(c)) && ['bomb', 'four'].includes(read(a.cards)?.kind ?? '')) { s.bold = 0; s.called = { seat, cards: [...a.cards] }; say([...a.cards]); }
        else return false;
        s.open = true;
        s.times = 2;
        if (a.do === 'call' && this.solo) this.askAll('yield', [s.reds[0]]);
        else this.askRaise();
        return true;
      case 'yield':
        if (a.do === 'no') { say(); this.nextAsked(); return true; }
        if (a.do !== 'yield') return false;
        say();
        s.times = 1;
        this.finish(0, true);
        return true;
      case 'raise':
        if (a.do === 'no') { say(); this.nextAsked(); return true; }
        if (a.do !== 'raise') return false;
        say();
        s.times = 4;
        s.queue = [];
        this.nextAsked();
        return true;
      case 'play':
        if (a.do === 'no') {
          if (!s.top) return false;
          say();
          this.meet(seat, 0);
          s.passes++;
          this.turn(seat);
          return true;
        }
        if (a.do !== 'play' || !this.trial && (new Set(a.cards).size !== a.cards.length || !a.cards.every((c) => s.hands[seat].includes(c)) || !this.fits(a.cards))) return false;
        const last = !!s.top && read(s.top.cards)!.kind === 'reds';
        say([...a.cards]);
        this.lay(seat, a.cards);
        if (s.end) return true;
        // Black tens upon red tens are the last word: nobody is asked, and whoever laid them leads.
        if (last) { this.take(seat); return true; }
        if (a.cards.length === 1) {
          const other = this.holder(rank(a.cards[0]), 2, seat);
          if (other >= 0) { s.phase = 'fork'; s.ask = other; return true; }
        }
        this.turn(seat);
        return true;
      case 'fork':
      case 'hook': {
        const r = rank(s.top!.cards[0]);
        const by = s.top!.seat;
        if (a.do === 'no') {
          say();
          const forked = s.phase === 'hook';
          s.phase = 'play';
          if (forked) this.take(by); else this.turn(by);
          return true;
        }
        if (a.do !== s.phase) return false;
        const cards = s.hands[seat].filter((c) => rank(c) === r).sort((x, y) => suit(y) - suit(x)).slice(0, a.do === 'fork' ? 2 : 1);
        say(cards);
        this.lay(seat, cards);
        if (s.end) return true;
        const other = a.do === 'fork' ? this.holder(r, 1, seat) : -1;
        if (other >= 0) { s.phase = 'hook'; s.ask = other; } else { s.phase = 'play'; this.take(seat); }
        return true;
      }
    }
    return false;
  }
  /** Somebody else with at least `n` of a rank. */
  private holder(r: number, n: number, but: number): number {
    for (const p of SEATS) {
      if (p === but) continue;
      let have = 0;
      for (const c of this.s.hands[p]) if (rank(c) === r) have++;
      if (have >= n) return p;
    }
    return -1;
  }

  /** Everybody sees how the one whose side is known is treated. Once both are known there is nothing more to learn. */
  private meet(seat: number, how: 0 | 2): void {
    const { top, seen, reds, open, met } = this.s;
    if (open || seen[0] === seen[1] || top!.seat !== reds[seen[0] ? 0 : 1]) return;
    const c = read(top!.cards)!;
    met[seat][how + +!(c.n === 1 ? c.high < ACE - 1 : c.n === 2 && c.high < TEN)]++;
  }
  private lay(seat: number, cards: readonly Card[]): void {
    const s = this.s;
    if (s.top && s.top.seat !== seat) { s.beat[seat][s.top.seat]++; this.meet(seat, 2); }
    s.hands[seat] = s.hands[seat].filter((c) => !cards.includes(c));
    s.played.push(...cards);
    REDS.forEach((c, i) => { if (cards.includes(c)) s.seen[i] = true; });
    s.top = { seat, cards: [...cards] };
    s.passes = 0;
    if (s.hands[seat].length) return;
    s.out.push(seat);
    const t = this.team(seat);
    // Then all is decided: the others can only take the places that are left.
    if (SEATS.every((p) => this.team(p) !== t || !s.hands[p].length)) this.finish(t, false);
  }
  /** On to the next with cards, or a fresh start when nobody wanted to beat what lies there. */
  private turn(from: number): void {
    const s = this.s;
    const live = SEATS.filter((p) => s.hands[p].length && p !== s.top!.seat).length;
    if (s.passes >= live) { this.take(s.top!.seat); return; }
    let p = from;
    do p = (p + 1) % 4; while (!s.hands[p].length || p === s.top!.seat);
    s.ask = p;
  }
  /** `p` has won the round and leads. If they are out, the next with cards does. */
  private take(p: number): void {
    const s = this.s;
    while (!s.hands[p].length) p = (p + 1) % 4;
    s.top = null;
    s.passes = 0;
    s.ask = p;
    s.log.push({ seat: p, act: 'lead', phase: 'play' });
  }
  /** In which places the holders of the red tens went out, or will: whoever still has cards comes after the others. */
  places(): number[] {
    const { hands, out, reds } = this.s, order = [...out, ...SEATS.filter((p) => hands[p].length).sort((a, b) => this.team(a) - this.team(b))];
    return [...new Set(reds)].map((p) => order.indexOf(p) + 1).sort();
  }
  /** The order in which the players went out decides, see `Rule`. `done` is the side that is out of cards, so all places are known. */
  private finish(done: number, gave: boolean): void {
    const s = this.s, solo = this.solo, left = SEATS.filter((p) => this.team(p) !== done && s.hands[p].length);
    /** What each holder of a red ten gets from the others: above 0 they win, 0 is a draw. */
    const at = gave ? [4] : this.places(), last = at[at.length - 1] === 4, both = at[0] + at[1];
    let n: number;
    if (solo) n = at[0] === 1 ? 3 : s.rule === 'even' ? 2 - at[0] : last ? (s.rule === 'bounty' ? -4 : -1) : left.length;
    else if (s.rule === 'even') n = both < 5 ? 5 - both : 5 - Math.max(5, both);
    else n = !last ? left.length : at[0] === 3 ? (s.rule === 'bounty' ? -4 : -2) : 0;
    const side = n > 0 ? 1 : 0, spring = solo && at[0] === 1, times = s.times * (spring ? HOUSE.spring : 1), k = HOUSE.each * times;
    const caught = !n ? [] : side ? left : SEATS.filter((p) => this.team(p) === 1);
    const points = SEATS.map((p) => {
      if (!solo) return (this.team(p) ? n : -n) * k;
      // Alone, one plays against each of the three by itself: whoever got away owes nothing.
      return (this.team(p) ? (side ? n : 3 * n) : side ? -Number(left.includes(p)) : -n) * k;
    });
    s.end = { won: n ? SEATS.filter((p) => this.team(p) === side) : [], caught, gave, spring, times, points: points.map((x) => x || 0) };
    s.phase = 'over';
  }
}

/** What one seat may know. The computer players and, one day, the other devices get nothing else. */
export interface View {
  me: number; rule: Rule; hand: Card[]; count: number[]; phase: Phase; first: number; out: number[];
  top: State['top']; passes: number; played: Card[]; beat: number[][]; met: number[][]; open: boolean; times: number; bold: number; called: State['called'];
  /** Holder of each red ten, or -1 while this seat cannot know. */
  reds: [number, number];
}
export function view(g: Game, me: number): View {
  const s = g.s;
  return {
    me, rule: s.rule, out: s.out, hand: s.hands[me], count: s.hands.map((h) => h.length), phase: s.phase, first: s.first, top: s.top, passes: s.passes, played: s.played, beat: s.beat,
    // A friend's device with an older version that gave out the round says nothing of this.
    met: s.met ?? SEATS.map(() => [0, 0, 0, 0]), open: s.open, times: s.times, bold: s.bold, called: s.called,
    reds: s.reds.map((p, i) => (p === me || s.open || s.seen[i] ? p : -1)) as [number, number],
  };
}
