// The ground of "占线": hills and ponds, houses of up to five floors that one can walk into and shoot
// to pieces, and what lies around between them. Every match has another one, drawn by lot from its
// seed. Blue starts on the left and red on the right, and one half is the other turned around the
// middle, so that neither is better off.
//
// It is made of cells. A house has one layer of cells for each floor: walls, windows and doors as
// thick as a cell, a ceiling that is the next floor, and stairs. Everything stands on `base`, the
// height of the ground there. People, shots and cars ask only `floor`, `push`, `cast` and `solid`.
import { Grid, Rng } from '../../../shared/engine';
import { hyp, hyp3 } from '../../../shared/content/hyp';

export type Point = [x: number, z: number];
export interface Rect { x: number; z: number; w: number; d: number }

export const W = 180, H = 126;
export const NAMES = ['A', 'B', 'C', 'D', 'E'];
/** Where each team starts, with its garage and a runway along the rim. */
export const HOME: [Rect, Rect] = [{ x: 2, z: 38, w: 18, d: 50 }, { x: W - 20, z: 38, w: 18, d: 50 }];
/** The runways, from end to end. Planes start at the first end. */
export const RUNWAY: [Point, Point][] = [[[5, 112], [5, 14]], [[W - 5, 14], [W - 5, 112]]];

/** Height of a floor, thickness of what is above it, how far up a window begins, and how many floors there are at most. */
export const FLOOR = 2.2, THIN = 0.15, SILL = 0.7, FLOORS = 5;
/** Floors and the rim of the roof. */
const LAYERS = FLOORS + 1;
/** What a foot gets over without a jump. */
const STEP = 0.32;
/** Under this the ground is a pond. */
export const WATER = -1;
/** Cells between two corners of the ground. */
export const MESH = 2;
const VX = W / MESH + 1, VZ = H / MESH + 1;

export const NONE = 0, WALL = 1, WINDOW = 2, DOOR = 3, STAIRS = 4;
const TOUGH = [0, 100, 70, 90, 160];
/** Share of its walls that a floor needs to carry those above it. */
const CARRIES = 0.42;

/** What lies around. The first two can be stood on, and all give cover. The last one is what engineers build. */
export type Thing = 'parcel' | 'button' | 'wall' | 'banner' | 'rubble' | 'cover';
export const THINGS: Record<Thing, { h: number; hp: number }> = { parcel: { h: 0.7, hp: 60 }, button: { h: 0.6, hp: 80 }, wall: { h: 2.3, hp: 220 }, banner: { h: 2, hp: 90 }, rubble: { h: 0.55, hp: 150 }, cover: { h: 0.85, hp: 200 } };
export interface Piece extends Rect { id: number; kind: Thing; h: number; gone?: boolean }

export interface House extends Rect {
  id: number; floors: number; base: number; look: number;
  /** Cells of the stairs from the lowest up, the same on each floor, and which way they rise. */
  stairs: Point[]; up: Point;
  /** Before the stairs, behind them, and the same two places beside them, to get from one flight to the next. */
  foot: Point; head: Point; headBeside: Point; footBeside: Point;
  /** Walls of each floor at the beginning and now. */
  had: number[]; left: number[];
}
/** Something broke. `what` is for the colour of the bits. */
export interface Broken { x: number; y: number; z: number; what: 'wall' | Thing | 'house'; size: number }

export class World {
  readonly corners = new Float32Array(VX * VZ);
  readonly base = new Float32Array(W * H);
  readonly kind = Array.from({ length: LAYERS }, () => new Uint8Array(W * H));
  private hp = Array.from({ length: LAYERS }, () => new Float32Array(W * H));
  /** Whether there is a ceiling over a cell of a floor. */
  readonly slab = Array.from({ length: LAYERS }, () => new Uint8Array(W * H));
  readonly house = new Int16Array(W * H).fill(-1);
  /** Which piece lies on a cell, and how high it is there. */
  readonly piece = new Int16Array(W * H).fill(-1);
  private high = new Float32Array(W * H);
  readonly houses: House[] = [];
  readonly pieces: Piece[] = [];
  private pieceHp: number[] = [];
  flags: { x: number; z: number }[] = [];
  roads: Point[][] = [];
  /** The ground floor as people and as cars can walk and drive it. */
  readonly walk = new Grid(W, H, 260);
  readonly drive = new Grid(W, H, 12);
  /** What broke since the last look, and what has to be drawn anew. */
  broken: Broken[] = [];
  /** Houses whose upper floors fell, and from which floor on. */
  fell: { house: House; from: number }[] = [];
  readonly dirty = new Set<number>();
  dirtyPieces = false;
  /** What the last `cast` ran into, null for nothing. */
  struck: { cell: number; layer: number; what: 'ground' | 'wall' | 'slab' | 'piece' } | null = null;

  constructor(readonly seed: number) {
    for (let n = 0; ; n++) if (this.make(new Rng(seed + n * 7919)) || n > 30) break;
    this.first = this.pieces.length;
  }

