// The ten tables: what stands where. y goes down, the flippers are at the bottom. No table is like another inside.
import { TABLES, type TableId, type Tag } from './data';

export type P = [x: number, y: number];
export interface Wall { x1: number; y1: number; x2: number; y2: number; r: number; /** Lets balls through towards this side, and none back. */ only?: P; kind: 'wall' | 'pin' | 'gate' }
export interface Bump { x: number; y: number; r: number; tag: 'bump' | 'core'; pic: string }
export interface Flip { x: number; y: number; side: -1 | 1; len: number }
export interface Target { x1: number; y1: number; x2: number; y2: number; group: number; hp: number; /** Stays up when it is hit. */ stand?: boolean; brick?: boolean }
export interface Lamp { x: number; y: number; group: number; text: string }
export interface Hole { x: number; y: number; r: number; out: P; /** Comes out of this other hole. */ to?: number; lock?: boolean; tag: 'hole' | 'port' | 'lock' }
export interface Rail { at: P[]; tag: 'ramp' | 'up'; /** Where each point is along the way, and how long it is. */ way: number[]; long: number }
export interface Spin { x1: number; y1: number; x2: number; y2: number; tag: 'spin' | 'cross' }
export interface Magnet { x: number; y: number; r: number; /** When in the turn it begins, from 0 to 1. */ from: number }
export interface Ring { x: number; y: number; r: number; gaps: number; wide: number }
export interface Task { tag: Tag; n: number }
export interface Table {
  id: TableId; h: number; /** Where a ball waits for the plunger. */ lane: P;
  walls: Wall[]; lines: { at: P[]; r: number; kind: Wall['kind'] }[]; pins: { x: number; y: number; r: number }[]; bumps: Bump[]; slings: { a: P; b: P; c: P }[]; flips: Flip[]; targets: Target[]; lamps: Lamp[]; holes: Hole[]; rails: Rail[]; spins: Spin[]; magnets: Magnet[]; rings: Ring[];
  tasks: [Task, Task, Task];
}
/** The right wall of the field, and its middle. The lane of the plunger is on the other side. */
export const EDGE = 91, MID = 46.5;
const flipped = (x: number): number => 2 * MID - x;

