// Looks for a way to win the spider: of all positions after a move only the best few are followed. `bunx syndroo wasm
// games/patience/src/mind.ts` makes it into WebAssembly (mind.wasm.ts), which is what people get, and where a browser has none it runs as
// it stands here, with the same way found. So it keeps to what both understand: functions, numbers and lists in one memory, see "Heavy
// sums" in the docs of the engine. The rules and the figures in `guess` are those of games/spider.ts and have to be changed in both.
// See quick.ts for how it is begun. It keeps one search at a time.
import { f64r, f64w, i8r, i8w, i32r, i32w, memory, mul } from 'syndroo/wasm';

/** How many are followed after each move, and how many it can look at in all. */
const BEAM: i32 = 60, MOST: i32 = 60000;
/** A position put away: the lengths of the ten columns, the stock, the suits that are done, and then the columns one after the other. */
const SIZE: i32 = 128;
/** One that is open: a column begins every 112 cards, and the same numbers stand behind them. */
const LENGTH: i32 = 1120, LEFT: i32 = 1130, GONE: i32 = 1131;
/** Cards are 0 to 51, whatever deck they are from. One that lies face down is `-1 - c`. */
const ROW = memory.data(128 * 60), NEXT = memory.data(128 * 60), CUR = memory.data(1152, 4), NEW = memory.data(1152, 4), DECK = memory.data(50);
/** The best after this move: how far each seems to be from the end, and where it lies in NEXT. */
const FAR = memory.data(8 * 60, 8), SLOT = memory.data(4 * 60, 4);
/** For those and for each one that was ever followed: which one it came from, and by what move. */
const FROM = memory.data(4 * 60, 4), BY = memory.data(4 * 60, 4), UP = memory.data(4 * 60064, 4), MOVE = memory.data(4 * 60064, 4);
/** What was seen: a table with two numbers for each position, of which the place in the table is a part. The first also says in which search. */
const SEEN = memory.data(8388608, 4), PLACES: i32 = 1048576, FULL: i32 = 1000000;
let row: i32 = 0, at_: i32 = 0, next: i32 = 0, looked: i32 = 0, seen: i32 = 0, search: i32 = 0, cut_ = false, first: i32 = 0, end_: i32 = -1, from_: i32 = 0, by: i32 = 0;

/** Before `begin`: the stock from its bottom on, and the columns. */
export function deck(i: i32, c: i32): void { i8w(DECK, i, c); }
export function lay(p: i32, i: i32, c: i32): void { i8w(NEW, p * 112 + i, c); }
export function long(p: i32, n: i32): void { i8w(NEW, LENGTH + p, n); }
export function begin(stock: i32, done: i32): void {
  i8w(NEW, LEFT, stock); i8w(NEW, GONE, done);
  search++;
  if (search == PLACES) { search = 1; for (let i: i32 = 0; i < PLACES * 2; i++) i32w(SEEN, i, 0); }
  row = 0; at_ = 0; next = 0; looked = 0; seen = 0; cut_ = false; first = 0; end_ = -1; from_ = -1; by = 0;
  if (fresh()) offer();
}
/** How many positions were looked at. */
export function count(): i32 { return looked; }
/** From the end back to the start: the last one, the one before each, and the move to it: column, card and column, or -1 for the stock. */
export function last(): i32 { return end_; }
export function before(k: i32): i32 { return i32r(UP, k); }
export function move(k: i32): i32 { return i32r(MOVE, k); }

