// What a place is good for, kept up to date while the computer tries things out, and how it looks ahead. `bunx syndroo wasm
// games/gomoku/src/mind.ts` makes it into WebAssembly (mind.wasm.ts), which is what people get, and where a browser has none it runs as it
// stands here, with the same moves. So it keeps to what both understand: functions, numbers and lists in one memory, see "Heavy sums" in
// the docs of the engine. For every empty place, side and direction there is one number that says what stands around it, and a table says
// what a plug there would make of it. See bots.ts for how it is begun.
import { i8r, i8w, i16r, i16w, i32r, i32w, memory } from 'syndroo/wasm';

/** What comes of a plug here, along one line. `LONG` is one too many for the side with the strict rules. */
const NONE: i32 = 0, TWO: i32 = 1, OPEN_TWO: i32 = 2, THREE: i32 = 3, OPEN_THREE: i32 = 4, FOUR: i32 = 5, OPEN_FOUR: i32 = 6, FIVE: i32 = 7, LONG: i32 = 8;
const WIN: i32 = 1000000;
/** Below these worths no place can make a full row, or an open four. See `WORTH`. */
const HAS_FIVE: i32 = 1500, HAS_OPEN: i32 = 340, HAS_FOUR: i32 = 1;
/** A board has at most 19 by 19 places, and a row at most 6. */
const ALL: i32 = 361, WAYS: i32 = 4, CELLS: i32 = 729, DEEP: i32 = 40;

/** What that is worth to somebody who does not look further ahead. */
const WORTH = memory.data(4 * 9, 4);
/** For every number that says what stands around a place, what a plug makes of it and one more, or 0 if nobody asked yet: first for the side with the strict rules. */
const KNOWN = memory.data(2 * 531441), POW = memory.data(4 * 13, 4);
/** A line while `find` looks at it. It asks about lines with one plug more, so there is one for each depth. */
const LINE = memory.data(16 * 16);
const BOARD = memory.data(361);
/** By side, then place and direction. */
const MADE = memory.data(2 * 4 * 361), KEYS = memory.data(4 * 2 * 4 * 361, 4);
/** What each empty place is worth to each side, and all of them together. */
const VALUE = memory.data(4 * 2 * 361, 4), SUM = memory.data(8, 4);
/** The places around each one, by direction: -1 beyond the edge. */
const NEAR = memory.data(2 * 361 * 4 * 12, 2), DX = memory.data(4), DY = memory.data(4);
/** For each ply the places to think about, and for each step of a chain those that make a four. */
const LISTS = memory.data(2 * 40 * 361, 2), FOURS = memory.data(2 * 40 * 361, 2), ORDER = memory.data(4 * 361, 4);

let n_: i32 = 15, all_: i32 = 225, need: i32 = 5, strict = false, tabled: i32 = 0, turn: i32 = 0, first_: i32 = -1, result_: i32 = 0, width: i32 = 8;
let nodes: i32 = 0, most: f64 = 0, left: f64 = 0;

