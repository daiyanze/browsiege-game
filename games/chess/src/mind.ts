// The board on which the computer tries its moves: it changes one board and changes it back, and knows at any time what the position is
// worth. Everything here is done some hundred thousand times for a single move, so nothing is made anew and thrown away.
import { BISHOP, BITES, Board, HILL, HOPS, HOUSE, KING, KNIGHT, NEXT, PAWN, QUEEN, ROOK, file, row, type Move, type Side } from './rules';
import { PHASE, PLACES, W } from './weights';

/** The eight directions, the straight ones first, and how many squares there are to the edge. */
const DIRS = [1, -1, 8, -8, 9, 7, -7, -9];
const EDGE = new Uint8Array(64 * 8);
/** How many steps a king needs from one square to another. */
export const STEPS = new Uint8Array(64 * 64);
/** Whether two squares are on one line, straight or aslant. */
const ALIGNED = new Uint8Array(64 * 64);
for (let s = 0; s < 64; s++) {
  const x = file(s), y = row(s), r = 7 - x, u = 7 - y;
  [r, x, u, y, Math.min(r, u), Math.min(x, u), Math.min(r, y), Math.min(x, y)].forEach((n, d) => { EDGE[s * 8 + d] = n; });
  for (let t = 0; t < 64; t++) { const dx = Math.abs(file(t) - x), dy = Math.abs(row(t) - y); STEPS[s * 64 + t] = Math.max(dx, dy); ALIGNED[s * 64 + t] = +(!dx || !dy || dx === dy); }
}
/** Which rights to castle are gone once something left or came to a square. */
const KEEPS = Uint8Array.from({ length: 64 }, (_, s) => 15 & ~({ 0: 2, 4: 3, 7: 1, 56: 8, 60: 12, 63: 4 }[s] ?? 0));
/** Numbers with which a position gets a short sum of its own. */
const SUMS = (() => { let s = 0x2545f491; const next = () => { s ^= s << 13; s ^= s >>> 17; s ^= s << 5; return s; }; return Int32Array.from({ length: 2 * (13 * 64 + 16 + 65 + 2 + 32) }, next); })();
const RIGHTS = 13 * 64, OVER = RIGHTS + 16, TURN = OVER + 65, CHECKS = TURN + 2;
/** What each piece is worth on each square seen from its side, `piece * 64 + square`, in the opening and, 448 further, in the endgame. */
export const SQUARES = new Int16Array(2 * 7 * 64);
for (let i = 0; i < 896; i++) { const s = i & 63; SQUARES[i] = PLACES[(i >> 6) * 32 + (s >> 3) * 4 + Math.min(s & 7, 7 - (s & 7))]; }
/** What a piece is worth where it is taken and taken back, in hundredths of a pawn. */
export const PRICE = [0, 100, 320, 330, 500, 950, 20000];

/** What `value` adds up besides the pieces and where they stand: the first number of each group in `W`. */
export const AT = { move: 0, lone: 1, twin: 2, late: 3, held: 4, free: 12, open: 20, ownKing: 28, foeKing: 29, knight: 30, bishop: 39, rook: 53, queen: 68, pair: 96, file: 97, half: 98, near: 99, far: 100, gone: 101, bare: 102, danger: 104, hitMinor: 120, hitMajor: 121, minorHits: 122, post: 123 };
/** Where the numbers for how far a piece can go begin, by piece. */
const REACH = [0, 0, AT.knight, AT.bishop, AT.rook, AT.queen];
/** How much a piece that aims next to the king counts. */
const AIM = [0, 0, 3, 3, 4, 7];

const DEEP = 128;
export class Mind extends Board {
  early = 0; late = 0; phase = 0;
  private lo = 0; private hi = 0;
  /** What the last moves did, for taking them back. */
  private n = 0;
  private was = new Int32Array(DEEP * 12);
  /** Squares that pawns of each side could take on, and for each file how far forward and back their pawns are. */
  private bitten = new Uint8Array(128);
  private tall = new Int8Array(16); private low = new Int8Array(16); private many = new Int8Array(16);
  private aims = new Int32Array(2);
  /** The two parts of `value` before they are put together, for the tuner. */
  e = 0; l = 0;

