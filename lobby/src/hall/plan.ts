import BAYS_OF from './bays.json';
import OWN from './layout.json';
// Where everything in the hall is, and how one walks there. One unit is about half as high as an animal is tall.
// x goes right, z towards the camera. Nothing in here draws, so that friends in the same room can use it later.
// The middle is for sitting, drinking and changing money, along a wide promenade from the door to the fountain. The games
// are in bays around it: a wing on each side, and up the stairs a terrace across the far end with a zone at each of them.
/**
 * The bays, from the far end to the door, as bays.json has them.
 * `null` is one that waits for its game. For another game put it in place of a `null`; with none left, add a row to both
 * wings, and the house grows by that much.
 */
export const WINGS: { west: (string | null)[][]; east: (string | null)[][] } = BAYS_OF;
/** The zones up on the terrace, from left to right, each at the top of its own stairs: their rows from the far wall to the rail. A row spreads evenly over its zone. */
export type ZoneId = 'table' | 'puzzle' | 'sport';
const UPSTAIRS = BAYS_OF.up as Record<ZoneId, (string | null)[][]>;
/** What stands against the wall of the terrace. */
const WALL: string | null = BAYS_OF.wall;
const PITCH = 11.5, DEEP = Math.max(...Object.values(UPSTAIRS).map((rows) => rows.length)), ROW = 22 + (DEEP - 1) * PITCH;
/** How large the house is: all of it, how deep the terrace is, where the middle of the promenade runs and where the wings end. */
export interface House { w: number; d: number; terrace: number; mid: number; west: number; east: number }
export const BASE: House = { w: 84, d: ROW + (WINGS.west.length - 1) * PITCH + 13.5, terrace: 13 + (DEEP - 1) * PITCH, mid: 42, west: 22.5, east: 61.5 };
// These change only when the house does, in `arrange`.
export let W = BASE.w, D = BASE.d, TERRACE = BASE.terrace;
/** The middle of the promenade, and where the wings end. */
export let MID = BASE.mid, WEST = BASE.west, EAST = BASE.east;
/** The terrace is this much higher. */
export const UP = 1.2;
export const STAIRS: { x: number; w: number; z: number; d: number }[] = [];
export const ATRIUM = { x: MID, z: 27, r: 6 };
/** How far down the promenade the three pairs of places stand. They keep an even distance, however long the house is. */
export const AISLE: number[] = [];
/** How far each zone goes to the sides, and where its stairs come up. */
export const ZONES: { id: ZoneId; x: number; w: number; stairs: number }[] = [];
/** Where one comes in. */
export const DOOR = { x: 0, z: 0 };
const aisle = (d: number, terrace = TERRACE): number[] => [0, 1, 2].map((i) => Math.round((terrace + 14 + (i * (d - terrace - 15)) / 3) * 2) / 2);
function house(h: House): void {
  W = h.w; D = h.d; TERRACE = h.terrace; MID = h.mid; WEST = h.west; EAST = h.east;
  STAIRS.splice(0, 3, ...[{ x: MID - 5, w: 10 }, { x: WEST, w: 3.4 }, { x: EAST - 3.4, w: 3.4 }].map((s) => ({ ...s, z: TERRACE, d: 2.6 })));
  AISLE.splice(0, 3, ...aisle(D));
  const a = MID - 9.6, b = MID + 9.6;
  ZONES.splice(0, 3, { id: 'table', x: 0, w: a, stairs: WEST + 1.7 }, { id: 'puzzle', x: a, w: b - a, stairs: MID }, { id: 'sport', x: b, w: W - b, stairs: EAST - 1.7 });
  DOOR.x = MID; DOOR.z = D - 2.2;
}
house(BASE);

