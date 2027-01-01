// The ground that is played on: what blocks a step and what blocks a shot. One map is loaded at a
// time, for everybody. No drawing and no rules in here. The maps themselves are in maps.ts.
import { Cover, GameMap, MAPS, MapId, Point, Rect, Site } from './maps';
import { hyp, hyp3 } from '../../../shared/content/hyp';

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
let solid = new Uint8Array(0);
/** Height of the cover on each cell. */
let cover = new Float32Array(0);
const fields = new Map<number, Float32Array>();

export function loadMap(id: MapId): void {
  if (id === mapId && W) return;
  mapId = id;
  map = MAPS[id];
  ({ w: W, h: H, home: HOME, sites: SITES, cover: COVER } = map);
  solid = new Uint8Array(W * H).fill(1);
  cover = new Float32Array(W * H);
  fields.clear();
  for (const r of [HOME.guard, HOME.raid, ...map.rooms]) for (let z = r.z; z < r.z + r.d; z++) solid.fill(0, z * W + r.x, z * W + r.x + r.w);
  for (const r of COVER) for (let z = r.z; z < r.z + r.d; z++) cover.fill(r.h, z * W + r.x, z * W + r.x + r.w);
  START = map.start ?? { guard: spots(HOME.guard), raid: spots(HOME.raid) };
}
/** Three rows over a home, those in the middle first. */
function spots(r: Rect): Point[] {
  const all: Point[] = [], across = 6;
  for (let j = 0; j < 3; j++) for (let i = 0; i < across; i++) all.push([r.x + 1 + (i * (r.w - 2)) / (across - 1), r.z + 0.8 + (j * (r.d - 1.6)) / 2]);
  const far = ([x, z]: Point): number => hyp(x - r.x - r.w / 2, (z - r.z - r.d / 2) * 1.5);
  return all.sort((a, b) => far(a) - far(b));
}

export const isWall = (x: number, z: number): boolean => x < 0 || z < 0 || x >= W || z >= H || solid[z * W + x] === 1;
export const coverAt = (x: number, z: number): number => (isWall(x, z) ? WALL_H : cover[z * W + x]);
export const inside = (r: Rect, x: number, z: number): boolean => x >= r.x && z >= r.z && x < r.x + r.w && z < r.z + r.d;
export const siteAt = (x: number, z: number): Site | null => (inside(SITES.A, x, z) ? 'A' : inside(SITES.B, x, z) ? 'B' : null);

/** Highest ground under a round foot. */
export function groundAt(x: number, z: number, r: number, feet: number): number {
  let top = 0;
  for (let cz = Math.floor(z - r); cz <= Math.floor(z + r); cz++) {
    for (let cx = Math.floor(x - r); cx <= Math.floor(x + r); cx++) {
      const h = coverAt(cx, cz);
      if (h > 0 && h <= feet + 0.05 && touches(cx, cz, x, z, r)) top = Math.max(top, h);
    }
  }
  return top;
}

const touches = (cx: number, cz: number, x: number, z: number, r: number): boolean =>
  hyp(x - Math.max(cx, Math.min(cx + 1, x)), z - Math.max(cz, Math.min(cz + 1, z))) < r;

/** Pushes a round body out of whatever is higher than its feet. */
export function pushOut(p: { x: number; z: number }, r: number, feet: number): void {
  for (let n = 0; n < 2; n++) {
    for (let cz = Math.floor(p.z - r); cz <= Math.floor(p.z + r); cz++) {
      for (let cx = Math.floor(p.x - r); cx <= Math.floor(p.x + r); cx++) {
        if (coverAt(cx, cz) <= feet + 0.05) continue;
        const nx = Math.max(cx, Math.min(cx + 1, p.x));
        const nz = Math.max(cz, Math.min(cz + 1, p.z));
        const dx = p.x - nx, dz = p.z - nz, d = hyp(dx, dz);
        if (d >= r || d === 0) continue;
        p.x = nx + (dx / d) * r;
        p.z = nz + (dz / d) * r;
      }
    }
  }
}

/**
 * How far a ray gets before a wall, a cover or the ground stops it. The direction has length 1.
 * With `through`, covers do not count.
 */
export function cast(x: number, y: number, z: number, dx: number, dy: number, dz: number, max: number, through = false): number {
  if (dy < 0) max = Math.min(max, -y / dy);
  let cx = Math.floor(x), cz = Math.floor(z);
  const sx = dx > 0 ? 1 : -1, sz = dz > 0 ? 1 : -1;
  const ix = Math.abs(1 / dx), iz = Math.abs(1 / dz);
  let tx = dx === 0 ? Infinity : (dx > 0 ? cx + 1 - x : x - cx) * ix;
  let tz = dz === 0 ? Infinity : (dz > 0 ? cz + 1 - z : z - cz) * iz;
  let t = 0;
  while (t < max) {
    const out = Math.min(tx, tz);
    const h = isWall(cx, cz) ? Infinity : through ? 0 : cover[cz * W + cx];
    if (h > 0) {
      if (y + dy * t < h) return t;
      // Comes down onto the top of it before leaving the cell.
      if (dy < 0) { const hit = (h - y) / dy; if (hit < out && hit <= max) return hit; }
    }
    t = out;
    if (tx < tz) { cx += sx; tx += ix; } else { cz += sz; tz += iz; }
  }
  return max;
}

/** Whether nothing stands between two points. */
export function clear(x: number, y: number, z: number, x2: number, y2: number, z2: number): boolean {
  const dx = x2 - x, dy = y2 - y, dz = z2 - z, d = hyp3(dx, dy, dz);
  return d < 1e-6 || cast(x, y, z, dx / d, dy / d, dz / d, d) >= d - 1e-6;
}

const walkable = (x: number, z: number): boolean => coverAt(x, z) === 0;

/** Steps from every cell to the given one, for finding the way. Kept, because targets repeat. */
export function wayTo(x: number, z: number): Float32Array {
  const goal = Math.floor(z) * W + Math.floor(x);
  let f = fields.get(goal);
  if (f) return f;
  f = new Float32Array(W * H).fill(Infinity);
  f[goal] = 0;
  const queue = [goal];
  for (let q = 0; q < queue.length; q++) {
    const c = queue[q], cx = c % W, cz = (c / W) | 0;
    for (let a = -1; a <= 1; a++) {
      for (let b = -1; b <= 1; b++) {
        if ((!a && !b) || !walkable(cx + a, cz + b) || !walkable(cx + a, cz) || !walkable(cx, cz + b)) continue;
        const n = c + b * W + a, d = f[c] + (a && b ? 1.4142 : 1);
        if (d < f[n] - 1e-4) { f[n] = d; queue.push(n); }
      }
    }
  }
  fields.set(goal, f);
  return f;
}

/** Whether a body can walk there in a straight line. */
export function straight(x: number, z: number, x2: number, z2: number): boolean {
  const d = hyp(x2 - x, z2 - z), r = 0.33;
  if (d < 1e-3) return true;
  const ux = (x2 - x) / d, uz = (z2 - z) / d;
  for (let n = -1, s = -r; n < 2; s = ++n * r) if (cast(x - uz * s, 0.1, z + ux * s, ux, 0, uz, d) < d - 1e-3) return false;
  return true;
}

loadMap('shop');
