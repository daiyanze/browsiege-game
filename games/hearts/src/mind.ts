// A round as the computer plays it in its head: one card by rule of thumb, and a whole round from there to its end. `bunx syndroo wasm
// games/hearts/src/mind.ts` makes it into WebAssembly (mind.wasm.ts), which is what people get, and where a browser has none it runs as it
// stands here, with the same choices. So it keeps to what both understand: functions, numbers and lists in one memory, see "Heavy sums"
// in the docs of the engine. A hard player runs through hundreds of rounds for one card. See bots.ts for how it is begun.
import { i8r, i8w, i32r, i32w, memory } from 'syndroo/wasm';

const HEARTS: i32 = 0, SPADES: i32 = 2, QUEEN: i32 = 36, FIRST: i32 = 39, ALL: i32 = 8191;
/** How many bits are set in a number of 13 bits. Cards are bits, the two the lowest, and there is a number for each suit. */
const BITS = memory.data(8192);
/** The cards of everybody, four suits each, and what is out of play. Of the position that is asked about, and of the one that is played on. */
const HANDS0 = memory.data(4 * 16, 4), GONE0 = memory.data(4 * 4, 4), TOOK0 = memory.data(4 * 4, 4), HANDS = memory.data(4 * 16, 4), GONE = memory.data(4 * 4, 4), TOOK = memory.data(4 * 4, 4);
/** Who laid what in this trick. */
const SEATS0 = memory.data(4), CARDS0 = memory.data(4), SEATS = memory.data(4), CARDS = memory.data(4);
/** What may be laid now. */
const MAY = memory.data(4 * 4, 4);
let queen_: i32 = 13, breaks = false, freely = false, laid0: i32 = 0, done0: i32 = 0, open0 = false, laid: i32 = 0, done: i32 = 0, open = false;
/** What `around` found: cards of a suit that others still hold, above and below one. */
let up: i32 = 0, down: i32 = 0;

/** Once. */
export function init(): void { for (let i: i32 = 1; i < 8192; i++) i8w(BITS, i, i8r(BITS, i >> 1) + (i & 1)); }
/** The rules of the table, see `HOUSE` in rules.ts. */
export function house(queen: i32, opens: i32, first: i32): void { queen_ = queen; breaks = opens != 0; freely = first != 0; }
/** Before the position is told: nobody has any cards. `tricks` are over. */
export function clear(tricks: i32, broken: i32): void {
  for (let i: i32 = 0; i < 16; i++) i32w(HANDS0, i, 0);
  for (let i: i32 = 0; i < 4; i++) { i32w(GONE0, i, 0); i32w(TOOK0, i, 0); }
  laid0 = 0; done0 = tricks; open0 = broken != 0;
}
/** Takes all cards out of the hands again, for another deal. */
export function gather(): void { for (let i: i32 = 0; i < 16; i++) i32w(HANDS0, i, 0); }
export function hold(p: i32, c: i32): void { const i = p * 4 + ((c / 13) | 0); i32w(HANDS0, i, i32r(HANDS0, i) | (1 << (c % 13))); }
export function out(c: i32): void { const s = (c / 13) | 0; i32w(GONE0, s, i32r(GONE0, s) | (1 << (c % 13))); }
export function lies(p: i32, c: i32): void { i8w(SEATS0, laid0, p); i8w(CARDS0, laid0++, c); }
export function has(p: i32, n: i32): void { i32w(TOOK0, p, n); }
function begin(): void {
  for (let i: i32 = 0; i < 16; i++) i32w(HANDS, i, i32r(HANDS0, i));
  for (let i: i32 = 0; i < 4; i++) { i32w(GONE, i, i32r(GONE0, i)); i32w(TOOK, i, i32r(TOOK0, i)); i8w(SEATS, i, i8r(SEATS0, i)); i8w(CARDS, i, i8r(CARDS0, i)); }
  laid = laid0; done = done0; open = open0;
}