  // ---- what has changed since the beginning, for the others at the table ------------------------
  /** Pieces that lay there from the beginning. */
  private first = 0;
  /** Cells that were hit and what is left of them, ceilings that are gone, and pieces that were hit. The rest comes from the seed. */
  private hits: Record<string, number> = {};
  private holes: number[] = [];
  private bits: Record<string, number> = {};
  keep() {
    return { hits: this.hits, holes: this.holes, bits: this.bits, floors: this.houses.map((h) => h.floors), more: this.pieces.slice(this.first).map(({ id, kind, x, z, w, d, h }) => ({ id, kind, x, z, w, d, h })) };
  }
  /** Brings this ground to where that one is. Only what differs is touched, and noted for the picture. */
  take(o: ReturnType<World['keep']>): void {
    for (const k in o.hits) {
      const hp = o.hits[k];
      if (this.hits[k] === hp) continue;
      const n = +k, l = Math.floor(n / (W * H)), c = n % (W * H);
      this.hp[l][c] = hp;
      if (hp > 0 || this.kind[l][c] === NONE) continue;
      if (this.kind[l][c] !== STAIRS) this.houses[this.house[c]].left[l]--;
      this.kind[l][c] = NONE;
      this.dirty.add(this.house[c]);
      if (!l) this.pave(c);
    }
    for (const n of o.holes.slice(this.holes.length)) { const c = n % (W * H); this.slab[Math.floor(n / (W * H))][c] = 0; this.dirty.add(this.house[c]); }
    o.floors.forEach((from, id) => {
      const h = this.houses[id];
      if (h.floors <= from) return;
      for (let z = h.z; z < h.z + h.d; z++) for (let x = h.x; x < h.x + h.w; x++) { const c = z * W + x; for (let l = from; l < LAYERS; l++) { this.kind[l][c] = NONE; this.slab[l][c] = 0; } if (!from) this.pave(c); }
      for (let l = from; l < LAYERS; l++) h.left[l] = h.had[l] = 0;
      h.floors = from;
      this.dirty.add(id);
      this.dirtyPieces = true;
    });
    const worn = (id: number): void => { const hp = o.bits[id]; if (hp === undefined) return; this.pieceHp[id] = hp; if (hp <= 0 && !this.pieces[id].gone) this.lift(id); };
    for (const k in o.bits) if (+k < this.pieces.length && this.bits[k] !== o.bits[k]) worn(+k);
    for (const p of o.more.slice(this.pieces.length - this.first)) {
      this.lay(p.kind, p.x, p.z, p.w, p.d, p.h);
      for (let z = p.z; z < p.z + p.d; z++) for (let x = p.x; x < p.x + p.w; x++) this.pave(z * W + x);
      this.dirtyPieces = true;
      worn(p.id);
    }
    this.hits = o.hits; this.holes = o.holes; this.bits = o.bits;
  }

  // ---- how high it is ---------------------------------------------------------------------------

  /** The bare ground. Each square of the mesh is two triangles, just as it is drawn. */
  ground(x: number, z: number): number {
    const u = Math.max(0, Math.min(VX - 1.001, x / MESH)), v = Math.max(0, Math.min(VZ - 1.001, z / MESH)), i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j, { corners: c } = this, o = j * VX + i;
    return a + b >= 1 ? c[o + VX + 1] + (1 - a) * (c[o + VX] - c[o + VX + 1]) + (1 - b) * (c[o + 1] - c[o + VX + 1]) : c[o] + a * (c[o + 1] - c[o]) + b * (c[o + VX] - c[o]);
  }
  wet(x: number, z: number): boolean { return this.ground(x, z) < WATER - 0.15; }
  cell(x: number, z: number): number { return x < 0 || z < 0 || x >= W || z >= H ? -1 : Math.floor(z) * W + Math.floor(x); }
  houseAt(x: number, z: number): House | null { const c = this.cell(x, z); return c < 0 || this.house[c] < 0 ? null : this.houses[this.house[c]]; }

  /** Heights between which something solid is in a cell, two numbers each, for all that may touch a range. */
  private spans = new Float64Array(48);
  private sort = new Uint8Array(24);
  private layer = new Uint8Array(24);
  private gather(c: number, lo: number, hi: number, x: number, z: number, through: boolean | 'thin' = false): number {
    const b = this.base[c], s = this.spans;
    let n = 0;
    // This is asked for most of all, so it writes straight into its lists: a helper for it left more rubbish than the rest of the rules together.
    if (this.high[c] > 0 && (!through || (through === 'thin' && this.pieces[this.piece[c]]?.kind === 'cover'))) { s[0] = b - 9; s[1] = b + this.high[c]; this.sort[0] = 3; this.layer[0] = 0; n = 1; }
    const h = this.house[c];
    if (h < 0) return n;
    for (let l = Math.max(0, Math.floor((lo - b) / FLOOR) - 1), end = Math.min(LAYERS - 1, Math.floor((hi - b) / FLOOR)); l <= end; l++) {
      const k = this.kind[l][c], y = b + l * FLOOR;
      if (k === WALL) { s[n * 2] = y; s[n * 2 + 1] = y + FLOOR; this.sort[n] = 1; this.layer[n++] = l; }
      else if (k === WINDOW) {
        s[n * 2] = y; s[n * 2 + 1] = y + SILL; this.sort[n] = 1; this.layer[n++] = l;
        if (l < this.houses[h].floors) { s[n * 2] = y + FLOOR - THIN; s[n * 2 + 1] = y + FLOOR; this.sort[n] = 1; this.layer[n++] = l; }
      } else if (k === DOOR) { s[n * 2] = y + FLOOR - 0.4; s[n * 2 + 1] = y + FLOOR; this.sort[n] = 1; this.layer[n++] = l; }
      else if (k === STAIRS) { const t = y + this.ramp(this.houses[h], x, z); s[n * 2] = t - 0.3; s[n * 2 + 1] = t; this.sort[n] = 2; this.layer[n++] = l; }
      if (this.slab[l][c]) { s[n * 2] = y + FLOOR - THIN; s[n * 2 + 1] = y + FLOOR; this.sort[n] = 2; this.layer[n++] = l; }
    }
    return n;
  }
  /** How far up the stairs of a floor a place is. */
  private ramp(h: House, x: number, z: number): number {
    const at = h.stairs[0], up = h.up, along = (x - (at[0] + 0.5)) * up[0] + (z - (at[1] + 0.5)) * up[1] + 0.5;
    return (Math.max(0, Math.min(3, along)) / 3) * FLOOR;
  }

