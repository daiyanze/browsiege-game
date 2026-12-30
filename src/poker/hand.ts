// How good poker hands are.

/** rank * 4 + suit. Ranks go from 0, the two, to 12, the ace. Suits are hearts, diamonds, spades, clubs. */
export type Card = number;
export const RANKS = ['2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K', 'A'] as const;
export const rank = (c: Card) => c >> 2;
export const suit = (c: Card) => c & 3;

/** From worst to best. The number is the place in this list. */
export const KINDS = ['high', 'pair', 'pairs', 'three', 'straight', 'flush', 'full', 'four', 'royal'] as const;
export const [HIGH, PAIR, PAIRS, THREE, STRAIGHT, FLUSH, FULL, FOUR, ROYAL] = [0, 1, 2, 3, 4, 5, 6, 7, 8];

/** The highest card of a straight in these ranks, or -1. The ace also stands below the two. */
const straight = (mask: number): number => {
  const m = (mask << 1) | (mask >> 12 & 1);
  const s = m & (m >> 1) & (m >> 2) & (m >> 3) & (m >> 4);
  return s ? 31 - Math.clz32(s) + 3 : -1;
};
const top = (mask: number) => 31 - Math.clz32(mask);
const COUNT = new Uint8Array(13);
const SUITS = new Int32Array(4);

/** The best five of up to seven cards as one number. The higher wins, equal ones share. `kindOf` tells what it is. */
export function score(cards: readonly Card[]): number {
  COUNT.fill(0);
  SUITS.fill(0);
  let all = 0;
  for (const c of cards) { COUNT[c >> 2]++; SUITS[c & 3] |= 1 << (c >> 2); all |= 1 << (c >> 2); }
  let suited = 0;
  for (let i = 0; i < 4; i++) { let m = SUITS[i], n = 0; while (m) { m &= m - 1; n++; } if (n > 4) suited = SUITS[i]; }
  if (suited) { const s = straight(suited); if (s >= 0) return pack(ROYAL, s); }
  let four = -1, three = -1, two = -1, second = -1;
  for (let r = 12; r >= 0; r--) {
    const n = COUNT[r];
    if (n === 4) { if (four < 0) four = r; } else if (n === 3 && three < 0) three = r; else if (n > 1) { if (two < 0) two = r; else if (second < 0) second = r; }
  }
  if (four >= 0) return pack(FOUR, four, best(all & ~(1 << four), 1));
  if (three >= 0 && two >= 0) return pack(FULL, three, two);
  if (suited) return pack(FLUSH, 0, best(suited, 5));
  const s = straight(all);
  if (s >= 0) return pack(STRAIGHT, s);
  if (three >= 0) return pack(THREE, three, best(all & ~(1 << three), 2));
  if (second >= 0) return pack(PAIRS, two, second * 13 + best(all & ~(1 << two) & ~(1 << second), 1));
  if (two >= 0) return pack(PAIR, two, best(all & ~(1 << two), 3));
  return pack(HIGH, 0, best(all, 5));
}
const REST = 13 ** 5;
const pack = (kind: number, main: number, rest = 0) => (kind * 13 + main) * REST + rest;
function best(mask: number, n: number): number { let v = 0; for (; n && mask; n--) { const r = top(mask); v = v * 13 + r; mask &= ~(1 << r); } return v; }
export const kindOf = (s: number) => Math.floor(s / REST / 13);

export interface Made { score: number; kind: number; cards: Card[]; /** The ranks it is named after: the pair, both pairs, the highest of a straight. */ ranks: number[] }
/** The same, with the cards that make it. Slower, for what is shown. */
export function made(cards: readonly Card[]): Made {
  const s = score(cards), kind = kindOf(s);
  let five: Card[] = [...cards];
  if (cards.length > 5) {
    // The five that alone are worth as much.
    const pick = (at: number, got: Card[]): Card[] | null => {
      if (got.length === 5) return score(got) === s ? got : null;
      for (let i = at; i <= cards.length - (5 - got.length); i++) { const f = pick(i + 1, [...got, cards[i]]); if (f) return f; }
      return null;
    };
    five = pick(0, [])!;
  }
  const n = (c: Card) => five.filter((x) => rank(x) === rank(c)).length;
  five.sort((a, b) => n(b) - n(a) || b - a);
  // Five to the ace: the ace comes last.
  if ((kind === STRAIGHT || kind === ROYAL) && rank(five[0]) === 12 && rank(five[1]) === 3) five.push(five.shift()!);
  const ranks = [...new Set(five.map(rank))].slice(0, kind === PAIRS || kind === FULL ? 2 : 1);
  return { score: s, kind, cards: five, ranks };
}
/** What one more card would make of it: a flush, a straight. Only what the hand itself has a part in. */
export function draws(hole: readonly Card[], board: readonly Card[]): { flush: boolean; straight: number } {
  const all = [...hole, ...board], now = kindOf(score(all));
  const flush = now < FLUSH && [0, 1, 2, 3].some((s) => all.filter((c) => suit(c) === s).length === 4 && hole.some((c) => suit(c) === s));
  let n = 0;
  if (now < STRAIGHT) {
    const mask = (cs: readonly Card[]) => cs.reduce((m, c) => m | (1 << rank(c)), 0), mine = mask(all), table = mask(board);
    for (let r = 0; r < 13; r++) { const s = straight(mine | (1 << r)); if (s >= 0 && s !== straight(table | (1 << r))) n++; }
  }
  return { flush, straight: n };
}
