// Every number of the game. Lengths are world units, about a CSS pixel on a desktop; times are seconds.
import { hyp } from '../../../shared/content/hyp';
export const HZ = 30;
export const W = 2960;
export const H = 2560;
/** One cell of the ground. */
export const CELL = 40;
export type Team = 0 | 1;
export type Point = readonly [x: number, y: number];
/** The field is the same for both sides, turned by half a circle. */
export const turned = ([x, y]: Point): Point => [W - x, H - y];

// ---- the field ------------------------------------------------------------------------------
/** The first side is at home at the lower left, the second at the upper right. */
const UP: Point[] = [[330, 2000], [280, 1300], [330, 480], [560, 290], [1300, 270], [1900, 310], [2310, 340]];
const BENDS: Point[][] = [UP, [[560, 2020], [1000, 1650], [1250, 1420], [1480, 1280], [1710, 1140], [1960, 910], [2400, 540]], UP.map(turned).reverse()];
/** A bent line as points close to each other. */
function smooth(p: Point[]): Point[] {
  const out: Point[] = [p[0]];
  let [x, y] = p[0];
  for (let i = 1; i < p.length - 1; i++) {
    const [cx, cy] = p[i], last = i === p.length - 2, [ex, ey] = last ? p[i + 1] : [(cx + p[i + 1][0]) / 2, (cy + p[i + 1][1]) / 2];
    for (let k = 1; k <= 8; k++) { const t = k / 8, a = (1 - t) * (1 - t), b = 2 * t * (1 - t), c = t * t; out.push([a * x + b * cx + c * ex, a * y + b * cy + c * ey]); }
    [x, y] = [ex, ey];
  }
  return out;
}
/** The three cables, from the first side to the second. */
export const LANES: Point[][] = BENDS.map(smooth);
/** Pictures and cards that nobody walks through: column, row, width, depth in cells, look. */
const HALF: [number, number, number, number, number][] = [[12, 14, 7, 4, 0], [11, 22, 5, 4, 1], [19, 22, 6, 3, 2], [11, 30, 6, 3, 3], [20, 29, 6, 4, 0], [12, 37, 6, 3, 1], [23, 13, 8, 4, 2], [28, 21, 6, 4, 0], [41, 14, 6, 3, 3], [41, 20, 4, 2, 1]];
export const WALLS = [...HALF, ...HALF.map(([x, y, w, d, k]) => [W / CELL - x - w, H / CELL - y - d, w, d, (k + 1) % 4] as [number, number, number, number, number])];
/** Folded text: whoever stands in it is not seen from outside. */
const FOLD_HALF: Point[] = [[1338, 1120], [1620, 466], [520, 1120]];
export const FOLDS: Point[] = [...FOLD_HALF, ...FOLD_HALF.map(turned)];
export const FOLD = { w: 62, h: 46 } as const;
const CAMP_HALF: Point[] = [[600, 800], [880, 1080], [600, 1400], [1180, 760]];
export const CAMPS: { at: Point; kind: 'cookie' | 'captcha' | 'video' }[] = [...CAMP_HALF, ...CAMP_HALF.map(turned)].map((at, i) => ({ at, kind: (['cookie', 'captcha', 'video', 'cookie'] as const)[i % 4] }));
/** The scrollbar in the middle carries whoever stands on it, and turns round every minute. */
export const BELT = { x: 1480, half: 70, top: 90, end: H - 90, speed: 165, turn: 60 } as const;

