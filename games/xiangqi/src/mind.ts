// The board on which the computer tries its moves: it knows at any time what the position is worth. Everything here is done some hundred
// thousand times for a single move, so nothing is made anew and thrown away.
import { A, B, BISHOP, Board, C, CELLS, GUARD, HIT, HOUSE, K, KING, KNIGHT, N, P, PAWN, PRICK, R, RAYS } from './rules';
import { PHASE, PLACES, W } from './weights';

/** What a piece is worth where it is taken and taken back, in hundredths of a soldier at home. */
export const PRICE = [0, 20000, 200, 200, 420, 920, 440, 110];
/** What `value` adds up besides the pieces and where they stand: the first number of each group in `W`. */
export const AT = { move: 0, chariot: 1, horse: 19, cannon: 28, pair: 46, hollow: 47, pinned: 57, guards: 58, elephants: 67, danger: 76, soldier: 92, stuck: 93, face: 94, safe: 95 };
export const SIZE = 96;
/** How much a piece that aims into the palace counts. */
const AIM = [0, 0, 0, 0, 3, 3, 2, 2];
/** For each side: the king's palace. */
const PALACE = new Uint8Array(2 * CELLS);
for (const [s, top] of [[0, 7], [1, 0]]) for (let y = top; y < top + 3; y++) for (let x = 3; x < 6; x++) PALACE[s * CELLS + y * 9 + x] = 1;
/** The four directions, and how many cells there are to the edge. */
const STEP = [-9, -1, 1, 9];
const EDGE = new Uint8Array(CELLS * 4);
/** Whether moving from or to a cell can lay a king open who stands on another: they are on one line, or a horse could jump over the cell. */
const OPENS = new Uint8Array(CELLS * CELLS);
for (let c = 0; c < CELLS; c++) {
  const x = c % 9, y = Math.floor(c / 9);
  [y, x, 8 - x, 9 - y].forEach((n, d) => { EDGE[c * 4 + d] = n; });
  for (let t = 0; t < CELLS; t++) { const dx = Math.abs((t % 9) - x), dy = Math.abs(Math.floor(t / 9) - y); OPENS[c * CELLS + t] = +(!dx || !dy || (dx === 1 && dy === 1)); }
}
/** The same place for the other side, turned round. */
const turned = (c: number) => CELLS - 1 - c;
/** What each piece is worth on each cell, for red, in the opening and then in the endgame. */
const VALUES = new Int16Array(2 * 15 * CELLS);
for (let l = 0; l < 2; l++) for (let p = K; p <= P; p++) for (let c = 0; c < CELLS; c++) {
  const x = c % 9, v = PLACES[l * 400 + p * 50 + Math.floor(c / 9) * 5 + Math.min(x, 8 - x)];
  VALUES[(l * 15 + p + 7) * CELLS + c] = v; VALUES[(l * 15 - p + 7) * CELLS + turned(c)] = -v;
}

