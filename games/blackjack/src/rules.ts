// Twenty-one as a race: everybody plays against the bank, and who has the least leaves every few hands. Nothing here knows about the page.
import { Rng } from '../../../shared/engine';

/** 0 to 51: four suits (hearts, diamonds, spades, clubs) of each sign, the twos first and the aces last. */
export type Card = number;
export const RANKS = ['2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K', 'A'] as const;
export const rank = (c: Card) => c >> 2;
export const suit = (c: Card) => c & 3;
/** An ace is 1 here. */
export const worth = (c: Card) => (rank(c) === 12 ? 1 : Math.min(10, rank(c) + 2));

/** What may be changed to make a game longer or shorter. */
export const HOUSE = {
  /** Six seats around the table. The bank sits opposite of the first. */
  seats: 6,
  bank: 3,
  stack: 1000,
  /** After so many hands somebody leaves, and the least bet goes up. */
  every: 5,
  least: [20, 40, 80, 160],
  /** Bets are whole numbers of these, but for the last of somebody's cookies. */
  step: 20,
  decks: 4,
  /** The bank takes cards up to here. */
  stands: 17,
  /** What twenty-one with the first two cards pays, in times of the bet. */
  natural: 1.5,
};
export const PLAYERS = Array.from({ length: HOUSE.seats }, (_, p) => p).filter((p) => p !== HOUSE.bank);
export const leastBet = (hand: number) => HOUSE.least[Math.min(HOUSE.least.length - 1, Math.floor((hand - 1) / HOUSE.every))];

/** The best number the cards make, and whether an ace counts as eleven in it. */
export function count(cards: readonly Card[]): { n: number; soft: boolean } {
  let n = 0, ace = false;
  for (const c of cards) { n += worth(c); if (rank(c) === 12) ace = true; }
  return ace && n < 12 ? { n: n + 10, soft: true } : { n, soft: false };
}
export type Act = { do: 'bet'; n: number } | { do: 'hit' | 'stand' | 'double' | 'split' };
export type How = '' | 'stand' | 'bust' | 'full' | 'double' | 'natural';
/** One set of cards of a seat with the bet on it. `how` is how it ended. */
export interface Hand { cards: Card[]; bet: number; how: How }
export type Phase = 'bet' | 'play' | 'bank' | 'end';
export interface Said { seat: number; act: Act['do'] | 'deal' | 'open' | 'draw'; n: number; all: boolean }
export interface State {
  seed: number;
  /** Counts on from game to game of a table. A hand that is played because two had the least does not count. */
  hand: number;
  extra: boolean;
  /** Every hand that was dealt. */
  dealt: number;
  /** Who bets first. */
  first: number;
  stacks: number[];
  /** Before this hand. */
  before: number[];
  phase: Phase;
  /** What everybody has bet at first. */
  bets: number[];
  hands: Hand[][];
  bank: Card[];
  /** The second card of the bank has been turned over. */
  open: boolean;
  shoe: Card[];
  shuffled: boolean;
  /** Whose decision it is, and for which of their hands. -1: `next` goes on. */
  ask: number;
  at: number;
  log: Said[];
  /** Set when the hand is over: what everybody gets back, who has left with it, and whether the least was shared. */
  end: { back: number[]; out: number[]; tie: boolean } | null;
  /** Who has left, the first to go first. */
  gone: number[];
}
const none = <T>(v: T) => Array.from({ length: HOUSE.seats }, () => v);

export class Game {
  /** Only thought of by a computer player. */
  trial = false;
  constructor(public s: State) {}
  static start(seed: number): Game {
    const g = new Game({
      seed, hand: 0, extra: false, dealt: 0, first: PLAYERS[new Rng(seed ^ 0x5bd1e995).int(PLAYERS.length)], stacks: none(HOUSE.stack).map((n, p) => (p === HOUSE.bank ? 0 : n)), before: none(0), phase: 'bet', bets: none(0),
      hands: none([] as Hand[]), bank: [], open: false, shoe: [], shuffled: false, ask: -1, at: 0, log: [], end: null, gone: [],
    });
    g.deal();
    return g;
  }
  get left(): number[] { return PLAYERS.filter((p) => !this.s.gone.includes(p)); }
  get over(): boolean { return this.left.length === 1; }
  /** Those who still play, from the one who bets first. */
  get order(): number[] { const l = this.left, i = Math.max(0, l.findIndex((p) => p >= this.s.first)); return [...l.slice(i), ...l.slice(0, i)]; }
  get least(): number { return leastBet(this.s.hand); }
  /** Hands until the next one leaves, with this one. */
  get until(): number { return this.s.extra ? 1 : HOUSE.every - ((this.s.hand - 1) % HOUSE.every); }
  /** 1 for the winner. 0 while somebody still plays. */
  place(p: number): number { const i = this.s.gone.indexOf(p); return i >= 0 ? PLAYERS.length - i : this.over ? 1 : 0; }
  /** What somebody has with everything on the table. */
  whole(p: number): number { const s = this.s; return s.stacks[p] + (s.end ? 0 : s.phase === 'bet' ? s.bets[p] : s.hands[p].reduce((n, h) => n + h.bet, 0)); }