export const CORES: Point[] = [[380, 2200], [W - 380, 360]];
export const SPAWNS: Point[] = [[200, 2380], [W - 200, 180]];
/** As far as one is at home: here one heals and new plug-ins are put in. */
export const HOME = 330;
/** A place beside a cable, a share of its length from the first side. */
const beside = (lane: number, share: number, out: number): Point => {
  const l = LANES[lane], i = Math.round((l.length - 1) * share), a = l[i - 1], b = l[i + 1], d = hyp(b[0] - a[0], b[1] - a[1]);
  return [l[i][0] + ((b[1] - a[1]) / d) * out, l[i][1] - ((b[0] - a[0]) / d) * out];
};
/** Firewalls of the first side by lane, the outer one first. */
const BLUE_TOWERS: Point[][] = [[beside(0, 0.36, 66), beside(0, 0.13, 66)], [beside(1, 0.33, 66), beside(1, 0.1, 66)], [beside(2, 0.36, -66), beside(2, 0.13, -66)]];
export const TOWERS: Point[][][] = [BLUE_TOWERS, [2, 1, 0].map((l) => BLUE_TOWERS[l].map(turned))];
const BLUE_PLUGS: Point[] = [[345, 2050], [530, 2055], [605, 2215]];
export const PLUGS: Point[][] = [BLUE_PLUGS, [2, 1, 0].map((l) => turned(BLUE_PLUGS[l]))];

// ---- what stands and walks ------------------------------------------------------------------
export const SIGHT = { hero: 640, mob: 460, tower: 640, near: 120 } as const;
export const TOWER = { hp: [1700, 2150], armor: 40, atk: 120, gap: 1.05, range: 470, more: 0.35, r: 36, bytes: 130 } as const;
export const CORE = { hp: 4000, armor: 40, atk: 150, gap: 0.9, range: 520, r: 90, back: 9 } as const;
export const PULL = { secs: 3, near: 95, core: 175 } as const;
export const MOB = {
  every: 25, first: 12,
  /** Three that bite and one that shoots. */
  near: { hp: 330, atk: 17, gap: 1.1, range: 62, speed: 150, r: 18 },
  far: { hp: 220, atk: 26, gap: 1.4, range: 330, speed: 150, r: 18 },
  see: 330, grow: 0.08, late: 0.34, strong: { hp: 1.7, atk: 1.6 },
  xp: 34, bytes: 13, last: 12,
} as const;
export const CAMP = { cookie: { hp: 620, atk: 34, gap: 1.2, range: 80, xp: 85, bytes: 55 }, captcha: { hp: 820, atk: 42, gap: 1.5, range: 90, xp: 110, bytes: 70 }, video: { hp: 560, atk: 38, gap: 1.3, range: 320, xp: 90, bytes: 60 } } as const;
export const CAMPING = { first: 40, again: 65, leash: 300, grow: 0.09, speed: 190, r: 28 } as const;
export const BOSS = { first: 300, again: 210, hp: 5200, atk: 95, gap: 1.2, range: 240, r: 70, bytes: 160, xp: 220, reboot: 15, at: [[1480, 1800], [1480, 760]] as Point[], armor: 25 } as const;

// ---- a round --------------------------------------------------------------------------------
export let LATE = 8.5 * 60;
export let FINAL = 14 * 60;
/** Share of itself that a main computer loses each second at the very end. */
export const DRAIN = 1 / 150;
export const TOP = 12;
/** Experience from one level to the next. */
export const need = (level: number): number => 105 + 62 * level;
export const ULT = 5;
export const PERKS_AT = [3, 7, 10] as const;
export const PAY = { every: 1.7, start: 320, kill: 170, help: 75, streak: 35, xp: 110, xpLevel: 22, near: 720 } as const;
export const back = (level: number, secs: number): number => Math.min(30, 4 + level * 1.1 + secs / 75);
export let RECALL = 4;
export let HEAL = 0.14;

