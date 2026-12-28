// Everything about the siege that is a number: the map, the animals, the foes and the waves.

export type Cell = [number, number];
export type BlockKind = 'image' | 'card' | 'button';
/** Each wave: [kind, how many, seconds between two, seconds before the first]. */
export type Wave = [FoeKind, number, number, number][];
/** A map is laid out for a wide screen, foes going from left to right. On an upright one it is shown on its side. */
export interface Level {
  id: string;
  name: string;
  about: string;
  cols: number;
  rows: number;
  starts: Cell[];
  home: Cell;
  pits: Cell[];
  /** Parts of the page that never move: [column, row, width, height]. */
  walls: [number, number, number, number][];
  /** Pieces that the player may drag about between waves: [kind, column, row, width, height]. */
  blocks: [BlockKind, number, number, number, number][];
  money: number;
  /** Health of all foes here, 1 being as in FOES. */
  hard: number;
  waves: Wave[];
}

export const LIVES = 20;

/** In the order of the rows of assets/siege/animals.png. The first six are the team to begin with. */
export const KINDS = [
  'badger', 'kangaroo', 'fox', 'flamingo', 'snail', 'puffer',
  'croc', 'raccoon', 'goat', 'penguin', 'octopus', 'bat', 'beaver', 'opossum', 'capybara',
  'hamster', 'sloth', 'rooster', 'elephant', 'chameleon', 'crab', 'shark', 'bee', 'gorilla',
  'panda', 'rabbit', 'turtle', 'frog', 'owl', 'peacock', 'spider', 'snake', 'duck', 'llama', 'pig', 'lion',
] as const;
export type Kind = (typeof KINDS)[number];
/** How many kinds one may take along. */
export const TEAM = 6;
export interface Animal {
  cost: number;
  /** For each of the three levels. */
  dmg: number[];
  cd: number[];
  /** In cells. The kangaroo reaches the one cell in front of it, the fox looks along rows and columns. */
  range: number[];
  /** What it can move: see `weight` below. */
  power?: number[];
  /** Reaches what flies. */
  air?: boolean;
  /** Works along the way it looks, and can be turned. */
  turns?: boolean;
  /** Gets through a thick hide. */
  raw?: boolean;
  /** What is its own, by level: see the comment at each. */
  n?: number[];
  /** Radius of a blast, or half the angle of a cone. */
  wide?: number;
}
export const ANIMALS: Record<Kind, Animal> = {
  badger: { cost: 60, dmg: [15, 28, 52], cd: [1.3, 1.2, 1.05], range: [1.5, 1.5, 1.9] },
  /** `n`: how many it hits at once. */
  kangaroo: { cost: 70, dmg: [12, 22, 40], cd: [1.15, 0.95, 0.8], range: [1, 1, 1], power: [1, 1.6, 2.4], turns: true, n: [1, 2, 3] },
  fox: { cost: 70, dmg: [10, 18, 32], cd: [2.4, 1.9, 1.5], range: [4, 5, 6], power: [1.2, 1.9, 2.8] },
  flamingo: { cost: 60, dmg: [6.5, 11, 17], cd: [0.65, 0.6, 0.55], range: [2.8, 3.1, 3.5], air: true },
  /** `n`: speed left to whoever walks through the slime. */
  snail: { cost: 50, dmg: [2.5, 4.5, 8], cd: [0.5, 0.5, 0.5], range: [1.5, 1.5, 1.9], raw: true, n: [0.62, 0.54, 0.45] },
  puffer: { cost: 80, dmg: [13, 24, 40], cd: [1.7, 1.55, 1.4], range: [2.1, 2.3, 2.6], air: true },
  /** Bites the healthiest one in reach. */
  croc: { cost: 80, dmg: [46, 88, 165], cd: [1.9, 1.75, 1.6], range: [1.5, 1.5, 1.9], raw: true },
  /** `n`: bytes on top for whoever it finishes. */
  raccoon: { cost: 80, dmg: [13, 24, 43], cd: [1.5, 1.4, 1.25], range: [2.6, 2.9, 3.2], wide: 0.9, n: [1, 1, 2] },
  goat: { cost: 80, dmg: [16, 30, 54], cd: [1.8, 1.55, 1.3], range: [2, 3, 3], power: [1.2, 2, 3], turns: true },
  /** `n`: how many the button hits, `wide`: from one to the next. */
  penguin: { cost: 70, dmg: [11, 20, 35], cd: [1.4, 1.3, 1.15], range: [2.4, 2.6, 2.9], n: [3, 4, 5], wide: 1.8 },
  /** `n`: arms. */
  octopus: { cost: 80, dmg: [9, 16.5, 29], cd: [0.95, 0.9, 0.8], range: [1.9, 1.9, 2.3], n: [4, 5, 6] },
  /** `n`: speed left to whoever hears it, for LAG seconds. */
  bat: { cost: 60, dmg: [8, 15, 26], cd: [1.4, 1.3, 1.2], range: [2.4, 2.7, 3], air: true, wide: 0.75, n: [0.7, 0.6, 0.5] },
  /** `n`: seconds that a dam stops someone. */
  beaver: { cost: 60, dmg: [12, 22, 40], cd: [4.5, 4, 3.4], range: [1.9, 2.1, 2.4], n: [1.3, 1.7, 2.1] },
  /** `n`: cells that they run back. */
  opossum: { cost: 70, dmg: [13, 24, 42], cd: [3.4, 3, 2.6], range: [1.5, 1.7, 1.9], power: [1.2, 2, 3], n: [2, 2, 3] },
  /** `n`: how much faster those next to it work. */
  capybara: { cost: 70, dmg: [0, 0, 0], cd: [1, 1, 1], range: [1.5, 1.5, 1.9], n: [0.25, 0.4, 0.55] },
  /** `n`: cookies in its cheeks. `cd` is for filling them. */
  hamster: { cost: 70, dmg: [5.5, 9.5, 16], cd: [2.6, 2.4, 2.1], range: [2.4, 2.6, 2.9], air: true, n: [8, 9, 11] },
  sloth: { cost: 60, dmg: [16, 30, 54], cd: [2.4, 2.2, 2], range: [1.9, 2.1, 2.4], wide: 1.3, n: [0.6, 0.5, 0.42] },
  /** `n`: seconds that everyone stands still. */
  rooster: { cost: 70, dmg: [13, 24, 42], cd: [3.2, 2.9, 2.6], range: [1.9, 2.1, 2.4], air: true, n: [0.9, 1.15, 1.4] },
  /** `n`: cells of road that it takes back at most. */
  elephant: { cost: 80, dmg: [12, 22, 40], cd: [4.5, 4, 3.5], range: [2.2, 2.5, 2.8], power: [1.6, 2.6, 4], n: [4, 5, 7] },
  /** `n`: times the damage to whoever is unhurt. */
  chameleon: { cost: 70, dmg: [14, 26, 46], cd: [1.4, 1.3, 1.15], range: [3.4, 3.8, 4.3], air: true, n: [2.5, 2.5, 3] },
  crab: { cost: 60, dmg: [19, 35, 63], cd: [1.15, 1.05, 0.95], range: [1, 2, 2], turns: true },
  shark: { cost: 80, dmg: [21, 39, 70], cd: [2, 1.85, 1.65], range: [3, 4, 5] },
  /** A sting hurts by `dmg` a second for `n` seconds. */
  bee: { cost: 60, dmg: [8, 14.5, 25], cd: [1, 0.9, 0.75], range: [2.8, 3.1, 3.5], air: true, raw: true, n: [3, 3, 3.5] },
  gorilla: { cost: 90, dmg: [33, 61, 110], cd: [2.5, 2.3, 2.1], range: [1.5, 1.7, 1.9], wide: 1.1, n: [0.3, 0.4, 0.5] },
  /** `n`: quick pats at one, before the blow around it that is DARK times as hard. */
  panda: { cost: 70, dmg: [9, 17, 30], cd: [0.5, 0.45, 0.4], range: [1.5, 1.5, 1.9], n: [4, 4, 4] },
  /** Sends one back to the way in. Never the same one twice, and never the boss. */
  rabbit: { cost: 80, dmg: [20, 38, 70], cd: [5, 4.2, 3.4], range: [2.2, 2.5, 2.8] },
  /** `n`: how many a wave it keeps out of the home page. */
  turtle: { cost: 80, dmg: [5, 9.5, 17], cd: [0.5, 0.5, 0.5], range: [1.5, 1.5, 1.9], raw: true, n: [1, 2, 3] },
  /** `n`: hops, each HOP times as hard as the last. */
  frog: { cost: 70, dmg: [7, 13, 22], cd: [1.8, 1.65, 1.45], range: [2.1, 2.3, 2.6], n: [3, 4, 4], wide: 1.8 },
  /** `n`: share of damage that whoever is under the glass takes on top, for GLASS seconds. */
  owl: { cost: 60, dmg: [7, 13, 22], cd: [1.8, 1.6, 1.4], range: [3.2, 3.6, 4], air: true, n: [0.3, 0.42, 0.58] },
  peacock: { cost: 80, dmg: [15, 28, 49], cd: [1.9, 1.75, 1.55], range: [2.7, 3, 3.3], air: true, wide: 0.6 },
  /** `n`: speed left to whoever walked into the web. */
  spider: { cost: 50, dmg: [8, 15, 26], cd: [3.2, 2.8, 2.4], range: [2.3, 2.6, 2.9], n: [0.42, 0.36, 0.3] },
  /** `n`: how much harder it can bite in the end, after FED foes. */
  snake: { cost: 70, dmg: [14, 26, 46], cd: [0.95, 0.9, 0.8], range: [1.5, 1.5, 1.9], n: [1, 1, 1] },
  duck: { cost: 70, dmg: [32, 59, 104], cd: [3.4, 3.1, 2.7], range: [2.3, 2.6, 2.9], wide: 1.3 },
  llama: { cost: 70, dmg: [12, 22, 38], cd: [1.15, 1.05, 0.95], range: [2.4, 2.7, 3], air: true, wide: 0.9, n: [0.6, 0.5, 0.42] },
  /** `n`: times the damage on top, with RICH bytes saved. */
  pig: { cost: 60, dmg: [9, 16, 28], cd: [1, 0.95, 0.85], range: [2.1, 2.3, 2.6], air: true, n: [1.5, 1.5, 1.5] },
  /** `n`: seconds that the pin holds. */
  lion: { cost: 80, dmg: [28, 52, 94], cd: [2.1, 1.95, 1.75], range: [1.7, 1.9, 2.2], n: [0.8, 1, 1.3] },
};
/** Seconds that a cry or a lash slows. */
export const LAG = 1.6;
/** Whoever was stopped cannot be stopped again for this long after. */
export const CALM = 2.2;
/** Seconds that a dam and a web stand, and until the duck's decoy goes off. */
export const STAND = { beaver: 3, spider: 6, duck: 1.3 };
/** Seconds between two cookies out of the hamster's cheeks. */
export const SPIT = 0.13;
export const DARK = 2.2;
export const HOP = 1.3;
export const GLASS = 3.5;
export const FED = 30;
export const RICH = 500;
/** A foe shoved against something takes the blow this many times over. */
export const SLAM = 2;
/** Upgrades cost this share of the price. */
export const RAISE = [0.9, 1.7];
/** Share of what was paid that comes back, once a wave has seen the animal. */
export const REFUND = 0.7;