/** Once. */
export function init(): void {
  i32w(WORTH, TWO, 2); i32w(WORTH, OPEN_TWO, 9); i32w(WORTH, THREE, 12); i32w(WORTH, OPEN_THREE, 46); i32w(WORTH, FOUR, 60); i32w(WORTH, OPEN_FOUR, 420); i32w(WORTH, FIVE, 1600); i32w(WORTH, LONG, -20);
  for (let i: i32 = 0, p: i32 = 1; i < 13; i++) { i32w(POW, i, p); p *= 3; }
  i8w(DX, 0, 1); i8w(DX, 2, 1); i8w(DX, 3, 1); i8w(DY, 1, 1); i8w(DY, 2, 1); i8w(DY, 3, -1);
}
function digit(key: i32, i: i32): i32 { return ((key / i32r(POW, i)) | 0) % 3; }
/** How long the row through the middle is that goes through `c`, or 0. */
function long(line: i32, c: i32): i32 {
  let a = c, b = c;
  while (a > 0 && i8r(LINE, line + a - 1) == 1) a--;
  while (b < need * 2 && i8r(LINE, line + b + 1) == 1) b++;
  return a <= need && b >= need ? b - a + 1 : 0;
}
/** What a plug makes of a line. `key` has a digit for each place around: 0 free, 1 one's own, 2 the other one or the edge. `side` 1 wins with more than enough too. */
function told(side: i32, key: i32, depth: i32): i32 {
  const at = side * 531441 + key;
  let k = i8r(KNOWN, at);
  if (k == 0) { k = find(side == 0 && strict, side, key, depth) + 1; i8w(KNOWN, at, k); }
  return k - 1;
}
function find(exact: bool, side: i32, key: i32, depth: i32): i32 {
  const line = depth * 16;
  for (let i: i32 = 0; i <= need * 2; i++) i8w(LINE, line + i, i == need ? 1 : digit(key, i < need ? i : i - 1));
  const n = long(line, need);
  if (n == need || (n > need && !exact)) return FIVE;
  if (n > need) return LONG;
  let full: i32 = 0, best: i32 = 0;
  for (let i: i32 = 1; i < need * 2; i++) if (i8r(LINE, line + i) == 0) { i8w(LINE, line + i, 1); const r = long(line, i); i8w(LINE, line + i, 0); if (r == need || (r > need && !exact)) full++; }
  if (full != 0) return full > 1 ? OPEN_FOUR : FOUR;
  for (let i: i32 = 0; i < need * 2; i++) if (digit(key, i) == 0) { const v = told(side, key + i32r(POW, i), depth + 1); if (v != FIVE && v > best) best = v; }
  return best == OPEN_FOUR ? OPEN_THREE : best == FOUR ? THREE : best == OPEN_THREE ? OPEN_TWO : best == THREE ? TWO : NONE;
}

