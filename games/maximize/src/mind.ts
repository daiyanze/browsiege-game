// How the computer judges a hand and a play, and a whole game played to its end that way. `bunx syndroo wasm games/maximize/src/mind.ts`
// makes it into WebAssembly (mind.wasm.ts), which is what people get, and where a browser has none it runs as it stands here, with the
// same choices. So it keeps to what both understand: functions, numbers and lists in one memory, see "Heavy sums" in the docs of the
// engine. A hard player plays dozens of games for one turn. See bots.ts for how it is begun.
import { f64r, f64w, i32r, i32w, memory } from 'syndroo/wasm';

// Cards are bits in two numbers: the lower one has the ranks from the three to the ten, the upper one the rest. Four bits for each rank.
const TWO: i32 = 12, SUIT: i32 = 0x11111111;
const SINGLE: i32 = 1, PAIR: i32 = 2, THREE: i32 = 3, STRAIGHT: i32 = 4, FLUSH: i32 = 5, HOUSE: i32 = 6, FOUR: i32 = 7, ROYAL: i32 = 8;
/** Everybody's cards, of the position that is asked about and of the one that is played on. */
const HANDS0 = memory.data(4 * 8, 4), COUNT0 = memory.data(4 * 4, 4), HANDS = memory.data(4 * 8, 4), COUNT = memory.data(4 * 4, 4);
/** What hands have been found to need. A new one takes the place of an old one. */
const SLOTS: i32 = 32768, KEYS = memory.data(4 * 2 * 32768, 4), VALUES = memory.data(8 * 32768, 8);
/** The plays that were found, for `list`. */
const MOST: i32 = 1024, FOUND = memory.data(4 * 2 * 1024, 4), WORTH = memory.data(8 * 1024, 8);
let double: i32 = 10, opens0 = false, opens = false;
/** What lies there to be beaten, and who laid it, or -1. */
let topSeat0: i32 = -1, topN0: i32 = 0, topKind0: i32 = 0, topHigh0: i32 = 0, topSeat: i32 = -1, topN: i32 = 0, topKind: i32 = 0, topHigh: i32 = 0;
/** What `read` found. */
let kind: i32 = 0, n: i32 = 0, high: i32 = 0;
/** Who is choosing, and what `add` has to know of it. */
let me: i32 = 0, lo: i32 = 0, hi: i32 = 0, now: f64 = 0, near: i32 = 0, after: i32 = 0, listing = false, found: i32 = 0, best: f64 = 0, bestLo: i32 = 0, bestHi: i32 = 0;

/** Once more when a mod has changed it: from how many cards on each costs double. */
export function house(d: i32): void { double = d; }
export function clear(first: i32): void { for (let i: i32 = 0; i < 8; i++) i32w(HANDS0, i, 0); for (let i: i32 = 0; i < 4; i++) i32w(COUNT0, i, 0); opens0 = first != 0; topSeat0 = -1; }
export function gather(): void { for (let i: i32 = 0; i < 8; i++) i32w(HANDS0, i, 0); for (let i: i32 = 0; i < 4; i++) i32w(COUNT0, i, 0); }
export function hold(p: i32, c: i32): void { const i = p * 2 + (c >> 5); i32w(HANDS0, i, i32r(HANDS0, i) | (1 << (c & 31))); i32w(COUNT0, p, i32r(COUNT0, p) + 1); }
/** How many cards somebody has whose cards are not known. */
export function counts(p: i32, k: i32): void { i32w(COUNT0, p, k); }
export function top(seat: i32, a: i32, b: i32): void { read(a, b); topSeat0 = seat; topN0 = n; topKind0 = kind; topHigh0 = high; }
function begin(): void {
  for (let i: i32 = 0; i < 8; i++) i32w(HANDS, i, i32r(HANDS0, i));
  for (let i: i32 = 0; i < 4; i++) i32w(COUNT, i, i32r(COUNT0, i));
  opens = opens0; topSeat = topSeat0; topN = topN0; topKind = topKind0; topHigh = topHigh0;
}

