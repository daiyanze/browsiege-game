// What a computer player makes of its cards, of who belongs to whom and of a move, and a whole game played to its end that way.
// `bunx syndroo wasm games/partners/src/mind.ts` makes it into WebAssembly (mind.wasm.ts), which is what people get, and where a browser has
// none it runs as it stands here, with the same choices. So it keeps to what both understand: functions, numbers and lists in one memory,
// see "Heavy sums" in the docs of the engine. An expert plays a thousand games for one turn. See sense.ts for how it is told a position.
import { f64r, f64w, i32r, i32w, memory, mul } from 'syndroo/wasm';

// Cards are how many there are of each rank, four bits for each: from the three to the ten in a lower number and the rest in an upper one.
// Of suits only the two red tens make a difference. Each has a bit above the ranks, besides being counted with the tens.
const FOUR: i32 = 1, TEN: i32 = 7, ACE: i32 = 11, TWO: i32 = 12, HEART: i32 = 1 << 20, DIAMOND: i32 = 1 << 21, BOTH: i32 = 3 << 20, RANKS: i32 = 0xfffff;
const SINGLE: i32 = 1, PAIR: i32 = 2, BOMB: i32 = 3, QUAD: i32 = 4, RUN: i32 = 5, RUNS: i32 = 6, REDS: i32 = 7;
const RAISE: i32 = 1, YIELD: i32 = 2, PLAY: i32 = 3, FORK: i32 = 4, HOOK: i32 = 5, OVER: i32 = 6;
/** Of the position that is asked about, and of the one that is played on: cards, how many, and how the holder of a red ten was met, see `met` in rules.ts. */
const HANDS0 = memory.data(4 * 8, 4), COUNT0 = memory.data(4 * 4, 4), MET0 = memory.data(4 * 16, 4), OUT0 = memory.data(4 * 4, 4);
const HANDS = memory.data(4 * 8, 4), COUNT = memory.data(4 * 4, 4), MET = memory.data(4 * 16, 4), OUT = memory.data(4 * 4, 4), QUEUE = memory.data(4 * 4, 4);
/** How likely each has a red ten that nobody has seen, and is on the other side. */
const HOLDS = memory.data(8 * 4, 8), SIDE = memory.data(8 * 4, 8);
/** `W` in sense.ts, in its order. */
const W = memory.data(8 * 18, 8);
const KEEP: i32 = 0, LEAD: i32 = 1, MANY: i32 = 2, LOW: i32 = 3, NEXT: i32 = 4, LATER: i32 = 5, FEED: i32 = 6, BEAT: i32 = 7, SPARE: i32 = 8, NEAR: i32 = 9, LAST: i32 = 10, RUSH2: i32 = 11, RUSH4: i32 = 12, RUSH7: i32 = 13, TEMPO: i32 = 14, COVER: i32 = 15, HELP: i32 = 16, WASTE: i32 = 17;
/** What hands have been found to need. A new one takes the place of an old one. */
const SLOTS: i32 = 65536, KEYS = memory.data(4 * 2 * 65536, 4), VALUES = memory.data(8 * 65536, 8);
// The table: fewest cards in a row, what somebody caught costs, what being out first alone is worth, the rule, and how bad a hand still doubles.
let run: i32 = 3, runs: i32 = 3, each: i32 = 1, spring: i32 = 2, rule: i32 = 0, dare1: f64 = 0, dare2: f64 = 0;
// The position as it was told.
let phase0: i32 = 0, passes0: i32 = 0, outs0: i32 = 0, open0 = false, times0: i32 = 1, bold: i32 = -1, lead: i32 = 0, heart: i32 = -1, diamond: i32 = -1, seenH0 = false, seenD0 = false;
let topSeat0: i32 = -1, topKind0: i32 = 0, topHigh0: i32 = 0, topN0: i32 = 0, topBlack0 = false, topRank0: i32 = 0;
// And as it stands while it is played on.
let phase: i32 = 0, at: i32 = 0, passes: i32 = 0, outs: i32 = 0, open = false, times: i32 = 1, seenH = false, seenD = false, queued: i32 = 0, points: i32 = 0;
let topSeat: i32 = -1, topKind: i32 = 0, topHigh: i32 = 0, topN: i32 = 0, topBlack = false, topRank: i32 = 0;
/** What `read` found, the cards told by `take`, and those of `some`. */
let kind: i32 = 0, high: i32 = 0, n: i32 = 0, black = false, ta: i32 = 0, tb: i32 = 0, sa: i32 = 0, sb: i32 = 0;
/** Who is choosing and with what, and the best play so far. */
let me: i32 = 0, lo: i32 = 0, hi: i32 = 0, now: f64 = 0, rush: f64 = 0, mate: f64 = 0, chance: i32 = 0, best: f64 = 0, bestA: i32 = 0, bestB: i32 = 0, found = false;

