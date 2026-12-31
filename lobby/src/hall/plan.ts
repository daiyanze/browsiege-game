import OWN from './layout.json';
// Where everything in the hall is, and how one walks there. One unit is about half as high as an animal is tall.
// x goes right, z towards the camera. Nothing in here draws, so that friends in the same room can use it later.
// The middle is for sitting, drinking and changing money, along a wide promenade from the door to the fountain. The games
// are in bays around it: a wing on each side, and a terrace across the far end.
/**
 * The bays, from the far end to the door. `null` is one that waits for its game. For another game put it in place of a
 * `null`; with none left, add a row to both wings, and the house grows by that much.
 */
export const WINGS: { west: (string | null)[][]; east: (string | null)[][] } = {
  west: [['siege', 'escape'], ['tide', 'combo'], ['closeall', 'run'], ['climb', 'history'], ['patch', null]],
  east: [['fighter', 'brawl'], ['bubbles', 'legion'], ['unpack', 'busyline'], ['hoops', 'football'], ['plug', 'blockade']],
};
/** Along the terrace from left to right, for what is played at a table. The wheel is in the middle. */
export const NORTH: (string | null)[] = ['hearts', 'maximize', 'partners', 'poker', 'wheel', 'pool', 'patience', 'blackjack', 'admin'];
const ROW = 22, PITCH = 11.5;
export const W = 84, D = ROW + (WINGS.west.length - 1) * PITCH + 13.5;
/** The middle of the house, and where the wings end. */
export const MID = W / 2, WEST = 22.5, EAST = W - WEST;
/** The terrace is this much higher. */
export const UP = 1.2;
export const TERRACE = 13;
export const STAIRS = [{ x: MID - 5, w: 10 }, { x: WEST, w: 3.4 }, { x: EAST - 3.4, w: 3.4 }].map((s) => ({ ...s, z: TERRACE, d: 2.6 }));
export const ATRIUM = { x: MID, z: 27, r: 6 };

/** How far down the promenade the three pairs of places stand. They keep an even distance, however long the house is. */
export const AISLE = [0, 1, 2].map((i) => Math.round((27 + (i * (D - 28)) / 3) * 2) / 2);

export interface Rect { x: number; z: number; w: number; d: number }
/** A place to go to. `x` and `z` are the middle of its rug. One stands at its near side. */
export interface Place extends Rect { id: string; /** Where one stands when one is sent there. */ at: [x: number, z: number] }
const place = (id: string, x: number, z: number, w = 7.4, d = 6.4): Place => ({ id, x, z, w, d, at: [x, z + d / 2 - 0.5] });
/** All bays, also those without a game. */
const BAYS: [id: string | null, at: Place][] = [
  ...NORTH.map((id, i): [string | null, Place] => [id, id === 'wheel' ? place(id, MID, 5, 4.4) : place(id ?? '', MID + (i - (NORTH.length - 1) / 2) * 9.2, 5, 6.6, 6)]),
  ...([[WINGS.west, 6, 16.6], [WINGS.east, W - 16.6, W - 6]] as const).flatMap(([rows, ...xs]) => rows.flatMap((row, r) => row.map((id, c): [string | null, Place] => {
    const court = id === 'hoops' || id === 'football';
    return [id, place(id ?? '', xs[c], ROW + r * PITCH, court ? 9.4 : 7.4, court ? 6.8 : 6.4)];
  }))),
];
export const PLACES: Place[] = [
  ...BAYS.filter(([id]) => id).map(([, p]) => p),
  // Along the promenade, side by side: sofas, the bar and the gift shop, the exchange for cookies and the scoreboard with the mirror.
  place('sofa', MID - 12.5, AISLE[0], 7.4, 6.4), place('sofa2', MID + 12.5, AISLE[0], 7.4, 6.4),
  place('bar', MID - 12.2, AISLE[1], 13.4, 5), place('gifts', MID + 12.2, AISLE[1], 13.4, 5),
  place('bank', MID - 12, AISLE[2], 8, 6), place('scores', MID + 9.2, AISLE[2], 7.4, 6), place('mirror', MID + 15.9, AISLE[2], 5, 6),
  // The slot machines against the wall of the terrace, between two of the stairs.
  place('slots', (MID + 5 + EAST - 3.4) / 2, TERRACE + 2.5, 10, 4.4),
  // The way out, back to the title. It is the last one, where guests do not go.
  { ...place('exit', MID, D - 1.6, 4.6, 2.6), at: [MID, D - 2] },
];
/** Where another game can move in. */
export const VACANT: Place[] = BAYS.filter(([id]) => !id).map(([, p]) => p);
/** Where one comes in. */
export const DOOR = { x: MID, z: D - 4.6 };
export const placeOf = (id: string): Place => PLACES.find((p) => p.id === id)!;