function bits(x: i32): i32 { x = x - ((x >>> 1) & 0x55555555); x = (x & 0x33333333) + ((x >>> 2) & 0x33333333); x = (x + (x >>> 4)) & 0x0f0f0f0f; return ((x + (x >>> 8) + (x >>> 16) + (x >>> 24)) & 63); }
/** The lowest and the highest bit that is set. */
function low(x: i32): i32 { return bits((x & -x) - 1); }
function high1(x: i32): i32 { x |= x >>> 1; x |= x >>> 2; x |= x >>> 4; x |= x >>> 8; x |= x >>> 16; return bits(x) - 1; }
function lowest(a: i32, b: i32): i32 { return a != 0 ? low(a) : 32 + low(b); }
function highest(a: i32, b: i32): i32 { return b != 0 ? 32 + high1(b) : high1(a); }
/** The cards of a rank, as four bits. */
function held(a: i32, b: i32, r: i32): i32 { return r < 8 ? (a >>> (r * 4)) & 15 : (b >>> ((r - 8) * 4)) & 15; }
/** How many of four bits are set. */
function some(g: i32): i32 { return (g & 1) + ((g >> 1) & 1) + ((g >> 2) & 1) + (g >> 3); }
/** A bit of a rank as it goes into the lower number, and into the upper one. */
function down(r: i32, g: i32): i32 { return r < 8 ? g << (r * 4) : 0; }
function up(r: i32, g: i32): i32 { return r < 8 ? 0 : g << ((r - 8) * 4); }
/** What kind it is, as `read` in rules.ts has it, for cards that are one. False if they are none. */
function read(a: i32, b: i32): bool {
  n = bits(a) + bits(b);
  if (n == 0) return false;
  const last = highest(a, b), first = lowest(a, b);
  high = last;
  if (n == 1) { kind = SINGLE; return true; }
  if (n < 4) { kind = n; return (first >> 2) == (last >> 2); }
  if (n != 5) return false;
  const m = SUIT << (last & 3), flush = (a & ~m) == 0 && (b & ~m) == 0;
  let kinds: i32 = 0, many: i32 = 0, much: i32 = 0;
  for (let r: i32 = first >> 2; r <= last >> 2; r++) { const k = some(held(a, b, r)); if (k != 0) kinds++; if (k > much) { much = k; many = r; } }
  const straight = kinds == 5 && (last >> 2) < TWO && (last >> 2) - (first >> 2) == 4;
  if (flush || straight) { kind = flush && straight ? ROYAL : flush ? FLUSH : STRAIGHT; return true; }
  kind = much == 4 ? FOUR : HOUSE; high = many;
  return kinds == 2;
}