  /** The highest thing under a round foot that it can stand on. */
  floor(x: number, z: number, r: number, feet: number): number {
    let top = this.ground(x, z);
    for (let cz = Math.floor(z - r); cz <= Math.floor(z + r); cz++) for (let cx = Math.floor(x - r); cx <= Math.floor(x + r); cx++) {
      const c = this.cell(cx, cz);
      if (c < 0 || (this.high[c] <= 0 && this.house[c] < 0)) continue;
      const nx = Math.max(cx, Math.min(cx + 1, x)), nz = Math.max(cz, Math.min(cz + 1, z));
      if (hyp(x - nx, z - nz) >= r) continue;
      const mid = nx === x && nz === z;
      for (let n = this.gather(c, feet - 3, feet + STEP, x, z) - 1; n >= 0; n--) {
        const t = this.spans[n * 2 + 1];
        // Stairs carry only whoever is on them with the middle of the foot.
        if (t > top && t <= feet + STEP && (mid || this.kind[this.layer[n]][c] !== STAIRS || this.slab[this.layer[n]][c])) top = t;
      }
    }
    // Further down than three cells: whatever is there.
    if (top < feet - 3) { const c = this.cell(x, z); if (c >= 0) for (let n = this.gather(c, -20, feet, x, z) - 1; n >= 0; n--) { const t = this.spans[n * 2 + 1]; if (t > top && t <= feet + STEP) top = t; } }
    return top;
  }
  /** Whether something in a cell is in the way of a body between two heights. */
  solid(cx: number, cz: number, feet: number, head: number, x = cx + 0.5, z = cz + 0.5): boolean {
    const c = this.cell(cx, cz);
    if (c < 0) return true;
    for (let n = this.gather(c, feet, head, x, z) - 1; n >= 0; n--) if (this.spans[n * 2 + 1] > feet && this.spans[n * 2] < head) return true;
    return false;
  }
  /** Pushes a round body out of what is beside it. Says whether there was anything. */
  push(p: { x: number; z: number }, r: number, feet: number, tall: number, hit?: (cx: number, cz: number) => void): boolean {
    let any = false;
    for (let n = 0; n < 2; n++) for (let cz = Math.floor(p.z - r); cz <= Math.floor(p.z + r); cz++) for (let cx = Math.floor(p.x - r); cx <= Math.floor(p.x + r); cx++) {
      // Open ground is by far the most of it.
      const c = this.cell(cx, cz);
      if (c >= 0 && this.high[c] <= 0 && this.house[c] < 0) continue;
      const nx = Math.max(cx, Math.min(cx + 1, p.x)), nz = Math.max(cz, Math.min(cz + 1, p.z)), dx = p.x - nx, dz = p.z - nz, d = hyp(dx, dz);
      if (d >= r || !this.solid(cx, cz, feet + STEP, feet + tall, nx, nz)) continue;
      any = true;
      hit?.(cx, cz);
      if (d > 0) { p.x = nx + (dx / d) * r; p.z = nz + (dz / d) * r; continue; }
      // In the middle of it, such as after something fell there: out by the nearest side.
      const west = p.x - cx, east = cx + 1 - p.x, north = p.z - cz, least = Math.min(west, east, north, cz + 1 - p.z), k = west === least ? 0 : east === least ? 1 : north === least ? 2 : 3;
      if (this.solid(cx + (k === 0 ? -1 : k === 1 ? 1 : 0), cz + (k === 2 ? -1 : k === 3 ? 1 : 0), feet + STEP, feet + tall)) continue;
      if (k < 2) p.x = k ? cx + 1 + r : cx - r; else p.z = k === 3 ? cz + 1 + r : cz - r;
    }
    return any;
  }
  /** The lowest thing over a head, or Infinity. */
  over(x: number, z: number, r: number, head: number): number {
    let low = Infinity;
    for (let cz = Math.floor(z - r); cz <= Math.floor(z + r); cz++) for (let cx = Math.floor(x - r); cx <= Math.floor(x + r); cx++) {
      const c = this.cell(cx, cz);
      if (c < 0 || this.house[c] < 0) continue;
      for (let n = this.gather(c, head, head + 1, x, z) - 1; n >= 0; n--) if (this.spans[n * 2] >= head - 0.4 && this.spans[n * 2] < low) low = this.spans[n * 2];
    }
    return low;
  }