// ---- being told ----------------------------------------------------------------------------------
export function house(a: i32, b: i32, c: i32, d: i32): void { run = a; runs = b; each = c; spring = d; }
export function weight(i: i32, v: f64): void { f64w(W, i, v); }
/** `r` is the rule, 0 to 2. A hand with one red ten that needs fewer rounds than `one` doubles, with both fewer than `two`. */
export function rules(r: i32, one: f64, two: f64): void { rule = r; dare1 = one; dare2 = two; }
export function clear(what: i32, passed: i32, opened: i32, factor: i32, first: i32, side: i32): void {
  for (let i: i32 = 0; i < 16; i++) i32w(MET0, i, 0);
  gather(); topSeat0 = -1; outs0 = 0; phase0 = what; passes0 = passed; open0 = opened != 0; times0 = factor; lead = first; bold = side;
}
export function gather(): void { for (let i: i32 = 0; i < 8; i++) i32w(HANDS0, i, 0); }
/** Who has or had each of the red tens, or -1, and whether it has been seen on the table. */
export function tens(h: i32, d: i32, hs: i32, ds: i32): void { heart = h; diamond = d; seenH0 = hs != 0; seenD0 = ds != 0; }
export function counts(p: i32, k: i32): void { i32w(COUNT0, p, k); }
export function met(p: i32, i: i32, k: i32): void { i32w(MET0, p * 4 + i, k); }
export function gone(p: i32): void { i32w(OUT0, outs0++, p); }
function low(c: i32): i32 { const r = c >> 2; return r < 8 ? 1 << (r * 4) : 0; }
function up(c: i32): i32 { const r = c >> 2; return (r < 8 ? 0 : 1 << ((r - 8) * 4)) | (c == 28 ? HEART : c == 29 ? DIAMOND : 0); }
export function hold(p: i32, c: i32): void { i32w(HANDS0, p * 2, i32r(HANDS0, p * 2) + low(c)); i32w(HANDS0, p * 2 + 1, i32r(HANDS0, p * 2 + 1) + up(c)); }
/** Puts a card to those that `top`, `need`, `worth` and `play` are about. They begin anew after it. */
export function take(c: i32): void { ta += low(c); tb += up(c); }
function taken(): void { sa = ta; sb = tb; ta = 0; tb = 0; }
/** These lie there, laid by `p`. */
export function top(p: i32): void { taken(); read(sa, sb); topSeat0 = p; topKind0 = kind; topHigh0 = high; topN0 = n; topBlack0 = black; topRank0 = lowest(sa, sb); }
function begin(): void {
  for (let i: i32 = 0; i < 8; i++) i32w(HANDS, i, i32r(HANDS0, i));
  for (let i: i32 = 0; i < 4; i++) { i32w(COUNT, i, i32r(COUNT0, i)); i32w(OUT, i, i32r(OUT0, i)); }
  for (let i: i32 = 0; i < 16; i++) i32w(MET, i, i32r(MET0, i));
  phase = phase0; passes = passes0; outs = outs0; open = open0; times = times0; seenH = seenH0; seenD = seenD0; queued = 0; points = 0;
  topSeat = topSeat0; topKind = topKind0; topHigh = topHigh0; topN = topN0; topBlack = topBlack0; topRank = topRank0;
}