function mod(c: i32): i32 { return (c < 0 ? -1 - c : c) % 52; }
function rank(c: i32): i32 { return mod(c) % 13; }
function suit(c: i32): i32 { return (mod(c) / 13) | 0; }
function at(S: usize, p: i32, i: i32): i32 { return i8r(S, p * 112 + i); }
function len(S: usize, p: i32): i32 { return i8r(S, LENGTH + p); }
function follows(c: i32, on: i32): bool { return rank(on) == rank(c) + 1 && suit(on) == suit(c); }
/** How many cards at the end of a column hang together. */
function run(S: usize, p: i32): i32 {
  const l = len(S, p);
  if (l == 0 || at(S, p, l - 1) < 0) return 0;
  let n: i32 = 1;
  while (n < l && at(S, p, l - n - 1) >= 0 && follows(at(S, p, l - n), at(S, p, l - n - 1))) n++;
  return n;
}
/** Shortens a column and turns over what comes to light. */
function cut(p: i32, l: i32): void {
  i8w(NEW, LENGTH + p, l);
  if (l > 0) { const c = at(NEW, p, l - 1); if (c < 0) i8w(NEW, p * 112 + l - 1, -1 - c); }
}
/** Takes away a whole suit at the end of a column. */
function clear(p: i32): void {
  const l = len(NEW, p);
  if (l < 13 || rank(at(NEW, p, l - 1)) != 0 || run(NEW, p) < 13) return;
  cut(p, l - 13); i8w(NEW, GONE, i8r(NEW, GONE) + 1);
}
/** NEW as CUR. */
function again(): void { for (let i: i32 = 0; i < 288; i++) i32w(NEW, i, i32r(CUR, i)); }
/** How far NEW seems to be from the end. */
function guess(): f64 {
  let v: f64 = 0;
  for (let p: i32 = 0; p < 10; p++) {
    const l = len(NEW, p);
    if (l == 0) { v -= 12; continue; }
    let chain: i32 = 0;
    for (let i: i32 = 0; i < l; i++) {
      const c = at(NEW, p, i);
      if (c < 0) { v += 10.95; continue; }
      const b: i32 = i > 0 ? at(NEW, p, i - 1) : -1;
      if (b >= 0 && follows(c, b)) { chain++; v -= chain * 0.46; continue; }
      chain = 0;
      if (i == 0) { if (rank(c) != 12) v += 4.9; } else v += b >= 0 && rank(b) == rank(c) + 1 ? 9.83 : 13.83;
    }
  }
  for (let i: i32 = i8r(NEW, GONE); i > 0; i--) v -= 36.24;
  return v + i8r(NEW, LEFT) * 11.52;
}
function mix(a: i32): i32 { let x = a; x = mul(x ^ (x >>> 16), 0x45d9f3b); x = mul(x ^ (x >>> 16), 0x45d9f3b); return x ^ (x >>> 16); }
/** Whether this has not been seen yet. Two numbers of 32 bits stand for it; the order of the columns does not count. */
function fresh(): bool {
  let a: i32 = i8r(NEW, LEFT), b: i32 = a + 77;
  for (let p: i32 = 0; p < 10; p++) {
    const l = len(NEW, p); let x: i32 = 17, y: i32 = 99;
    for (let i: i32 = 0; i < l; i++) { const c = at(NEW, p, i), k: i32 = c < 0 ? 60 + mod(c) : c % 52; x = (mul(x, 31) + k + 1) | 0; y = (mul(y, 0x01000193) ^ (k + 3)) | 0; }
    a = (a + mix(x)) | 0; b = (b + mix(y ^ 0x5bd1e995)) | 0;
  }
  const tag: i32 = (search << 12) | (a >>> 20);
  let i: i32 = a & (PLACES - 1);
  while (i32r(SEEN, i * 2) >>> 12 == search) { if (i32r(SEEN, i * 2) == tag && i32r(SEEN, i * 2 + 1) == b) return false; i = (i + 1) & (PLACES - 1); }
  i32w(SEEN, i * 2, tag); i32w(SEEN, i * 2 + 1, b); seen++;
  return true;
}
/** Keeps it if it is among the best. Of two that seem as good the earlier one goes first. */
function offer(): void {
  const v: f64 = guess();
  let slot: i32 = next, i: i32 = next;
  if (next == BEAM) { cut_ = true; if (v >= f64r(FAR, BEAM - 1)) return; slot = i32r(SLOT, BEAM - 1); i = BEAM - 1; } else next++;
  while (i > 0 && f64r(FAR, i - 1) > v) { f64w(FAR, i, f64r(FAR, i - 1)); i32w(SLOT, i, i32r(SLOT, i - 1)); i--; }
  f64w(FAR, i, v); i32w(SLOT, i, slot);
  const o = slot * SIZE; let q: i32 = o + 12;
  for (let p: i32 = 0; p < 10; p++) { const l = len(NEW, p); i8w(NEXT, o + p, l); for (let k: i32 = 0; k < l; k++) { i8w(NEXT, q, at(NEW, p, k)); q++; } }
  i8w(NEXT, o + 10, i8r(NEW, LEFT)); i8w(NEXT, o + 11, i8r(NEW, GONE));
  i32w(FROM, slot, from_); i32w(BY, slot, by);
}
/** Takes one of the row out. */
function open(k: i32): void {
  const o = k * SIZE; let q: i32 = o + 12;
  for (let p: i32 = 0; p < 10; p++) { const l = i8r(ROW, o + p); i8w(CUR, LENGTH + p, l); for (let i: i32 = 0; i < l; i++) { i8w(CUR, p * 112 + i, i8r(ROW, q)); q++; } }
  i8w(CUR, LEFT, i8r(ROW, o + 10)); i8w(CUR, GONE, i8r(ROW, o + 11));
}
/** Cards from `i` on go to column `j`. */
function shift(p: i32, i: i32, j: i32): void {
  again();
  let l = len(NEW, j);
  for (let k: i32 = i; k < len(CUR, p); k++) { i8w(NEW, j * 112 + l, at(CUR, p, k)); l++; }
  i8w(NEW, LENGTH + j, l);
  cut(p, i); clear(j);
  by = (p * 128 + i) * 16 + j;
  if (fresh()) offer();
}
/** Everything that can be done in CUR. */
function expand(): void {
  let gap: i32 = -1;
  for (let i: i32 = 9; i >= 0; i--) if (len(CUR, i) == 0) gap = i;
  for (let i: i32 = 0; i < 10; i++) {
    const end = len(CUR, i) - 1;
    if (end < 0) continue;
    const l = run(CUR, i), r = rank(at(CUR, i, end));
    for (let j: i32 = 0; j < 10; j++) {
      const d = len(CUR, j);
      if (j == i || d == 0) continue;
      const n = rank(at(CUR, j, d - 1)) - r;
      if (n > 0 && n <= l) shift(i, end + 1 - n, j);
    }
    if (gap >= 0) for (let n = l; n > 0; n--) if (end + 1 - n > 0) shift(i, end + 1 - n, gap);
  }
  const st: i32 = i8r(CUR, LEFT);
  if (st > 0 && gap < 0) {
    again();
    for (let j: i32 = 0; j < 10; j++) { const c = i8r(DECK, st - 1 - j), l = len(NEW, j); i8w(NEW, j * 112 + l, c < 0 ? -1 - c : c); i8w(NEW, LENGTH + j, l + 1); }
    i8w(NEW, LEFT, st - 10);
    for (let j: i32 = 0; j < 10; j++) clear(j);
    by = -1;
    if (fresh()) offer();
  }
}
/** Goes on for so many positions, and gives up after `cap`. 1: won, 0: it cannot be won, -1: gave up, -2: not done yet. */
export function look(n: i32, cap: i32): i32 {
  for (; n > 0; n--) {
    if (at_ == row) {
      if (next == 0) return cut_ ? -1 : 0;
      first += row; row = next; next = 0; at_ = 0;
      if (first + row > MOST + BEAM) return -1;
      for (let k: i32 = 0; k < row; k++) {
        const s = i32r(SLOT, k), a = k * 32, b = s * 32;
        for (let i: i32 = 0; i < 32; i++) i32w(ROW, a + i, i32r(NEXT, b + i));
        i32w(UP, first + k, i32r(FROM, s)); i32w(MOVE, first + k, i32r(BY, s));
      }
    }
    open(at_);
    from_ = first + at_;
    if (i8r(CUR, GONE) == 8) { end_ = from_; return 1; }
    looked++;
    if (looked > cap || looked > MOST || seen > FULL) return -1;
    expand();
    at_++;
  }
  return -2;
}
