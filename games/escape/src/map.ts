// What a map of the escape is made of, and the first one: one long infected web page, walked from its footer up to the
// new-tab button. The others are in maps.ts. Everything is laid out in cells, row 0 at the top. No drawing and no rules in here.

import type { GunKind } from './guns';

export const CELL = 40;
export const COLS = 30;

/** What stands in a cell. Bullets and sight pass over VOID, nobody walks on it. */
export const OPEN = 0;
export const WALL = 1;
export const VOID = 2;
export const GATE = 3;
/** Something low enough to jump on. How high it is says TOPS. */
export const LOW = 4;
/** Put up across a door while a room is held. People get over it as over a LOW thing, zombies have to claw it down. */
export const BAR = 5;
/** A wall with a slit in it: nobody gets through, shots and looks do. */
export const SLIT = 6;
/** One step up, in the same measure as the map. A jump gets over one of them, never over two. */
export const STEP = 26;

export interface Rect { c: number; r: number; w: number; h: number }
export type PropKind = 'image' | 'video' | 'button' | 'search' | 'comment' | 'ad' | 'chart' | 'cart' | 'text' | 'cookie' | 'box' | 'stair' | 'seat' | 'slit';
export interface Prop extends Rect { kind: PropKind; label: string; up: number }

export const at = (c: number, r: number, w: number, h: number): Rect => ({ c, r, w, h });
/** These can be jumped on, so everything that looks alike behaves alike. */
const LOWS: PropKind[] = ['button', 'search', 'cart', 'text', 'cookie', 'box', 'stair', 'seat'];
/** `up` is how many steps high it is; 0 for what nobody can climb. */
export const prop = (kind: PropKind, c: number, r: number, w: number, h: number, label = '', up = LOWS.includes(kind) ? 1 : 0): Prop => ({ kind, c, r, w, h, label, up });

/** `ride` is a cabin that goes up once everybody is in it, `rooms` are several places of which one is held.
 * `plates` are switches apart from each other, all of which have to be stood on until they are full, and `perch` only counts whoever is
 * up on something. `stand` is a whole map of its own: one place for everybody, and whoever is still human when the time is up has won. */
export type StageKind = 'download' | 'captcha' | 'bridge' | 'lift' | 'ride' | 'rooms' | 'plates' | 'perch' | 'stand';
/** What the words for a stage go by, in map-words.ts. */
export type Say = 'download' | 'captcha' | 'bridge' | 'lift' | 'call' | 'ride' | 'hall' | 'shaft' | 'redirect' | 'platform' | 'train' | 'filea' | 'fileb' | 'pipes' | 'rooms' | 'stairs' | 'roof' | 'lamp' | 'charge' | 'zip' | 'bin' | 'switches' | 'fuses' | 'perch' | 'stop' | 'tram' | 'metro' | 'signal' | 'heli' | 'desk' | 'rack' | 'shelf';
export interface Ring { x: number; y: number; r: number }
export interface Stage {
  kind: StageKind;
  say: Say;
  /** Walking in here starts the hold. */
  zone: Rect;
  /** Where teammates take up position. */
  post: Rect;
  /** Seconds to hold. */
  time: number;
  /** Closed until the hold is over. The bridge is VOID that fills up row by row instead. */
  gate: Rect | null;
  /** Zombies of the hold come from these cells: [column, row, from which share of the hold on]. */
  vents: [number, number, number][];
  /** New zombies per second, and how many at once. */
  rate: number;
  cap: number;
  /** Row that the blue crash climbs to once this hold is over. */
  crash: number;
  /** Where to stand in a captcha, and what fills up during a bridge. */
  ring?: Ring;
  bridge?: Rect;
  /** The end of a chapter: whoever has turned is human again, and all get ready once more behind this stage's gate. */
  rest?: boolean;
  /** What the cabin of a ride is. Without it, a lift. */
  look?: 'metro' | 'tram';
  /** The rooms to choose from or the plates to stand on, each with a place to stand in, and the doors that get barred. In a `stand` the
   * rooms are places that teammates know to be good, and the doors are barred by people, with the key for using things. */
  rooms?: Rect[];
  bars?: Rect[];
}
/** Seconds after the first one is in a room until the doors get barred, and how much clawing a bar takes. */
export const BARRED = { after: 7, hp: 40 };
/** In a `stand`: seconds to put up a bar, how much clawing it takes, seconds until it can be put up again once it is down, how near one has
 * to be; seconds until the first ones turn; and how many come in the first minute and how many more in every minute after, as shares of the usual;
 * how much those who have turned take, by level, and how long teammates among them stay down at least. */
