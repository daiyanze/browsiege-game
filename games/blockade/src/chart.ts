// The three seas. Half of each is written down, the other half is the same turned by half a turn, so
// that nobody has the better side. An island is a hill with a wavy shore, and most have a browser
// window or two that got stranded on them; both stop shells and sight.
import { EDGE, MAP } from './data';
import { hyp } from '../../../shared/content/hyp';

export interface Board { x: number; z: number; yaw: number; w: number; h: number; base: number; look: number }
export interface Isle { x: number; z: number; r: number; h: number; seed: number; boards: Board[] }
export const CHARTS = ['strip', 'popups', 'hero'] as const;
export type ChartId = (typeof CHARTS)[number];
type Row = [x: number, z: number, r: number, h: number, boards: number];
const HALF: Record<ChartId, Row[]> = {
  // Two chains along the sides, open water in the middle.
  strip: [[-330, -210, 52, 30, 2], [-390, -60, 40, 24, 1], [-300, 90, 58, 34, 2], [-430, 230, 44, 26, 1], [-120, -150, 34, 20, 1], [-60, 210, 30, 18, 1], [-170, 330, 36, 22, 1]],
  // Many small ones.
  popups: [[-90, -30, 34, 26, 2], [-210, -130, 30, 22, 1], [-250, 60, 36, 28, 2], [-60, 160, 28, 20, 1], [-380, -40, 34, 24, 1], [-180, 240, 34, 24, 1], [-390, 200, 38, 28, 2], [-40, -270, 28, 20, 1], [-330, -280, 34, 24, 1], [-500, 80, 26, 18, 0]],
  // One great one in the middle and guards around it.
  hero: [[-46, 30, 78, 40, 2], [-260, -60, 40, 26, 1], [-190, 210, 44, 28, 1], [-420, 60, 48, 30, 2], [-330, 300, 30, 18, 0], [-400, -240, 40, 24, 1]],
};

export class Chart {
  readonly isles: Isle[];
  constructor(readonly id: ChartId) {
    this.isles = HALF[id].flatMap(([x, z, r, h, n], i) => [make(x * MAP, z * MAP, r * 0.9, h, n, i + 1, 0), make(-x * MAP, -z * MAP, r * 0.9, h, n, i + 1, Math.PI)]);
  }
  /** How high the ground is, below 0 under water. Far from any island it is just deep. `boards` counts what stands on it too. */
  height(x: number, z: number, boards = true): number {
    let best = -20;
    for (const i of this.isles) {
      const dx = x - i.x, dz = z - i.z, d = hyp(dx, dz);
      if (d > i.r * 1.9) continue;
      best = Math.max(best, rise(i, dx, dz, d));
      if (boards && d < i.r) for (const b of i.boards) {
        const c = Math.cos(b.yaw), s = Math.sin(b.yaw), u = (x - b.x) * c + (z - b.z) * s, v = -(x - b.x) * s + (z - b.z) * c;
        if (Math.abs(u) < b.w / 2 && Math.abs(v) < 1.4) best = Math.max(best, b.base + b.h);
      }
    }
    return best;
  }
  /** Whether nothing stands between two places at a height. */
  clear(x: number, z: number, x2: number, z2: number, y = 4): boolean {
    const d = hyp(x2 - x, z2 - z), ux = (x2 - x) / (d || 1), uz = (z2 - z) / (d || 1);
    for (const i of this.isles) {
      // Only along the part of the way that passes the island.
      const t = (i.x - x) * ux + (i.z - z) * uz, off = Math.abs((i.x - x) * uz - (i.z - z) * ux), r = i.r * 1.35;
      if (off > r || t < -r || t > d + r) continue;
      for (let a = Math.max(0, t - r); a < Math.min(d, t + r); a += 5) if (this.height(x + ux * a, z + uz * a) > y) return false;
    }
    return true;
  }
}
const shore = (i: Isle, a: number): number => { const s = i.seed * 1.7; return i.r * (1 + 0.16 * Math.sin(2 * a + s) + 0.1 * Math.sin(3 * a + s * 2.3) + 0.05 * Math.sin(5 * a + s * 3.1)); };
function rise(i: Isle, dx: number, dz: number, d: number): number {
  // The half that is turned round is turned round in its bumps as well.
  const [x, z] = i.seed < 0 ? [-dx, -dz] : [dx, dz], own = i.seed < 0 ? { ...i, seed: -i.seed } : i;
  const t = 1 - d / shore(own, Math.atan2(z, x));
  if (t <= 0) return t * 24;
  const k = Math.min(1, t * 1.7), bump = 0.12 * Math.sin(x * 0.19 + own.seed) * Math.cos(z * 0.17 + own.seed * 2) + 0.07 * Math.sin(x * 0.41 + z * 0.33);
  return t < 0.09 ? t * 12 : 1.1 + (i.h - 1) * (k * k * (3 - 2 * k)) * (0.85 + bump);
}
function make(x: number, z: number, r: number, h: number, n: number, seed: number, turn: number): Isle {
  const isle: Isle = { x, z, r, h, seed: turn ? -seed : seed, boards: [] };
  for (let k = 0; k < n; k++) {
    const a = seed * 2.1 + k * 2.6 + turn, d = r * (n > 1 ? 0.34 : 0.12), dx = Math.cos(a) * d, dz = Math.sin(a) * d;
    const ground = rise(isle, dx, dz, d), w = r * (0.62 - k * 0.12);
    // They face the one who looks down from the south, more or less.
    isle.boards.push({ x: x + dx, z: z + dz, yaw: Math.sin(seed * 2.3 + k * 1.9) * 0.55 + turn, w, h: w * 0.72, base: ground - 2, look: (seed + k) % 5 });
  }
  return isle;
}