/** Where one can sit: how high, which way one looks, and where one stands up to. */
export interface Chair { place: string; x: number; z: number; h: number; way: 0 | 1 | 2 | 3; out: [x: number, z: number]; /** One of the house sits here. */ taken?: boolean }
export const CHAIRS: Chair[] = [];
function seats(): void {
  CHAIRS.length = 0;
  const { x, z } = placeOf('bar');
  for (let i = 0; i < 7; i++) CHAIRS.push({ place: 'bar', x: x - 5.25 + i * 1.75, z: z + 0.8, h: 0.6, way: 2, out: [x - 5.25 + i * 1.75, z + 1.85], taken: i === 1 || i === 5 });
  for (const id of ['sofa', 'sofa2']) {
    const { x, z } = placeOf(id);
    for (const s of [0, -1, 1]) CHAIRS.push({ place: id, x: x + s * 1.35, z: z - 2.2, h: 0.45, way: 0, out: [x + s * 1.35, z - 1.28] });
    for (const s of [-1, 1]) for (const a of [-0.8, 0.6]) CHAIRS.push({ place: id, x: x + s * 2.6, z: z + a, h: 0.45, way: s < 0 ? 1 : 3, out: [x + s * 1.55, z + a] });
  }
}
/** The palms, by their middle, and how large they are. */
export interface Plant { x: number; z: number; k: number }
export const PLANTS: Plant[] = [];
/** Two rows of pillars between the promenade and the wings. */
export const PILLARS: { x: number; z: number }[] = [];

/**
 * What stands somewhere else than the rules above say, by the name of the place, `free0` and so on for the bays without a game,
 * or `fountain`. `plants` and `pillars` are all of them. The edit version of the hall (README, "摆放") writes this, and
 * layout.json is what the hall goes by.
 */
export interface Layout { move?: Record<string, number[]>; plants?: number[][]; pillars?: number[][] }
/** Where a place is by the rules above. */
const RULES = new Map<Place, [x: number, z: number, ax: number, az: number]>([...PLACES, ...VACANT].map((p) => [p, [p.x, p.z, p.at[0] - p.x, p.at[1] - p.z]]));
const SPRING = [ATRIUM.x, ATRIUM.z];
export function arrange(l: Layout): void {
  for (const [p, [x, z, ax, az]] of RULES) {
    const i = VACANT.indexOf(p), [nx, nz] = l.move?.[i < 0 ? p.id : `free${i}`] ?? [x, z];
    p.x = nx; p.z = nz; p.at = [nx + ax, nz + az];
  }
  [ATRIUM.x, ATRIUM.z] = l.move?.fountain ?? SPRING;
  const plants = l.plants ?? [-1, 1].flatMap((s) => [[6.3, 33, 1.5], [4.2, D - 1.3, 1.5], [15, D - 1.3, 1.5], [25, D - 1.3, 1.3], [35, D - 1.3, 1.5], [MID - 1.2, 33.5, 1.2], [MID - 1.2, 45, 1.2]].map(([x, z, k]) => [MID + s * x, z, k]));
  PLANTS.splice(0, PLANTS.length, ...plants.map(([x, z, k]) => ({ x, z, k: k ?? 1.5 })));
  const rows: number[][] = [];
  for (const x of [WEST + 0.4, EAST - 0.4]) for (let z = 19.6; z < D; z += 13.3) rows.push([x, z]);
  PILLARS.splice(0, PILLARS.length, ...(l.pillars ?? rows).map(([x, z]) => ({ x, z })));
  seats();
}
arrange(OWN as Layout);
/** The chair somebody sits on who is at this very spot. */
export const chairAt = (x: number, z: number): Chair | null => CHAIRS.find((c) => Math.abs(c.x - x) < 0.09 && Math.abs(c.z - z) < 0.09) ?? null;

/** How high the floor is. */
export function lift(x: number, z: number): number {
  if (z <= TERRACE) return UP;
  for (const s of STAIRS) if (x >= s.x - 0.3 && x <= s.x + s.w + 0.3 && z > s.z && z < s.z + s.d) return UP * (1 - (z - s.z) / s.d);
  return 0;
}