  /** How far a ray gets. Its direction has length 1. With `through`, what lies around does not stop it; if that is 'thin', what engineers build does. */
  cast(x: number, y: number, z: number, dx: number, dy: number, dz: number, max: number, through: boolean | 'thin' = false): number {
    let cx = Math.floor(x), cz = Math.floor(z), t = 0, f = y - this.ground(x, z);
    const sx = dx > 0 ? 1 : -1, sz = dz > 0 ? 1 : -1, ix = Math.abs(1 / dx), iz = Math.abs(1 / dz);
    let tx = dx === 0 ? Infinity : (dx > 0 ? cx + 1 - x : x - cx) * ix, tz = dz === 0 ? Infinity : (dz > 0 ? cz + 1 - z : z - cz) * iz;
    this.struck = null;
    if (f < 0) return 0;
    while (t < max) {
      const out = Math.min(tx, tz, max), y0 = y + dy * t, y1 = y + dy * out, g = y1 - this.ground(x + dx * out, z + dz * out), c = this.cell(cx, cz);
      let best = Infinity, at = -1;
      if (c >= 0 && (this.high[c] > 0 || this.house[c] >= 0)) {
        const mid = (t + out) / 2;
        for (let n = this.gather(c, Math.min(y0, y1), Math.max(y0, y1), x + dx * mid, z + dz * mid, through) - 1; n >= 0; n--) {
          const lo = this.spans[n * 2], hi = this.spans[n * 2 + 1], h = y0 >= lo && y0 < hi ? t : y0 >= hi && y1 < hi ? (hi - y) / dy : y0 < lo && y1 > lo ? (lo - y) / dy : Infinity;
          if (h < best) { best = h; at = n; }
        }
      }
      if (g < 0) { const h = t + (out - t) * (f / (f - g)); if (h < best) { this.struck = { cell: c, layer: 0, what: 'ground' }; return Math.max(0, h); } }
      if (at >= 0) { this.struck = { cell: c, layer: this.layer[at], what: this.sort[at] === 3 ? 'piece' : this.sort[at] === 1 ? 'wall' : 'slab' }; return Math.max(0, best); }
      f = g;
      t = out;
      if (tx < tz) { cx += sx; tx += ix; } else { cz += sz; tz += iz; }
    }
    return max;
  }
  clear(x: number, y: number, z: number, x2: number, y2: number, z2: number, through = false): boolean {
    const dx = x2 - x, dy = y2 - y, dz = z2 - z, d = hyp3(dx, dy, dz);
    return d < 1e-6 || this.cast(x, y, z, dx / d, dy / d, dz / d, d, through) >= d - 1e-6;
  }

  // ---- breaking ---------------------------------------------------------------------------------

  /** Something goes off. What is close loses most. */
  blast(x: number, y: number, z: number, r: number, power: number): void {
    for (let cz = Math.floor(z - r); cz <= Math.floor(z + r); cz++) for (let cx = Math.floor(x - r); cx <= Math.floor(x + r); cx++) {
      const c = this.cell(cx, cz), flat = hyp(cx + 0.5 - x, cz + 0.5 - z);
      if (c < 0 || flat > r + 0.3 || (this.house[c] < 0 && this.piece[c] < 0)) continue;
      const b = this.base[c];
      if (this.piece[c] >= 0) { const d = hyp(flat, Math.max(0, y - b - this.high[c])); if (d <= r) this.hurtPiece(this.piece[c], power * (1 - d / (r + 0.7))); }
      if (this.house[c] < 0) continue;
      for (let l = 0; l < LAYERS; l++) {
        const d = hyp(flat, Math.max(0, Math.abs(y - (b + (l + 0.5) * FLOOR)) - FLOOR / 2)), top = hyp(flat, y - (b + (l + 1) * FLOOR));
        if (d <= r) this.hurtWall(c, l, power * (1 - d / (r + 0.7)));
        if (this.slab[l][c] && top < r * 0.62 && power > 150) { this.slab[l][c] = 0; this.holes.push(l * W * H + c); this.mark(c, l + 0.9, 'wall', 0.6); }
      }
    }
    this.settle();
  }
  /** One blow at whatever was struck last, or at a cell. */
  chip(c: number, l: number, power: number): void { if (c < 0) return; if (this.piece[c] >= 0 && !l) this.hurtPiece(this.piece[c], power); if (this.house[c] >= 0) this.hurtWall(c, l, power); this.settle(); }
  /** A heavy car drives into a cell. */
  ram(cx: number, cz: number, y: number, power: number): void { const c = this.cell(cx, cz); if (c >= 0) this.chip(c, Math.max(0, Math.min(LAYERS - 1, Math.floor((y + 0.4 - this.base[c]) / FLOOR))), power); }

