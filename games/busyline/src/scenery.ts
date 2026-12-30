// What stands and lies on the ground of "占线", as the engine draws it: hills with their ponds, houses
// one can look into, and what lies around. A house is built anew when something of it breaks, or when
// one looks from above and its upper floors would hide what matters.
import { Atlas, Shapes, Sheet, Side, Spot, Stage } from '../../../shared/engine/solid';
import { LOOKS, ROOFS, canvas, front, ground, roof, side } from './paint';
import { DOOR, FLOOR, FLOORS, H, House, MESH, NONE, STAIRS, SILL, THIN, W, WALL, WATER, WINDOW, World } from './world';

const LONG = [6, 8, 10, 12], KINDS = 2, INNER = ['#efe9dc', '#e2e8dd', '#e8dfe8', '#ece2d2'], BOARDS = ['#b99a72', '#a88b68'], LID = '#d5d2c6';
/** Colours of what is lying around, from above. */
const TOPS = { parcel: '#e3ad72', button: '#a585f5', wall: '#dfe4ee', banner: '#6f8a94', rubble: '#b3aea3', cover: '#ffd21f' };

export class Scenery {
  private atlas = new Atlas(4096, 4096, false, 3);
  private spots = new Map<string, Spot>();
  private land: Sheet | null = null;
  private sea: Sheet;
  private beyond: Sheet;
  private rim: Shapes;
  private things: Shapes;
  private houses: Shapes[] = [];
  /** How many floors of each are shown, and how many of them have their ceiling. */
  private shown: number[] = [];
  /** How many floors each had when it was last looked at. */
  private tall: number[] = [];
  private world!: World;
  /** Upright things are drawn lower from above, so that they hide less. */
  private k = 1;

  /**
   * Shadows of the whole map are drawn anew all at once, which takes longer than the rest of a picture. In a fight some
   * wall loses a piece every second, so that has to wait until it is worth it: a floor that came down, or many pieces.
   */
  private shades: () => void;
  private stale = { n: 0, since: 0, last: 0, fell: false };

  constructor(private stage: Stage, private small: boolean) {
    this.shades = stage.shadowsChanged.bind(stage);
    stage.shadowsChanged = () => { this.stale.n++; };
    let seed = 7;
    const rnd = (): number => (seed = (seed * 16807) % 2147483647) / 2147483647, add = (key: string, make: () => HTMLCanvasElement): void => { this.spots.set(key, this.atlas.add(make())); };
    // Every size there can be, once and for all matches. The highest first, so that rows are filled well.
    for (let f = FLOORS; f > 0; f--) for (const len of LONG) for (let v = 0; v < KINDS; v++) add(`${len}/${f}/${v}`, () => front(len, f * FLOOR, LOOKS[(v * 3 + len / 2 + f * 2) % LOOKS.length], rnd));
    for (const kind of ['wall', 'banner', 'parcel', 'button', 'cover'] as const) for (const len of kind === 'cover' ? [1, 3] : kind === 'wall' ? [1, 3, 4, 5] : kind === 'banner' ? [1, 4] : [1, 2]) add(`${kind}${len}`, () => side(kind, len, { wall: 2.3, banner: 2, parcel: 0.7, button: 0.6, cover: 0.85 }[kind]));
    ROOFS.forEach((c, i) => add(`roof${i}`, () => roof(8, 8, c)));
    this.sea = new Sheet(stage, canvas(8, 8, (g) => { g.fillStyle = '#4fb3ad'; g.fillRect(0, 0, 8, 8); }), W, H);
    this.beyond = new Sheet(stage, canvas(8, 8, (g) => { g.fillStyle = '#c3d3b0'; g.fillRect(0, 0, 8, 8); }), W + 240, H + 240);
    this.rim = new Shapes(stage, this.atlas);
    this.things = new Shapes(stage, this.atlas);
    const side_ = '#6b7690', lid = '#8c96ad';
    this.rim.box(0, 0, 0, W, 1.6, 1, side_, null, side_, null, lid);
    this.rim.box(0, 0, H - 1, W, 1.6, 1, side_, null, side_, null, lid);
    this.rim.box(0, 0, 1, 1, 1.6, H - 2, null, side_, null, side_, lid);
    this.rim.box(W - 1, 0, 1, 1, 1.6, H - 2, null, side_, null, side_, lid);
    this.rim.weld();
    stage.ready(this.atlas);
  }

