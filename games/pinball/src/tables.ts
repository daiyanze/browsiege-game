// The ten tables: what stands where. y goes down, the flippers are at the bottom. No table is like another inside.
import { R, TABLES, type TableId, type Tag } from './data';
import { hyp } from '../../../shared/content/hyp';

export type P = [x: number, y: number];
/** Stands on the deck, the raised second floor over a part of the table. Only balls up there meet it. */
export interface Up { deck?: boolean }
export interface Wall extends Up { x1: number; y1: number; x2: number; y2: number; r: number; /** Lets balls through towards this side, and none back. */ only?: P; kind: 'wall' | 'pin' | 'gate' }
export interface Bump extends Up { x: number; y: number; r: number; tag: 'bump' | 'core'; pic: string; /** Goes round this place, `v` radians a second. */ turn?: { x: number; y: number; r: number; v: number; a: number } }
export interface Flip extends Up { x: number; y: number; side: -1 | 1; len: number }
export interface Target extends Up { x1: number; y1: number; x2: number; y2: number; group: number; hp: number; /** Stays up when it is hit. */ stand?: boolean; brick?: boolean; /** Goes to and fro, this far each way. */ move?: { dx: number; dy: number; secs: number } }
export interface Lamp { x: number; y: number; group: number; text: string; /** All of these lit bring back the kickers and the post. */ guard?: boolean }
export interface Hole extends Up { x: number; y: number; r: number; out: P; /** Comes out of this other hole. */ to?: number; lock?: boolean; /** Turns to and fro around `dir` and shoots. */ gun?: { dir: number; sweep: number }; /** The mouth of this beast. */ beast?: number; tag: 'hole' | 'port' | 'lock' | 'cannon' | 'eat' }
export interface Rail { at: P[]; tag: 'ramp' | 'up' | 'deck'; /** Where each point is along the way, and how long it is. */ way: number[]; long: number; /** Leads onto the deck. */ deck?: boolean; /** Two that begin at the same place take turns. */ fork?: 0 | 1 }
export interface Spin { x1: number; y1: number; x2: number; y2: number; tag: 'spin' | 'cross' }
export interface Magnet { x: number; y: number; r: number; /** When in the turn it begins, from 0 to 1. */ from: number }
export interface Ring { x: number; y: number; r: number; gaps: number; wide: number }
/** A ball in a cage: it only moves along (ux, uy), and pays when it gets to the end. */
export interface Captive { x: number; y: number; ux: number; uy: number; long: number }
/** Its mouth is at the bottom, `y`. */
export interface Beast { x: number; y: number; w: number; h: number }
/** Paddles that go round: `n` of them, `way` 1 or -1. */
export interface Arm { x: number; y: number; len: number; n: number; way: 1 | -1 }
/** A belt in the floor that pushes along (ux, uy), and back. */
export interface Belt { x: number; y: number; w: number; h: number; ux: number; uy: number }
/** A wall that comes and goes: shut for the part `shut` of every `secs`. */
export interface Door { x1: number; y1: number; x2: number; y2: number; secs: number; shut: number; from: number }
export interface Deck { x0: number; y0: number; x1: number; y1: number }
export interface Disc { x: number; y: number; r: number }
/** A light in front of a shot. One is lit at a time, and that shot pays a jackpot. */
export interface Arrow { x: number; y: number; dir: number; tag: Tag; /** -1: any of these. */ id: number }
export interface Task { tag: Tag; n: number }
export interface Table {
  id: TableId; h: number; /** Where a ball waits for the plunger. */ lane: P;
  walls: Wall[]; lines: { at: P[]; r: number; kind: Wall['kind']; deck?: boolean }[]; pins: { x: number; y: number; r: number }[]; bumps: Bump[]; slings: { a: P; b: P; c: P }[]; flips: Flip[]; targets: Target[]; lamps: Lamp[]; holes: Hole[]; rails: Rail[]; spins: Spin[]; magnets: Magnet[]; rings: Ring[]; captives: Captive[]; beasts: Beast[]; discs: Disc[]; arrows: Arrow[]; arms: Arm[]; belts: Belt[]; doors: Door[]; decks: Deck[];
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
    this.t = { id, h, lane: [94.5, h - 16], walls: [], lines: [], pins: [], bumps: [], slings: [], flips: [], targets: [], lamps: [], holes: [], rails: [], spins: [], magnets: [], rings: [], captives: [], beasts: [], discs: [], arrows: [], arms: [], belts: [], doors: [], decks: [], kicks: false, posts: [], dial: null, tasks };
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
  arm(x: number, y: number, len = 8, way: 1 | -1 = 1, n = 2): this { this.t.arms.push({ x, y, len, n, way }); return this; }
  belt(x: number, y: number, w: number, h: number, ux: number, uy: number): this { this.t.belts.push({ x, y, w, h, ux, uy }); return this; }
  door(a: P, b: P, secs = 6, shut = 0.5, from = 0): this { this.t.doors.push({ x1: a[0], y1: a[1], x2: b[0], y2: b[1], secs, shut, from }); return this; }
  /** A second floor with two small flippers of its own. What `fill` puts down stands up there. A ball that gets past them falls to the floor below. */
  deck(x0: number, y0: number, x1: number, y1: number, fill: (d: this) => void): this {
    const { t } = this, all = [t.walls, t.lines, t.bumps, t.flips, t.targets, t.holes] as Up[][], had = all.map((a) => a.length), m = (x0 + x1) / 2;
    t.decks.push({ x0, y0, x1, y1 });
    this.wall([[m - 13, y1 - 6.6], [x0, y1 - 13], [x0, y0 + 4], [x0 + 4, y0], [x1 - 4, y0], [x1, y0 + 4], [x1, y1 - 13], [m + 13, y1 - 6.6]], 0.7);
    this.flip(m - 12.4, y1 - 5.6, -1, 8.6).flip(m + 12.4, y1 - 5.6, 1, 8.6);
    fill(this);
    all.forEach((a, i) => { for (const q of a.slice(had[i])) q.deck = true; });
    return this;
  }
  arrow(x: number, y: number, to: P, tag: Tag, id = -1): this { this.t.arrows.push({ x, y, dir: Math.atan2(to[1] - y, to[0] - x), tag, id }); return this; }
  rail(at: P[], tag: Rail['tag'] = 'ramp', fork?: 0 | 1): this {
    // Rounded, so that the ball does not turn on the spot.
    for (let k = 0; k < 3; k++) at = [at[0], ...at.slice(1).flatMap((q, i): P[] => { const p = at[i]; return [[p[0] * 0.75 + q[0] * 0.25, p[1] * 0.75 + q[1] * 0.25], [p[0] * 0.25 + q[0] * 0.75, p[1] * 0.25 + q[1] * 0.75]]; }), at[at.length - 1]];
    const way = [0]; for (let i = 1; i < at.length; i++) way.push(way[i - 1] + hyp(at[i][0] - at[i - 1][0], at[i][1] - at[i - 1][1]));
    this.t.rails.push({ at, tag, way, long: way[way.length - 1], ...(fork !== undefined && { fork }), ...(tag === 'deck' && { deck: true }) });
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
const UP = -Math.PI / 2;
const left = (h: number): P[] => [[6.4, h - 104], [13.8, h - 72], [13.8, h - 50]], right = (h: number): P[] => left(h).map(([x, y]) => [flipped(x), y]);
const L = left(240), RR = right(240);
const MAKE: Record<TableId, () => Table> = {
  // The usual one: bumpers, three lights on top, targets, a scoop and a lane with a spinner. A beast on the left, a deck on the right.
  home() {
    const d = new Draft('home', 240, [{ tag: 'bump', n: 20 }, { tag: 'deck', n: 2 }, { tag: 'eat', n: 2 }]).bottom();
    for (const x of [33, 42, 51, 60]) d.wall([[x, 19], [x, 28]]);
    d.lamps('WWW', [[37.5, 24], [46.5, 24], [55.5, 24]]);
    d.bump(33, 44).bump(60, 44).bump(46.5, 60).moon(46.5, 60, 11.6, 1.6, 0, 2.5);
    d.hole(11, 56, [70, 30]).wall([[2, 62], [9, 63.5]]).door([19, 50], [19, 62], 5, 0.5);
    d.wall([[79.5, 48], [79.5, 80]]).spin(80.3, 56, 90.2, 56).belt(80.4, 60, 9.8, 22, 0, -1);
    d.deck(50, 88, 90, 134, (q) => q.bank([56, 92], [68, 92], 3).bump(61, 107, 3.8).bump(77, 105, 3.8).hole(84.5, 96, [-60, 40], { r: 3 }));
    d.bank([5, 70], [5, 90], 3).beast(30, 98).bank([12, 90], [18, 86], 1, true).bank([41, 86], [47, 90], 1, true);
    d.wall([[2, 106], [8, 110]]).flip(9.2, 111, -1, 13);
    d.captive(11, 150, UP + 0.05).arm(18, 32, 7).arm(71, 66, 6, -1).belt(38, 112, 11, 22, 0, 1);
    d.mouth(58, 156, 10).rail([[58, 155], [58, 136], [47, 108], [48, 80], [66, 80], [74, 94]], 'deck', 0).rail([[58, 155], [58, 136], [47, 108], [50, 40], [34, 28], [9, 44], [6.4, 90], ...L], 'ramp', 1);
    d.gun(84, 152, UP - 0.5, 0.45);
    d.arrow(30, 113, [30, 98], 'eat').arrow(57, 170, [58, 156], 'deck').arrow(85, 92, [85, 60], 'spin').arrow(79, 166, [84, 152], 'cannon').arrow(14, 164, [11, 150], 'captive');
    return d.t;
  },
  // Raised tracks that cross each other, a rack on a second floor, fans in the floor and a cannon.
  servers() {
    const d = new Draft('servers', 240, [{ tag: 'ramp', n: 2 }, { tag: 'cannon', n: 3 }, { tag: 'disc', n: 26 }]).bottom();
    d.mouth(22, 124).mouth(71, 124);
    d.rail([[22, 123], [22, 92], [30, 44], [60, 30], [84, 46], [86.6, 90], ...RR]);
    d.rail([[71, 123], [71, 92], [63, 44], [33, 30], [9, 46], [6.4, 90], ...L], 'ramp', 0);
    d.rail([[71, 123], [71, 94], [69, 56], [58, 36], [46.5, 38], [46.5, 52]], 'deck', 1);
    d.deck(27, 42, 66, 90, (q) => q.bank([32, 46], [41, 46], 2).bank([52, 46], [61, 46], 2).bump(36, 62, 3.8, 'video').bump(57, 62, 3.8, 'video'));
    d.bump(30, 22, 5, 'video').bump(63, 22, 5, 'video').lamps('RACK', [[12, 54], [81, 54], [12, 104], [81, 104]]);
    d.disc(13, 70, 8).disc(80, 70, 8).disc(MID, 132, 9);
    d.bank([5, 84], [5, 98], 2, true).bank([88, 84], [88, 98], 2, true);
    d.gun(MID, 104, UP, 0.62).door([40.5, 112], [52.5, 112], 5, 0.4);
    d.captive(9.5, 134, UP).captive(83.5, 134, UP).arm(13, 36, 7).arm(80, 36, 7, -1).mover(MID, 32, 9, 0, 5).belt(33, 114, 8, 26, 0, 1).belt(52, 114, 8, 26, 0, 1);
    d.arrow(25, 137, [22, 124], 'ramp', 0).arrow(68, 137, [71, 124], 'deck').arrow(MID, 120, [MID, 104], 'cannon').arrow(12, 150, [9.5, 134], 'captive').arrow(81, 150, [83.5, 134], 'captive');
    return d.t;
  },
  // A forest of pins with a paddle in it. The ball drips into five trays, over belts and past filters. Two tracks lead back to the top.
  spam() {
    const d = new Draft('spam', 240, [{ tag: 'peg', n: 100 }, { tag: 'lanes', n: 1 }, { tag: 'mover', n: 14 }]).bottom();
    const free: [number, number, number][] = [[22, 61, 10], [71, 61, 10], [MID, 52, 11], [MID, 82, 11.5], [20, 27, 11], [73, 27, 11]];
    for (let r = 0; r < 7; r++) for (let i = 0; i < 8; i++) { const x = 8 + i * 11 + (r % 2 ? 5.5 : 0), y = 34 + r * 9; if (x < 87 && !free.some(([a, b, q]) => hyp(x - a, y - b) < q)) d.pin(x, y); }
    d.bump(22, 61, 4.6, 'note').bump(71, 61, 4.6, 'note').bump(MID, 20, 4.6, 'note').moon(MID, 20, 10, 1.7, 0, 2.4).moon(MID, 20, 10, 1.7, Math.PI, 2.4).disc(MID, 53, 8).arm(MID, 82, 8);
    for (const x of [19.8, 37.6, 55.4, 73.2]) d.wall([[x, 99], [x, 108]]);
    d.lamps('SPAM!', [[11, 104], [28.7, 104], [46.5, 104], [64.3, 104], [82, 104]]).door([20.4, 110], [37, 110], 4, 0.45).door([56, 110], [72.6, 110], 4, 0.45, 0.5);
    d.belt(3, 111, 87, 5, 1, 0);
    d.mover(30, 124, 9, 0, 5).mover(63, 124, -9, 0, 3.7).bank([5, 120], [5, 134], 2).bank([88, 120], [88, 134], 2);
    d.mouth(24, 146, 10).rail([[24, 145], [24, 124], [6, 96], [5.6, 40], [18, 16], [32, 12]]);
    d.mouth(69, 146, 10).rail([[69, 145], [69, 124], [87, 96], [87.4, 40], [75, 16], [61, 12]]);
    d.beast(MID, 150, 16, 12).gun(9.5, 150, UP + 0.4, 0.4).captive(83, 152, UP, 10).arm(20, 27, 6.5).arm(73, 27, 6.5, -1);
    d.arrow(13, 164, [9.5, 150], 'cannon').arrow(MID, 165, [MID, 150], 'eat').arrow(26, 160, [24, 146], 'ramp').arrow(80, 166, [83, 152], 'captive').arrow(66, 160, [69, 146], 'ramp');
    return d.t;
  },
  // A dome with a core inside, three guards around it and rows of bricks in front. Cannons on both sides, and one track is a back door.
  firewall() {
    const d = new Draft('firewall', 240, [{ tag: 'brick', n: 9 }, { tag: 'disc', n: 22 }, { tag: 'cannon', n: 3 }]).bottom();
    d.wall([[13.5, 80], [13.5, 50], ...d.bow(MID, 50, 33, 35, Math.PI, 2 * Math.PI, 30).slice(1), [79.5, 80]]);
    for (const y of [62, 70, 78]) d.bank([14.8, y], [78.2, y], 7);
    for (const t of d.t.targets) { t.brick = true; t.group = 0; }
    d.bump(MID, 36, 6.4, 'boss', 'core'); for (const a of [0, 2.1, 4.2]) d.moon(MID, 36, 15.2, 1.5, a, 2.6);
    d.spin(2.8, 58, 12.7, 58).spin(80.3, 58, 90.2, 58).belt(2.8, 62, 9.8, 26, 0, -1).belt(80.4, 62, 9.8, 26, 0, -1);
    d.lamps('FIRE', [[21, 97], [37, 97], [56, 97], [72, 97]]).mover(MID, 91, 24, 0, 6);
    d.gun(8.5, 118, UP + 0.75, 0.42).gun(84.5, 118, UP - 0.75, 0.42);
    d.beast(MID, 124, 18, 13).door([35, 133], [58, 133], 5, 0.4).arm(26, 112, 7).arm(67, 112, 7, -1);
    d.bank([5, 94], [5, 106], 2).bank([88, 94], [88, 106], 2).bank([24, 128], [30, 124], 1, true).bank([63, 124], [69, 128], 1, true);
    d.captive(11, 150, UP).captive(82, 150, UP).disc(MID, 149, 9);
    d.mouth(27, 152).rail([[27, 151], [27, 130], [44, 104], [80, 88], [86.6, 110], ...RR]);
    d.mouth(66, 152).rail([[66, 151], [66, 130], [80, 100], [87, 56], [78, 20], [60, 12], [54, 22]], 'ramp', 0).rail([[66, 151], [66, 130], [49, 104], [13, 88], [6.4, 110], ...L], 'ramp', 1);
    d.arrow(MID, 143, [MID, 124], 'eat').arrow(14, 132, [8.5, 118], 'cannon', 0).arrow(79, 132, [84.5, 118], 'cannon', 1).arrow(29, 166, [27, 152], 'ramp', 0).arrow(64, 166, [66, 152], 'ramp');
    return d.t;
  },
  // Four holes that lead to each other around a hub with turning aerials. Four tracks cross below it.
  router() {
    const d = new Draft('router', 240, [{ tag: 'port', n: 6 }, { tag: 'captive', n: 3 }, { tag: 'ramp', n: 8 }]).bottom();
    d.hole(15, 44, [70, 40], { to: 3, tag: 'port' }).hole(78, 44, [-70, 40], { to: 2, tag: 'port' }).hole(13, 98, [90, -130], { to: 1, tag: 'port' }).hole(80, 98, [-90, -130], { to: 0, tag: 'port' });
    d.bump(MID, 62, 5.6, 'captcha').arm(MID, 62, 12, 1, 2);
    for (const [x, y, a, b] of [[24, 42, 31, 47], [69, 42, 62, 47], [24, 83, 31, 78], [69, 83, 62, 78]]) d.wall([[x, y], [a, b]], 1.1);
    d.bump(31, 26, 4.4, 'crumb').bump(62, 26, 4.4, 'crumb').moon(31, 26, 9, 1.8, 0, 2.3).moon(62, 26, 9, -1.8, 1, 2.3).gun(MID, 18, -UP, 1);
    d.bank([5, 62], [5, 80], 2, true).bank([88, 62], [88, 80], 2, true); for (const t of d.t.targets) t.group = 0;
    d.disc(16, 71, 7.5).disc(77, 71, 7.5).lamps('LINK', [[28, 100], [65, 100], [12, 28], [81, 28]]);
    d.door([7, 107], [19, 107], 5, 0.4).door([74, 107], [86, 107], 5, 0.4, 0.5).mover(MID, 92, 14, 0, 4.5).belt(30, 104, 33, 6, 1, 0);
    d.mouth(MID, 126, 11).rail([[MID, 125], [MID, 106], [36, 94], [18, 96], [6.4, 118], ...L], 'ramp', 0).rail([[MID, 125], [MID, 106], [57, 94], [75, 96], [86.6, 118], ...RR], 'ramp', 1);
    d.mouth(25, 146).rail([[25, 145], [25, 126], [34, 112], [62, 110], [86.6, 124], ...RR]).mouth(68, 146).rail([[68, 145], [68, 126], [59, 112], [31, 110], [6.4, 124], ...L]);
    d.captive(10, 134, UP).captive(83, 134, UP).arm(MID, 34, 6).belt(37, 134, 19, 14, 0, -1);
    d.arrow(MID, 144, [MID, 126], 'ramp').arrow(26, 161, [25, 146], 'ramp', 2).arrow(67, 161, [68, 146], 'ramp', 3).arrow(12, 150, [10, 134], 'captive', 0).arrow(81, 150, [83, 134], 'captive', 1);
    return d.t;
  },
  // Two narrow tables side by side with a floating window over the wall between them. Doors, holes and tracks lead across.
  split() {
    const d = new Draft('split', 240, [{ tag: 'cross', n: 2 }, { tag: 'mover', n: 5 }, { tag: 'disc', n: 20 }]);
    d.wall([[MID, 62], [MID, 98]], 1.1).wall([[MID, 114], [MID, 130]], 1.1).wall([[MID, 144], [MID, 246]], 1.1).spin(MID, 99, MID, 113, 'cross').door([MID, 131], [MID, 143], 6, 0.6);
    for (const [a, b] of [[2, MID], [MID, EDGE]]) {
      d.flip(a + 6.9, 216, -1, 12).flip(b - 6.9, 216, 1, 12);
      d.wall([[a, 210.5], [a + 6, 214.4]]).wall([[b, 210.5], [b - 6, 214.4]]);
      d.t.posts.push([(a + b) / 2, 224.5]);
    }
    d.deck(27, 14, 66, 56, (q) => q.bank([33, 18], [60, 18], 4).bump(38, 33, 3.8, 'cookie').bump(55, 33, 3.8, 'cookie'));
    d.hole(9, 50, [70, -40], { to: 1, tag: 'port' }).hole(84, 50, [-70, -40], { to: 0, tag: 'port' });
    d.beast(24, 84).bank([5, 92], [5, 112], 3).bank([16, 106], [32, 106], 3, true).disc(24, 122, 8).belt(3, 116, 9, 24, 0, -1).arm(39, 74, 5.5).captive(9, 178, UP, 10);
    d.mouth(36, 150, 10, 11).rail([[36, 149], [36, 128], [44, 100], [60, 62], [78, 58], [84, 70]]);
    d.bump(57, 72, 4.4, 'cookie').bump(80, 76, 4.4, 'cookie').bump(68, 88, 4.4, 'cookie').moon(68, 88, 9.6, 2, 0, 2.3, 'crumb').gun(84, 104, Math.PI + 0.55, 0.5).wall([[EDGE, 110], [82, 111.5]]).mover(65, 118, 9, 0, 4).disc(71, 134, 8).belt(82, 114, 8.5, 26, 0, -1).captive(82, 166, UP, 10).arm(56.5, 102, 6, -1);
    d.mouth(56, 158, 10, 11).rail([[56, 157], [56, 134], [50, 104], [68, 58], [68, 16], [54, 8], [46.5, 26]], 'deck');
    d.lamps('AB', [[14, 32], [79, 32]]).lamps('BACK', [[14, 190], [34, 190], [59, 190], [79, 190]]);
    for (const l of d.t.lamps.slice(-4)) l.guard = true;
    d.arrow(24, 98, [24, 84], 'eat').arrow(38, 164, [36, 150], 'ramp').arrow(58, 172, [56, 158], 'deck').arrow(79, 181, [82, 166], 'captive', 1).arrow(74, 104, [84, 104], 'cannon').arrow(40, 118, [MID, 106], 'cross');
    return d.t;
  },
  // Two rings that turn, each with two doors and something inside. Three dots go round the core.
  loading() {
    const d = new Draft('loading', 240, [{ tag: 'core', n: 14 }, { tag: 'disc', n: 20 }, { tag: 'ramp', n: 2 }]).bottom();
    d.t.rings.push({ x: MID, y: 60, r: 21, gaps: 2, wide: 1.0 }, { x: MID, y: 119, r: 12.5, gaps: 2, wide: 1.3 });
    d.bump(MID, 60, 4.6, 'timer', 'core').bump(MID, 119, 3.6, 'timer', 'core'); for (const a of [0, 2.1, 4.2]) d.moon(MID, 60, 12.4, -1.8, a, 2.4, 'crumb');
    d.wall([[13, 48], [13, 74]]).wall([[80, 48], [80, 74]]).spin(2.8, 54, 12.2, 54).spin(80.8, 54, 90.2, 54).belt(2.8, 58, 9.4, 20, 0, -1).belt(80.8, 58, 9.4, 20, 0, -1);
    d.door([3, 80], [12.4, 80], 5, 0.4).door([80.6, 80], [90, 80], 5, 0.4, 0.5);
    d.bank([5, 86], [5, 104], 2).bank([88, 86], [88, 104], 2); for (const t of d.t.targets) t.group = 0;
    d.lamps('GO', [[36, 20], [57, 20]]).wall([[MID, 15], [MID, 26]]).mover(MID, 95, 14, 0, 4.4);
    d.disc(21, 98, 8).disc(72, 98, 8).gun(9.5, 122, UP + 0.6, 0.4).gun(83.5, 122, UP - 0.6, 0.4).captive(11, 152, UP).captive(82, 152, UP);
    d.mouth(27, 148).rail([[27, 147], [27, 126], [10, 104], [6, 44], [28, 9], [64, 9], [87, 44], [86.6, 100], ...RR]);
    d.mouth(66, 148).rail([[66, 147], [66, 126], [83, 104], [87, 44], [65, 9], [29, 9], [6, 44], [6.4, 100], ...L], 'ramp', 0).rail([[66, 147], [66, 126], [80, 92], [76, 50], [62, 38], [52, 46]], 'ramp', 1);
    d.arm(20, 32, 7).arm(73, 32, 7, -1);
    d.arrow(MID, 138, [MID, 119], 'core').arrow(16, 136, [9.5, 122], 'cannon', 0).arrow(77, 136, [83.5, 122], 'cannon', 1).arrow(36, 106, [30, 80], 'disc').arrow(8, 98, [8, 60], 'spin', 0).arrow(85, 98, [85, 60], 'spin', 1);
    return d.t;
  },
  // Three floors and a pinned window over the lowest one. Lifts lead up, holes lead across, falling leads down.
  scroll() {
    const h = 400, d = new Draft('scroll', h, [{ tag: 'deck', n: 2 }, { tag: 'bump', n: 75 }, { tag: 'eat', n: 3 }]).bottom().floor(122).floor(232);
    d.wall([[33, 18], [33, 27]]).wall([[60, 18], [60, 27]]).lamps('TOP', [[25, 24], [MID, 24], [68, 24]]);
    d.bump(26, 44).bump(67, 44).bump(MID, 60, 5.4, 'banner'); for (const a of [0, 2.1, 4.2]) d.moon(MID, 60, 14, 1.4, a, 2.5);
    d.bank([5, 62], [5, 82], 3).arm(30, 90, 7).arm(58, 94, 7, -1).hole(9, 48, [60, 30], { to: 1, tag: 'port' }).belt(3, 84, 9, 20, 0, -1);
    d.bank([5, 148], [5, 166], 2).gun(8.5, 192, UP + 0.45, 0.4).mover(42, 144, 18, 0, 5).beast(38, 180).arm(61, 162, 7).captive(60, 206, UP, 10).disc(22, 196, 7).door([73, 192], [85, 192], 5, 0.35);
    d.lamps('NEXT', [[14, 132], [32, 132], [54, 132], [72, 132]]).bump(20, 164, 4.6, 'note').bump(74, 152, 4, 'note');
    d.hole(84, 252, [-60, 20], { to: 0, tag: 'port' }).bump(66, 250, 5, 'note').disc(60, 270, 8.5).mover(62, 288, 12, 0, 4.5).bank([88, 264], [88, 282], 2);
    d.deck(4, 252, 44, 300, (q) => q.bank([10, 256], [30, 256], 3).bump(16, 274, 3.8, 'crumb').bump(33, 272, 3.8, 'crumb'));
    d.mouth(30, 322).rail([[30, 321], [30, 304], [49, 284], [50, 254], [40, 244], [36, 260]], 'deck');
    d.mouth(76, 322, 10).rail([[76, 321], [76, 290], [84, 240], [84, 202], [72, 178]], 'up', 0).rail([[76, 321], [76, 290], [85, 240], [86.4, 150], [86.4, 70], [74, 36], [58, 34]], 'up', 1);
    d.mouth(79, 182, 10).rail([[79, 181], [79, 154], [84, 122], [84, 96], [71, 78]], 'up');
    d.gun(9.5, 316, UP + 0.5, 0.4).captive(MID + 6, 326, UP, 10).arm(52, 302, 7).belt(82, 288, 8.5, 26, 0, -1);
    d.arrow(74, 336, [76, 322], 'up').arrow(32, 337, [30, 322], 'deck').arrow(38, 194, [38, 180], 'eat').arrow(73, 200, [79, 182], 'up', 3).arrow(15, 204, [8.5, 192], 'cannon', 1).arrow(14, 330, [9.5, 316], 'cannon');
    return d.t;
  },
  // Magnets under the floor take turns and bend the way of the ball. In the middle hangs a deck, below it paddles.
  feed() {
    const d = new Draft('feed', 240, [{ tag: 'magnet', n: 26 }, { tag: 'lanes', n: 2 }, { tag: 'ramp', n: 2 }]).bottom();
    d.magnet(24, 50, 19, 0).magnet(69, 50, 19, 1 / 3).magnet(MID, 82, 19, 2 / 3);
    d.lamps('LIKES', [[24, 34], [69, 34], [12, 78], [81, 78], [MID, 95]]);
    d.hole(MID, 28, [0, 70]).wall([...d.bow(MID, 28, 8, 8, Math.PI, 2 * Math.PI, 12)]).door([39, 36], [54, 36], 5, 0.4);
    for (const [x, v] of [[24, 1.7], [69, -1.7]]) d.pin(x, 50, 1.4).moon(x, 50, 10, v, 0, 2.5, 'crumb').moon(x, 50, 10, v, Math.PI, 2.5, 'crumb');
    d.disc(MID, 60, 8).bump(8.5, 98, 4, 'crumb').bump(84.5, 98, 4, 'crumb').belt(3, 58, 7, 26, 0, -1).belt(83, 58, 7, 26, 0, -1);
    d.deck(27, 100, 66, 144, (q) => q.bank([33, 104], [42, 104], 2).bank([51, 104], [60, 104], 2).bump(37, 119, 3.8, 'note').bump(56, 119, 3.8, 'note'));
    d.mouth(19.5, 132, 11).rail([[19.5, 131], [19.5, 104], [28, 74], [44, 42], [70, 32], [85, 50], [86.6, 100], ...RR]);
    d.mouth(73.5, 132, 11).rail([[73.5, 131], [73.5, 104], [65, 74], [49, 42], [23, 32], [8, 50], [6.4, 100], ...L], 'ramp', 0).rail([[73.5, 131], [73.5, 110], [68, 92], [54, 90], [46.5, 108]], 'deck', 1);
    d.gun(8.5, 122, UP + 0.4, 0.4).gun(84.5, 122, UP - 0.4, 0.4).captive(9.5, 156, UP).captive(83.5, 156, UP).arm(31, 77, 6).arm(62, 77, 6, -1);
    d.arrow(24, 146, [19.5, 132], 'ramp', 0).arrow(69, 146, [73.5, 132], 'deck').arrow(MID, 48, [MID, 28], 'hole', 0).arrow(12, 137, [8.5, 122], 'cannon', 1).arrow(81, 137, [84.5, 122], 'cannon', 2);
    return d.t;
  },
  // Many bumpers, two more flippers half way up, a deck below them, and a room that keeps two balls and lets three out.
  chat() {
    const d = new Draft('chat', 240, [{ tag: 'bump', n: 70 }, { tag: 'lock', n: 2 }, { tag: 'deck', n: 2 }]).bottom();
    for (const [x, y] of [[32, 34], [MID, 30], [61, 34], [25, 48], [MID, 46], [68, 48], [36, 60], [57, 60]]) d.bump(x, y, 4.3, 'note');
    d.moon(MID, 46, 9.2, 1.9, 0, 2.2, 'crumb').moon(MID, 46, 9.2, 1.9, Math.PI, 2.2, 'crumb').lamps('CHAT', [[16, 26], [77, 26], [11, 88], [82, 88]]);
    d.wall([[2, 92], [9, 96]]).wall([[EDGE, 92], [84, 96]]).flip(10.4, 97, -1, 13).flip(82.6, 97, 1, 13);
    d.hole(MID, 84, [40, 90], { lock: true, tag: 'lock' }).wall([[41, 88], [41, 78], [52, 78], [52, 88]]).door([41, 91], [52, 91], 5, 0.35).mover(MID, 72, 13, 0, 4);
    d.hole(10, 44, [70, 20], { to: 2, tag: 'port' }).hole(84, 74, [-70, 20], { to: 1, tag: 'port' }).bank([5, 58], [5, 76], 2);
    d.mouth(66, 86, 8, 11).rail([[66, 85], [66, 62], [74, 24], [MID, 9], [18, 22], [6, 60], [6.4, 110], ...L], 'ramp', 0).rail([[66, 85], [66, 66], [80, 56], [86, 84], [76, 106], [58, 100], [MID, 116]], 'deck', 1);
    d.deck(27, 108, 66, 152, (q) => q.bank([33, 112], [60, 112], 4).bump(37, 127, 3.8, 'note').bump(56, 127, 3.8, 'note'));
    d.beast(16, 134, 17, 13).belt(80, 104, 10, 26, 0, -1).belt(3, 104, 9, 14, 0, -1).disc(76, 142, 7.5).gun(9.5, 156, UP + 0.4, 0.4).captive(83.5, 162, UP, 10).arm(73, 122, 6);
    d.arrow(20, 148, [16, 134], 'eat').arrow(80, 176, [83.5, 162], 'captive').arrow(68, 101, [66, 86], 'ramp').arrow(MID, 101, [MID, 84], 'lock').arrow(13, 170, [9.5, 156], 'cannon');
    return d.t;
  },
};
const made = new Map<TableId, Table>();
export function table(id: TableId): Table { let t = made.get(id); if (!t) made.set(id, (t = MAKE[id]())); return t; }
export const all = (): Table[] => TABLES.map(table);
