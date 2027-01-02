// The board on which the computer tries its moves, and how it looks ahead. `bunx syndroo wasm games/xiangqi/src/mind.ts` makes it into
// WebAssembly (mind.wasm.ts), which is what people get, and where a browser has none it runs as it stands here, with the same moves after
// the same number of positions. So it keeps to what both understand: functions, whole numbers and lists in one memory, see "Heavy sums" in
// the docs of the engine. Everything here is done some hundred thousand times for a single move. See search.ts for how it is begun.
import { i8r, i8w, i16r, i16w, i32r, i32w, memory } from 'syndroo/wasm';

/** What stands on the board, as in rules.ts: these for red, the same below nought for black. */
const K: i32 = 1, A: i32 = 2, B: i32 = 3, N: i32 = 4, R: i32 = 5, C: i32 = 6, P: i32 = 7, CELLS: i32 = 90;
const MATE: i32 = 20000, DEEP: i32 = 64, WIDE: i32 = 140, ENTRIES: i32 = 1 << 19;
/** What `sum` adds up besides the pieces and where they stand: the first number of each group in `W` of weights.ts. */
const MOVE: i32 = 0, CHARIOT: i32 = 1, HORSE: i32 = 19, CANNON: i32 = 28, PAIR: i32 = 46, HOLLOW: i32 = 47, PINNED: i32 = 57, GUARDS: i32 = 58, ELEPHANTS: i32 = 67, DANGER: i32 = 76, SOLDIER: i32 = 92, STUCK: i32 = 93, FACE: i32 = 94, SIZE: i32 = 96;
/** The lists of rules.ts that say where a piece can go, two for the sides where it matters: see `LISTS` in search.ts. */
const KING: i32 = 0, GUARD: i32 = 2, PAWN: i32 = 4, BISHOP: i32 = 6, PRICK: i32 = 8, KNIGHT: i32 = 10, HIT: i32 = 11;
const TO = memory.data(12 * 90 * 16), TON = memory.data(12 * 90);

// Filled from outside before the first search.
const PLACES = memory.data(2 * 800, 2), W = memory.data(2 * 192, 2), LESS = memory.data(64 * 64), PHASE = memory.data(8);
export function places(i: i32, v: i32): void { i16w(PLACES, i, v); }
export function weigh(i: i32, v: i32): void { i16w(W, i, v); }
export function less(i: i32, v: i32): void { i8w(LESS, i, v); }
export function phases(p: i32, v: i32): void { i8w(PHASE, p, v); }
/** What a mod may change. */
let swim = false, slow: i32 = 120;
export function house(wet: i32, most: i32): void { swim = wet != 0; slow = most; }
/** Empties the lists of where pieces can go, and adds to one of them. */
export function blank(): void { for (let i: i32 = 0; i < 12 * 90; i++) i8w(TON, i, 0); }
export function reach(kind: i32, c: i32, v: i32): void { const i = kind * CELLS + c, n = i8r(TON, i); i8w(TO, i * 16 + n, v); i8w(TON, i, n + 1); }

/** What a piece is worth where it is taken and taken back, in hundredths of a soldier at home. And how much one that aims into the palace counts. */
const PRICE = memory.data(4 * 8, 4), AIM = memory.data(8);
/** For each side: the king's palace. */
const PALACE = memory.data(2 * 90);
/** The four directions, and how many cells there are to the edge. */
const STEP = memory.data(4), EDGE = memory.data(90 * 4);
/** Whether moving from or to a cell can lay a king open who stands on another: they are on one line, or a horse could jump over the cell. */
const OPENS = memory.data(90 * 90);
/** What each piece is worth on each cell, for red, in the opening and then in the endgame. */
const VALUES = memory.data(2 * 2 * 15 * 90, 2);
/** Every piece on every cell has a number of its own, the same as in rules.ts; all of them together are the name of a position. */
const KEY_A = memory.data(4 * 15 * 90, 4), KEY_B = memory.data(4 * 15 * 90, 4);
const TURN_A: i32 = 0x5bd1e995, TURN_B: i32 = 0x1b873593;