export class Mind extends Board {
  early = 0; late = 0; phase = 0;
  /** How many of each piece there are, `piece + 7`. */
  readonly many = new Int8Array(15);
  private aims = new Int32Array(2);
  /** The two parts of `value` before they are put together, for the tuner. */
  e = 0; l = 0;
  override put(c: number, p: number): void {
    const q = this.b[c];
    if (q) { const i = (q + 7) * CELLS + c; this.early -= VALUES[i]; this.late -= VALUES[i + 15 * CELLS]; this.phase -= PHASE[q < 0 ? -q : q]; this.many[q + 7]--; }
    super.put(c, p);
    if (p) { const i = (p + 7) * CELLS + c; this.early += VALUES[i]; this.late += VALUES[i + 15 * CELLS]; this.phase += PHASE[p < 0 ? -p : p]; this.many[p + 7]++; }
  }
  override check(side: number): boolean {
    const k = this.kings[side], { b } = this, f = side ? 1 : -1, prick = PRICK[1 - side][k], h = HIT[k];
    if (k < 0) return true;
    for (let i = 0; i < prick.length; i++) if (b[prick[i]] === f * P) return true;
    for (let i = 0; i < h.length; i += 2) if (b[h[i]] === f * N && !b[h[i + 1]]) return true;
    for (let d = 0; d < 4; d++) {
      const step = STEP[d];
      let n = EDGE[k * 4 + d], c = k + step;
      while (n > 0 && !b[c]) { n--; c += step; }
      if (!n) continue;
      if (b[c] === f * R || b[c] === f * K) return true;
      for (n--, c += step; n > 0 && !b[c]; n--, c += step);
      if (n > 0 && b[c] === f * C) return true;
    }
    return HOUSE.swim && super.check(side);
  }
  /** Whether a move could leave the own king open at all. Only asked when he is not in check. */
  opens(from: number, to: number): boolean { const k = this.kings[this.turn] * CELLS; return HOUSE.swim || this.kings[this.turn] === from || OPENS[k + from] > 0 || OPENS[k + to] > 0; }
  override list(out: Int32Array | number[], n = 0, takes = false): number {
    const { b, turn } = this, me = turn ? -1 : 1;
    for (let c = 0; c < CELLS; c++) {
      const p = b[c] * me;
      if (p <= 0) continue;
      const head = c * CELLS;
      if (p === R || p === C) {
        for (let d = 0; d < 4; d++) {
          const step = STEP[d];
          let i = EDGE[c * 4 + d], t = c + step;
          for (; i > 0 && !b[t]; i--, t += step) if (!takes) out[n++] = head + t;
          if (p === C) for (i--, t += step; i > 0 && !b[t]; i--, t += step);
          if (i > 0 && b[t] * me < 0) out[n++] = head + t;
        }
      } else if (p === N || p === B) {
        const to = p === N ? KNIGHT[c] : BISHOP[turn][c];
        for (let i = 0; i < to.length; i += 2) if (!b[to[i + 1]]) { const q = b[to[i]] * me; if (q < 0 || (!q && !takes)) out[n++] = head + to[i]; }
      } else {
        const to = (p === P ? PAWN : p === A ? GUARD : KING)[turn][c];
        for (let i = 0; i < to.length; i++) { const q = b[to[i]] * me; if (q < 0 || (!q && !takes)) out[n++] = head + to[i]; }
      }
    }
    return n;
  }
  /** The cell of the cheapest piece of a side that could take on `c`, or -1. */
  private cheapest(c: number, side: number): number {
    const { b } = this, f = side ? -1 : 1, prick = PRICK[side][c], h = HIT[c];
    for (let i = 0; i < prick.length; i++) if (b[prick[i]] === f * P) return prick[i];
    // Guards and elephants go back the way they came.
    const inside = PALACE[side * CELLS + c] > 0, guard = GUARD[side][c], el = BISHOP[side][c];
    if (inside) for (let i = 0; i < guard.length; i++) if (b[guard[i]] === f * A) return guard[i];
    if (HOUSE.swim || (side ? c < 45 : c >= 45)) for (let i = 0; i < el.length; i += 2) if (b[el[i]] === f * B && !b[el[i + 1]]) return el[i];
    for (let i = 0; i < h.length; i += 2) if (b[h[i]] === f * N && !b[h[i + 1]]) return h[i];
    let best = -1, price = 9;
    const rays = RAYS[c];
    for (let d = 0; d < 4; d++) {
      const ray = rays[d];
      let i = 0;
      while (i < ray.length && !b[ray[i]]) i++;
      if (i === ray.length) continue;
      const p = b[ray[i]] * f;
      if (p === R && price > 2) { best = ray[i]; price = 2; } else if (p === K && price > 3 && i === 0 && inside) { best = ray[i]; price = 3; }
      if (price > 1) { for (i++; i < ray.length && !b[ray[i]]; i++); if (i < ray.length && b[ray[i]] === f * C) { best = ray[i]; price = 1; } }
    }
    return best;
  }
  private gain = new Int32Array(40); private lifted = new Int32Array(80);
  /** What a move wins or loses if both sides go on taking on its cell as long as that pays. */
  trade(from: number, to: number): number {
    const { b, gain, lifted } = this;
    let side = 1 - this.turn, p = Math.abs(b[from]), n = 0, k = 0;
    gain[0] = b[to] ? PRICE[Math.abs(b[to])] : 0;
    const stood = b[to];
    lifted[k++] = from; lifted[k++] = b[from]; b[to] = b[from]; b[from] = 0;
    for (let c = this.cheapest(to, side); c >= 0 && n < 30; c = this.cheapest(to, side)) {
      n++;
      gain[n] = PRICE[p] - gain[n - 1];
      p = Math.abs(b[c]);
      // A king may not go where he would be taken.
      if (p === K) { const t = b[c]; b[c] = 0; const foe = this.cheapest(to, 1 - side); b[c] = t; if (foe >= 0) { n--; break; } }
      lifted[k++] = c; lifted[k++] = b[c]; b[c] = 0;
      side = 1 - side;
    }
    while (k) { const q = lifted[--k]; b[lifted[--k]] = q; }
    b[to] = stood;
    for (; n > 0; n--) gain[n - 1] = -Math.max(-gain[n - 1], gain[n]);
    return gain[0];
  }
  /** Adds up what is not in the cells, from red's side, into `e` for the opening and `l` for the endgame. */
  sum(): void {
    const { b, kings, many, aims } = this;
    let e = this.early, l = this.late, i = 0;
    aims[0] = aims[1] = 0;
    for (let c = 0; c < CELLS; c++) {
      const p = b[c];
      if (!p) continue;
      const w = p < 0 ? 1 : 0, k = w ? -1 : 1, a = p * k;
      if (a < N) continue;
      const foe = (1 - w) * CELLS;
      let n = 0, aim = 0;
      if (a === N) {
        const to = KNIGHT[c];
        for (let j = 0; j < to.length; j += 2) if (!b[to[j + 1]]) { const t = to[j]; if (b[t] * k <= 0) n++; if (PALACE[foe + t]) aim++; }
        i = AT.horse + n; e += k * W[i]; l += k * W[i + SIZE];
      } else if (a === R) {
        for (let d = 0; d < 4; d++) { const step = STEP[d]; for (let j = EDGE[c * 4 + d], t = c + step; j > 0; j--, t += step) { const q = b[t] * k; if (PALACE[foe + t]) aim++; if (q <= 0) n++; if (q) break; } }
        i = AT.chariot + n; e += k * W[i]; l += k * W[i + SIZE];
      } else if (a === C) {
        for (let d = 0; d < 4; d++) {
          const step = STEP[d];
          let j = EDGE[c * 4 + d], t = c + step;
          for (; j > 0 && !b[t]; j--, t += step) n++;
          for (j--, t += step; j > 0; j--, t += step) { const q = b[t] * k; if (PALACE[foe + t]) aim++; if (q) { if (q === -N || q === -R || q === -C) aim++; break; } }
        }
        i = AT.cannon + n; e += k * W[i]; l += k * W[i + SIZE];
      } else {
        // Two soldiers side by side guard each other once they are over the river.
        if (w ? c >= 45 : c < 45) { const x = c % 9; if (PALACE[foe + c]) aim += 2; if (x < 8 && b[c + 1] === p) { e += k * W[AT.soldier]; l += k * W[AT.soldier + SIZE]; } }
        // One right in front of a horse at home holds it up.
        else if (b[c + 9 * k] === N * k) { e += k * W[AT.stuck]; l += k * W[AT.stuck + SIZE]; }
      }
      if (aim) aims[w] += AIM[a] + aim;
    }
    for (let w = 0; w < 2; w++) {
      const k = w ? -1 : 1, f = -k, own = k, foe = -k;
      // What stands between the king and the guns of the others.
      const rays = RAYS[kings[w]];
      for (let d = 0; d < 4; d++) {
        const ray = rays[d];
        let n = 0;
        for (let j = 0; j < ray.length && n < 3; j++) {
          const q = b[ray[j]];
          if (!q) continue;
          if (q === f * C && n === 0) { i = AT.hollow + j; e -= k * W[i]; l -= k * W[i + SIZE]; } else if (q === f * C && n === 2) { e -= k * W[AT.pinned]; l -= k * W[AT.pinned + SIZE]; } else if (q === f * R && n === 1) { e -= k * W[AT.face]; l -= k * W[AT.face + SIZE]; }
          n++;
        }
      }
      // Guards are missed most against chariots, elephants against cannons.
      i = AT.guards + Math.min(2, many[own * A + 7]) * 3 + Math.min(2, many[foe * R + 7]); e += k * W[i]; l += k * W[i + SIZE];
      i = AT.elephants + Math.min(2, many[own * B + 7]) * 3 + Math.min(2, many[foe * C + 7]); e += k * W[i]; l += k * W[i + SIZE];
      if (many[own * C + 7] > 1) { e += k * W[AT.pair]; l += k * W[AT.pair + SIZE]; }
      i = AT.danger + Math.min(15, aims[w] >> 1); e += k * W[i]; l += k * W[i + SIZE];
    }
    this.e = e; this.l = l;
  }
  /** Whether a side has anything left with which it could win. */
  armed(side: number): boolean { const { many } = this, f = side ? -1 : 1; return many[f * N + 7] + many[f * R + 7] + many[f * C + 7] + many[f * P + 7] > 0; }
  /** How well the side to move stands. */
  value(): number {
    this.sum();
    const f = this.phase > 16 ? 16 : this.phase;
    let v = Math.trunc((this.e * f + this.l * (16 - f)) / 16);
    // Who cannot attack any more cannot win.
    if (v > 0 ? !this.armed(0) : !this.armed(1)) v = Math.trunc(v / 16);
    return (this.turn ? -v : v) + W[AT.move];
  }
}
