// How the computer judges a hand and a play, and a whole game played to its end that way. `bunx syndroo wasm games/admin/src/mind.ts`
// makes it into WebAssembly (mind.wasm.ts), which is what people get, and where a browser has none it runs as it stands here, with the
// same choices. So it keeps to what both understand: functions, numbers and lists in one memory, see "Heavy sums" in the docs of the
// engine. A hard player plays dozens of games for one turn. See bots.ts for how it is begun.
import { f64r, f64w, i32r, i32w, memory, mul } from 'syndroo/wasm';

// Suits make no difference here, so cards are how many there are of each rank: four bits for each, from the three to the ten in a lower
// number and the rest in an upper one.
const ACE: i32 = 11, TWO: i32 = 12, GREY: i32 = 13, COLOUR: i32 = 14;
const SINGLE: i32 = 1, PAIR: i32 = 2, THREE: i32 = 3, RUN: i32 = 6, RUNS: i32 = 7, PLANE: i32 = 8, FOUR1: i32 = 11, FOUR2: i32 = 12, BOMB: i32 = 13, ROCKET: i32 = 14;
/** Everybody's cards and how often each has laid some: of the position that is asked about, and of the one that is played on. */
const HANDS0 = memory.data(4 * 6, 4), COUNT0 = memory.data(4 * 3, 4), LAID0 = memory.data(4 * 3, 4), HANDS = memory.data(4 * 6, 4), COUNT = memory.data(4 * 3, 4), LAID = memory.data(4 * 3, 4);
/** What hands have been found to need. A new one takes the place of an old one. */
const SLOTS: i32 = 32768, KEYS = memory.data(4 * 2 * 32768, 4), VALUES = memory.data(8 * 32768, 8);
/** What singles and pairs cost, and how many of them the threes of a plane take along. */
const ONES = memory.data(8 * 16, 8), TWOS = memory.data(8 * 16, 8), PLANES = memory.data(4 * 32, 4);
let run: i32 = 5, runs: i32 = 3, plane: i32 = 2;
/** Who is the admin, how many have passed in a row, and what lies there to be beaten, and who laid it, or -1. */
let admin: i32 = 0, passes0: i32 = 0, passes: i32 = 0, doubled: i32 = 0;
let topSeat0: i32 = -1, topKind0: i32 = 0, topHigh0: i32 = 0, topN0: i32 = 0, topSeat: i32 = -1, topKind: i32 = 0, topHigh: i32 = 0, topN: i32 = 0;
/** What `read` found, what `wings` found, the cards told by `take`, and the best play so far. */
let kind: i32 = 0, high: i32 = 0, n: i32 = 0, wa: i32 = 0, wb: i32 = 0, ta: i32 = 0, tb: i32 = 0, best: f64 = 0, bestA: i32 = 0, bestB: i32 = 0, found = false;
let me: i32 = 0, lo: i32 = 0, hi: i32 = 0, now: f64 = 0, least: f64 = 0, chance: i32 = 0;

/** The rules of the table, see `HOUSE` in rules.ts. */
export function house(a: i32, b: i32, c: i32): void {
  if (a == run && b == runs && c == plane) return;
  run = a; runs = b; plane = c;
  for (let i: i32 = 0; i < SLOTS * 2; i++) i32w(KEYS, i, 0);
}
export function clear(lead: i32, passed: i32): void { for (let i: i32 = 0; i < 3; i++) i32w(LAID0, i, 0); gather(); admin = lead; passes0 = passed; topSeat0 = -1; }
export function gather(): void { for (let i: i32 = 0; i < 6; i++) i32w(HANDS0, i, 0); }
export function hold(p: i32, r: i32): void { const i = p * 2 + (r >> 3); i32w(HANDS0, i, i32r(HANDS0, i) + (1 << ((r & 7) * 4))); }
/** How many cards somebody has, known or not. */
export function counts(p: i32, k: i32): void { i32w(COUNT0, p, k); }
export function laid(p: i32, k: i32): void { i32w(LAID0, p, k); }
export function top(seat: i32, k: i32, h: i32, many: i32): void { topSeat0 = seat; topKind0 = k; topHigh0 = h; topN0 = many; }
/** Puts a card of this rank to those that `worth`, `need` and `play` are about. They begin anew after it. */
export function take(r: i32): void { if (r < 8) ta += 1 << (r * 4); else tb += 1 << ((r - 8) * 4); }
function begin(): void {
  for (let i: i32 = 0; i < 6; i++) i32w(HANDS, i, i32r(HANDS0, i));
  for (let i: i32 = 0; i < 3; i++) { i32w(LAID, i, i32r(LAID0, i)); i32w(COUNT, i, i32r(COUNT0, i)); }
  passes = passes0; doubled = 0; topSeat = topSeat0; topKind = topKind0; topHigh = topHigh0; topN = topN0;
}