const AT = memory.data(90), KINGS = memory.data(8, 4), MANY = memory.data(15), AIMS = memory.data(8, 4), GAIN = memory.data(4 * 40, 4), LIFTED = memory.data(4 * 80, 4);
// What has been found out about positions: which move was best, and how good it was at least, at most or exactly.
const TLOCK = memory.data(4 << 19, 4), TMOVE = memory.data(4 << 19, 4), TSCORE = memory.data(2 << 19, 2), TDEPTH = memory.data(1 << 19), TFLAG = memory.data(1 << 19);
/** The names of all positions up to here in two parts, whether the side to move was in check there, and what the move there took. They go back to where something was taken. */
const KEYS_A = memory.data(4 * 1024, 4), KEYS_B = memory.data(4 * 1024, 4), CHECKS = memory.data(1024), TOOK = memory.data(1024);
const LISTS = memory.data(4 * 104 * 140, 4), RANKS = memory.data(4 * 104 * 140, 4), KILLERS = memory.data(4 * 104 * 2, 4);
/** What was good: by the piece that moved and where it went, and what was the best answer to that. */
const WAY = memory.data(4 * 15 * 90, 4), REPLY = memory.data(4 * 15 * 90, 4), MOVED = memory.data(4 * 105, 4), STANDS = memory.data(4 * 105, 4), TRIED = memory.data(4 * 105 * 64, 4);

let turn: i32 = 0, a_: i32 = 0, z_: i32 = 0, early: i32 = 0, late: i32 = 0, phase: i32 = 0, e_: i32 = 0, l_: i32 = 0, n_: i32 = 0, nodes: i32 = 0, most: i32 = 0, stop = false;

function abs_(v: i32): i32 { return v < 0 ? -v : v; }
function min_(a: i32, b: i32): i32 { return a < b ? a : b; }
function max_(a: i32, b: i32): i32 { return a > b ? a : b; }

/** What the pieces are worth, after `places`. */
export function values(): void {
  for (let l: i32 = 0; l < 2; l++) for (let p: i32 = K; p <= P; p++) for (let c: i32 = 0; c < CELLS; c++) {
    const x = c % 9, v = i16r(PLACES, l * 400 + p * 50 + ((c / 9) | 0) * 5 + min_(x, 8 - x));
    i16w(VALUES, (l * 15 + p + 7) * CELLS + c, v); i16w(VALUES, (l * 15 - p + 7) * CELLS + CELLS - 1 - c, -v);
  }
}
/** Once, after the numbers of weights.ts are in. */
export function init(): void {
  i32w(PRICE, 1, 20000); i32w(PRICE, 2, 200); i32w(PRICE, 3, 200); i32w(PRICE, 4, 420); i32w(PRICE, 5, 920); i32w(PRICE, 6, 440); i32w(PRICE, 7, 110);
  i8w(AIM, N, 3); i8w(AIM, R, 3); i8w(AIM, C, 2); i8w(AIM, P, 2);
  i8w(STEP, 0, -9); i8w(STEP, 1, -1); i8w(STEP, 2, 1); i8w(STEP, 3, 9);
  for (let x: i32 = 3; x < 6; x++) for (let y: i32 = 0; y < 3; y++) { i8w(PALACE, (y + 7) * 9 + x, 1); i8w(PALACE, CELLS + y * 9 + x, 1); }
  for (let c: i32 = 0; c < CELLS; c++) {
    const x = c % 9, y = (c / 9) | 0;
    i8w(EDGE, c * 4, y); i8w(EDGE, c * 4 + 1, x); i8w(EDGE, c * 4 + 2, 8 - x); i8w(EDGE, c * 4 + 3, 9 - y);
    for (let t: i32 = 0; t < CELLS; t++) { const dx = abs_((t % 9) - x), dy = abs_(((t / 9) | 0) - y); i8w(OPENS, c * CELLS + t, dx == 0 || dy == 0 || (dx == 1 && dy == 1) ? 1 : 0); }
  }
  let s: i32 = 0x2545f491;
  for (let i: i32 = 0; i < 15 * 90; i++) { s ^= s << 13; s ^= s >>> 17; s ^= s << 5; i32w(KEY_A, i, s); s ^= s << 13; s ^= s >>> 17; s ^= s << 5; i32w(KEY_B, i, s); }
  values();
}