  private mark(c: number, l: number, what: Broken['what'], size: number): void { this.broken.push({ x: (c % W) + 0.5, y: this.base[c] + (l + 0.3) * FLOOR, z: Math.floor(c / W) + 0.5, what, size }); if (this.house[c] >= 0) this.dirty.add(this.house[c]); }
  private hurtWall(c: number, l: number, power: number): void {
    const k = this.kind[l][c];
    if (k === NONE) return;
    this.hits[l * W * H + c] = this.hp[l][c] = Math.max(0, this.hp[l][c] - power);
    if (this.hp[l][c] > 0) return;
    this.kind[l][c] = NONE;
    const h = this.houses[this.house[c]];
    if (k !== STAIRS) h.left[l]--;
    this.mark(c, l, 'wall', 1);
    if (!l) this.pave(c);
  }
  private hurtPiece(id: number, power: number): void {
    const p = this.pieces[id];
    if (p.gone) return;
    this.bits[id] = this.pieceHp[id] = Math.max(0, this.pieceHp[id] - power);
    if (this.pieceHp[id] > 0) return;
    this.lift(id);
    this.broken.push({ x: p.x + p.w / 2, y: this.base[p.z * W + p.x] + p.h / 2, z: p.z + p.d / 2, what: p.kind, size: Math.min(3, p.w * p.d) });
  }
  /** What lay there is gone. */
  private lift(id: number): void {
    const p = this.pieces[id];
    p.gone = true;
    this.dirtyPieces = true;
    for (let z = p.z; z < p.z + p.d; z++) for (let x = p.x; x < p.x + p.w; x++) { const c = z * W + x; if (this.piece[c] === id) { this.piece[c] = -1; this.high[c] = 0; this.pave(c); } }
  }
  /** What lies on a cell, if it is something that somebody built. */
  builtAt(c: number): Piece | null { const p = this.pieces[this.piece[c]]; return p?.kind === 'cover' ? p : null; }
  /** How much of a piece is left, as a share. */
  left(id: number): number { return this.pieces[id].gone ? 0 : this.pieceHp[id] / THINGS[this.pieces[id].kind].hp; }
  mendPiece(id: number, hp: number): void { this.bits[id] = this.pieceHp[id] = Math.min(THINGS[this.pieces[id].kind].hp, this.pieceHp[id] + hp); }
  tear(id: number): void { this.hurtPiece(id, Infinity); }
  /** Whether an engineer can build there: open and level, away from flags, houses and both starts, and not in a pond. */
  roomFor(r: Rect): boolean {
    let low = Infinity, high = -Infinity;
    for (let z = r.z - 1; z <= r.z + r.d; z++) for (let x = r.x - 1; x <= r.x + r.w; x++) {
      const c = this.cell(x, z), own = x >= r.x && z >= r.z && x < r.x + r.w && z < r.z + r.d;
      if (c < 0 || this.house[c] >= 0 || (own && this.high[c] > 0)) return false;
      if (own) for (const [a, b] of [[0, 0], [1, 1]]) { const y = this.ground(x + a, z + b); low = Math.min(low, y); high = Math.max(high, y); }
    }
    const mx = r.x + r.w / 2, mz = r.z + r.d / 2;
    return high - low < 0.9 && low > WATER && r.x > 1 && r.z > 1 && r.x + r.w < W - 1 && r.z + r.d < H - 1 && !HOME.some((h) => r.x < h.x + h.w && h.x < r.x + r.w && r.z < h.z + h.d && h.z < r.z + r.d) && !this.flags.some((f) => hyp(Math.max(0, Math.abs(f.x - mx) - r.w / 2), Math.max(0, Math.abs(f.z - mz) - r.d / 2)) < 1.2);
  }
  /** Puts up what an engineer built, and says which piece it is. */
  build(r: Rect): number {
    this.lay('cover', r.x, r.z, r.w, r.d);
    for (let z = r.z; z < r.z + r.d; z++) for (let x = r.x; x < r.x + r.w; x++) this.pave(z * W + x);
    this.dirtyPieces = true;
    return this.pieces.length - 1;
  }
  /** Floors that nothing carries any more come down, and all above them. */
  private settle(): void {
    for (const id of this.dirty) {
      const h = this.houses[id], from = h.left.findIndex((n, l) => l < h.floors && n < h.had[l] * CARRIES);
      if (from < 0) continue;
      const lots = new Rng(this.seed + id * 31 + from);
      for (let z = h.z; z < h.z + h.d; z++) for (let x = h.x; x < h.x + h.w; x++) {
        const c = z * W + x;
        for (let l = from; l < LAYERS; l++) { this.kind[l][c] = NONE; this.slab[l][c] = 0; }
        if (from || this.piece[c] >= 0) continue;
        if (lots.next() < 0.4) this.lay('rubble', x, z, 1, 1, 0.25 + lots.next() * 0.55);
        this.pave(c);
      }
      h.floors = from;
      for (let l = from; l < LAYERS; l++) h.left[l] = h.had[l] = 0;
      this.broken.push({ x: h.x + h.w / 2, y: h.base + from * FLOOR + 1, z: h.z + h.d / 2, what: 'house', size: Math.max(h.w, h.d) });
      this.fell.push({ house: h, from });
      this.dirtyPieces = true;
    }
  }

  /** Notes whether one can walk and drive over a cell. */
  private pave(c: number): void {
    const x = c % W, z = Math.floor(c / W), k = this.house[c] < 0 ? NONE : this.kind[0][c], shut = this.high[c] > 0 || k === WALL || k === WINDOW || k === STAIRS;
    this.walk.set(x, z, x < 1 || z < 1 || x >= W - 1 || z >= H - 1 ? Infinity : shut ? 1 : 0);
    // A car is as wide as three cells, and keeps out of houses.
    for (let j = Math.max(0, z - 2); j <= Math.min(H - 1, z + 2); j++) for (let i = Math.max(0, x - 2); i <= Math.min(W - 1, x + 2); i++) if (Math.abs(i - x) + Math.abs(j - z) < 4) this.lane(i, j);
  }
  private lane(x: number, z: number): void {
    let shut = x < 2 || z < 2 || x >= W - 2 || z >= H - 2;
    for (let j = z - 2; j <= z + 2 && !shut; j++) for (let i = x - 2; i <= x + 2 && !shut; i++) { const c = this.cell(i, j); if (c >= 0 && Math.abs(i - x) + Math.abs(j - z) < 4 && (this.house[c] >= 0 && this.kind[0][c] !== NONE || this.high[c] > 0.8)) shut = true; }
    this.drive.set(x, z, shut ? 1 : 0);
  }