function likes(c: i32): i32 { return c < 13 ? 1 : c == QUEEN ? queen_ : 0; }
function low(m: i32): i32 { let r: i32 = 0; while ((m & 1) == 0) { m >>= 1; r++; } return r; }
function high(m: i32): i32 { let r: i32 = -1; while (m != 0) { m >>= 1; r++; } return r; }
/** The place of the winner in the trick. */
function best(): i32 { const s = (i8r(CARDS, 0) / 13) | 0; let w: i32 = 0; for (let i: i32 = 1; i < laid; i++) { const c = i8r(CARDS, i); if (((c / 13) | 0) == s && c > i8r(CARDS, w)) w = i; } return w; }
/** Fills in what `p` may lay, as `legal` in rules.ts has it, and gives how many cards that are. */
function legal(p: i32): i32 {
  const h = p * 4, first = done == 0;
  for (let s: i32 = 0; s < 4; s++) i32w(MAY, s, i32r(HANDS, h + s));
  if (laid == 0) {
    if (first) { for (let s: i32 = 0; s < 3; s++) i32w(MAY, s, 0); i32w(MAY, 3, i32r(MAY, 3) & 1); }
    else if (!open && (i32r(MAY, 1) | i32r(MAY, 2) | i32r(MAY, 3)) != 0) i32w(MAY, HEARTS, 0);
  } else {
    const s = (i8r(CARDS, 0) / 13) | 0;
    if (i32r(MAY, s) != 0) { for (let t: i32 = 0; t < 4; t++) if (t != s) i32w(MAY, t, 0); }
    else if (first && !freely) {
      const spades = queen_ != 0 ? i32r(MAY, SPADES) & ~(1 << 10) : i32r(MAY, SPADES);
      if ((i32r(MAY, 1) | spades | i32r(MAY, 3)) != 0) { i32w(MAY, HEARTS, 0); i32w(MAY, SPADES, spades); }
    }
  }
  return i8r(BITS, i32r(MAY, 0)) + i8r(BITS, i32r(MAY, 1)) + i8r(BITS, i32r(MAY, 2)) + i8r(BITS, i32r(MAY, 3));
}
function around(p: i32, s: i32, r: i32): void { const m = ALL & ~(i32r(GONE, s) | i32r(HANDS, p * 4 + s) | (1 << r)); up = i8r(BITS, m >> r); down = i8r(BITS, m & ((1 << r) - 1)); }
/** One card of those in `MAY`, by rule of thumb. `hunts` wants every like instead of none. */
function thumb(p: i32, many: i32, hunts: bool): i32 {
  let first: i32 = 0;
  while (i32r(MAY, first) == 0) first++;
  const lowest = first * 13 + low(i32r(MAY, first));
  if (many == 1) return lowest;
  const queen = ((i32r(GONE, SPADES) | i32r(HANDS, p * 4 + SPADES)) & (1 << 10)) == 0;
  // Somebody who alone has likes, and more than a few, may be about to get all of them.
  let alone: i32 = -1, fears = true, card = lowest, least: f64 = 1e9;
  for (let q: i32 = 3; q >= 0; q--) if (i32r(TOOK, q) > 5) alone = q;
  for (let q: i32 = 0; q < 4; q++) if (q != alone && i32r(TOOK, q) != 0) fears = false;
  if (alone < 0 || alone == p) fears = false;
  if (laid == 0) {
    for (let s: i32 = 0; s < 4; s++) for (let r: i32 = 0, m = i32r(MAY, s); m >> r != 0; r++) {
      if (((m >> r) & 1) == 0) continue;
      const c = s * 13 + r;
      let v: f64 = 0;
      around(p, s, r);
      if (hunts) v = up * 10 - r;
      else {
        const all = up + down, part: f64 = all != 0 ? down * 1.0 / all : 0, take: f64 = up == 0 ? 1 : part * part * 0.7;
        // The fewer of a suit there are, the more likely somebody throws likes on it.
        v = take * (0.6 + (all < 3 ? 6 : all < 6 ? 2.5 : 0) + (s == HEARTS ? 3 : 0));
        if (s == SPADES && queen) v += c > QUEEN ? 9 : -1.2;
        if (c == QUEEN) v += 12 * (up != 0 ? take : 1) + 4;
        v -= r * 0.01;
      }
      if (v < least) { least = v; card = c; }
    }
    return card;
  }
  const at = best(), w = i8r(CARDS, at), s = (w / 13) | 0, last = laid == 3;
  let on: i32 = 0;
  for (let i: i32 = 0; i < laid; i++) on += likes(i8r(CARDS, i));
  if (first == s) {
    const m = i32r(MAY, s), below = (1 << (w % 13)) - 1, under = m & below, over = m & ~below;
    if (hunts) return over != 0 ? s * 13 + (last ? low(over) : high(over)) : lowest;
    // A few likes are a small price for spoiling it.
    if (fears && on != 0 && on < 5 && over != 0) return s * 13 + high(over);
    if (s == SPADES && (under & (1 << 10)) != 0) return QUEEN;
    const safe = s != SPADES ? ALL : queen && !last ? (1 << 10) - 1 : ALL & ~(1 << 10);
    if (last && on == 0) return (m & safe) != 0 ? s * 13 + high(m & safe) : lowest;
    if (under != 0) return s * 13 + high(under);
    if (last) return s * 13 + ((over & safe) != 0 ? high(over & safe) : low(over));
    if ((over & safe) != 0) return s * 13 + low(over & safe);
    const others = s == SPADES ? over & ~(1 << 10) : over;
    return s * 13 + low(others != 0 ? others : over);
  }
  const feeds = !hunts && fears && i8r(SEATS, at) == alone;
  if (!hunts && !feeds && (i32r(MAY, SPADES) & (1 << 10)) != 0) return QUEEN;
  for (let t: i32 = 0; t < 4; t++) for (let r: i32 = 0, m = i32r(MAY, t); m >> r != 0; r++) {
    if (((m >> r) & 1) == 0) continue;
    const c = t * 13 + r;
    let v: f64 = 0;
    if (hunts) v = r + likes(c) * 5;
    // Whoever is after all likes gets none from me, and I keep my high hearts to take one.
    else if (feeds) v = likes(c) == 0 ? r : 99;
    else { around(p, t, r); v = -(down * 1.1 - up * 0.4 + (t == HEARTS ? 3 : 0) + (t == SPADES && queen && c > QUEEN ? 20 : 0) + r * 0.05); }
    if (v < least) { least = v; card = c; }
  }
  return card;
}
/** Lays a card and gives who is next. */
function lay(p: i32, card: i32): i32 {
  const s = (card / 13) | 0, bit = 1 << (card % 13);
  i32w(HANDS, p * 4 + s, i32r(HANDS, p * 4 + s) & ~bit); i32w(GONE, s, i32r(GONE, s) | bit);
  i8w(SEATS, laid, p); i8w(CARDS, laid++, card);
  if (s == HEARTS || (breaks && card == QUEEN)) open = true;
  if (laid < 4) return (p + 3) % 4;
  const w = i8r(SEATS, best());
  let on: i32 = 0;
  for (let i: i32 = 0; i < 4; i++) on += likes(i8r(CARDS, i));
  i32w(TOOK, w, i32r(TOOK, w) + on);
  laid = 0; done++;
  return w;
}
/** What `p` lays by rule of thumb. */
export function simply(p: i32): i32 { begin(); return thumb(p, legal(p), false); }
/**
 * Lays `card` for `me` and plays the round to its end. `hunts` is whether I go for all likes, `other` who else does, or -1. Gives how bad
 * the end is for me: my own points, against what the others get on average.
 */
export function play(me: i32, card: i32, hunts: bool, other: i32): f64 {
  begin();
  let p = lay(me, card);
  while (done < 13) p = lay(p, thumb(p, legal(p), p == me ? hunts : p == other));
  let viral: i32 = -1, all: i32 = 0, mine: i32 = 0;
  for (let q: i32 = 3; q >= 0; q--) if (i32r(TOOK, q) == 13 + queen_) viral = q;
  for (let q: i32 = 0; q < 4; q++) { const n = viral < 0 ? i32r(TOOK, q) : q == viral ? 0 : 13 + queen_; all += n; if (q == me) mine = n; }
  return mine - (all - mine) / 3.0;
}