/** An empty board of `n` by `n` where so many in a row win. `renju`: whoever begins has the strict rules. */
export function clear(n: i32, row: i32, renju: i32): void {
  n_ = n; all_ = n * n; need = row; strict = renju != 0; turn = 0;
  const kind = row * 2 + (strict ? 1 : 0), wide = row * 2;
  if (tabled != kind) { tabled = kind; for (let i: i32 = 0; i < 2 * 531441; i++) i8w(KNOWN, i, 0); }
  for (let p: i32 = 0; p < all_; p++) { i8w(BOARD, p, -1); i32w(VALUE, p, 0); i32w(VALUE, ALL + p, 0); }
  i32w(SUM, 0, 0); i32w(SUM, 1, 0);
  for (let p: i32 = 0; p < all_; p++) for (let d: i32 = 0; d < WAYS; d++) {
    const at = p * 4 + d;
    let key: i32 = 0;
    for (let i: i32 = 0; i < wide; i++) {
      const k = i < row ? i - row : i - row + 1, x = p % n + i8r(DX, d) * k, y = ((p / n) | 0) + i8r(DY, d) * k, out = x < 0 || y < 0 || x >= n || y >= n;
      i16w(NEAR, at * 12 + i, out ? -1 : y * n + x);
      if (out) key += 2 * i32r(POW, i);
    }
    for (let c: i32 = 0; c < 2; c++) { i32w(KEYS, c * 4 * ALL + at, key); i8w(MADE, c * 4 * ALL + at, told(c, key, 0)); }
  }
  for (let p: i32 = 0; p < all_; p++) weigh(p);
}
export function turns(who: i32): void { turn = who; }
function weigh(p: i32): void {
  for (let c: i32 = 0; c < 2; c++) {
    const q = c * 4 * ALL + p * 4, v = i8r(BOARD, p) == -1 ? i32r(WORTH, i8r(MADE, q)) + i32r(WORTH, i8r(MADE, q + 1)) + i32r(WORTH, i8r(MADE, q + 2)) + i32r(WORTH, i8r(MADE, q + 3)) : 0;
    i32w(SUM, c, i32r(SUM, c) + v - i32r(VALUE, c * ALL + p));
    i32w(VALUE, c * ALL + p, v);
  }
}
function shift(p: i32, who: i32, sign: i32): void {
  const wide = need * 2;
  for (let d: i32 = 0; d < WAYS; d++) for (let i: i32 = 0; i < wide; i++) {
    const q = i16r(NEAR, (p * 4 + d) * 12 + i);
    if (q < 0) continue;
    // Seen from there, this place lies on the other side.
    const by = i32r(POW, wide - 1 - i) * sign, at = q * 4 + d, a = at + who * 4 * ALL, b = at + (1 - who) * 4 * ALL;
    i32w(KEYS, a, i32r(KEYS, a) + by); i32w(KEYS, b, i32r(KEYS, b) + 2 * by);
    if (i8r(BOARD, q) != -1) continue;
    i8w(MADE, at, told(0, i32r(KEYS, at), 0));
    i8w(MADE, at + 4 * ALL, told(1, i32r(KEYS, at + 4 * ALL), 0));
    weigh(q);
  }
}
export function put(p: i32): void { const who = turn; i8w(BOARD, p, who); weigh(p); shift(p, who, 1); turn = 1 - who; }
export function back(p: i32): void {
  const who = i8r(BOARD, p);
  i8w(BOARD, p, -1);
  shift(p, who, -1);
  for (let c: i32 = 0; c < 2; c++) for (let at = c * 4 * ALL + p * 4, d: i32 = 0; d < WAYS; d++) i8w(MADE, at + d, told(c, i32r(KEYS, at + d), 0));
  weigh(p);
  turn = who;
}
/** What a plug of `who` makes at a place in one direction. */
export function made(who: i32, p: i32, d: i32): i32 { return i8r(MADE, (who * ALL + p) * 4 + d); }
/** The best that it makes there. Too long a row counts only if there is no full one. */
export function best(who: i32, p: i32): i32 { let b: i32 = 0, long = false; for (let d: i32 = 0; d < WAYS; d++) { const m = made(who, p, d); if (m == LONG) long = true; else if (m > b) b = m; } return b == FIVE || !long ? b : LONG; }
export function worth(who: i32, p: i32): i32 { return i32r(VALUE, who * ALL + p); }
export function sum(who: i32): i32 { return i32r(SUM, who); }

// ---- the strict rules, as `foul` in rules.ts has them ----
/** What is `k` steps from `p`: a side, -1, or 2 beyond the edge. */
function step(p: i32, d: i32, k: i32): i32 { const x = p % n_ + i8r(DX, d) * k, y = ((p / n_) | 0) + i8r(DY, d) * k; return x < 0 || y < 0 || x >= n_ || y >= n_ ? 2 : i8r(BOARD, y * n_ + x); }
function behind(d: i32): i32 { return i8r(DX, d) + i8r(DY, d) * n_; }
/** How many of side 0 stand in a row through `p`, as if there were one. */
function run(p: i32, d: i32): i32 { let b: i32 = 0, on: i32 = 0; while (step(p, d, -b - 1) == 0) b++; while (step(p, d, on + 1) == 0) on++; return b + on + 1; }
/** How many empty places on this line would make the row full: 2 that go with four side by side count as 3. */
function ends(p: i32, d: i32): i32 {
  let n: i32 = 0, from: i32 = 0, span: i32 = 0;
  for (let way: i32 = -1; way < 2; way += 2) for (let k: i32 = 1; k < need; k++) {
    const w = step(p, d, way * k);
    if (w == 0) continue;
    // A row has no gap, so what lies behind the first free place is of no use.
    if (w == -1 && run(p + way * k * behind(d), d) == need) { if (n++ == 0) from = way * k; else span = way * k - from; }
    break;
  }
  return n == 2 && span == need ? 3 : n;
}
/** Whether the side with the strict rules may not go to `p`. */
function foul(p: i32, deep: i32): bool {
  if (i8r(BOARD, p) != -1) return false;
  let over = false;
  for (let d: i32 = 0; d < WAYS; d++) { const r = run(p, d); if (r == need) return false; if (r > need) over = true; }
  if (over) return true;
  i8w(BOARD, p, 0);
  let fours: i32 = 0, threes: i32 = 0;
  for (let d: i32 = 0; d < WAYS; d++) {
    const e = ends(p, d);
    // Four side by side with both ends free are one four, all others with two ways to go on are two.
    if (e != 0) { fours += e == 2 ? 2 : 1; continue; }
    if (deep > 5) continue;
    // A three counts when one more makes four with both ends free, at a place where that is allowed.
    let three = false;
    for (let way: i32 = -1; way < 2 && !three; way += 2) for (let k: i32 = 1; k < need - 1; k++) {
      const w = step(p, d, way * k);
      if (w == 0) continue;
      if (w != -1) break;
      const q = p + way * k * behind(d);
      if (run(q, d) == need - 1) { i8w(BOARD, q, 0); const both = ends(q, d) == 3; i8w(BOARD, q, -1); if (both && !foul(q, deep + 1)) three = true; }
      break;
    }
    if (three) threes++;
  }
  i8w(BOARD, p, -1);
  return fours > 1 || threes > 1;
}
/** May break the strict rules, so that somebody should look. */
function risky(p: i32): bool { let n: i32 = 0; for (let d: i32 = 0; d < WAYS; d++) { const m = made(0, p, d); if (m == LONG || m == OPEN_FOUR) return true; if (m >= OPEN_THREE && m < FIVE) n++; } return n > 1; }
/** Whether the strict rules let `who` go there. */
export function may(who: i32, p: i32): bool { return who == 1 || !strict || !risky(p) || !foul(p, 0); }