export type FoeKind = 'popup' | 'timer' | 'cookie' | 'crumb' | 'video' | 'note' | 'boss';
export interface Foe {
  hp: number;
  /** Cells a second. */
  speed: number;
  /** A foe can be moved when its weight, times the share of its health that is left, is within the power. */
  weight: number;
  pay: number;
  /** Lives it takes. */
  bite: number;
  /** Taken off every blow, so many small ones do little. Slime ignores it. */
  hide?: number;
}
export const FOES: Record<FoeKind, Foe> = {
  popup: { hp: 30, speed: 1.15, weight: 1, pay: 5, bite: 1 },
  timer: { hp: 22, speed: 2.1, weight: 0.8, pay: 5, bite: 1 },
  cookie: { hp: 95, speed: 0.8, weight: 2.6, pay: 11, bite: 2, hide: 1.5 },
  crumb: { hp: 18, speed: 1.5, weight: 0.4, pay: 2, bite: 1 },
  video: { hp: 170, speed: 0.72, weight: 4, pay: 18, bite: 3, hide: 4 },
  note: { hp: 28, speed: 0.95, weight: 9, pay: 7, bite: 1 },
  boss: { hp: 660, speed: 0.5, weight: 7, pay: 0, bite: 20, hide: 3 },
};
export const CRUMBS = 3;
/** The video hurries everyone around it. */
export const NOISE = { range: 1.7, haste: 1.3 };
/** The full-screen ad leaves a popup behind every so many seconds. */
export const LITTER = 5;