/** Ways around the islands, on a grid that ships of any size fit through. */
export class Ways {
  private n = 48;
  private cell = (EDGE * 2) / 48;
  private shut: Uint8Array;
  constructor(chart: Chart) {
    const { n, cell } = this;
    this.shut = new Uint8Array(n * n);
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
      const x = (i + 0.5) * cell - EDGE, z = (j + 0.5) * cell - EDGE;
      if (chart.isles.some((s) => hyp(s.x - x, s.z - z) < s.r * 1.22 + 22)) this.shut[j * n + i] = 1;
    }
  }
  private at(v: number): number { return Math.max(0, Math.min(this.n - 1, Math.floor((v + EDGE) / this.cell))); }
  open(x: number, z: number): boolean { return !this.shut[this.at(z) * this.n + this.at(x)]; }
  /** Whether one can sail straight there. */
  straight(x: number, z: number, x2: number, z2: number): boolean {
    const d = hyp(x2 - x, z2 - z), k = Math.ceil(d / (this.cell * 0.4));
    for (let i = 1; i <= k; i++) if (!this.open(x + ((x2 - x) * i) / k, z + ((z2 - z) * i) / k)) return false;
    return true;
  }
  /** The next place to steer for on the way there. */
  next(x: number, z: number, x2: number, z2: number): [number, number] {
    if (this.straight(x, z, x2, z2)) return [x2, z2];
    const { n, shut } = this, from = this.near(this.at(x), this.at(z)), to = this.near(this.at(x2), this.at(z2));
    // From the goal back to here, so that every cell knows where to go next.
    const far = new Float32Array(n * n).fill(Infinity), next = new Int32Array(n * n).fill(-1), open: [number, number][] = [[0, to]];
    far[to] = 0;
    while (open.length) {
      let b = 0;
      for (let i = 1; i < open.length; i++) if (open[i][0] < open[b][0]) b = i;
      const [, c] = open[b];
      open[b] = open[open.length - 1]; open.pop();
      if (c === from) break;
      const ci = c % n, cj = (c - ci) / n;
      for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) {
        const i = ci + di, j = cj + dj, k = j * n + i;
        if ((!di && !dj) || i < 0 || j < 0 || i >= n || j >= n || shut[k]) continue;
        const f = far[c] + (di && dj ? 1.41 : 1);
        if (f < far[k] - 1e-4) { far[k] = f; next[k] = c; open.push([f + hyp(i - (from % n), j - Math.floor(from / n)), k]); }
      }
    }
    // As far along as one sees from here.
    let c = from, best: [number, number] = [x2, z2], first = true;
    for (let i = 0; i < 60 && next[c] >= 0; i++) {
      c = next[c];
      const p: [number, number] = [((c % n) + 0.5) * this.cell - EDGE, (Math.floor(c / n) + 0.5) * this.cell - EDGE];
      if (!first && !this.straight(x, z, p[0], p[1])) break;
      best = p; first = false;
    }
    return best;
  }
  /** The nearest open cell. */
  private near(i: number, j: number): number {
    const { n } = this;
    for (let r = 0; r < 12; r++) for (let b = -r; b <= r; b++) for (let a = -r; a <= r; a++) {
      if (Math.max(Math.abs(a), Math.abs(b)) !== r) continue;
      const x = i + a, y = j + b;
      if (x >= 0 && y >= 0 && x < n && y < n && !this.shut[y * n + x]) return y * n + x;
    }
    return j * n + i;
  }
}