/** An empty board, before the pieces are put on it. */
export function clear(): void {
  for (let c: i32 = 0; c < CELLS; c++) i8w(AT, c, 0);
  for (let i: i32 = 0; i < 15; i++) i8w(MANY, i, 0);
  i32w(KINGS, 0, -1); i32w(KINGS, 1, -1);
  turn = a_ = z_ = early = late = phase = n_ = 0;
}
export function put(c: i32, p: i32): void {
  const q = i8r(AT, c);
  if (q != 0) { const i = (q + 7) * CELLS + c; early -= i16r(VALUES, i); late -= i16r(VALUES, i + 15 * CELLS); phase -= i8r(PHASE, abs_(q)); i8w(MANY, q + 7, i8r(MANY, q + 7) - 1); a_ ^= i32r(KEY_A, i); z_ ^= i32r(KEY_B, i); }
  i8w(AT, c, p);
  if (p != 0) {
    const i = (p + 7) * CELLS + c;
    early += i16r(VALUES, i); late += i16r(VALUES, i + 15 * CELLS); phase += i8r(PHASE, abs_(p)); i8w(MANY, p + 7, i8r(MANY, p + 7) + 1); a_ ^= i32r(KEY_A, i); z_ ^= i32r(KEY_B, i);
    if (p == K) i32w(KINGS, 0, c); else if (p == -K) i32w(KINGS, 1, c);
  }
}
export function pass(): void { turn = 1 - turn; a_ ^= TURN_A; z_ ^= TURN_B; }
/** One of the positions before, by its name, or the one of now. */
export function before(a: i32, z: i32, check: i32): void { i32w(KEYS_A, n_, a); i32w(KEYS_B, n_, z); i8w(CHECKS, n_, check); n_++; }
function note(check: bool): void { before(a_ & 0xfffff, z_, check ? 1 : 0); }
/** The two parts of the name of this position, for the tests. */
export function name(i: i32): i32 { return i == 0 ? a_ & 0xfffff : z_; }

