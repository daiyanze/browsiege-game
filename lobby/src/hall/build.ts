// Everything in the hall that stands still: walls, terrace, fountain, and at each place what its game is about.
// Boxes and round pieces only, welded together, so that the whole room is drawn in a few goes.
import { Atlas, Shapes, type Spot, type Stage } from '../../../shared/engine/solid';
import * as art from './art';
import type { Area } from './art';
import { icon } from '../wear/dress';
import { MADE, piecesOf, type Made, type Piece } from './made';
import { ATRIUM, D, DECOR, END, LEVELS, MID, MIDZ, PILLARS, PLACES, RAIL, RAILS, RINGS, ROOM, STAIRS, VACANT, W, block as solid, brink, flat, lift, rim, spun, upright, type DecorKind, type Place, type Turn } from './plan';

const { shade } = art;
export interface Sign { name: string; paint: string; ink: string; cover: HTMLImageElement | null }
/** What has its name over it, as a shop. What one plays has it on the floor in front of it. */
const SHOPS = new Set(['spring', 'gifts', 'bank', 'bar', 'mirror', 'scores', 'till', 'snack']);
export const onFloor = (of: string): boolean => !SHOPS.has(of) && of !== 'exit' && !of.startsWith('sofa');
const nameOf = (id: string, q: Sign): HTMLCanvasElement => (onFloor(id) ? art.inlay(q.name, q.paint) : art.nameSign(q.name, q.paint, q.ink));
type V = [number, number, number];
/** How what is being built is turned and how large it is, around a spot on the floor. */
interface Spin { x: number; y: number; z: number; turn: Turn; k: number }
const FLAT: Spin = { x: 0, y: 0, z: 0, turn: 0, k: 1 };
/** Remembers its faces, for the shadow that they throw. */
class Solids extends Shapes {
  /** By what they are part of: one path of all of them takes a second to fill. */
  readonly faces: number[][][][] = [];
  override face(a: number[], b: number[], c: number[], d: number[], normal: number[], side: string | Spot): void {
    this.faces.at(-1)!.push([a, b, c, d].map(([x, y, z]) => this.outside(x, y, z)));
    // Round things that get wider or narrower are lit as if they went straight up. All else here is level or upright.
    const flat = Math.hypot(normal[0], normal[2]);
    super.face(a, b, c, d, flat > 1e-6 ? [normal[0] / flat, 0, normal[2] / flat] : normal, side);
  }
  /** Turns and sizes all that `build` adds around a spot. It is still told where things are in the whole room. */
  spun({ x, y, z, turn, k }: Spin, build: () => void): void { if (!turn && k === 1) build(); else this.group({ x, y, z, yaw: (-turn * Math.PI) / 2, size: k }, () => this.group({ x: -x, y: -y, z: -z }, build)); }
}

/** From where the light comes. */
export const SUN: V = [-13, 30, 17];
type Block = [x: number, z: number, w: number, d: number, top?: number];
/** Something that stands there by itself: what it is and where, what it is made of, and what of it is in the way or lit. */
interface Part { key: string; lit: Solids; lamp: Solids; blocks: Block[]; bulbs: V[]; area: Area }

/** Where something and its shadow and rug are on the floor. A rug, with the light on it, goes `rug` to all sides. */
function reach(o: Solids, { x, z }: Spin, rug: number): Area {
  const a = rug ? [x - rug, z - rug, x + rug, z + rug] : [Infinity, Infinity, -Infinity, -Infinity], [sx, sy, sz] = SUN;
  for (const faces of o.faces) for (const f of faces) for (const [u, y, v] of f) for (const up of [0, Math.max(0, y)]) { const [m, n] = [u - (sx / sy) * up, v - (sz / sy) * up]; a[0] = Math.min(a[0], m); a[1] = Math.min(a[1], n); a[2] = Math.max(a[2], m); a[3] = Math.max(a[3], n); }
  return [a[0], a[1], a[2] - a[0], a[3] - a[1]];
}

export class Room {
  readonly signs: Atlas;
  readonly pics = {} as Record<string, Spot>;
  /** What stands in the gift shop, and how wide it is for its height. */
  readonly wares: Record<string, number> = {};
  readonly names: Record<string, Spot> = {};
  private lit!: Solids;
  /** What shines by itself. */
  private lamp!: Solids;
  /** What it is all made of. Only the edit version has more than the house: there what has not changed is used again. */
  private parts = new Map<string, Part>();
  private part!: Part;
  private spin = FLAT;
  /** Where little lights run along the signs. */
  readonly bulbs: [...V, part: string][] = [];
  private now = '';
  bulb(x: number, y: number, z: number): void { const { spin } = this; if (spin !== FLAT) [x, z] = spun(spin, x - spin.x, z - spin.z); this.bulbs.push([x, y, z, this.now]); this.part.bulbs.push([x, y, z]); }
  /** The part that is shown somewhere else than it was built, and how far from there. */
  moved: { id: string; by: V } | null = null;

  constructor(private stage: Stage, signs: Record<string, Sign>, scores: HTMLCanvasElement, private loose = false) {
    const s = (this.signs = new Atlas(2048, 3072, false, 8)), all: [HTMLCanvasElement, (at: Spot) => void][] = [], put = (c: HTMLCanvasElement, f: (at: Spot) => void): void => { all.push([c, f]); };
    for (const [id, q] of Object.entries(signs)) {
      put(nameOf(id, q), (at) => { this.names[id] = at; });
    }
    const add = (n: string, c: HTMLCanvasElement) => put(c, (at) => { this.pics[n] = at; });
    for (let i = 0; i < 4; i++) add(`popup${i}`, art.popup(i));
    for (const [n, k, c] of [['ctrl', 'Ctrl', '#4b3a63'], ['c', 'C', '#fffdf5'], ['v', 'V', '#fffdf5'], ['z', 'Z', '#e8483f'], ['del', 'DEL', '#e8483f'], ['up', '↑', '#fffdf5']]) add(n, art.key(k, c));
    for (const [n, k, t] of [['h10', '10', 0], ['d10', '10', 2], ['sa', 'A', 1], ['hk', 'K', 0], ['cq', 'Q', 3], ['dj', 'J', 2], ['h2', '2', 0], ['s2', '2', 1]] as [string, string, number][]) add(n, art.card(k, t));
    for (const n of ['cookie', 'seven', 'bell']) add(`reel-${n}`, art.reel(n));
    for (const n of WARES) { const c = icon(n); add(`ware-${n}`, art.canvas(c.width * 6, c.height * 6, (g) => { g.fillStyle = '#fff0d0'; g.fillRect(0, 0, c.width * 6, c.height * 6); g.imageSmoothingEnabled = false; g.drawImage(c, 0, 0, c.width * 6, c.height * 6); })); this.wares[n] = c.width / c.height; }
    add('back', art.cardBack('#c2304a')); add('cross', art.cross());
    add('field0', art.pinfield('#1f6470', '#2b7d88', '#e8483f')); add('field1', art.pinfield('#6b3f8f', '#7f52a6', '#ffb21f'));
    add('river', art.river()); add('squares', art.squares('#f3f1ff', '#7a70c8')); add('lines', art.lines('#e6dcc0', '#8f8768', 11));
    for (const [n, t, c] of [['m0', '帥', '#c4301c'], ['m1', '將', '#1c2b33'], ['m2', '炮', '#c4301c'], ['m3', '馬', '#1c2b33'], ['m4', '車', '#c4301c'], ['m5', '卒', '#1c2b33']]) add(n, art.mark(t, c, '#fff0cf'));
    for (const [n, t, c] of [['j0', '中', '#d1283a'], ['j1', '發', '#0c7358'], ['j2', '東', '#1f3fb5']]) add(n, art.mark(t, c, '#fffdf6'));
    for (let i = 0; i < 5; i++) { add(`tab${i}`, art.tab(i)); add(`gem${i}`, art.gem(i)); }
    add('404', art.words('404', 180, 80, 70, '#fff', '#2f9e77')); add('title', art.words('BROWSIEGE', 900, 170, 170, '#ffe9c7', '#552330'));
    add('scores', scores); add('wheel', art.wheel(256));
    add('coin', art.coin()); add('cookie', art.cookie());
    add('tel', art.words('…', 90, 60, 80, '#fff', '#c2303c'));
    // The highest first, or there is not room for all.
    for (const [c, f] of all.sort((a, b) => b[0].height - a[0].height)) f(s.add(c));
    this.raise();
  }
  /** Builds everything where plan.ts says that it is, and says where the floor looks different now. */
  raise(): Area[] {
    const old = [...this.parts.values()], fresh: Part[] = [];
    this.parts.clear(); this.bulbs.length = 0; this.moved = null;
    const make = (id: string, like: unknown, spin: Spin, build: () => void, rug = 0): void => {
      const key = JSON.stringify([like, spin]), i = this.loose ? old.findIndex((p) => p.key === key) : -1, first = this.parts.get('house');
      if (i >= 0) { // It stands there already.
        const p = old.splice(i, 1)[0]; this.parts.set(id, p); p.lit.at(0, 0, 0); p.lamp.at(0, 0, 0);
        for (const b of p.blocks) solid(...b); for (const [x, y, z] of p.bulbs) this.bulbs.push([x, y, z, id]);
        return;
      }
      const p = (this.part = !this.loose && first ? first : { key, lit: new Solids(this.stage, this.signs, false), lamp: new Solids(this.stage, this.signs, false, { lit: false }), blocks: [], bulbs: [], area: [0, 0, 0, 0] });
      this.parts.set(id, p); this.now = id; this.lit = p.lit; this.lamp = p.lamp;
      this.spin = spin; p.lit.faces.push([]); p.lamp.faces.push([]);
      p.lit.spun(spin, () => p.lamp.spun(spin, build));
      if (this.loose) { p.lit.weld(); p.lamp.weld(); p.area = reach(p.lit, spin, rug); fresh.push(p); }
    };
    make('house', [W, D, MIDZ, ROOM], FLAT, () => (ROOM ? this.four() : this.shell()));
    if (ATRIUM.r) make('fountain', 'fountain', { ...FLAT, x: ATRIUM.x, z: ATRIUM.z }, () => this.fountain(ATRIUM.x, 0, ATRIUM.z), ATRIUM.r + 9.5);
    PILLARS.forEach(({ x, z }, i) => make(`pillar${i}`, ['pillar', x, z], FLAT, () => this.pillar(x, z)));
    for (const p of [...PLACES, ...VACANT]) make(p.id, p.of, { x: p.x, y: lift(p.x, p.z), z: p.z, turn: p.turn, k: 1 }, () => { const q = upright(p); if (p.of === 'gifts') this.sign(q); if (p.of === 'spring') this.fountain(q.x, lift(q.x, q.z), q.z); PROPS[p.of]?.(this.at(q)); }, Math.max(p.w, p.d) * 0.8);
    DECOR.forEach(({ kind, x, z, turn, k }, i) => make(`decor${i}`, kind, { x, y: lift(x, z), z, turn, k }, () => { const k = this.at({ id: '', of: kind, x, z, w: 1, d: 1, turn: 0, at: [x, z] }), own = MADE.get(kind); if (own) fromParts(k, own); else NICE[kind](k); }));
    if (!this.loose) { this.lit.weld(); this.lamp.weld(); }
    for (const p of old) { p.lit.dispose(); p.lamp.dispose(); }
    return [...old, ...fresh].map((p) => p.area);
  }
  /** Shows a part this far from where it was built. */
  drag(id: string, x: number, y: number, z: number): void { this.moved = { id, by: [x, y, z] }; const p = this.parts.get(id); p?.lit.at(x, y, z); p?.lamp.at(x, y, z); }
  /** In another language. */
  say(signs: Record<string, Sign>): void {
    for (const [id, q] of Object.entries(signs)) this.signs.swap(this.names[id], nameOf(id, q));
  }

  /**
   * The shadow of everything on the floor, as a picture of `px` to the unit. Nothing here moves and the light stays, so it is
   * painted on the floor once, and the graphics card has none to look up: that was a third of its work.
   */
  shadow(px: number, [left, top, wide, deep]: Area = [0, 0, W, D]): HTMLCanvasElement {
    const [sx, sy, sz] = SUN, near = ({ area: [x, z, w, d] }: Part) => !this.loose || (x < left + wide && x + w > left && z < top + deep && z + d > top);
    const all = [...new Set([...this.parts.values()].filter(near).map((p) => p.lit))].flatMap((o) => o.faces);
    return art.canvas(wide * px, deep * px, (g) => {
      g.translate(-left * px, -top * px);
      for (const n of ROOM ? [0] as const : [0, 1, 2] as const) {
        const floor = LEVELS[n]; g.save(); g.scale(px, px); g.beginPath(); art.region(g, n); g.clip('evenodd'); g.scale(1 / px, 1 / px); g.fillStyle = '#c3c3d2';
        for (const faces of all) { g.beginPath(); for (const f of faces) {
          if (f.every((p) => p[1] <= floor + 0.02)) continue;
          const at = f.map(([x, y, w]) => { const up = Math.max(0, y - floor); return [(x - (sx / sy) * up) * px, (w - (sz / sy) * up) * px]; });
          if (this.loose && (at.every(([x]) => x < left * px) || at.every(([x]) => x > (left + wide) * px) || at.every(([, y]) => y < top * px) || at.every(([, y]) => y > (top + deep) * px))) continue;
          // All of them turn the same way, or two that overlap would leave a hole.
          let turn = 0; at.forEach(([x, y], i) => { const [u, v] = at[(i + 1) % 4]; turn += x * v - u * y; });
          if (Math.abs(turn) < 0.5) continue;
          if (turn < 0) at.reverse();
          at.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.closePath();
        }
        g.fill(); }
        g.restore();
      }
    });
  }

  /** What the scoreboard shows now. */
  score(pic: HTMLCanvasElement): void { this.signs.swap(this.pics.scores, pic); }

