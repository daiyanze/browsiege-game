import BAYS_OF from './bays.json';
import OWN from './layout.json';
import { MADE, glowNo, know, weaveNo, type Glow, type Made, type Weave } from './made';
// Where everything in the hall is, and how one walks there. One unit is about half as high as an animal is tall.
// x goes right, z towards the camera. Nothing in here draws, so that friends in the same room can use it later.
// It is one wide hall: the fountain in the middle with the shop and the desks around it, the bar beside the way from the door, the tables beyond them, and
// around all of that one wide gallery with two rows of games, which is open towards the camera and low enough to jump up to. Over every spot
// there is only one floor, so a spot is always just its `x` and `z`.
/**
 * The bays, those to the left and those to the right, as bays.json has them: on the floor, in the front row of the gallery and in the
 * back row. They go from the far end to the near one. `null` is one that waits for its game. With none left, a row takes
 * more of them, as many as `SPOTS` has places for.
 */
export const BAYS: Record<'floor' | 'front' | 'back', (string | null)[][]> & { /** What stands below the gallery, on both sides of the stairs. */ wall: string | null; /** So many bays at the far end of the front row are no small games yet, and on the right no sports. */ from: number[] } = BAYS_OF;
/** Where the bays on the right are, from the middle of the fountain. Those on the left are the same in a mirror. By how many there are on a side. */
const SPOTS: Record<'floor' | 'front' | 'back', [x: number, z: number][][]> = {
  floor: [[[21, -9], [31, -1.5], [21, 0], [31, 7.5], [21, 9], [31, 16.5], [21, 18]]],
  front: [[[14.5, -25], [24, -21.5], [33, -16.4], [40.3, -8.4], [42.8, 2.6]], [[13.3, -25.2], [22.3, -22.2], [30.6, -18], [38, -11.5], [42.3, -3.6], [43, 4.5]]],
  back: [[[14.5, -36], [25, -32.8], [35, -28.2], [44.2, -21.6], [51.2, -12.5], [55.5, -0.5]], [[13.5, -36.2], [23.5, -33.3], [32.8, -29.4], [41.5, -23.9], [48.4, -17], [52.9, -8.8], [55.8, 1.5]]],
};
/** The places for so many on a side. */
const spotsOf = (k: 'floor' | 'front' | 'back', n: number): [number, number][] => { const all = SPOTS[k].find((l) => l.length >= n); if (!all) throw new Error(`There is no room for ${n} games on a side of ${k}.`); return all; };
/** How large the house is: all of it, and how far from the door the fountain is. What is wider or deeper than usual goes to the floor in the middle. */
export interface House { w: number; d: number; near: number; /** Just one room with four walls, a shop of one's own: no gallery, no fountain, and nothing in it that `RULES` has. */ room?: boolean }
export const BASE: House = { w: 125, d: 77.5, near: 33 };
// These change only when the house does, in `arrange`.
export let W = BASE.w, D = BASE.d, ROOM = false;
/** The middle of the hall from left to right, and how far from the far wall the fountain is. */
export let MID = W / 2, MIDZ = D - BASE.near;
/** How high the three parts are: the floor, and the front and the back row of the gallery, which is one floor for both. A jump takes one 2.3 high (hall.ts), so over the rail and up. */
export const LEVELS = [0, 1.3, 1.3] as const;
/** How high a rail is. */
export const RAIL = 0.65;
/** The far half of the edge of the floor, of the front row and of the back row is half an ellipse, this wide to both sides and this deep. From there it goes straight towards the camera. */
export interface Ring { x: number; z: number }
export const RINGS: Ring[] = [];
/** So far this side of the fountain the gallery ends, and the floor goes on as wide as all of it. */
export const END = 8;
/** Up from the side towards the camera: `z` is the far end, `low` and `high` are where it starts and ends. */
export const STAIRS: { x: number; w: number; z: number; d: number; low: number; high: number }[] = [];
export const ATRIUM = { x: MID, z: MIDZ, r: 8.4 };
/** Where one comes in. */
export const DOOR = { x: 0, z: 0 };
/** The parts of the hall: every game has one of them as its `kind`. */
export type Zone = 'table' | 'puzzle' | 'sport' | 'adventure' | 'versus';
/** Where they begin: the tables are on the floor, and the other names are at the foot of the stairs up to them. */
export const SAYS: { zone: Zone; x: number; z: number; w: number }[] = [];
/** From here on, as an angle from the far end, the front row has the small games on the left and the sports on the right: between two bays. */
export const CUT = BAYS.from.map((n, s) => { const all = spotsOf('front', BAYS.front[s].length), [a, b] = [all[n - 1], all[n]].map(([x, z]) => Math.atan2(x, -z)); return (a + b) / 2; });
/** How much wider and deeper it is than usual. */
let more = { x: 0, z: 0 };
function house(h: House): void {
  W = h.w; D = h.d; ROOM = !!h.room; MID = W / 2; MIDZ = D - h.near;
  more = { x: (W - BASE.w) / 2, z: D - h.near - (BASE.d - BASE.near) };
  RINGS.splice(0, 3, ...[[36, 20], [48.5, 31.5], [61.5, 43]].map(([x, z]) => ({ x: x + more.x, z: z + more.z })));
  DOOR.x = MID; DOOR.z = D - 2.6; ATRIUM.r = ROOM ? 0 : 8.4;
  if (ROOM) { STAIRS.length = SAYS.length = 0; RINGS.splice(0, 3, ...[0, 1, 2].map(() => ({ x: W / 2, z: MIDZ }))); return; }
  const [one, two, out] = RINGS, inner = (one.x + two.x) / 2, outer = (two.x + out.x) / 2, high = LEVELS[1], d = 3.2;
  // One wide one in the middle, and two at each side: where the front row begins and where the back row does.
  STAIRS.splice(0, 5, { x: MID - 5.5, w: 11, z: MIDZ - one.z, d, low: 0, high }, ...[-inner, inner, -outer, outer].map((x) => ({ x: MID + x - 3, w: 6, z: MIDZ + END, d, low: 0, high })));
  const foot = (n: number): number => STAIRS[n].z + STAIRS[n].d + 1.6;
  SAYS.splice(0, 6, ...[-1, 1].map((s) => ({ zone: 'table' as const, x: MID + s * 21, z: MIDZ + 23.2, w: 7.4 })), { zone: 'puzzle', x: MID - inner, z: foot(1), w: 9 }, { zone: 'sport', x: MID + inner, z: foot(1), w: 9 }, { zone: 'adventure', x: MID - outer, z: foot(3), w: 7 }, { zone: 'versus', x: MID + outer, z: foot(3), w: 7 });
}
house(BASE);
/** How far this side of the fountain the floor ends, `x` from the middle: straight, with round corners. */
export const brink = (x: number): number => ROOM ? D - 0.6 - MIDZ : END + (D - 0.6 - MIDZ - END) * (1 - Math.min(1, Math.abs(x) / RINGS[2].x) ** 4) ** 0.25;
const within = (r: Ring, x: number, z: number): boolean => x < r.x && (z > 0 || (x / r.x) ** 2 + (z / r.z) ** 2 < 1);
/** Which part this spot is in: 0 is the floor, 1 the front row of the gallery and 2 the back row. */
export function part(x: number, z: number): 0 | 1 | 2 {
  if (ROOM) return 0;
  const u = Math.abs(x - MID), v = z - MIDZ;
  return v > END || within(RINGS[0], u, v) ? 0 : within(RINGS[1], u, v) ? 1 : 2;
}
/** Whether a spot is in the house. */
export const indoors = (x: number, z: number): boolean => { if (ROOM) return x > 0 && x < W && z > 0 && z < D - 0.6; const u = Math.abs(x - MID), v = z - MIDZ; return v > END ? u < RINGS[2].x && v < brink(u) : within(RINGS[2], u, v); };
/** The edge of a part from its near end on the right, around the far side to the left, as corners. Each step is about `long`. */
export function rim(n: 0 | 1 | 2, long = 1.2, out = 0): [x: number, z: number][] {
  if (ROOM) {
    const at: [number, number][] = [[W + out, D - 0.6], [W + out, -out], [-out, -out], [-out, D - 0.6]], way: [number, number][] = [at[0]];
    for (let k = 1; k < 4; k++) { const [a, b] = [at[k - 1], at[k]], m = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / long); for (let i = 1; i <= m; i++) way.push([a[0] + ((b[0] - a[0]) * i) / m, a[1] + ((b[1] - a[1]) * i) / m]); }
    return way;
  }
  const r = { x: RINGS[n].x + out, z: RINGS[n].z + out }, half: [number, number][] = [], straight = Math.ceil(END / long), round = Math.ceil((r.x + r.z) / 1.28 / long);
  for (let i = 0; i < straight; i++) half.push([r.x, END * (1 - i / straight)]);
  for (let i = 0; i <= round; i++) { const a = (i / round) * (Math.PI / 2); half.push([Math.cos(a) * r.x, -Math.sin(a) * r.z]); }
  return [...half, ...half.slice(0, -1).reverse().map(([x, z]): [number, number] => [-x, z])].map(([x, z]) => [MID + x, MIDZ + z]);
}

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
/** Where everything is by the rules, in a house of the usual size. */
export const RULES: Place[] = (() => {
  const game = (['floor', 'front', 'back'] as const).flatMap((k) => BAYS[k].flatMap((side, s) => { const spots = spotsOf(k, side.length); return side.map((id, i): [string | null, Place] => {
    const court = id === 'hoops' || id === 'football';
    return [id, place(id ?? '', MID + (s ? 1 : -1) * spots[i][0], MIDZ + spots[i][1], court ? 9.4 : 7.4, court ? 6.8 : 6.4)];
  }); }));
  const at = (id: string, x: number, z: number, w: number, d: number, of = id, turn: Turn = 0): Place => place(id, MID + x, MIDZ + z, w, d, of, turn);
  return [
    ...game.filter(([id]) => id).map(([, p]) => p),
    at('wheel', 0, -38, 9, 7),
    // Around the fountain. Hall 1 had them in this order too, and who sits says on which chair.
    at('sofa', -12, -7.4, 7.4, 6.4), at('sofa2', 11.2, 15.4, 7.4, 6.4),
    /* Beside the way from the door, not at the foot of the great stairs. */ at('bar', -11.8, 14.2, 13.4, 5, 'bar', 1), at('gifts', 11.4, 1.4, 8, 8), at('mirror', 12.6, 27.5, 4.8, 6),
    at('bank', -11.6, 1.6, 8, 6), at('scores', -12.6, 27.5, 7.4, 6),
    ...(BAYS.wall ? [at(BAYS.wall, -11.8, -14.3, 10, 4.4), at(`${BAYS.wall}2`, 11.8, -14.3, 10, 4.4, BAYS.wall)] : []),
    ...game.filter(([id]) => !id).map(([, p], i) => ({ ...p, id: `free${i}`, of: 'free' })),
  ];
})();
const SIZES = new Map<string, [number, number]>(RULES.map(upright).map((p) => [p.of, [p.w, p.d]]));
SIZES.set('free', [7.4, 6.4]);
// What only a shop of one's own has: where its owner does the books, and a stand with something to nibble.
SIZES.set('till', [5.4, 4.4]); SIZES.set('snack', [5, 4.2]); SIZES.set('spring', [9, 8]);
/** How large a place of this kind is before it turns. */
export const sizeOf = (of: string): [number, number] => SIZES.get(of) ?? SIZES.get('free')!;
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
/** The same for whatever there is, also out of mods, or null if it is not known. */
export const roomFor = (kind: string): readonly [w: number, d: number, h: number] | null => (Object.hasOwn(DECOR_SIZES, kind) ? DECOR_SIZES[kind as DecorKind] : MADE.get(kind)?.size ?? null);
/** Whether one walks over it, so that it is in nobody's way. */
export const flat = (kind: string): boolean => kind === 'rug' || (MADE.get(kind)?.size[2] ?? 1) <= 0.35;
export const DECOR: Decor[] = [];
/** Free ones, which the edit version can put up. Those along the wall belong to the house. */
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
  /** Which set of carpets and which light, by number, as in art.ts and hall.ts. */
  carpet?: number; light?: number;
  /** What of it comes from mods, each with all that there is to it: the decor, whose kind is its key in made.ts, and carpets or a light instead of those with a number. */
  made?: Made[]; weave?: Weave; glow?: Glow;
  /** What a shop of one's own has cost while it is being arranged, so that a step back also gives the money back. Never kept. */
  paid?: number;
}
/** The carpets and the light there are now, and how many sets there are of each. Only add at the end: seeds have their numbers. */
export const LOOK = { carpet: 0, light: 0 };
export const LOOKS = { carpet: 6, light: 5 };
/** What grows and shines where nobody has said otherwise, on the right and in a mirror on the left: from the middle of the fountain. */
const GREEN: [kind: DecorKind, x: number, z: number, k: number][] = [
  ['palm', 6.2, 20.6, 1.6], ['palm', 6.2, 29.6, 1.6], ['lamp', 6.1, 25, 1.2], ['palm', 15.8, 7.4, 1.5], ['palm', 16.2, -5.4, 1.5], ['tree', 26, 26.5, 1.2], ['flowers', 33, 26.5, 1.2], ['tree', 40, 24, 1.2], ['palm', 47.3, 12, 1.6], ['hedge', 47.3, 9.2, 1],
  ['tree', 7.6, -23, 1.1], ['tree', 8, -40, 1.3], ['palm', 19.2, -27.3, 1.3], ['palm', 29.2, -23.2, 1.3], ['palm', 37.3, -16.3, 1.3], ['palm', 19.6, -38, 1.3], ['palm', 30.6, -34, 1.3], ['palm', 40, -28.2, 1.3], ['palm', 48.4, -20, 1.3],
];
const quarter = (n = 0): Turn => (((Math.round(n) % 4) + 4) % 4) as Turn;
export function arrange(l: Layout): void {
  house(l.house ?? BASE);
  LOOK.carpet = (l.weave && weaveNo(l.weave, true)) || (l.carpet ?? 0); LOOK.light = (l.glow && glowNo(l.glow, true)) || (l.light ?? 0);
  for (const m of l.made ?? []) know(m, true);
  // In a larger house what is on the gallery goes outwards with them.
  const all: Place[] = [], [mx, mz] = [BASE.w / 2, BASE.d - BASE.near], usual = ([x, z]: number[]): [number, number] => { const up = part(MID + Math.max(0, Math.abs(x - mx) + more.x) * Math.sign(x - mx), MIDZ + z - mz - more.z) > 0; return [MID + x - mx + (up && Math.abs(x - mx) > 6 ? Math.sign(x - mx) * more.x : 0), MIDZ + z - mz - (up && z - mz < -6 ? more.z : 0)]; };
  if (!ROOM) for (const p of RULES) {
    if (l.gone?.includes(p.id)) continue;
    const [x, z, turn] = l.move?.[p.id] ?? usual([p.x, p.z]);
    all.push(place(p.id, x, z, ...SIZES.get(p.of)!, p.of, turn === undefined ? p.turn : quarter(turn)));
  }
  (l.more ?? []).forEach(([of, x, z, turn], i) => { const size = SIZES.get(of); if (size) all.push(place(`${of}~${i}`, x, z, size[0], size[1], of, quarter(turn))); });
  PLACES.splice(0, PLACES.length, ...all.filter((p) => p.of !== 'free'), { ...place('exit', MID, D - 2, 4.6, 2.6), at: [MID, D - 2.4] });
  VACANT.splice(0, VACANT.length, ...all.filter((p) => p.of === 'free'));
  [ATRIUM.x, ATRIUM.z] = l.move?.fountain ?? [MID, MIDZ];
  const palms = l.plants ?? [];
  DECOR.length = 0;
  for (const [kind, x, z, turn, k] of [...palms.map(([x, z, k]) => ['palm', x, z, 0, k ?? 1.5] as const), ...(l.decor ?? (l.plants || ROOM ? [] : GREEN.flatMap(([kind, x, z, k]) => [-1, 1].map((s) => [kind, MID + s * x, MIDZ + z, 0, k] as [string, number, number, number, number])).filter(([, x, z]) => ![...PLACES, ...VACANT].some((p) => Math.abs(p.x - x) < p.w / 2 && Math.abs(p.z - z) < p.d / 2))))]) {
    const size = roomFor(kind), q = quarter(turn);
    if (size) DECOR.push({ kind: kind as DecorKind, x, z, turn: q, k, w: size[q & 1] * k, d: size[1 - (q & 1)] * k });
  }
  PILLARS.splice(0, PILLARS.length, ...(l.pillars ?? []).map(([x, z]) => ({ x, z })));
  seats();
}
arrange(OWN as Layout);
/** The chair somebody sits on who is at this very spot. */
export const chairAt = (x: number, z: number): Chair | null => CHAIRS.find((c) => Math.abs(c.x - x) < 0.09 && Math.abs(c.z - z) < 0.09) ?? null;

