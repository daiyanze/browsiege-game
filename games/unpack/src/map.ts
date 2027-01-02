// The ground that is played on: what blocks a step and what blocks a shot. One map is loaded at a
// time, for everybody. No drawing and no rules in here. The maps themselves are in maps.ts.
import { Cover, GameMap, MAPS, MapId, Point, Rect, Site } from './maps';
import { Grid, NO_WAY, type Way } from '../../../shared/engine';
import { hyp } from '../../../shared/content/hyp';

export { MAPS };
export type { MapId, Point, Rect, Site };

/** Walls reach up to here. Nobody sees or shoots over them. */
export const WALL_H = 2.6;

export let mapId: MapId = 'shop';
export let map: GameMap = MAPS.shop;
export let W = 0, H = 0;
export let HOME = map.home, SITES = map.sites;
export let COVER: Cover[] = [];
/** Where people of each side start, sixteen of them. */
export let START: { guard: Point[]; raid: Point[] } = { guard: [], raid: [] };
/** What stands on each cell. Walls are `Infinity` in here, so that nothing gets over them. */
export let ground = new Grid(0, 0);

export function loadMap(id: MapId): void {
  if (id === mapId && W) return;
  mapId = id;
  map = MAPS[id];
  ({ w: W, h: H, home: HOME, sites: SITES, cover: COVER } = map);
  ground = new Grid(W, H, 400);
  ground.fill(0, 0, W, H, Infinity);
  for (const r of [HOME.guard, HOME.raid, ...map.rooms]) ground.fill(r.x, r.z, r.w, r.d, 0);
  // Where a cover reaches into a wall, the wall stays.
  for (const r of COVER) for (let z = r.z; z < r.z + r.d; z++) for (let x = r.x; x < r.x + r.w; x++) if (!isWall(x, z)) ground.set(x, z, r.h);
  START = map.start ?? { guard: spots(HOME.guard), raid: spots(HOME.raid) };
}
/** Three rows over a home, those in the middle first. */
function spots(r: Rect): Point[] {
  const all: Point[] = [], across = 6;
  for (let j = 0; j < 3; j++) for (let i = 0; i < across; i++) all.push([r.x + 1 + (i * (r.w - 2)) / (across - 1), r.z + 0.8 + (j * (r.d - 1.6)) / 2]);
  const far = ([x, z]: Point): number => hyp(x - r.x - r.w / 2, (z - r.z - r.d / 2) * 1.5);
  return all.sort((a, b) => far(a) - far(b));
}

export const isWall = (x: number, z: number): boolean => ground.at(x, z) === Infinity;
export const coverAt = (x: number, z: number): number => Math.min(WALL_H, ground.at(x, z));
export const inside = (r: Rect, x: number, z: number): boolean => x >= r.x && z >= r.z && x < r.x + r.w && z < r.z + r.d;
export const siteAt = (x: number, z: number): Site | null => (inside(SITES.A, x, z) ? 'A' : inside(SITES.B, x, z) ? 'B' : null);

/** Highest ground under a round foot. */
export const groundAt = (x: number, z: number, r: number, feet: number): number => ground.floor(x, z, r, feet);
/** Pushes a round body out of whatever is higher than its feet. */
export const pushOut = (p: { x: number; z: number }, r: number, feet: number): void => ground.push(p, r, feet);
/**
 * How far a ray gets before a wall, a cover or the ground stops it. The direction has length 1.
 * With `through`, covers do not count.
 */
export const cast = (x: number, y: number, z: number, dx: number, dy: number, dz: number, max: number, through = false): number => ground.cast(x, y, z, dx, dy, dz, max, through ? WALL_H : 0);
/** Whether nothing stands between two points. */
export const clear = (x: number, y: number, z: number, x2: number, y2: number, z2: number): boolean => ground.clear(x, y, z, x2, y2, z2);
/** Whether a body can walk there in a straight line. */
export const straight = (x: number, z: number, x2: number, z2: number): boolean => ground.straight(x, z, x2, z2);

/** The way from everywhere to a place. The ground never changes, so it is worked out at once and kept. */
export function wayTo(x: number, z: number): Way { const w = ground.way(x, z); if (!w.done) ground.work(); return w; }
/** How many cells it is along a way, `Infinity` from where there is none. */
export function along(w: Way, x: number, z: number): number { const d = w.far[Math.floor(z) * W + Math.floor(x)]; return d === NO_WAY ? Infinity : d / 5; }

loadMap('shop');