// ---- the animals ----------------------------------------------------------------------------
export type HeroId = 'elephant' | 'turtle' | 'badger' | 'croc' | 'penguin' | 'flamingo' | 'octopus' | 'fox' | 'squirrel' | 'capybara';
export type Role = 'front' | 'fight' | 'shoot' | 'mage' | 'help';
export interface Body { hp: number; hpUp: number; atk: number; atkUp: number; armor: number; armorUp: number; gap: number; range: number; speed: number }
export const BODIES: Record<Role, Body> = {
  front: { hp: 800, hpUp: 100, atk: 50, atkUp: 4, armor: 30, armorUp: 3.2, gap: 1.15, range: 118, speed: 278 },
  fight: { hp: 690, hpUp: 84, atk: 60, atkUp: 6, armor: 22, armorUp: 2.6, gap: 0.95, range: 116, speed: 292 },
  shoot: { hp: 510, hpUp: 56, atk: 54, atkUp: 6, armor: 12, armorUp: 1.6, gap: 0.92, range: 440, speed: 276 },
  mage: { hp: 510, hpUp: 58, atk: 42, atkUp: 3.4, armor: 13, armorUp: 1.6, gap: 1.1, range: 400, speed: 276 },
  help: { hp: 560, hpUp: 64, atk: 40, atkUp: 3.2, armor: 17, armorUp: 2, gap: 1.05, range: 390, speed: 286 },
};
/** How a skill is aimed: which way, where to, around oneself, or at a friend. */
export type Aim = 'way' | 'spot' | 'self' | 'mate';
/** What it is good for, for the computer's animals and for aiming by itself. */
export type Use = 'hurt' | 'grab' | 'go' | 'guard' | 'heal' | 'block' | 'stand';
/** `n` is the harm or the good it does, at level 0 and more per level. */
export interface Skill { cd: number; aim: Aim; use: Use; n: readonly [number, number]; range: number; r: number; secs: number; count: number }
export type Change = 'cd' | 'dmg' | 'wide' | 'long' | 'more' | 'far';
export interface Hero { role: Role; /** Of its harm and its health, to even them out. */ hurt: number; tough: number; skills: readonly [Skill, Skill, Skill]; perks: readonly (readonly [Change, Change])[] }
const s = (cd: number, aim: Aim, use: Use, n: readonly [number, number], range: number, r: number, secs = 0, count = 1): Skill => ({ cd, aim, use, n, range, r, secs, count });
export const HEROES: Record<HeroId, Hero> = {
  elephant: { role: 'front', hurt: 1, tough: 1, skills: [s(9, 'way', 'grab', [70, 16], 150, 75, 0.6), s(14, 'spot', 'block', [0, 0], 360, 130, 3.2), s(60, 'self', 'hurt', [130, 26], 270, 270, 1.3)], perks: [['cd', 'dmg'], ['long', 'wide'], ['wide', 'cd']] },
  turtle: { role: 'front', hurt: 1.15, tough: 1, skills: [s(10, 'way', 'grab', [75, 15], 430, 60, 0.9), s(13, 'self', 'guard', [0.45, 0], 280, 280, 2.6), s(65, 'self', 'guard', [0.45, 0], 430, 430, 4)], perks: [['far', 'long'], ['cd', 'long'], ['long', 'cd']] },
  badger: { role: 'fight', hurt: 1.06, tough: 1.04, skills: [s(6.5, 'way', 'hurt', [75, 19], 110, 118, 1.2), s(11, 'way', 'go', [0, 0], 340, 0, 0.35), s(55, 'way', 'hurt', [62, 13], 120, 135, 1.6, 5)], perks: [['cd', 'wide'], ['cd', 'far'], ['more', 'dmg']] },
  croc: { role: 'fight', hurt: 1.02, tough: 1.01, skills: [s(11, 'way', 'grab', [80, 17], 210, 60, 0.9), s(7.5, 'self', 'hurt', [65, 16], 175, 175, 1.2), s(55, 'way', 'hurt', [170, 36], 270, 150, 0.5)], perks: [['long', 'cd'], ['wide', 'dmg'], ['dmg', 'cd']] },
  penguin: { role: 'shoot', hurt: .92, tough: 1, skills: [s(7, 'way', 'hurt', [75, 18], 640, 28, 0, 3), s(11, 'way', 'go', [0.3, 0], 300, 0, 1.6), s(55, 'way', 'hurt', [48, 11], 560, 95, 4)], perks: [['more', 'cd'], ['cd', 'long'], ['long', 'dmg']] },
  flamingo: { role: 'shoot', hurt: 1.12, tough: 1.08, skills: [s(12, 'self', 'stand', [0.8, 0.03], 520, 0, 3.6), s(10, 'way', 'go', [50, 14], 270, 0, 3), s(50, 'way', 'hurt', [230, 48], 1500, 52, 0.7)], perks: [['long', 'cd'], ['cd', 'dmg'], ['dmg', 'cd']] },
  octopus: { role: 'mage', hurt: .84, tough: .97, skills: [s(8, 'spot', 'hurt', [36, 9], 500, 140, 3), s(9, 'self', 'hurt', [20, 5.5], 480, 480, 1.6, 8), s(60, 'spot', 'hurt', [60, 15], 540, 225, 2.2)], perks: [['wide', 'cd'], ['more', 'far'], ['long', 'wide']] },
  fox: { role: 'mage', hurt: 1.16, tough: 1.14, skills: [s(6, 'spot', 'hurt', [95, 24], 500, 105, 0.5, 3), s(14, 'way', 'go', [0.35, 0], 200, 0, 1.4), s(55, 'spot', 'hurt', [60, 15], 640, 250, 2.2, 16)], perks: [['dmg', 'cd'], ['cd', 'long'], ['more', 'wide']] },
  squirrel: { role: 'help', hurt: .95, tough: 1, skills: [s(9, 'mate', 'guard', [75, 16], 540, 0, 3), s(9, 'spot', 'hurt', [26, 6], 480, 135, 3), s(55, 'mate', 'guard', [24, 5.5], 600, 230, 5)], perks: [['dmg', 'cd'], ['wide', 'long'], ['long', 'dmg']] },
  capybara: { role: 'help', hurt: 1.25, tough: 1.12, skills: [s(9, 'self', 'heal', [85, 20], 270, 270, 0.9), s(11, 'self', 'hurt', [60, 13], 195, 195, 0.4), s(65, 'spot', 'heal', [48, 11], 360, 230, 6)], perks: [['dmg', 'wide'], ['cd', 'dmg'], ['long', 'wide']] },
};
export const CAST = Object.keys(HEROES) as HeroId[];
export const CHANGE = { cd: 0.72, dmg: 1.35, wide: 1.32, long: 1.45, far: 1.35 } as const;

