// How a hand falls into sets and a pair, and how far it still is from that.
import { KINDS, type Kind } from './tiles';

/** Three in a row from `k` on, or three or four of `k`. */
export interface Part { t: 'chow' | 'pung' | 'kong'; k: Kind }
/** Every way in which these tiles are `sets` sets and a pair. */
export function divide(n: readonly number[], sets: number): { pair: Kind; parts: Part[] }[] {
  const c = [...n], out: { pair: Kind; parts: Part[] }[] = [], parts: Part[] = [];
  let pair = -1;
  const go = (k: number, left: number): void => {
    while (k < KINDS && !c[k]) k++;
    if (k === KINDS) { if (!left && pair >= 0) out.push({ pair, parts: parts.map((p) => ({ ...p })) }); return; }
    if (c[k] >= 3 && left) { c[k] -= 3; parts.push({ t: 'pung', k }); go(k, left - 1); parts.pop(); c[k] += 3; }
    if (c[k] >= 2 && pair < 0) { c[k] -= 2; pair = k; go(k, left); pair = -1; c[k] += 2; }
    if (left && k < 27 && k % 9 < 7 && c[k + 1] && c[k + 2]) { c[k]--; c[k + 1]--; c[k + 2]--; parts.push({ t: 'chow', k }); go(k, left - 1); parts.pop(); c[k]++; c[k + 1]++; c[k + 2]++; }
  };
  go(0, sets);
  return out;
}

const FAR = 99;
/** Which tiles may be wanted: only these ranks, and rows or not. */
export interface Limits { low?: number; high?: number; rows?: boolean }
let known = new Map<number, Uint8Array>();
/** For nine kinds in a row: how many tiles are missing for 0 to 4 sets without a pair, then for as many with one. */
function costs(n: readonly number[], from: number, low: number, high: number, rows: boolean): Uint8Array {
  let key = 0;
  for (let i = 0; i < 9; i++) key = key * 5 + n[from + i];
  key = ((key * 9 + low) * 9 + high) * 2 + +rows;
  const had = known.get(key);
  if (had) return had;
  // How many rows began one and two places before, how many sets there are, and whether there is a pair.
  let now = new Uint8Array(90).fill(FAR);
  now[0] = 0;
  for (let i = 0; i < 9; i++) {
    const next = new Uint8Array(90).fill(FAR), have = n[from + i], may = i >= low && i <= high, most = rows && may && i + 2 <= high ? 2 : 0;
    for (let a = 0; a < 3; a++) for (let b = 0; b < 3; b++) for (let j = 0; j < 5; j++) for (let p = 0; p < 2; p++) {
      const was = now[((a * 3 + b) * 5 + j) * 2 + p];
      if (was >= FAR) continue;
      for (let r = 0; r <= most; r++) for (let t = 0; t <= (may ? 1 : 0); t++) for (let q = 0; q <= (may && !p ? 1 : 0); q++) {
        const want = a + b + r + 3 * t + 2 * q, sets = j + r + t;
        if (want > 4 || sets > 4) continue;
        const at = ((r * 3 + a) * 5 + sets) * 2 + p + q, cost = was + Math.max(0, want - have);
        if (cost < next[at]) next[at] = cost;
      }
    }
    now = next;
  }
  const out = new Uint8Array(10);
  for (let p = 0; p < 2; p++) for (let j = 0; j < 5; j++) out[p * 5 + j] = now[j * 2 + p];
  if (known.size > 150000) known = new Map();
  known.set(key, out);
  return out;
}
/** Honors make no rows. */
function honors(n: readonly number[]): Uint8Array {
  const out = new Uint8Array(10).fill(FAR);
  out[0] = 0;
  for (let k = 27; k < KINDS; k++) for (let j = 4; j >= 0; j--) {
    if (j) out[5 + j] = Math.min(out[5 + j], out[5 + j - 1] + Math.max(0, 3 - n[k]));
    out[5 + j] = Math.min(out[5 + j], out[j] + Math.max(0, 2 - n[k]));
    if (j) out[j] = Math.min(out[j], out[j - 1] + Math.max(0, 3 - n[k]));
  }
  return out;
}
/** How many tiles are missing for so many sets and a pair: none is a hand that is complete, one is ready. `suits` says which of the four are used at all. */
export function missing(n: readonly number[], sets: number, suits = [true, true, true, true], { low = 0, high = 8, rows = true }: Limits = {}): number {
  let all: Uint8Array | null = null;
  for (let s = 0; s < 4; s++) {
    if (!suits[s]) continue;
    const one = s < 3 ? costs(n, s * 9, low, high, rows) : honors(n);
    if (!all) { all = one; continue; }
    const sum = new Uint8Array(10).fill(FAR);
    for (let j = 0; j <= sets; j++) for (let i = 0; i <= j; i++) {
      sum[j] = Math.min(sum[j], all[i] + one[j - i]);
      sum[5 + j] = Math.min(sum[5 + j], all[5 + i] + one[j - i], all[i] + one[5 + j - i]);
    }
    all = sum;
  }
  return all ? all[5 + sets] : FAR;
}
/** How many are missing for seven pairs. In China four of a kind are two of them. */
export const missingPairs = (n: readonly number[]): number => { let have = 0; for (const x of n) have += x >> 1; return Math.max(0, 7 - have); };