  // ---- pieces, by the middle of where they stand ----
  box(c: string, x: number, y: number, z: number, w: number, h: number, d: number, top: string | Spot = shade(c, 0.14), front: string | Spot = c): void {
    this.lit.block(x, y + h / 2, z, w, h, d, c, { south: front, top, bottom: null });
  }
  /** Shines, seen from the front and the sides. */
  neon(c: string, x: number, y: number, z: number, w: number, h: number, d: number): void { this.lamp.block(x, y + h / 2, z, w, h, d, c, { north: null, bottom: null }); }
  /** A picture that stands and looks at whoever comes. */
  show(s: Spot, x: number, y: number, z: number, w: number, h: number, shines = true): void {
    (shines ? this.lamp : this.lit).face([x - w / 2, y, z], [x + w / 2, y, z], [x + w / 2, y + h, z], [x - w / 2, y + h, z], [0, 0, 1], s);
  }
  /** The same, seen from behind. */
  back(s: Spot, x: number, y: number, z: number, w: number, h: number): void { this.lamp.face([x + w / 2, y, z], [x - w / 2, y, z], [x - w / 2, y + h, z], [x + w / 2, y + h, z], [0, 0, -1], s); }
  /** One that lies, turned a little. */
  lay(s: Spot, x: number, y: number, z: number, w: number, d: number, a = 0): void {
    const [c, n] = [Math.cos(a), Math.sin(a)], q = (u: number, v: number): V => [x + u * c + v * n, y, z - u * n + v * c];
    this.lit.face(q(-w / 2, d / 2), q(w / 2, d / 2), q(w / 2, -d / 2), q(-w / 2, -d / 2), [0, 1, 0], s);
  }
  /** One that lies and rises towards the back: `y` is how high its middle is, `up` how much higher its far end is than the near one. */
  slope(s: Spot, x: number, y: number, z: number, w: number, d: number, up: number): void {
    const n = Math.hypot(up, d), [a, b] = [y - up / 2, y + up / 2];
    this.lit.face([x - w / 2, a, z + d / 2], [x + w / 2, a, z + d / 2], [x + w / 2, b, z - d / 2], [x - w / 2, b, z - d / 2], [0, d / n, up / n], s);
  }
  /** Round, and narrower or wider at the top with `r2`. `long` stretches it from left to right. */
  tube(c: string, x: number, y: number, z: number, r: number, h: number, r2 = r, top = shade(c, 0.14), long = 0, n = 18): void {
    this.lit.tube([x, y, z], [x, y + h, z], r, c, { tip: r2, start: null, end: top, long, sides: n });
  }
  get turned(): boolean { return this.spin.turn > 0; }
  /** Something is in the way there. */
  block(x: number, z: number, w: number, d: number, top?: number): void {
    const { spin } = this;
    const put = (...b: Block): void => { solid(...b); if (this.loose) this.part.blocks.push(b); };
    if (spin === FLAT) return put(x, z, w, d, top);
    const [u, v] = spun(spin, (x - spin.x) * spin.k, (z - spin.z) * spin.k);
    put(u, v, (spin.turn & 1 ? d : w) * spin.k, (spin.turn & 1 ? w : d) * spin.k, top === undefined ? top : spin.y + (top - spin.y) * spin.k);
  }
  plant(x: number, z: number, k = 1): void {
    const y = lift(x, z);
    this.tube('#93424a', x, y, z, 0.32 * k, 0.55 * k, 0.42 * k, '#4b2a22');
    for (let i = 0; i < 9; i++) { const a = i * 2.4, r = (0.12 + (i % 3) * 0.16) * k; this.box(['#3f8a5a', '#56a46a', '#2f6f4d'][i % 3], x + Math.cos(a) * r, y + (0.6 + (8 - i) * 0.12) * k, z + Math.sin(a) * r, 0.36 * k, 0.3 * k, 0.36 * k); }
    this.block(x, z, 0.7 * k, 0.7 * k);
  }
  /** Something else there, as part of this. */
  with(kind: DecorKind, x: number, z: number): void { NICE[kind](this.at({ id: '', of: kind, x, z, w: 1, d: 1, turn: 0, at: [x, z] })); }
  /** With a rope to the next one. */
  posts(list: [number, number][]): void {
    list.forEach(([x, z], i) => {
      const y = lift(x, z);
      this.tube('#e0a94e', x, y, z, 0.2, 0.08); this.tube('#e0a94e', x, y + 0.08, z, 0.06, 0.95, 0.06, '#ffe09a', 0, 8);
      this.block(x, z, 0.3, 0.3, y + 1.03);
      const n = list[i + 1];
      if (!n) return;
      for (let k = 0; k < 6; k++) { const t = (k + 0.5) / 6, sag = 0.9 - Math.sin(t * Math.PI) * 0.28; this.box('#b52f3a', x + (n[0] - x) * t, y + sag, z + (n[1] - z) * t, Math.abs(n[0] - x) / 6 + 0.08, 0.1, Math.abs(n[1] - z) / 6 + 0.08); }
    });
  }

  // ---- the house ----
  private shell(): void {
    const dark = '#3a1420', gold = '#e3b04f', bright = '#ffd98a', stone = '#efe2cb', [, , top] = LEVELS, H = 7.4;
    const { lit, lamp } = this;
    /** Upright along a way, seen from the middle of the hall. */
    const rise = (way: [number, number][], y0: number, y1: number, c: string | ((i: number) => string), shines = false): void => way.forEach((b, i) => {
      if (!i) return; const a = way[i - 1], [dx, dz] = [b[0] - a[0], b[1] - a[1]], l = Math.hypot(dx, dz);
      (shines ? lamp : lit).face([b[0], y0, b[1]], [a[0], y0, a[1]], [a[0], y1, a[1]], [b[0], y1, b[1]], [dz / l, 0, -dx / l], typeof c === 'string' ? c : c(i));
    });
    /** Lies along a way, from so far inside of it to so far outside. */
    const strip = (way: [number, number][], y: number, from: number, to: number, c: string): void => way.forEach((b, i) => {
      if (!i) return; const a = way[i - 1], n = (k: number): [number, number] => { const p = way[Math.max(0, k - 1)], q = way[Math.min(way.length - 1, k + 1)], l = Math.hypot(q[0] - p[0], q[1] - p[1]); return [-(q[1] - p[1]) / l, (q[0] - p[0]) / l]; }, [m, o] = [n(i - 1), n(i)], at = (p: [number, number], d: [number, number], r: number): V => [p[0] + d[0] * r, y, p[1] + d[1] * r];
      lit.face(at(b, o, from), at(a, m, from), at(a, m, to), at(b, o, to), [0, 1, 0], c);
    });
    // What lies on a floor is this much higher. With less, a phone cannot tell which of the two is above, and they flicker.
    const LIP = 0.025;
    // The gallery: a low wall of dark panels up to it, a light under its edge, and an edge of gold.
    {
      const n = 0, way = rim(n), [y0, y1] = [LEVELS[0], LEVELS[1]];
      rise(way, y0, y1, (i) => (i % 4 ? '#5a1d2e' : '#70283a')); rise(rim(n, 1.2, -0.06), y1 - 0.62, y1 - 0.48, '#ffdf9a', true); rise(rim(n, 1.2, -0.1), y1 - 0.3, y1 + LIP, bright); rise(rim(n, 1.2, -0.04), y0, y0 + 0.22, gold); strip(way, y1 + LIP, -0.1, 0.55, gold);
      // Its near ends, which one sees from the door.
      for (const s of [-1, 1]) {
        const a = MID + s * RINGS[n].x, b = MID + s * RINGS[2].x, [l, r] = [Math.min(a, b), Math.max(a, b)], z = MIDZ + END, m = (l + r) / 2;
        lit.face([l, 0, z], [r, 0, z], [r, y1, z], [l, y1, z], [0, 0, 1], '#5a1d2e');
        for (let i = 0; i < 10; i++) this.box('#70283a', l + ((i + 0.5) / 10) * (r - l), 0.28, z, (r - l) / 10 - 0.5, y1 - 0.95, 0.08);
        this.box(gold, m, y1 - 0.24, z, r - l + 0.2, 0.25 + LIP * 1.5, 0.3, bright); this.neon('#ffdf9a', m, y1 - 0.5, z + 0.03, r - l, 0.12, 0.06); this.box(gold, m, 0, z, r - l, 0.2, 0.16, bright);
      }
    }
    // The rails: a bar of gold on thin posts, with one of stone now and then.
    for (const { y, way } of RAILS) {
      let gone = 0, n = 0;
      way.forEach((b, i) => {
        if (!i) return; const a = way[i - 1], dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz);
        const [nx, nz] = [(-dz / l) * 0.13, (dx / l) * 0.13], at = (p: [number, number], k: number, h: number): V => [p[0] + nx * k, h, p[1] + nz * k];
        lit.face(at(b, -1, y + RAIL), at(a, -1, y + RAIL), at(a, 1, y + RAIL), at(b, 1, y + RAIL), [0, 1, 0], bright);
        for (const k of [-1, 1]) lit.face(...(k < 0 ? [at(b, k, y + RAIL - 0.13), at(a, k, y + RAIL - 0.13), at(a, k, y + RAIL), at(b, k, y + RAIL)] : [at(a, k, y + RAIL - 0.13), at(b, k, y + RAIL - 0.13), at(b, k, y + RAIL), at(a, k, y + RAIL)]) as [V, V, V, V], [(nx / 0.13) * k, 0, (nz / 0.13) * k], gold);
        for (; gone < l; gone += 0.85) { const t = gone / l, big = n++ % 6 === 0; this.box(big ? stone : '#c9963f', a[0] + dx * t, y, a[1] + dz * t, big ? 0.34 : 0.1, big ? RAIL + 0.18 : RAIL - 0.12, big ? 0.34 : 0.1, bright); }
        gone -= l;
      });
    }
    // The stairs, all with a red runner, a light in every step and a wall of stone to both sides.
    for (const s of STAIRS) {
      const n = Math.round((s.high - s.low) / 0.29), m = s.x + s.w / 2, wide = s.w > 8;
      for (let i = 0; i < n; i++) {
        const h = ((s.high - s.low) * (n - i)) / (n + 1), d = s.d / n, z = s.z + d * (i + 0.5);
        this.box('#d8c39c', m, s.low, z, s.w, h, d + 0.01, '#f5ead6'); this.box(gold, m, s.low + h - 0.05, z + d / 2, s.w, 0.06, 0.05, bright); if (wide) this.neon('#ffdf9a', m, s.low + h - 0.17, z + d / 2 + 0.01, s.w - 0.6, 0.05, 0.03);
        this.box('#a3223a', m, s.low + h, z, s.w - (wide ? 4 : 2), 0.02, d, i % 2 ? '#b72c44' : '#a8283f', '#a3223a');
        for (const x of [s.x, s.x + s.w]) this.box(stone, x, s.low, z, 0.36, h + 0.55, d + 0.01, gold);
      }
      for (const x of [s.x, s.x + s.w]) { this.box(stone, x, s.low, s.z + s.d + 0.1, 0.6, 1.25, 0.6, bright); this.neon('#fff3cf', x, s.low + 1.25, s.z + s.d + 0.1, 0.42, 0.42, 0.42); }
    }
    // The far wall, with lights between pillars of stone, and above it the night.
    const wall = rim(2); rise(wall, top, top + H, (i) => (i % 4 < 2 ? '#7a2136' : '#862a40')); rise(rim(2, 1.2, -0.08), top, top + 0.9, dark); rise(rim(2, 1.2, -0.1), top + 0.84, top + 0.96, bright); rise(rim(2, 1.2, -0.1), top + H - 0.5, top + H, bright); rise(rim(2, 1.2, -0.14), top + H - 0.9, top + H - 0.72, '#ffe2a4', true); strip(wall, top + H, -0.1, 1.1, gold);
    const row = rim(2, 0.5, -0.5), all = row.length - 1, N = 26;
    for (let k = 0; k <= N; k++) {
      const [x, z] = row[Math.round((k / N) * all)]; this.tube(stone, x, top, z, 0.52, H - 0.5, 0.47, stone, 0, 12); this.tube(gold, x, top, z, 0.74, 0.45, 0.64, bright, 0, 12); this.tube(gold, x, top + H - 0.9, z, 0.52, 0.55, 0.85, bright, 0, 12);
      if (k === N) break; const [u, v] = row[Math.round(((k + 0.5) / N) * all)]; this.neon('#ffd58a', u, top + 2.9, v, 0.5, 1.5, 0.3); this.neon('#fff3cf', u, top + 3.15, v + 0.1, 0.3, 1, 0.3);
    }
    // The near side is cut low, so that one sees in.
    const front: [number, number][] = [], R = RINGS[2].x; for (let i = 0; i <= 64; i++) { const c = Math.cos((i / 64) * Math.PI), u = Math.sign(c) * Math.sqrt(Math.abs(c)) * R; front.push([MID + u, MIDZ + brink(u)]); }
    front.forEach((b, i) => {
      if (!i) return; const a = front[i - 1], dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz), n: V = [-dz / l, 0, dx / l], low = Math.abs((a[0] + b[0]) / 2 - MID) < 2.6, y = low ? 0.02 : 0.5;
      lit.face([b[0], -1.6, b[1]], [a[0], -1.6, a[1]], [a[0], y, a[1]], [b[0], y, b[1]], [-n[0], 0, -n[2]], dark);
      if (low) return; const o = (p: [number, number], k: number, h: number): V => [p[0] + n[0] * k, h, p[1] + n[2] * k];
      lit.face(o(b, 0, y), o(a, 0, y), o(a, 0.5, y), o(b, 0.5, y), [0, 1, 0], gold); lit.face(o(a, 0.5, 0), o(b, 0.5, 0), o(b, 0.5, y), o(a, 0.5, y), n, dark);
    });
    this.box('#a3223a', MID, -0.6, D + 0.2, 5, 0.58, 1.8);
    // The name of the house, on both sides of the wheel.
    for (const s of [-1, 1]) {
      const x = MID + s * 24, z = MIDZ - RINGS[2].z + 4.3, y = top + 4.3;
      this.box(gold, x, y, z, 9.4, 2, 0.5, bright); this.box(dark, x, y + 0.16, z + 0.24, 9, 1.68, 0.08); this.show(this.pics.title, x, y + 0.28, z + 0.3, 7.4, 1.4);
      for (let i = 0; i <= 24; i++) for (const h of [y + 0.08, y + 1.92]) this.bulb(x + (i / 24 - 0.5) * 9.2, h, z + 0.3);
    }
  }

  /** A shop: a wall behind and one on each side, with lamps and wainscot, and a low one towards the street with the door in it. */
  private four(): void {
    const dark = '#3a1420', gold = '#e3b04f', bright = '#ffd98a', stone = '#efe2cb', H = 5.6, Z = D - 0.6, { lit, lamp } = this;
    const wall = (a: [number, number], b: [number, number], n: V): void => {
      const put = (y0: number, y1: number, c: string, out = 0, shines = false): void => { const [u, v] = [n[0] * out, n[2] * out]; (shines ? lamp : lit).face([a[0] + u, y0, a[1] + v], [b[0] + u, y0, b[1] + v], [b[0] + u, y1, b[1] + v], [a[0] + u, y1, a[1] + v], n, c); };
      const l = Math.hypot(b[0] - a[0], b[1] - a[1]), N = Math.max(4, Math.round(l / 1.6)), at = (t: number): [number, number] => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
      for (let i = 0; i < N; i++) { const [p, q] = [at(i / N), at((i + 1) / N)]; lit.face([p[0], 0, p[1]], [q[0], 0, q[1]], [q[0], H, q[1]], [p[0], H, p[1]], n, i % 2 ? '#862a40' : '#7a2136'); }
      put(0, 0.9, dark, 0.05); put(0.84, 0.98, bright, 0.07); put(H - 0.42, H, bright, 0.07); put(H - 0.72, H - 0.58, '#ffe2a4', 0.1, true);
      const M = Math.max(2, Math.round(l / 6.2)); for (let i = 0; i < M; i++) { const [x, z] = at((i + 0.5) / M); this.neon('#ffd58a', x + n[0] * 0.15, 2.7, z + n[2] * 0.15, n[0] ? 0.3 : 0.5, 1.2, n[0] ? 0.5 : 0.3); }
    };
    wall([0, 0], [W, 0], [0, 0, 1]); wall([0, Z], [0, 0], [1, 0, 0]); wall([W, 0], [W, Z], [-1, 0, 0]);
    // On top of them, and the pillars in the corners.
    this.box(dark, W / 2, H - 0.02, -0.35, W + 1.4, 0.1, 0.7, gold); for (const x of [-0.35, W + 0.35]) this.box(dark, x, H - 0.02, Z / 2, 0.7, 0.1, Z, gold);
    for (const x of [0.15, W - 0.15]) { this.tube(stone, x, 0, 0.15, 0.5, H, 0.46, stone, 0, 12); this.tube(gold, x, 0, 0.15, 0.68, 0.4, 0.6, bright, 0, 12); this.tube(gold, x, H - 0.5, 0.15, 0.5, 0.5, 0.76, bright, 0, 12); }
    // Low towards the street, so that one sees in.
    for (const s of [-1, 1]) { const a = MID + s * 2.7, b = MID + s * (W / 2 + 0.7), m = (a + b) / 2, w = Math.abs(b - a); this.box(dark, m, -1.6, Z + 0.25, w, 2.1, 0.5, gold); }
    this.box('#a3223a', MID, -0.55, Z + 0.9, 5, 0.53, 1.8);
  }

  /** Water from bowl to bowl. What sprays is in hall.ts. */
  private fountain(x: number, y: number, z: number): void {
    const stone = '#efe2cb', gold = '#e3b04f', bright = '#ffd98a';
    this.tube(stone, x, y, z, 3.6, 0.55, 3.6, stone, 0, 36); this.tube(gold, x, y + 0.46, z, 3.68, 0.14, 3.68, bright, 0, 36); this.tube('#3f9fc4', x, y + 0.55, z, 3.25, 0.08, 3.25, '#6cc6e4', 0, 36);
    this.tube(stone, x, y + 0.55, z, 1.5, 0.85, 1.1, bright, 0, 24); this.tube(gold, x, y + 1.34, z, 2, 0.16, 2.14, bright, 0, 28); this.tube('#3f9fc4', x, y + 1.4, z, 1.9, 0.13, 1.96, '#8adcf2', 0, 28);
    this.tube(stone, x, y + 1.5, z, 0.55, 1.1, 0.4, bright, 0, 16); this.tube(gold, x, y + 2.55, z, 0.8, 0.2, 0.95, bright, 0, 20); this.tube('#3f9fc4', x, y + 2.62, z, 0.8, 0.14, 0.84, '#a8e8f8', 0, 20);
    for (const [w, d] of [[7.1, 2.6], [2.6, 7.1], [6.2, 4.4], [4.4, 6.2]]) this.block(x, z, w, d, 0.6); this.block(x, z, 2.8, 2.8);
  }

  private pillar(cx: number, cz: number): void {
    const gold = '#e3b04f', bright = '#ffd98a', stone = '#efe2cb';
    this.box('#3a1420', cx, 0, cz, 1.5, 0.3, 1.5, gold); this.box(gold, cx, 0.3, cz, 1.25, 0.2, 1.25, bright); this.tube(stone, cx, 0.5, cz, 0.52, 4.9, 0.46, stone, 0, 14);
    this.tube(gold, cx, 1.5, cz, 0.56, 0.12, 0.56, bright, 0, 14); this.tube(gold, cx, 4.5, cz, 0.54, 0.14, 0.54, bright, 0, 14);
    this.tube(gold, cx, 5.3, cz, 0.5, 0.5, 0.85, bright, 0, 14); this.neon('#fff3cf', cx, 5.8, cz, 1.1, 0.35, 1.1); this.box(gold, cx, 6.15, cz, 1.4, 0.16, 1.4, bright);
    this.block(cx, cz, 1.4, 1.4);
  }
  /** The name of the shop over its shelves. */
  private sign(p: Place): void {
    const y = lift(p.x, p.z), z = p.z - p.d / 2 + 0.35, w = 7.4, h = w * 0.1857, low = y + 2.95;
    for (const s of [-1, 1]) this.box('#e3b04f', p.x + s * (w / 2 - 0.4), y, z, 0.24, low - y, 0.24, '#ffd98a');
    this.box('#e3b04f', p.x, low - 0.12, z, w + 0.3, h + 0.24, 0.3, '#ffd98a'); this.show(this.names.gifts, p.x, low, z + 0.16, w, h);
    for (let i = 0; i <= 18; i++) this.bulb(p.x + (i / 18 - 0.5) * (w + 0.1), low + h + 0.2, z + 0.1);
  }
  /** The pieces again, counted from the middle of a place. */
  private at(p: Place): Kit {
    const y = lift(p.x, p.z), R = this;
    return {
      R, p, y,
      box: (c, x, h, z, w, t, d, top, front) => R.box(c, p.x + x, y + h, p.z + z, w, t, d, top, front),
      tube: (c, x, h, z, r, t, r2, top, long, n) => R.tube(c, p.x + x, y + h, p.z + z, r, t, r2, top, long, n),
      neon: (c, x, h, z, w, t, d) => R.neon(c, p.x + x, y + h, p.z + z, w, t, d),
      show: (s, x, h, z, w, t, shines) => R.show(R.pics[s], p.x + x, y + h, p.z + z, w, t, shines),
      lay: (s, x, h, z, w, d, a) => R.lay(R.pics[s], p.x + x, y + h, p.z + z, w, d, a),
      block: (x, z, w, d, h) => R.block(p.x + x, p.z + z, w, d, h === undefined ? h : y + h),
    };
  }
}
interface Kit {
  R: Room; p: Place; y: number;
  box(c: string, x: number, h: number, z: number, w: number, t: number, d: number, top?: string | Spot, front?: string | Spot): void;
  tube(c: string, x: number, h: number, z: number, r: number, t: number, r2?: number, top?: string, long?: number, n?: number): void;
  neon(c: string, x: number, h: number, z: number, w: number, t: number, d: number): void;
  show(s: string, x: number, h: number, z: number, w: number, t: number, shines?: boolean): void;
  lay(s: string, x: number, h: number, z: number, w: number, d: number, a?: number): void;
  /** `h` is how high it is, for those who jump. Without it nobody gets over it. */
  block(x: number, z: number, w: number, d: number, h?: number): void;
}
/** The middle of the wheel, from the middle of its place, and how large it is. */
export const WHEEL = { r: 4.6, y: 6.3, z: -1.7 };
const HEART = [' xx xx ', 'xooxxxx', 'xoxxxxx', ' xxxxx ', '  xxx  ', '   x   '];