// ---- the hall before this one -------------------------------------------------------------------------
// Apps up to 0.23 have a long hall with other places for everything, and one may meet them in a room. So that whoever is at the
// bar there is at the bar here, a spot goes along with the places around it.
/** Where everything was there, in the longest one of them, which was 104.5 deep and had its terrace 1.2 up to 13. */
const OLD: Record<string, number[]> = {hearts: [5.2, 5], maximize: [14.4, 5], partners: [23.6, 5], poker: [32.8, 5], wheel: [42, 5], pool: [51.2, 5], patience: [60.4, 5], blackjack: [69.6, 5], admin: [78.8, 5], siege: [6, 22], escape: [16.6, 22], tide: [6, 33.5], combo: [16.6, 33.5], closeall: [6, 45], run: [16.6, 45], climb: [6, 56.5], history: [16.6, 56.5], patch: [6, 68], slide: [16.6, 68], pairs: [6, 79.5], pinball: [16.6, 79.5], cache: [16.6, 91], fighter: [67.4, 22], brawl: [78, 22], bubbles: [67.4, 33.5], legion: [78, 33.5], unpack: [67.4, 45], busyline: [78, 45], hoops: [67.4, 56.5], football: [78, 56.5], plug: [67.4, 68], blockade: [78, 68], xiangqi: [67.4, 79.5], chess: [78, 79.5], gomoku: [67.4, 91], mahjong: [78, 91], sofa: [29.5, 27], sofa2: [54.5, 27], bar: [29.8, 52.5], gifts: [51.2, 52.5], mirror: [58.1, 53.5], bank: [30, 78], scores: [54, 78], slots: [52.55, 15.5], exit: [42, 102.9]};
const OLD_D = 104.5, OLD_TERRACE = 13, OLD_UP = 1.2;
const marks = (d: number): number[] => [0, ...[0, 1, 2].map((i) => Math.round((OLD_TERRACE + 14 + (i * (d - OLD_TERRACE - 15)) / 3) * 2) / 2).flatMap((z) => [z - 4, z + 4]), d - 3, d];
type Way = (id: string, p: Place) => number[] | undefined;
/** The same spot in another hall: `from` and `to` are where a place is in this one and in that one. */
function morph(x: number, z: number, from: Way, to: Way): [number, number] {
  let all = 0, u = 0, v = 0;
  for (const p of PLACES) {
    const f = from(p.id, p), t = to(p.id, p); if (!f || !t) continue;
    const [a, b] = f, [c, d] = t, far = Math.hypot(Math.max(0, Math.abs(x - a) - p.w / 2), Math.max(0, Math.abs(z - b) - p.d / 2)), k = 1 / (far + 0.01) ** 3;
    all += k; u += k * (c + Math.max(-p.w / 2 - 1, Math.min(p.w / 2 + 1, x - a))); v += k * (d + Math.max(-p.d / 2 - 1, Math.min(p.d / 2 + 1, z - b)));
  }
  return [u / all, v / all];
}
const now = (_: string, p: Place): number[] => [p.x, p.z], then: Way = (id) => OLD[id];
/** Where somebody is here who is at this spot of an older hall, which is `d` deep. `chair` is the one they sit on, and `y` how high they are there. */
export function here(x: number, z: number, y: number, d: number, chair = -1): { x: number; z: number; y: number } {
  const c = CHAIRS[chair], up = y - (z <= OLD_TERRACE ? OLD_UP : 0);
  if (c) return { x: c.x, z: c.z, y: lift(c.x, c.z) };
  if (d !== OLD_D) { const from = marks(d), to = marks(OLD_D); let i = 1; while (i < from.length - 1 && z > from[i]) i++; z = to[i - 1] + ((z - from[i - 1]) * (to[i] - to[i - 1])) / (from[i] - from[i - 1]); }
  const [u, v] = morph(x, z, then, now), p = { x: u, z: v };
  push(p);
  return { ...p, y: lift(p.x, p.z) + up };
}
/** And the other way around, for those who have such a hall. */
export function there(x: number, z: number, y: number): { x: number; z: number; y: number; d: number } {
  const [u, v] = morph(x, z, now, (id, p) => OLD[id] ?? OLD[p.of]);
  return { x: u, z: v, y: y - lift(x, z) + (v <= OLD_TERRACE ? OLD_UP : 0), d: OLD_D };
}