export const STAND = { build: 1.5, hp: 50, rest: 15, near: 66, fuse: 20, tide: 0.28, rise: 0.17, tough: [0.35, 0.5, 0.42], down: 18 };

/** A tram or a train that keeps coming across the whole width of the map, on rows of its own: every so many seconds, one way or the other. */
export interface Tram { r: number; h: number; every: number; at: number; dir: 1 | -1; look: 'metro' | 'tram' }
/** How fast it goes, how long it is, and how many seconds before it comes the lights go on. */
export const TRAM = { speed: 640, long: 460, warn: 1.3 };

export type MapId = 'page' | 'tabs' | 'power' | 'lift' | 'jump' | 'offline' | 'metro' | 'cloud' | 'desk' | 'rack' | 'shelf';
export const MAP_IDS: MapId[] = ['page', 'tabs', 'power', 'lift', 'jump', 'offline', 'metro', 'cloud', 'desk', 'rack', 'shelf'];
/** How a map is written down. */
export interface Plan {
  id: MapId;
  /** Which of several ways the end goes, where that is different in every round. */
  way?: number;
  /** A multiple of twelve. */
  rows: number;
  start: Rect; startGate: Rect | null;
  rooms: Rect[];
  /** Solid again within the rooms. */
  walls?: Rect[];
  /** Wide gaps, which nobody gets over, and holes, which take a jump. */
  gaps: Rect[]; holes: Rect[];
  /** Firm ground in the middle of a gap. */
  isles?: Rect[];
  props: Prop[];
  stages: Stage[];
  pickups: [('gun' | 'freeze' | 'wall' | 'nade'), number, number][];
  lurkers: [number, number][][];
  /** The button to get away on. Without one whoever is left at the end of the last hold gets away. */
  pad: Ring | null;
  /** What the last stage calls it. */
  exit: 'tab' | 'zip' | 'bin' | 'train' | 'full' | 'heli';
  /** How thick the popups come here, as a share of the usual. */
  tide?: number;
  /** And how many times that above the easy level, where turned teammates are up less often. */
  more?: number;
  /** How many of the team turn at first; more where nobody has to walk far. */
  firsts?: number;
  /** How often each chapter may be begun again once nobody is left. */
  tries?: number;
  trams?: Tram[];
  /** Seconds until the crash comes after them once a door is open. */
  chase?: number;
  /** From these rows on down the page looks darker: the last three looks. */
  looks: [number, number, number];
  /** Big words on the floor: which of the words, where and how large; and arrows with quarter turns. */
  floor: [number, number, number, number][];
  arrows: [number, number, number][];
}

const START = at(9, 156, 12, 7);

/** Areas cut out of solid wall. */
const ROOMS: Rect[] = [
  // 1. The footer: start, two blocks of streets, the download gate.
  at(8, 152, 14, 14), at(11, 145, 8, 8), at(3, 133, 24, 13), at(5, 131, 4, 2), at(20, 131, 5, 2), at(6, 120, 18, 11),
  // 2. The comments: a tangle of lanes, then the captcha.
  at(12, 113, 6, 5), at(3, 96, 24, 18), at(6, 94, 4, 2), at(20, 94, 4, 2), at(5, 80, 20, 14), at(1, 85, 4, 3), at(25, 85, 4, 3),
  // 3. The broken picture: a ledge, a gap and the far side.
  at(10, 72, 10, 6), at(4, 60, 22, 12), at(1, 64, 3, 3), at(26, 64, 3, 3), at(8, 41, 14, 7),
  // 4. The top of the page: a bend, then the new-tab button.
  at(18, 29, 7, 13), at(5, 26, 20, 5), at(5, 18, 7, 10), at(4, 4, 22, 15), at(1, 10, 3, 3), at(26, 10, 3, 3),
];
const GAP = at(4, 48, 22, 12);
const BRIDGE = at(13, 48, 4, 12);
/** Torn out of the floor. There is no way round them, only over them; two cells is as far as a jump goes. */
const HOLES: Rect[] = [at(11, 148, 8, 1), at(20, 94, 4, 2), at(10, 75, 10, 1), at(13, 53, 4, 1)];