// ---- cards ---------------------------------------------------------------------------------------
/** Of eight numbers of four bits, the sum. */
function all(x: i32): i32 { x = (x & 0x0f0f0f0f) + ((x >>> 4) & 0x0f0f0f0f); return (x + (x >>> 8) + (x >>> 16) + (x >>> 24)) & 255; }
function held(a: i32, b: i32, r: i32): i32 { return r < 8 ? (a >>> (r * 4)) & 15 : (b >>> ((r - 8) * 4)) & 15; }
function lowest(a: i32, b: i32): i32 { let r: i32 = 0; while (r < TWO && held(a, b, r) == 0) r++; return r; }
function red(b: i32): i32 { return ((b >>> 20) & 1) + ((b >>> 21) & 1); }
/** Of `k` tens that are laid, which bits the red ones have: black tens go before red ones, and the one of diamonds before the one of hearts. */
function reds(a: i32, b: i32, k: i32): i32 { const more = k - (held(a, b, TEN) - red(b)); return more <= 0 ? 0 : more > 1 ? b & BOTH : (b & DIAMOND) != 0 ? DIAMOND : b & HEART; }
/** The same numbers as the engine's `Rng`. */
function next(): f64 {
  chance = (chance + 0x6d2b79f5) | 0;
  let t = mul(chance ^ (chance >>> 15), 1 | chance);
  t = (t + mul(t ^ (t >>> 7), 61 | t)) ^ t;
  t = (t ^ (t >>> 14)) | 0;
  return (t < 0 ? t + 4294967296.0 : t) / 4294967296.0;
}
/** What these cards are, as `read` in rules.ts has it, for cards that are something. */
function read(a: i32, b: i32): void {
  const ranks = b & RANKS, r = lowest(a, b), k = held(a, b, r);
  n = all(a) + all(ranks); high = r; black = false;
  if (k == n) {
    kind = k;
    if (k == 2 && r == TEN) { if ((b & BOTH) == BOTH) { kind = REDS; high = 0; } else black = (b & BOTH) == 0; }
    return;
  }
  if (n == 3 && r == FOUR && k == 2) { kind = BOMB; high = 99; return; }
  kind = k == 1 ? RUN : RUNS; high = r + ((n / k) | 0) - 1;
}
/** Whether what `read` has just seen may be laid now. */
function beats(): bool {
  if (topSeat < 0) return true;
  if (topKind == REDS) return black;
  if (kind == REDS) return true;
  if (kind == topKind) return n == topN && high > topHigh;
  return kind == QUAD || (kind == BOMB && topKind != RUNS && topKind != QUAD);
}

// ---- how good a hand is --------------------------------------------------------------------------
/** How many rounds a group costs: a whole one when others will surely beat it, less than none when it wins one. */
function cost(k: i32, h: i32, many: i32): f64 {
  if (k == SINGLE) return h == TWO ? 0.3 : h == ACE ? 0.45 : h == ACE - 1 ? 0.8 : 1.04 - h * 0.012;
  if (k == PAIR) return h == TWO ? 0.2 : h == ACE ? 0.4 : h == ACE - 1 ? 0.65 : 1.02 - h * 0.014;
  if (k == RUN) return 0.95 - many * 0.06 - h * 0.02;
  if (k == RUNS) return 0.6 - many * 0.02 - h * 0.02;
  if (k == BOMB) return h > TWO ? 0 : 0.2 - h * 0.01;
  return k == QUAD ? -0.25 - h * 0.01 : -0.4;
}
function fewer(a: i32, b: i32): i32 { return a < b ? a : b; }
/** The fewest rounds these need, `b` without the bits of the red tens, of which there are `tens`. */
function plan(a: i32, b: i32, tens: i32): f64 {
  if ((a | b) == 0) return 0;
  const mark = b | (tens << 20);
  let i = a ^ (a >>> 15) ^ (mark << 7) ^ (mark >>> 3) ^ (mark >>> 12);
  i = (i ^ (i >>> 9) ^ (a << 4)) & (SLOTS - 1);
  if (i32r(KEYS, i * 2) == a && i32r(KEYS, i * 2 + 1) == mark) return f64r(VALUES, i);
  const r = lowest(a, b), have = held(a, b, r), da = low(r * 4), db = da != 0 ? 0 : 1 << ((r - 8) * 4);
  let least: f64 = 1e9, v: f64 = 0;
  for (let k: i32 = 1; k <= have; k++) { v = cost(k, r, k) + plan(a - da * k, b - db * k, r == TEN ? fewer(tens, have - k) : tens); if (v < least) least = v; }
  if (r == TEN && tens == 2) { v = cost(REDS, 0, 2) + plan(a - da * 2, b, 0); if (v < least) least = v; }
  if (r == FOUR && have >= 2 && held(a, b, ACE) != 0) { v = cost(BOMB, TWO + 1, 3) + plan(a - da * 2, b - (1 << 12), tens); if (v < least) least = v; }
  for (let w: i32 = 1; w < 3; w++) {
    let x = a, y = b;
    for (let e = r; e <= ACE && held(a, b, e) >= w; e++) {
      if (e < 8) x -= w << (e * 4); else y -= w << ((e - 8) * 4);
      if (e < r + 2) continue;
      v = cost(w == 1 ? RUN : RUNS, e, (e - r + 1) * w) + plan(x, y, r <= TEN && e >= TEN ? fewer(tens, held(x, y, TEN)) : tens);
      if (v < least) least = v;
    }
  }
  i32w(KEYS, i * 2, a); i32w(KEYS, i * 2 + 1, mark); f64w(VALUES, i, least);
  return least;
}
function rounds(a: i32, b: i32): f64 { return plan(a, b & RANKS, red(b)); }
/** The same of the cards told by `take`. */
export function need(): f64 { taken(); return rounds(sa, sb); }