/** Of eight numbers of four bits, the sum. */
function all(x: i32): i32 { x = (x & 0x0f0f0f0f) + ((x >>> 4) & 0x0f0f0f0f); return (x + (x >>> 8) + (x >>> 16) + (x >>> 24)) & 255; }
function held(a: i32, b: i32, r: i32): i32 { return r < 8 ? (a >>> (r * 4)) & 15 : (b >>> ((r - 8) * 4)) & 15; }
function down(r: i32, k: i32): i32 { return r < 8 ? k << (r * 4) : 0; }
function up(r: i32, k: i32): i32 { return r < 8 ? 0 : k << ((r - 8) * 4); }
/** The same numbers as the engine's `Rng`. */
function next(): f64 {
  chance = (chance + 0x6d2b79f5) | 0;
  let t = mul(chance ^ (chance >>> 15), 1 | chance);
  t = (t + mul(t ^ (t >>> 7), 61 | t)) ^ t;
  t = (t ^ (t >>> 14)) | 0;
  return (t < 0 ? t + 4294967296.0 : t) / 4294967296.0;
}

// ---- what cards are ------------------------------------------------------------------------------
/** Whether this beats what lies there. If so it is what the cards are. */
function beats(k: i32, h: i32): bool {
  if (topSeat >= 0) { if (topKind == ROCKET) return false; if (k != ROCKET && (k == topKind ? n != topN || h <= topHigh : k != BOMB)) return false; }
  kind = k; high = h;
  return true;
}
/** What these cards are when laid now, as `read` in rules.ts has it. */
function read(a: i32, b: i32): bool {
  n = all(a) + all(b);
  if (n == 0) return false;
  let used: i32 = 0, low: i32 = -1, h: i32 = 0, same = true, k: i32 = 0, four: i32 = -1, odd = false;
  for (let r: i32 = 0; r <= COLOUR; r++) {
    const c = held(a, b, r);
    if (c == 0) continue;
    if (low < 0) { low = r; k = c; } else if (c != k) same = false;
    if (c == 4 && four < 0) four = r;
    used++; h = r;
  }
  const row = h - low + 1 == used && h <= ACE, jokers = (b & 0x0ff00000) == 0x01100000;
  if (n == 1 && beats(SINGLE, h)) return true;
  if (n == 2 && jokers && beats(ROCKET, h)) return true;
  if (n == 2 && same && k == 2 && beats(PAIR, h)) return true;
  if (n == 4 && same && k == 4 && beats(BOMB, h)) return true;
  if (row && same && k == 1 && n >= run && beats(RUN, h)) return true;
  if (row && same && k == 2 && n >= runs * 2 && beats(RUNS, h)) return true;
  // Threes in a row, one or more, bare, with a card each, or with a pair each. What goes with them is of other ranks.
  for (let w: i32 = 0; w < 3; w++) {
    if (n % (3 + w) != 0 || (w == 1 && jokers)) continue;
    const m = (n / (3 + w)) | 0;
    for (let r = (m > 1 ? ACE : TWO) - m + 1; r >= 0; r--) {
      let ok = true;
      for (let i = r; i < r + m; i++) if (held(a, b, i) != 3) { ok = false; break; }
      if (!ok) continue;
      if (w == 2) { odd = false; for (let i: i32 = 0; i <= COLOUR; i++) { const c = held(a, b, i); if ((i < r || i >= r + m) && c != 0 && c != 2) odd = true; } if (odd) continue; }
      if (beats((m > 1 ? PLANE : THREE) + w, r + m - 1)) return true;
      break;
    }
  }
  if (four < 0) return false;
  if (n == 6 && !jokers && beats(FOUR1, four)) return true;
  if (n != 8 || used != 3) return false;
  for (let r: i32 = 0; r <= COLOUR; r++) { const c = held(a, b, r); if (r != four && c != 0 && c != 2) return false; }
  return beats(FOUR2, four);
}