/** How many turns a group costs: a whole one when others will surely beat it, nearly none when it wins the lead back. */
function price(k: i32, h: i32): f64 {
  if (k == SINGLE) return h >= TWO * 4 ? 0.12 + (3 - (h & 3)) * 0.06 : h >= 44 ? 0.55 + (3 - (h & 3)) * 0.03 : 1.08 - h * 0.007;
  if (k == PAIR) return (h >> 2) == TWO ? 0.1 : (h >> 2) == TWO - 1 ? 0.35 : 1 - (h >> 2) * 0.035;
  if (k == THREE) return 0.75 - (h >> 2) * 0.05;
  if (k == STRAIGHT) return 0.95 - (h >> 2) * 0.02;
  if (k == FLUSH) return 0.8 - (h >> 2) * 0.02;
  if (k == HOUSE) return 0.55 - h * 0.03;
  return k == FOUR ? 0.05 : 0;
}
/** What the hand needs when these go together, if that is less. */
function less(least: f64, a: i32, b: i32, x: i32, y: i32): f64 { read(x, y); const v = price(kind, high) + turns(a & ~x, b & ~y); return v < least ? v : least; }
/** The fewest turns a hand needs, as well as a player can see it. */
export function turns(a: i32, b: i32): f64 {
  if ((a | b) == 0) return 0;
  let at = a ^ (a >>> 15) ^ (b << 7) ^ (b >>> 3) ^ (b >>> 12);
  at = (at ^ (at >>> 9) ^ (a << 4)) & (SLOTS - 1);
  if (i32r(KEYS, at * 2) == a && i32r(KEYS, at * 2 + 1) == b) return f64r(VALUES, at);
  let least: f64 = 0, one: i32 = -1, two: i32 = -1;
  for (let r: i32 = 0; r <= TWO; r++) {
    const g = held(a, b, r), k = some(g);
    if (k == 0) continue;
    const h = r * 4 + (g > 7 ? 3 : g > 3 ? 2 : g > 1 ? 1 : 0);
    if (k == 4) least += 2 * price(PAIR, h);
    else if (k > 1 && r == TWO) { let sum: f64 = 0; for (let s: i32 = 0; s < 4; s++) if (((g >> s) & 1) != 0) sum += price(SINGLE, r * 4 + s); least += sum; }
    else least += price(k, h);
    if (k == 2) { if (one < 0) one = r; else if (two < 0) two = r; }
  }
  if (bits(a) + bits(b) > 4) {
    // The fives worth planning with. First those in a row.
    for (let r: i32 = 0; r + 4 < TWO; r++) {
      let x: i32 = 0, y: i32 = 0, all = true;
      for (let i = r; i < r + 5; i++) { const g = held(a, b, i); if (g == 0) { all = false; break; } x |= down(i, g & -g); y |= up(i, g & -g); }
      if (all) least = less(least, a, b, x, y);
    }
    for (let s: i32 = 0; s < 4; s++) {
      const p = a & (SUIT << s), q = b & (SUIT << s), k = bits(p) + bits(q);
      if (k < 5) continue;
      let x: i32 = 0, y: i32 = 0, j: i32 = 0, fx: i32 = 0, fy: i32 = 0;
      for (let r: i32 = 0; j < 5; r++) { const g = held(p, q, r); if (g == 0) continue; if (j == 4) { fx = x; fy = y; } x |= down(r, g); y |= up(r, g); j++; }
      least = less(least, a, b, x, y);
      if (k > 5) { const c = highest(p, q); least = less(least, a, b, fx | down(c >> 2, 1 << (c & 3)), fy | up(c >> 2, 1 << (c & 3))); }
      const f = lowest(p, q) >> 2;
      for (let r = f + 1; r + 4 < TWO; r++) {
        x = 0; y = 0; let all = true;
        for (let i = r; i < r + 5; i++) { const g = held(p, q, i); if (g == 0) { all = false; break; } x |= down(i, g); y |= up(i, g); }
        if (all) least = less(least, a, b, x, y);
      }
    }
    for (let r: i32 = 0; r <= TWO; r++) {
      const g = held(a, b, r), k = some(g);
      if (k == 3) {
        if (one >= 0) least = less(least, a, b, down(r, g) | down(one, held(a, b, one)), up(r, g) | up(one, held(a, b, one)));
        if (two >= 0) least = less(least, a, b, down(r, g) | down(two, held(a, b, two)), up(r, g) | up(two, held(a, b, two)));
      }
      if (k == 4) {
        // With a card that is alone, or else with the lowest.
        const x = down(r, 15), y = up(r, 15);
        let c = lowest(a & ~x, b & ~y) >> 2, e: i32 = 0;
        for (let i: i32 = 0; i <= TWO; i++) if (some(held(a, b, i)) == 1) { c = i; break; }
        e = held(a, b, c); e = e & -e;
        least = less(least, a, b, x | down(c, e), y | up(c, e));
      }
    }
  }
  i32w(KEYS, at * 2, a); i32w(KEYS, at * 2 + 1, b); f64w(VALUES, at, least);
  return least;
}