export interface Rect { x: number; z: number; w: number; d: number }
/** Quarter turns: 0 looks to the camera, 1 to the right, 2 away from it, 3 to the left. */
export type Turn = 0 | 1 | 2 | 3;
/** A place to go to. `x` and `z` are the middle of its rug. One stands at the side it looks to. */
export interface Place extends Rect { id: string; /** What it is: a game, or `bar`, `sofa` and so on. A copy has another `id`. */ of: string; turn: Turn; /** Where one stands when one is sent there. */ at: [x: number, z: number] }
/** Something `dx` to its right and `dz` in front of something, once that has turned. */
export const spun = (p: { x: number; z: number; turn: Turn }, dx: number, dz: number): [x: number, z: number] => (p.turn === 1 ? [p.x + dz, p.z - dx] : p.turn === 2 ? [p.x - dx, p.z - dz] : p.turn === 3 ? [p.x - dz, p.z + dx] : [p.x + dx, p.z + dz]);
/** The same place before it has turned. */
export const upright = (p: Place): Place => (p.turn & 1 ? { ...p, w: p.d, d: p.w, turn: 0 } : { ...p, turn: 0 });
const place = (id: string, x: number, z: number, w = 7.4, d = 6.4, of = id, turn: Turn = 0): Place => ({ id, of, x, z, w: turn & 1 ? d : w, d: turn & 1 ? w : d, turn, at: spun({ x, z, turn }, 0, d / 2 - 0.5) });
const court = (id: string | null): boolean => id === 'hoops' || id === 'football';
/** All bays by the rules, also those without a game. */
const BAYS: [id: string | null, at: Place][] = [
  ...ZONES.flatMap((o) => UPSTAIRS[o.id].flatMap((row, r) => row.map((id, c): [string | null, Place] => [id, place(id ?? '', o.x + (o.w * (c + 0.5)) / row.length, 5 + r * PITCH, id === 'wheel' ? 4.4 : court(id) ? 9.4 : 7.2, court(id) ? 6.8 : 6.4)]))),
  ...([[WINGS.west, 6, 16.6], [WINGS.east, W - 16.6, W - 6]] as const).flatMap(([rows, ...xs]) => rows.flatMap((row, r) => row.map((id, c): [string | null, Place] => [id, place(id ?? '', xs[c], ROW + r * PITCH, court(id) ? 9.4 : 7.4, court(id) ? 6.8 : 6.4)]))),
];
/** Where everything is by the rules. */
const RULES: Place[] = [
  ...BAYS.filter(([id]) => id).map(([, p]) => p),
  // Along the promenade, side by side: sofas, the bar and the shop with its fitting room, the service desk and the scoreboard.
  place('sofa', MID - 12.5, AISLE[0], 7.4, 6.4), place('sofa2', MID + 12.5, AISLE[0], 7.4, 6.4),
  place('bar', MID - 12.2, AISLE[1], 13.4, 5), place('gifts', MID + 9.2, AISLE[1], 8, 8), place('mirror', MID + 16.1, AISLE[1] + 1, 4.8, 6),
  place('bank', MID - 12, AISLE[2], 8, 6), place('scores', MID + 12, AISLE[2], 7.4, 6),
  // The slot machines against the wall of the terrace, between two of the stairs.
  ...(WALL ? [place(WALL, (MID + 5 + EAST - 3.4) / 2, TERRACE + 2.5, 10, 4.4)] : []),
  ...BAYS.filter(([id]) => !id).map(([, p], i) => ({ ...p, id: `free${i}`, of: 'free' })),
];
const SIZES = new Map(RULES.map((p) => [p.of, [p.w, p.d]]));
SIZES.set('free', [7.4, 6.4]);
/** Everything one can go to. The way out, back to the title, is the last one, where guests do not go. */
export const PLACES: Place[] = [];
/** Where another game can move in. */
export const VACANT: Place[] = [];
export const placeOf = (id: string): Place => PLACES.find((p) => p.id === id)!;