  /** Another match has another ground. */
  load(world: World): void {
    this.world = world;
    this.land?.dispose();
    this.land = new Sheet(this.stage, ground(this.small ? 11 : 20, world), W, H, true, [W / MESH, H / MESH]);
    for (const h of this.houses) h.dispose();
    this.houses = world.houses.map(() => new Shapes(this.stage, this.atlas));
    this.shown = world.houses.map((h) => h.floors);
    this.first = [...this.shown];
    this.tall = [...this.shown];
    world.houses.forEach((_, i) => this.build(i));
    this.scatter();
    this.stretch(this.k);
  }
  stretch(k: number): void {
    this.k = k;
    this.land?.at(W / 2, 0, H / 2);
    this.land?.drape((x, z) => this.world.ground(x, z) * k);
    this.sea.at(W / 2, WATER * k, H / 2);
    this.beyond.at(W / 2, (WATER - 0.8) * k, H / 2);
    for (const s of [this.rim, this.things, ...this.houses]) s.stretch(k);
    this.stale = { n: 0, since: 0, last: this.stale.last, fell: false };
    this.shades();
  }

  /** Follows what broke, a few houses for each picture. With `cut`, says how many floors of a house may be seen. */
  follow(cut: ((h: House) => number) | null, clock: number): void {
    const { world } = this;
    if (world.dirtyPieces) { world.dirtyPieces = false; this.scatter(); }
    let n = 0;
    world.houses.forEach((h, i) => {
      const show = cut ? Math.min(h.floors, cut(h)) : h.floors;
      if (show === this.shown[i] && !world.dirty.has(i)) return;
      // One a picture, or two that fall together would be felt.
      if (++n > (cut ? 3 : 1)) return;
      if (world.dirty.has(i) && h.floors < this.tall[i]) { this.tall[i] = h.floors; this.stale.fell = true; }
      world.dirty.delete(i);
      this.shown[i] = show;
      this.build(i);
    });
    const { stale } = this;
    if (!stale.n) return;
    stale.since ||= clock;
    if (clock - stale.last < 1 || !(stale.fell || (stale.n >= 24 && clock - stale.since > 3) || clock - stale.since > 12)) return;
    this.stale = { n: 0, since: 0, last: clock, fell: false };
    this.shades();
  }

  private scatter(): void {
    const { things: s, world } = this;
    s.clear();
    for (const c of world.pieces) {
      if (c.gone) continue;
      const y = world.base[c.z * W + c.x], long = Math.max(c.w, c.d), top = TOPS[c.kind];
      let low = y;
      for (const [a, b] of [[0, 0], [c.w, 0], [0, c.d], [c.w, c.d]]) low = Math.min(low, world.ground(c.x + a, c.z + b));
      if (c.kind === 'rubble') {
        // A few broken bits of wall instead of a neat box.
        const a = ((c.id * 37) % 10) / 40, b = ((c.id * 53) % 10) / 40;
        s.box(c.x + a, y - 0.1, c.z + b, 0.7, c.h, 0.65, '#a39d91', '#96907f', '#a39d91', '#96907f', top);
        s.box(c.x + 0.45 - b, y - 0.1, c.z + 0.1 + a, 0.5, c.h * 0.6, 0.75, '#c2bcae', '#aaa496', '#c2bcae', '#aaa496', '#cdc8bb');
        continue;
      }
      const face = (len: number): Side => this.spots.get(`${c.kind}${len}`) ?? this.spots.get(`${c.kind}${long}`)!;
      s.box(c.x, y, c.z, c.w, c.h, c.d, face(c.w), face(c.d), face(c.w), face(c.d), top);
      // On a slope there is something under it.
      if (low < y - 0.02) s.box(c.x, low - 0.1, c.z, c.w, y - low + 0.1, c.d, '#8f97a8', '#8f97a8', '#8f97a8', '#8f97a8', null);
    }
    s.weld();
  }