  // ---- drawing by lot ---------------------------------------------------------------------------

  private make(rng: Rng): boolean {
    const { corners, house, piece, high, houses, pieces } = this;
    house.fill(-1); piece.fill(-1); high.fill(0); houses.length = pieces.length = this.pieceHp.length = 0;
    for (const a of [...this.kind, ...this.slab]) a.fill(0);
    this.walk.fill(0, 0, W, H, 0); this.drive.fill(0, 0, W, H, 0);

    // The points: about the same places every time, so that the way to each is of a fair length.
    const near = (x: number, z: number, r = 4): Point => [Math.round(x + rng.range(-r, r)), Math.round(z + rng.range(-r, r))];
    const [ax, az] = near(47, 26), [bx, bz] = near(46, 99);
    this.flags = [{ x: ax, z: az }, { x: bx, z: bz }, { x: W / 2, z: H / 2 }, { x: W - bx, z: H - bz }, { x: W - ax, z: H - az }];
    const twice = (r: Point[]): Point[][] => [r, r.map(([x, z]): Point => [W - x, H - z])];
    const bend = rng.range(-7, 7), low = rng.range(-5, 5);
    this.roads = [
      ...twice([[12, H / 2], [34, H / 2 + bend], [62, H / 2 - bend], [W / 2, H / 2]]),
      ...twice([[20, H / 2 + 1], [27, 46], [ax - 8, az + 12], [ax, az]]), ...twice([[20, H / 2 - 1], [27, 80], [bx - 7, bz - 12], [bx, bz]]),
      ...twice([[ax, az], [ax + 20, az - 7 + low], [W / 2, 19 + low], [W - bx - 14, H - bz - 5], [W - bx, H - bz]]),
      ...twice([[W / 2, H / 2], [W / 2 - 3, 40], [W / 2, 19 + low]]),
    ];
    this.hills(rng);

    // Houses: some around each point, the rest wherever there is room.
    const lots: (Rect & { floors: number })[] = [], turned = (r: Rect): Rect => ({ x: W - r.x - r.w, z: H - r.z - r.d, w: r.w, d: r.d });
    const apart = (a: Rect, b: Rect, gap: number): boolean => a.x + a.w + gap <= b.x || b.x + b.w + gap <= a.x || a.z + a.d + gap <= b.z || b.z + b.d + gap <= a.z;
    const free = (r: Rect, gap: number, road: number, flag: number): boolean => {
      if (r.x < 23 || r.z < 4 || r.z + r.d > H - 4 || r.x + r.w > W - 23) return false;
      if (!apart(r, turned(r), gap) || lots.some((o) => !apart(r, o, gap) || !apart(turned(r), o, gap))) return false;
      const mx = r.x + r.w / 2, mz = r.z + r.d / 2;
      if (this.flags.some((f) => hyp(Math.max(0, Math.abs(f.x - mx) - r.w / 2), Math.max(0, Math.abs(f.z - mz) - r.d / 2)) < flag)) return false;
      return this.roads.every((p) => p.every(([x, z], i) => !i || !crosses(r, p[i - 1], [x, z], road)));
    };
    const even = (v: number): number => Math.round(v / 2) * 2;
    const lot = (x: number, z: number, floors: number): boolean => {
      const long = rng.pick([8, 8, 10, 12]), short = rng.pick([6, 8, 8]), across = rng.next() < 0.5, w = across ? long : short, d = across ? short : long, r = { x: even(x - w / 2), z: even(z - d / 2), w, d };
      if (r.x + r.w / 2 > W / 2 + 6 || !free(r, 4, 3.2, 6.5)) return false;
      lots.push({ ...r, floors });
      return true;
    };
    // Of the first ones two are as high as can be.
    const floors = (): number => { const v = rng.next(); return lots.length < 2 ? FLOORS : v < 0.14 ? 1 : v < 0.42 ? 2 : v < 0.7 ? 3 : v < 0.87 ? 4 : 5; };
    for (const f of [this.flags[2], this.flags[0], this.flags[1]]) for (let n = 0, got = 0; n < 160 && got < 3; n++) { const a = rng.next() * 7, d = rng.range(11, 17); if (lot(f.x + Math.cos(a) * d, f.z + Math.sin(a) * d, floors())) got++; }
    for (let n = 0; n < 900 && lots.length < 21; n++) lot(rng.range(25, W / 2 + 4), rng.range(6, H - 6), floors());
    this.level(lots.flatMap((r) => [r, turned(r)]));
    for (let z = 0; z < H; z++) for (let x = 0; x < W; x++) this.base[z * W + x] = this.ground(x + 0.5, z + 0.5);
    for (const r of lots) { const flip = rng.next() < 0.5, side = rng.next() < 0.5, look = rng.int(1000), plan = rng.int(1e6); this.raise(r, flip, side, look, plan, false); this.raise({ ...turned(r), floors: r.floors }, flip, side, look, plan, true); }

    // What lies around: a little at each point, and more between.
    const put = (kind: Thing, x: number, z: number, w: number, d: number, road: number): boolean => {
      const r = { x, z, w, d }, o = turned(r);
      if (x < 21 || z < 2 || x + w > W - 21 || z + d > H - 2 || !apart(r, o, 1) || (road && this.roads.some((p) => p.some((q, i) => i > 0 && crosses(r, p[i - 1], q, road))))) return false;
      for (let j = z - 1; j <= z + d; j++) for (let i = x - 1; i <= x + w; i++) if (house[j * W + i] >= 0 || piece[j * W + i] >= 0) return false;
      if (this.wet(x, z) || this.flags.some((f) => hyp(f.x - x - w / 2, f.z - z - d / 2) < 1.8)) return false;
      this.lay(kind, x, z, w, d); this.lay(kind, o.x, o.z, w, d);
      return true;
    };
    const some = (): [Thing, number, number] => { const kind = rng.pick(['parcel', 'parcel', 'button', 'wall', 'banner'] as const), n = kind === 'wall' ? rng.pick([3, 4, 5]) : kind === 'banner' ? 4 : rng.pick([1, 2]); return rng.next() < 0.5 ? [kind, n, 1] : [kind, 1, n]; };
    for (const f of this.flags.slice(0, 3)) for (let n = 0, got = 0; n < 60 && got < (f === this.flags[2] ? 3 : 6); n++) { const a = rng.next() * 7, d = rng.range(2.2, 5.5), k = rng.pick(['parcel', 'button'] as const), long = rng.int(2) + 1; if (put(k, Math.round(f.x + Math.cos(a) * d), Math.round(f.z + Math.sin(a) * d), long, 1, 0)) got++; }
    for (let n = 0, got = 0; n < 700 && got < 62; n++) { const [k, w, d] = some(); if (put(k, Math.floor(rng.range(22, W / 2 + 2)), Math.floor(rng.range(3, H - 4)), w, d, 2.4)) got++; }
    for (let c = 0; c < W * H; c++) this.pave(c);
    this.broken = []; this.fell = []; this.dirty.clear();
    return this.whole();
  }