/** Where one can sit: how high, which way one looks, and where one stands up to. */
export interface Chair { place: string; x: number; z: number; h: number; way: Turn; out: [x: number, z: number]; /** One of the house sits here. */ taken?: boolean }
export const CHAIRS: Chair[] = [];
function seats(): void {
  CHAIRS.length = 0;
  for (const p of PLACES) {
    const add = (x: number, z: number, h: number, way: number, ox: number, oz: number, taken = false): void => { const [cx, cz] = spun(p, x, z); CHAIRS.push({ place: p.id, x: cx, z: cz, h, way: ((way + p.turn) % 4) as Turn, out: spun(p, ox, oz), taken }); };
    if (p.of === 'bar') for (let i = 0; i < 7; i++) add(-5.25 + i * 1.75, 0.8, 0.6, 2, -5.25 + i * 1.75, 1.85, i === 1 || i === 5);
    if (!p.of.startsWith('sofa')) continue;
    for (const s of [0, -1, 1]) add(s * 1.35, -2.2, 0.45, 0, s * 1.35, -1.28);
    for (const s of [-1, 1]) for (const a of [-0.8, 0.6]) add(s * 2.6, a, 0.45, s < 0 ? 1 : 3, s * 1.55, a);
  }
}
/** What only looks nice, and how much room it takes at its usual size: palms and other plants, lamps, benches. build.ts draws them. */
export const DECOR_SIZES = {
  palm: [0.6, 0.6, 1.3], ball: [0.9, 0.9, 1.9], cactus: [0.8, 0.8, 1.6], fern: [1.2, 1.2, 1.1], flowers: [2.4, 0.8, 1], hedge: [3, 0.7, 1.1], tree: [1.8, 1.8, 3.6],
  bench: [2.4, 0.9, 1.1], lamp: [0.7, 0.7, 3], ropes: [3.4, 0.4, 1.1], stand: [1.2, 1.2, 1.1], tank: [2.6, 0.9, 1.9], statue: [1.6, 1.6, 3.2], divider: [3, 0.4, 2.1], rug: [5, 3.4, 0.1],
} satisfies Record<string, [w: number, d: number, h: number]>;
export type DecorKind = keyof typeof DECOR_SIZES;
export interface Decor extends Rect { kind: DecorKind; turn: Turn; /** How large, 1 is as in the table. */ k: number }
export const DECOR: Decor[] = [];
/** Two rows of pillars between the promenade and the wings. */
export const PILLARS: { x: number; z: number }[] = [];

/**
 * What is otherwise than the rules above say. The edit version of the hall (README, "摆放") writes this, and layout.json is
 * what the hall goes by. `move` is where something stands and how it is turned, by the name of the place, `free0` and so on for
 * the bays without a game, or `fountain`; `gone` are those that are not there. `more` are further places, by what they are. `plants`, `decor`
 * and `pillars` are all of them; `plants` are palms only, as the first version wrote them.
 */
export interface Layout {
  house?: House; move?: Record<string, number[]>; gone?: string[]; more?: [of: string, x: number, z: number, turn: number][];
  plants?: number[][]; decor?: [kind: string, x: number, z: number, turn: number, k: number][]; pillars?: number[][];
}
const quarter = (n = 0): Turn => (((Math.round(n) % 4) + 4) % 4) as Turn;
export function arrange(l: Layout): void {
  house(l.house ?? BASE);
  const all: Place[] = [];
  for (const p of RULES) {
    if (l.gone?.includes(p.id)) continue;
    const [x, z, turn] = l.move?.[p.id] ?? [p.x, p.z];
    all.push(place(p.id, x, z, p.w, p.d, p.of, quarter(turn)));
  }
  (l.more ?? []).forEach(([of, x, z, turn], i) => { const size = SIZES.get(of); if (size) all.push(place(`${of}~${i}`, x, z, size[0], size[1], of, quarter(turn))); });
  PLACES.splice(0, PLACES.length, ...all.filter((p) => p.of !== 'free'), { ...place('exit', MID, D - 1.6, 4.6, 2.6), at: [MID, D - 2] });
  VACANT.splice(0, VACANT.length, ...all.filter((p) => p.of === 'free'));
  [ATRIUM.x, ATRIUM.z] = l.move?.fountain ?? [MID, TERRACE + 14];
  const palms = l.plants ?? (l.decor ? [] : [-1, 1].flatMap((s) => [[6.3, TERRACE + 20, 1.5], [4.2, D - 1.3, 1.5], [15, D - 1.3, 1.5], [25, D - 1.3, 1.3], [35, D - 1.3, 1.5], [40.8, TERRACE + 20.5, 1.2], [40.8, TERRACE + 32, 1.2]].map(([x, z, k]) => [MID + s * x, z, k])));
  // Between the zones upstairs, with gaps to walk through.
  const hedges = l.plants || l.decor ? [] : ZONES.slice(1).flatMap((o) => Array.from({ length: DEEP }, (_, r) => ['hedge', o.x, 4.4 + r * PITCH, 1, 1.5] as const));
  DECOR.length = 0;
  for (const [kind, x, z, turn, k] of [...palms.map(([x, z, k]) => ['palm', x, z, 0, k ?? 1.5] as const), ...hedges, ...(l.decor ?? [])]) {
    const size = Object.hasOwn(DECOR_SIZES, kind) ? DECOR_SIZES[kind as DecorKind] : null, q = quarter(turn);
    if (size) DECOR.push({ kind: kind as DecorKind, x, z, turn: q, k, w: size[q & 1] * k, d: size[1 - (q & 1)] * k });
  }
  const rows: number[][] = [];
  for (const x of [WEST + 0.4, EAST - 0.4]) for (let z = TERRACE + 6.6; z < D; z += 13.3) rows.push([x, z]);
  PILLARS.splice(0, PILLARS.length, ...(l.pillars ?? rows).map(([x, z]) => ({ x, z })));
  seats();
}
arrange(OWN as Layout);
/** The chair somebody sits on who is at this very spot. */
export const chairAt = (x: number, z: number): Chair | null => CHAIRS.find((c) => Math.abs(c.x - x) < 0.09 && Math.abs(c.z - z) < 0.09) ?? null;