function chair(k: Kit, x: number, z: number, side: 'n' | 's' | 'e' | 'w', c = '#b52f3a'): void {
  k.box('#5a2f24', x, 0, z, 0.62, 0.42, 0.62); k.box(c, x, 0.42, z, 0.7, 0.12, 0.7);
  const [dx, dz] = { n: [0, -0.33], s: [0, 0.33], e: [0.33, 0], w: [-0.33, 0] }[side];
  k.box('#5a2f24', x + dx, 0.5, z + dz, dx ? 0.12 : 0.74, 0.62, dz ? 0.12 : 0.74, '#e0a94e');
  k.block(x, z, 0.72, 0.72, 0.54);
}
/** A box with a ribbon round it. */
const present = (k: Kit, x: number, h: number, z: number, s: number, c: string, band: string): void => {
  k.box(c, x, h, z, s, s * 0.8, s); k.box(band, x, h, z, s * 0.2, s * 0.82, s + 0.03); k.box(band, x, h, z, s + 0.03, s * 0.82, s * 0.2);
  for (const d of [-1, 1]) k.box(band, x + d * s * 0.17, h + s * 0.82, z, s * 0.26, s * 0.2, s * 0.16);
};
const WARES = ['wizard', 'cap', 'crown', 'crumb', 'rocket', 'balloon', 'cloud', 'soap', 'propeller', 'folder', 'party', 'topper'];
const chips = (k: Kit, x: number, h: number, z: number, n: number, c: string): void => { for (let i = 0; i < n; i++) k.tube(i % 2 ? '#c98a4a' : c, x, h + i * 0.07, z, 0.13, 0.065, 0.13, '#e3b072'); };
const crate = (k: Kit, x: number, z: number, s: number, h = 0): void => { k.box('#c07f45', x, h, z, s, s, s, '#e0a96a'); k.box('#8a5228', x, h + 0.01, z, s * 0.22, s, s + 0.03, '#a86a38'); };

