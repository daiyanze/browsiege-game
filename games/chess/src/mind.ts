// The board on which the computer tries its moves, and how it looks ahead. One file for two ways to run: AssemblyScript makes it into
// WebAssembly, which is what people get (mind.wasm.ts, made by `bun games/chess/tools/wasm.mjs build`), and where a browser has none it
// runs as it stands here. Both give the same move after the same number of positions. So that both understand it, it keeps to
// functions, whole numbers and the memory of memory.ts, in which all lists lie: no objects, no arrays, and `==` on whole numbers.
// Everything here is done some hundred thousand times for a single move. Say `init` and `house` before anything else, see bots.ts.
import { i8r, i8w, i16r, i16w, i32r, i32w, memory, whole } from './memory';

const PAWN: i32 = 1, KNIGHT: i32 = 2, BISHOP: i32 = 3, ROOK: i32 = 4, QUEEN: i32 = 5, KING: i32 = 6;
const MATE: i32 = 30000, FAR: i32 = 64, WIDE: i32 = 256, MASK: i32 = (1 << 19) - 1, PLIES: i32 = 104;
const RIGHTS: i32 = 13 * 64, OVER: i32 = RIGHTS + 16, TURN: i32 = OVER + 65, CHECKS: i32 = TURN + 2;
// What `sum` adds up besides the pieces and where they stand: the first number of each group in `W` of weights.ts.
const MOVE: i32 = 0, LONE: i32 = 1, TWIN: i32 = 2, LATE: i32 = 3, HELD: i32 = 4, FREE: i32 = 12, OPEN: i32 = 20, OWNKING: i32 = 28, FOEKING: i32 = 29, PAIR: i32 = 96, FILE: i32 = 97, HALF: i32 = 98, NEAR: i32 = 99, FARTHER: i32 = 100, GONE: i32 = 101, BARE: i32 = 102, DANGER: i32 = 104, HITMINOR: i32 = 120, HITMAJOR: i32 = 121, MINORHITS: i32 = 122, POST: i32 = 123;

// Filled from outside before the first search.
const PLACES = memory.data(2 * 448), W = memory.data(2 * 256), LESS = memory.data(64 * 64);
export function places(i: i32, v: i32): void { i16w(PLACES, i, v); }
export function weigh(i: i32, v: i32): void { i16w(W, i, v); }
export function less(i: i32, v: i32): void { i8w(LESS, i, v); }

const DIRS = memory.data(4 * 8, 4), EDGE = memory.data(64 * 8), STEPS = memory.data(64 * 64), ALIGNED = memory.data(64 * 64), KEEPS = memory.data(64);
const SUMS = memory.data(4 * 2 * (13 * 64 + 16 + 65 + 2 + 32), 4), SQUARES = memory.data(2 * 2 * 7 * 64, 4);
const PRICE = memory.data(4 * 7, 4), PHASE = memory.data(7), REACH = memory.data(7), AIM = memory.data(7);
// Where a knight, a king and a pawn of each side go: up to eight, and how many.
const HOPS = memory.data(64 * 8), HOPN = memory.data(64), NEXT = memory.data(64 * 8), NEXTN = memory.data(64), BITES = memory.data(128 * 2), BITEN = memory.data(128);

const AT = memory.data(64), KINGS = memory.data(4 * 2, 4), WAS = memory.data(4 * 128 * 12, 4), BITTEN = memory.data(128, 8), TALL = memory.data(16), LOW = memory.data(16), MANY = memory.data(16), AIMS = memory.data(4 * 2, 4), GAIN = memory.data(4 * 40, 4), LIFTED = memory.data(4 * 80, 4);
// What has been found out about positions: which move was best, and how good it was at least, at most or exactly.
const TLOW = memory.data(4 << 19, 4), THIGH = memory.data(4 << 19, 4), TMOVE = memory.data(4 << 19, 4), TSCORE = memory.data(2 << 19, 4), TKIND = memory.data(1 << 19, 8), TDEEP = memory.data(1 << 19);
const LISTS = memory.data(4 * 104 * 256, 4), RANKS = memory.data(4 * 104 * 256, 4), WAY = memory.data(4 << 12, 4), GOOD = memory.data(4 * 2 * 104, 4), REPLY = memory.data(4 * 13 * 64, 8), MOVED = memory.data(4 * 105, 4), STANDS = memory.data(4 * 105, 4), PAST = memory.data(4 * 13 * 64, 8), TRIED = memory.data(4 * 105 * 64, 4);

// What a mod may change, see `HOUSE` of rules.ts.
let fifty: i32 = 50, twice = true, hill = false, need: i32 = 0, kinds: i32 = 0;
const PROMOTE = memory.data(8), GAVE = memory.data(4 * 2, 4);
export function house(quiet: i32, double: i32, middle: i32, checks: i32): void { fifty = quiet; twice = double != 0; hill = middle != 0; need = checks; kinds = 0; }
/** What a pawn may become, the best first, after `house`. */
export function promotes(p: i32): void { i8w(PROMOTE, kinds++, p); }
let turn: i32 = 0, rights: i32 = 0, over: i32 = -1, quiet: i32 = 0, early: i32 = 0, late: i32 = 0, phase: i32 = 0, lo: i32 = 0, hi: i32 = 0, n_: i32 = 0, gone: i32 = 0, nodes: i32 = 0, most: i32 = 0, seed: i32 = 0x2545f491;