// ---- looking ahead ----
/** How many places there are where `who` fills a row. `which` tells the first. */
export function fives(who: i32): i32 { let n: i32 = 0; first_ = -1; for (let p: i32 = 0; p < all_; p++) if (i32r(VALUE, who * ALL + p) > HAS_FIVE && best(who, p) == FIVE) { if (n++ == 0) first_ = p; } return n; }
export function which(): i32 { return first_; }
/** Before a question: how many positions to look at, and how many places to think about in each. */
export function begin(positions: f64, places: i32): void { nodes = 0; most = positions; width = places; }
/** Whether it has looked at all it may. */
export function enough(): bool { return nodes > most; }
export function seen(): i32 { return nodes; }
/** A win by nothing but fours, which the other one has to answer every time: its first move, or -1. */
export function chain(who: i32, deep: i32, positions: f64): i32 { left = positions; return link(who, deep); }
function link(who: i32, deep: i32): i32 {
  if (fives(who) != 0) return first_;
  if (deep <= 0 || left-- <= 0) return -1;
  const threats = fives(1 - who), threat = first_, at = min_(deep, DEEP - 1) * ALL;
  if (threats > 1) return -1;
  let n: i32 = 0;
  for (let p: i32 = 0; p < all_; p++) if (i32r(VALUE, who * ALL + p) > HAS_FOUR && (threats == 0 || p == threat)) { const b = best(who, p); if ((b == FOUR || b == OPEN_FOUR) && may(who, p)) { i16w(FOURS, at + n++, p); } }
  // The best first. They stand in the order of the board, and of two that are worth the same the first stays first.
  for (let i: i32 = 1; i < n; i++) { const p = i16r(FOURS, at + i), v = i32r(VALUE, who * ALL + p); let j = i; for (; j > 0 && i32r(VALUE, who * ALL + i16r(FOURS, at + j - 1)) < v; j--) i16w(FOURS, at + j, i16r(FOURS, at + j - 1)); i16w(FOURS, at + j, p); }
  for (let i: i32 = 0; i < n; i++) {
    const p = i16r(FOURS, at + i);
    put(p);
    const ways = fives(who), answer = first_;
    let won = false;
    if (ways != 0 && fives(1 - who) == 0) {
      if (ways > 1 || !may(1 - who, answer)) won = true;
      else { put(answer); won = link(who, deep - 1) >= 0; back(answer); }
    }
    back(p);
    if (won) return p;
  }
  return -1;
}
function min_(a: i32, b: i32): i32 { return a < b ? a : b; }
/**
 * How many places to think about, the likeliest first, which `place` tells. Or -1 when it is plain to see what comes of it, which
 * `outcome` tells.
 */