/** What each game is about, as something to stand in front of. */
const PROPS: Record<string, (k: Kit) => void> = {
  siege(k) {
    for (const s of [-1, 1]) { k.tube('#e9dcc0', s * 1.9, 0, -0.6, 0.62, 2.1); k.tube('#c94a3a', s * 1.9, 2.1, -0.6, 0.85, 0.95, 0.04); for (const h of [0.8, 1.4]) k.box('#35203a', s * 1.9, h, -0.02, 0.2, 0.32, 0.12); }
    k.box('#d8c8a4', 0, 0, -0.7, 3.2, 1.2, 0.5); for (let i = -3; i <= 3; i++) if (i % 2) k.box('#e9dcc0', i * 0.45, 1.2, -0.7, 0.42, 0.28, 0.5);
    k.box('#5a2f24', 0, 0, -0.42, 0.9, 0.85, 0.12); k.neon('#ffc46b', 0, 0.87, -0.4, 1, 0.07, 0.14);
    k.lay('popup1', -0.9, 0.03, 1, 0.8, 0.6, 0.4); k.block(0, -0.6, 2.6, 1.3, 1.48); for (const s of [-1, 1]) k.block(s * 1.95, -0.6, 1.3, 1.3);
    for (const [x, z] of [[-0.6, 0.9], [0.9, 0.7]]) { k.box('#1b1420', x, 0, z, 0.55, 0.45, 0.4); k.box('#fffdf5', x, 0.06, z + 0.03, 0.46, 0.3, 0.4, '#e8483f'); k.block(x, z, 0.55, 0.4, 0.45); }
  },
  climb(k) {
    // Ever higher, up the wall.
    const C = ['#ffd447', '#fffdf5', '#e8483f', '#4f9cff', '#fffdf5', '#2f9e77', '#ffd447'];
    C.forEach((c, i) => { const x = [3, 1.9, 3.1, 2.1, 3.2, 2.2, 3][i]; k.box(c, x, 0.35 + i * 0.72, -1.4 + (i % 2) * 0.12, 1.25, 0.24, 0.7); });
    k.box('#7a8aa8', 2.6, 0, -1.85, 2.5, 5.6, 0.2, '#ffe9c7'); k.box('#5b3b60', 3.7, 5.5, -1.8, 0.09, 1.2, 0.09); k.box('#e8483f', 3.3, 6.2, -1.8, 0.75, 0.45, 0.05);
    k.block(2.6, -1.4, 2.5, 1); k.tube('#4f9cff', -1.9, 0, -0.8, 0.95, 0.3, 0.85, '#8cc0ff'); k.block(-1.9, -0.8, 1.7, 1.5, 0.3);
  },
  escape(k) {
    k.box('#35203a', 2.1, 0, -1.3, 1.6, 2.5, 0.35); k.box('#2f9e77', 2.1, 0, -1.1, 1.2, 2, 0.05); k.box('#ffe9c7', 2.5, 0.9, -1.05, 0.12, 0.12, 0.1); k.show('404', 2.1, 2.05, -1.05, 1.3, 0.42);
    for (const [x, z, s, h] of [[-2, -0.6, 0.95, 0], [-1, -0.7, 0.85, 0], [-1.6, -0.65, 0.75, 0.93], [0.1, -0.5, 0.7, 0]]) crate(k, x, z, s, h);
    k.block(-1.5, -0.6, 2, 1, 0.93); k.block(-1.6, -0.65, 0.75, 0.75, 1.68); k.block(0, -0.6, 0.9, 1, 0.7); k.block(2.1, -1.2, 1.6, 0.6);
    for (const x of [-2.4, -0.5]) { k.box('#1b1420', x, 0, -1.6, 0.8, 0.95 + x * -0.12, 0.3); k.box('#b9e84d', x, 0.2, -1.58, 0.7, 0.7 + x * -0.12, 0.32, '#587f22'); for (const s of [-0.16, 0.16]) k.box('#e8483f', x + s, 0.55 + x * -0.1, -1.4, 0.12, 0.12, 0.04); }
    k.tube('#d9553f', 2.7, 0, 1.2, 0.3, 0.75, 0.05); k.block(2.7, 1.2, 0.5, 0.5, 0.75);
  },
  brawl(k) {
    k.box('#24406f', 0, 0, -0.5, 5, 0.5, 1.5, '#5d86c9'); k.box('#fffdf5', 0, 0.5, 0.2, 5, 0.06, 0.1);
    for (const [x, h] of [[-1.5, 1.35], [1.5, 1.35], [0, 2.1]]) { k.box('#fffdf5', x, h, -0.7, 1.3, 0.16, 0.8); k.box('#4f9cff', x, h - 0.09, -0.7, 1.3, 0.09, 0.8); k.block(x, -0.7, 1.3, 0.8, h + 0.16); }
    k.block(0, -0.5, 5, 1.5, 0.5);
  },
  tide(k) {
    // One seat in the middle of it all.
    k.box('#5a2f4a', 0, 0, 0.1, 1.5, 0.42, 1.2, '#e86a9a'); k.box('#c2406f', 0, 0.42, -0.45, 1.6, 0.8, 0.35); for (const s of [-1, 1]) k.box('#c2406f', s * 0.78, 0.2, 0, 0.3, 0.55, 1.2);
    k.block(0, 0, 1.8, 1.3, 0.75);
    k.box('#35203a', -2.2, 0, -0.8, 0.9, 1.1, 0.7, '#e86a9a'); k.show('popup0', -2.2, 0.35, -0.44, 0.8, 0.6); k.box('#35203a', 2.2, 0, -0.8, 0.9, 1.1, 0.7, '#e86a9a'); k.show('popup3', 2.2, 0.35, -0.44, 0.8, 0.6);
    k.block(-2.2, -0.8, 0.9, 0.7, 1.1); k.block(2.2, -0.8, 0.9, 0.7, 1.1);
  },
  combo(k) {
    const P = k.R.pics;
    for (const [n, c, x, h, w] of [['ctrl', '#33264a', -2, 1.15, 1.7], ['c', '#cfc4ae', -0.4, 0.8, 1.2], ['v', '#cfc4ae', 0.95, 1.1, 1.2], ['z', '#a52a2a', 2.3, 0.7, 1.2]] as [string, string, number, number, number][]) { k.box(c, x, 0, -0.8, w, h, 1.2, P[n], c); k.neon('#7fe0c8', x, 0.05, -0.18, w * 0.9, 0.06, 0.03); k.block(x, -0.8, w + 0.05, 1.2, h); }
    k.box('#33264a', -1.6, 0, 0.9, 0.9, 0.3, 0.9, P.up, '#cfc4ae'); k.block(-1.6, 0.9, 0.9, 0.9, 0.3);
  },
  fighter(k) {
    k.box('#35203a', 0, 0, -0.3, 5.4, 0.6, 3.1, '#e6dcf2'); k.box('#c2303c', 0, 0.12, 1.26, 5.4, 0.16, 0.03);
    k.lay('del', 0, 0.62, -0.3, 1.3, 1.3);
    for (const x of [-2.55, 2.55]) for (const z of [-1.7, 1.1]) k.box(x < 0 ? '#2f7de1' : '#e8483f', x, 0.6, z, 0.22, 1.25, 0.22, '#ffe9c7');
    for (const [h, c] of [[0.95, '#e8483f'], [1.3, '#fffdf5'], [1.65, '#2f7de1']] as [number, string][]) { for (const z of [-1.7, 1.1]) k.box(c, 0, h, z, 5.1, 0.06, 0.06); for (const x of [-2.55, 2.55]) k.box(c, x, h, -0.3, 0.06, 0.06, 2.8); }
    k.block(0, -0.3, 5.4, 3.1, 0.6); for (const z of [-1.7, 1.1]) k.block(0, z, 5.3, 0.1, 1.72); for (const x of [-2.55, 2.55]) k.block(x, -0.3, 0.1, 2.9, 1.72);
  },
  bubbles(k) {
    k.box('#93424a', 0, 0, -0.4, 5, 0.55, 2.9, '#d9825a');
    for (let r = 0; r < 5; r++) for (let c = 0; c < 9; c++) if ((r % 2 && c % 2) || (art.chance(c, r, 3) < 0.28 && !(r % 2 && c % 2))) { const hard = r % 2 && c % 2; k.box(hard ? '#6d2c33' : '#e0a458', -2.2 + c * 0.55, 0.55, -1.55 + r * 0.56, 0.48, hard ? 0.42 : 0.32, 0.48); }
    k.block(0, -0.4, 5, 2.9, 0.87);
  },
  closeall(k) {
    for (const [x, h] of [[-1.9, 0.7], [0, 1], [1.9, 0.7]]) { k.box('#2b2238', x, 0, -0.7, 1.3, h, 1.1, '#5b3b60'); k.box('#a52a2a', x, h, -0.7, 0.95, 0.26, 0.85, k.R.pics.cross, '#a52a2a'); k.neon('#ff6a5a', x, 0.1, -0.13, 1.1, 0.07, 0.03); k.block(x, -0.7, 1.3, 1.1, h + 0.26); }
    for (const [x, z] of [[-2.6, 0.8], [2.6, 0.7]]) { k.box('#2b2238', x, 0, z, 0.75, 0.9, 0.6, '#7a4fc0'); k.show('popup2', x, 0.2, z + 0.31, 0.68, 0.52); k.block(x, z, 0.75, 0.6, 0.9); }
  },
  run(k) {
    // All the way down the page.
    k.box('#33506b', 0, 0, -0.3, 5.6, 0.34, 1.3, '#a9c6d8'); for (let i = 0; i < 9; i++) k.box('#d8e8f0', -2.5 + i * 0.62, 0.34, -0.3, 0.09, 0.01, 1.2, '#7f9fb5');
    for (const [x, h] of [[-2.2, 0.5], [-1.3, 0.9], [2.1, 0.6]]) { k.box('#cfc4ae', x, 0.34, -0.5, 0.7, h, 0.7, '#fffdf5'); k.block(x, -0.5, 0.7, 0.7, 0.34 + h); }
    k.box('#e0a458', 0.4, 1.35, -0.6, 1.7, 0.14, 0.6, '#ffe09a'); k.block(0.4, -0.6, 1.7, 0.6, 1.49); k.block(0, -0.3, 5.6, 1.3, 0.34);
  },
  unpack(k) {
    k.box('#6b3f2a', 0, 0, 0.5, 4.6, 0.8, 0.6, '#d8995e'); k.block(0, 0.5, 4.6, 0.6, 0.8); k.box('#ffe9c7', 0, 0.3, 0.81, 4.2, 0.12, 0.02);
    for (const x of [-1.4, 0.2, 1.5]) { k.box('#2b2238', x, 0.8, 0.45, 0.62, 0.12, 0.16); k.box('#2b2238', x - 0.12, 0.8, 0.5, 0.14, 0.12, 0.3); k.box('#7a6cf0', x + 0.2, 0.82, 0.45, 0.3, 0.14, 0.2); }
    crate(k, -2.5, -1.2, 0.9); crate(k, -2.35, -1.2, 0.65, 0.9); crate(k, 2.5, -1.2, 0.9); k.block(-2.5, -1.2, 0.9, 0.9, 1.55); k.block(2.5, -1.2, 0.9, 0.9, 0.9);
  },
  legion(k) {
    k.box('#5a3a2a', 0, 0, -0.4, 5.2, 0.6, 2.8, '#24406f');
    for (const x of [-1.65, 0, 1.65]) { k.box('#d8e2f0', x, 0.6, -0.4, 1.2, 0.05, 2.6, '#f4f7fb'); for (let i = 0; i < 5; i++) { k.box('#fffdf5', x - 0.46 + i * 0.23, 0.65, -1.5, 0.18, 0.2 + (i % 2) * 0.12, 0.2); k.box('#e8483f', x - 0.46 + i * 0.23, 0.85 + (i % 2) * 0.12, -1.5, 0.22, 0.1, 0.24); } }
    k.block(0, -0.4, 5.2, 2.8, 0.65);
  },
  partners(k) {
    table(k, 1.15, 0, '#2f7a52'); for (const [x, z, s] of [[0, -1.55, 'n'], [-1.75, 0, 'w'], [1.75, 0, 'e']] as [number, number, 'n'][]) chair(k, x, z - 0.1, s);
    ['h10', 'back', 'd10', 'sa'].forEach((c, i) => k.lay(c, -0.45 + i * 0.3, 0.925 + i * 0.004, 0.1 + Math.abs(i - 1.5) * 0.05, 0.36, 0.5, 0.25 - i * 0.17));
    k.block(0, -0.1, 2.5, 2.4, 0.91);
  },
  poker(k) {
    table(k, 1.05, 0.75, '#1f6b4c'); for (const [x, z, s] of [[-0.75, -1.5, 'n'], [0.75, -1.5, 'n'], [-2.3, -0.1, 'w'], [2.3, -0.1, 'e']] as [number, number, 'n'][]) chair(k, x, z, s, '#5b3b8a');
    ['hk', 'cq', 'dj', 'h10', 'back'].forEach((c, i) => k.lay(c, -0.8 + i * 0.4, 0.925, -0.15, 0.34, 0.48));
    for (const [x, z, n, c] of [[-1.3, 0.35, 5, '#7b4a2e'], [-1, 0.45, 3, '#e8483f'], [1.2, 0.4, 6, '#7b4a2e'], [0.2, 0.5, 4, '#4f9cff']] as [number, number, number, string][]) chips(k, x, 0.92, z, n, c);
    k.block(0, -0.1, 3.8, 2.2, 0.91);
  },
  pool(k) {
    k.box('#5a2f24', 0, 0.5, -0.2, 3.9, 0.42, 2.2, '#8a4b34'); k.box('#1f56b8', 0, 0.9, -0.2, 3.4, 0.04, 1.7, '#2f74e0'); for (const x of [-1.6, 1.6]) for (const z of [-0.95, 0.55]) k.box('#3f1f1a', x, 0, z, 0.3, 0.5, 0.3);
    for (const x of [-1.62, 0, 1.62]) for (const z of [-0.98, 0.58]) k.tube('#1b1420', x, 0.92, z, 0.13, 0.03, 0.13, '#1b1420');
    [['#fffdf5', -1, -0.1], ['#ffd447', 0.7, -0.2], ['#e8483f', 0.95, -0.35], ['#8a5bd0', 0.95, -0.05], ['#1b1420', 1.2, -0.2], ['#2f9e77', 0.1, 0.3]].forEach(([c, x, z]) => k.tube(c as string, x as number, 0.94, z as number, 0.09, 0.16, 0.06));
    k.box('#e0a94e', -1.9, 0.98, 0.1, 1.3, 0.05, 0.06); k.block(0, -0.2, 3.9, 2.2, 0.94);
  },
  patience(k) {
    k.box('#5a2f24', 0, 0.72, -0.3, 3.4, 0.14, 1.7, '#8a4b34'); k.box('#0f5c63', 0, 0.86, -0.3, 3, 0.02, 1.4, '#17808a'); for (const x of [-1.5, 1.5]) k.box('#5a2f24', x, 0, -0.3, 0.25, 0.72, 1.4);
    for (let c = 0; c < 6; c++) for (let r = 0; r <= c % 4; r++) k.lay(r === c % 4 ? ['hk', 'sa', 'dj', 'cq', 'h10', 'd10'][c] : 'back', -1.15 + c * 0.42, 0.885 + r * 0.006, -0.62 + r * 0.2, 0.34, 0.48);
    k.box('#e0a94e', 1.4, 0.88, -0.9, 0.08, 0.8, 0.08); k.neon('#fff0c8', 1.25, 1.6, -0.85, 0.5, 0.22, 0.4); k.block(0, -0.3, 3.4, 1.7, 0.88);
    chair(k, 0, 1.25, 's', '#17808a'); 
  },
  busyline(k) {
    k.box('#c2303c', -1.7, 0, -1.1, 1.15, 2.6, 1, '#e8606a'); k.box('#2b1a30', -1.7, 0.3, -0.58, 0.85, 1.6, 0.03); k.show('tel', -1.7, 2.05, -0.55, 0.9, 0.4);
    k.box('#ffe9c7', -1.7, 1.1, -0.52, 0.35, 0.3, 0.1); k.block(-1.7, -1.1, 1.15, 1);
    for (let r = 0; r < 3; r++) for (let i = 0; i < 4 - r; i++) k.box(['#b89a68', '#c9ab78', '#a98a5a'][(i + r) % 3], 0.35 + i * 0.6 + r * 0.3, r * 0.27, -0.2, 0.56, 0.26, 0.45);
    k.block(1.25, -0.2, 2.5, 0.5, 0.8); k.box('#5b3b60', 2.4, 0, -1.4, 0.09, 2.9, 0.09); k.box('#4f9cff', 1.95, 2.25, -1.4, 0.85, 0.55, 0.05); k.block(2.4, -1.4, 0.3, 0.3);
  },
  admin(k) {
    // The one with all the rights has the high chair.
    table(k, 1.15, 0, '#7a2f8f'); for (const [x, s] of [[-1.75, 'w'], [1.75, 'e']] as [number, 'w'][]) chair(k, x, -0.1, s, '#2f7de1');
    k.box('#e0a94e', 0, 0, -1.75, 1.1, 0.5, 0.8, '#ffd98a'); k.box('#b52f3a', 0, 0.5, -1.7, 0.9, 0.14, 0.7); k.box('#e0a94e', 0, 0.5, -2.12, 1.1, 1.5, 0.16, '#ffd98a'); for (const s of [-1, 1]) k.box('#ffd98a', s * 0.46, 2, -2.12, 0.2, 0.22, 0.2);
    ['hk', 'cq', 'dj', 'h10'].forEach((c, i) => k.lay(c, -0.45 + i * 0.3, 0.925 + i * 0.004, 0.15, 0.36, 0.5)); for (const s of [-1, 1]) for (let i = 0; i < 3; i++) k.lay('back', s * 0.8, 0.925 + i * 0.004, -0.2 + i * 0.07, 0.34, 0.48, s * 0.5);
    k.block(0, -0.1, 2.5, 2.4, 0.91); k.block(0, -1.75, 1.1, 0.8, 0.64);
  },
  blackjack(k) {
    // One bank, and a row of seats before it.
    k.box('#5a2f24', 0, 0, -0.5, 4.4, 0.78, 1.3, '#8a4b34'); k.box('#125c3a', 0, 0.78, -0.45, 4.6, 0.12, 1.6, '#1f7a50'); k.box('#e0a94e', 0, 0.76, 0.36, 4.7, 0.16, 0.12, '#ffd98a');
    for (const x of [-1.5, 0, 1.5]) { k.lay('sa', x - 0.12, 0.925, 0, 0.34, 0.48, 0.12); k.lay(x ? 'dj' : 'hk', x + 0.14, 0.93, 0.03, 0.34, 0.48, -0.12); chips(k, x + 0.5, 0.9, 0.12, x ? 3 : 5, '#7b4a2e'); k.tube('#5b3b60', x, 0, 1.05, 0.12, 0.5); k.tube('#17808a', x, 0.5, 1.05, 0.36, 0.14); k.block(x, 1.05, 0.55, 0.55, 0.64); }
    k.lay('back', -0.2, 0.925, -0.75, 0.34, 0.48); k.lay('h10', 0.2, 0.925, -0.75, 0.34, 0.48); k.box('#35203a', 1.75, 0.9, -0.8, 0.5, 0.35, 0.6, '#e8483f');
    k.block(0, -0.45, 4.6, 1.7, 0.9);
  },
  hearts(k) {
    table(k, 1.15, 0, '#a5386f'); for (const [x, z, s] of [[0, -1.65, 'n'], [-1.75, -0.1, 'w'], [1.75, -0.1, 'e']] as [number, number, 'n'][]) chair(k, x, z, s, '#fffdf5');
    ['h10', 'hk', 'cq'].forEach((c, i) => k.lay(c, -0.3 + i * 0.3, 0.925 + i * 0.004, 0.02 + (i % 2) * 0.1, 0.36, 0.5, 0.3 - i * 0.3)); k.block(0, -0.1, 2.5, 2.4, 0.91);
    // Somebody liked it.
    HEART.forEach((row, r) => [...row].forEach((c, i) => { if (c !== ' ') k.box(c === 'o' ? '#ff9db0' : '#e8483f', 2.75 + (i - 3) * 0.17, 0.5 + (5 - r) * 0.17, 0.6, 0.17, 0.17, 0.24); })); k.box('#35203a', 2.75, 0, 0.6, 0.7, 0.14, 0.5); k.box('#35203a', 2.75, 0.14, 0.6, 0.12, 0.4, 0.12); k.block(2.75, 0.6, 0.8, 0.5);
  },
  maximize(k) {
    table(k, 1.15, 0, '#2b62b8'); for (const [x, z, s] of [[0, -1.65, 'n'], [-1.75, -0.1, 'w'], [1.75, -0.1, 'e']] as [number, number, 'n'][]) chair(k, x, z, s, '#ffb21f');
    k.lay('sa', -0.45, 0.925, 0, 0.36, 0.5, 0.35); k.lay('h2', 0, 0.93, 0.05, 0.5, 0.7); k.lay('s2', 0.42, 0.935, 0.08, 0.5, 0.7, -0.25); k.block(0, -0.1, 2.5, 2.4, 0.91);
    k.box('#35203a', -2.75, 0, 0.6, 0.8, 0.5, 0.6, '#4f9cff'); k.block(-2.75, 0.6, 0.8, 0.6, 0.5);
  },
  plug(k) {
    // Two computers, and one of them is about to go dark.
    for (const [s, c, pic] of [[-1, '#2f7de1', 'popup0'], [1, '#f0822c', 'popup1']] as [number, string, string][]) {
      k.box('#35203a', s * 2.1, 0, -0.9, 1.7, 0.3, 1.1, c); k.box(c, s * 2.1, 0.3, -1, 1.5, 1.2, 0.8); k.show(pic, s * 2.1, 0.45, -0.58, 1.24, 0.92); k.neon(c, s * 2.1, 0.08, -0.33, 1.4, 0.07, 0.03); k.block(s * 2.1, -0.95, 1.7, 1.1, 1.5);
      for (let i = 0; i < 5; i++) k.box('#1b1420', s * (1.9 - i * 0.3), 0, 0.1 + i * 0.12, 0.34, 0.1, 0.12);
    }
    k.box('#fffdf5', 0.5, 0, 0.62, 0.5, 0.36, 0.5); k.box('#1b1420', 0.26, 0.12, 0.62, 0.03, 0.1, 0.24);
    k.box('#e8483f', -0.55, 0, 0.62, 0.55, 0.32, 0.42); for (const z of [0.52, 0.72]) k.box('#d8c39c', -0.2, 0.13, z, 0.2, 0.07, 0.05); k.block(0, 0.62, 1.7, 0.5, 0.36);
  },
  history(k) {
    // A beach, a tree, a fire, and somebody who lives here.
    k.box('#d9b36a', 0, 0, -0.4, 5.6, 0.12, 3, '#f0d08a'); k.block(0, -0.4, 5.6, 3, 0.12);
    const g = '#5a9a4a', d = '#3f7a3a';
    k.box(g, 1.2, 0.62, -0.7, 1.7, 0.85, 0.85); for (const x of [0.6, 1.75]) for (const z of [-1, -0.45]) k.box(d, x, 0.12, z, 0.3, 0.55, 0.28); k.box(g, 2.3, 0.75, -0.7, 0.8, 0.4, 0.5); k.box(g, 2.8, 0.66, -0.7, 0.6, 0.22, 0.3);
    for (let i = 0; i < 4; i++) k.box(g, 0.28 - i * 0.12, 1.15 + i * 0.32, -0.7, 0.42, 0.42, 0.42); k.box(g, -0.28, 2.35, -0.66, 0.8, 0.42, 0.5); for (const z of [-0.4]) k.box('#1b1420', -0.38, 2.55, z, 0.1, 0.12, 0.03); for (let i = 0; i < 4; i++) k.box('#ffb21f', 0.65 + i * 0.4, 1.47, -0.7, 0.2, 0.2, 0.16);
    k.block(1.35, -0.7, 2.6, 0.95, 1.47);
    for (let i = 0; i < 5; i++) k.box(i % 2 ? '#8a5a34' : '#a06c40', -2.2 + i * 0.07, 0.12 + i * 0.4, -1.1, 0.28, 0.42, 0.28); for (const [x, z] of [[-0.6, 0], [0.6, 0], [0, 0.5], [0, -0.4]]) { k.box('#3f8a5a', -1.9 + x, 2.05, -1.1 + z, x ? 0.9 : 0.3, 0.14, x ? 0.3 : 0.7); } k.block(-2.05, -1.1, 0.4, 0.4);
    for (const s of [-1, 1]) k.box('#6b3f2a', -1.4 + s * 0.14, 0.12, 0.55, 0.16, 0.12, 0.6); k.block(-1.4, 0.55, 0.5, 0.6, 0.3);
  },
  blockade(k) {
    // A basin with one grey ship and two buoys.
    k.box('#35203a', 0, 0, -0.4, 5.6, 0.34, 2.9, '#e0a94e'); k.box('#1f6f9c', 0, 0.3, -0.4, 5.3, 0.06, 2.6, '#3f9fc4');
    const c = '#8b97a8', dark = '#5a6678';
    k.box('#a33a34', 0, 0.36, -0.5, 3.6, 0.1, 0.8); k.box(dark, 0, 0.44, -0.5, 3.7, 0.28, 0.9, '#b98a5a'); k.box(dark, 2, 0.5, -0.5, 0.5, 0.24, 0.5, '#b98a5a'); k.box(c, -0.1, 0.72, -0.5, 1.4, 0.36, 0.62); k.box(c, 0.2, 1.08, -0.5, 0.6, 0.6, 0.5); k.box('#ffe9c7', 0.2, 1.45, -0.24, 0.5, 0.1, 0.03); k.box(dark, -0.45, 1.08, -0.5, 0.34, 0.5, 0.34, '#1b1420'); k.box(dark, 0.2, 1.68, -0.5, 0.07, 0.6, 0.07); k.box('#e8483f', 0.42, 2.02, -0.5, 0.4, 0.24, 0.03);
    for (const [x, s] of [[1.15, 1], [-1.2, -1]]) { k.box(c, x, 0.72, -0.5, 0.6, 0.26, 0.5); for (const z of [-0.62, -0.38]) k.box(dark, x + s * 0.55, 0.82, z, 0.7, 0.08, 0.08); }
    for (const [x, z, b] of [[-2.2, 0.5, '#e8483f'], [2.2, 0.4, '#2f9e77']] as [number, number, string][]) { k.tube(b, x, 0.34, z, 0.22, 0.36, 0.1); k.neon('#fff0c8', x, 0.7, z, 0.12, 0.12, 0.12); }
    k.block(0, -0.4, 5.6, 2.9, 0.36); k.block(0, -0.5, 3.8, 0.9, 1.08);
  },
  patch(k) {
    // A piece of the map: six-sided fields, a town, a mine and two armies.
    const LAND = ['#7fae5a', '#e8dcb8', '#6a9a4c', '#c9b27a', '#4f9cc4'];
    for (let r = 0; r < 4; r++) for (let q = 0; q < 6; q++) { const x = -2.2 + q * 0.84 + (r % 2) * 0.42, z = -1.5 + r * 0.73, n = Math.floor(art.chance(q, r, 7) * 5), h = n === 4 ? 0.16 : 0.24 + (n % 3) * 0.05; k.tube(LAND[n], x, 0, z, 0.47, h, 0.47, shade(LAND[n], 0.1), 0, 6); }
    k.block(0.05, -0.4, 5.5, 3.1, 0.3);
    k.box('#b8a48a', -1.8, 0.3, -1, 1, 0.7, 0.8); for (const s of [-1, 1]) { k.box('#cdbb9f', -1.8 + s * 0.5, 0.3, -0.8, 0.36, 1.1, 0.36); k.box('#7a4fc0', -1.8 + s * 0.5, 1.4, -0.8, 0.44, 0.2, 0.44); } k.box('#35203a', -1.8, 0.3, -0.58, 0.3, 0.45, 0.03); k.box('#5b3b60', -1.8, 1, -1, 0.06, 1, 0.06); k.box('#ffd447', -1.58, 1.72, -1, 0.4, 0.26, 0.04); k.block(-1.8, -0.95, 1.4, 0.9, 1.6);
    k.box('#6d6478', 1.7, 0.3, -1.2, 0.9, 0.7, 0.7, '#8d8498'); k.box('#1b1420', 1.7, 0.3, -0.84, 0.4, 0.45, 0.03); for (const x of [1.35, 1.6]) k.box('#ffd447', x, 0.3, -0.6, 0.18, 0.16, 0.18); k.block(1.7, -1.2, 0.9, 0.7, 1);
    for (const [x, z, c, pic] of [[-0.4, 0.3, '#2f7de1', 'popup0'], [1, 0.3, '#e8483f', 'popup1']] as [number, number, string, string][]) { k.box(c, x, 0.3, z, 0.7, 0.55, 0.3); k.show(pic, x, 0.34, z + 0.16, 0.62, 0.46); k.block(x, z, 0.7, 0.3, 0.85); }
  },
  pinball(k) {
    // A large one to look into, and a small one on each side to stand at. Its ball and flippers move, see hall.ts.
    const table = (x: number, z: number, w: number, d: number, h: number, c: string, pic: string, back: number): void => {
      const up = d * 0.14;
      for (const a of [-1, 1]) for (const b of [-1, 1]) k.box('#c9963f', x + a * (w / 2 - 0.12), 0, z + b * (d / 2 - 0.14), 0.16, h, 0.16, '#ffd98a');
      k.box(c, x, h - 0.3, z, w, 0.4, d);
      k.R.slope(k.R.pics[pic], k.p.x + x, k.y + h + 0.13 + up / 2, k.p.z + z, w - 0.2, d - 0.16, up);
      // The sides rise with it.
      for (const a of [-1, 1]) for (let i = 0; i < 6; i++) k.box('#e3b04f', x + a * (w / 2 - 0.05), h + 0.1, z + d / 2 - (d * (i + 0.5)) / 6, 0.12, 0.16 + (up * (i + 0.8)) / 6, d / 6, '#ffd98a');
      k.box('#e3b04f', x, h - 0.2, z + d / 2, w + 0.04, 0.38, 0.12, '#ffd98a');
      k.box(c, x, h - 0.1, z - d / 2 - 0.12, w + 0.1, back + 0.1, 0.24); k.neon('#ffd447', x, h + back - 0.38, z - d / 2 + 0.02, w - 0.3, 0.24, 0.04);
      k.block(x, z - 0.06, w, d + 0.3, h + 0.2);
    };
    table(0, 0, 2.7, 3.3, 0.55, '#8a2434', 'field0', 1);
    for (const x of [-2.75, 2.75]) table(x, -0.2, 1.25, 1.9, 0.75, '#3a2458', 'field1', 0.85);
    // Three bumpers and the wire of the ramp over them.
    for (const [x, z, c] of [[-0.45, -0.75, '#e8483f'], [0.45, -0.75, '#ffb21f'], [0, -0.2, '#4f9cff']] as [number, number, string][]) { const h = 0.93 - z * 0.14; k.tube('#fff5dc', x, h, z, 0.2, 0.16); k.tube(c, x, h + 0.16, z, 0.27, 0.1, 0.22, '#fff5dc'); }
    k.box('#ffe09a', -0.98, 1.3, -0.5, 0.06, 0.06, 1.7); k.box('#ffe09a', 0.98, 1.3, -0.75, 0.06, 0.06, 1.2); k.box('#ffe09a', 0, 1.3, -1.35, 2, 0.06, 0.06);
  },
  pairs(k) {
    // Open tabs on a screen. Two of them match, and the line between them comes and goes, see hall.ts.
    k.box('#23266b', 0, 0, -0.9, 5.2, 0.35, 0.9, '#5c63cf'); k.box('#3d43a8', 0, 0.35, -1, 5, 2.05, 0.3, '#5c63cf'); k.box('#dfe2fb', 0, 2.1, -0.83, 4.7, 0.18, 0.04); k.block(0, -0.95, 5.2, 1, 2.4);
    [[0, 1, 2, 3, 4, 2, 1], [3, 4, -1, -1, -1, 0, 3], [1, 2, 0, 4, 3, 1, 0]].forEach((row, r) => row.forEach((n, c) => { if (n >= 0) { const x = (c - 3) * 0.64, h = 1.53 - r * 0.56; k.box('#b7aedb', x, h, -0.8, 0.54, 0.5, 0.12, '#fffaf0'); k.show(`tab${n}`, x, h + 0.01, -0.735, 0.5, 0.48); } }));
    // Two that have been closed.
    for (const [x, z, n, a] of [[-1.7, 0.7, 3, 0.4], [1.5, 0.9, 0, -0.5]]) { k.box('#b7aedb', x, 0, z, 0.66, 0.1, 0.66); k.lay(`tab${n}`, x, 0.11, z, 0.6, 0.6, a); k.block(x, z, 0.66, 0.66, 0.1); }
  },
  cache(k) {
    // A board of stones in a frame with golden corners. One of them has come loose and hops, see hall.ts; some lie on a heap in front.
    k.box('#34124f', 0, 0, -1, 4.9, 0.4, 0.9, '#6a2f95'); k.box('#6a2f95', 0, 0.4, -1.1, 4.7, 2.5, 0.4, '#a563d8'); k.box('#220a35', 0, 0.55, -0.9, 4.36, 2.2, 0.06); k.block(0, -1.05, 4.9, 1.1, 2.9);
    for (const x of [-2.27, 2.27]) for (const h of [0.44, 2.58]) k.box('#ffb02e', x, h, -0.98, 0.28, 0.28, 0.36, '#ffe48a');
    [[3, 1, 0, 4, 2, 1], [0, 2, 4, 1, 3, 0], [4, 3, 1, 1, -1, 2]].forEach((row, r) => row.forEach((n, c) => { if (n >= 0) k.show(`gem${n}`, (c - 2.5) * 0.71, 2.03 - r * 0.71, -0.85, 0.69, 0.69); }));
    const stone = (x: number, z: number, r: number, c: string, top: string, lid: string, sides: number): void => { k.tube(c, x, 0, z, r * 0.55, r * 0.75, r, top, 0, sides); k.tube(top, x, r * 0.75, z, r, r * 0.4, r * 0.6, lid, 0, sides); };
    for (const [x, z, r, c, t, lid, n] of [[-1.75, 0.55, 0.42, '#c4002f', '#ff5a70', '#ffb3b8', 6], [-1.05, 0.95, 0.3, '#f08a00', '#ffe040', '#fff6a8', 5], [-1.2, 0.2, 0.3, '#1352e8', '#5cbcff', '#b4e2ff', 8], [1.75, 0.5, 0.42, '#009a4e', '#4df090', '#b0ffd0', 8], [1.15, 0.95, 0.32, '#7a22e6', '#cc84ff', '#ecc8ff', 6]] as [number, number, number, string, string, string, number][]) { stone(x, z, r, c, t, lid, n); k.block(x, z, r * 2, r * 2, r * 1.15); }
  },
  xiangqi(k) {
    low(k, 'river', '#8a4b34', 3, 2.7);
    for (const [x, z, n] of [[0, 0.95, 0], [0, -1.15, 1], [-0.87, 0.43, 2], [0.58, -0.62, 3], [1.16, 0.95, 4], [-0.58, -0.42, 5], [1.16, -0.42, 5]]) { k.tube('#e0b878', x, 0.66, z - 0.1, 0.25, 0.13, 0.25, '#fff0cf'); k.lay(`m${n}`, x, 0.8, z - 0.1, 0.32, 0.32); }
    for (const s of [-1, 1]) stool(k, s * 2.35, -0.1, s < 0 ? '#c4301c' : '#1c2b33');
  },
  chess(k) {
    low(k, 'squares', '#3a2f7a', 2.7, 2.7);
    const at = (n: number): number => (n - 3.5) * 0.3375, man = (c: number, r: number, white: boolean, h: number): void => { const a = white ? '#fffdf5' : '#2c2766', b = white ? '#d8d2f0' : '#4a4396', x = at(c), z = at(r) - 0.1; k.tube(b, x, 0.66, z, 0.15, 0.08, 0.13); k.tube(a, x, 0.74, z, 0.1, h, 0.06); k.tube(a, x, 0.74 + h, z, 0.09, 0.14, 0.11); if (h > 0.4) k.box('#ffc93c', x, 0.88 + h, z, 0.16, 0.1, 0.16, '#ffe48a'); };
    for (const [c, r, w, h] of [[4, 7, 1, 0.5], [3, 7, 1, 0.42], [0, 7, 1, 0.28], [4, 4, 1, 0.16], [3, 5, 1, 0.16], [6, 6, 1, 0.16], [4, 0, 0, 0.5], [7, 0, 0, 0.28], [2, 2, 0, 0.3], [3, 3, 0, 0.16], [5, 1, 0, 0.16]]) man(c, r, !!w, h);
    for (const s of [-1, 1]) stool(k, s * 2.2, -0.1, s < 0 ? '#fffdf5' : '#2c2766');
  },
  gomoku(k) {
    // Plugs in a row, and the fifth is on its way, see hall.ts.
    low(k, 'lines', '#1a3f3c', 2.7, 2.7);
    const at = (n: number): number => (n - 5) * 0.2325;
    for (const [c, r, w] of [[2, 7, 0], [3, 6, 0], [4, 5, 0], [5, 4, 0], [3, 7, 1], [4, 6, 1], [5, 5, 1], [3, 4, 1]]) { const x = at(c), z = at(r) - 0.1; k.tube(w ? '#fbf4e2' : '#17211f', x, 0.66, z, 0.1, 0.2, 0.09, w ? '#ffffff' : '#3a4a46'); k.box('#ffc64d', x, 0.86, z, 0.05, 0.05, 0.05); }
    for (const s of [-1, 1]) stool(k, s * 2.2, -0.1, s < 0 ? '#17211f' : '#fbf4e2');
  },
  mahjong(k) {
    k.box('#5a2f24', 0, 0, -0.1, 0.9, 0.7, 0.9); k.box('#5a2f24', 0, 0.7, -0.1, 2.7, 0.2, 2.5, '#8a4b34'); k.box('#0c5a47', 0, 0.9, -0.1, 2.45, 0.02, 2.25, '#12806a'); k.block(0, -0.1, 2.7, 2.5, 0.92);
    // The wall, two high, with a gap where they have begun, and some that lie open.
    for (let i = 0; i < 9; i++) for (const h of [0.92, 1.02]) { const u = (i - 4) * 0.17; if (i < 7 || h < 1) k.box('#fff8e6', u, h, -0.85, 0.155, 0.095, 0.22, '#1ba37d'); k.box('#fff8e6', -0.92, h, u - 0.05, 0.22, 0.095, 0.155, '#1ba37d'); if (i > 2) k.box('#fff8e6', 0.92, h, u - 0.05, 0.22, 0.095, 0.155, '#1ba37d'); }
    [0, 1, 2, 0, 1].forEach((n, i) => { const x = (i - 2) * 0.33; k.box('#0f8463', x, 0.92, 0.62, 0.3, 0.38, 0.12, '#1ba37d'); k.box('#fff8e6', x, 0.92, 0.7, 0.3, 0.38, 0.06); k.show(`j${n}`, x, 0.95, 0.735, 0.26, 0.3); });
    [2, 0, 1].forEach((n, i) => k.lay(`j${n}`, -0.35 + i * 0.35, 0.93, -0.05 + (i % 2) * 0.08, 0.26, 0.26, 0.3 - i * 0.3));
    for (const [x, z, s] of [[0, -1.7, 'n'], [-1.85, -0.1, 'w'], [1.85, -0.1, 'e']] as [number, number, 'n'][]) chair(k, x, z, s, '#d1283a');
  },
  slide(k) {
    // A piece of the road: a card to follow, a paywall, the crowd in between, and the slider at the near end.
    k.box('#6d2c33', 0, 0, -0.5, 5.4, 0.2, 3, '#c9704a'); k.block(0, -0.5, 5.4, 3, 0.2);
    for (const x of [-0.9, 0.9]) for (let i = 0; i < 4; i++) k.box('#e0a878', x, 0.2, -1.7 + i * 0.75, 0.08, 0.01, 0.4);
    for (const [x, c, d] of [[-1.8, '#3f7be0', '#eef2ff'], [1.8, '#7a3fc0', '#ffd447']] as [number, string, string][]) { k.box(d, x, 0.2, -1.5, 1.4, 1.15, 0.14); k.box(c, x, 1.12, -1.42, 1.4, 0.23, 0.04); k.box(c, x, 0.4, -1.42, 0.8, 0.26, 0.04); k.block(x, -1.5, 1.4, 0.3, 1.35); }
    for (const [x, z, pic] of [[-0.45, -1.5, 'popup0'], [0.45, -1.4, 'popup1'], [0, -0.95, 'popup0']] as [number, number, string][]) k.show(pic, x, 0.22, z, 0.66, 0.5);
    k.box('#fff5dc', 0, 0, 1.25, 3.6, 0.42, 0.42); k.box('#3f7be0', -0.7, 0.04, 1.27, 0.7, 0.5, 0.5); k.block(0, 1.25, 3.6, 0.5, 0.5);
  },
  hoops(k) {
    k.box('#35203a', -4.35, 0, 0.4, 0.22, 2.6, 0.22); k.box('#35203a', -4.1, 2.45, 0.4, 0.5, 0.14, 0.14); k.box('#fffdf5', -3.85, 2.1, 0.4, 0.1, 1.1, 1.7); k.box('#e8483f', -3.78, 2.3, 0.4, 0.04, 0.45, 0.6);
    for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2; k.box('#f0682c', -3.42 + Math.cos(a) * 0.3, 2.3, 0.4 + Math.sin(a) * 0.3, 0.16, 0.08, 0.16); if (i % 2) k.box('#fffdf5', -3.42 + Math.cos(a) * 0.24, 1.9, 0.4 + Math.sin(a) * 0.24, 0.04, 0.4, 0.04); }
    k.block(-4.35, 0.4, 0.4, 0.4); bench(k, 3, -2.2, '#4f9cff');
  },
  football(k) {
    for (const s of [-1, 1]) { for (const z of [-0.55, 1.35]) { k.box('#fffdf5', s * 4.05, 0, z, 0.12, 1.25, 0.12); k.box('#fffdf5', s * 4.45, 0, z, 0.06, 0.7, 0.06); } k.box('#fffdf5', s * 4.05, 1.2, 0.4, 0.12, 0.12, 2); for (let i = 0; i < 6; i++) k.box('#dfe5ee', s * 4.42, 0.1 + i * 0.12, 0.4, 0.03, 0.03, 1.9); k.block(s * 4.25, 0.4, 0.5, 2.1, 1.32); }
    bench(k, 3, -2.3, '#e8483f');
  },
  wheel(k) {
    // The great one at the head of the stairs. It only turns where one sees it from the front; hall.ts draws it then.
    const gold = '#e3b04f', bright = '#ffd98a', [r, y, z] = [WHEEL.r, WHEEL.y, WHEEL.z];
    if (k.R.turned) k.show('wheel', 0, y - r, z + 0.1, r * 2, r * 2);
    k.box('#3a1420', 0, 0, z - 0.2, 8.4, 0.7, 2.2, gold); k.box(gold, 0, 0.7, z - 0.2, 7, 0.3, 1.7, bright); k.neon('#ffdf9a', 0, 0.3, z + 0.92, 7.8, 0.12, 0.04); k.block(0, z - 0.2, 8.4, 2.2);
    for (const s of [-1, 1]) k.box('#efe2cb', s * 1.5, 1, z - 0.7, 0.6, y - 0.6, 0.5, bright);
    for (let i = 0; i < 24; i++) { const a = (i / 24) * Math.PI * 2; k.box(i % 2 ? gold : '#c9963f', Math.cos(a) * (r + 0.1), y - 0.5 + Math.sin(a) * (r + 0.1), z - 0.15, 1.2, 1, 0.4, bright); k.R.bulb(k.p.x + Math.cos(a) * (r + 0.3), k.y + y + Math.sin(a) * (r + 0.3), k.p.z + z + 0.1); }
  },
  mirror(k) {
    // A cabin with its curtain drawn back, and a mirror with lights in it.
    k.box('#5a2f4a', 0, 0, -2.5, 4.1, 2.7, 0.2, '#e0a94e'); for (const s of [-1, 1]) { k.box('#7a3f63', s * 1.95, 0, -1.65, 0.2, 2.7, 1.8, '#e0a94e'); k.block(s * 1.95, -1.65, 0.25, 1.8); }
    k.box('#e0a94e', 0, 0.35, -2.36, 1.5, 2.1, 0.1, '#ffd98a'); k.neon('#bfe6ee', 0, 0.45, -2.3, 1.26, 1.9, 0.02); k.neon('#e6f7fa', -0.28, 0.65, -2.28, 0.13, 1.4, 0.02);
    for (let i = 0; i < 5; i++) for (const s of [-1, 1]) k.neon('#fff0c8', s * 0.9, 0.5 + i * 0.42, -2.36, 0.15, 0.15, 0.08);
    k.box('#4b2a52', 0, 0, -1.65, 3.7, 0.04, 1.6); k.tube('#c2406f', 1.25, 0, -1.9, 0.36, 0.5, 0.36, '#ff8fc7');
    k.box('#e0a94e', 0, 2.42, -0.75, 4.1, 0.1, 0.1, '#ffd98a'); for (const s of [-1, 1]) for (let i = 0; i < 4; i++) k.box(i % 2 ? '#d8546f' : '#b83253', s * (1.72 - i * 0.2), 0.08, -0.75, 0.2, 2.36, i % 2 ? 0.2 : 0.12);
    k.box('#e0a94e', 0, 2.62, -0.7, 4.3, 0.96, 0.26, '#ffd98a'); k.R.show(k.R.names.mirror, k.p.x, k.y + 2.72, k.p.z - 0.55, 4.05, 0.752); if (k.R.turned) k.R.back(k.R.names.mirror, k.p.x, k.y + 1.2, k.p.z - 2.61, 3.4, 0.631);
    for (let i = 0; i <= 10; i++) k.R.bulb(k.p.x + (i / 10 - 0.5) * 4.2, k.y + 3.66, k.p.z - 0.7);
    k.block(0, -2.3, 4.1, 0.6); k.block(1.25, -1.9, 0.7, 0.7, 0.5);
  },
  scores(k) {
    // A board as in a sports hall, with a row of lights on top.
    for (const s of [-1, 1]) { k.box('#35203a', s * 2.5, 0, -1.7, 0.32, 1, 0.32); k.box('#e0a94e', s * 2.5, 0, -1.7, 0.7, 0.12, 0.8); }
    k.box('#93424a', 0, 0.7, -1.72, 6.2, 4, 0.34, '#ffc46b'); k.show('scores', 0, 0.86, -1.54, 5.88, 3.66);
    if (k.R.turned) k.R.back(k.R.names.scores, k.p.x, k.y + 2.2, k.p.z - 1.91, 4.6, 0.854);
    for (let i = 0; i <= 14; i++) k.R.bulb(k.p.x + (i / 14 - 0.5) * 6, k.y + 4.78, k.p.z - 1.7);
    k.block(0, -1.72, 6.2, 0.6);
  },
  bank(k) {
    // Cookies on the left, coins on the right.
    k.box('#6b2f35', 0, 0, -0.6, 4, 1.05, 0.8, '#efc48d'); k.box('#e0a94e', 0, 0.92, -0.17, 4.1, 0.1, 0.08); k.neon('#ffc46b', 0, 0.06, -0.18, 3.8, 0.07, 0.03);
    k.R.show(k.R.names.bank, k.p.x, k.y + 0.24, k.p.z - 0.17, 3.2, 0.594);
    k.show('cookie', -1.5, 1.05, -0.62, 0.86, 0.86); k.show('coin', 1.5, 1.05, -0.62, 0.86, 0.86);
    for (const [x, z, n] of [[-0.95, -0.42, 4], [-1.9, -0.36, 2]]) for (let i = 0; i < n; i++) k.tube(i % 2 ? '#b97a3f' : '#c98a4a', x, 1.05 + i * 0.09, z, 0.18, 0.085, 0.17, '#dba464');
    for (const [x, z, n] of [[0.95, -0.42, 6], [1.9, -0.36, 3]]) for (let i = 0; i < n; i++) k.tube(i % 2 ? '#e0a020' : '#ffc83d', x, 1.05 + i * 0.07, z, 0.15, 0.065, 0.15, '#ffdf80');
    k.block(0, -0.6, 4, 0.8, 1.05); k.block(0, -1.35, 1.2, 0.7);
  },
  gifts(k) {
    // Like an L: show cases along the back, and down the right side a long counter, with the one who sells at the corner.
    const ware = (n: string, x: number, h: number, z: number, t: number) => k.show(`ware-${n}`, x, h, z, t * k.R.wares[n], t);
    ([[-2.95, 'wizard', 'crumb', '#2f7de1'], [-1.05, 'crown', 'balloon', '#8a5bd0'], [0.85, 'rocket', 'soap', '#e07a2c']] as [number, string, string, string][]).forEach(([x, a, b, c], i) => {
      k.box('#35203a', x, 0, -3, 1.8, 2.05, 0.7, '#e0a94e'); k.box(c, x, 0.05, -2.63, 1.7, 0.34, 0.05); k.neon('#fff0d0', x, 0.45, -2.64, 1.56, 1.5, 0.02); k.box('#e0a94e', x, 1.17, -2.55, 1.66, 0.07, 0.2, '#ffd98a');
      ware(a, x, 1.25, -2.53, 0.66); ware(b, x, 0.48, -2.53, 0.64); k.block(x, -3, 1.8, 0.7, 2.05);
      if (i % 2) { present(k, x - 0.35, 2.05, -3, 0.6, '#e8483f', '#ffd23f'); present(k, x + 0.4, 2.05, -2.95, 0.42, '#5fd068', '#fff6e2'); } else present(k, x + 0.1, 2.05, -3, 0.55, '#ff8fc7', '#fff6e2');
    });
    // The counter: stripes at the side and at the end, gold round the top, and on it what suits a head.
    k.box('#7d2436', 3.05, 0, 0.15, 1.1, 1, 4.5, '#efc48d'); k.box('#e0a94e', 2.46, 0.88, 0.15, 0.1, 0.12, 4.6, '#ffd98a'); k.box('#e0a94e', 3.05, 0.88, 2.43, 1.28, 0.12, 0.1, '#ffd98a');
    for (let i = 0; i < 11; i++) k.box(i % 2 ? '#fff6e2' : '#e0567f', 2.48, 0.12, -1.85 + i * 0.4, 0.03, 0.7, 0.39); for (let i = 0; i < 3; i++) k.box(i % 2 ? '#fff6e2' : '#e0567f', 2.69 + i * 0.36, 0.12, 2.41, 0.35, 0.7, 0.03);
    k.block(3.05, 0.15, 1.1, 4.5, 1); k.block(3.05, -2.95, 1.2, 0.6);
    k.box('#5b3b60', 3.1, 1, -1.65, 0.6, 0.34, 0.45, '#8a5bd0'); k.neon('#bfe6ee', 3.1, 1.14, -1.41, 0.4, 0.14, 0.02);
    ([['propeller', '#1f8a68'], ['topper', '#c22f45'], ['cap', '#17808a']] as [string, string][]).forEach(([n, c], i) => { const z = -0.55 + i * 0.95; k.box(c, 3.05, 1, z, 0.8, 0.14, 0.5, '#fff0d0'); ware(n, 3.05, 1.14, z + 0.1, 0.58); });
    present(k, 3.05, 1, 2.05, 0.46, '#4fa3ff', '#fff6e2');
    // A rail with clothes, and a heap of presents at the open end.
    for (const s of [-1, 1]) { k.box('#e0a94e', -2 + s * 1.25, 0, -0.7, 0.1, 1.55, 0.1, '#ffd98a'); k.box('#e0a94e', -2 + s * 1.25, 0, -0.7, 0.14, 0.08, 0.8, '#ffd98a'); } k.box('#e0a94e', -2, 1.5, -0.7, 2.6, 0.09, 0.09, '#ffd98a');
    ['#e8483f', '#ffd23f', '#4f9cff', '#fff6e2', '#2f9e77', '#b993ff', '#ff8fc7'].forEach((c, i) => { const x = -2.96 + i * 0.32; k.box(c, x, 0.55, -0.7, 0.2, 0.9, 0.62); k.box('#8a95a6', x, 1.44, -0.7, 0.05, 0.08, 0.05); });
    k.block(-2, -0.7, 2.7, 0.7, 1.55);
    present(k, -3.3, 0, 1.1, 0.8, '#e8483f', '#ffd23f'); present(k, -2.55, 0, 1.4, 0.5, '#5fd068', '#fff6e2'); present(k, -3.27, 0.79, 1.08, 0.48, '#b993ff', '#fff6e2'); k.block(-3.3, 1.1, 0.8, 0.8, 1.2); k.block(-2.55, 1.4, 0.5, 0.5, 0.5);
  },
  bar(k) {
    k.box('#6b2f35', 0, 0, -0.8, 12.4, 1.1, 0.85, '#efc48d'); k.neon('#ffc46b', 0, 0.12, -0.36, 12, 0.08, 0.03); k.box('#e0a94e', 0, 0.98, -0.34, 12.5, 0.12, 0.08); k.block(0, -0.8, 12.4, 0.85, 1.1);
    k.box('#5a2f24', 0, 0, -3, 12, 2.5, 0.6, '#e0a94e'); k.block(0, -3.1, 12.4, 1);
    for (const h of [0.95, 1.65]) { k.box('#e0a94e', 0, h, -2.64, 11.6, 0.07, 0.3); k.neon('#ffe0a8', 0, h - 0.06, -2.66, 11.4, 0.05, 0.04); }
    const C = ['#2f9e77', '#e8483f', '#ffb21f', '#4f9cff', '#c2406f', '#8a5bd0'];
    for (const [h, o] of [[1.02, 0], [1.72, 2]]) for (let i = 0; i < 22; i++) if (Math.abs(i - 10.5) > 1) k.tube(C[(i * 5 + o) % 6], -5.5 + i * 0.524, h, -2.62, 0.13, 0.32 + ((i + o) % 3) * 0.08, 0.08);
    k.R.show(k.R.names.bar, k.p.x, k.y + 2.5, k.p.z - 2.72, 4.4, 0.817);
    // A machine for coffee, glasses and lemons.
    k.box('#d8e2f0', -3.4, 1.1, -0.9, 1, 0.75, 0.55, '#fffdf5'); k.box('#35203a', -3.4, 1.18, -0.61, 0.7, 0.3, 0.05); k.tube('#fffdf5', -3.4, 1.1, -0.5, 0.1, 0.16);
    for (const [x, c] of [[-1.6, '#ffd447'], [0.6, '#e8483f'], [2.1, '#7fd0ea'], [4.6, '#ffd447']] as [number, string][]) { k.tube('#fffdf5', x, 1.1, -0.6, 0.12, 0.3, 0.15, c); k.box('#e8483f', x + 0.05, 1.38, -0.6, 0.04, 0.2, 0.04); }
    k.tube('#8a4b34', 3.3, 1.1, -0.8, 0.34, 0.14, 0.42); for (const [x, z] of [[3.15, -0.8], [3.42, -0.7], [3.35, -0.95]]) k.tube('#ffd447', x, 1.2, z, 0.12, 0.16, 0.08);
    for (let i = 0; i < 7; i++) { const c = -5.25 + i * 1.75; k.tube('#5b3b60', c, 0, 0.8, 0.12, 0.6); k.tube('#e0a94e', c, 0, 0.8, 0.3, 0.06); k.tube('#b52f3a', c, 0.6, 0.8, 0.4, 0.14, 0.4, '#d9505a'); k.block(c, 0.8, 0.55, 0.55, 0.74); }
  },
  // Where whoever owns the shop does the books: a desk with a register, a screen with a line that goes up, and a safe.
  till(k) {
    k.box('#5a2f24', 0, 0, -0.5, 4.4, 0.95, 1.1, '#c98a4a'); k.box('#e3b04f', 0, 0.95, -0.5, 4.6, 0.1, 1.3, '#ffd98a'); for (let i = 0; i < 5; i++) k.box('#74402e', -1.7 + i * 0.85, 0.16, 0.08, 0.6, 0.62, 0.06);
    k.box('#c9d4e4', -1.1, 1.05, -0.55, 1, 0.5, 0.7, '#eef3fa'); k.box('#2b2238', -1.1, 1.55, -0.7, 0.8, 0.42, 0.14); k.neon('#7fe0a0', -1.1, 1.62, -0.6, 0.62, 0.26, 0.04); k.box('#ffd23f', -1.1, 1.05, -0.15, 0.9, 0.16, 0.14, '#ffe79a');
    k.box('#2b2238', 0.9, 1.05, -0.7, 1.5, 1.05, 0.16); for (let i = 0; i < 5; i++) k.neon(i === 4 ? '#ffd23f' : '#6cc6e4', 0.4 + i * 0.25, 1.17, -0.6, 0.16, 0.2 + i * 0.13, 0.04);
    k.block(0, -0.5, 4.6, 1.3, 1.05);
    k.box('#4a5568', 1.75, 0, -1.72, 1.2, 1.3, 0.8, '#667289'); k.tube('#e3b04f', 1.75, 0.68, -1.3, 0.2, 0.05); k.box('#e3b04f', 1.4, 0.3, -1.3, 0.1, 0.7, 0.06); k.block(1.75, -1.72, 1.2, 0.8);
    k.R.show(k.R.names.till, k.p.x, k.y + 2.55, k.p.z - 1.55, 3.9, 0.72); k.box('#e3b04f', 0, 2.45, -1.68, 4.1, 0.92, 0.18, '#ffd98a'); for (const s of [-1, 1]) k.box('#c9963f', s * 1.9, 0, -1.7, 0.14, 2.5, 0.14);
    for (let i = 0; i <= 10; i++) k.R.bulb(k.p.x + (i / 10 - 0.5) * 3.9, k.y + 3.42, k.p.z - 1.58);
  },
  // Popcorn, sweets in jars and a striped roof.
  snack(k) {
    k.box('#93424a', 0, 0, -0.4, 3.8, 0.95, 1.1, '#fff0d0'); for (let i = 0; i < 6; i++) k.box(i % 2 ? '#fff6e2' : '#e8483f', -1.58 + i * 0.633, 0.12, 0.17, 0.62, 0.7, 0.05);
    k.box('#e8483f', -1.15, 0.95, -0.5, 1, 0.2, 0.8); k.box('#ffe9a8', -1.15, 1.15, -0.5, 0.84, 0.62, 0.64, '#fff6d0'); k.box('#e8483f', -1.15, 1.77, -0.5, 1.06, 0.18, 0.86, '#ff7a6a'); for (let i = 0; i < 7; i++) k.box('#fffbe8', -1.45 + (i % 4) * 0.2, 1.78 + 0.16, -0.7 + (i % 3) * 0.2, 0.16, 0.14, 0.16);
    ['#ff8fc7', '#6cc6e4', '#ffd23f'].forEach((c, i) => { k.tube(c, 0.05 + i * 0.62, 0.95, -0.5, 0.24, 0.5, 0.24, '#fff6e2'); k.tube('#e3b04f', 0.05 + i * 0.62, 1.45, -0.5, 0.17, 0.12); });
    k.block(0, -0.4, 3.9, 1.2, 1);
    for (const s of [-1, 1]) k.box('#c9963f', s * 1.95, 0, -1.3, 0.14, 2.5, 0.14); for (let i = 0; i < 8; i++) k.box(i % 2 ? '#fff6e2' : '#e8483f', -1.84 + i * 0.525, 2.35, -0.95, 0.53, 0.16, 1.2);
    k.R.show(k.R.names.snack, k.p.x, k.y + 2.6, k.p.z - 0.8, 3.9, 0.72); k.box('#e3b04f', 0, 2.5, -0.93, 4.1, 0.92, 0.18, '#ffd98a'); for (let i = 0; i <= 10; i++) k.R.bulb(k.p.x + (i / 10 - 0.5) * 3.9, k.y + 3.46, k.p.z - 0.84);
  },
  slots(k) {
    // With their backs to the wall.
    const dark = '#3a1420', gold = '#e3b04f', bright = '#ffd98a';
    for (let i = 0; i < 5; i++) {
      const x = (i - 2) * 2.1, z = -1.65, c = ['#2f7de1', '#c22f45', '#1f8a68', '#7a4bc4', '#d68a2a'][i];
      k.box(dark, x, 0, z + 0.1, 1.45, 1.05, 1, shade(c, 0.1), c); k.box(gold, x, 1.05, z - 0.17, 1.55, 1.42, 0.5, bright);
      for (let n = 0; n < 3; n++) k.show(`reel-${['cookie', 'seven', 'bell'][(i + n * (i % 3)) % 3]}`, x + (n - 1) * 0.4, 1.2, z + 0.12, 0.39, 0.88);
      k.neon('#fff0c8', x, 2.14, z + 0.12, 1.2, 0.16, 0.04); k.box('#ffe9c7', x - 0.25, 1.05, z + 0.35, 0.08, 0.24, 0.08); k.box('#e8483f', x - 0.25, 1.27, z + 0.35, 0.17, 0.15, 0.17); k.box('#ffd447', x + 0.25, 1.05, z + 0.4, 0.2, 0.07, 0.2);
      k.tube('#5b3b60', x, 0, z + 1.4, 0.12, 0.5); k.tube(c, x, 0.5, z + 1.4, 0.36, 0.14); k.block(x, z + 1.4, 0.5, 0.5, 0.64); k.block(x, z, 1.45, 1.2, 2.47);
    }
  },
  free(k) {
    // It waits for a game: a tree, and a rope before it.
    k.R.with('tree', k.p.x, k.p.z - 0.9);
    k.R.posts([[k.p.x - 2.2, k.p.z + 1.4], [k.p.x, k.p.z + 1.4], [k.p.x + 2.2, k.p.z + 1.4]]);
  },
  sofa(k) { sofas(k, '#2f7f8f'); },
  sofa2(k) { sofas(k, '#8a4fa8'); },
  exit(k) {
    for (const s of [-1, 1]) { k.box('#93424a', s * 1.75, 0, 1.5, 0.5, 1.9, 0.6, '#ffc46b'); k.neon('#fff0c8', s * 1.75, 1.95, 1.5, 0.34, 0.34, 0.34); }
    k.box('#35203a', 0, 0.01, 0.8, 2.6, 0.03, 0.9, '#4b2a52');
  },
};
function table(k: Kit, r: number, long: number, felt: string): void {
  k.tube('#3f1f1a', 0, 0, -0.1, 0.4, 0.7, 0.3, '#3f1f1a', long * 0.6); k.tube('#8a4b34', 0, 0.68, -0.1, r + 0.14, 0.2, r + 0.14, '#a8623f', long); k.tube(felt, 0, 0.88, -0.1, r, 0.03, r, shade(felt, 0.1), long);
}
/** A low table with a board on it, and something to sit on beside it. */
function low(k: Kit, pic: string, c: string, d: number, w: number): void {
  k.box(c, 0, 0, -0.1, w * 0.5, 0.45, d * 0.5); k.box(c, 0, 0.45, -0.1, w + 0.24, 0.2, d + 0.24, shade(c, 0.2)); k.lay(pic, 0, 0.66, -0.1, w, d); k.block(0, -0.1, w + 0.24, d + 0.24, 0.66);
}
const stool = (k: Kit, x: number, z: number, c: string): void => { k.tube('#5a2f24', x, 0, z, 0.3, 0.38); k.tube(c, x, 0.38, z, 0.42, 0.14); k.block(x, z, 0.8, 0.8, 0.52); };
/** Three sofas around a low table, open towards whoever comes. */
function sofas(k: Kit, c: string): void {
  const dark = shade(c, -0.25), soft = shade(c, 0.12);
  k.box(dark, 0, 0, -2.4, 6.4, 0.38, 1.1); k.box(dark, 0, 0.38, -2.86, 6.4, 0.75, 0.24, soft); k.block(0, -2.4, 6.4, 1.1, 0.52); k.block(0, -2.86, 6.4, 0.24, 1.13);
  for (const x of [-1.35, 0, 1.35]) { k.box(c, x, 0.38, -2.3, 1.29, 0.14, 0.88, soft); k.box(c, x, 0.55, -2.7, 1.24, 0.5, 0.14, soft); }
  for (const s of [-1, 1]) {
    k.box(dark, s * 2.68, 0, -0.1, 1.05, 0.38, 3.5); k.box(dark, s * 3.08, 0.38, -0.1, 0.24, 0.75, 3.5, soft); k.box(dark, s * 2.68, 0.38, 1.55, 1.05, 0.3, 0.22, soft); k.block(s * 2.68, -0.1, 1.05, 3.5, 0.52); k.block(s * 3.08, -0.1, 0.24, 3.5, 1.13); k.block(s * 2.68, 1.55, 1.05, 0.22, 0.68);
    for (const z of [-0.8, 0.6]) { k.box(c, s * 2.6, 0.38, z, 0.88, 0.14, 1.34, soft); k.box(c, s * 2.92, 0.55, z, 0.14, 0.5, 1.28, soft); }
    k.box('#ffd447', s * 2.75, 0.52, s < 0 ? 1.15 : -1.3, 0.42, 0.36, 0.2, '#ffe59a');
  }
  k.box('#5a2f24', 0, 0, 0.15, 1.2, 0.3, 0.7); k.box('#8a4b34', 0, 0.3, 0.15, 1.5, 0.1, 1, '#c98a5a'); k.block(0, 0.15, 1.3, 1, 0.4);
  k.tube('#fffdf5', -0.45, 0.4, 0.3, 0.12, 0.2, 0.14, '#7b4a2e'); k.tube('#fffdf5', 0.48, 0.4, 0.05, 0.12, 0.26, 0.14, '#ffd447'); k.tube('#2f9e77', 0.05, 0.4, 0.1, 0.17, 0.2, 0.2, '#56a46a');
  k.tube('#e0a94e', s2(k), 0, -2.75, 0.2, 0.08); k.tube('#e0a94e', s2(k), 0.08, -2.75, 0.05, 2, 0.05); k.neon('#fff0c8', s2(k), 2, -2.75, 0.55, 0.45, 0.55);
}
/** The lamp stands on the outer side. */
const s2 = (k: Kit): number => (k.p.of === 'sofa' ? -3.45 : 3.45);
function bench(k: Kit, x: number, z: number, c: string): void { k.box('#5b3b60', x, 0, z, 1.6, 0.35, 0.4); k.box(c, x, 0.35, z, 1.8, 0.12, 0.5); k.block(x, z, 1.8, 0.5, 0.47); }

