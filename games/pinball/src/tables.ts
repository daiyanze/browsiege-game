// The ten tables: what stands where. y goes down, the flippers are at the bottom. No table is like another inside.
import { R, TABLES, type TableId, type Tag } from './data';

export type P = [x: number, y: number];
export interface Wall { x1: number; y1: number; x2: number; y2: number; r: number; /** Lets balls through towards this side, and none back. */ only?: P; kind: 'wall' | 'pin' | 'gate' }
export interface Bump { x: number; y: number; r: number; tag: 'bump' | 'core'; pic: string; /** Goes round this place, `v` radians a second. */ turn?: { x: number; y: number; r: number; v: number; a: number } }
export interface Flip { x: number; y: number; side: -1 | 1; len: number }
export interface Target { x1: number; y1: number; x2: number; y2: number; group: number; hp: number; /** Stays up when it is hit. */ stand?: boolean; brick?: boolean; /** Goes to and fro, this far each way. */ move?: { dx: number; dy: number; secs: number } }
export interface Lamp { x: number; y: number; group: number; text: string; /** All of these lit bring back the kickers and the post. */ guard?: boolean }
export interface Hole { x: number; y: number; r: number; out: P; /** Comes out of this other hole. */ to?: number; lock?: boolean; /** Turns to and fro around `dir` and shoots. */ gun?: { dir: number; sweep: number }; /** The mouth of this beast. */ beast?: number; tag: 'hole' | 'port' | 'lock' | 'cannon' | 'eat' }
export interface Rail { at: P[]; tag: 'ramp' | 'up'; /** Where each point is along the way, and how long it is. */ way: number[]; long: number; /** Two that begin at the same place take turns. */ fork?: 0 | 1 }
export interface Spin { x1: number; y1: number; x2: number; y2: number; tag: 'spin' | 'cross' }
export interface Magnet { x: number; y: number; r: number; /** When in the turn it begins, from 0 to 1. */ from: number }
export interface Ring { x: number; y: number; r: number; gaps: number; wide: number }
/** A ball in a cage: it only moves along (ux, uy), and pays when it gets to the end. */
export interface Captive { x: number; y: number; ux: number; uy: number; long: number }
/** Its mouth is at the bottom, `y`. */
export interface Beast { x: number; y: number; w: number; h: number }
export interface Disc { x: number; y: number; r: number }
/** A light in front of a shot. One is lit at a time, and that shot pays a jackpot. */
export interface Arrow { x: number; y: number; dir: number; tag: Tag; /** -1: any of these. */ id: number }
export interface Task { tag: Tag; n: number }
export interface Table {
  id: TableId; h: number; /** Where a ball waits for the plunger. */ lane: P;
  walls: Wall[]; lines: { at: P[]; r: number; kind: Wall['kind'] }[]; pins: { x: number; y: number; r: number }[]; bumps: Bump[]; slings: { a: P; b: P; c: P }[]; flips: Flip[]; targets: Target[]; lamps: Lamp[]; holes: Hole[]; rails: Rail[]; spins: Spin[]; magnets: Magnet[]; rings: Ring[]; captives: Captive[]; beasts: Beast[]; discs: Disc[]; arrows: Arrow[];
  /** Kickers in the outer lanes, posts between the flippers, and where the lights of the tasks are. */ kicks: boolean; posts: P[]; dial: P | null;
  tasks: [Task, Task, Task];
}
/** The right wall of the field, and its middle. The lane of the plunger is on the other side. */
export const EDGE = 91, MID = 46.5;
const flipped = (x: number): number => 2 * MID - x;