/** The three parts in pieces that lie flat, each as `x0`, `x1`, `z0`, `z1` and its part. They are narrow where an edge runs towards the camera, so that it looks round, and wide everywhere else: a graphics card paints many slivers far slower than one large piece. */
export function sheets(): [x0: number, x1: number, z0: number, z1: number, n: 0 | 1 | 2][] {
  if (ROOM) return [[0, W, 0, D - 0.6, 0]];
  const R = RINGS[2].x, BAND = 2.5, xs = new Set<number>([0]), out: [number, number, number, number, 0 | 1 | 2][] = [];
  for (const r of RINGS) for (let i = 0; i <= 150; i++) xs.add(Math.sin((i / 150) * (Math.PI / 2)) * r.x);
  for (let i = 0; i <= 80; i++) xs.add(Math.sqrt(Math.sin((i / 80) * (Math.PI / 2))) * R);
  const half = [...xs].sort((a, b) => a - b), all = [...half.slice(1).reverse().map((x) => -x), ...half], far = (r: Ring, u: number): number => (u < r.x ? -r.z * Math.sqrt(1 - (u / r.x) ** 2) : END);
  const strips = all.slice(1).map((b, i) => { const a = all[i], u = Math.abs(a + b) / 2, [z0, z1, z2] = RINGS.map((r) => far(r, u)); return { a, b, n: [[z0, brink(u)], [z1, z0], [z2, z1]] }; }).filter((s) => s.b - s.a > 1e-6);
  for (const n of [0, 1, 2] as const) for (let from = -RINGS[2].z; from < D - MIDZ; from += BAND) {
    const to = from + BAND; let run = NaN;
    const put = (a: number, b: number, z0: number, z1: number): void => { if (z1 - z0 > 1e-6) out.push([MID + a, MID + b, MIDZ + z0, MIDZ + z1, n]); };
    for (const s of strips) {
      const [z0, z1] = s.n[n];
      if (z0 <= from && z1 >= to) { if (Number.isNaN(run)) run = s.a; continue; }
      if (!Number.isNaN(run)) put(run, s.a, from, to);
      run = NaN; put(s.a, s.b, Math.max(z0, from), Math.min(z1, to));
    }
    if (!Number.isNaN(run)) put(run, strips[strips.length - 1].b, from, to);
  }
  return out;
}
/** How high the floor is. */
export function lift(x: number, z: number): number {
  for (const s of STAIRS) if (x >= s.x - 0.3 && x <= s.x + s.w + 0.3 && z > s.z && z < s.z + s.d) return s.low + (s.high - s.low) * (1 - (z - s.z) / s.d);
  return LEVELS[part(x, z)];
}