/**
 * Reads a map drawn with letters: `>` way in, `H` home page, `o` pit, `#` wall that stays, and pieces to drag,
 * `i` image, `c` card, `b` button. Neighbours with the same letter are one piece, so the capital letter
 * is there for two that touch.
 */
function draw(text: string): Pick<Level, 'cols' | 'rows' | 'starts' | 'home' | 'pits' | 'walls' | 'blocks'> {
  const g = text.trim().split('\n').map((r) => r.trim().split(''));
  const [cols, rows] = [g[0].length, g.length];
  const out: ReturnType<typeof draw> = { cols, rows, starts: [], home: [0, 0], pits: [], walls: [], blocks: [] };
  const kinds: Record<string, BlockKind> = { i: 'image', c: 'card', b: 'button' };
  for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) {
    const ch = g[y][x];
    if (ch === '>') out.starts.push([x, y]);
    else if (ch === 'H') out.home = [x, y];
    else if (ch === 'o') out.pits.push([x, y]);
    else if (ch !== '.') {
      let [w, h] = [1, 1];
      while (g[y][x + w] === ch) w++;
      while (g[y + h] && g[y + h].slice(x, x + w).every((c) => c === ch)) h++;
      for (let v = y; v < y + h; v++) for (let u = x; u < x + w; u++) g[v][u] = '.';
      if (ch === '#') out.walls.push([x, y, w, h]);
      else out.blocks.push([kinds[ch.toLowerCase()], x, y, w, h]);
    }
  }
  return out;
}

