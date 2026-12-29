// The map of the escape: one long infected web page, walked from its footer up to the new-tab
// button. Everything is laid out in cells, row 0 at the top. No drawing and no rules in here.

import type { GunKind } from './guns';

export const CELL = 40;
export const COLS = 30;
export const ROWS = 168;

/** What stands in a cell. Bullets and sight pass over VOID, nobody walks on it. */
export const OPEN = 0;
export const WALL = 1;
export const VOID = 2;
export const GATE = 3;
/** Something low enough to jump on. How high it is says TOPS. */
export const LOW = 4;
/** One step up, in the same measure as the map. A jump gets over one of them, never over two. */
export const STEP = 26;

export interface Rect { c: number; r: number; w: number; h: number }
export type PropKind = 'image' | 'video' | 'button' | 'search' | 'comment' | 'ad' | 'chart' | 'cart' | 'text' | 'cookie' | 'box' | 'stair';
export interface Prop extends Rect { kind: PropKind; label: string; up: number }

const at = (c: number, r: number, w: number, h: number): Rect => ({ c, r, w, h });
/** These can be jumped on, so everything that looks alike behaves alike. */
const LOWS: PropKind[] = ['button', 'search', 'cart', 'text', 'cookie', 'box', 'stair'];
/** `up` is how many steps high it is; 0 for what nobody can climb. */
const prop = (kind: PropKind, c: number, r: number, w: number, h: number, label = '', up = LOWS.includes(kind) ? 1 : 0): Prop => ({ kind, c, r, w, h, label, up });

export type StageKind = 'download' | 'captcha' | 'bridge' | 'lift';
export interface Stage {
  kind: StageKind;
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
}

export const START = at(9, 156, 12, 7);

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
export const GAP = at(4, 48, 22, 12);
export const BRIDGE = at(13, 48, 4, 12);
/** Torn out of the floor. There is no way round them, only over them; two cells is as far as a jump goes. */
export const HOLES: Rect[] = [at(11, 148, 8, 1), at(20, 94, 4, 2), at(10, 75, 10, 1), at(13, 53, 4, 1)];

export const PROPS: Prop[] = [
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
export const CAPTCHA = { x: 15 * CELL, y: 85 * CELL, r: 165 };

/** Shut while everybody gets ready. */
export const START_GATE = at(11, 150, 8, 2);

export const STAGES: Stage[] = [
  { kind: 'download', zone: at(6, 120, 18, 9), post: at(9, 121, 12, 5), time: 24, gate: at(12, 118, 6, 2), vents: [[5, 139, 0], [25, 139, 0], [15, 143, 0.3]], rate: 1.8, cap: 20, crash: 104 },
  { kind: 'captcha', zone: at(9, 81, 12, 9), post: at(11, 82, 8, 6), time: 24, gate: at(12, 78, 6, 2), vents: [[4, 98, 0], [26, 98, 0], [1, 86, 0.3], [28, 86, 0.5]], rate: 2, cap: 22, crash: 74 },
  { kind: 'bridge', zone: at(4, 60, 22, 7), post: at(8, 61, 14, 5), time: 26, gate: null, vents: [[11, 73, 0], [18, 73, 0], [1, 65, 0.35], [28, 65, 0.35]], rate: 2.2, cap: 24, crash: 43 },
  { kind: 'lift', zone: at(4, 4, 22, 13), post: at(12, 6, 6, 6), time: 24, gate: null, vents: [[20, 29, 0], [7, 27, 0], [1, 11, 0.25], [28, 11, 0.45]], rate: 1.3, cap: 15, crash: 21 },
];

export type ItemKind = GunKind | 'freeze' | 'wall' | 'nade';
/** Which kind of gun lies where is up to the round. None at the start, that is what the shop is for. */
export const PICKUPS: ['gun' | 'freeze' | 'wall' | 'nade', number, number][] = [
  ['gun', 4, 145], ['gun', 25, 136], ['freeze', 11, 134], ['wall', 22, 122], ['freeze', 8, 122],
  ['gun', 7, 107], ['gun', 22, 107], ['gun', 15, 122], ['gun', 6, 87], ['gun', 23, 87], ['wall', 11, 97], ['freeze', 26, 100], ['wall', 8, 85], ['freeze', 22, 86],
  ['gun', 18, 74], ['freeze', 5, 61], ['wall', 24, 61], ['gun', 10, 42], ['gun', 24, 40], ['freeze', 12, 30], ['wall', 6, 20], ['freeze', 24, 6],
];

/** Every gate by the number of its stage, and the one at the start as the last. */
export const GATES: (Rect | null)[] = [...STAGES.map((s) => s.gate), START_GATE];

/** A few zombies already stand about in the stretch before each hold. */
export const LURKERS: [number, number][][] = [
  [[9, 139], [21, 139]],
  [[8, 107], [22, 102], [12, 102], [15, 97]],
  [[12, 74]],
  [[21, 31], [9, 28], [8, 21]],
];

export function buildGrid(): Uint8Array {
  const g = new Uint8Array(COLS * ROWS).fill(WALL);
  const put = (q: Rect, v: number) => {
    for (let r = q.r; r < q.r + q.h; r++) for (let c = q.c; c < q.c + q.w; c++) g[r * COLS + c] = v;
  };
  for (const q of ROOMS) put(q, OPEN);
  put(GAP, VOID);
  for (const q of HOLES) put(q, VOID);
  for (const q of GATES) if (q) put(q, GATE);
  for (const p of PROPS) put(p, p.up ? LOW : WALL);
  return g;
}

/** How high each low thing is. */
export const TOPS = (() => {
  const m = new Uint8Array(COLS * ROWS);
  for (const p of PROPS) for (let r = p.r; r < p.r + p.h; r++) for (let c = p.c; c < p.c + p.w; c++) m[r * COLS + c] = p.up * STEP;
  return m;
})();