/** How far down the hall things are that every hall has, one that is `d` deep: the end of the terrace, both ends of what stands along the promenade, the door. */
const marks = (d: number, terrace: number): number[] => [0, terrace, ...aisle(d, terrace).flatMap((z) => [z - 4, z + 4]), d - 3, d];
const between = (z: number, from: number[], to: number[]): number => {
  let i = 1;
  while (i < from.length - 1 && z > from[i]) i++;
  return to[i - 1] + ((z - from[i - 1]) * (to[i] - to[i - 1])) / (from[i] - from[i - 1]);
};
/** How deep the terrace was before it had zones. Programs from then take every hall to be like that. */
const OLD = 13;
/** How far down one says that one is: as if the terrace were still that small, so that older programs show one upstairs when one is. */
export const told = (z: number): number => between(z, marks(D, TERRACE), marks(D, OLD));
/**
 * Where somebody is here who says that they are at this spot of a hall that is `d` deep, see `told`: older programs have fewer
 * rows. So whoever is at the bar there is at the bar here, and in between the way is longer or shorter. `chair` is the one they
 * sit on. In a hall that is the `same` they are right there, maybe on top of something.
 */
export function here(x: number, z: number, d: number, chair = -1, same = false): { x: number; z: number } {
  const c = CHAIRS[chair];
  if (c) return { x: c.x, z: c.z };
  const p = { x, z: between(z, marks(d, OLD), marks(D, TERRACE)) };
  if (!same) push(p);
  return p;
}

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
export let RAILS: Solid[] = [];
/** The walls and the rail along the terrace. */
function walls(): void {
  solids.length = 0;
  block(W / 2, -1, W + 4, 2); block(W / 2, D + 1, W + 4, 2); block(-1, D / 2, 2, D + 4); block(W + 1, D / 2, 2, D + 4);
  let from = 0;
  for (const s of [...STAIRS].sort((a, b) => a.x - b.x)) {
    block((from + s.x) / 2, TERRACE, s.x - from, 0.3, UP + 0.8);
    from = s.x + s.w;
    for (const e of [s.x, from]) block(e, s.z + s.d / 2, 0.24, s.d, UP + 0.2);
  }
  block((from + W) / 2, TERRACE, W - from, 0.3, UP + 0.8);
  RAILS = solids.slice(4);
}
walls();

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
const K = 2;
let COLS = 0, ROWS = 0;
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
export const clear = walls;
/** Once everything stands. */
export function survey(): void { COLS = Math.ceil(W * K); ROWS = Math.ceil(D * K); grid = new Uint8Array(COLS * ROWS).map((_, i) => { const [x, z] = mid(i); return touches(x, z, BODY * 0.8, lift(x, z) + 2.2) ? 2 : +touches(x, z, BODY); }); }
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