  /** The next hand. `cards` come first, for tests. */
  deal(cards: Card[] = []): void {
    const s = this.s, tie = !!s.end?.tie;
    s.dealt++;
    s.extra = tie;
    if (!tie) s.hand++;
    if (s.dealt > 1) { const l = this.left; s.first = l.find((p) => p > s.first) ?? l[0]; }
    s.shuffled = s.shoe.length < 80;
    if (s.shuffled) s.shoe = new Rng((s.seed ^ Math.imul(s.dealt, 0x9e3779b1)) | 0).shuffle(Array.from({ length: 52 * HOUSE.decks }, (_, i) => i % 52));
    s.shoe = [...cards, ...s.shoe];
    Object.assign(s, { before: [...s.stacks], phase: 'bet', bets: none(0), hands: none(0).map(() => []), bank: [], open: false, at: 0, log: [], end: null });
    s.ask = this.order[0];
  }

  /** What the one who is asked may bet. Who has less than the least puts in all of it. */
  range(p = this.s.ask): { least: number; most: number } { const most = this.s.stacks[p]; return { least: Math.min(most, this.least), most }; }
  /** What may be done with the cards of whose turn it is. */
  can(): { double: boolean; split: boolean } {
    const s = this.s, h = s.phase === 'play' && s.ask >= 0 ? s.hands[s.ask][s.at] : null, two = h?.cards.length === 2 && s.stacks[s.ask] >= h.bet;
    return { double: two, split: two && s.hands[s.ask].length === 1 && worth(h!.cards[0]) === worth(h!.cards[1]) };
  }
  act(p: number, a: Act): boolean {
    const s = this.s;
    if (s.ask !== p || p < 0 || s.end) return false;
    if (s.phase === 'bet') {
      const { least, most } = this.range();
      if (a.do !== 'bet' || !(a.n >= least && a.n <= most) || (a.n !== most && a.n % HOUSE.step)) return false;
      s.bets[p] = a.n; s.stacks[p] -= a.n;
      this.say(p, 'bet', a.n);
      const l = this.order;
      s.ask = l[l.indexOf(p) + 1] ?? -1;
      return true;
    }
    const h = s.hands[p][s.at];
    if (a.do === 'bet' || (a.do === 'double' && !this.can().double) || (a.do === 'split' && !this.can().split)) return false;
    if (a.do === 'stand') h.how = 'stand';
    else if (a.do === 'split') {
      const c = h.cards.pop()!;
      s.stacks[p] -= h.bet;
      s.hands[p].push({ cards: [c], bet: h.bet, how: '' });
      // Both get their second card at once.
      for (const x of s.hands[p]) { x.cards.push(this.draw()); if (count(x.cards).n === 21) x.how = 'full'; }
    } else {
      if (a.do === 'double') { s.stacks[p] -= h.bet; h.bet *= 2; }
      h.cards.push(this.draw());
      const { n } = count(h.cards);
      h.how = n > 21 ? 'bust' : n === 21 ? 'full' : a.do === 'double' ? 'double' : '';
    }
    this.say(p, a.do, a.do === 'stand' ? count(h.cards).n : h.bet);
    this.turn();
    return true;
  }
  /** What happens without anybody deciding: the cards come, the bank opens its own, takes more, and pays. */
  next(): void {
    const s = this.s;
    if (s.ask >= 0 || s.end) return;
    if (s.phase === 'bet') {
      const l = this.order;
      for (const p of l) s.hands[p] = [{ cards: [this.draw()], bet: s.bets[p], how: '' }];
      s.bank = [this.draw()];
      for (const p of l) { const h = s.hands[p][0]; h.cards.push(this.draw()); if (count(h.cards).n === 21) h.how = 'natural'; }
      s.bank.push(this.draw());
      this.say(HOUSE.bank, 'deal', 0);
      // The bank looks at its second card. With 21, nobody needs to do anything.
      if (count(s.bank).n === 21) s.phase = 'bank'; else { s.phase = 'play'; s.at = -1; s.ask = l[0]; this.turn(); }
      return;
    }
    if (!s.open) { s.open = true; this.say(HOUSE.bank, 'open', count(s.bank).n); return; }
    if (count(s.bank).n < HOUSE.stands && this.left.some((p) => s.hands[p].some((h) => h.how !== 'bust' && h.how !== 'natural'))) { s.bank.push(this.draw()); this.say(HOUSE.bank, 'draw', count(s.bank).n); return; }
    this.settle();
  }
  private draw(): Card { return this.s.shoe.shift()!; }
  private say(seat: number, act: Said['act'], n: number): void { this.s.log.push({ seat, act, n, all: seat !== HOUSE.bank && this.s.stacks[seat] === 0 && act !== 'stand' && act !== 'hit' }); }
  /** On to the next cards that need a decision. */
  private turn(): void {
    const s = this.s, l = this.order;
    for (let i = l.indexOf(s.ask); i < l.length; i++) {
      const p = l[i], k = s.hands[p].findIndex((h) => !h.how);
      if (k >= 0) { s.ask = p; s.at = k; return; }
    }
    s.ask = -1; s.at = 0; s.phase = 'bank';
  }
  /** What a hand gets back, with its bet. */
  static pays(h: Hand, bank: readonly Card[]): number {
    const { n } = count(h.cards), b = count(bank).n, best = b === 21 && bank.length === 2;
    if (h.how === 'bust') return 0;
    if (h.how === 'natural') return best ? h.bet : h.bet + Math.ceil(h.bet * HOUSE.natural);
    return best ? 0 : b > 21 || n > b ? h.bet * 2 : n === b ? h.bet : 0;
  }
  private settle(): void {
    const s = this.s, back = none(0), was = this.left;
    for (const p of was) { back[p] = s.hands[p].reduce((n, h) => n + Game.pays(h, s.bank), 0); s.stacks[p] += back[p]; }
    s.phase = 'end';
    // The least leaves first. With the same, who had less before.
    const line = [...was].sort((a, b) => s.stacks[a] - s.stacks[b] || s.before[a] - s.before[b]), out: number[] = [];
    let tie = false;
    for (const p of line) if (s.stacks[p] <= 0 && out.length < was.length - 1) out.push(p);
    if (this.until === 1) {
      const stay = Math.max(1, PLAYERS.length - Math.ceil(s.hand / HOUSE.every));
      while (was.length - out.length > stay) { const [a, b] = line.slice(out.length); if (s.stacks[a] === s.stacks[b]) { tie = true; break; } out.push(a); }
    }
    s.gone.push(...out);
    s.end = { back, out, tie };
  }
}