// ---- friend or foe -------------------------------------------------------------------------------
/** What `me` knows of a red ten: who has or had it, or -1. */
function known(p: i32, seen: bool): i32 { return p == me || open || seen ? p : -1; }
/**
 * Fills in who may have a red ten that nobody has seen yet, and who is on the other side. Somebody of the other side lets weak cards of a
 * holder be, lets strong ones be, beats weak ones and beats strong ones so many times as often as their partner does: 0.41, 0.76, 1.49 and 3.
 * From hands of the computer players.
 */
function judge(): void {
  const a = known(heart, seenH), b = known(diamond, seenD), sure = a > b ? a : b, mine = a == me || b == me;
  let sum: f64 = 0;
  for (let p: i32 = 0; p < 4; p++) {
    let has: f64 = p == me ? 0 : i32r(COUNT, p);
    if (sure >= 0 && p != sure) {
      for (let k = i32r(MET, p * 4); k > 0; k--) has *= 2.45960311115695;
      for (let k = i32r(MET, p * 4 + 1); k > 0; k--) has *= 1.3099644507332473;
      for (let k = i32r(MET, p * 4 + 2); k > 0; k--) has *= 0.6703200460356393;
      for (let k = i32r(MET, p * 4 + 3); k > 0; k--) has *= 0.33287108369807955;
    }
    f64w(HOLDS, p, has); sum += has;
  }
  for (let p: i32 = 0; p < 4; p++) {
    const h: f64 = sum == 0 ? 0 : f64r(HOLDS, p) / sum;
    f64w(HOLDS, p, h);
    f64w(SIDE, p, a >= 0 && b >= 0 ? ((p == a || p == b) != mine ? 1 : 0) : p == me ? 0 : mine ? 1 - h : p == sure ? 1 : sure >= 0 ? h : 1 - (1 - h) * (1 - h));
  }
}