class Draft {
  t: Table;
  private groups = 0;
  constructor(id: TableId, readonly h: number, tasks: Table['tasks']) {
    this.t = { id, h, lane: [94.5, h - 16], walls: [], lines: [], pins: [], bumps: [], slings: [], flips: [], targets: [], lamps: [], holes: [], rails: [], spins: [], magnets: [], rings: [], captives: [], beasts: [], discs: [], arrows: [], kicks: false, posts: [], dial: null, tasks };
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
  /** Catches the ball and lets the player aim. `dir` in radians, up is -π/2. */
  gun(x: number, y: number, dir: number, sweep = 0.5): this { return this.hole(x, y, [0, 0], { tag: 'cannon', gun: { dir, sweep } }); }
  beast(x: number, y: number, w = 17, h = 14): this {
    const l = x - w / 2, r = x + w / 2;
    this.t.walls.push(...([[l, y, l, y - h], [l, y - h, x, y - h - 4], [x, y - h - 4, r, y - h], [r, y - h, r, y]] as const).map(([x1, y1, x2, y2]) => ({ x1, y1, x2, y2, r: 0.8, kind: 'wall' as const })));
    this.t.beasts.push({ x, y, w, h });
    return this.hole(x, y - 5.5, [0, 95], { r: 5, tag: 'eat', beast: this.t.beasts.length - 1 });
  }
  captive(x: number, y: number, dir: number, long = 11): this {
    const ux = Math.cos(dir), uy = Math.sin(dir), side = R + 1.3, at = (a: number, b: number): P => [x + ux * a - uy * b, y + uy * a + ux * b], end = long + R + 1;
    this.t.captives.push({ x, y, ux, uy, long });
    return this.wall([at(1.4, -side), at(end, -side), at(end, side), at(1.4, side)], 0.7);
  }
  disc(x: number, y: number, r = 9): this { this.t.discs.push({ x, y, r }); return this; }
  /** One target that goes to and fro. */
  mover(x: number, y: number, dx: number, dy = 0, secs = 5, half = 4): this { const up = dy ? half : 0, w = dy ? 0 : half; this.t.targets.push({ x1: x - w, y1: y - up, x2: x + w, y2: y + up, group: this.groups++, hp: 1, stand: true, move: { dx, dy, secs } }); return this; }
  /** A bumper that goes round a place. */
  moon(x: number, y: number, r: number, v: number, a: number, size = 2.8, pic = 'note'): this { this.t.bumps.push({ x: x + r * Math.cos(a), y: y + r * Math.sin(a), r: size, tag: 'bump', pic, turn: { x, y, r, v, a } }); return this; }
  arrow(x: number, y: number, to: P, tag: Tag, id = -1): this { this.t.arrows.push({ x, y, dir: Math.atan2(to[1] - y, to[0] - x), tag, id }); return this; }
  rail(at: P[], tag: Rail['tag'] = 'ramp', fork?: 0 | 1): this {
    // Rounded, so that the ball does not turn on the spot.
    for (let k = 0; k < 3; k++) at = [at[0], ...at.slice(1).flatMap((q, i): P[] => { const p = at[i]; return [[p[0] * 0.75 + q[0] * 0.25, p[1] * 0.75 + q[1] * 0.25], [p[0] * 0.25 + q[0] * 0.75, p[1] * 0.25 + q[1] * 0.75]]; }), at[at.length - 1]];
    const way = [0]; for (let i = 1; i < at.length; i++) way.push(way[i - 1] + Math.hypot(at[i][0] - at[i - 1][0], at[i][1] - at[i - 1][1]));
    this.t.rails.push({ at, tag, way, long: way[way.length - 1], ...(fork !== undefined && { fork }) });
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
      if (ledge) this.wall([[m(2), y - 47], [m(8.6), y - 39], [m(2), y - 27]]);
      const a: P = [m(17.4), y - 31], b: P = [m(17.4), y - 14.6], c: P = [m(28.4), y - 8.8];
      this.wall([a, b, c]); this.t.slings.push({ a, b: c, c: b });
    }
    this.t.posts.push([MID, y + 10.5]);
    if (slings) {
      this.t.kicks = true; this.t.dial = [MID, y - 36];
      this.lamps('BACK', [[6, y - 20], [13.8, y - 24], [flipped(13.8), y - 24], [flipped(6), y - 20]]);
      for (const l of this.t.lamps.slice(-4)) l.guard = true;
    }
    return this;
  }
  /** Two flippers right across the field, with nothing beside them: whoever falls through is one floor lower. */
  floor(y: number): this {
    for (const m of [(x: number) => x, flipped]) { this.flip(m(26.4), y, m(0) ? 1 : -1, 16); this.wall([[m(2), y - 14.5], [m(25.2), y - 1.8]]); }
    return this;
  }
}