// ---- what is in the way ---------------------------------------------------------------------------
export const BODY = 0.42;
interface Solid extends Rect { /** How high it is. Whoever is up there stands on it. */ top: number }
const solids: Solid[] = [];
/** By its middle. Without a `top` nobody gets over it. */
export function block(x: number, z: number, w: number, d: number, top = Infinity): void { solids.push({ x: x - w / 2, z: z - d / 2, w, d, top }); }
{ // The walls and the rail along the terrace.
  block(W / 2, -1, W + 4, 2); block(W / 2, D + 1, W + 4, 2); block(-1, D / 2, 2, D + 4); block(W + 1, D / 2, 2, D + 4);
  let from = 0;
  for (const s of [...STAIRS].sort((a, b) => a.x - b.x)) {
    block((from + s.x) / 2, TERRACE, s.x - from, 0.3, UP + 0.8);
    from = s.x + s.w;
    for (const e of [s.x, from]) block(e, s.z + s.d / 2, 0.24, s.d, UP + 0.2);
  }
  block((from + W) / 2, TERRACE, W - from, 0.3, UP + 0.8);
}
export const RAILS = solids.slice(4);
/** The house itself. What is after these stands in it. */
const HOUSE = solids.length;

/** What one stands on at this spot: the floor, or the highest thing that is not above one's feet. */
export function ground(x: number, z: number, y: number): number {
  let high = lift(x, z);
  for (const s of solids) if (s.top > high && s.top <= y + 0.12 && x >= s.x && x <= s.x + s.w && z >= s.z && z <= s.z + s.d) high = s.top;
  return high;
}
/** Pushes somebody out of whatever they stand in, so that they slide along it. Those with a `y` are above what is lower. */
export function push(p: { x: number; z: number; y?: number }, r = BODY): void {
  for (let n = 0; n < 2; n++) for (const s of solids) {
    if (p.y !== undefined && s.top <= p.y + 0.12) continue;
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
/** Whether anything is there that is higher than `over`. */
const touches = (x: number, z: number, r: number, over = -1): boolean => {
  for (const s of solids) {
    const dx = x < s.x ? s.x - x : x > s.x + s.w ? x - s.x - s.w : 0; if (dx >= r) continue;
    const dz = z < s.z ? s.z - z : z > s.z + s.d ? z - s.z - s.d : 0;
    if (dx * dx + dz * dz < r * r && s.top > over) return true;
  }
  return false;
};
/** The hall is built anew. */
export function clear(): void { solids.length = HOUSE; }
/** Once everything stands. */
export function survey(): void { grid = new Uint8Array(COLS * ROWS).map((_, i) => { const [x, z] = mid(i); return touches(x, z, BODY * 0.8, lift(x, z) + 2.2) ? 2 : +touches(x, z, BODY); }); }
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
  const goal = cell(tx, tz);
  // The most promising one is always the first: a heap, each entry no worse than the two at twice its number.
  const open: [i: number, sum: number][] = [];
  const add = (i: number): void => { const e: [number, number] = [i, cost[i] + far(i)]; let n = open.length; while (n > 0) { const up = (n - 1) >> 1; if (open[up][1] <= e[1]) break; open[n] = open[up]; n = up; } open[n] = e; };
  const take = (): number => {
    const first = open[0][0], e = open.pop()!, all = open.length;
    if (all) { let n = 0; for (;;) { let c = n * 2 + 1; if (c >= all) break; if (c + 1 < all && open[c + 1][1] < open[c][1]) c++; if (open[c][1] >= e[1]) break; open[n] = open[c]; n = c; } open[n] = e; }
    return first;
  };
  cost[from] = 0; add(from);
  let best = from;
  while (open.length) {
    const at = take();
    if (done[at]) continue;
    done[at] = 1;
    if (far(at) < far(best)) best = at;
    if (at === goal) break;
    const c = at % COLS, r = Math.floor(at / COLS);
    for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) {
      const a = c + dx, b = r + dz, to = b * COLS + a;
      if (a < 0 || b < 0 || a >= COLS || b >= ROWS || done[to] || (grid![to] && grid![to] >= (grid![at] || 1) + +(grid![at] === 1)) || (!grid![at] && dx && dz && (grid![r * COLS + a] || grid![b * COLS + c]))) continue;
      // Whoever stands on something gets down from it first.
      const sum = cost[at] + ((dx && dz ? Math.SQRT2 : 1) / K) * (grid![at] ? 5 : 1);
      if (sum < cost[to]) { cost[to] = sum; back[to] = at; add(to); }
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
/** The places that nobody gets to on foot from the door. */
export function cut(): Place[] {
  const seen = new Uint8Array(COLS * ROWS), open = [cell(DOOR.x, DOOR.z)];
  seen[open[0]] = 1;
  for (let i; (i = open.pop()) !== undefined;) for (const n of [i % COLS ? i - 1 : i, i % COLS < COLS - 1 ? i + 1 : i, i - COLS, i + COLS]) if (n >= 0 && n < seen.length && !seen[n] && !grid![n]) { seen[n] = 1; open.push(n); }
  return PLACES.filter((p) => { for (let z = -1; z <= 1; z += 0.5) for (let x = -1; x <= 1; x += 0.5) if (seen[cell(p.at[0] + x, p.at[1] + z)]) return false; return true; });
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