/** Whether the king of that side could be taken. */
export function check(side: i32): bool {
  const k = i32r(KINGS, side), f = side != 0 ? 1 : -1;
  if (k < 0) return true;
  const p = (PRICK + 1 - side) * CELLS + k, h = HIT * CELLS + k;
  for (let i: i32 = 0, n = i8r(TON, p); i < n; i++) if (i8r(AT, i8r(TO, p * 16 + i)) == f * P) return true;
  for (let i: i32 = 0, n = i8r(TON, h); i < n; i += 2) if (i8r(AT, i8r(TO, h * 16 + i)) == f * N && i8r(AT, i8r(TO, h * 16 + i + 1)) == 0) return true;
  for (let d: i32 = 0; d < 4; d++) {
    const step = i8r(STEP, d);
    let n = i8r(EDGE, k * 4 + d), c = k + step;
    while (n > 0 && i8r(AT, c) == 0) { n--; c += step; }
    if (n == 0) continue;
    const q = i8r(AT, c);
    if (q == f * R || q == f * K) return true;
    for (n--, c += step; n > 0 && i8r(AT, c) == 0; n--) c += step;
    if (n > 0 && i8r(AT, c) == f * C) return true;
  }
  if (swim) for (let c: i32 = 0; c < CELLS; c++) if (i8r(AT, c) == f * B) {
    const l = (BISHOP + 1 - side) * CELLS + c;
    for (let i: i32 = 0, n = i8r(TON, l); i < n; i += 2) if (i8r(TO, l * 16 + i) == k && i8r(AT, i8r(TO, l * 16 + i + 1)) == 0) return true;
  }
  return false;
}
/** Whether a move could leave the own king open at all. Only asked when he is not in check. */
function opens(from: i32, to: i32): bool { const c = i32r(KINGS, turn), k = c * CELLS; return swim || c == from || i8r(OPENS, k + from) > 0 || i8r(OPENS, k + to) > 0; }
/** All moves of the side to move, also those that leave its king open. Writes them from `out` on and gives how many. `takes`: only those that take something. */
function list(out: i32, takes: bool): i32 {
  const me = turn != 0 ? -1 : 1;
  let n = out;
  for (let c: i32 = 0; c < CELLS; c++) {
    const p = i8r(AT, c) * me;
    if (p <= 0) continue;
    const head = c * CELLS;
    if (p == R || p == C) {
      for (let d: i32 = 0; d < 4; d++) {
        const step = i8r(STEP, d);
        let i = i8r(EDGE, c * 4 + d), t = c + step;
        for (; i > 0 && i8r(AT, t) == 0; i--) { if (!takes) i32w(LISTS, n++, head + t); t += step; }
        if (p == C) for (i--, t += step; i > 0 && i8r(AT, t) == 0; i--) t += step;
        if (i > 0 && i8r(AT, t) * me < 0) i32w(LISTS, n++, head + t);
      }
      continue;
    }
    const pairs = p == N || p == B, l = (p == N ? KNIGHT : (p == B ? BISHOP : p == P ? PAWN : p == A ? GUARD : KING) + turn) * CELLS + c;
    for (let i: i32 = 0, m = i8r(TON, l); i < m; i += pairs ? 2 : 1) {
      const t = i8r(TO, l * 16 + i), q = i8r(AT, t) * me;
      if (pairs && i8r(AT, i8r(TO, l * 16 + i + 1)) != 0) continue;
      if (q < 0 || (q == 0 && !takes)) i32w(LISTS, n++, head + t);
    }
  }
  return n - out;
}
/** How many moves there are, each of which `move` then tells, for the tests. */
export function moves(takes: bool): i32 { return list(0, takes); }
export function move(i: i32): i32 { return i32r(LISTS, i); }
/** The cell of the cheapest piece of a side that could take on `c`, or -1. */
function cheapest(c: i32, side: i32): i32 {
  const f = side != 0 ? -1 : 1, prick = (PRICK + side) * CELLS + c, h = HIT * CELLS + c, inside = i8r(PALACE, side * CELLS + c) > 0;
  for (let i: i32 = 0, n = i8r(TON, prick); i < n; i++) { const t = i8r(TO, prick * 16 + i); if (i8r(AT, t) == f * P) return t; }
  // Guards and elephants go back the way they came.
  if (inside) { const g = (GUARD + side) * CELLS + c; for (let i: i32 = 0, n = i8r(TON, g); i < n; i++) { const t = i8r(TO, g * 16 + i); if (i8r(AT, t) == f * A) return t; } }
  if (swim || (side != 0 ? c < 45 : c >= 45)) { const l = (BISHOP + side) * CELLS + c; for (let i: i32 = 0, n = i8r(TON, l); i < n; i += 2) { const t = i8r(TO, l * 16 + i); if (i8r(AT, t) == f * B && i8r(AT, i8r(TO, l * 16 + i + 1)) == 0) return t; } }
  for (let i: i32 = 0, n = i8r(TON, h); i < n; i += 2) { const t = i8r(TO, h * 16 + i); if (i8r(AT, t) == f * N && i8r(AT, i8r(TO, h * 16 + i + 1)) == 0) return t; }
  let best: i32 = -1, price: i32 = 9;
  for (let d: i32 = 0; d < 4; d++) {
    const step = i8r(STEP, d), all = i8r(EDGE, c * 4 + d);
    let n = all, t = c + step;
    while (n > 0 && i8r(AT, t) == 0) { n--; t += step; }
    if (n == 0) continue;
    const p = i8r(AT, t) * f;
    if (p == R && price > 2) { best = t; price = 2; } else if (p == K && price > 3 && n == all && inside) { best = t; price = 3; }
    if (price > 1) { for (n--, t += step; n > 0 && i8r(AT, t) == 0; n--) t += step; if (n > 0 && i8r(AT, t) == f * C) { best = t; price = 1; } }
  }
  return best;
}
/** What a move wins or loses if both sides go on taking on its cell as long as that pays. */
export function trade(from: i32, to: i32): i32 {
  const stood = i8r(AT, to);
  let side = 1 - turn, p = abs_(i8r(AT, from)), n: i32 = 0, k: i32 = 0;
  i32w(GAIN, 0, stood != 0 ? i32r(PRICE, abs_(stood)) : 0);
  i32w(LIFTED, k++, from); i32w(LIFTED, k++, i8r(AT, from)); i8w(AT, to, i8r(AT, from)); i8w(AT, from, 0);
  for (let c = cheapest(to, side); c >= 0 && n < 30; c = cheapest(to, side)) {
    n++;
    i32w(GAIN, n, i32r(PRICE, p) - i32r(GAIN, n - 1));
    p = abs_(i8r(AT, c));
    // A king may not go where he would be taken.
    if (p == K) { const t = i8r(AT, c); i8w(AT, c, 0); const foe = cheapest(to, 1 - side); i8w(AT, c, t); if (foe >= 0) { n--; break; } }
    i32w(LIFTED, k++, c); i32w(LIFTED, k++, i8r(AT, c)); i8w(AT, c, 0);
    side = 1 - side;
  }
  while (k > 0) { const q = i32r(LIFTED, --k); i8w(AT, i32r(LIFTED, --k), q); }
  i8w(AT, to, stood);
  for (; n > 0; n--) i32w(GAIN, n - 1, -max_(-i32r(GAIN, n - 1), i32r(GAIN, n)));
  return i32r(GAIN, 0);
}
function score(k: i32, i: i32): void { e_ += k * i16r(W, i); l_ += k * i16r(W, i + SIZE); }
/** Adds up what a position is worth, from red's side, for the opening and for the endgame. */
export function sum(): void {
  e_ = early; l_ = late;
  i32w(AIMS, 0, 0); i32w(AIMS, 1, 0);
  for (let c: i32 = 0; c < CELLS; c++) {
    const p = i8r(AT, c);
    if (p == 0) continue;
    const w: i32 = p < 0 ? 1 : 0, k: i32 = w != 0 ? -1 : 1, a = p * k;
    if (a < N) continue;
    const foe = (1 - w) * CELLS;
    let n: i32 = 0, aim: i32 = 0;
    if (a == N) {
      const l = KNIGHT * CELLS + c;
      for (let j: i32 = 0, m = i8r(TON, l); j < m; j += 2) if (i8r(AT, i8r(TO, l * 16 + j + 1)) == 0) { const t = i8r(TO, l * 16 + j); if (i8r(AT, t) * k <= 0) n++; aim += i8r(PALACE, foe + t); }
      score(k, HORSE + n);
    } else if (a == R) {
      for (let d: i32 = 0; d < 4; d++) { const step = i8r(STEP, d); for (let j = i8r(EDGE, c * 4 + d), t = c + step; j > 0; j--) { const q = i8r(AT, t) * k; aim += i8r(PALACE, foe + t); if (q <= 0) n++; if (q != 0) break; t += step; } }
      score(k, CHARIOT + n);
    } else if (a == C) {
      for (let d: i32 = 0; d < 4; d++) {
        const step = i8r(STEP, d);
        let j = i8r(EDGE, c * 4 + d), t = c + step;
        for (; j > 0 && i8r(AT, t) == 0; j--) { t += step; n++; }
        for (j--, t += step; j > 0; j--) { const q = i8r(AT, t) * k; aim += i8r(PALACE, foe + t); if (q != 0) { if (q == -N || q == -R || q == -C) aim++; break; } t += step; }
      }
      score(k, CANNON + n);
    } else {
      // Two soldiers side by side guard each other once they are over the river.
      if (w != 0 ? c >= 45 : c < 45) { if (i8r(PALACE, foe + c) != 0) aim += 2; if (c % 9 < 8 && i8r(AT, c + 1) == p) score(k, SOLDIER); }
      // One right in front of a horse at home holds it up.
      else if (i8r(AT, c + 9 * k) == N * k) score(k, STUCK);
    }
    if (aim != 0) i32w(AIMS, w, i32r(AIMS, w) + i8r(AIM, a) + aim);
  }
  for (let w: i32 = 0; w < 2; w++) {
    const k: i32 = w != 0 ? -1 : 1, f = -k, king = i32r(KINGS, w);
    // What stands between the king and the guns of the others.
    for (let d: i32 = 0; d < 4; d++) {
      const step = i8r(STEP, d), all = i8r(EDGE, king * 4 + d);
      for (let j: i32 = 0, n: i32 = 0, t = king + step; j < all && n < 3; j++) {
        const q = i8r(AT, t);
        t += step;
        if (q == 0) continue;
        if (q == f * C && n == 0) score(-k, HOLLOW + j); else if (q == f * C && n == 2) score(-k, PINNED); else if (q == f * R && n == 1) score(-k, FACE);
        n++;
      }
    }
    // Guards are missed most against chariots, elephants against cannons.
    score(k, GUARDS + min_(2, i8r(MANY, k * A + 7)) * 3 + min_(2, i8r(MANY, f * R + 7)));
    score(k, ELEPHANTS + min_(2, i8r(MANY, k * B + 7)) * 3 + min_(2, i8r(MANY, f * C + 7)));
    if (i8r(MANY, k * C + 7) > 1) score(k, PAIR);
    score(k, DANGER + min_(15, i32r(AIMS, w) >> 1));
  }
}
/** What the last `sum` came to: 0 is the opening, 1 the endgame. */
export function part(i: i32): i32 { return i == 0 ? e_ : l_; }
/** Whether a side has anything left with which it could win. */
function armed(side: i32): bool { const f = side != 0 ? -1 : 1; return i8r(MANY, f * N + 7) + i8r(MANY, f * R + 7) + i8r(MANY, f * C + 7) + i8r(MANY, f * P + 7) > 0; }
function strong(side: i32): bool { const f = side != 0 ? -1 : 1; return i8r(MANY, f * N + 7) + i8r(MANY, f * R + 7) + i8r(MANY, f * C + 7) > 1; }
/** How well the side to move stands. */
export function value(): i32 {
  sum();
  const f = min_(16, phase);
  let v = ((e_ * f + l_ * (16 - f)) / 16) | 0;
  // Who cannot attack any more cannot win.
  if (!armed(v > 0 ? 0 : 1)) v = (v / 16) | 0;
  return (turn != 0 ? -v : v) + i16r(W, MOVE);
}