const PROPS: Prop[] = [
  prop('text', 9, 153, 3, 1, '© 2026'), prop('text', 18, 153, 3, 1, '相关链接'),
  prop('button', 8, 160, 2, 1, '回到顶部'), prop('cart', 19, 163, 2, 2),
  prop('image', 6, 135, 4, 3), prop('ad', 12, 136, 6, 2, '恭喜中奖'), prop('image', 20, 135, 4, 3),
  prop('chart', 3, 141, 4, 3), prop('button', 9, 141, 3, 1, '联系我们'), prop('search', 14, 140, 6, 1, '搜索本站'), prop('cart', 22, 141, 3, 2),
  prop('button', 8, 127, 3, 1, '取消'), prop('button', 19, 127, 3, 1, '重试'), prop('cookie', 13, 128, 4, 1, 'Cookie'),
  prop('comment', 5, 109, 6, 2, '我第一个！'), prop('comment', 19, 109, 6, 2, '说得对'),
  prop('comment', 9, 105, 5, 2, '来得真早'), prop('video', 16, 104, 5, 3), prop('image', 3, 103, 3, 3), prop('ad', 24, 104, 3, 2, '广告'),
  prop('comment', 5, 99, 5, 2, '看过了'), prop('comment', 13, 99, 6, 2, '有人吗？'), prop('comment', 21, 99, 4, 2, '快跑'),
  prop('image', 7, 89, 3, 2), prop('image', 20, 89, 3, 2), prop('button', 6, 82, 2, 1, '换一张'), prop('button', 22, 82, 2, 1, '跳过'),
  prop('chart', 6, 67, 3, 2), prop('chart', 21, 67, 3, 2), prop('button', 13, 68, 4, 1, '图片加载失败'),
  prop('text', 9, 45, 2, 1, 'alt=""'), prop('image', 19, 44, 3, 2),
  // Stairs across the whole way: two steps up, and down again.
  prop('stair', 18, 36, 7, 1, '回到顶部'), prop('stair', 18, 34, 7, 2, '', 2), prop('stair', 18, 33, 7, 1), prop('ad', 13, 28, 3, 1, '限时'),
  prop('text', 5, 23, 3, 1, '导航'),
  // The left way to the captcha leads over a step, the right one over a hole.
  prop('stair', 6, 94, 4, 1),
  // Boxes to hold from, one lot for each hold.
  prop('box', 10, 124, 2, 2), prop('box', 18, 124, 2, 2),
  prop('box', 10, 87, 2, 1), prop('box', 18, 87, 2, 1), prop('box', 11, 82, 1, 2), prop('box', 18, 82, 1, 2),
  prop('box', 9, 64, 3, 1), prop('box', 18, 64, 3, 1), prop('box', 9, 63, 3, 1, '', 2), prop('box', 18, 63, 3, 1, '', 2),
  prop('box', 12, 12, 1, 1), prop('box', 17, 12, 1, 1), prop('box', 13, 12, 4, 1, '', 2),
  prop('button', 6, 15, 3, 1, '首页'), prop('button', 21, 15, 3, 1, '关于'), prop('image', 12, 16, 2, 1), prop('image', 17, 16, 2, 1),
];

export const PAD = { x: 15 * CELL, y: 8.5 * CELL, r: 130 };
const CAPTCHA = { x: 15 * CELL, y: 85 * CELL, r: 165 };

/** Shut while everybody gets ready. */
const START_GATE = at(11, 150, 8, 2);

export const STAGES: Stage[] = [
  { kind: 'download', say: 'download', zone: at(6, 120, 18, 9), post: at(9, 121, 12, 5), time: 24, gate: at(12, 118, 6, 2), vents: [[5, 139, 0], [25, 139, 0], [15, 143, 0.3]], rate: 1.8, cap: 20, crash: 104 },
  { kind: 'captcha', say: 'captcha', ring: CAPTCHA, zone: at(9, 81, 12, 9), post: at(11, 82, 8, 6), time: 24, gate: at(12, 78, 6, 2), vents: [[4, 98, 0], [26, 98, 0], [1, 86, 0.3], [28, 86, 0.5]], rate: 2, cap: 22, crash: 74 },
  { kind: 'bridge', say: 'bridge', bridge: BRIDGE, zone: at(4, 60, 22, 7), post: at(8, 61, 14, 5), time: 26, gate: null, vents: [[11, 73, 0], [18, 73, 0], [1, 65, 0.35], [28, 65, 0.35]], rate: 2.2, cap: 24, crash: 43 },
  { kind: 'lift', say: 'lift', zone: at(4, 4, 22, 13), post: at(12, 6, 6, 6), time: 24, gate: null, vents: [[20, 29, 0], [7, 27, 0], [1, 11, 0.25], [28, 11, 0.45]], rate: 1.3, cap: 15, crash: 21 },
];