// ---- what is in the way ---------------------------------------------------------------------------
export const BODY = 0.42;
interface Solid extends Rect { /** How high it is. Whoever is up there stands on it. */ top: number; /** Not a box but a bar from one end to the other, this thick to both sides. The box is then what it fits into. */ bar?: [x1: number, z1: number, x2: number, z2: number, r: number] }
const solids: Solid[] = [];
/** The same by where they are, so that nobody has to ask all of them. */
const SIDE = 4;
let field: Solid[][] = [], wide = 0;
const none: Solid[] = [];
const around = (x: number, z: number): Solid[] => { const c = Math.floor(x / SIDE) + 1, r = Math.floor(z / SIDE) + 1; return c < 0 || c >= wide || r < 0 ? none : field[r * wide + c] ?? none; };
function put(s: Solid): void {
  solids.push(s);
  const E = 1, to = (v: number): number => Math.floor(v / SIDE) + 1;
  for (let r = Math.max(0, to(s.z - E)); r <= to(s.z + s.d + E); r++) for (let c = Math.max(0, to(s.x - E)); c <= Math.min(wide - 1, to(s.x + s.w + E)); c++) (field[r * wide + c] ??= []).push(s);
}
/** By its middle. Without a `top` nobody gets over it. */
export function block(x: number, z: number, w: number, d: number, top = Infinity): void { put({ x: x - w / 2, z: z - d / 2, w, d, top }); }
function bar(x1: number, z1: number, x2: number, z2: number, r: number, top = Infinity): void { put({ x: Math.min(x1, x2) - r, z: Math.min(z1, z2) - r, w: Math.abs(x1 - x2) + r * 2, d: Math.abs(z1 - z2) + r * 2, top, bar: [x1, z1, x2, z2, r] }); }
/** The rails along the gallery, as corners, and how high the floor behind each is. */
export const RAILS: { y: number; way: [x: number, z: number][] }[] = [];
/** Cuts a way where it meets the stairs. */
function gaps(way: [number, number][], open: [from: number, to: number][]): [number, number][][] {
  const out: [number, number][][] = [[]];
  way.forEach((b, i) => {
    const a = way[i - 1], on = (x: number) => !open.some(([p, q]) => x > p + 1e-6 && x < q - 1e-6);
    if (a) for (const x of open.flat().filter((x) => (x > a[0]) !== (x > b[0]) && Math.abs(a[0] - b[0]) > 1e-6).sort((p, q) => (b[0] > a[0] ? p - q : q - p))) {
      const at: [number, number] = [x, a[1] + ((b[1] - a[1]) * (x - a[0])) / (b[0] - a[0])];
      if (out.at(-1)!.length) { out.at(-1)!.push(at); out.push([]); } else out.at(-1)!.push(at);
    }
    if (on(b[0])) out.at(-1)!.push(b);
  });
  return out.filter((w) => w.length > 1);
}
/** The walls, the rails along the gallery and the sides of the stairs. */
function walls(): void {
  solids.length = 0; field = []; wide = Math.ceil(W / SIDE) + 3; RAILS.length = 0;
  const line = (way: [number, number][], r: number, top?: number): void => way.forEach((b, i) => { if (i) bar(...way[i - 1], ...b, r, top); });
  // The outer wall is thick, so that nobody in a hurry gets through it.
  line(rim(2, 2, 1), 1);
  const front: [number, number][] = []; for (let i = 0; i <= 48; i++) { const a = (i / 48) * Math.PI, u = Math.sign(Math.cos(a)) * Math.abs(Math.cos(a)) ** 0.5 * RINGS[2].x; front.push([MID + u, MIDZ + brink(u)]); }
  front.forEach((b, i) => { if (!i) return; const a = front[i - 1], [dx, dz] = [b[0] - a[0], b[1] - a[1]], l = Math.hypot(dx, dz) || 1, [nx, nz] = [dz / l, -dx / l]; bar(a[0] + nx, a[1] + nz, b[0] + nx, b[1] + nz, 1); });
  if (ROOM) return;
  const y = LEVELS[1], open = (s: { x: number; w: number }): [number, number] => [s.x, s.x + s.w];
  for (const way of gaps(rim(0, 1.2, 0.2), [open(STAIRS[0])])) RAILS.push({ y, way });
  for (const side of [-1, 1]) {
    const a = MID + side * (RINGS[0].x + 0.2), b = MID + side * RINGS[2].x;
    for (const way of gaps([[Math.max(a, b), MIDZ + END - 0.1], [Math.min(a, b), MIDZ + END - 0.1]], STAIRS.slice(1).filter((s) => (s.x > MID) === side > 0).map(open))) RAILS.push({ y, way });
  }
  for (const r of RAILS) line(r.way, 0.15, r.y + RAIL);
  for (const s of STAIRS) for (const x of [s.x, s.x + s.w]) block(x, s.z + s.d / 2, 0.3, s.d, s.high + 0.3);
}
walls();