// ---- plug-ins -------------------------------------------------------------------------------
export const PLUGINS = {
  // What each level gives. What it means is written in sim.ts, where it is used.
  double: [14, 30, 52], boost: [0.16, 0.32, 0.52], cache: [190, 400, 680], virus: [16, 34, 58],
  compute: [0.16, 0.34, 0.58], saver: [0.09, 0.17, 0.26], shortcut: [0.06, 0.11, 0.17], autosave: [5, 11, 19],
  download: [0.08, 0.14, 0.22], backup: [170, 330, 560], adblock: [0.16, 0.28, 0.4], cleaner: [0.35, 0.7, 1.1],
  crack: [0.22, 0.42, 0.7], lag: [0.12, 0.2, 0.28], echo: [0.12, 0.2, 0.3], pierce: [0.2, 0.35, 0.5],
} as const;
export type PluginId = keyof typeof PLUGINS;
export const PLUGIN_IDS = Object.keys(PLUGINS) as PluginId[];
export const PRICES = [320, 520, 850] as const;
export const PLACES = 4;
export const BACKUP = { below: 0.32, again: 60, secs: 5 } as const;
/** What the computer buys, and what is suggested to the player. */
export const WISH: Record<Role, PluginId[]> = {
  front: ['cache', 'virus', 'autosave', 'saver'], fight: ['double', 'cache', 'download', 'virus'], shoot: ['double', 'boost', 'download', 'pierce'],
  mage: ['compute', 'saver', 'cache', 'shortcut'], help: ['compute', 'cache', 'saver', 'virus'],
};
export const LEVELS = 3;
/** The computer's animals: how often they think, how far off they aim, how likely they use a skill when they could, how well they judge a fight. */
export const MINDS = [
  { think: 0.8, miss: 130, use: 0.3, lead: 0, wise: 0.35, pay: 0.8 },
  { think: 0.45, miss: 60, use: 0.65, lead: 0.6, wise: 0.75, pay: 1 },
  { think: 0.25, miss: 22, use: 0.95, lead: 1, wise: 1, pay: 1.15 },
] as const;

/** For a mod, before anything has begun. */
export function tune(t: { late?: number; final?: number; recall?: number; heal?: number }): void { LATE = t.late ?? LATE; FINAL = t.final ?? FINAL; RECALL = t.recall ?? RECALL; HEAL = t.heal ?? HEAL; }