  private build(i: number): void {
    const { world: w } = this, h = w.houses[i], s = this.houses[i], show = this.shown[i], b = h.base;
    s.clear();
    const first = this.first[i], X = h.x + h.w, Z = h.z + h.d, inner = INNER[h.look % INNER.length];
    const kind = (l: number, x: number, z: number): number => (x < h.x || z < h.z || x >= X || z >= Z ? NONE : w.kind[l][z * W + x]);
    // A part of the picture of a whole side.
    const cut = (spot: Spot, len: number, from: number, y0: number, y1: number): Spot => { const u = (spot.r - spot.l) / len, v = (spot.b - spot.t) / (first * FLOOR); return { l: spot.l + u * from, r: spot.l + u * (from + 1), b: spot.b - v * y0, t: spot.b - v * y1 }; };
    const facade = (len: number, n: number): Spot => this.spots.get(`${len}/${first}/${(h.look + n) % KINDS}`)!;
    const wide = facade(h.w, 0), deep = facade(h.d, 1);
    for (let l = 0; l <= Math.min(show, h.floors); l++) {
      const y = b + l * FLOOR, attic = l === h.floors;
      // Cut open, one sees the floor and walls of the highest shown one but nothing above it.
      if (l === show && show < h.floors) break;
      for (let z = h.z; z < Z; z++) for (let x = h.x; x < X; x++) {
        const k = w.kind[l][z * W + x];
        if (k === STAIRS) { this.steps(s, h, x, z, y); continue; }
        if (k === NONE) continue;
        const parts: [number, number][] = k === WALL ? [[0, FLOOR]] : k === WINDOW ? (attic ? [[0, SILL]] : [[0, SILL], [FLOOR - THIN, FLOOR]]) : k === DOOR ? [[FLOOR - 0.4, FLOOR]] : [];
        for (const [y0, y1] of parts) {
          // A side shows if what is next to it leaves it open.
          const open = (dx: number, dz: number): boolean => { const o = kind(l, x + dx, z + dz); return o !== WALL && (o !== k || k === NONE); };
          const at = (len: Spot, n: number, from: number): Side => (attic ? '#8a93a8' : cut(len, n, from, l * FLOOR + y0, l * FLOOR + y1));
          s.box(x, y + y0, z, 1, y1 - y0, 1,
            open(0, 1) ? (z === Z - 1 ? at(wide, h.w, x - h.x) : inner) : null,
            open(1, 0) ? (x === X - 1 ? at(deep, h.d, Z - 1 - z) : inner) : null,
            open(0, -1) ? (z === h.z ? at(wide, h.w, X - 1 - x) : inner) : null,
            open(-1, 0) ? (x === h.x ? at(deep, h.d, z - h.z) : inner) : null,
            y1 < FLOOR || l + 1 >= Math.min(show, h.floors) ? (attic ? '#c9d0de' : l + 1 === show && show < h.floors && y1 === FLOOR ? '#5d6880' : '#d9d3c5') : null);
          if (y0 > 0) s.face([x, y + y0, z], [x + 1, y + y0, z], [x + 1, y + y0, z + 1], [x, y + y0, z + 1], [0, -1, 0], LID);
        }
      }
      if (attic) break;
      // Ceilings, in rows. The last one shown is left out when the house is cut open.
      if (l === show - 1 && show < h.floors) continue;
      const over = y + FLOOR, last = l === h.floors - 1;
      for (let z = h.z; z < Z; z++) for (let x = h.x; x < X;) {
        if (!w.slab[l][z * W + x]) { x++; continue; }
        let to = x;
        while (to < X && w.slab[l][z * W + to]) to++;
        const roofed = this.spots.get(`roof${h.look % 4}`)!, u = (roofed.r - roofed.l) / h.w, v = (roofed.b - roofed.t) / h.d;
        const top: Side = last ? { l: roofed.l + u * (x - h.x), r: roofed.l + u * (to - h.x), t: roofed.t + v * (z - h.z), b: roofed.t + v * (z - h.z + 1) } : BOARDS[(z + l) % 2];
        s.box(x, over - THIN, z, to - x, THIN, 1, w.slab[l][(z + 1) * W + x] ? null : LID, LID, w.slab[l][(z - 1) * W + x] ? null : LID, LID, top);
        s.face([x, over - THIN, z], [to, over - THIN, z], [to, over - THIN, z + 1], [x, over - THIN, z + 1], [0, -1, 0], LID);
        x = to;
      }
    }
    // The boards of the lowest floor.
    s.box(h.x, b - 0.6, h.z, h.w, 0.61, h.d, '#8f97a8', '#8f97a8', '#8f97a8', '#8f97a8', '#a99a80');
    s.weld();
    s.stretch(this.k);
  }
  /** How many floors each had at first, because its pictures are for that height. */
  private first: number[] = [];

  /** The flight in one cell: four steps. */
  private steps(s: Shapes, h: House, x: number, z: number, y: number): void {
    const n = h.stairs.findIndex(([a, b]) => a === x && b === z), [ux, uz] = h.up;
    for (let i = 0; i < 4; i++) {
      const top = y + ((n * 4 + i + 1) / 12) * FLOOR, t = 0.25, a = i * t, px = ux > 0 ? x + a : ux < 0 ? x + 1 - a - t : x, pz = uz > 0 ? z + a : uz < 0 ? z + 1 - a - t : z;
      s.box(px, top - 0.3, pz, ux ? t : 1, 0.3, uz ? t : 1, '#8d7350', '#9b8059', '#8d7350', '#9b8059', '#c9a877');
    }
    s.face([x, y + (n / 3) * FLOOR - 0.1, z], [x + 1, y + (n / 3) * FLOOR - 0.1, z], [x + 1, y + (n / 3) * FLOOR - 0.1, z + 1], [x, y + (n / 3) * FLOOR - 0.1, z + 1], [0, -1, 0], '#7d6646');
  }
}