export function places(ply: i32, wide: i32): i32 {
  const me = turn, you = 1 - me, at = min_(ply, DEEP - 1) * ALL;
  let must: i32 = -1, two = false, open = false, danger = false, n: i32 = 0;
  // Looks over the board once. The worths tell where it may pay to look closely.
  for (let p: i32 = 0; p < all_; p++) {
    const x = i32r(VALUE, me * ALL + p), y = i32r(VALUE, you * ALL + p);
    if (x + y <= 0) continue;
    if (x > HAS_OPEN) { const m = best(me, p); if (m == FIVE) { result_ = WIN - ply; return -1; } if (m == OPEN_FOUR && !open) open = may(me, p); }
    if (y > HAS_OPEN) { const m = best(you, p); if (m == FIVE) { if (must >= 0) two = true; must = p; } else if (m == OPEN_FOUR && !danger) danger = may(you, p); }
    i32w(ORDER, p, x * 9 + y * 8);
    i16w(LISTS, at + n++, p);
  }
  if (must >= 0) { if (two || !may(me, must)) { result_ = -(WIN - ply - 1); return -1; } i16w(LISTS, at, must); return 1; }
  if (open) { result_ = WIN - ply - 2; return -1; }
  // An open three has to be stopped where it could go on, or answered with a four.
  if (danger) { let k: i32 = 0; for (let i: i32 = 0; i < n; i++) { const p = i16r(LISTS, at + i), x = best(me, p), y = best(you, p); if (x == FOUR || y == FOUR || y == OPEN_FOUR) i16w(LISTS, at + k++, p); } n = k; }
  let out: i32 = 0;
  for (let i: i32 = 0; i < n && out < wide; i++) {
    let j = i;
    for (let k = i + 1; k < n; k++) { const p = i16r(LISTS, at + k), q = i16r(LISTS, at + j), d = i32r(ORDER, p) - i32r(ORDER, q); if (d > 0 || (d == 0 && p < q)) j = k; }
    const p = i16r(LISTS, at + j);
    i16w(LISTS, at + j, i16r(LISTS, at + i));
    if (may(me, p)) { i16w(LISTS, at + i, i16r(LISTS, at + out)); i16w(LISTS, at + out++, p); }
  }
  return out;
}
/** Those of `places(0, …)`. */
export function place(i: i32): i32 { return i16r(LISTS, i); }
export function outcome(): i32 { return result_; }
function stands(): f64 { return i32r(SUM, turn) * 1.2 - i32r(SUM, 1 - turn); }
/** How good it is for whoever has to move. */
export function look(depth: i32, low: f64, high: f64, ply: i32): f64 {
  if (++nodes > most) return stands();
  const n = places(ply, width), at = ply * ALL;
  if (n < 0) return result_;
  if (n == 0) return 0;
  // A forced answer costs nothing, so that a threat cannot push the end out of sight.
  const forced = n == 1;
  if ((depth <= 0 && !forced) || ply > 30) return stands();
  let top: f64 = 0;
  for (let i: i32 = 0; i < n; i++) {
    const p = i16r(LISTS, at + i);
    put(p);
    const v = i == 0 ? -look(depth - (forced ? 0 : 1), -high, -low, ply + 1) : narrow(depth - 1, low, high, ply + 1);
    back(p);
    if (i == 0 || v > top) top = v;
    if (v > low) low = v;
    if (low >= high || nodes > most) break;
  }
  return top;
}
/** Only asks whether it is better than what there is, and looks closely if so. */
export function narrow(depth: i32, low: f64, high: f64, ply: i32): f64 { const v = -look(depth, -low - 1, -low, ply); return v > low && v < high ? -look(depth, -high, -low, ply) : v; }