  override set(s: number, p: number): void {
    const q = this.at[s];
    if (q) this.count1(s, q, -1);
    if (p) this.count1(s, p, 1);
    this.at[s] = p;
    if (p === KING) this.kings[0] = s; else if (p === -KING) this.kings[1] = s;
  }
  private count1(s: number, p: number, n: number): void {
    const a = p < 0 ? -p : p, k = p < 0 ? -n : n, z = a * 64 + (p < 0 ? s ^ 56 : s), i = 2 * ((p + 6) * 64 + s);
    this.early += k * SQUARES[z]; this.late += k * SQUARES[z + 448];
    this.phase += n * PHASE[a];
    this.lo ^= SUMS[i]; this.hi ^= SUMS[i + 1];
  }
  take(b: Board): this {
    this.at.fill(0); this.early = this.late = this.phase = this.lo = this.hi = this.n = 0;
    for (let s = 0; s < 64; s++) if (b.at[s]) this.set(s, b.at[s]);
    this.turn = b.turn; this.rights = b.rights; this.over = b.over; this.quiet = b.quiet; this.count = b.count; this.checks = [...b.checks]; this.kings = [...b.kings];
    return this;
  }
  private extra(i: number): number { return SUMS[2 * (RIGHTS + this.rights) + i] ^ SUMS[2 * (OVER + 1 + this.over) + i] ^ SUMS[2 * (TURN + this.turn) + i] ^ (HOUSE.checks ? SUMS[2 * (CHECKS + Math.min(15, this.checks[0])) + i] ^ SUMS[2 * (CHECKS + 16 + Math.min(15, this.checks[1])) + i] : 0); }
  get low32(): number { return (this.lo ^ this.extra(0)) | 0; }
  get high32(): number { return (this.hi ^ this.extra(1)) | 0; }