export const LEVELS: Level[] = [
  {
    id: 'shop', name: '商品页', about: '一个入口，空地多，适合练手',
    cols: 18, rows: 10, starts: [[0, 4]], home: [17, 5],
    pits: [[4, 8], [8, 1], [12, 8]],
    walls: [],
    blocks: [['image', 4, 0, 1, 3], ['card', 4, 5, 1, 2], ['card', 8, 4, 1, 3], ['button', 8, 9, 1, 1], ['image', 12, 1, 1, 3], ['card', 14, 6, 1, 2], ['card', 6, 7, 1, 2]],
    money: 220, hard: 0.85,
    waves: [
      [['popup', 8, 1.3, 0]],
      [['popup', 13, 1, 0]],
      [['popup', 8, 1, 0], ['timer', 7, 0.8, 7]],
      [['cookie', 2, 6, 0], ['popup', 12, 1, 3]],
      [['popup', 14, 0.8, 0], ['note', 3, 2.5, 4]],
      [['timer', 14, 0.6, 0], ['cookie', 4, 3, 4]],
      [['video', 3, 5, 0], ['popup', 18, 0.7, 2]],
      [['note', 7, 1.6, 0], ['cookie', 5, 2.6, 2], ['timer', 9, 0.7, 10]],
      [['video', 4, 4, 0], ['popup', 16, 0.7, 1], ['cookie', 4, 3, 6], ['note', 5, 2, 8]],
      [['popup', 14, 0.8, 0], ['boss', 1, 1, 6], ['timer', 12, 0.8, 16], ['video', 2, 6, 18]],
    ],
  },
  {
    id: 'forum', name: '评论区', about: '两个入口，两边都要守',
    cols: 20, rows: 11, starts: [[0, 1], [0, 9]], home: [19, 5],
    pits: [[4, 5], [9, 2], [9, 8], [14, 5]],
    walls: [[1, 4, 2, 3], [6, 5, 3, 1]],
    blocks: [['card', 4, 2, 1, 2], ['card', 4, 7, 1, 2], ['image', 12, 0, 1, 3], ['image', 12, 8, 1, 3], ['card', 14, 2, 1, 2], ['card', 14, 7, 1, 2], ['button', 17, 5, 1, 1], ['image', 16, 0, 1, 3]],
    money: 300, hard: 1,
    waves: [
      [['popup', 12, 1, 0]],
      [['popup', 12, 0.8, 0], ['timer', 6, 0.8, 6]],
      [['popup', 10, 0.8, 0], ['cookie', 2, 5, 3]],
      [['timer', 16, 0.5, 0], ['note', 4, 2, 4]],
      [['cookie', 6, 2.5, 0], ['popup', 12, 0.7, 4]],
      [['video', 2, 6, 0], ['popup', 20, 0.6, 1]],
      [['note', 9, 1.2, 0], ['timer', 14, 0.6, 5]],
      [['video', 4, 4, 0], ['cookie', 6, 2.4, 2], ['popup', 12, 0.6, 8]],
      [['timer', 24, 0.4, 0], ['note', 6, 1.5, 4], ['video', 3, 4, 8]],
      [['cookie', 10, 1.6, 0], ['popup', 20, 0.5, 3], ['note', 6, 1.5, 12]],
      [['video', 7, 2.6, 0], ['timer', 18, 0.5, 5], ['cookie', 5, 2, 12]],
      [['popup', 18, 0.6, 0], ['boss', 1, 1, 5], ['video', 4, 4, 12], ['timer', 16, 0.6, 18], ['note', 5, 2, 20]],
    ],
  },
  {
    id: 'checkout', name: '结算页', about: '长走廊加岔路，中途就有一个首领',
    cols: 22, rows: 12, starts: [[0, 2], [0, 9]], home: [21, 6],
    pits: [[5, 1], [5, 10], [10, 5], [10, 6], [16, 2], [16, 9]],
    walls: [[2, 5, 6, 2], [13, 4, 1, 4], [18, 3, 1, 2], [18, 7, 1, 2]],
    blocks: [['card', 5, 3, 1, 2], ['card', 5, 7, 1, 2], ['image', 10, 1, 1, 3], ['image', 10, 8, 1, 3], ['card', 13, 1, 1, 2], ['card', 13, 9, 1, 2], ['image', 16, 4, 1, 3], ['button', 18, 0, 1, 1], ['button', 18, 11, 1, 1], ['card', 8, 9, 1, 2]],
    money: 340, hard: 0.72,
    waves: [
      [['popup', 14, 0.9, 0]],
      [['timer', 14, 0.7, 0]],
      [['popup', 14, 0.7, 0], ['cookie', 3, 4, 3]],
      [['note', 6, 1.5, 0], ['popup', 14, 0.7, 2]],
      [['video', 3, 5, 0], ['timer', 14, 0.6, 3]],
      [['cookie', 8, 2, 0], ['popup', 14, 0.6, 4]],
      [['popup', 14, 0.7, 0], ['boss', 1, 1, 6]],
      [['note', 12, 1, 0], ['timer', 20, 0.5, 4]],
      [['video', 6, 3, 0], ['cookie', 6, 2.4, 3], ['popup', 14, 0.6, 8]],
      [['timer', 30, 0.35, 0], ['cookie', 8, 2, 4]],
      [['popup', 34, 0.4, 0], ['note', 10, 1.2, 5], ['video', 3, 4, 8]],
      [['video', 10, 2, 0], ['timer', 16, 0.6, 8]],
      [['cookie', 14, 1.3, 0], ['note', 12, 1, 6], ['popup', 20, 0.5, 10]],
      [['popup', 20, 0.5, 0], ['boss', 2, 12, 4], ['video', 6, 3, 10], ['timer', 20, 0.5, 18], ['note', 8, 1.5, 22]],
    ],
  },
  {
    id: 'search', name: '搜索页', about: '首页在正中间，两头夹击',
    ...draw(`
      .....................
      ...#######.#######...
      ...#.............#...
      ...c..o...i...o..c...
      ...c......i......c...
      >..#...b..H..b...#..>
      ...c......I......c...
      ...c..o...I...o..c...
      ...#.............#...
      ...#######.#######...
      .....................`),
    money: 340, hard: 0.65,
    waves: [
      [['popup', 14, 0.9, 0]],
      [['popup', 10, 0.8, 0], ['timer', 8, 0.7, 4]],
      [['cookie', 4, 3, 0], ['popup', 12, 0.7, 3]],
      [['timer', 18, 0.5, 0]],
      [['note', 6, 1.5, 0], ['popup', 16, 0.6, 2]],
      [['video', 4, 4, 0], ['popup', 14, 0.6, 3]],
      [['cookie', 8, 1.8, 0], ['timer', 14, 0.5, 5]],
      [['note', 7, 1.4, 0], ['video', 4, 3, 4]],
      [['popup', 34, 0.35, 0], ['cookie', 6, 2, 5]],
      [['video', 6, 2.6, 0], ['timer', 20, 0.45, 6]],
      [['cookie', 10, 1.5, 0], ['note', 5, 1.6, 5], ['popup', 16, 0.5, 8]],
      [['popup', 16, 0.6, 0], ['boss', 2, 10, 4], ['timer', 16, 0.5, 14], ['video', 3, 3, 18]],
    ],
  },
  {
    id: 'album', name: '相册', about: '八张大图随便搬，从左上角守到右下角',
    ...draw(`
      >...................
      ....................
      ...ii..II..ii..II...
      ...ii..II..ii..II...
      ....................
      .o.......o.......o..
      ...II..ii..II..ii...
      ...II..ii..II..ii...
      ....................
      .....o........o.....
      ....................
      ...................H`),
    money: 260, hard: 0.64,
    waves: [
      [['popup', 12, 1, 0]],
      [['timer', 12, 0.7, 0]],
      [['popup', 14, 0.7, 0], ['cookie', 3, 4, 3]],
      [['video', 2, 6, 0], ['popup', 12, 0.7, 2]],
      [['cookie', 7, 2, 0], ['timer', 10, 0.6, 5]],
      [['note', 8, 1.2, 0], ['popup', 16, 0.5, 2]],
      [['video', 5, 3, 0], ['cookie', 4, 2.5, 4]],
      [['timer', 30, 0.35, 0]],
      [['video', 6, 2.6, 0], ['popup', 20, 0.5, 3], ['note', 6, 1.5, 8]],
      [['cookie', 14, 1.2, 0], ['timer', 14, 0.5, 8]],
      [['video', 9, 2, 0], ['note', 10, 1, 5]],
      [['popup', 20, 0.5, 0], ['boss', 1, 1, 5], ['cookie', 8, 1.8, 10], ['timer', 20, 0.4, 16]],
    ],
  },
  {
    id: 'live', name: '直播间', about: '三面都有入口，轮流来',
    ...draw(`
      ....>................
      ..........c..........
      .......o..c...o...i..
      ..................i..
      ..c....######........
      >.c....######...o...H
      ..c....######........
      .......######........
      ..................I..
      .......o..C...o...I..
      ..........C..........
      ....>................`),
    money: 400, hard: 0.55,
    waves: [
      [['popup', 15, 0.8, 0]],
      [['timer', 15, 0.6, 0]],
      [['popup', 18, 0.6, 0], ['cookie', 3, 4, 3]],
      [['note', 9, 1, 0], ['popup', 12, 0.6, 3]],
      [['video', 3, 4, 0], ['timer', 15, 0.5, 3]],
      [['cookie', 9, 1.6, 0], ['popup', 15, 0.5, 4]],
      [['popup', 45, 0.3, 0]],
      [['video', 6, 2.5, 0], ['note', 9, 1, 4]],
      [['timer', 30, 0.35, 0], ['cookie', 6, 2, 4]],
      [['video', 6, 2.4, 0], ['cookie', 9, 1.6, 4]],
      [['note', 15, 0.8, 0], ['popup', 30, 0.4, 3]],
      [['video', 9, 2, 0], ['timer', 24, 0.4, 6]],
      [['popup', 21, 0.5, 0], ['boss', 2, 12, 4], ['cookie', 9, 1.6, 12], ['note', 9, 1, 20]],
    ],
  },
  {
    id: 'download', name: '下载站', about: '满地是坑，敌人又重又多',
    ...draw(`
      .....o.......o......
      .........o.......o..
      ..o..c.....c........
      .....c..o..c..o..c..
      .....c.....c.....c..
      >..o.....o.....o...H
      ........i.....i.....
      .....o..i..o..i..o..
      ..o.....i.....i.....
      ...........o........
      .....o.......o......`),
    money: 280, hard: 0.7,
    waves: [
      [['popup', 14, 0.9, 0]],
      [['cookie', 4, 3, 0]],
      [['popup', 24, 0.5, 0]],
      [['cookie', 6, 2, 0], ['timer', 10, 0.6, 4]],
      [['video', 4, 3, 0]],
      [['popup', 30, 0.4, 0], ['cookie', 4, 3, 4]],
      [['note', 6, 1.4, 0], ['timer', 20, 0.45, 2]],
      [['video', 6, 2.4, 0], ['cookie', 6, 2, 4]],
      [['popup', 44, 0.3, 0]],
      [['cookie', 16, 1.1, 0]],
      [['video', 10, 1.8, 0], ['popup', 16, 0.5, 6]],
      [['popup', 20, 0.5, 0], ['boss', 1, 1, 5], ['video', 5, 2.5, 10], ['cookie', 8, 1.8, 14]],
    ],
  },
  {
    id: 'admin', name: '后台', about: '来回四条长走廊，先把墙上的缺口堵上',
    ...draw(`
      >.....................
      ..............b.......
      #########..########...
      ....cc.............o..
      ............CC........
      ...########..#########
      ..o...................
      .........cc.....b.....
      ######..###########...
      ............CC........
      ...................o..
      H.....................`),
    money: 300, hard: 1.1,
    waves: [
      [['popup', 14, 0.8, 0]],
      [['timer', 14, 0.6, 0]],
      [['cookie', 5, 2.5, 0], ['popup', 12, 0.6, 3]],
      [['popup', 34, 0.35, 0]],
      [['note', 7, 1.4, 0], ['timer', 16, 0.5, 2]],
      [['video', 5, 3, 0], ['popup', 16, 0.5, 3]],
      [['cookie', 12, 1.3, 0]],
      [['timer', 36, 0.3, 0]],
      [['video', 6, 2.4, 0], ['note', 8, 1.2, 4], ['popup', 16, 0.5, 6]],
      [['cookie', 10, 1.5, 0], ['timer', 20, 0.4, 5]],
      [['popup', 60, 0.25, 0]],
      [['video', 12, 1.7, 0]],
      [['note', 16, 0.8, 0], ['cookie', 12, 1.4, 3]],
      [['popup', 20, 0.5, 0], ['boss', 2, 14, 4], ['video', 6, 2.5, 10], ['timer', 24, 0.4, 18]],
    ],
  },
  {
    id: 'trends', name: '热搜榜', about: '最后一关：三个入口，三次首领',
    ...draw(`
      ...........>..........
      >.....o...............
      ...##.....ii....##....
      ...##..c..ii..c.##.o..
      .......c......c.......
      ..i........o........c.
      ..i...####..####....cH
      ..i........o........c.
      .......C......C.......
      ...##..C..II..C.##.o..
      >..##..o..II....##....
      ......................`),
    money: 420, hard: 0.65,
    waves: [
      [['popup', 18, 0.7, 0]],
      [['timer', 18, 0.5, 0]],
      [['cookie', 6, 2.2, 0], ['popup', 15, 0.6, 3]],
      [['note', 9, 1.1, 0], ['timer', 15, 0.5, 3]],
      [['popup', 18, 0.6, 0], ['boss', 1, 1, 4]],
      [['video', 6, 2.5, 0], ['popup', 21, 0.45, 3]],
      [['cookie', 12, 1.4, 0], ['note', 9, 1.1, 4]],
      [['timer', 45, 0.28, 0]],
      [['video', 9, 2, 0], ['cookie', 6, 2, 5]],
      [['popup', 24, 0.45, 0], ['boss', 2, 10, 4], ['note', 6, 1.4, 12]],
      [['cookie', 18, 1, 0], ['timer', 21, 0.45, 6]],
      [['popup', 66, 0.24, 0], ['video', 4, 3, 5]],
      [['note', 21, 0.7, 0], ['video', 6, 2.4, 4]],
      [['video', 15, 1.4, 0], ['timer', 24, 0.4, 8]],
      [['cookie', 21, 0.9, 0], ['popup', 30, 0.4, 5], ['note', 12, 1, 10]],
      [['popup', 24, 0.45, 0], ['boss', 3, 10, 4], ['video', 9, 2, 10], ['cookie', 12, 1.4, 18], ['timer', 30, 0.35, 26]],
    ],
  },
];
/** Health of a wave's foes, wave 0 being the first. */
export const growth = (wave: number, hard = 1): number => (1 + 0.13 * wave + 0.022 * wave * wave) * hard;
export const bonus = (wave: number): number => 20 + 4 * wave;
/** For calling the next wave while foes are still about. */
export const EARLY = 15;
