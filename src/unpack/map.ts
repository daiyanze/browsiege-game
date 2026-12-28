// The first map: a product page that stands upright. Everything is laid out in cells, row 0 at the
// top. No drawing and no rules in here, only the ground, what blocks a step and what blocks a shot.

export const W = 44;
export const H = 32;
/** Walls reach up to here. Nobody sees or shoots over them. */
export const WALL_H = 2.6;

export interface Rect { x: number; z: number; w: number; d: number }
export interface Cover extends Rect { h: number; kind: 'parcel' | 'button' }
export type Site = 'A' | 'B';
export type Point = [x: number, z: number];

const at = (x: number, z: number, w: number, d: number): Rect => ({ x, z, w, d });
const parcel = (x: number, z: number, w: number, d: number): Cover => ({ x, z, w, d, h: 1, kind: 'parcel' });
const button = (x: number, z: number, w: number, d: number): Cover => ({ x, z, w, d, h: 0.7, kind: 'button' });

/** Where each side starts, and where it can buy. */
export const HOME = { guard: at(16, 1, 12, 5), raid: at(15, 26, 14, 5) };
export const SITES: Record<Site, Rect> = { A: at(36, 3, 5, 4), B: at(3, 7, 4, 4) };

/** Areas cut out of solid wall. */
const ROOMS: Rect[] = [
  HOME.guard, HOME.raid,
  at(31, 2, 12, 10), at(1, 2, 12, 10), at(28, 2, 3, 3), at(13, 2, 3, 3),
  // The middle, with a bend so that the two starts never see each other, and its ways to the sites.
  at(17, 15, 4, 11), at(23, 6, 4, 6), at(9, 12, 26, 3),
  // The long lanes with a niche each.
  at(38, 12, 4, 14), at(2, 12, 4, 14), at(29, 26, 13, 3), at(2, 26, 13, 3), at(35, 18, 3, 4), at(6, 18, 3, 4),
];

export const COVER: Cover[] = [
  parcel(34, 5, 2, 2), button(39, 8, 2, 1), parcel(33, 9, 1, 2), parcel(41, 3, 1, 2),
  parcel(4, 4, 2, 2), button(8, 8, 2, 1), parcel(10, 4, 1, 2), parcel(1, 9, 1, 2),
  button(18, 16, 2, 1), parcel(26, 9, 1, 2), parcel(20, 21, 1, 1), parcel(23, 7, 1, 1), parcel(21, 12, 1, 1),
  parcel(38, 17, 1, 2), parcel(41, 22, 1, 1), parcel(5, 16, 1, 2), parcel(2, 22, 1, 1),
  button(30, 13, 1, 1), parcel(14, 12, 1, 1),
];

const solid = new Uint8Array(W * H).fill(1);
for (const r of ROOMS) for (let z = r.z; z < r.z + r.d; z++) solid.fill(0, z * W + r.x, z * W + r.x + r.w);
/** Height of the cover on each cell. */
const cover = new Float32Array(W * H);
for (const r of COVER) for (let z = r.z; z < r.z + r.d; z++) cover.fill(r.h, z * W + r.x, z * W + r.x + r.w);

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
  Math.hypot(x - Math.max(cx, Math.min(cx + 1, x)), z - Math.max(cz, Math.min(cz + 1, z))) < r;

/** Pushes a round body out of whatever is higher than its feet. */
export function pushOut(p: { x: number; z: number }, r: number, feet: number): void {
  for (let n = 0; n < 2; n++) {
    for (let cz = Math.floor(p.z - r); cz <= Math.floor(p.z + r); cz++) {
      for (let cx = Math.floor(p.x - r); cx <= Math.floor(p.x + r); cx++) {
        if (coverAt(cx, cz) <= feet + 0.05) continue;
        const nx = Math.max(cx, Math.min(cx + 1, p.x));
        const nz = Math.max(cz, Math.min(cz + 1, p.z));
        const dx = p.x - nx, dz = p.z - nz, d = Math.hypot(dx, dz);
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
  const dx = x2 - x, dy = y2 - y, dz = z2 - z, d = Math.hypot(dx, dy, dz);
  return d < 1e-6 || cast(x, y, z, dx / d, dy / d, dz / d, d) >= d - 1e-6;
}

const walkable = (x: number, z: number): boolean => coverAt(x, z) === 0;
const fields = new Map<number, Float32Array>();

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
  const d = Math.hypot(x2 - x, z2 - z), r = 0.33;
  if (d < 1e-3) return true;
  const ux = (x2 - x) / d, uz = (z2 - z) / d;
  for (const s of [-r, 0, r]) if (cast(x - uz * s, 0.1, z + ux * s, ux, 0, uz, d) < d - 1e-3) return false;
  return true;
}