// ---- how good a hand is --------------------------------------------------------------------------
/** How many rounds a group costs: a whole one when others will surely beat it, less than none when it wins one. */
function one(r: i32): f64 { return r == COLOUR ? 0.05 : r == GREY ? 0.2 : r == TWO ? 0.35 : r == ACE ? 0.62 : r == ACE - 1 ? 0.86 : 1.03 - r * 0.012; }
function two(r: i32): f64 { return r == TWO ? 0.12 : r == ACE ? 0.4 : r == ACE - 1 ? 0.65 : 1.02 - r * 0.018; }
function three(r: i32): f64 { return r == TWO ? 0 : r == ACE ? 0.25 : 0.88 - r * 0.035; }
/** Without rows: singles, pairs, threes that take some of them along, and bombs. The first `planes` of `PLANES` want some too. */
function loose(a: i32, b: i32, planes: i32): f64 {
  let singles: i32 = 0, pairs: i32 = 0, threes: i32 = 0, sum: f64 = 0, long: i32 = 1;
  for (let r: i32 = 0; r <= TWO; r++) {
    const c = held(a, b, r);
    if (c == 1) f64w(ONES, singles++, one(r)); else if (c == 2) f64w(TWOS, pairs++, two(r)); else if (c == 3) { sum += three(r); threes++; } else if (c == 4) sum += -0.35;
  }
  const grey = held(a, b, GREY) != 0, colour = held(a, b, COLOUR) != 0;
  if (grey && colour) sum += -0.5; else if (grey) f64w(ONES, singles++, one(GREY)); else if (colour) f64w(ONES, singles++, one(COLOUR));
  // The lowest cost most, and they come first. The longest planes choose first.
  let i: i32 = 0, j: i32 = 0;
  for (let k: i32 = 0; k < planes; k++) if (i32r(PLANES, k) > long) long = i32r(PLANES, k);
  for (let m = long; m > 0; m--) {
    let many: i32 = m == 1 ? threes : 0;
    for (let k: i32 = 0; k < planes; k++) if (i32r(PLANES, k) == m) many++;
    for (; many > 0; many--) {
      let s: f64 = -1, p: f64 = -1;
      if (i + m <= singles) { s = 0; for (let k: i32 = 0; k < m; k++) s += f64r(ONES, i + k); }
      if (j + m <= pairs) { p = 0; for (let k: i32 = 0; k < m; k++) p += f64r(TWOS, j + k); }
      if (s < 0 && p < 0) continue;
      if (s >= p) i += m; else j += m;
    }
  }
  for (; i < singles; i++) sum += f64r(ONES, i);
  for (; j < pairs; j++) sum += f64r(TWOS, j);
  return sum;
}
/** Takes rows out in every way that makes sense, and counts what is left. */
function plan(a: i32, b: i32, at: i32, sum: f64, planes: i32): void {
  const v = sum + loose(a, b, planes);
  if (v < least) least = v;
  for (let i = at; i < 36; i++) {
    const w = ((i / 12) | 0) + 1, from = i % 12, few = w == 1 ? run : w == 2 ? runs : plane;
    let x = a, y = b;
    for (let h = from; h <= ACE && held(a, b, h) >= w; h++) {
      const len = h - from + 1;
      x -= down(h, w); y -= up(h, w);
      if (len < few) continue;
      if (w == 3) i32w(PLANES, planes, len);
      plan(x, y, i, sum + (w == 1 ? 0.97 - len * 0.045 - h * 0.02 : w == 2 ? 0.8 - len * 0.03 - h * 0.025 : 0.6 - len * 0.05 - h * 0.025), w == 3 ? planes + 1 : planes);
    }
  }
}
/** The fewest rounds a hand needs, as well as a player can see it. */
function rounds(a: i32, b: i32): f64 {
  let at = a ^ (a >>> 15) ^ (b << 7) ^ (b >>> 3) ^ (b >>> 12);
  at = (at ^ (at >>> 9) ^ (a << 4)) & (SLOTS - 1);
  if (i32r(KEYS, at * 2) == a && i32r(KEYS, at * 2 + 1) == b && (a | b) != 0) return f64r(VALUES, at);
  least = 1e9;
  plan(a, b, 0, 0, 0);
  i32w(KEYS, at * 2, a); i32w(KEYS, at * 2 + 1, b); f64w(VALUES, at, least);
  return least;
}
/** The same of the cards told by `take`. */
export function need(): f64 { const a = ta, b = tb; ta = 0; tb = 0; return rounds(a, b); }

