// The maps, laid out in cells, row 0 at the top. The attackers start at the bottom and the guards
// at the top. Besides the ground each has its colours, and what the computer's players must know:
// ways, places to stand and what to watch from there. All of them are our own: each begins with a kind
// of page and how that is laid out. No map of another game is traced or followed, and none may be.
export interface Rect { x: number; z: number; w: number; d: number }
export type CoverKind = 'parcel' | 'button' | 'banner';
export interface Cover extends Rect { h: number; kind: CoverKind }
export type Site = 'A' | 'B';
export type Point = [x: number, z: number];
/** A place to stand and what to watch from there. */
export type Post = [at: Point, look: Point];

export interface Theme {
  /** Ground, its lines and the letters on it. */
  floor: string; line: string; sign: string;
  /** Page elements on the walls: their paper, and pairs of a deep and a light colour. */
  paper: string; tints: [string, string][];
  /** The foot of the walls, light and dark, and the walls from above and behind. */
  foot: [string, string]; mass: string; top: string;
  sky: string; haze: string;
}
export interface GameMap {
  name: string; about: string;
  w: number; h: number;
  /** Areas cut out of solid wall, besides the starts. */
  rooms: Rect[];
  cover: Cover[];
  /** Where each side starts, and where it can buy. */
  home: { guard: Rect; raid: Rect };
  /** Where people start, if not evenly over the home. */
  start?: { guard: Point[]; raid: Point[] };
  sites: Record<Site, Rect>;
  /** Whoever is in here is on the way to that site. */
  zone: Record<Site, Rect>;
  theme: Theme;
  /** How calm the guards' aim is at their posts, 1 as usual and less where the ground is against them. */
  calm: number;
  /** Letters on the ground. */
  signs: [text: string, x: number, z: number][];
  hold: Record<Site | 'mid', Post[]>;
  /** Ways of the attackers, by the site they lead to. */
  lanes: Record<Site, Point[][]>;
  /** Where the attackers wait once the bomb is set. */
  keep: Record<Site, Point[]>;
}

const at = (x: number, z: number, w: number, d: number): Rect => ({ x, z, w, d });
const parcel = (x: number, z: number, w: number, d: number): Cover => ({ x, z, w, d, h: 1, kind: 'parcel' });
const button = (x: number, z: number, w: number, d: number): Cover => ({ x, z, w, d, h: 0.7, kind: 'button' });
/** A long banner that nobody sees over. */
const banner = (x: number, z: number, w: number, d: number): Cover => ({ x, z, w, d, h: 2.1, kind: 'banner' });
/** Two rows of six, for teams of more than five. */
const rows = (x: number, gap: number, ...z: number[]): Point[] => z.flatMap((b) => Array.from({ length: 6 }, (_, i): Point => [x + i * gap, b]));