// ---- what a move is worth ------------------------------------------------------------------------
/** `p` is to choose: what is the same for all its moves. */
function turn(p: i32): void {
  me = p; lo = i32r(HANDS, p * 2); hi = i32r(HANDS, p * 2 + 1);
  judge();
  now = rounds(lo, hi); rush = 0; mate = 0;
  for (let q: i32 = 0; q < 4; q++) {
    const k = i32r(COUNT, q), f = f64r(SIDE, q);
    if (q == p || k == 0) continue;
    const v = f * (k <= 2 ? f64r(W, RUSH2) : k <= 4 ? f64r(W, RUSH4) : k <= 7 ? f64r(W, RUSH7) : 0);
    if (v > rush) rush = v;
    if (k <= 4 && 1 - f > mate) mate = 1 - f;
  }
}
/** How good it is for `me` to lay these, which `read` has just seen. Passing is worth 0. */
function value(a: i32, b: i32): f64 {
  if (n == i32r(COUNT, me)) return 100;
  const left = rounds(lo - a, hi - b), strong: f64 = kind == BOMB ? 0.3 : kind == QUAD ? 0.6 : kind == REDS ? 0.75 : 0;
  let gain = now - left + f64r(W, TEMPO) / (1 + (left > 0 ? left : 0));
  if (topSeat < 0) {
    gain += n * f64r(W, MANY) - high * f64r(W, LOW) - strong * f64r(W, LEAD);
    if (n < 3) {
      const weak: f64 = high < TWO ? 1 - high / 12.0 : 0;
      let first = true;
      for (let i: i32 = 1; i < 4; i++) {
        const p = (me + i) % 4, k = i32r(COUNT, p), f = f64r(SIDE, p);
        if (k == 0) continue;
        if (k == n) gain += weak * (-f * (first ? f64r(W, NEXT) : f64r(W, LATER)) + (first ? (1 - f) * f64r(W, FEED) : 0));
        first = false;
      }
    }
    return gain + 5;
  }
  const f = f64r(SIDE, topSeat), k = i32r(COUNT, topSeat), keep = f64r(W, KEEP) - rush - mate * f64r(W, HELP);
  gain -= strong * (keep > 0 ? keep : 0) + f64r(W, WASTE) * high / 12.0;
  // Black tens upon red tens win the round at once.
  if (topKind == REDS) gain += f * 0.6;
  gain += f * (f64r(W, BEAT) + rush) - (1 - f) * (f64r(W, SPARE) + (k < 4 ? f64r(W, NEAR) : 0) + (k == 1 ? f64r(W, LAST) : 0));
  if (f < 0.5 && topN < 3 && topHigh < ACE) for (let i: i32 = 1; i < 4; i++) {
    const p = (me + i) % 4;
    if (p == topSeat) break;
    if (i32r(COUNT, p) != 0 && f64r(SIDE, p) > 0.5 && i32r(COUNT, p) <= topN) { gain += f64r(W, COVER) * f64r(SIDE, p) * (high / 12.0); break; }
  }
  return gain;
}
/** `p` is to be asked about, as it stands. Then `holds`, `side` and `worth` are about it. */
export function ask(p: i32): void { begin(); turn(p); }
export function holds(p: i32): f64 { return f64r(HOLDS, p); }
export function side(p: i32): f64 { return f64r(SIDE, p); }
/** How good it is to lay the cards told by `take`. */
export function worth(): f64 { taken(); read(sa, sb); return value(sa, sb); }

/** One play more, with a little chance in it. */
function add(a: i32, b: i32): void {
  read(a, b);
  if (!beats()) return;
  const v = value(a, b) + (next() - 0.5) * 2 * 0.05;
  if (!found || v > best) { found = true; best = v; bestA = a; bestB = b; }
}
/** The best that `p` can do, in `bestA` and `bestB`: everything it can lay, in the order of `combos` in rules.ts, and passing. */
function choose(p: i32): void {
  turn(p);
  found = false; best = 0; bestA = 0; bestB = 0;
  for (let r: i32 = 0; r <= TWO; r++) {
    const c = held(lo, hi, r);
    for (let k: i32 = 1; k <= c; k++) if (r < 8) add(k << (r * 4), r == TEN ? reds(lo, hi, k) : 0); else add(0, k << ((r - 8) * 4));
    const many = red(hi);
    if (r != TEN || many == 0) continue;
    const one = (hi & DIAMOND) != 0 ? DIAMOND : HEART;
    if (many < c) add(1 << 28, one);
    if (many == 2 && c > 2) add(2 << 28, BOTH);
    if (c - many == 2) add(2 << 28, one);
  }
  if (held(lo, hi, FOUR) > 1 && held(lo, hi, ACE) != 0) add(2 << 4, 1 << 12);
  for (let w: i32 = 1; w < 3; w++) for (let r: i32 = 0; r <= ACE; r++) {
    let a: i32 = 0, b: i32 = 0;
    for (let e = r; e <= ACE && held(lo, hi, e) >= w; e++) {
      if (e < 8) a += w << (e * 4); else b += w << ((e - 8) * 4);
      if (e == TEN) b |= reds(lo, hi, w);
      if (e - r + 1 >= (w == 1 ? run : runs)) add(a, b);
    }
  }
  if (topSeat >= 0) { const v = (next() - 0.5) * 2 * 0.05; if (!found || v > best) { bestA = 0; bestB = 0; } }
}