// ---- choosing ------------------------------------------------------------------------------------
function foe(p: i32): bool { return p != me && (me == admin || p == admin); }
/** How good it would be to lay these, which `read` has just seen. Passing is worth 0, more is better. */
function value(a: i32, b: i32, minds: bool): f64 {
  const x = lo - a, y = hi - b;
  if ((x | y) == 0) return 100;
  const left = rounds(x, y), after = (me + 1) % 3, before = (me + 2) % 3, strong = kind == BOMB || kind == ROCKET;
  let gain = now - left, near: i32 = 17;
  if (minds) { near = 99; if (foe(after)) near = i32r(COUNT, after); if (foe(before) && i32r(COUNT, before) < near) near = i32r(COUNT, before); }
  const hurry: f64 = near <= 2 ? 0.8 : near <= 4 ? 0.4 : near <= 7 ? 0.12 : 0;
  // A bomb is best kept until the rest can follow.
  if (strong) gain += left < 1.1 ? 0.9 : -0.55 + hurry;
  if (topSeat < 0) {
    gain += n * 0.05 - high * 0.01;
    // With one or two cards left somewhere, those are not what to lead.
    if (minds && n < 3) for (let k: i32 = 0; k < 2; k++) { const p = k == 0 ? after : before; if (i32r(COUNT, p) == n) gain += foe(p) ? -1.3 + high * 0.07 : high < 8 && p == after ? 0.9 : 0.3; }
    return gain + 5;
  }
  if (foe(topSeat) || !minds) return gain + (me == admin ? 0.12 : minds ? 0.55 : 0.3) + hurry + (near == 1 && kind == SINGLE ? high * 0.08 : 0);
  // My partner leads: let them, unless what lies there is low and the admin is next.
  const low = topHigh < 9 && high < TWO && after == admin && i32r(COUNT, topSeat) > 3;
  return gain - (strong ? 2 : low ? -0.2 : 0.75 + (i32r(COUNT, topSeat) < 4 ? 0.6 : 0)) - (left < 1 ? -0.5 : 0);
}
function turn(p: i32): void { me = p; lo = i32r(HANDS, p * 2); hi = i32r(HANDS, p * 2 + 1); now = rounds(lo, hi); }
/** `p` is to be asked about, as it stands. */
export function ask(p: i32): void { begin(); turn(p); }
/** How good it is to lay the cards told by `take`. */
export function worth(minds: i32): f64 { const a = ta, b = tb; ta = 0; tb = 0; read(a, b); return value(a, b, minds != 0); }