export const MAPS = {
  shop: {
    name: '商品页', about: '小，对称，三条路',
    w: 44, h: 32,
    home: { guard: at(16, 1, 12, 5), raid: at(15, 26, 14, 5) },
    start: {
      raid: [[19.2, 28.4], [21.8, 28.8], [24.4, 28.8], [17.4, 28.2], [26.6, 28.2], ...rows(16.4, 2.2, 27, 30)],
      guard: [[24.6, 2.8], [19.8, 3.4], [22, 3.4], [17.6, 2.8], [26.6, 3], ...rows(17, 2, 1.6, 4.8)],
    },
    sites: { A: at(36, 3, 5, 4), B: at(3, 7, 4, 4) },
    zone: { A: at(29, 0, 15, 17), B: at(0, 0, 15, 17) },
    rooms: [
      at(31, 2, 12, 10), at(1, 2, 12, 10), at(28, 2, 3, 3), at(13, 2, 3, 3),
      // The middle, with a bend so that the two starts never see each other, and its ways to the sites.
      at(17, 15, 4, 11), at(23, 6, 4, 6), at(9, 12, 26, 3),
      // The long lanes with a niche each.
      at(38, 12, 4, 14), at(2, 12, 4, 14), at(29, 26, 13, 3), at(2, 26, 13, 3), at(35, 18, 3, 4), at(6, 18, 3, 4),
    ],
    cover: [
      parcel(34, 5, 2, 2), button(39, 8, 2, 1), parcel(33, 9, 1, 2), parcel(41, 3, 1, 2),
      parcel(4, 4, 2, 2), button(8, 8, 2, 1), parcel(10, 4, 1, 2), parcel(1, 9, 1, 2),
      button(18, 16, 2, 1), parcel(26, 9, 1, 2), parcel(20, 21, 1, 1), parcel(23, 7, 1, 1), parcel(21, 12, 1, 1),
      parcel(38, 17, 1, 2), parcel(41, 22, 1, 1), parcel(5, 16, 1, 2), parcel(2, 22, 1, 1),
      button(30, 13, 1, 1), parcel(14, 12, 1, 1),
    ],
    calm: 1,
    theme: {
      floor: '#e9edf2', line: '#d5dbe5', sign: '#9aa6bd', paper: '#ffffff', foot: ['#c4c9d2', '#9aa0ac'], mass: '#c3cbd9', top: '#6d7892', sky: '#bfe3ff', haze: '#d8ecfb',
      tints: [['#2b3a67', '#5f7adb'], ['#8c1f5c', '#ff7ab8'], ['#14535c', '#3dd6c8'], ['#7a4a12', '#ffb84d'], ['#3f2aa0', '#a995ff']],
    },
    signs: [['A →', 30.5, 27.8], ['← B', 13.5, 27.8], ['A →', 27, 13.8], ['← B', 17, 13.8], ['A →', 29.5, 3.8], ['← B', 14.5, 3.8]],
    hold: {
      A: [[[33.4, 3.6], [38, 12]], [[37.5, 7.6], [40, 14]], [[32, 8.2], [33, 13]], [[40.4, 6.6], [40, 14]]],
      B: [[[6.6, 3.6], [4, 13]], [[9.6, 9.6], [4, 13]], [[11.6, 7], [11, 13]], [[2.6, 5.6], [4, 13]]],
      mid: [[[24.6, 8.5], [23, 14]], [[25.6, 11.4], [20, 14]]],
    },
    lanes: {
      A: [[[36, 27.5], [40, 20], [39.5, 13]], [[19, 22], [22.5, 13.6], [31, 12.6]]],
      B: [[[8, 27.5], [4, 20], [4.5, 13]], [[19, 22], [18, 13.6], [12.6, 13.4]]],
    },
    keep: {
      A: [[33.4, 3.6], [41.5, 6.5], [39.5, 11], [32.4, 7.6], [37.5, 9.5]],
      B: [[8.6, 3.6], [2.6, 3], [4.4, 12], [11.6, 8], [8.5, 10.4]],
    },
  },

  // A beach around a rock. Through the rock leads a cave with two mouths, outside on the right a pier.
  beach: {
    name: '海边壁纸', about: '绕着礁石走，中间有岔开的洞',
    w: 56, h: 42,
    home: { guard: at(23, 2, 12, 5), raid: at(20, 36, 16, 5) },
    sites: { A: at(43, 15, 5, 5), B: at(7, 10, 5, 5) },
    zone: { A: at(34, 11, 21, 19), B: at(3, 7, 18, 22) },
    rooms: [
      at(20, 34, 4, 2), at(32, 34, 4, 2), at(9, 30, 35, 4),
      at(7, 20, 7, 10), at(4, 8, 15, 12),
      at(38, 25, 6, 5), at(44, 31, 10, 3), at(50, 25, 4, 6), at(36, 12, 17, 13),
      at(26, 20, 3, 10), at(19, 17, 17, 3),
      at(28, 7, 3, 10), at(16, 4, 7, 3), at(16, 7, 3, 1), at(35, 4, 7, 3), at(38, 7, 4, 5),
    ],
    cover: [
      parcel(17, 31, 1, 2), button(29, 30, 2, 1), parcel(38, 32, 1, 1), parcel(24, 33, 1, 1),
      parcel(12, 26, 2, 1), parcel(8, 23, 1, 1), parcel(9, 10, 1, 2), parcel(14, 9, 1, 2), button(13, 15, 2, 1), parcel(5, 16, 2, 1), parcel(16, 13, 1, 1),
      parcel(26, 25, 1, 1), parcel(23, 17, 1, 1), parcel(32, 19, 1, 1), button(28, 12, 2, 1),
      parcel(45, 16, 1, 2), parcel(40, 14, 1, 2), button(38, 21, 2, 1), parcel(47, 22, 2, 1), parcel(50, 15, 1, 2), parcel(48, 31, 1, 1), parcel(53, 28, 1, 1), parcel(43, 13, 2, 1),
    ],
    calm: 1,
    theme: {
      floor: '#f2e6c4', line: '#e2d3a8', sign: '#b59f6b', paper: '#f4fffb', foot: ['#9fcfc8', '#5f9f9b'], mass: '#8cc4c0', top: '#3f8a8c', sky: '#8fdcf5', haze: '#dff6f5',
      tints: [['#0f6f86', '#5fd6e8'], ['#c2571f', '#ffb27a'], ['#1f7a5c', '#7fe0b0'], ['#9a7a1f', '#ffe08a'], ['#7a3f86', '#dca0ea']],
    },
    signs: [['A →', 37, 32.4], ['← B', 19.6, 32.4], ['← B', 24.4, 18.8], ['A →', 30.6, 18.8], ['A →', 38, 5.8], ['← B', 20, 5.8]],
    hold: {
      A: [[[41.6, 13.2], [42, 26]], [[49, 13.6], [51.8, 26]], [[44, 21.5], [42, 28]], [[39, 13.4], [36.5, 18]], [[51.8, 18], [51.8, 28]]],
      B: [[[6, 9], [11, 21]], [[16.8, 9.4], [12, 21]], [[12.4, 9.4], [11.4, 22]], [[13.6, 13], [18.6, 18]], [[5, 14], [11, 21]]],
      mid: [[[29.4, 14], [28.4, 19]], [[30.4, 11], [29, 18]]],
    },
    lanes: {
      A: [[[34, 33], [42, 30], [42, 24]], [[34, 33], [46, 32.6], [52, 30], [52, 24]], [[27.5, 31], [27.5, 21], [34, 18.4], [38, 18.4]]],
      B: [[[22, 33], [13, 32], [11.4, 25], [11.4, 19]], [[27.5, 31], [27.5, 21], [21, 18.6], [17.6, 18]]],
    },
    keep: {
      A: [[39, 13.4], [51.8, 18], [42, 26.5], [37.4, 23.4], [49, 13.6]],
      B: [[16.8, 9.4], [5, 18.4], [11.4, 22], [17.6, 18.4], [6, 9]],
    },
  },

  // A page of frames from long ago: a strip of links down the left, a table of six cells with a door
  // in each border, and the bar at the bottom.
  retro: {
    name: '旧版首页', about: '六个格子，门对着门，左边一条长导航',
    w: 55, h: 42,
    home: { guard: at(22, 2, 14, 5), raid: at(34, 36, 16, 5) },
    sites: { A: at(42, 11, 5, 5), B: at(15, 20, 5, 5) },
    zone: { A: at(35, 8, 19, 22), B: at(8, 15, 20, 17) },
    rooms: [
      at(4, 8, 5, 26), at(9, 30, 41, 4), at(36, 34, 3, 2), at(45, 34, 3, 2),
      at(13, 9, 11, 7), at(27, 9, 8, 8), at(38, 9, 13, 10), at(13, 19, 12, 9), at(28, 20, 8, 8), at(40, 22, 10, 7),
      at(24, 11, 3, 3), at(35, 13, 3, 3), at(15, 16, 3, 3), at(31, 17, 3, 3), at(25, 22, 3, 3), at(36, 24, 4, 3), at(46, 19, 3, 3),
      at(29, 28, 3, 2), at(42, 29, 3, 1), at(20, 28, 3, 2), at(9, 24, 4, 3), at(9, 10, 4, 3),
      at(29, 7, 3, 2), at(22, 7, 2, 2), at(36, 4, 8, 3), at(41, 7, 3, 2),
    ],
    cover: [
      parcel(33, 31, 1, 2), parcel(24, 32, 1, 1), button(14, 31, 2, 1), parcel(6, 29, 1, 1), parcel(5, 18, 2, 1),
      parcel(18, 11, 2, 1), parcel(30, 13, 2, 1), button(30, 23, 2, 1), parcel(34, 26, 1, 1), parcel(43, 25, 2, 1), parcel(48, 23, 1, 1),
      parcel(17, 21, 1, 2), parcel(22, 20, 1, 2), button(14, 26, 2, 1), parcel(13, 20, 1, 1),
      parcel(44, 12, 2, 1), parcel(40, 15, 1, 2), button(48, 12, 1, 2), parcel(43, 17, 2, 1), parcel(39, 10, 1, 1),
    ],
    calm: 1.5,
    theme: {
      floor: '#cfd8d3', line: '#b9c5bf', sign: '#7f938b', paper: '#f4f7e8', foot: ['#b7c2bb', '#8b9992'], mass: '#aebdb6', top: '#6c8078', sky: '#9fe0d6', haze: '#d9efe8',
      tints: [['#0b6e6e', '#4fd0c0'], ['#6b2f8a', '#d08cf0'], ['#a8762a', '#f5d060'], ['#1f4fa0', '#7fb2ff'], ['#a83a5c', '#ff9ab8']],
    },
    signs: [['A ↑', 43.5, 31.6], ['← B', 27, 32.4], ['B →', 6.4, 25.8], ['A →', 33, 10.8], ['← B', 27.6, 26.6]],
    hold: {
      A: [[[39.4, 12.4], [47.4, 20]], [[49.8, 10.4], [47.4, 21]], [[42.4, 10.2], [47.4, 20.4]], [[49.8, 15.4], [36, 14.4]], [[45.6, 18], [47.4, 21]]],
      B: [[[23.8, 26.6], [13.4, 25.4]], [[14, 22], [21.4, 28.6]], [[20.6, 20], [21.4, 29]], [[23.8, 20.4], [11, 25.6]], [[16.4, 17.4], [16.4, 24]]],
      mid: [[[28, 10.4], [32.4, 18]], [[34, 10.4], [32.4, 18]]],
    },
    lanes: {
      A: [[[43.4, 32], [43.4, 28.4], [47.4, 23], [47.4, 18]], [[31, 32], [30.4, 28], [32.4, 19], [33, 15], [37, 14.4]], [[31, 32], [30.4, 27], [38, 25.4], [47, 22.6], [47.4, 18]]],
      B: [[[31, 32], [21.4, 30], [21.4, 26]], [[31, 32], [30.4, 27], [26.4, 23.4], [23, 23.6]], [[20, 32], [7, 31], [7, 26], [13.4, 25.4]]],
    },
    keep: {
      A: [[39.4, 12.4], [49.8, 15.4], [47.4, 20.4], [49.8, 10.4], [36.6, 14.4]],
      B: [[23.8, 26.6], [14, 22], [23.8, 20.4], [11, 25.4], [16.4, 17.4]],
    },
  },

  // A long recipe that winds down the page, with the kitchen in the middle and a garden at the side.
  bistro: {
    name: '美食博客', about: '像菜谱一样绕，厨房通两边，侧边有花园',
    w: 54, h: 44,
    home: { guard: at(25, 1, 14, 6), raid: at(4, 38, 15, 5) },
    sites: { A: at(8, 9, 5, 5), B: at(40, 18, 5, 5) },
    zone: { A: at(3, 5, 20, 24), B: at(27, 14, 24, 20) },
    rooms: [
      at(19, 38, 22, 4), at(37, 28, 3, 10), at(34, 15, 16, 13), at(40, 33, 10, 3), at(46, 28, 4, 5),
      at(5, 29, 5, 9), at(5, 26, 12, 3), at(13, 19, 3, 7), at(4, 6, 17, 13),
      at(19, 30, 9, 8), at(22, 20, 4, 10), at(16, 21, 6, 3), at(26, 20, 8, 3), at(22, 13, 3, 7),
      at(21, 9, 18, 4), at(27, 7, 4, 2), at(36, 7, 4, 8),
    ],
    cover: [
      button(25, 39, 2, 1), parcel(32, 40, 1, 2), parcel(37, 33, 1, 1), parcel(44, 33, 1, 1), parcel(49, 30, 1, 1),
      parcel(5, 32, 1, 1), parcel(11, 26, 1, 1), button(22, 33, 2, 1), parcel(26, 36, 1, 1), parcel(22, 26, 1, 1), parcel(24, 16, 1, 1), parcel(30, 22, 1, 1),
      parcel(10, 10, 1, 2), parcel(15, 8, 1, 2), button(8, 16, 2, 1), parcel(15, 14, 2, 1), parcel(5, 12, 1, 1), parcel(19, 7, 1, 1),
      parcel(32, 9, 1, 1),
      // Hides the guards who cross at the end of the corridor.
      banner(21, 11, 7, 1),
      parcel(42, 19, 1, 2), parcel(37, 19, 1, 2), button(43, 25, 2, 1), parcel(47, 18, 1, 2), parcel(39, 16, 2, 1), parcel(35, 25, 1, 1),
    ],
    calm: 0.15,
    theme: {
      floor: '#e6cdb8', line: '#d4b69c', sign: '#a97f60', paper: '#fff6ea', foot: ['#c98f6a', '#99603f'], mass: '#d3a584', top: '#94674c', sky: '#ffd9a8', haze: '#ffe9cf',
      tints: [['#a33a1f', '#ff8a5c'], ['#5f7a1f', '#b8d860'], ['#8a5a12', '#ffc857'], ['#7a1f3a', '#ff8aa0'], ['#2f5f4a', '#7fd0a0']],
    },
    signs: [['B →', 29.4, 40.4], ['A ↑', 7.4, 35.6], ['← A', 23.8, 24.6], ['B →', 28.4, 21.9], ['← A', 30.6, 11.4]],
    hold: {
      A: [[[6, 7.4], [15, 20]], [[18.4, 9.6], [15, 20]], [[12.6, 7.4], [15, 20]], [[7, 14.6], [15, 19.6]], [[17.4, 14.6], [15, 20]]],
      B: [[[36, 16.4], [38.4, 29]], [[41.4, 16.4], [35, 21]], [[48.6, 21.4], [38.4, 28.6]], [[38.6, 22], [34, 21.6]], [[45, 16.6], [47.6, 28.6]]],
      mid: [[[30.4, 12.4], [25, 12.6]], [[33, 12.2], [26, 12.6]]],
    },
    lanes: {
      A: [[[7.4, 36], [7.4, 28], [15, 27], [15, 18.6]], [[20.6, 36], [24, 29], [23.6, 22.6], [15, 22], [15, 18.6]]],
      B: [[[22, 39.6], [38, 39.6], [38.6, 28]], [[22, 39.6], [38, 39], [39, 34.6], [47.6, 34], [47.6, 27.6]], [[20.6, 36], [24, 29], [24.6, 21.6], [33.6, 21.4]]],
    },
    keep: {
      A: [[18.4, 9.6], [6, 17.6], [15, 21], [19.6, 16.4], [6, 7.4]],
      B: [[36, 16.4], [48.6, 21.4], [38.6, 27], [48, 26.6], [32, 21.4]],
    },
  },

  // One hall. Slides taller than a person stand across it, with a site at either end.
  carousel: {
    name: '轮播大厅', about: '一个大厅，高横幅隔成窄道',
    w: 58, h: 41,
    home: { guard: at(22, 1, 14, 5), raid: at(21, 35, 16, 5) },
    sites: { A: at(46, 12, 5, 5), B: at(7, 18, 5, 5) },
    zone: { A: at(37, 9, 17, 25), B: at(3, 9, 18, 25) },
    rooms: [
      at(4, 10, 50, 15),
      at(8, 35, 13, 3), at(8, 25, 4, 10), at(25, 25, 4, 10), at(37, 35, 13, 3), at(46, 25, 4, 10),
      at(12, 2, 10, 3), at(12, 5, 3, 5), at(29, 6, 4, 4), at(36, 2, 10, 3), at(43, 5, 3, 5),
    ],
    cover: [
      banner(15, 13, 2, 9), banner(20, 12, 2, 6), banner(20, 20, 2, 5), banner(25, 17, 6, 2), banner(28, 12, 6, 2), banner(35, 12, 2, 6), banner(35, 20, 2, 5), banner(41, 13, 2, 9),
      parcel(9, 19, 1, 2), parcel(5, 14, 2, 1), button(11, 14, 2, 1), parcel(4, 22, 1, 1), parcel(13, 23, 1, 1), parcel(19, 17, 1, 1),
      parcel(48, 13, 1, 2), parcel(51, 18, 2, 1), button(45, 19, 2, 1), parcel(53, 11, 1, 1), parcel(44, 23, 1, 1), parcel(38, 12, 1, 1),
      parcel(25, 22, 1, 1), parcel(32, 21, 1, 1), parcel(24, 13, 1, 1), parcel(11, 31, 1, 1), parcel(46, 30, 1, 1), parcel(28, 30, 1, 1), parcel(16, 36, 1, 1), parcel(42, 36, 1, 1),
    ],
    calm: 1,
    theme: {
      floor: '#b9c2cf', line: '#a3aebf', sign: '#6f7d94', paper: '#e8edf6', foot: ['#8d97a8', '#5f6a7d'], mass: '#8f9bb0', top: '#56627a', sky: '#a9bdd6', haze: '#cbd6e4',
      tints: [['#1f3f6b', '#5fa0e0'], ['#7a3a12', '#ff9a4d'], ['#2f5f3a', '#7fd08a'], ['#5f2f6b', '#c48ad8'], ['#4a4a5f', '#b0b0d0']],
    },
    signs: [['A →', 39.6, 37], ['← B', 18.8, 37], ['A →', 32, 24], ['← B', 24, 24], ['A →', 39, 4], ['← B', 18, 4]],
    hold: {
      A: [[[50, 11], [48, 26]], [[45, 15.6], [48, 26]], [[52.6, 15], [48.4, 26]], [[40, 11.4], [39, 23]], [[43.8, 11], [44, 24]]],
      B: [[[7, 16], [10, 27]], [[13.4, 16], [10.4, 27]], [[5, 20], [10, 26]], [[18.4, 11.4], [18.4, 17]], [[9, 12], [10, 26]]],
      mid: [[[26, 12], [23.4, 21]], [[32.6, 15.6], [32, 23]]],
    },
    lanes: {
      A: [[[39, 36.4], [48, 34], [48, 24]], [[27, 33], [27.4, 24], [33.4, 19], [39, 19], [40, 23.4]], [[27, 33], [27.4, 23.6], [33, 19], [38.4, 19], [39.4, 11.4], [44, 11.4]]],
      B: [[[19, 36.4], [10, 34], [10, 24.4]], [[27, 33], [27, 23], [22.6, 18.4], [18.4, 18], [18, 23.4], [12, 23.4]], [[27, 33], [27, 23], [22.6, 19], [18.4, 18.4], [18.4, 11.6], [13, 12]]],
    },
    keep: {
      A: [[50, 11], [45, 15.6], [52.6, 21], [48, 26], [44.4, 11]],
      B: [[7, 16], [13.4, 16], [10, 26], [5, 12], [14, 22]],
    },
  },
} satisfies Record<string, GameMap>;
export type MapId = keyof typeof MAPS;