// ---- playing on ----------------------------------------------------------------------------------
// As `Game` in rules.ts does it, for acts that are allowed.
function team(p: i32): i32 { return heart == p || diamond == p ? 1 : 0; }
/** The order in which the players went out decides, see `finish` in rules.ts. Only the points of `asked` are kept. */
let asked: i32 = 0;
function finish(done: i32, gave: bool): void {
  const solo = heart == diamond;
  let left: i32 = 0, first: i32 = 4, second: i32 = 0;
  for (let p: i32 = 0; p < 4; p++) if (team(p) != done && i32r(COUNT, p) != 0) left++;
  if (!gave) {
    // Whoever still has cards comes after the others, and of those the holders of the red tens come last.
    let place = outs;
    for (let t: i32 = 0; t < 2; t++) for (let p: i32 = 0; p < 4; p++) if (i32r(COUNT, p) != 0 && team(p) == t) i32w(OUT, place++, p);
    first = 0;
    for (let i: i32 = 0; i < 4; i++) if (team(i32r(OUT, i)) == 1) { if (first == 0) first = i + 1; else second = i + 1; }
  }
  const last = (solo ? first : second) == 4, both = first + second;
  let won: i32 = 0;
  if (solo) won = first == 1 ? 3 : rule == 2 ? 2 - first : last ? (rule == 1 ? -4 : -1) : left;
  else if (rule == 2) won = 5 - both;
  else won = !last ? left : first == 3 ? (rule == 1 ? -4 : -2) : 0;
  const k = each * times * (solo && first == 1 ? spring : 1);
  if (!solo) points = (team(asked) == 1 ? won : -won) * k;
  else if (team(asked) == 1) points = (won > 0 ? won : 3 * won) * k;
  else points = won > 0 ? (team(asked) != done && i32r(COUNT, asked) != 0 ? -k : 0) : -won * k;
  phase = OVER;
}
function nextAsked(): void {
  if (queued > 0) { at = i32r(QUEUE, 0); queued--; for (let i: i32 = 0; i < queued; i++) i32w(QUEUE, i, i32r(QUEUE, i + 1)); return; }
  phase = PLAY; at = lead;
}
/** `p` has won the round and leads. If they are out, the next with cards does. */
function wins(p: i32): void { while (i32r(COUNT, p) == 0) p = (p + 1) % 4; topSeat = -1; passes = 0; at = p; }
/** On to the next with cards, or a fresh start when nobody wanted to beat what lies there. */
function follow(from: i32): void {
  let live: i32 = 0, p = from;
  for (let q: i32 = 0; q < 4; q++) if (i32r(COUNT, q) != 0 && q != topSeat) live++;
  if (passes >= live) { wins(topSeat); return; }
  do p = (p + 1) % 4; while (i32r(COUNT, p) == 0 || p == topSeat);
  at = p;
}
/** Everybody sees how the one whose side is known is treated. Once both are known there is nothing more to learn. */
function meet(p: i32, how: i32): void {
  if (open || seenH == seenD || topSeat != (seenH ? heart : diamond)) return;
  const i = p * 4 + how + ((topN == 1 ? topHigh < ACE - 1 : topN == 2 && topHigh < TEN) ? 0 : 1);
  i32w(MET, i, i32r(MET, i) + 1);
}
function lay(p: i32, a: i32, b: i32): void {
  if (topSeat >= 0 && topSeat != p) meet(p, 2);
  read(a, b);
  i32w(HANDS, p * 2, i32r(HANDS, p * 2) - a); i32w(HANDS, p * 2 + 1, i32r(HANDS, p * 2 + 1) - b); i32w(COUNT, p, i32r(COUNT, p) - n);
  if ((b & HEART) != 0) seenH = true;
  if ((b & DIAMOND) != 0) seenD = true;
  topSeat = p; topKind = kind; topHigh = high; topN = n; topBlack = black; topRank = lowest(a, b); passes = 0;
  if (i32r(COUNT, p) != 0) return;
  i32w(OUT, outs++, p);
  // Then all is decided: the others can only take the places that are left.
  const t = team(p);
  for (let q: i32 = 0; q < 4; q++) if (team(q) == t && i32r(COUNT, q) != 0) return;
  finish(t, false);
}
/** Somebody else with at least `k` of a rank. */
function holder(r: i32, k: i32, but: i32): i32 { for (let p: i32 = 0; p < 4; p++) if (p != but && held(i32r(HANDS, p * 2), i32r(HANDS, p * 2 + 1), r) >= k) return p; return -1; }
/** `at` does this: lays cards, or says yes or no to what it is asked. */
function act(yes: bool, a: i32, b: i32): void {
  const p = at;
  if (phase == YIELD) {
    if (yes) { times = 1; finish(0, true); return; }
    phase = RAISE; queued = 0;
    for (let i: i32 = 0; i < 4; i++) { const q = (lead + i) % 4; if (team(q) != bold) i32w(QUEUE, queued++, q); }
    nextAsked();
  } else if (phase == RAISE) { if (yes) { times = 4; queued = 0; } nextAsked(); }
  else if (phase == PLAY) {
    if ((a | b) == 0) { meet(p, 0); passes++; follow(p); return; }
    const last = topSeat >= 0 && topKind == REDS;
    lay(p, a, b);
    if (phase == OVER) return;
    // Black tens upon red tens are the last word: nobody is asked, and whoever laid them leads.
    if (last) { wins(p); return; }
    if (topN == 1) { const other = holder(topRank, 2, p); if (other >= 0) { phase = FORK; at = other; return; } }
    follow(p);
  } else {
    const was = phase, r = topRank, k: i32 = was == FORK ? 2 : 1;
    phase = PLAY;
    if (!yes) { if (was == HOOK) wins(topSeat); else follow(topSeat); return; }
    if (r < 8) lay(p, k << (r * 4), r == TEN ? reds(i32r(HANDS, p * 2), i32r(HANDS, p * 2 + 1), k) : 0); else lay(p, 0, k << ((r - 8) * 4));
    if (phase == OVER) return;
    const other = was == FORK ? holder(r, 1, p) : -1;
    if (other >= 0) { phase = HOOK; at = other; } else wins(p);
  }
}
/** How gladly `at` says yes to what it is asked, as `urge` in bots.ts has it. Above 0 it does. */
function urge(): f64 {
  const p = at, a = i32r(HANDS, p * 2), b = i32r(HANDS, p * 2 + 1);
  if (phase == YIELD) return rounds(a, b) - 7;
  me = p;
  if (phase == RAISE) { const k = red(b); return (k == 1 ? dare1 - 0.4 : k == 2 ? dare2 - 0.4 : known(heart, seenH) == known(diamond, seenD) ? 1.5 : 1.9) - rounds(a, b); }
  const r = topRank, k = fewer(phase == FORK ? 2 : 1, held(a, b, r)), ranks = b & RANKS;
  if (k == i32r(COUNT, p)) return 99;
  let tens = red(b);
  // Of the cards that are guessed the red tens come first, of its own the black ones. They are only weighed so, and not laid.
  if (r == TEN) tens = p == asked ? fewer(tens, held(a, b, r) - k) : tens > k ? tens - k : 0;
  judge();
  return rounds(a, b) - (r < 8 ? plan(a - (k << (r * 4)), ranks, tens) : plan(a, ranks - (k << ((r - 8) * 4)), tens)) - 0.6 + 1.05 * f64r(SIDE, topSeat);
}
/** Lets `p` lay the cards told by `take`, or say yes or no, and plays the game to its end, with chance from `seed`. Gives the points of `p`. */
export function play(p: i32, yes: i32, seed: i32): i32 {
  taken();
  const a = sa, b = sb;
  begin();
  chance = seed; asked = p; at = p;
  act(yes != 0, a, b);
  for (let k: i32 = 0; k < 300 && phase != OVER; k++) {
    if (phase == PLAY) { choose(at); act(true, bestA, bestB); }
    else { const u = urge(); act(u + (next() - 0.5) * 2 * 0.05 > 0, 0, 0); }
  }
  return points;
}