  /** Whether every point and every house can be reached from both starts, on foot, and every point by car. */
  private whole(): boolean {
    const { walk, drive } = this, starts = HOME.map((h) => Math.floor(h.z + h.d / 2) * W + Math.floor(h.x + h.w / 2));
    if (this.houses.length < 24) return false;
    const at = walk.way(12, H / 2 + 0.5);
    walk.work();
    const reach = (x: number, z: number): boolean => at.far[Math.floor(z) * W + Math.floor(x)] < 65535;
    if (!reach(starts[1] % W, H / 2) || !this.flags.every((f) => reach(f.x, f.z)) || !this.houses.every((h) => reach(...h.foot))) return false;
    const car = drive.way(this.flags[2].x, this.flags[2].z);
    drive.work();
    return starts.every((c) => car.far[c] < 65535) && this.flags.every((f) => car.far[f.z * W + f.x] < 65535);
  }

  private hills(rng: Rng): void {
    const waves = Array.from({ length: 7 }, () => ({ x: rng.range(-1, 1), z: rng.range(-1, 1), at: rng.next() * 7, big: rng.range(0.5, 1) })), { corners } = this;
    for (let j = 0; j < VZ; j++) for (let i = 0; i < VX; i++) {
      // Taken from the middle and made even, so that turning it around changes nothing.
      const x = i * MESH - W / 2, z = j * MESH - H / 2;
      let h = 0;
      for (const w of waves) h += w.big * Math.cos((x * w.x + z * w.z) * 0.13) * Math.cos((x * w.z - z * w.x) * 0.07 + 0);
      const rim = Math.max(0, Math.min(1, (W / 2 - 24 - Math.abs(x)) / 14));
      corners[j * VX + i] = Math.max(-2, (h * 1.45 + 0.6) * rim);
    }
    // Roads and points are never under water.
    const dry = (px: number, pz: number, r: number, least: number): void => { for (let j = 0; j < VZ; j++) for (let i = 0; i < VX; i++) { const d = hyp(i * MESH - px, j * MESH - pz); if (d < r) corners[j * VX + i] = Math.max(corners[j * VX + i], least); } };
    for (const p of this.roads) p.forEach(([x, z], i) => { if (!i) return; const [a, b] = p[i - 1], n = Math.ceil(hyp(x - a, z - b) / 2); for (let k = 0; k <= n; k++) dry(a + ((x - a) * k) / n, b + ((z - b) * k) / n, 4, -0.5); });
  }
  /** Levels the ground under houses and points and makes the slopes between them gentle. */
  private level(lots: Rect[]): void {
    const { corners } = this, fixed = new Uint8Array(corners.length);
    const flat = [...this.flags.map((f): Rect => ({ x: f.x - 6, z: f.z - 6, w: 12, d: 12 })), ...lots.map((r): Rect => ({ x: r.x - 1, z: r.z - 1, w: r.w + 2, d: r.d + 2 }))].map((r) => {
      const all: number[] = [];
      for (let j = Math.max(0, Math.floor(r.z / MESH)); j <= Math.min(VZ - 1, Math.ceil((r.z + r.d) / MESH)); j++) for (let i = Math.max(0, Math.floor(r.x / MESH)); i <= Math.min(VX - 1, Math.ceil((r.x + r.w) / MESH)); i++) all.push(j * VX + i);
      return { r, all, h: Math.max(-0.4, all.reduce((a, c) => a + corners[c], 0) / all.length) };
    });
    // Neighbours are about as high, or there would be cliffs between them. The changes are gathered first, so that both halves stay the same.
    for (let n = 0; n < 80; n++) {
      const by = flat.map((a) => { let v = 0, k = 0; for (const b of flat) { const gap = hyp(Math.max(0, a.r.x - b.r.x - b.r.w, b.r.x - a.r.x - a.r.w), Math.max(0, a.r.z - b.r.z - b.r.d, b.r.z - a.r.z - a.r.d)), most = Math.max(0, gap - 2) * 0.3, d = b.h - a.h; if (Math.abs(d) > most) { v += (d - Math.sign(d) * most) / 2; k++; } } return k ? v / k : 0; });
      flat.forEach((a, i) => { a.h += by[i]; });
    }
    for (const a of flat) for (const c of a.all) { corners[c] = a.h; fixed[c] = 1; }
    for (let n = 0; n < 40; n++) {
      const was = corners.slice();
      for (let j = 0; j < VZ; j++) for (let i = 0; i < VX; i++) {
        const c = j * VX + i;
        if (fixed[c]) continue;
        let lo = -Infinity, hi = Infinity, sum = 0, k = 0;
        for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (i + a >= 0 && j + b >= 0 && i + a < VX && j + b < VZ) { const v = was[(j + b) * VX + i + a]; lo = Math.max(lo, v - 0.8); hi = Math.min(hi, v + 0.8); sum += v; k++; }
        corners[c] = lo > hi ? sum / k : Math.max(lo, Math.min(hi, was[c]));
      }
    }
  }

