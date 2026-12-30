// Where everything in the hall is, and how one walks there. One unit is about half as high as an animal is tall.
// x goes right, z towards the camera. Nothing in here draws, so that friends in the same room can use it later.
export const W = 60, D = 54;
/** The lounge with the tables is this much higher. */
export const UP = 1.2;
const LOUNGE = { x: 18, z: 0, w: 24, d: 10 };
export const STAIRS = [{ x: 26, w: 8 }, { x: 18.6, w: 3 }, { x: 38.4, w: 3 }].map((s) => ({ ...s, z: 10, d: 2.6 }));
export const ATRIUM = { x: 30, z: 20.4, r: 5.4 };

export interface Rect { x: number; z: number; w: number; d: number }
/** A place to go to. `x` and `z` are the middle of its rug. One stands at its near side. */
export interface Place extends Rect { id: string; /** Where one stands when one is sent there. */ at: [x: number, z: number] }
const place = (id: string, x: number, z: number, w = 7, d = 6.4): Place => ({ id, x, z, w, d, at: [x, z + d / 2 - 0.5] });
export const PLACES: Place[] = [
  place('siege', 4.5, 5), place('climb', 55.5, 5), place('escape', 12.5, 5), place('brawl', 47.5, 5),
  place('tide', 4.5, 16.4), place('combo', 12.5, 16.4), place('fighter', 47.5, 16.4), place('bubbles', 55.5, 16.4),
  place('closeall', 4.5, 28), place('run', 12.5, 28), place('unpack', 47.5, 28), place('legion', 55.5, 28),
  place('partners', 21.3, 5, 5.6, 6), place('poker', 27.4, 5, 5.6, 6), place('pool', 33, 5, 5.6, 6), place('patience', 38.7, 5, 5.6, 6),
  place('busyline', 20.6, 18.6, 6), place('hoops', 22, 29.6, 9.4, 6.8), place('football', 38, 29.6, 9.4, 6.8),
  // Those that are no games: another one at random, another animal, the exchange for cookies, the scoreboard, the bar, two rings of sofas, and the way out into the city.
  place('wheel', 38, 18.6, 3.6), place('mirror', 41.8, 18.6, 3.4), place('bank', 11, 48, 8, 6), place('scores', 22.6, 49.5, 6.6, 4.4), place('bar', 51.4, 38.6, 13.4, 5), place('sofa', 47.6, 48.2, 7.4, 6.4), place('sofa2', 55.6, 48.2, 7.4, 6.4),
  // The last one is where guests do not go.
  { ...place('city', 30, D - 1.6, 4.6, 2.6), at: [30, D - 2] },
];
export const placeOf = (id: string): Place => PLACES.find((p) => p.id === id)!;

/** Where one can sit: how high, which way one looks, and where one stands up to. */
export interface Chair { place: string; x: number; z: number; h: number; way: 0 | 1 | 2 | 3; out: [x: number, z: number]; /** One of the house sits here. */ taken?: boolean }
export const CHAIRS: Chair[] = [];
{
  const { x, z } = placeOf('bar');
  for (let i = 0; i < 7; i++) CHAIRS.push({ place: 'bar', x: x - 5.25 + i * 1.75, z: z + 0.8, h: 0.6, way: 2, out: [x - 5.25 + i * 1.75, z + 1.85], taken: i === 1 || i === 5 });
  for (const id of ['sofa', 'sofa2']) {
    const { x, z } = placeOf(id);
    for (const s of [0, -1, 1]) CHAIRS.push({ place: id, x: x + s * 1.35, z: z - 2.2, h: 0.45, way: 0, out: [x + s * 1.35, z - 1.28] });
    for (const s of [-1, 1]) for (const a of [-0.8, 0.6]) CHAIRS.push({ place: id, x: x + s * 2.6, z: z + a, h: 0.45, way: s < 0 ? 1 : 3, out: [x + s * 1.55, z + a] });
  }
}
/** The chair somebody sits on who is at this very spot. */
export const chairAt = (x: number, z: number): Chair | null => CHAIRS.find((c) => Math.abs(c.x - x) < 0.09 && Math.abs(c.z - z) < 0.09) ?? null;

/** How high the floor is. */
export function lift(x: number, z: number): number {
  if (x >= LOUNGE.x && x <= LOUNGE.x + LOUNGE.w && z <= LOUNGE.z + LOUNGE.d) return UP;
  for (const s of STAIRS) if (x >= s.x - 0.3 && x <= s.x + s.w + 0.3 && z > s.z && z < s.z + s.d) return UP * (1 - (z - s.z) / s.d);
  return 0;
}

// ---- what is in the way ---------------------------------------------------------------------------
export const BODY = 0.42;
const solids: Rect[] = [];
/** By its middle. */
export function block(x: number, z: number, w: number, d: number): void { solids.push({ x: x - w / 2, z: z - d / 2, w, d }); }
{ // The walls and the rail around the lounge.
  block(W / 2, -1, W + 4, 2); block(W / 2, D + 1, W + 4, 2); block(-1, D / 2, 2, D + 4); block(W + 1, D / 2, 2, D + 4);
  const { x, w, d } = LOUNGE;
  block(x, d / 2, 0.3, d + 0.3); block(x + w, d / 2, 0.3, d + 0.3);
  let from = x;
  for (const s of [...STAIRS].sort((a, b) => a.x - b.x)) {
    if (s.x > from) block((from + s.x) / 2, d, s.x - from, 0.3);
    from = s.x + s.w;
    for (const e of [s.x, from]) block(e, s.z + s.d / 2, 0.24, s.d);
  }
  block((from + x + w) / 2, d, x + w - from, 0.3);
}
export const RAILS = solids.slice(4);