const pot = (k: Kit, r: number, h: number, c = '#93424a'): void => k.tube(c, 0, 0, 0, r * 0.78, h, r, '#4b2a22');
const GREEN = ['#3f8a5a', '#56a46a', '#2f6f4d'];
/** What only looks nice. Each stands in the middle of its room; plan.ts says how much that is. */
const NICE: Record<DecorKind, (k: Kit) => void> = {
  palm(k) { k.R.plant(k.p.x, k.p.z); },
  ball(k) {
    pot(k, 0.42, 0.5, '#5b3b60'); k.box('#6b3f2a', 0, 0.5, 0, 0.12, 0.4, 0.12);
    for (const [y, w, c] of [[0.8, 0.62, 2], [0.96, 0.86, 0], [1.3, 0.86, 1], [1.6, 0.6, 0]]) k.box(GREEN[c], 0, y, 0, w, 0.34, w); k.block(0, 0, 0.8, 0.8);
  },
  cactus(k) {
    pot(k, 0.36, 0.4, '#d9803f'); k.box('#3f8a5a', 0, 0.4, 0, 0.32, 1.15, 0.32, '#56a46a');
    for (const [s, y] of [[-1, 0.8], [1, 0.95]]) { k.box('#3f8a5a', s * 0.27, y, 0, 0.3, 0.16, 0.2); k.box('#3f8a5a', s * 0.36, y, 0, 0.18, 0.42, 0.2, '#56a46a'); }
    k.box('#ff8fc7', 0, 1.55, 0, 0.18, 0.12, 0.18, '#ffd0e6'); k.block(0, 0, 0.75, 0.75, 1.6);
  },
  fern(k) {
    pot(k, 0.4, 0.35, '#225a66');
    for (let i = 0; i < 10; i++) { const a = (i / 10) * Math.PI * 2, c = GREEN[i % 3]; for (const [r, y, w] of [[0.18, 0.4, 0.2], [0.33, 0.58, 0.17], [0.48, 0.5, 0.14]]) k.box(c, Math.cos(a) * r, y + (i % 2) * 0.14, Math.sin(a) * r, w, 0.12, w); }
    k.box(GREEN[1], 0, 0.5, 0, 0.3, 0.45, 0.3); k.block(0, 0, 0.9, 0.9, 0.9);
  },
  flowers(k) {
    k.box('#8a4b34', 0, 0, 0, 2.3, 0.45, 0.7, '#4b2a22'); k.box('#e0a94e', 0, 0.36, 0, 2.36, 0.08, 0.76, '#4b2a22');
    for (let i = 0; i < 14; i++) { const x = -1 + (i % 7) * 0.33, z = i < 7 ? -0.16 : 0.16, h = 0.24 + ((i * 5) % 3) * 0.09; k.box(GREEN[i % 3], x, 0.42, z, 0.24, h, 0.24); k.box(['#ff6257', '#ffd23f', '#ff8fc7', '#fff6e2'][(i * 3) % 4], x, 0.42 + h, z, 0.19, 0.13, 0.19); }
    k.block(0, 0, 2.3, 0.7, 0.85);
  },
  hedge(k) { k.box('#5a2f24', 0, 0, 0, 3, 0.25, 0.66); for (let i = 0; i < 9; i++) k.box(GREEN[(i * 2) % 3], -1.3 + i * 0.325, 0.25, (i % 2) * 0.05, 0.34, 0.74 + (i % 3) * 0.04, 0.6); k.block(0, 0, 3, 0.66, 1); },
  tree(k) {
    k.box('#d8c39c', 0, 0, 0, 1.3, 0.5, 1.3, '#4b2a22'); k.box('#e0a94e', 0, 0.4, 0, 1.38, 0.1, 1.38, '#4b2a22'); k.box('#6b3f2a', 0, 0.5, 0, 0.24, 1.4, 0.24);
    for (const [x, y, z, w, c] of [[0, 1.6, 0, 1.6, 2], [-0.25, 2.1, 0.15, 1.3, 0], [0.3, 2.3, -0.1, 1.2, 1], [0, 2.85, 0, 0.9, 1], [0.5, 1.8, 0.45, 0.6, 0]]) k.box(GREEN[c], x, y, z, w, 0.66, w);
    for (const [x, y, z] of [[-0.6, 1.8, 0.81], [0.2, 1.75, 0.81], [0.1, 2.35, 0.81], [0.7, 2.5, 0.5]]) k.box('#ff9a3c', x, y, z, 0.18, 0.18, 0.12, '#ffc46b');
    k.block(0, 0, 1.3, 1.3);
  },
  bench(k) {
    for (const s of [-1, 1]) k.box('#5a2f24', s * 0.95, 0, 0, 0.16, 0.42, 0.7); k.box('#b52f3a', 0, 0.42, 0.05, 2.3, 0.14, 0.72, '#d9505a'); k.box('#5a2f24', 0, 0.56, -0.34, 2.3, 0.52, 0.12, '#e0a94e'); k.box('#b52f3a', 0, 0.62, -0.26, 2.1, 0.36, 0.08);
    k.block(0, 0, 2.3, 0.8, 0.56); k.block(0, -0.34, 2.3, 0.14, 1.08);
  },
  lamp(k) { k.tube('#e0a94e', 0, 0, 0, 0.32, 0.1); k.tube('#e0a94e', 0, 0.1, 0, 0.06, 2.1, 0.06); k.neon('#fff0c8', 0, 2.2, 0, 0.62, 0.55, 0.62); k.box('#e0a94e', 0, 2.75, 0, 0.7, 0.08, 0.7, '#ffd98a'); k.block(0, 0, 0.5, 0.5); },
  ropes(k) { const { x, z } = k.p; k.R.posts([[x - 1.5, z], [x, z], [x + 1.5, z]]); },
  stand(k) { k.tube('#5b3b60', 0, 0, 0, 0.36, 0.08); k.tube('#5b3b60', 0, 0.08, 0, 0.09, 0.8, 0.09); k.tube('#8a4b34', 0, 0.86, 0, 0.58, 0.1, 0.6, '#c98a5a'); k.tube('#fffdf5', -0.2, 0.96, 0.1, 0.12, 0.24, 0.14, '#ffd447'); k.tube('#e8483f', 0.22, 0.96, -0.08, 0.12, 0.3, 0.14, '#ffb0a8'); k.block(0, 0, 1.1, 1.1, 0.96); },
  tank(k) {
    k.box('#5a2f24', 0, 0, 0, 2.5, 0.7, 0.8, '#e0a94e'); k.neon('#5fc4e8', 0, 0.7, 0, 2.4, 0.95, 0.7); k.box('#e0a94e', 0, 1.65, 0, 2.5, 0.14, 0.8, '#ffd98a');
    k.neon('#e8d9a8', 0, 0.71, 0.36, 2.36, 0.14, 0.02); for (const [x, y, c] of [[-0.8, 1.2, '#ff8a3c'], [-0.1, 0.98, '#ffd23f'], [0.65, 1.3, '#ff6257'], [0.9, 1, '#ffffff']] as [number, number, string][]) { k.neon(c, x, y, 0.37, 0.28, 0.16, 0.02); k.neon(c, x + 0.19, y - 0.03, 0.37, 0.09, 0.22, 0.02); }
    for (const x of [-1, 0.3]) k.neon('#3f8a5a', x, 0.85, 0.36, 0.1, 0.5, 0.02);
    k.block(0, 0, 2.5, 0.8, 1.79);
  },
  statue(k) { // A cookie with a bite out of it, in gold.
    k.box('#efe2cb', 0, 0, 0, 1.5, 0.3, 1.5); k.box('#efe2cb', 0, 0.3, 0, 1.1, 0.7, 1.1); k.box('#e3b04f', 0, 0.94, 0, 1.24, 0.12, 1.24, '#ffd98a');
    COOKIE.forEach((row, r) => [...row].forEach((c, i) => { if (c !== ' ') k.box(c === 'o' ? '#8a5228' : '#e8b85a', (i - 4) * 0.22, 1.06 + (8 - r) * 0.22, 0, 0.22, 0.22, c === 'o' ? 0.44 : 0.36, '#ffdf90'); }));
    k.block(0, 0, 1.5, 1.5);
  },
  divider(k) { for (const x of [-1, 0, 1]) { k.box('#5a2f24', x, 0, (x % 2) * 0.05, 0.98, 2.05, 0.12, '#e0a94e'); k.box('#225a66', x, 0.2, (x % 2) * 0.05 + 0.02, 0.78, 1.65, 0.12); k.box('#e0a94e', x, 0.95, (x % 2) * 0.05 + 0.04, 0.3, 0.3, 0.12); } k.block(0, 0, 3, 0.3, 2.05); },
  rug(k) { for (const [c, w, d, h] of [['#3b1a26', 5, 3.4, 0.012], ['#e3b45c', 4.8, 3.2, 0.018], ['#7d2436', 4.5, 2.9, 0.024], ['#e3b45c', 3.5, 1.9, 0.03], ['#8f2f44', 3.38, 1.78, 0.036]] as [string, number, number, number][]) k.box(c, 0, 0, 0, w, h, d, c); },
};
const COOKIE = ['  xxxx   ', ' xxxoxx  ', 'xoxxxx   ', 'xxxxxxxx ', 'xxxoxxxxx', 'xxxxxxoxx', 'xoxxxxxxx', ' xxxxoxx ', '  xxxxx  '];
/** What a mod brings. Whatever of it is low enough is in the way, and one walks through below the rest. */
function fromParts(k: Kit, m: Made): void {
  const over = flat(k.p.of);
  for (const p of m.parts) {
    const all = piecesOf(m, p), low: Piece[] = [];
    for (const q of all) {
      if (q.s === 1) k.neon(q.c, q.x, q.y, q.z, q.w, q.h, q.d); else if (q.s === 2) k.tube(q.c, q.x, q.y, q.z, q.w, q.h, q.d, q.top ?? undefined); else k.box(q.c, q.x, q.y, q.z, q.w, q.h, q.d, q.top ?? undefined);
      if (!over && q.y < 1.9 && q.y + q.h > 0.35) low.push(q);
    }
    // Many of the same are in the way as one.
    const wide = (q: Piece): [number, number] => (q.s === 2 ? [Math.max(q.w, q.d), Math.max(q.w, q.d)] : [q.w / 2, q.d / 2]);
    if (low.length <= 12) { for (const q of low) { const [u, v] = wide(q), h = q.y + q.h; k.block(q.x, q.z, u * 2, v * 2, h < 3 ? h : undefined); } continue; }
    for (const side of p.twin ? [1, -1] : [0]) {
      let [a, b, c, d, h] = [Infinity, -Infinity, Infinity, -Infinity, 0];
      for (const q of low) { if (side && Math.sign(q.x || 1) !== side) continue; const [u, v] = wide(q); a = Math.min(a, q.x - u); b = Math.max(b, q.x + u); c = Math.min(c, q.z - v); d = Math.max(d, q.z + v); h = Math.max(h, q.y + q.h); }
      if (b > a) k.block((a + b) / 2, (c + d) / 2, b - a, d - c, h < 3 ? h : undefined);
    }
  }
}