/** One play more: if it may be laid, how good it would be. More is better, and passing is 0. */
function add(a: i32, b: i32): void {
  if (opens && (a & 1) == 0) return;
  read(a, b);
  const k = kind, many = n, h = high;
  if (topSeat >= 0 && (many != topN || (k != topKind ? k < topKind : h <= topHigh))) return;
  if (k == SINGLE && after == 1 && h != highest(lo, hi)) return;
  if (listing) for (let i: i32 = 0; i < found; i++) if (i32r(FOUND, i * 2) == a && i32r(FOUND, i * 2 + 1) == b) return;
  const x = lo & ~a, y = hi & ~b, rest = bits(x) + bits(y);
  let gain: f64 = 100;
  if (rest != 0) {
    const hurry: f64 = near <= 1 ? 0.8 : near <= 3 ? 0.45 : near <= 5 ? 0.2 : 0.05;
    gain = now - turns(x, y);
    const one = rest <= 5 && read(x, y);
    if (topSeat < 0) {
      // Many cards at once, low ones first, and nothing that somebody about to go out could use.
      gain += 5 + many * 0.06 - (k == SINGLE || k == PAIR ? (h >> 2) * 0.03 : 0);
      if (near == many && many < 3) gain -= 0.9;
      if (after == many && many < 3) gain -= 0.4;
      // With one turn left after this, a card that surely wins the lead back comes first.
      if (one) gain += (1 - price(k, h)) * 1.2;
    } else {
      // The more cards are left, the more it costs to wait.
      gain += hurry - 0.05 + 4 * (i32r(COUNT, me) / 13.0);
      if (one) gain += 0.6;
    }
  }
  if (listing) { if (found < MOST) { i32w(FOUND, found * 2, a); i32w(FOUND, found * 2 + 1, b); f64w(WORTH, found++, gain); } }
  else if (found == 0 || gain > best) { found = 1; best = gain; bestLo = a; bestHi = b; }
}
function put(r: i32, g: i32, x: i32, y: i32): void { add(x | down(r, g), y | up(r, g)); }
/** Everything `p` can lay, in the order of `combos` in rules.ts. */
function look(p: i32): void {
  me = p; lo = i32r(HANDS, p * 2); hi = i32r(HANDS, p * 2 + 1); now = turns(lo, hi); found = 0; best = 0; near = 99; after = i32r(COUNT, (p + 1) % 4);
  for (let q: i32 = 0; q < 4; q++) if (q != p && i32r(COUNT, q) < near) near = i32r(COUNT, q);
  const any = topSeat < 0 ? 0 : topN;
  if (any == 0 || any == 1) for (let r: i32 = 0; r <= TWO; r++) { const g = held(lo, hi, r); for (let s: i32 = 1; s < 16; s <<= 1) if ((g & s) != 0) put(r, s, 0, 0); }
  if (any == 0 || any == 2 || any == 3) for (let r: i32 = 0; r <= TWO; r++) {
    const g = held(lo, hi, r), k = some(g);
    if (k < 2) continue;
    if (any != 3) for (let i: i32 = 2; i < 16; i <<= 1) if ((g & i) != 0) for (let j: i32 = 1; j < i; j <<= 1) if ((g & j) != 0) put(r, i | j, 0, 0);
    if (any == 2 || k < 3) continue;
    if (k == 3) put(r, g, 0, 0);
    else { put(r, 7, 0, 0); put(r, 11, 0, 0); put(r, 13, 0, 0); put(r, 14, 0, 0); }
  }
  if ((any != 0 && any != 5) || bits(lo) + bits(hi) < 5) return;
  for (let r: i32 = 0; r + 4 < TWO; r++) {
    let x: i32 = 0, y: i32 = 0, all = true;
    for (let i = r; i < r + 4; i++) { const g = held(lo, hi, i); if (g == 0) { all = false; break; } x |= down(i, g & -g); y |= up(i, g & -g); }
    if (!all) continue;
    const g = held(lo, hi, r + 4);
    for (let s: i32 = 1; s < 16; s <<= 1) if ((g & s) != 0) put(r + 4, s, x, y);
  }
  for (let s: i32 = 0; s < 4; s++) {
    const p = lo & (SUIT << s), q = hi & (SUIT << s), k = bits(p) + bits(q), t = 1 << s;
    if (k < 5) continue;
    let x: i32 = 0, y: i32 = 0, j: i32 = 0;
    for (let r: i32 = 0; r <= TWO; r++) { if (held(p, q, r) == 0) continue; if (j < 4) { x |= down(r, t); y |= up(r, t); } else put(r, t, x, y); j++; }
    // Five that are next to each other in the hand, from the second on, and then five that are in a row.
    let u = p, v = q;
    for (let i: i32 = 1; i + 4 < k; i++) {
      const c = lowest(u, v); if (c < 32) u &= ~(1 << c); else v &= ~(1 << (c - 32));
      x = 0; y = 0; j = 0;
      for (let r: i32 = 0; j < 5; r++) { if (held(u, v, r) == 0) continue; x |= down(r, t); y |= up(r, t); j++; }
      add(x, y);
    }
    for (let r: i32 = 0; r + 4 < TWO; r++) {
      x = 0; y = 0; let all = true;
      for (let i = r; i < r + 5; i++) { if (held(p, q, i) == 0) { all = false; break; } x |= down(i, t); y |= up(i, t); }
      if (all) add(x, y);
    }
  }
  for (let r: i32 = 0; r <= TWO; r++) {
    const g = held(lo, hi, r), k = some(g);
    if (k < 3) continue;
    const three = k == 3 ? g : 7;
    for (let i: i32 = 0; i <= TWO; i++) { const e = held(lo, hi, i); if (i == r || some(e) < 2) continue; const f = e & -e, t = e & ~f; put(i, f | (t & -t), down(r, three), up(r, three)); }
    if (k == 4) for (let i: i32 = 0; i <= TWO; i++) { if (i == r) continue; const e = held(lo, hi, i); for (let s: i32 = 1; s < 16; s <<= 1) if ((e & s) != 0) put(i, s, down(r, 15), up(r, 15)); }
  }
}
/** Finds everything `p` can lay and gives how many that are. Then `card` has the cards of one, in two numbers, and `worth` how good it is. */
export function list(p: i32): i32 { begin(); listing = true; look(p); listing = false; return found; }
export function card(i: i32, half: i32): i32 { return i32r(FOUND, i * 2 + half); }
export function worth(i: i32): f64 { return f64r(WORTH, i); }