/** What of a solid is nearest to a spot, and how far it reaches around that. */
function nearest(s: Solid, x: number, z: number): [x: number, z: number, r: number] {
  if (!s.bar) return [Math.max(s.x, Math.min(x, s.x + s.w)), Math.max(s.z, Math.min(z, s.z + s.d)), 0];
  const [a, b, c, d, r] = s.bar, dx = c - a, dz = d - b, k = Math.max(0, Math.min(1, ((x - a) * dx + (z - b) * dz) / (dx * dx + dz * dz || 1)));
  return [a + dx * k, b + dz * k, r];
}
/** What one stands on at this spot: the floor, or the highest thing that is not above one's feet. */
export function ground(x: number, z: number, y: number): number {
  let high = lift(x, z);
  for (const s of around(x, z)) if (s.top > high && s.top <= y + 0.12 && x >= s.x && x <= s.x + s.w && z >= s.z && z <= s.z + s.d) { const [a, b, r] = nearest(s, x, z); if (Math.hypot(x - a, z - b) <= r + 1e-9) high = s.top; }
  return high;
}
/** Pushes somebody out of whatever they stand in, so that they slide along it. Those with a `y` are above what is lower. */
export function push(p: { x: number; z: number; y?: number }, r = BODY): void {
  for (let n = 0; n < 2; n++) for (const s of around(p.x, p.z)) {
    if (p.y !== undefined && s.top <= p.y + 0.12) continue;
    const [nx, nz, thick] = nearest(s, p.x, p.z), need = r + thick;
    const dx = p.x - nx, dz = p.z - nz, far = Math.hypot(dx, dz);
    if (far >= need) continue;
    if (far > 1e-6) { p.x = nx + (dx / far) * need; p.z = nz + (dz / far) * need; continue; }
    if (s.bar) { p.z = nz + need; continue; }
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
  for (const s of around(x, z)) {
    if (s.top <= over || x < s.x - r || x > s.x + s.w + r || z < s.z - r || z > s.z + s.d + r) continue;
    const [a, b, t] = nearest(s, x, z), need = r + t;
    if ((x - a) * (x - a) + (z - b) * (z - b) < need * need) return true;
  }
  return false;
};
/** The hall is built anew. */
export const clear = walls;
/** Once everything stands. */
export function survey(): void { COLS = Math.ceil(W * K); ROWS = Math.ceil(D * K); grid = new Uint8Array(COLS * ROWS).map((_, i) => { const [x, z] = mid(i); return !indoors(x, z) || touches(x, z, BODY * 0.8, lift(x, z) + 2.2) ? 2 : +touches(x, z, BODY); }); }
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
    if (at === goal || far(at) < far(best)) best = at;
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