function abs_(v: i32): i32 { return v < 0 ? -v : v; }
function min_(a: i32, b: i32): i32 { return a < b ? a : b; }
function max_(a: i32, b: i32): i32 { return a > b ? a : b; }
function next_(): i32 { seed ^= seed << 13; seed ^= seed >>> 17; seed ^= seed << 5; return seed; }
function goes(list: usize, many: usize, s: i32, x: i32, y: i32): void { if (x >= 0 && x < 8 && y >= 0 && y < 8) { const n = i8r(many, s); i8w(list, s * 8 + n, y * 8 + x); i8w(many, s, n + 1); } }
function bites(side: i32, s: i32, x: i32, y: i32): void { if (x >= 0 && x < 8 && y >= 0 && y < 8) { const i = side * 64 + s, n = i8r(BITEN, i); i8w(BITES, i * 2 + n, y * 8 + x); i8w(BITEN, i, n + 1); } }
/** What each piece is worth on each square seen from its side, `piece * 64 + square`, in the opening and, 448 further, in the endgame. */
export function squares(): void {
  for (let i: i32 = 0; i < 896; i++) { const s = i & 63; i16w(SQUARES, i, i16r(PLACES, (i >> 6) * 32 + (s >> 3) * 4 + min_(s & 7, 7 - (s & 7)))); }
}
/** Once, after the numbers of weights.ts are in. */
export function init(): void {
  const d = DIRS; i32w(d, 0, 1); i32w(d, 1, -1); i32w(d, 2, 8); i32w(d, 3, -8); i32w(d, 4, 9); i32w(d, 5, 7); i32w(d, 6, -7); i32w(d, 7, -9);
  for (let s: i32 = 0; s < 64; s++) {
    const x = s & 7, y = s >> 3, r = 7 - x, u = 7 - y, e = s * 8;
    i8w(EDGE, e, r); i8w(EDGE, e + 1, x); i8w(EDGE, e + 2, u); i8w(EDGE, e + 3, y); i8w(EDGE, e + 4, min_(r, u)); i8w(EDGE, e + 5, min_(x, u)); i8w(EDGE, e + 6, min_(r, y)); i8w(EDGE, e + 7, min_(x, y));
    for (let t: i32 = 0; t < 64; t++) { const dx = abs_((t & 7) - x), dy = abs_((t >> 3) - y); i8w(STEPS, s * 64 + t, max_(dx, dy)); i8w(ALIGNED, s * 64 + t, dx == 0 || dy == 0 || dx == dy ? 1 : 0); }
    goes(HOPS, HOPN, s, x + 1, y + 2); goes(HOPS, HOPN, s, x + 2, y + 1); goes(HOPS, HOPN, s, x - 1, y + 2); goes(HOPS, HOPN, s, x - 2, y + 1); goes(HOPS, HOPN, s, x + 1, y - 2); goes(HOPS, HOPN, s, x + 2, y - 1); goes(HOPS, HOPN, s, x - 1, y - 2); goes(HOPS, HOPN, s, x - 2, y - 1);
    goes(NEXT, NEXTN, s, x + 1, y); goes(NEXT, NEXTN, s, x - 1, y); goes(NEXT, NEXTN, s, x, y + 1); goes(NEXT, NEXTN, s, x, y - 1); goes(NEXT, NEXTN, s, x + 1, y + 1); goes(NEXT, NEXTN, s, x - 1, y + 1); goes(NEXT, NEXTN, s, x + 1, y - 1); goes(NEXT, NEXTN, s, x - 1, y - 1);
    bites(0, s, x - 1, y + 1); bites(0, s, x + 1, y + 1); bites(1, s, x - 1, y - 1); bites(1, s, x + 1, y - 1);
    i8w(KEEPS, s, 15);
  }
  i8w(KEEPS, 0, 13); i8w(KEEPS, 4, 12); i8w(KEEPS, 7, 14); i8w(KEEPS, 56, 7); i8w(KEEPS, 60, 3); i8w(KEEPS, 63, 11);
  for (let i: i32 = 0; i < 2 * (13 * 64 + 16 + 65 + 2 + 32); i++) i32w(SUMS, i, next_());
  squares();
  const p = PRICE; i32w(p, 1, 100); i32w(p, 2, 320); i32w(p, 3, 330); i32w(p, 4, 500); i32w(p, 5, 950); i32w(p, 6, 20000);
  i8w(PHASE, 2, 1); i8w(PHASE, 3, 1); i8w(PHASE, 4, 2); i8w(PHASE, 5, 4);
  i8w(REACH, 2, 30); i8w(REACH, 3, 39); i8w(REACH, 4, 53); i8w(REACH, 5, 68);
  i8w(AIM, 2, 3); i8w(AIM, 3, 3); i8w(AIM, 4, 4); i8w(AIM, 5, 7);
}
function count(s: i32, p: i32, n: i32): void {
  const a = abs_(p), k = p < 0 ? -n : n, z = a * 64 + (p < 0 ? s ^ 56 : s), i = 2 * ((p + 6) * 64 + s);
  early += k * i16r(SQUARES, z); late += k * i16r(SQUARES, z + 448);
  phase += n * i8r(PHASE, a);
  lo ^= i32r(SUMS, i); hi ^= i32r(SUMS, i + 1);
}
export function put(s: i32, p: i32): void {
  const q = i8r(AT, s);
  if (q != 0) count(s, q, -1);
  if (p != 0) count(s, p, 1);
  i8w(AT, s, p);
  if (p == KING) i32w(KINGS, 0, s); else if (p == -KING) i32w(KINGS, 1, s);
}
/** An empty board, before the pieces are put on it. */
export function clear(): void { for (let s: i32 = 0; s < 64; s++) i8w(AT, s, 0); early = late = phase = lo = hi = n_ = 0; i32w(GAVE, 0, 0); i32w(GAVE, 1, 0); }
/** How often each side has given check, where that counts. */
export function gave(w: i32, k: i32): void { i32w(GAVE, 0, w); i32w(GAVE, 1, k); }
export function state(t: i32, r: i32, o: i32, q: i32): void { turn = t; rights = r; over = o; quiet = q; }
/** Forgets all it has found out. */
export function fresh(m: i32): void {
  most = m; nodes = 0; gone = 0;
  for (let i: i32 = 0; i <= MASK; i++) i8w(TKIND, i, 0);
  for (let i: i32 = 0; i < 2 * PLIES; i++) i32w(GOOD, i, 0);
  for (let i: i32 = 0; i < 13 * 64; i++) { i32w(REPLY, i, 0); i32w(PAST, i, 0); }
}
export function push(): void { i32w(WAY, gone++, sumLow()); }
export function pop(): void { gone--; }
export function seen(): i32 { return nodes; }
export function begin(v: i32): void { i32w(STANDS, 0, v); }