// ---- looking ahead ---------------------------------------------------------------------------------------
/** Before a question: what is left from another one would change the answer. `limit` is how many positions to look at. */
export function fresh(limit: i32): void {
  for (let i: i32 = 0; i < ENTRIES; i++) { i32w(TLOCK, i, 0); i32w(TMOVE, i, 0); }
  for (let i: i32 = 0; i < ENTRIES; i++) { i8w(TDEPTH, i, -1); i8w(TFLAG, i, 0); }
  for (let i: i32 = 0; i < 15 * 90; i++) { i32w(WAY, i, 0); i32w(REPLY, i, 0); }
  for (let i: i32 = 0; i < 105; i++) { i32w(MOVED, i, 0); i32w(STANDS, i, 0); }
  for (let i: i32 = 0; i < 208; i++) i32w(KILLERS, i, 0);
  nodes = 0; most = limit; stop = false;
  i32w(STANDS, 0, i8r(CHECKS, n_ - 1) != 0 ? -MATE : value());
}
/** How many positions it has looked at, and whether that was all it may. Then what `look` gives means nothing. */
export function seen(): i32 { return nodes; }
export function enough(): bool { return stop; }
function count(): bool { if (++nodes > most) stop = true; return stop; }
/** Whether it was like this before, and what that is worth for the side to move. 1 << 20 is no. */
function again(ply: i32): i32 {
  const n = n_ - 1, a = i32r(KEYS_A, n), z = i32r(KEYS_B, n);
  let mine = true, theirs = true;
  for (let i = n; i > 0; i--) {
    const odd = ((n - i) & 1) != 0;
    if (i8r(CHECKS, i) == 0) { if (odd) mine = false; else theirs = false; }
    if (odd && i32r(KEYS_B, i - 1) == z && i32r(KEYS_A, i - 1) == a) return mine == theirs ? 0 : theirs ? MATE - 100 - ply : ply + 100 - MATE;
  }
  return 1 << 20;
}
/** Does a move. False, and nothing has changed, if it leaves the own king open. */
export function go(m: i32): bool {
  const side = turn, from = (m / CELLS) | 0, to = m % CELLS, risky = i8r(CHECKS, n_ - 1) != 0 || opens(from, to), took = i8r(AT, to);
  put(to, i8r(AT, from)); put(from, 0); pass();
  if (risky && check(side)) { put(from, i8r(AT, to)); put(to, took); pass(); return false; }
  i8w(TOOK, n_, took);
  note(check(turn));
  return true;
}
export function back(m: i32): void { n_--; const from = (m / CELLS) | 0, to = m % CELLS; put(from, i8r(AT, to)); put(to, i8r(TOOK, n_)); pass(); }
/** The first move of a way. */
export function first(m: i32): void { i32w(MOVED, 0, (i8r(AT, (m / CELLS) | 0) + 7) * CELLS + m % CELLS); go(m); }
/** Puts the best of the rest next. */
function pick(at: i32, i: i32, n: i32): i32 {
  let j = i;
  for (let k = i + 1; k < n; k++) if (i32r(RANKS, at + k) > i32r(RANKS, at + j)) j = k;
  const m = i32r(LISTS, at + j), r = i32r(RANKS, at + j);
  i32w(LISTS, at + j, i32r(LISTS, at + i)); i32w(RANKS, at + j, i32r(RANKS, at + i)); i32w(LISTS, at + i, m); i32w(RANKS, at + i, r);
  return m;
}
/** Goes on until nothing more is taken. */
function calm(alpha: i32, beta: i32, ply: i32): i32 {
  if (count()) return 0;
  const check = i8r(CHECKS, n_ - 1) != 0;
  if (ply > DEEP + 30) return value();
  let best = ply - MATE, now: i32 = 0;
  if (!check) { best = now = value(); if (best >= beta) return best; if (best > alpha) alpha = best; }
  else { const a = again(ply); if (a != 1 << 20) return a; }
  const at = ply * WIDE, n = list(at, !check);
  for (let i: i32 = 0; i < n; i++) { const m = i32r(LISTS, at + i), to = m % CELLS, took = abs_(i8r(AT, to)), p = i8r(AT, (m / CELLS) | 0); i32w(RANKS, at + i, took != 0 ? (1 << 20) + i32r(PRICE, took) * 8 - i32r(PRICE, abs_(p)) : i32r(WAY, (p + 7) * CELLS + to) >> 4); }
  for (let i: i32 = 0; i < n; i++) {
    const m = pick(at, i, n), from = (m / CELLS) | 0, to = m % CELLS;
    if (!check) { const t = i32r(PRICE, abs_(i8r(AT, to))); if (now + t + 200 < alpha) continue; if (t < i32r(PRICE, abs_(i8r(AT, from))) && trade(from, to) < 0) continue; }
    if (!go(m)) continue;
    const v = -calm(-beta, -alpha, ply + 1);
    back(m);
    if (stop) return 0;
    if (v > best) { best = v; if (v > alpha) { alpha = v; if (v >= beta) return v; } }
  }
  return best;
}
/** How good the position is for the side to move, looking so many moves ahead. `may`: whether the other side may be let move twice. */
export function look(depth: i32, alpha: i32, beta: i32, ply: i32, may: bool): i32 {
  const met0 = again(ply);
  if (met0 != 1 << 20) return met0;
  if (n_ > slow) return 0;
  const check = i8r(CHECKS, n_ - 1) != 0;
  if (check) depth++;
  if (depth <= 0 || ply >= DEEP) return calm(alpha, beta, ply);
  if (count()) return 0;
  // Nobody wins faster than right now.
  alpha = max_(alpha, ply - MATE); beta = min_(beta, MATE - ply - 1);
  if (alpha >= beta) return alpha;
  const at = (a_ ^ (a_ >>> 13)) & (ENTRIES - 1), lock = z_, narrow = beta - alpha == 1, met = i32r(TLOCK, at) == lock && i8r(TFLAG, at) > 0;
  let best1: i32 = 0;
  if (met) {
    best1 = i32r(TMOVE, at);
    if (narrow && i8r(TDEPTH, at) >= depth) { let v = i16r(TSCORE, at); if (v > MATE - 1000) v -= ply; else if (v < 1000 - MATE) v += ply; const f = i8r(TFLAG, at); if (f == 3 || (f == 1 && v >= beta) || (f == 2 && v <= alpha)) return v; }
  }
  const now = check ? -MATE : value(), plain = abs_(beta) < MATE - 1000, better = !check && ply > 1 && now > i32r(STANDS, ply - 2);
  i32w(STANDS, ply, now);
  if (narrow && !check && plain) {
    // So far ahead that a few quiet moves will not change it.
    if (depth < 7 && now - (better ? 70 : 95) * depth >= beta) return now;
    // So far behind that only taking something could help.
    if (depth < 3 && now + 240 * depth < alpha) { const v = calm(alpha, beta, ply); if (stop) return 0; if (v <= alpha) return v; }
    // Whoever is so far ahead that even passing would do need not look closely. Not where there is little left, for there passing would often be best.
    if (may && depth > 2 && now >= beta && strong(turn)) {
      pass(); note(false); i32w(MOVED, ply, 0);
      const v = -look(depth - 3 - (depth >> 2) - min_(2, ((now - beta) / 200) | 0), -beta, 1 - beta, ply + 1, false);
      pass(); n_--;
      if (stop) return 0;
      if (v >= beta) return v > MATE - 1000 ? beta : v;
    }
  }
  if (best1 == 0 && depth > 3) depth--;
  const all = ply * WIDE, n = list(all, false), k = ply * 2, start = alpha, last = ply != 0 ? i32r(MOVED, ply - 1) : 0, answer = i32r(REPLY, last), g0 = i32r(KILLERS, k), g1 = i32r(KILLERS, k + 1);
  for (let i: i32 = 0; i < n; i++) {
    const m = i32r(LISTS, all + i), from = (m / CELLS) | 0, to = m % CELLS, took = abs_(i8r(AT, to)), p = i8r(AT, from);
    i32w(RANKS, all + i, m == best1 ? 1 << 30 : took != 0 ? (i32r(PRICE, took) >= i32r(PRICE, abs_(p)) || trade(from, to) >= 0 ? 1 << 28 : -(1 << 28)) + i32r(PRICE, took) * 8 - i32r(PRICE, abs_(p)) : m == g0 ? (1 << 27) + 2 : m == g1 ? (1 << 27) + 1 : m == answer ? 1 << 27 : i32r(WAY, (p + 7) * CELLS + to));
  }
  let best = ply - MATE, move = best1, seen: i32 = 0, done: i32 = 0;
  for (let i: i32 = 0; i < n; i++) {
    const m = pick(all, i, n), from = (m / CELLS) | 0, to = m % CELLS, quiet = i8r(AT, to) == 0, r = i32r(RANKS, all + i), who = (i8r(AT, from) + 7) * CELLS + to;
    // Late and quiet with little left to look: hardly ever the best.
    if (narrow && !check && plain && seen != 0 && best > 1000 - MATE) {
      if (quiet && r < 1 << 26 && depth < 8) { if (seen > (better ? 5 : 3) + depth * depth || (depth < 6 && now + 100 + 100 * depth < alpha)) continue; if (depth < 4 && trade(from, to) < -50 * depth) continue; } else if (!quiet && r < 0 && depth < 5 && trade(from, to) < -110 * depth) continue;
    }
    if (!go(m)) continue;
    seen++;
    i32w(MOVED, ply, who);
    let v: i32 = 0;
    if (seen == 1) v = -look(depth - 1, -beta, -alpha, ply + 1, true);
    else {
      let less: i32 = 0;
      // What comes late in the list is seldom good: first a shorter look, with nothing to prove but that it is no better.
      if (depth > 2 && seen > 2 && !check && (quiet || r < 0)) { less = i8r(LESS, min_(63, depth) * 64 + min_(63, seen)) + (narrow ? 1 : 0) - (better ? 1 : 0) - i8r(CHECKS, n_ - 1); if (r >= 1 << 26) less--; else if (quiet) less -= max_(-2, min_(2, (r / 6000) | 0)); less = max_(0, min_(depth - 2, less)); }
      v = -look(depth - 1 - less, -alpha - 1, -alpha, ply + 1, true);
      if (v > alpha && less != 0 && !stop) v = -look(depth - 1, -alpha - 1, -alpha, ply + 1, true);
      if (v > alpha && v < beta && !stop) v = -look(depth - 1, -beta, -alpha, ply + 1, true);
    }
    back(m);
    if (stop) return 0;
    if (v > best) { best = v; if (v > alpha || move == 0) move = m; if (v > alpha) alpha = v; }
    if (alpha >= beta) {
      if (quiet) {
        if (g0 != m) { i32w(KILLERS, k + 1, g0); i32w(KILLERS, k, m); }
        i32w(REPLY, last, m);
        const gain = min_(1600, depth * depth * 16), h = i32r(WAY, who);
        i32w(WAY, who, h + gain - ((h * gain / 16384) | 0));
        // And what was tried before it was not good.
        for (let q: i32 = 0; q < done; q++) { const o = i32r(TRIED, ply * 64 + q), b = i32r(WAY, o); i32w(WAY, o, b - gain - ((b * gain / 16384) | 0)); }
      }
      break;
    }
    if (quiet && done < 64) i32w(TRIED, ply * 64 + done++, who);
  }
  if (seen != 0 && (!met || i8r(TDEPTH, at) <= depth + 3 || best > start)) { i32w(TLOCK, at, lock); i32w(TMOVE, at, move); i8w(TDEPTH, at, depth); i8w(TFLAG, at, best >= beta ? 1 : best <= start ? 2 : 3); i16w(TSCORE, at, best > MATE - 1000 ? best + ply : best < 1000 - MATE ? best - ply : best); }
  return best;
}