  private lay(kind: Thing, x: number, z: number, w: number, d: number, h = THINGS[kind].h): void {
    const id = this.pieces.length;
    this.pieces.push({ id, kind, x, z, w, d, h });
    this.pieceHp.push(THINGS[kind].hp);
    for (let j = z; j < z + d; j++) for (let i = x; i < x + w; i++) { this.piece[j * W + i] = id; this.high[j * W + i] = h; }
  }

  /** Builds a house. `u` goes along its longer side, where the stairs are, `v` across. */
  private raise(r: Rect & { floors: number }, flip: boolean, side: boolean, look: number, plan: number, turned: boolean): void {
    const id = this.houses.length, rng = new Rng(plan), along = r.w >= r.d, U = along ? r.w : r.d, V = along ? r.d : r.w;
    const at = (u: number, v: number): Point => {
      if (flip !== turned) u = U - 1 - u;
      if (side !== turned) v = V - 1 - v;
      return along ? [r.x + u, r.z + v] : [r.x + v, r.z + u];
    };
    const cell = (u: number, v: number): number => { const [x, z] = at(u, v); return z * W + x; }, mid = (u: number, v: number): Point => { const [x, z] = at(u, v); return [x + 0.5, z + 0.5]; };
    const base = this.base[r.z * W + r.x], h: House = { ...{ x: r.x, z: r.z, w: r.w, d: r.d }, id, floors: r.floors, base, look, stairs: [at(2, 1), at(3, 1), at(4, 1)], up: [0, 0], foot: mid(1, 1), head: mid(5, 1), headBeside: mid(5, 2), footBeside: mid(1, 2), had: Array(LAYERS).fill(0), left: [] };
    h.up = [h.stairs[1][0] - h.stairs[0][0], h.stairs[1][1] - h.stairs[0][1]];
    const set = (c: number, l: number, k: number): void => { this.kind[l][c] = k; this.hp[l][c] = TOUGH[k]; };
    for (let v = 0; v < V; v++) for (let u = 0; u < U; u++) { const c = cell(u, v); this.house[c] = id; this.base[c] = base; }
    // Ways in: two of three sides at least, never behind the stairs.
    const wide = rng.int(U - 5) + 2, doors = new Set<number>([cell(wide, V - 1), cell(wide + 1, V - 1)]);
    const more = rng.int(3);
    if (more !== 1) { const v = V > 6 ? 3 + rng.int(V - 6) : 3; doors.add(cell(0, v)); doors.add(cell(0, v + 1)); }
    if (more !== 0) { const v = V > 6 ? 3 + rng.int(V - 6) : 3; doors.add(cell(U - 1, v)); doors.add(cell(U - 1, v + 1)); }
    const beat = 2 + rng.int(2), from = rng.int(2);
    for (let l = 0; l <= r.floors; l++) for (let v = 0; v < V; v++) for (let u = 0; u < U; u++) {
      const c = cell(u, v), edge = !u || !v || u === U - 1 || v === V - 1, corner = (!u || u === U - 1) && (!v || v === V - 1), n = !v || v === V - 1 ? u : v;
      if (edge) {
        // The roof has a rim to duck behind.
        const k = l === r.floors ? WINDOW : corner ? WALL : !l && doors.has(c) ? DOOR : (n + from) % beat ? WINDOW : WALL;
        set(c, l, k);
        h.had[l]++;
      }
      if (l === r.floors) continue;
      const flight = v === 1 && u >= 2 && u <= 4;
      if (flight) set(c, l, STAIRS); else this.slab[l][c] = 1;
    }
    h.left = [...h.had];
    this.houses.push(h);
  }
}

/** Whether a piece of road comes closer to a rectangle than `gap`. */
function crosses(r: Rect, [x, z]: Point, [x2, z2]: Point, gap: number): boolean {
  const n = Math.ceil(hyp(x2 - x, z2 - z));
  for (let i = 0; i <= n; i++) {
    const px = x + ((x2 - x) * i) / n, pz = z + ((z2 - z) * i) / n;
    if (px > r.x - gap && px < r.x + r.w + gap && pz > r.z - gap && pz < r.z + r.d + gap) return true;
  }
  return false;
}
export const inside = (r: Rect, x: number, z: number): boolean => x >= r.x && z >= r.z && x < r.x + r.w && z < r.z + r.d;