function extra(i: i32): i32 { return i32r(SUMS, 2 * (RIGHTS + rights) + i) ^ i32r(SUMS, 2 * (OVER + 1 + over) + i) ^ i32r(SUMS, 2 * (TURN + turn) + i) ^ (need != 0 ? i32r(SUMS, 2 * (CHECKS + min_(15, i32r(GAVE, 0))) + i) ^ i32r(SUMS, 2 * (CHECKS + 16 + min_(15, i32r(GAVE, 1))) + i) : 0); }
/** A number for the whole position, nearly always another one for another position. */
export function sumLow(): i32 { return lo ^ extra(0); }
function sumHigh(): i32 { return hi ^ extra(1); }

/** Whether `by` could take what stands on a square. */
function hit(s: i32, by: i32): bool {
  const k: i32 = by != 0 ? -1 : 1, e = s * 8;
  for (let i: i32 = 0, z = i8r(HOPN, s); i < z; i++) if (i8r(AT, i8r(HOPS, e + i)) == KNIGHT * k) return true;
  const o = (by ^ 1) * 64 + s;
  for (let i: i32 = 0, z = i8r(BITEN, o); i < z; i++) if (i8r(AT, i8r(BITES, o * 2 + i)) == PAWN * k) return true;
  if (i8r(STEPS, s * 64 + i32r(KINGS, by)) == 1) return true;
  for (let d: i32 = 0; d < 8; d++) {
    const step = i32r(DIRS, d);
    for (let i = i8r(EDGE, e + d), t = s + step; i > 0; i--, t += step) { const p = i8r(AT, t); if (p == 0) continue; if (p == QUEEN * k || p == (d < 4 ? ROOK : BISHOP) * k) return true; break; }
  }
  return false;
}
export function check(): bool { return hit(i32r(KINGS, turn), turn ^ 1); }
/** Whether the side to move is in check now, and counts it for the other one. */
function checked(): bool { const c = check(); if (c && need != 0) i32w(GAVE, turn ^ 1, i32r(GAVE, turn ^ 1) + 1); return c; }
/** The first move of a way, one that is allowed. Gives whether it is a check. */
export function go(m: i32): bool { i32w(MOVED, 0, (i8r(AT, m & 63) + 6) * 64 + ((m >> 6) & 63)); make(m, true); return checked(); }
/** Whether who moved last has won by the rules of a mod. */
function won(): bool {
  const w = turn ^ 1, k = i32r(KINGS, w);
  return (hill && (k == 27 || k == 28 || k == 35 || k == 36)) || (need != 0 && i32r(GAVE, w) >= need);
}
/** How many moves there are, each of which `move` then tells, for the tests. */
export function moves(loud: bool): i32 { return list(0, loud); }
export function move(i: i32): i32 { return i32r(LISTS, i); }
function add(out: i32, n: i32, m: i32): i32 { i32w(LISTS, out + n, m); return n + 1; }
function becomes(out: i32, n: i32, a: i32, b: i32, loud: bool): i32 {
  for (let i: i32 = 0, z: i32 = loud ? 1 : kinds; i < z; i++) n = add(out, n, a | (b << 6) | (i8r(PROMOTE, i) << 12));
  return n;
}
/** All moves of the side to move, also those that leave its king open. Writes them from `out` on and gives how many. `loud`: only what takes or makes a queen. */
function list(out: i32, loud: bool): i32 {
  const k: i32 = turn != 0 ? -1 : 1, last: i32 = turn != 0 ? 0 : 7, home: i32 = turn != 0 ? 6 : 1;
  let n: i32 = 0;
  for (let s: i32 = 0; s < 64; s++) {
    const p = i8r(AT, s) * k;
    if (p <= 0) continue;
    if (p == PAWN) {
      const f = s + 8 * k, far = (f >> 3) == last;
      if (f >= 0 && f < 64 && i8r(AT, f) == 0) {
        if (far) n = becomes(out, n, s, f, loud);
        else if (!loud) { n = add(out, n, s | (f << 6)); if (twice && (s >> 3) == home && i8r(AT, f + 8 * k) == 0) n = add(out, n, s | ((f + 8 * k) << 6)); }
      }
      const o = turn * 64 + s;
      for (let i: i32 = 0, z = i8r(BITEN, o); i < z; i++) { const b = i8r(BITES, o * 2 + i); if (i8r(AT, b) * k < 0 || b == over) { if (far) n = becomes(out, n, s, b, loud); else n = add(out, n, s | (b << 6)); } }
    } else if (p == KNIGHT || p == KING) {
      const to = p == KNIGHT ? HOPS : NEXT, z = i8r(p == KNIGHT ? HOPN : NEXTN, s);
      for (let i: i32 = 0; i < z; i++) { const t = i8r(to, s * 8 + i), q = i8r(AT, t) * k; if (q < 0 || (q == 0 && !loud)) n = add(out, n, s | (t << 6)); }
    } else for (let d: i32 = p == BISHOP ? 4 : 0, z: i32 = p == ROOK ? 4 : 8; d < z; d++) {
      const step = i32r(DIRS, d);
      for (let i = i8r(EDGE, s * 8 + d), t = s + step; i > 0; i--, t += step) { const q = i8r(AT, t) * k; if (q == 0) { if (!loud) n = add(out, n, s | (t << 6)); continue; } if (q < 0) n = add(out, n, s | (t << 6)); break; }
    }
  }
  const own = turn != 0 ? rights >> 2 : rights & 3, h: i32 = turn != 0 ? 56 : 0, foe = turn ^ 1;
  if (!loud && own != 0 && !hit(h + 4, foe)) {
    if ((own & 1) != 0 && i8r(AT, h + 5) == 0 && i8r(AT, h + 6) == 0 && !hit(h + 5, foe)) n = add(out, n, (h + 4) | ((h + 6) << 6));
    if ((own & 2) != 0 && i8r(AT, h + 3) == 0 && i8r(AT, h + 2) == 0 && i8r(AT, h + 1) == 0 && !hit(h + 3, foe)) n = add(out, n, (h + 4) | ((h + 2) << 6));
  }
  return n;
}
function keep(): void { const i = n_++ * 12; i32w(WAS, i + 1, rights); i32w(WAS, i + 2, over); i32w(WAS, i + 3, quiet); i32w(WAS, i + 4, lo); i32w(WAS, i + 5, hi); i32w(WAS, i + 6, early); i32w(WAS, i + 7, late); i32w(WAS, i + 8, phase); i32w(WAS, i + 9, i32r(GAVE, 0)); i32w(WAS, i + 10, i32r(GAVE, 1)); }
function restore(): i32 { const i = --n_ * 12; rights = i32r(WAS, i + 1); over = i32r(WAS, i + 2); quiet = i32r(WAS, i + 3); lo = i32r(WAS, i + 4); hi = i32r(WAS, i + 5); early = i32r(WAS, i + 6); late = i32r(WAS, i + 7); phase = i32r(WAS, i + 8); i32w(GAVE, 0, i32r(WAS, i + 9)); i32w(GAVE, 1, i32r(WAS, i + 10)); return i32r(WAS, i); }
/** Does a move of `list`. False, and nothing has changed, if it leaves the own king open. `check`: whether that king is in check now. */
export function make(m: i32, check: bool): bool {
  const mover = turn, k: i32 = mover != 0 ? -1 : 1, a = m & 63, b = (m >> 6) & 63, turned = m >> 12, p = i8r(AT, a) * k, took = i8r(AT, b);
  keep();
  i32w(WAS, (n_ - 1) * 12, took);
  const passing = p == PAWN && b == over;
  put(a, 0);
  if (passing) put(b - 8 * k, 0);
  put(b, (turned != 0 ? turned : p) * k);
  if (p == KING && (a - b == 2 || b - a == 2)) { const long = b < a; put(long ? b - 2 : b + 1, 0); put(long ? b + 1 : b - 1, ROOK * k); }
  over = p == PAWN && (b - a) * k == 16 && (((b & 7) > 0 && i8r(AT, b - 1) == -PAWN * k) || ((b & 7) < 7 && i8r(AT, b + 1) == -PAWN * k)) ? (a + b) >> 1 : -1;
  rights &= i8r(KEEPS, a) & i8r(KEEPS, b);
  quiet = took != 0 || p == PAWN ? 0 : quiet + 1;
  turn = mover ^ 1;
  const king = i32r(KINGS, mover);
  // Only a piece that stood in line with the king can have opened the way to it.
  if ((check || p == KING || passing || i8r(ALIGNED, a * 64 + king) != 0) && hit(king, turn)) { undo(m); return false; }
  return true;
}
export function undo(m: i32): void {
  const mover = turn ^ 1, k: i32 = mover != 0 ? -1 : 1, a = m & 63, b = (m >> 6) & 63, p = m >> 12 != 0 ? PAWN : i8r(AT, b) * k, took = restore();
  turn = mover;
  i8w(AT, a, p * k); i8w(AT, b, took);
  if (p == KING) { i32w(KINGS, mover, a); if (a - b == 2 || b - a == 2) { const long = b < a; i8w(AT, long ? b - 2 : b + 1, ROOK * k); i8w(AT, long ? b + 1 : b - 1, 0); } } else if (p == PAWN && b == over) i8w(AT, b - 8 * k, -PAWN * k);
}
/** The square of the cheapest piece of a side that could take on `s`, or -1. */
function cheapest(s: i32, side: i32): i32 {
  const k: i32 = side != 0 ? -1 : 1, o = (side ^ 1) * 64 + s;
  for (let i: i32 = 0, z = i8r(BITEN, o); i < z; i++) { const b = i8r(BITES, o * 2 + i); if (i8r(AT, b) == PAWN * k) return b; }
  for (let i: i32 = 0, z = i8r(HOPN, s); i < z; i++) { const h = i8r(HOPS, s * 8 + i); if (i8r(AT, h) == KNIGHT * k) return h; }
  let best: i32 = -1, price: i32 = 99;
  for (let d: i32 = 7; d >= 0; d--) {
    const step = i32r(DIRS, d);
    for (let i = i8r(EDGE, s * 8 + d), t = s + step; i > 0; i--, t += step) { const p = i8r(AT, t) * k; if (p == 0) continue; if (p > 0 && p < price && (p == QUEEN || p == (d < 4 ? ROOK : BISHOP))) { best = t; price = p; } break; }
    if (price == BISHOP) return best;
  }
  if (best < 0) { const q = i32r(KINGS, side); if (i8r(AT, q) == KING * k && i8r(STEPS, q * 64 + s) == 1) return q; }
  return best;
}
/** What a move wins or loses if both sides go on taking on its square as long as that pays. */
export function trade(m: i32): i32 {
  const a = m & 63, b = (m >> 6) & 63;
  let side = turn ^ 1, p = abs_(i8r(AT, a)), n: i32 = 0, k: i32 = 0;
  i32w(GAIN, 0, i32r(PRICE, abs_(i8r(AT, b))) + (m >> 12 != 0 ? i32r(PRICE, m >> 12) - 100 : 0) + (p == PAWN && b == over ? 100 : 0));
  if (m >> 12 != 0) p = m >> 12;
  i32w(LIFTED, k++, a); i32w(LIFTED, k++, i8r(AT, a)); i8w(AT, a, 0);
  for (let c = cheapest(b, side); c >= 0 && n < 30; c = cheapest(b, side)) {
    n++;
    i32w(GAIN, n, i32r(PRICE, p) - i32r(GAIN, n - 1));
    p = abs_(i8r(AT, c));
    // A king may not go where he would be taken.
    if (p == KING) { const t = i8r(AT, c); i8w(AT, c, 0); const foe = cheapest(b, side ^ 1); i8w(AT, c, t); if (foe >= 0) { n--; break; } }
    i32w(LIFTED, k++, c); i32w(LIFTED, k++, i8r(AT, c)); i8w(AT, c, 0);
    side ^= 1;
  }
  while (k > 0) { const q = i32r(LIFTED, --k); i8w(AT, i32r(LIFTED, --k), q); }
  for (; n > 0; n--) i32w(GAIN, n - 1, -max_(-i32r(GAIN, n - 1), i32r(GAIN, n)));
  return i32r(GAIN, 0);
}
let e_: i32 = 0, l_: i32 = 0;
function score(k: i32, i: i32): void { e_ += k * i16r(W, i); l_ += k * i16r(W, i + 128); }
/** Half of what the last `sum` came to, from white's side: 0 is the opening, 1 the endgame. For the tuner. */
export function part(i: i32): i32 { return i == 0 ? e_ : l_; }
/** Adds up what a position is worth besides the pieces and where they stand, from white's side. */
export function sum(): void {
  e_ = early; l_ = late;
  for (let i: i32 = 0; i < 32; i++) i32w(BITTEN, i, 0);
  for (let i: i32 = 0; i < 16; i++) { i8w(TALL, i, 0); i8w(LOW, i, 8); i8w(MANY, i, 0); }
  for (let s: i32 = 8; s < 56; s++) {
    const p = i8r(AT, s);
    if (p != PAWN && p != -PAWN) continue;
    const w: i32 = p < 0 ? 1 : 0, i = w * 8 + (s & 7), y = w != 0 ? 7 - (s >> 3) : s >> 3, o = w * 64 + s;
    i8w(MANY, i, i8r(MANY, i) + 1); if (y > i8r(TALL, i)) i8w(TALL, i, y); if (y < i8r(LOW, i)) i8w(LOW, i, y);
    for (let j: i32 = 0, z = i8r(BITEN, o); j < z; j++) i8w(BITTEN, w * 64 + i8r(BITES, o * 2 + j), 1);
  }
  let pairs: i32 = 0;
  i32w(AIMS, 0, 0); i32w(AIMS, 1, 0);
  for (let s: i32 = 0; s < 64; s++) {
    const p = i8r(AT, s);
    if (p == 0) continue;
    const w: i32 = p < 0 ? 1 : 0, k: i32 = w != 0 ? -1 : 1, a = p * k, x = s & 7, y = w != 0 ? 7 - (s >> 3) : s >> 3, own = w * 8 + x, foe = (w ^ 1) * 8 + x, theirs = (w ^ 1) * 64;
    if (a == PAWN) {
      const left = x > 0, right = x < 7, f = s + 8 * k;
      if (!(left && i8r(MANY, own - 1) != 0) && !(right && i8r(MANY, own + 1) != 0)) score(k, LONE);
      else if (!(left && i8r(LOW, own - 1) <= y) && !(right && i8r(LOW, own + 1) <= y) && i8r(BITTEN, theirs + f) != 0) score(k, LATE);
      if (i8r(MANY, own) > 1 && y < i8r(TALL, own)) score(k, TWIN);
      if (i8r(BITTEN, w * 64 + s) != 0 || (left && i8r(AT, s - 1) == p) || (right && i8r(AT, s + 1) == p)) score(k, HELD + y);
      // Nobody can stop it any more but pieces.
      if (y == i8r(TALL, own) && (i8r(MANY, foe) == 0 || 7 - i8r(LOW, foe) <= y) && !(left && i8r(MANY, foe - 1) != 0 && 7 - i8r(LOW, foe - 1) > y) && !(right && i8r(MANY, foe + 1) != 0 && 7 - i8r(LOW, foe + 1) > y)) {
        score(k, FREE + y);
        if (i8r(AT, f) == 0) score(k, OPEN + y);
        if (y > 2) l_ += (y - 2) * k * (i8r(STEPS, i32r(KINGS, w) * 64 + f) * i16r(W, OWNKING + 128) + i8r(STEPS, i32r(KINGS, w ^ 1) * 64 + f) * i16r(W, FOEKING + 128));
      }
      continue;
    }
    if (a == KING) {
      // Pawns in front of a king who has castled.
      if (y < 2) for (let c: i32 = x > 0 ? x - 1 : 0; c <= x + 1 && c < 8; c++) { const z = i8r(LOW, w * 8 + c); score(k, z <= 2 && z > 0 && i8r(MANY, w * 8 + c) != 0 ? (z == y + 1 ? NEAR : FARTHER) : i8r(MANY, (w ^ 1) * 8 + c) != 0 ? GONE : BARE); }
      if (hill) { const d = min_(min_(i8r(STEPS, s * 64 + 27), i8r(STEPS, s * 64 + 28)), min_(i8r(STEPS, s * 64 + 35), i8r(STEPS, s * 64 + 36))); e_ -= d * 45 * k; l_ -= d * 60 * k; }
      continue;
    }
    const king = i32r(KINGS, w ^ 1) * 64;
    let n: i32 = 0, aim: i32 = 0;
    if (i8r(BITTEN, theirs + s) != 0) score(k, a < ROOK ? HITMINOR : HITMAJOR);
    if (a == KNIGHT) {
      for (let j: i32 = 0, z = i8r(HOPN, s); j < z; j++) { const t = i8r(HOPS, s * 8 + j), q = i8r(AT, t) * k; if (q <= 0 && i8r(BITTEN, theirs + t) == 0) { n++; if (q < -BISHOP && q > -KING) score(k, MINORHITS); } if (i8r(STEPS, king + t) < 2) aim++; }
      if (y > 2 && y < 6 && i8r(BITTEN, w * 64 + s) != 0) score(k, POST);
    } else {
      for (let d: i32 = a == BISHOP ? 4 : 0, z: i32 = a == ROOK ? 4 : 8; d < z; d++) {
        const step = i32r(DIRS, d);
        for (let j = i8r(EDGE, s * 8 + d), t = s + step; j > 0; j--, t += step) {
          const q = i8r(AT, t) * k;
          if (i8r(STEPS, king + t) < 2) aim++;
          if (q <= 0 && i8r(BITTEN, theirs + t) == 0) { n++; if (a == BISHOP && q < -BISHOP && q > -KING) score(k, MINORHITS); }
          if (q != 0) break;
        }
      }
      if (a == BISHOP) { pairs += w != 0 ? 16 : 1; if ((w != 0 ? pairs >> 4 : pairs & 15) == 2) score(k, PAIR); }
      else if (a == ROOK && i8r(MANY, own) == 0) score(k, i8r(MANY, foe) != 0 ? HALF : FILE);
    }
    score(k, i8r(REACH, a) + n);
    if (aim != 0) i32w(AIMS, w, i32r(AIMS, w) + i8r(AIM, a) + aim);
  }
  score(1, DANGER + min_(15, i32r(AIMS, 0) >> 1)); score(-1, DANGER + min_(15, i32r(AIMS, 1) >> 1));
  if (need != 0) { const a = i32r(GAVE, 0), b = i32r(GAVE, 1), d = (520 * (a * a - b * b) / (need * need)) | 0; e_ += d; l_ += d; }
}
/** How well the side to move stands, in hundredths of a pawn. */
export function value(): i32 {
  sum();
  const f = phase > 24 ? 24 : phase;
  let v: f64 = <f64>(e_ * f + l_ * (24 - f)) / 24.0;
  // With pieces only and far ahead, drive the other king to the edge and come closer with one's own.
  if (phase < 9 && abs_(l_) > 350) {
    const w: i32 = l_ > 0 ? 0 : 1, a = i32r(KINGS, w), b = i32r(KINGS, w ^ 1), x = b & 7, y = b >> 3, edge = max_(3 - x, x - 4) + max_(3 - y, y - 4), far = abs_((a & 7) - x) + abs_((a >> 3) - y);
    v += <f64>((edge * 12 + (14 - far) * 5) * (w != 0 ? -1 : 1));
  }
  const r = whole((v * <f64>(100 - min_(80, quiet))) / 100.0);
  return (turn != 0 ? -r : r) + i16r(W, MOVE);
}
/** Too little is left on either side to win. */
function bare(): bool {
  let small: i32 = 0, shades: i32 = 0, knight = false;
  for (let s: i32 = 0; s < 64; s++) {
    const p = abs_(i8r(AT, s));
    if (p == 0 || p == KING) continue;
    if (p == KNIGHT) { small++; knight = true; } else if (p == BISHOP) { small++; shades |= 1 << (((s & 7) + (s >> 3)) & 1); } else return false;
  }
  return small < 2 || (!knight && shades != 3);
}