/** Straight up, and the ways out of the raised tracks: down into the lanes beside the flippers. */
const UP = -Math.PI / 2, IN: P = [13.8, 164], OUT: P = [79.2, 164];
const MAKE: Record<TableId, () => Table> = {
  // The usual one: three bumpers, three lights on top, a row of targets, a scoop and a lane with a spinner. A beast in the middle.
  home() {
    const d = new Draft('home', 214, [{ tag: 'bump', n: 12 }, { tag: 'ramp', n: 2 }, { tag: 'eat', n: 3 }]).bottom();
    for (const x of [33, 42, 51, 60]) d.wall([[x, 19], [x, 28]]);
    d.lamps('WWW', [[37.5, 24], [46.5, 24], [55.5, 24]]);
    d.bump(33, 45).bump(60, 45).bump(46.5, 60);
    d.bank([5, 82], [5, 106], 3);
    d.hole(11, 60, [70, 30]).wall([[2, 66], [9, 67.5]]);
    d.wall([[79.5, 58], [79.5, 92]]).spin(80.3, 70, 90.2, 70);
    d.beast(43, 98);
    d.bank([24, 92], [30, 88], 1, true);
    d.captive(20, 128, UP - 0.25);
    d.mouth(68, 116).rail([[68, 115], [68, 94], [66, 70], [56, 34], [30, 30], [9, 48], [7, 110], [13.8, 142], IN]);
    d.arrow(43, 112, [43, 98], 'eat').arrow(65, 131, [68, 116], 'ramp').arrow(82, 106, [85, 80], 'spin').arrow(14, 98, [5, 94], 'bank').arrow(26, 140, [20, 128], 'captive');
    return d.t;
  },
  // Two raised tracks that cross each other and lead back to the flippers, a fan in the floor and a cannon.
  servers() {
    const d = new Draft('servers', 214, [{ tag: 'ramp', n: 3 }, { tag: 'cannon', n: 5 }, { tag: 'target', n: 5 }]).bottom();
    d.mouth(23, 112).mouth(70, 112);
    d.rail([[23, 111], [23, 80], [34, 50], [64, 40], [86, 58], [87, 110], [79.2, 142], OUT]);
    d.rail([[70, 111], [70, 80], [59, 50], [29, 40], [7, 58], [6, 110], [13.8, 142], IN], 'ramp', 0);
    d.rail([[70, 111], [70, 88], [62, 74], [46.5, 58], [46.5, 22]], 'ramp', 1);
    d.bump(30, 26, 5, 'video').bump(63, 26, 5, 'video');
    d.bank([39, 70], [54, 70], 3, true).mover(MID, 46, 20, 0, 6);
    d.gun(46.5, 92, UP, 0.55).wall([[41.5, 96], [41.5, 90]]).wall([[51.5, 96], [51.5, 90]]);
    d.disc(MID, 124, 10);
    d.captive(12, 122, UP + 0.12, 10);
    d.arrow(26, 126, [23, 112], 'ramp', 0).arrow(67, 126, [70, 112], 'ramp').arrow(MID, 106, [MID, 92], 'cannon').arrow(15, 137, [12, 122], 'captive');
    return d.t;
  },
  // A forest of pins. The ball drips through into five trays, a filter moves below them and a track leads back to the top.
  spam() {
    const d = new Draft('spam', 214, [{ tag: 'peg', n: 170 }, { tag: 'lanes', n: 2 }, { tag: 'mover', n: 16 }]).bottom();
    for (let r = 0; r < 7; r++) for (let i = 0; i < 8; i++) {
      const x = 8 + i * 11 + (r % 2 ? 5.5 : 0), y = 34 + r * 9;
      if (x > 87 || (Math.abs(x - 22) < 9 && Math.abs(y - 61) < 9) || (Math.abs(x - 71) < 9 && Math.abs(y - 61) < 9) || (Math.abs(x - MID) < 9 && Math.abs(y - 52) < 8)) continue;
      d.pin(x, y);
    }
    d.bump(22, 61, 4.6, 'note').bump(71, 61, 4.6, 'note').bump(46.5, 20, 4.6, 'note').disc(MID, 53, 8);
    for (const x of [19.8, 37.6, 55.4, 73.2]) d.wall([[x, 99], [x, 108]]);
    d.lamps('SPAM!', [[11, 104], [28.7, 104], [46.5, 104], [64.3, 104], [82, 104]]);
    d.mover(MID, 119, 19, 0, 5, 5);
    d.mouth(22, 132, 9).rail([[22, 131], [22, 112], [5, 90], [5, 40], [20, 14], [36, 10]]);
    d.captive(76, 134, UP + 0.2, 10);
    d.arrow(25, 146, [22, 132], 'ramp').arrow(MID, 132, [MID, 119], 'mover').arrow(71, 147, [76, 134], 'captive');
    return d.t;
  },
  // A dome with a core inside, two guards around it and three rows of bricks in front. A cannon under the left lane.
  firewall() {
    const d = new Draft('firewall', 214, [{ tag: 'brick', n: 12 }, { tag: 'core', n: 2 }, { tag: 'cannon', n: 6 }]).bottom();
    d.wall([[13.5, 80], [13.5, 50], ...d.bow(MID, 50, 33, 35, Math.PI, 2 * Math.PI, 30).slice(1), [79.5, 80]]);
    for (const y of [62, 70, 78]) d.bank([14.8, y], [78.2, y], 7);
    for (const t of d.t.targets) { t.brick = true; t.group = 0; t.hp = 1; }
    d.bump(MID, 36, 6.4, 'boss', 'core').moon(MID, 36, 15.2, 1.5, 0).moon(MID, 36, 15.2, 1.5, Math.PI);
    d.spin(2.8, 62, 12.7, 62).spin(80.3, 62, 90.2, 62);
    d.gun(8.5, 116, UP + 0.75, 0.42);
    d.beast(MID, 116, 18, 13);
    d.captive(80, 118, UP + 0.1, 10);
    d.bank([24, 112], [30, 108], 1, true).bank([63, 108], [69, 112], 1, true);
    d.arrow(15, 130, [8.5, 116], 'cannon').arrow(MID, 130, [MID, 116], 'eat').arrow(76, 132, [80, 118], 'captive').arrow(8, 92, [8, 62], 'spin', 0).arrow(85, 92, [85, 62], 'spin', 1);
    return d.t;
  },
  // Four holes that lead to each other, around a hub. One track in the middle sends balls left and right in turn.
  router() {
    const d = new Draft('router', 214, [{ tag: 'port', n: 7 }, { tag: 'captive', n: 4 }, { tag: 'ramp', n: 11 }]).bottom();
    d.hole(15, 44, [70, 40], { to: 3, tag: 'port' }).hole(78, 44, [-70, 40], { to: 2, tag: 'port' }).hole(13, 98, [90, -130], { to: 1, tag: 'port' }).hole(80, 98, [-90, -130], { to: 0, tag: 'port' });
    d.bump(MID, 62, 7, 'captcha');
    for (const [x, y, a, b] of [[27, 46, 35, 51], [66, 46, 58, 51], [27, 79, 35, 74], [66, 79, 58, 74]]) d.wall([[x, y], [a, b]], 1.1);
    d.bump(33, 28, 4.4, 'crumb').bump(60, 28, 4.4, 'crumb');
    d.bank([5, 62], [5, 80], 2, true).bank([88, 62], [88, 80], 2, true);
    for (const t of d.t.targets) t.group = 0;
    d.mouth(MID, 114, 11);
    d.rail([[MID, 113], [MID, 94], [36, 84], [20, 90], [6, 112], [13.8, 142], IN], 'ramp', 0);
    d.rail([[MID, 113], [MID, 94], [57, 84], [73, 90], [87, 112], [79.2, 142], OUT], 'ramp', 1);
    d.captive(25, 122, UP - 0.35).captive(68, 122, UP + 0.35);
    d.mover(MID, 88, 14, 0, 4.5);
    d.arrow(MID, 128, [MID, 114], 'ramp').arrow(30, 135, [25, 122], 'captive', 0).arrow(63, 135, [68, 122], 'captive', 1).arrow(18, 111, [13, 98], 'port', 2).arrow(75, 111, [80, 98], 'port', 3);
    return d.t;
  },
  // Two narrow tables side by side, with a door between them and a track over the wall. Each has its own pair of flippers.
  split() {
    const d = new Draft('split', 214, [{ tag: 'cross', n: 3 }, { tag: 'mover', n: 6 }, { tag: 'disc', n: 30 }]);
    d.wall([[MID, 40], [MID, 84]], 1.1).wall([[MID, 100], [MID, 220]], 1.1).spin(MID, 85, MID, 99, 'cross');
    for (const [a, b] of [[2, MID], [MID, EDGE]]) {
      d.flip(a + 6.9, 190, -1, 12).flip(b - 6.9, 190, 1, 12);
      d.wall([[a, 184.5], [a + 6, 188.4]]).wall([[b, 184.5], [b - 6, 188.4]]);
      d.t.posts.push([(a + b) / 2, 198.5]);
    }
    d.beast(25, 66).bank([5, 78], [5, 102], 3).disc(24, 122, 9).pin(10, 146, 1.6).pin(38, 146, 1.6).bank([19, 90], [30, 90], 2, true);
    d.bump(62, 44, 4.6, 'cookie').bump(77, 52, 4.6, 'cookie').bump(64, 62, 4.6, 'cookie').gun(84, 84, Math.PI + 0.55, 0.5).wall([[EDGE, 90], [82, 91.5]]).mover(68, 104, 11, 0, 4).pin(84, 146, 1.6);
    d.mouth(56, 134, 11, 11).rail([[56, 133], [56, 112], [50, 88], [40, 60], [26, 30], [14, 40]]);
    d.captive(78, 132, UP + 0.15, 10);
    d.lamps('AB', [[24, 28], [69, 28]]).lamps('BACK', [[14, 160], [34, 160], [59, 160], [79, 160]]);
    for (const l of d.t.lamps.slice(-4)) l.guard = true;
    d.arrow(25, 80, [25, 66], 'eat').arrow(38, 110, [MID, 92], 'cross').arrow(59, 147, [56, 134], 'ramp').arrow(74, 145, [78, 132], 'captive').arrow(76, 94, [84, 84], 'cannon');
    return d.t;
  },
  // A ring that turns, with two doors. The core is inside, and two dots go round it.
  loading() {
    const d = new Draft('loading', 214, [{ tag: 'core', n: 4 }, { tag: 'disc', n: 24 }, { tag: 'ramp', n: 2 }]).bottom();
    d.t.rings.push({ x: MID, y: 60, r: 21, gaps: 2, wide: 1.0 });
    d.bump(MID, 60, 4.6, 'timer', 'core').moon(MID, 60, 12.4, -1.8, 0, 2.6, 'crumb').moon(MID, 60, 12.4, -1.8, Math.PI, 2.6, 'crumb');
    d.wall([[13, 48], [13, 72]]).wall([[80, 48], [80, 72]]).spin(2.8, 60, 12.2, 60).spin(80.8, 60, 90.2, 60);
    d.bank([5, 84], [5, 104], 2).bank([88, 84], [88, 104], 2);
    for (const t of d.t.targets) t.group = 0;
    d.lamps('GO', [[36, 20], [57, 20]]).wall([[MID, 15], [MID, 26]]);
    d.disc(24, 100, 9).disc(69, 98, 9);
    d.captive(29, 128, UP - 0.15, 10);
    d.gun(11, 122, UP + 0.5, 0.35);
    d.mouth(69, 124, 10, 13).rail([[69, 123], [69, 106], [86, 80], [86, 40], [64, 10], [30, 10], [7, 40], [6, 110], [13.8, 142], IN]);
    d.arrow(MID, 104, [MID, 82], 'core').arrow(33, 141, [29, 128], 'captive').arrow(16, 136, [11, 122], 'cannon').arrow(66, 138, [69, 124], 'ramp').arrow(8, 78, [8, 60], 'spin', 0).arrow(85, 78, [85, 60], 'spin', 1);
    return d.t;
  },
  // Three floors, almost twice as long as the others. Lifts lead up, the lowest one to either floor. Falling leads down.
  scroll() {
    const d = new Draft('scroll', 364, [{ tag: 'up', n: 1 }, { tag: 'bump', n: 65 }, { tag: 'eat', n: 4 }]).bottom().floor(120).floor(222);
    d.wall([[33, 18], [33, 27]]).wall([[60, 18], [60, 27]]).lamps('TOP', [[25, 24], [MID, 24], [68, 24]]);
    d.bump(28, 46).bump(65, 46).bump(MID, 62, 5.4, 'banner').moon(MID, 62, 15, 1.4, 0).bank([5, 66], [5, 90], 3);
    d.bank([5, 146], [5, 164], 2).gun(8.5, 186, UP + 0.45, 0.4).mover(44, 142, 18, 0, 5).beast(43, 176).pin(62, 160, 1.6);
    d.bump(30, 250, 5, 'crumb').bump(56, 246, 5, 'note').disc(44, 272, 10).captive(20, 290, UP - 0.15).bank([5, 252], [5, 268], 2);
    d.mouth(78, 286, 10).rail([[78, 285], [78, 254], [84, 226], [84, 194], [72, 172]], 'up', 0).rail([[78, 285], [78, 254], [85, 226], [86, 150], [86, 70], [74, 36], [58, 34]], 'up', 1);
    d.mouth(79, 176, 10).rail([[79, 175], [79, 150], [84, 120], [84, 96], [70, 78]], 'up');
    d.arrow(74, 299, [78, 286], 'up').arrow(25, 303, [20, 290], 'captive').arrow(43, 190, [43, 176], 'eat').arrow(74, 189, [79, 176], 'up', 2).arrow(15, 198, [8.5, 186], 'cannon');
    return d.t;
  },
  // Magnets under the floor take turns and bend the way of the ball, plates throw it about.
  feed() {
    const d = new Draft('feed', 214, [{ tag: 'magnet', n: 24 }, { tag: 'lanes', n: 3 }, { tag: 'ramp', n: 2 }]).bottom();
    d.magnet(24, 52, 19, 0).magnet(69, 52, 19, 1 / 3).magnet(MID, 86, 19, 2 / 3);
    d.lamps('LIKES', [[24, 38], [69, 38], [12, 78], [81, 78], [MID, 102]]);
    d.hole(MID, 30, [0, 70]).wall([...d.bow(MID, 30, 8, 8, Math.PI, 2 * Math.PI, 12)]);
    d.pin(24, 52, 1.4).pin(69, 52, 1.4).moon(24, 52, 10, 1.7, 0, 2.6, 'crumb').moon(69, 52, 10, -1.7, 1, 2.6, 'crumb');
    d.disc(MID, 62, 8).pin(33, 72, 1.4).pin(60, 72, 1.4);
    d.bump(8.5, 98, 4, 'crumb').bump(84.5, 98, 4, 'crumb');
    d.mouth(22, 122).rail([[22, 121], [22, 96], [30, 70], [44, 44], [70, 34], [86, 52], [87, 110], [79.2, 142], OUT]);
    d.mover(MID, 116, 13, 0, 4);
    d.gun(80, 120, UP - 0.5, 0.45);
    d.arrow(25, 136, [22, 122], 'ramp').arrow(MID, 129, [MID, 116], 'mover').arrow(73, 133, [80, 120], 'cannon').arrow(MID, 48, [MID, 30], 'hole', 0);
    return d.t;
  },
  // Many bumpers, two more flippers half way up, and a room that keeps two balls and lets three out.
  chat() {
    const d = new Draft('chat', 214, [{ tag: 'bump', n: 60 }, { tag: 'lock', n: 2 }, { tag: 'eat', n: 2 }]).bottom();
    for (const [x, y] of [[32, 34], [MID, 30], [61, 34], [25, 48], [MID, 46], [68, 48], [36, 60], [57, 60]]) d.bump(x, y, 4.3, 'note');
    d.wall([[2, 90], [9, 94]]).wall([[EDGE, 90], [84, 94]]).flip(10.4, 95, -1, 13).flip(82.6, 95, 1, 13);
    d.hole(MID, 84, [40, 90], { lock: true, tag: 'lock' }).wall([[41, 88], [41, 78], [52, 78], [52, 88]]);
    d.mouth(66, 82, 8, 11).rail([[66, 81], [66, 60], [74, 22], [46, 10], [18, 22], [6, 60], [6, 112], [13.8, 142], IN]);
    d.bank([5, 58], [5, 76], 2);
    d.beast(21, 126, 18, 14).captive(74, 130, UP + 0.2, 10).disc(MID, 114, 9);
    d.arrow(26, 139, [21, 126], 'eat').arrow(70, 143, [74, 130], 'captive').arrow(64, 104, [66, 82], 'ramp').arrow(MID, 98, [MID, 84], 'lock');
    return d.t;
  },
};
const made = new Map<TableId, Table>();
export function table(id: TableId): Table { let t = made.get(id); if (!t) made.set(id, (t = MAKE[id]())); return t; }
export const all = (): Table[] => TABLES.map(table);