  /** Whether `by` could take what stands on a square. */
  override hit(s: number, by: Side): boolean {
    const at = this.at, k = by ? -1 : 1, hops = HOPS[s], bites = BITES[by ^ 1][s], e = s * 8;
    for (let i = 0; i < hops.length; i++) if (at[hops[i]] === KNIGHT * k) return true;
    for (let i = 0; i < bites.length; i++) if (at[bites[i]] === PAWN * k) return true;
    if (STEPS[s * 64 + this.kings[by]] === 1) return true;
    for (let d = 0; d < 8; d++) {
      const step = DIRS[d];
      for (let i = EDGE[e + d], t = s + step; i > 0; i--, t += step) { const p = at[t]; if (!p) continue; if (p === QUEEN * k || p === (d < 4 ? ROOK : BISHOP) * k) return true; break; }
    }
    return false;
  }
  /** All moves of the side to move, also those that leave its king open. Writes them into `out` and gives how many. `loud`: only what takes or makes a queen. */
  list(out: Int32Array, loud: boolean): number {
    const { at, turn } = this, k = turn ? -1 : 1, last = turn ? 0 : 7, first = turn ? 6 : 1;
    let n = 0;
    for (let s = 0; s < 64; s++) {
      const p = at[s] * k;
      if (p <= 0) continue;
      if (p === PAWN) {
        const f = s + 8 * k, far = (f >> 3) === last;
        if (f >= 0 && f < 64 && !at[f]) {
          if (far) n = this.becomes(out, n, s, f, loud);
          else if (!loud) { out[n++] = s | (f << 6); if (HOUSE.double && (s >> 3) === first && !at[f + 8 * k]) out[n++] = s | ((f + 8 * k) << 6); }
        }
        const bites = BITES[turn][s];
        for (let i = 0; i < bites.length; i++) { const b = bites[i]; if (at[b] * k < 0 || b === this.over) { if (far) n = this.becomes(out, n, s, b, loud); else out[n++] = s | (b << 6); } }
      } else if (p === KNIGHT || p === KING) {
        const to = p === KNIGHT ? HOPS[s] : NEXT[s];
        for (let i = 0; i < to.length; i++) { const q = at[to[i]] * k; if (q < 0 || (!q && !loud)) out[n++] = s | (to[i] << 6); }
      } else for (let d = p === BISHOP ? 4 : 0, z = p === ROOK ? 4 : 8; d < z; d++) {
        const step = DIRS[d];
        for (let i = EDGE[s * 8 + d], t = s + step; i > 0; i--, t += step) { const q = at[t] * k; if (!q) { if (!loud) out[n++] = s | (t << 6); continue; } if (q < 0) out[n++] = s | (t << 6); break; }
      }
    }
    const own = turn ? this.rights >> 2 : this.rights & 3, h = turn ? 56 : 0, foe = (turn ^ 1) as Side;
    if (!loud && own && !this.hit(h + 4, foe)) {
      if (own & 1 && !at[h + 5] && !at[h + 6] && !this.hit(h + 5, foe)) out[n++] = (h + 4) | ((h + 6) << 6);
      if (own & 2 && !at[h + 3] && !at[h + 2] && !at[h + 1] && !this.hit(h + 3, foe)) out[n++] = (h + 4) | ((h + 2) << 6);
    }
    return n;
  }
  private becomes(out: Int32Array, n: number, a: number, b: number, loud: boolean): number { const all = HOUSE.promote; for (let i = 0; i < (loud ? 1 : all.length); i++) out[n++] = a | (b << 6) | (all[i] << 12); return n; }
  private keep(): void {
    const w = this.was, i = this.n++ * 12;
    w[i + 1] = this.rights; w[i + 2] = this.over; w[i + 3] = this.quiet; w[i + 4] = this.lo; w[i + 5] = this.hi; w[i + 6] = this.early; w[i + 7] = this.late; w[i + 8] = this.phase; w[i + 9] = this.checks[0]; w[i + 10] = this.checks[1];
  }
  private restore(): number {
    const w = this.was, i = --this.n * 12;
    this.rights = w[i + 1]; this.over = w[i + 2]; this.quiet = w[i + 3]; this.lo = w[i + 4]; this.hi = w[i + 5]; this.early = w[i + 6]; this.late = w[i + 7]; this.phase = w[i + 8]; this.checks[0] = w[i + 9]; this.checks[1] = w[i + 10];
    return w[i];
  }
  /** Does a move that `list` gave. False, and nothing has changed, if it leaves the own king open. `check`: whether that king is in check now. */
  make(m: Move, check: boolean): boolean {
    const { at, turn } = this, k = turn ? -1 : 1, a = m & 63, b = (m >> 6) & 63, turned = m >> 12, p = at[a] * k;
    this.keep();
    this.was[(this.n - 1) * 12] = at[b];
    const passing = p === PAWN && b === this.over;
    this.set(a, 0);
    if (passing) this.set(b - 8 * k, 0);
    this.set(b, (turned || p) * k);
    if (p === KING && (a - b === 2 || b - a === 2)) { const long = b < a; this.set(long ? b - 2 : b + 1, 0); this.set(long ? b + 1 : b - 1, ROOK * k); }
    this.over = p === PAWN && (b - a) * k === 16 && ((file(b) > 0 && at[b - 1] === -PAWN * k) || (file(b) < 7 && at[b + 1] === -PAWN * k)) ? (a + b) >> 1 : -1;
    this.rights &= KEEPS[a] & KEEPS[b];
    this.quiet = this.was[(this.n - 1) * 12] || p === PAWN ? 0 : this.quiet + 1;
    this.turn = (turn ^ 1) as Side;
    // Only a piece that stood in line with the king can have opened the way to it.
    if ((check || p === KING || passing || ALIGNED[a * 64 + this.kings[turn]]) && this.hit(this.kings[turn], this.turn)) { this.undo(m); return false; }
    return true;
  }
  undo(m: Move): void {
    const { at } = this, turn = (this.turn ^ 1) as Side, k = turn ? -1 : 1, a = m & 63, b = (m >> 6) & 63, p = m >> 12 ? PAWN : at[b] * k, took = this.restore();
    this.turn = turn;
    at[a] = p * k; at[b] = took;
    if (p === KING) { this.kings[turn] = a; if (a - b === 2 || b - a === 2) { const long = b < a; at[long ? b - 2 : b + 1] = ROOK * k; at[long ? b + 1 : b - 1] = 0; } } else if (p === PAWN && b === this.over) at[b - 8 * k] = -PAWN * k;
  }
  /** Lets the other side move twice. */
  pass(): void { this.keep(); this.turn = (this.turn ^ 1) as Side; this.over = -1; this.quiet = 0; }
  unpass(): void { this.restore(); this.turn = (this.turn ^ 1) as Side; }