class Draft {
  t: Table;
  private groups = 0;
  constructor(id: TableId, readonly h: number, tasks: Table['tasks']) {
    this.t = { id, h, lane: [94.5, h - 16], walls: [], lines: [], pins: [], bumps: [], slings: [], flips: [], targets: [], lamps: [], holes: [], rails: [], spins: [], magnets: [], rings: [], tasks };
    // Around it: both sides, the arch, the lane, and the flap that keeps balls out of the lane.
    this.wall([[2, h + 6], [2, 40], ...this.bow(50, 40, 48, 38, Math.PI, 2 * Math.PI, 44), [98, h + 6]]);
    this.wall([[EDGE, 34], [EDGE, h + 6]]);
    this.wall([[EDGE, h - 12.5], [98, h - 12.5]]);
    this.wall([[EDGE, 33.5], [97.3, 27.5]], 0.5, 'gate', [-0.69, -0.72]);
  }
  bow(x: number, y: number, rx: number, ry: number, a: number, b: number, n = 16): P[] { return Array.from({ length: n + 1 }, (_, i) => { const u = a + ((b - a) * i) / n; return [x + rx * Math.cos(u), y + ry * Math.sin(u)] as P; }); }
  wall(at: P[], r = 0.8, kind: Wall['kind'] = 'wall', only?: P): this {
    this.t.lines.push({ at, r, kind });
    for (let i = 1; i < at.length; i++) this.t.walls.push({ x1: at[i - 1][0], y1: at[i - 1][1], x2: at[i][0], y2: at[i][1], r, kind, only });
    return this;
  }
  pin(x: number, y: number, r = 1.2): this { this.t.pins.push({ x, y, r }); this.t.walls.push({ x1: x, y1: y, x2: x, y2: y, r, kind: 'pin' }); return this; }
  bump(x: number, y: number, r = 5.4, pic = 'popup', tag: Bump['tag'] = 'bump'): this { this.t.bumps.push({ x, y, r, tag, pic }); return this; }
  /** Targets in a line that go down one by one, or stand. */
  bank(from: P, to: P, n: number, stand = false): this {
    const g = this.groups++, gap = 0.12;
    for (let i = 0; i < n; i++) { const a = (i + gap) / n, b = (i + 1 - gap) / n; this.t.targets.push({ x1: from[0] + (to[0] - from[0]) * a, y1: from[1] + (to[1] - from[1]) * a, x2: from[0] + (to[0] - from[0]) * b, y2: from[1] + (to[1] - from[1]) * b, group: g, hp: 1, ...(stand && { stand }) }); }
    return this;
  }
  /** Lights in the floor, one letter each. */
  lamps(text: string, at: P[]): this { const g = this.groups++; at.forEach(([x, y], i) => this.t.lamps.push({ x, y, group: g, text: text[i] })); return this; }
  hole(x: number, y: number, out: P, more: Partial<Hole> = {}): this { this.t.holes.push({ x, y, r: 3.3, out, tag: 'hole', ...more }); return this; }
  rail(at: P[], tag: Rail['tag'] = 'ramp'): this {
    // Rounded, so that the ball does not turn on the spot.
    for (let k = 0; k < 3; k++) at = [at[0], ...at.slice(1).flatMap((q, i): P[] => { const p = at[i]; return [[p[0] * 0.75 + q[0] * 0.25, p[1] * 0.75 + q[1] * 0.25], [p[0] * 0.25 + q[0] * 0.75, p[1] * 0.25 + q[1] * 0.75]]; }), at[at.length - 1]];
    const way = [0]; for (let i = 1; i < at.length; i++) way.push(way[i - 1] + Math.hypot(at[i][0] - at[i - 1][0], at[i][1] - at[i - 1][1]));
    this.t.rails.push({ at, tag, way, long: way[way.length - 1] });
    return this;
  }
  /** Two walls that lead into a rail, closed at the back. */
  mouth(x: number, y: number, deep = 12, wide = 12): this { return this.wall([[x - wide / 2, y + 3], [x - wide / 2, y - deep], [x + wide / 2, y - deep], [x + wide / 2, y + 3]]); }
  spin(x1: number, y1: number, x2: number, y2: number, tag: Spin['tag'] = 'spin'): this { this.t.spins.push({ x1, y1, x2, y2, tag }); return this; }
  magnet(x: number, y: number, r: number, from: number): this { this.t.magnets.push({ x, y, r, from }); return this; }
  flip(x: number, y: number, side: -1 | 1, len = 17): this { this.t.flips.push({ x, y, side, len }); return this; }
  /** Two flippers with the lanes and slings beside them, `y` is where they are fixed. */
  bottom(y = this.h - 24, slings = true, ledge = true): this {
    for (const m of [(x: number) => x, flipped]) {
      const side = m(0) ? 1 : -1;
      this.flip(m(26.4), y, side);
      this.wall([[m(10), y - 28], [m(10), y - 10], [m(25.2), y - 1.8]]);
      if (!slings) continue;
      // What comes down along the side is thrown into the field and not out.
      if (ledge) this.wall([[m(2), y - 47], [m(8.6), y - 39], [m(2), y - 36]]);
      const a: P = [m(17.4), y - 31], b: P = [m(17.4), y - 14.6], c: P = [m(28.4), y - 8.8];
      this.wall([a, b, c]); this.t.slings.push({ a, b: c, c: b });
    }
    return this;
  }
  /** Two flippers right across the field, with nothing beside them: whoever falls through is one floor lower. */
  floor(y: number): this {
    for (const m of [(x: number) => x, flipped]) { this.flip(m(26.4), y, m(0) ? 1 : -1, 16); this.wall([[m(2), y - 14.5], [m(25.2), y - 1.8]]); }
    return this;
  }
}