/** Lays these, or passes when there are none. Gives who is next, or -1 when that was the end. */
function act(p: i32, a: i32, b: i32): i32 {
  const next = (p + 1) % 4;
  if ((a | b) != 0) {
    i32w(HANDS, p * 2, i32r(HANDS, p * 2) & ~a); i32w(HANDS, p * 2 + 1, i32r(HANDS, p * 2 + 1) & ~b);
    read(a, b);
    topSeat = p; topN = n; topKind = kind; topHigh = high; opens = false;
    const left = i32r(COUNT, p) - n;
    i32w(COUNT, p, left);
    if (left == 0) return -1;
  }
  if (next == topSeat) topSeat = -1;
  return next;
}
function cost(k: i32): i32 { return (k == 13 ? 3 : k >= double ? 2 : 1) * k; }
/** Lets `p` do this and plays the game to its end. Gives how bad that is for `p`: what it pays, or less than nothing for what it gets. */
export function play(p: i32, a: i32, b: i32): f64 {
  begin();
  let at = act(p, a, b), sum: i32 = 0;
  while (at >= 0) { look(at); at = found != 0 && (topSeat < 0 || best >= 0) ? act(at, bestLo, bestHi) : act(at, 0, 0); }
  for (let q: i32 = 0; q < 4; q++) sum += cost(i32r(COUNT, q));
  const mine = cost(i32r(COUNT, p));
  return mine != 0 ? mine : -sum / 3.0 - 2;
}