  /** The square of the cheapest piece of a side that could take on `s`, or -1. */
  private cheapest(s: number, side: Side): number {
    const { at } = this, k = side ? -1 : 1, bites = BITES[side ^ 1][s], hops = HOPS[s];
    for (let i = 0; i < bites.length; i++) if (at[bites[i]] === PAWN * k) return bites[i];
    for (let i = 0; i < hops.length; i++) if (at[hops[i]] === KNIGHT * k) return hops[i];
    let best = -1, price = 99;
    for (let d = 7; d >= 0; d--) {
      const step = DIRS[d];
      for (let i = EDGE[s * 8 + d], t = s + step; i > 0; i--, t += step) { const p = at[t] * k; if (!p) continue; if (p > 0 && p < price && (p === QUEEN || p === (d < 4 ? ROOK : BISHOP))) { best = t; price = p; } break; }
      if (price === BISHOP) return best;
    }
    if (best < 0) { const q = this.kings[side]; if (at[q] === KING * k && STEPS[q * 64 + s] === 1) return q; }
    return best;
  }
  private gain = new Int32Array(40); private lifted = new Int32Array(80);
  /** What a move wins or loses if both sides go on taking on its square as long as that pays. */
  trade(m: Move): number {
    const { at, gain, lifted } = this, a = m & 63, b = (m >> 6) & 63;
    let side = (this.turn ^ 1) as Side, p = Math.abs(at[a]), n = 0, k = 0;
    gain[0] = PRICE[Math.abs(at[b])] + (m >> 12 ? PRICE[m >> 12] - 100 : 0) + (p === PAWN && b === this.over ? 100 : 0);
    if (m >> 12) p = m >> 12;
    lifted[k++] = a; lifted[k++] = at[a]; at[a] = 0;
    for (let c = this.cheapest(b, side); c >= 0 && n < 30; c = this.cheapest(b, side)) {
      n++;
      gain[n] = PRICE[p] - gain[n - 1];
      p = Math.abs(at[c]);
      // A king may not go where he would be taken.
      if (p === KING) { const t = at[c]; at[c] = 0; const foe = this.cheapest(b, (side ^ 1) as Side); at[c] = t; if (foe >= 0) { n--; break; } }
      lifted[k++] = c; lifted[k++] = at[c]; at[c] = 0;
      side = (side ^ 1) as Side;
    }
    while (k) { const p = lifted[--k]; at[lifted[--k]] = p; }
    for (; n > 0; n--) gain[n - 1] = -Math.max(-gain[n - 1], gain[n]);
    return gain[0];
  }