/** Everything a seat may know: all but the cards to come and the one of the bank that lies face down. */
export interface View { seat: number; hand: number; least: number; until: number; phase: Phase; order: number[]; ask: number; at: number; stacks: number[]; before: number[]; bets: number[]; hands: Hand[][]; bank: Card[]; gone: number[]; double: boolean; split: boolean }
export function view(g: Game, seat: number): View {
  const s = g.s, { double, split } = g.can();
  return { seat, hand: s.hand, least: g.least, until: g.until, phase: s.phase, order: g.order, ask: s.ask, at: s.at, stacks: [...s.stacks], before: [...s.before], bets: [...s.bets], hands: s.hands.map((hs) => hs.map((h) => ({ ...h, cards: [...h.cards] }))), bank: s.open ? [...s.bank] : s.bank.slice(0, 1), gone: [...s.gone], double, split };
}
/** A game that may be the one that is seen, with other cards where they are not known. */
export function guess(v: View, rng: Rng): Game {
  const shoe = Array.from({ length: 60 }, () => rng.int(52)), bank = [...v.bank];
  // It has already looked, so it does not have 21.
  if (bank.length === 1) do bank[1] = rng.int(52); while (count(bank).n === 21);
  const g = new Game({
    seed: 0, hand: v.hand, extra: v.until === 1, dealt: v.hand, first: v.order[0], stacks: [...v.stacks], before: [...v.before], phase: v.phase, bets: [...v.bets], hands: v.hands.map((hs) => hs.map((h) => ({ ...h, cards: [...h.cards] }))),
    bank, open: v.bank.length > 1, shoe, shuffled: false, ask: v.ask, at: v.at, log: [], end: null, gone: [...v.gone],
  });
  g.trial = true;
  return g;
}