const MAKE: Record<TableId, () => Table> = {
  // The usual one: three bumpers, three lights on top, a row of targets, a scoop and a lane with a spinner.
  home() {
    const d = new Draft('home', 180, [{ tag: 'bump', n: 25 }, { tag: 'bank', n: 14 }, { tag: 'spin', n: 22 }]).bottom();
    for (const x of [33, 42, 51, 60]) d.wall([[x, 19], [x, 28]]);
    d.lamps('WWW', [[37.5, 24], [46.5, 24], [55.5, 24]]);
    d.bump(33, 47).bump(60, 47).bump(46.5, 63);
    d.bank([5, 82], [5, 106], 3);
    d.hole(11, 60, [70, 30]).wall([[2, 66], [9, 67.5]]);
    d.wall([[79.5, 62], [79.5, 92]]).spin(80.3, 74, 90.2, 74);
    d.bank([22, 88], [29, 84], 1, true).bank([64, 84], [71, 88], 1, true);
    return d.t;
  },
  // Two raised tracks that cross each other and lead back to the flippers.
  servers() {
    const d = new Draft('servers', 180, [{ tag: 'ramp', n: 3 }, { tag: 'hole', n: 2 }, { tag: 'target', n: 3 }]).bottom();
    d.mouth(23, 92).mouth(70, 92);
    d.rail([[23, 91], [23, 66], [34, 46], [64, 40], [85, 56], [86, 92], [79.6, 116], [79.6, 127]]);
    d.rail([[70, 91], [70, 66], [59, 46], [29, 40], [8, 56], [7, 92], [13.4, 116], [13.4, 127]]);
    d.bump(34, 24, 5, 'video').bump(59, 24, 5, 'video');
    d.bank([39, 62], [54, 62], 3, true);
    d.hole(46.5, 80, [0, 110]).wall([[41.5, 84], [41.5, 74], [51.5, 74], [51.5, 84]]);
    d.pin(46.5, 104, 1.6);
    return d.t;
  },
  // A forest of pins. The ball drips through into five trays.
  spam() {
    const d = new Draft('spam', 180, [{ tag: 'peg', n: 170 }, { tag: 'lanes', n: 2 }, { tag: 'bump', n: 11 }]).bottom();
    for (let r = 0; r < 7; r++) for (let i = 0; i < 8; i++) {
      const x = 8 + i * 11 + (r % 2 ? 5.5 : 0), y = 34 + r * 9;
      if (x > 87 || (Math.abs(x - 22) < 9 && Math.abs(y - 61) < 9) || (Math.abs(x - 71) < 9 && Math.abs(y - 61) < 9)) continue;
      d.pin(x, y);
    }
    d.bump(22, 61, 4.6, 'note').bump(71, 61, 4.6, 'note').bump(46.5, 20, 4.6, 'note');
    for (const x of [19.8, 37.6, 55.4, 73.2]) d.wall([[x, 99], [x, 108]]);
    d.lamps('SPAM!', [[11, 104], [28.7, 104], [46.5, 104], [64.3, 104], [82, 104]]);
    return d.t;
  },
  // A dome with a core inside, behind three rows of bricks. Around the dome one can always get.
  firewall() {
    const d = new Draft('firewall', 180, [{ tag: 'brick', n: 20 }, { tag: 'core', n: 5 }, { tag: 'spin', n: 60 }]).bottom();
    d.wall([[13.5, 72], [13.5, 50], ...d.bow(MID, 50, 33, 35, Math.PI, 2 * Math.PI, 30).slice(1), [79.5, 72]]);
    for (const y of [54, 62, 70]) d.bank([14.8, y], [78.2, y], 7);
    for (const t of d.t.targets) { t.brick = true; t.group = 0; t.hp = t.y1 < 58 ? 2 : 1; }
    d.bump(MID, 32, 7, 'boss', 'core').pin(29, 38, 1.4).pin(64, 38, 1.4);
    d.spin(2.8, 58, 12.7, 58).spin(80.3, 58, 90.2, 58);
    d.pin(MID, 98, 1.6);
    return d.t;
  },
  // Four holes that lead to each other, around a hub.
  router() {
    const d = new Draft('router', 180, [{ tag: 'port', n: 13 }, { tag: 'bump', n: 25 }, { tag: 'target', n: 8 }]).bottom();
    d.hole(15, 44, [70, 40], { to: 3, tag: 'port' }).hole(78, 44, [-70, 40], { to: 2, tag: 'port' }).hole(17, 96, [90, -130], { to: 1, tag: 'port' }).hole(76, 96, [-90, -130], { to: 0, tag: 'port' });
    d.bump(MID, 62, 7, 'captcha');
    for (const [x, y, a, b] of [[27, 46, 35, 51], [66, 46, 58, 51], [27, 79, 35, 74], [66, 79, 58, 74]]) d.wall([[x, y], [a, b]], 1.1);
    d.bump(33, 28, 4.4, 'crumb').bump(60, 28, 4.4, 'crumb');
    d.bank([5, 62], [5, 80], 2, true).bank([88, 62], [88, 80], 2, true);
    for (const t of d.t.targets) t.group = 0;
    d.pin(MID, 100, 1.6);
    return d.t;
  },
  // Two narrow tables side by side, with a door between them. Each has its own pair of flippers.
  split() {
    const d = new Draft('split', 180, [{ tag: 'cross', n: 4 }, { tag: 'bank', n: 12 }, { tag: 'hole', n: 4 }]);
    d.wall([[MID, 40], [MID, 84]], 1.1).wall([[MID, 100], [MID, 186]], 1.1).spin(MID, 85, MID, 99, 'cross');
    for (const [a, b] of [[2, MID], [MID, EDGE]]) {
      d.flip(a + 6.9, 156, -1, 12).flip(b - 6.9, 156, 1, 12);
      d.wall([[a, 150.5], [a + 6, 154.4]]).wall([[b, 150.5], [b - 6, 154.4]]);
    }
    d.bump(24, 52, 5.4, 'cookie').bank([5, 70], [5, 94], 3).pin(15, 112, 1.6).pin(34, 112, 1.6).bank([19, 78], [30, 78], 2, true);
    d.bump(62, 48, 4.6, 'cookie').bump(77, 58, 4.6, 'cookie').hole(84, 84, [-110, -40]).wall([[EDGE, 90], [82, 91.5]]).pin(60, 112, 1.6).pin(77, 112, 1.6).bank([60, 80], [70, 76], 2, true);
    d.lamps('AB', [[24, 28], [69, 28]]);
    return d.t;
  },
  // A ring that turns, with two doors. The core is inside.
  loading() {
    const d = new Draft('loading', 180, [{ tag: 'core', n: 7 }, { tag: 'bank', n: 4 }, { tag: 'spin', n: 60 }]).bottom();
    d.t.rings.push({ x: MID, y: 60, r: 21, gaps: 2, wide: 1.0 });
    d.bump(MID, 60, 5, 'timer', 'core');
    d.wall([[13, 48], [13, 72]]).wall([[80, 48], [80, 72]]).spin(2.8, 60, 12.2, 60).spin(80.8, 60, 90.2, 60);
    d.bank([5, 84], [5, 104], 2).bank([88, 84], [88, 104], 2);
    for (const t of d.t.targets) t.group = 0;
    d.lamps('GO', [[36, 20], [57, 20]]).wall([[MID, 15], [MID, 26]]);
    d.pin(27, 96, 1.6).pin(66, 96, 1.6);
    return d.t;
  },
  // Three floors, almost twice as long as the others. Lifts lead up, falling leads down.
  scroll() {
    const d = new Draft('scroll', 330, [{ tag: 'up', n: 1 }, { tag: 'bump', n: 70 }, { tag: 'bank', n: 5 }]).bottom().floor(120).floor(215);
    d.wall([[33, 18], [33, 27]]).wall([[60, 18], [60, 27]]).lamps('TOP', [[25, 24], [MID, 24], [68, 24]]);
    d.bump(30, 50).bump(63, 50).bump(MID, 66, 5.4, 'banner');
    d.bank([5, 150], [5, 174], 3).bump(66, 152, 5, 'note').wall([[29, 146], [40, 150]]).pin(MID, 172, 1.6);
    d.bump(MID, 238, 5, 'crumb').bank([24, 246], [32, 242], 2, true);
    d.mouth(79, 262, 10).rail([[79, 261], [79, 236], [84, 214], [84, 190], [70, 168]], 'up');
    d.mouth(79, 172, 10).rail([[79, 171], [79, 146], [84, 120], [84, 96], [72, 76]], 'up');
    return d.t;
  },
  // Magnets under the floor take turns and bend the way of the ball.
  feed() {
    const d = new Draft('feed', 180, [{ tag: 'magnet', n: 35 }, { tag: 'lanes', n: 5 }, { tag: 'hole', n: 2 }]).bottom();
    d.magnet(24, 52, 19, 0).magnet(69, 52, 19, 1 / 3).magnet(MID, 86, 19, 2 / 3);
    d.lamps('LIKES', [[24, 38], [69, 38], [12, 78], [81, 78], [MID, 102]]);
    d.hole(MID, 30, [0, 70]).wall([...d.bow(MID, 30, 8, 8, Math.PI, 2 * Math.PI, 12)]);
    d.pin(33, 66, 1.4).pin(60, 66, 1.4).pin(24, 52, 1.4).pin(69, 52, 1.4);
    d.bump(8.5, 100, 4, 'crumb').bump(84.5, 100, 4, 'crumb');
    return d.t;
  },
  // Many bumpers, two more flippers half way up, and a room that keeps two balls and lets three out.
  chat() {
    const d = new Draft('chat', 180, [{ tag: 'bump', n: 150 }, { tag: 'lock', n: 8 }, { tag: 'multi', n: 2 }]).bottom();
    for (const [x, y] of [[32, 34], [MID, 30], [61, 34], [25, 48], [MID, 46], [68, 48], [36, 60], [57, 60]]) d.bump(x, y, 4.3, 'note');
    d.wall([[2, 86], [9, 90]]).wall([[EDGE, 86], [84, 90]]).flip(10.4, 91, -1, 13).flip(82.6, 91, 1, 13);
    d.hole(MID, 84, [40, 90], { lock: true, tag: 'lock' }).wall([[41, 88], [41, 78], [52, 78], [52, 88]]);
    return d.t;
  },
};
const made = new Map<TableId, Table>();
export function table(id: TableId): Table { let t = made.get(id); if (!t) made.set(id, (t = MAKE[id]())); return t; }
export const all = (): Table[] => TABLES.map(table);