  /** Adds up what is not in the squares, from white's side, into `e` for the opening and `l` for the endgame. */
  sum(): void {
    const { at, kings, tall, low, many, bitten, aims } = this;
    let e = this.early, l = this.late;
    bitten.fill(0);
    for (let i = 0; i < 16; i++) { tall[i] = 0; low[i] = 8; many[i] = 0; }
    for (let s = 8; s < 56; s++) {
      const p = at[s];
      if (p !== PAWN && p !== -PAWN) continue;
      const w = p < 0 ? 1 : 0, i = w * 8 + (s & 7), y = w ? 7 - (s >> 3) : s >> 3, b = BITES[w][s];
      many[i]++; if (y > tall[i]) tall[i] = y; if (y < low[i]) low[i] = y;
      for (let j = 0; j < b.length; j++) bitten[w * 64 + b[j]] = 1;
    }
    let i = 0, pairs = 0;
    aims[0] = aims[1] = 0;
    const add = W;
    for (let s = 0; s < 64; s++) {
      const p = at[s];
      if (!p) continue;
      const w = p < 0 ? 1 : 0, k = w ? -1 : 1, a = p * k, x = s & 7, y = w ? 7 - (s >> 3) : s >> 3, own = w * 8 + x, foe = (w ^ 1) * 8 + x, theirs = (w ^ 1) * 64;
      if (a === PAWN) {
        const left = x > 0, right = x < 7, f = s + 8 * k;
        if (!(left && many[own - 1]) && !(right && many[own + 1])) { e += k * add[AT.lone]; l += k * add[AT.lone + 128]; }
        else if (!(left && low[own - 1] <= y) && !(right && low[own + 1] <= y) && bitten[theirs + f]) { e += k * add[AT.late]; l += k * add[AT.late + 128]; }
        if (many[own] > 1 && y < tall[own]) { e += k * add[AT.twin]; l += k * add[AT.twin + 128]; }
        if (bitten[w * 64 + s] || (left && at[s - 1] === p) || (right && at[s + 1] === p)) { i = AT.held + y; e += k * add[i]; l += k * add[i + 128]; }
        // Nobody can stop it any more but pieces.
        if (y === tall[own] && (!many[foe] || 7 - low[foe] <= y) && !(left && many[foe - 1] && 7 - low[foe - 1] > y) && !(right && many[foe + 1] && 7 - low[foe + 1] > y)) {
          i = AT.free + y; e += k * add[i]; l += k * add[i + 128];
          if (!at[f]) { i = AT.open + y; e += k * add[i]; l += k * add[i + 128]; }
          if (y > 2) { const t = (y - 2) * k; l += t * (STEPS[kings[w] * 64 + f] * add[AT.ownKing + 128] + STEPS[kings[w ^ 1] * 64 + f] * add[AT.foeKing + 128]); }
        }
        continue;
      }
      const king = kings[w ^ 1] * 64;
      let n = 0, aim = 0;
      if (a === KING) {
        // Pawns in front of a king who has castled.
        if (y < 2) for (let c = x ? x - 1 : 0; c <= x + 1 && c < 8; c++) { const z = low[w * 8 + c]; i = z <= 2 && z > 0 && many[w * 8 + c] ? (z === y + 1 ? AT.near : AT.far) : many[(w ^ 1) * 8 + c] ? AT.gone : AT.bare; e += k * add[i]; l += k * add[i + 128]; }
        if (HOUSE.hill) { let d = 9; for (let j = 0; j < 4; j++) d = Math.min(d, STEPS[s * 64 + HILL[j]]); e -= d * 45 * k; l -= d * 60 * k; }
        continue;
      }
      if (bitten[theirs + s]) { i = a < ROOK ? AT.hitMinor : AT.hitMajor; e += k * add[i]; l += k * add[i + 128]; }
      if (a === KNIGHT) {
        const to = HOPS[s];
        for (let j = 0; j < to.length; j++) { const t = to[j], q = at[t] * k; if (q <= 0 && !bitten[theirs + t]) { n++; if (q < -BISHOP && q > -KING) { e += k * add[AT.minorHits]; l += k * add[AT.minorHits + 128]; } } if (STEPS[king + t] < 2) aim++; }
        if (y > 2 && y < 6 && bitten[w * 64 + s]) { e += k * add[AT.post]; l += k * add[AT.post + 128]; }
      } else {
        for (let d = a === BISHOP ? 4 : 0, z = a === ROOK ? 4 : 8; d < z; d++) {
          const step = DIRS[d];
          for (let j = EDGE[s * 8 + d], t = s + step; j > 0; j--, t += step) {
            const q = at[t] * k;
            if (STEPS[king + t] < 2) aim++;
            if (q <= 0 && !bitten[theirs + t]) { n++; if (a === BISHOP && q < -BISHOP && q > -KING) { e += k * add[AT.minorHits]; l += k * add[AT.minorHits + 128]; } }
            if (q) break;
          }
        }
        if (a === BISHOP) { pairs += w ? 16 : 1; if ((w ? pairs >> 4 : pairs & 15) === 2) { e += k * add[AT.pair]; l += k * add[AT.pair + 128]; } }
        else if (a === ROOK && !many[own]) { i = many[foe] ? AT.half : AT.file; e += k * add[i]; l += k * add[i + 128]; }
      }
      i = REACH[a] + n; e += k * add[i]; l += k * add[i + 128];
      if (aim) aims[w] += AIM[a] + aim;
    }
    for (let w = 0; w < 2; w++) { const k = w ? -1 : 1, z = AT.danger + Math.min(15, aims[w] >> 1); e += k * add[z]; l += k * add[z + 128]; }
    if (HOUSE.checks) { const c = this.checks, d = (2 * 260 * (c[0] * c[0] - c[1] * c[1])) / (HOUSE.checks * HOUSE.checks); e += d; l += d; }
    this.e = e; this.l = l;
  }
  /** How well the side to move stands, in hundredths of a pawn. */
  value(): number {
    this.sum();
    const { e, l, kings } = this, f = this.phase > 24 ? 24 : this.phase;
    let v = (e * f + l * (24 - f)) / 24;
    // With pieces only and far ahead, drive the other king to the edge and come closer with one's own.
    if (this.phase < 9 && Math.abs(l) > 350) { const w = l > 0 ? 0 : 1, a = kings[w], b = kings[w ^ 1], edge = Math.max(3 - file(b), file(b) - 4) + Math.max(3 - row(b), row(b) - 4), far = Math.abs(file(a) - file(b)) + Math.abs(row(a) - row(b)); v += (edge * 12 + (14 - far) * 5) * (w ? -1 : 1); }
    v = Math.trunc((v * (100 - Math.min(80, this.quiet))) / 100);
    return (this.turn ? -v : v) + W[AT.move];
  }
}