/** Puts the best of the rest next. */
function pick(at: i32, i: i32, n: i32): i32 {
  let j = i, r = i32r(RANKS, at + i);
  for (let k = i + 1; k < n; k++) { const q = i32r(RANKS, at + k); if (q > r) { j = k; r = q; } }
  const m = i32r(LISTS, at + j);
  i32w(LISTS, at + j, i32r(LISTS, at + i)); i32w(RANKS, at + j, i32r(RANKS, at + i)); i32w(LISTS, at + i, m); i32w(RANKS, at + i, r);
  return m;
}
/** Only what takes, until it is quiet. Out of a check everything. */
function calm(low: i32, high: i32, ply: i32, check: bool): i32 {
  nodes++;
  if (won()) return ply - MATE;
  if (ply >= FAR + 30) return value();
  let top = ply - MATE, now: i32 = 0;
  if (!check) { top = now = value(); if (now >= high) return now; if (now > low) low = now; }
  const at = ply * WIDE, n = list(at, !check);
  for (let i: i32 = 0; i < n; i++) { const m = i32r(LISTS, at + i), t = abs_(i8r(AT, (m >> 6) & 63)), p = i8r(AT, m & 63); i32w(RANKS, at + i, t != 0 || m >> 12 != 0 ? (1 << 20) + i32r(PRICE, t) * 8 + (m >> 12) * 800 - abs_(p) : i32r(PAST, (p + 6) * 64 + ((m >> 6) & 63)) >> 4); }
  for (let i: i32 = 0; i < n; i++) {
    const m = pick(at, i, n), t = abs_(i8r(AT, (m >> 6) & 63));
    if (!check) { if (now + i32r(PRICE, t) + (m >> 12 != 0 ? 900 : 0) + 180 < low && phase > 4) continue; if (t < abs_(i8r(AT, m & 63)) && trade(m) < 0) continue; }
    if (!make(m, check)) continue;
    const v = -calm(-high, -low, ply + 1, checked());
    undo(m);
    if (v > top) { top = v; if (v > low) { low = v; if (v >= high) return v; } }
  }
  return top;
}
/** How good the position is for the side to move, looking so many moves ahead. `still`: whether the other side may be let move twice. */
export function look(deep: i32, low: i32, high: i32, ply: i32, check: bool, still: bool): i32 {
  if (nodes > most) return 0;
  if (won()) return ply - MATE;
  const key = sumLow();
  if (quiet >= fifty * 2 || (!hill && need == 0 && phase < 3 && bare())) return 0;
  // Once before is enough: who can repeat it once can do it again.
  for (let i = gone - 2, n = quiet; i >= 0 && n > 0; i -= 2, n -= 2) if (i32r(WAY, i) == key) return 0;
  // Nobody wins faster than right now.
  if (low < ply - MATE) low = ply - MATE;
  if (high > MATE - ply - 1) high = MATE - ply - 1;
  if (low >= high) return low;
  if (check) deep++;
  if (deep <= 0 || ply >= FAR) return calm(low, high, ply, check);
  nodes++;
  const i = key & MASK, high2 = sumHigh(), kind = i8r(TKIND, i), met = kind != 0 && i32r(TLOW, i) == key && i32r(THIGH, i) == high2, narrow = high - low == 1;
  let best: i32 = 0, top = -MATE * 2;
  if (met) {
    best = i32r(TMOVE, i);
    let v = i16r(TSCORE, i);
    if (v > MATE - 500) v -= ply; else if (v < 500 - MATE) v += ply;
    if (narrow && i8r(TDEEP, i) >= deep && (kind == 3 || (kind == 1 ? v >= high : v <= low))) return v;
  }
  const now = check ? -MATE : value(), plain = abs_(high) < MATE - 500, better = !check && ply > 1 && now > i32r(STANDS, ply - 2);
  i32w(STANDS, ply, now);
  if (narrow && !check && plain && !hill) {
    // So far ahead that a few quiet moves will not change it.
    if (deep < 7 && now - (better ? 65 : 85) * deep >= high) return now;
    // So far behind that only taking something could help.
    if (deep < 3 && now + 220 * deep < low) { const v = calm(low, high, ply, false); if (v <= low) return v; }
    // To let the other side move twice and still be better means that this is good enough. Not where only pawns are left.
    if (still && deep > 2 && phase > 2 && now >= high) {
      keep(); turn ^= 1; over = -1; quiet = 0;
      i32w(WAY, gone++, key); i32w(MOVED, ply, 0);
      const v = -look(deep - 3 - (deep >> 2) - min_(2, ((now - high) / 200) | 0), -high, 1 - high, ply + 1, false, false);
      gone--; restore(); turn ^= 1;
      if (nodes > most) return 0;
      if (v >= high) return v > MATE - 500 ? high : v;
    }
  }
  if (best == 0 && deep > 3) deep--;
  const at = ply * WIDE, n = list(at, false), start = low, last: i32 = ply != 0 ? i32r(MOVED, ply - 1) : 0, answer = i32r(REPLY, last), g0 = i32r(GOOD, ply * 2), g1 = i32r(GOOD, ply * 2 + 1);
  for (let j: i32 = 0; j < n; j++) {
    const m = i32r(LISTS, at + j), t = abs_(i8r(AT, (m >> 6) & 63)), p = i8r(AT, m & 63);
    i32w(RANKS, at + j, m == best ? 1 << 30 : t != 0 || m >> 12 != 0 ? (t >= abs_(p) || trade(m) >= 0 ? 1 << 28 : -(1 << 28)) + i32r(PRICE, t) * 8 + (m >> 12) * 800 - abs_(p) : m == g0 ? (1 << 27) + 2 : m == g1 ? (1 << 27) + 1 : m == answer ? 1 << 27 : i32r(PAST, (p + 6) * 64 + ((m >> 6) & 63)));
  }
  i32w(WAY, gone++, key);
  let seen: i32 = 0, done: i32 = 0;
  for (let j: i32 = 0; j < n; j++) {
    const m = pick(at, j, n), to = (m >> 6) & 63, calmly = i8r(AT, to) == 0 && m >> 12 == 0, r = i32r(RANKS, at + j), who = (i8r(AT, m & 63) + 6) * 64 + to;
    // Late and quiet with little left to look: hardly ever the best.
    if (narrow && !check && plain && seen != 0 && top > 500 - MATE) {
      if (calmly && r < 1 << 26 && deep < 8) { if (seen > (better ? 4 : 2) + deep * deep || (deep < 6 && now + 90 + 90 * deep < low)) continue; if (deep < 4 && trade(m) < -40 * deep) continue; } else if (!calmly && r < 0 && deep < 5 && trade(m) < -100 * deep) continue;
    }
    if (!make(m, check)) continue;
    seen++;
    const c = checked();
    i32w(MOVED, ply, who);
    let v: i32 = 0;
    if (seen == 1) v = -look(deep - 1, -high, -low, ply + 1, c, true);
    else {
      let short: i32 = 0;
      if (deep > 2 && seen > 2 && !check && (calmly || r < 0)) {
        short = i8r(LESS, min_(63, deep) * 64 + min_(63, seen)) + (narrow ? 1 : 0) - (better ? 1 : 0) - (c ? 1 : 0);
        if (r >= 1 << 26) short--; else if (calmly) short -= max_(-2, min_(2, (r / 6000) | 0));
        short = max_(0, min_(deep - 2, short));
      }
      v = -look(deep - 1 - short, -low - 1, -low, ply + 1, c, true);
      if (short != 0 && v > low) v = -look(deep - 1, -low - 1, -low, ply + 1, c, true);
      if (v > low && v < high) v = -look(deep - 1, -high, -low, ply + 1, c, true);
    }
    undo(m);
    if (nodes > most) { gone--; return 0; }
    if (v > top) { top = v; if (v > low || best == 0) best = m; }
    if (v > low) low = v;
    if (low >= high) {
      if (calmly) {
        if (g0 != m) { i32w(GOOD, ply * 2 + 1, g0); i32w(GOOD, ply * 2, m); }
        i32w(REPLY, last, m);
        const gain = min_(1600, deep * deep * 16), o = i32r(PAST, who);
        i32w(PAST, who, o + gain - (((o * gain) / 16384) | 0));
        // And what was tried before it was not good.
        for (let q: i32 = 0; q < done; q++) { const t = i32r(TRIED, ply * 64 + q), h = i32r(PAST, t); i32w(PAST, t, h - gain - (((h * gain) / 16384) | 0)); }
      }
      break;
    }
    if (calmly && done < 64) i32w(TRIED, ply * 64 + done++, who);
  }
  gone--;
  if (seen == 0) return check ? ply - MATE : 0;
  if (!met || i8r(TDEEP, i) <= deep + 3 || top > start) {
    i32w(TLOW, i, key); i32w(THIGH, i, high2); i32w(TMOVE, i, best); i8w(TDEEP, i, deep);
    i16w(TSCORE, i, top > MATE - 500 ? top + ply : top < 500 - MATE ? top - ply : top);
    i8w(TKIND, i, top >= high ? 1 : top <= start ? 2 : 3);
  }
  return top;
}