/** Pushes somebody out of whatever they stand in, so that they slide along it. */
export function push(p: { x: number; z: number }, r = BODY): void {
  for (let n = 0; n < 2; n++) for (const s of solids) {
    const nx = Math.max(s.x, Math.min(p.x, s.x + s.w)), nz = Math.max(s.z, Math.min(p.z, s.z + s.d));
    const dx = p.x - nx, dz = p.z - nz, far = Math.hypot(dx, dz);
    if (far >= r) continue;
    if (far > 1e-6) { p.x = nx + (dx / far) * r; p.z = nz + (dz / far) * r; continue; }
    const out = [p.x - s.x, s.x + s.w - p.x, p.z - s.z, s.z + s.d - p.z], least = Math.min(...out);
    if (least === out[0]) p.x = s.x - r; else if (least === out[1]) p.x = s.x + s.w + r; else if (least === out[2]) p.z = s.z - r; else p.z = s.z + s.d + r;
  }
}

// ---- the way there --------------------------------------------------------------------------------
const K = 2, COLS = W * K, ROWS = D * K;
let grid: Uint8Array | null = null;
const cell = (x: number, z: number): number => Math.max(0, Math.min(ROWS - 1, Math.floor(z * K))) * COLS + Math.max(0, Math.min(COLS - 1, Math.floor(x * K)));
const mid = (i: number): [number, number] => [((i % COLS) + 0.5) / K, (Math.floor(i / COLS) + 0.5) / K];
const touches = (x: number, z: number, r: number): boolean => solids.some((s) => Math.hypot(x - Math.max(s.x, Math.min(x, s.x + s.w)), z - Math.max(s.z, Math.min(z, s.z + s.d))) < r);
/** Once everything stands. */
export function survey(): void { grid = new Uint8Array(COLS * ROWS).map((_, i) => +touches(...mid(i), BODY)); }
export const free = (x: number, z: number): boolean => !grid![cell(x, z)];
const straight = (a: [number, number], b: [number, number]): boolean => {
  const n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) * 4);
  for (let i = 1; i < n; i++) if (touches(a[0] + ((b[0] - a[0]) * i) / n, a[1] + ((b[1] - a[1]) * i) / n, BODY)) return false;
  return true;
};
/** The corners of the way, the last one as near as one can get. Empty if one is there already. */
export function route(x: number, z: number, tx: number, tz: number): [number, number][] {
  const from = cell(x, z), cost = new Float32Array(COLS * ROWS).fill(Infinity), back = new Int32Array(COLS * ROWS).fill(-1), done = new Uint8Array(COLS * ROWS);
  const far = (i: number): number => { const [a, b] = mid(i); return Math.hypot(a - tx, b - tz); };
  const goal = cell(tx, tz), open = [from];
  cost[from] = 0;
  let best = from;
  while (open.length) {
    let n = 0;
    for (let i = 1; i < open.length; i++) if (cost[open[i]] + far(open[i]) < cost[open[n]] + far(open[n])) n = i;
    const at = open[n];
    open[n] = open[open.length - 1]; open.pop();
    if (done[at]) continue;
    done[at] = 1;
    if (far(at) < far(best)) best = at;
    if (at === goal) break;
    const c = at % COLS, r = Math.floor(at / COLS);
    for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) {
      const a = c + dx, b = r + dz, to = b * COLS + a;
      if (a < 0 || b < 0 || a >= COLS || b >= ROWS || done[to] || grid![to] || (dx && dz && (grid![r * COLS + a] || grid![b * COLS + c]))) continue;
      const sum = cost[at] + (dx && dz ? Math.SQRT2 : 1) / K;
      if (sum < cost[to]) { cost[to] = sum; back[to] = at; open.push(to); }
    }
  }
  const way: [number, number][] = [];
  for (let i = best; i !== from && i >= 0; i = back[i]) way.unshift(mid(i));
  if (best === goal && !touches(tx, tz, BODY)) way.push([tx, tz]);
  // Only the corners.
  const out: [number, number][] = [];
  let at: [number, number] = [x, z];
  for (let i = 0; i < way.length;) {
    let n = way.length - 1;
    while (n > i && !straight(at, way[n])) n--;
    out.push((at = way[n]));
    i = n + 1;
  }
  return out;
}
/** The place somebody stands in, if any. */
export function near(x: number, z: number): Place | null {
  let best: Place | null = null, least = Infinity;
  for (const p of PLACES) {
    if (Math.abs(x - p.x) > p.w / 2 + 0.1 || Math.abs(z - p.z) > p.d / 2 + 0.6) continue;
    const far = Math.hypot(x - p.x, z - p.z);
    if (far < least) { least = far; best = p; }
  }
  return best;
}