/** One play more, with a little chance in it. */
function add(a: i32, b: i32): void {
  if (!read(a, b)) return;
  const v = value(a, b, true) + (next() - 0.5) * 2 * 0.05;
  if (!found || v > best) { found = true; best = v; bestA = a; bestB = b; }
}
/** What to give along with threes and fours: loose and low cards first, twos and jokers last. */
function wings(from: i32, to: i32, many: i32, size: i32): bool {
  let left = many;
  wa = 0; wb = 0;
  for (let late: i32 = 0; late < 2; late++) for (let k = size; k < 5; k++) for (let r: i32 = late != 0 ? TWO : 0, end: i32 = late != 0 ? (size == 1 ? COLOUR : TWO) : ACE; r <= end; r++) {
    if (left == 0) return true;
    if (held(lo, hi, r) != k || (r >= from && r <= to) || (r == COLOUR && held(wa, wb, GREY) != 0)) continue;
    const c = size == 2 ? 2 : k < left ? k : left;
    wa += down(r, c); wb += up(r, c);
    left -= size == 2 ? 1 : c;
  }
  return left == 0;
}
function give(a: i32, b: i32, from: i32, to: i32, many: i32): void { for (let size: i32 = 1; size < 3; size++) if (wings(from, to, many, size)) add(a + wa, b + wb); }
/** The best that `p` can do, in `bestA` and `bestB`: everything it can lay, in the order of `combos` in rules.ts, and passing. */
function choose(p: i32): void {
  turn(p);
  found = false; best = 0; bestA = 0; bestB = 0;
  for (let r: i32 = 0; r <= COLOUR; r++) {
    const c = held(lo, hi, r);
    for (let k: i32 = 1; k <= c; k++) add(down(r, k), up(r, k));
    if (c >= 3) give(down(r, 3), up(r, 3), r, r, 1);
    if (c == 4) give(down(r, 4), up(r, 4), r, r, 2);
  }
  if (held(lo, hi, GREY) != 0 && held(lo, hi, COLOUR) != 0) add(0, 0x01100000);
  for (let w: i32 = 1; w < 4; w++) for (let r: i32 = 0; r <= ACE; r++) {
    let a: i32 = 0, b: i32 = 0;
    for (let h = r; h <= ACE && held(lo, hi, h) >= w; h++) {
      a += down(h, w); b += up(h, w);
      if (h - r + 1 < (w == 1 ? run : w == 2 ? runs : plane)) continue;
      add(a, b);
      if (w == 3) give(a, b, r, h, h - r + 1);
    }
  }
  if (topSeat >= 0) { const v = (next() - 0.5) * 2 * 0.05; if (!found || v > best) { bestA = 0; bestB = 0; } }
}
/** Lays these, or passes when there are none. False when that was the end. */
function act(p: i32, a: i32, b: i32): bool {
  if ((a | b) == 0) { if (++passes == 2) { topSeat = -1; passes = 0; } return true; }
  read(a, b);
  topSeat = p; topKind = kind; topHigh = high; topN = n; passes = 0;
  if (kind == BOMB || kind == ROCKET) doubled++;
  i32w(HANDS, p * 2, i32r(HANDS, p * 2) - a); i32w(HANDS, p * 2 + 1, i32r(HANDS, p * 2 + 1) - b);
  i32w(COUNT, p, i32r(COUNT, p) - n); i32w(LAID, p, i32r(LAID, p) + 1);
  return i32r(COUNT, p) > 0;
}
/**
 * Lets `p` lay the cards told by `take`, or pass without any, and plays the game to its end, with chance from `seed`. More than 0 if the side
 * of `p` wins: winning counts most, doubling a little.
 */
export function play(p: i32, seed: i32): f64 {
  const a = ta, b = tb;
  ta = 0; tb = 0; chance = seed;
  begin();
  let at = p, on = act(p, a, b);
  for (let k: i32 = 0; k < 200 && on; k++) { at = (at + 1) % 3; choose(at); on = act(at, bestA, bestB); }
  if (on) return 0;
  // The other side never got to play at all, or the admin only once.
  if (at == admin ? i32r(LAID, (admin + 1) % 3) == 0 && i32r(LAID, (admin + 2) % 3) == 0 : i32r(LAID, admin) == 1) doubled++;
  return ((at == admin) == (p == admin) ? 1 : -1) * (1 + 0.25 * doubled);
}