export type ItemKind = GunKind | 'freeze' | 'wall' | 'nade';
/** Which kind of gun lies where is up to the round. None at the start, that is what the shop is for. */
const PICKUPS: ['gun' | 'freeze' | 'wall' | 'nade', number, number][] = [
  ['gun', 4, 145], ['gun', 25, 136], ['freeze', 11, 134], ['wall', 22, 122], ['freeze', 8, 122],
  ['gun', 7, 107], ['gun', 22, 107], ['gun', 15, 122], ['gun', 6, 87], ['gun', 23, 87], ['wall', 11, 97], ['freeze', 26, 100], ['wall', 8, 85], ['freeze', 22, 86],
  ['gun', 18, 74], ['freeze', 5, 61], ['wall', 24, 61], ['gun', 10, 42], ['gun', 24, 40], ['freeze', 12, 30], ['wall', 6, 20], ['freeze', 24, 6],
];

/** A few zombies already stand about in the stretch before each hold. */
const LURKERS: [number, number][][] = [
  [[9, 139], [21, 139]],
  [[8, 107], [22, 102], [12, 102], [15, 97]],
  [[12, 74]],
  [[21, 31], [9, 28], [8, 21]],
];

export const PAGE: Plan = {
  id: 'page', rows: 168, start: START, startGate: START_GATE, rooms: ROOMS, gaps: [GAP], holes: HOLES, props: PROPS, stages: STAGES, pickups: PICKUPS, lurkers: LURKERS, pad: PAD, exit: 'tab', looks: [48, 79, 119],
  floor: [[0, 15, 149, 120], [1, 15, 125, 130], [2, 15, 112, 120], [3, 15, 69.5, 130], [4, 9.5, 43.5, 90]],
  arrows: [[15, 146.5, 0], [7, 132, 0], [22.5, 132, 0], [15, 116, 0], [8, 95, 0], [22, 95, 0], [15, 76, 0], [15, 60.8, 0], [21.5, 38, 0], [16, 28, -1], [8.5, 22, 0]],
};

/** A map with what follows from its plan. The same for every round on it, so nothing in here may change. */
export class GameMap {
  readonly rows: number;
  /** Every gate by the number of its stage, and the one at the start as the last. */
  readonly gates: (Rect | null)[];
  /** How high each low thing is. */
  readonly tops: Uint8Array;
  /** 1 where a cell is solid because of a block, and where it is no wall although it is solid. */
  readonly blocks: Uint8Array;
  readonly inner: Uint8Array;
  private readonly base: Uint8Array;
  constructor(readonly plan: Plan) {
    const n = COLS * (this.rows = plan.rows);
    this.gates = [...plan.stages.map((s) => s.gate), plan.startGate];
    this.tops = new Uint8Array(n);
    this.blocks = new Uint8Array(n);
    this.inner = new Uint8Array(n);
    const g = (this.base = new Uint8Array(n).fill(WALL));
    for (const q of plan.rooms) fill(g, q, OPEN);
    for (const q of plan.walls ?? []) fill(g, q, WALL);
    for (const q of plan.gaps) fill(g, q, VOID);
    for (const q of plan.isles ?? []) fill(g, q, OPEN);
    for (const q of plan.holes) fill(g, q, VOID);
    for (const q of this.gates) if (q) { fill(g, q, GATE); fill(this.inner, q, 1); }
    for (const p of plan.props) { fill(g, p, p.up ? LOW : p.kind === 'slit' ? SLIT : WALL); fill(this.tops, p, p.up * STEP); fill(this.blocks, p, 1); fill(this.inner, p, 1); }
  }
  /** Which of the four looks a row has. */
  look(r: number): number { const [a, b, c] = this.plan.looks; return r >= c ? 0 : r >= b ? 1 : r >= a ? 2 : 3; }
  /** As it is before anybody has opened anything. */
  grid(): Uint8Array { return this.base.slice(); }
  /** Whether it is one place to hold out in, without a way to go. */
  get stand(): boolean { return this.plan.stages[0].kind === 'stand'; }
  get last(): number { return this.plan.stages.length - 1; }
  /** Where the way begins and ends, from top to bottom, to say how far somebody is. */
  get top(): number { const { pad, stages } = this.plan; return pad ? pad.y : (stages[this.last].post.r + 2) * CELL; }
  get foot(): number { return (this.plan.start.r + 4) * CELL; }
}
export function fill(g: Uint8Array, q: Rect, v: number): void {
  for (let r = q.r; r < q.r + q.h; r++) for (let c = q.c; c < q.c + q.w; c++) g[r * COLS + c] = v;
}
