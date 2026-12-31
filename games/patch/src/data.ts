// All numbers of Load More: troops, heroes, hotkeys, extensions, buildings and prices.

export type Town = 'pop' | 'sys';
export type UnitId =
  | 'popup' | 'loudAd' | 'banner' | 'timer' | 'lootBox' | 'trapSub' | 'popKing' | 'adWall'
  | 'lowPower' | 'toolTip' | 'autoUpdate' | 'stuckBar' | 'payWall' | 'hungWindow' | 'setupWizard' | 'blueScreen'
  | 'cookie' | 'crumb' | 'captcha' | 'dropMenu' | 'nightMode' | 'hotServer';
/** What a troop does besides hitting. Each has at most one, and `shots` and `flies` besides. */
export type Trait = 'back' | 'charge' | 'boom' | 'luck' | 'stick' | 'call' | 'skip' | 'saver' | 'learn' | 'last' | 'shell' | 'hang' | 'close' | 'spread' | 'split' | 'grid';

export interface Unit {
  tier: 1 | 2 | 3 | 4;
  atk: number; def: number; lo: number; hi: number; hp: number; speed: number;
  /** How many more a week, and what one costs in bytes. The strongest also cost keys. */
  grow: number; cost: number; keys?: number;
  shots?: number; flies?: boolean; trait?: Trait;
}
export const UNITS: Record<UnitId, Unit> = {
  popup: { tier: 1, atk: 4, def: 3, lo: 1, hi: 3, hp: 5, speed: 6, grow: 16, cost: 50, trait: 'back' },
  loudAd: { tier: 1, atk: 5, def: 2, lo: 2, hi: 3, hp: 7, speed: 4, grow: 8, cost: 80, shots: 10 },
  banner: { tier: 2, atk: 7, def: 6, lo: 2, hi: 5, hp: 16, speed: 7, grow: 7, cost: 180, trait: 'charge' },
  timer: { tier: 2, atk: 7, def: 5, lo: 3, hi: 5, hp: 16, speed: 6, grow: 7, cost: 180, trait: 'boom' },
  lootBox: { tier: 3, atk: 11, def: 10, lo: 6, hi: 9, hp: 40, speed: 5, grow: 4, cost: 460, trait: 'luck' },
  trapSub: { tier: 3, atk: 10, def: 12, lo: 5, hi: 9, hp: 50, speed: 5, grow: 4, cost: 460, trait: 'stick' },
  popKing: { tier: 4, atk: 18, def: 16, lo: 22, hi: 32, hp: 140, speed: 7, grow: 1, cost: 2200, keys: 1, trait: 'call' },
  adWall: { tier: 4, atk: 17, def: 18, lo: 22, hi: 34, hp: 150, speed: 5, grow: 1, cost: 2200, keys: 1, trait: 'skip' },
  lowPower: { tier: 1, atk: 4, def: 5, lo: 1, hi: 3, hp: 9, speed: 5, grow: 14, cost: 55, trait: 'saver' },
  toolTip: { tier: 1, atk: 5, def: 3, lo: 1, hi: 3, hp: 7, speed: 7, grow: 13, cost: 60, flies: true },
  autoUpdate: { tier: 2, atk: 7, def: 7, lo: 2, hi: 5, hp: 24, speed: 5, grow: 7, cost: 185, trait: 'learn' },
  stuckBar: { tier: 2, atk: 8, def: 9, lo: 3, hi: 5, hp: 31, speed: 5, grow: 7, cost: 195, trait: 'last' },
  payWall: { tier: 3, atk: 10, def: 14, lo: 5, hi: 8, hp: 60, speed: 5, grow: 4, cost: 460, trait: 'shell' },
  hungWindow: { tier: 3, atk: 11, def: 10, lo: 6, hi: 9, hp: 45, speed: 5, grow: 4, cost: 470, trait: 'hang' },
  setupWizard: { tier: 4, atk: 16, def: 14, lo: 23, hi: 32, hp: 135, speed: 6, grow: 1, cost: 2300, keys: 1, shots: 10, trait: 'close' },
  blueScreen: { tier: 4, atk: 18, def: 17, lo: 23, hi: 33, hp: 165, speed: 5, grow: 1, cost: 2200, keys: 1, trait: 'spread' },
  cookie: { tier: 1, atk: 5, def: 4, lo: 1, hi: 3, hp: 9, speed: 5, grow: 10, cost: 70, trait: 'split' },
  crumb: { tier: 1, atk: 3, def: 1, lo: 1, hi: 2, hp: 3, speed: 6, grow: 0, cost: 25 },
  captcha: { tier: 2, atk: 6, def: 9, lo: 2, hi: 5, hp: 24, speed: 4, grow: 6, cost: 180, trait: 'grid' },
  dropMenu: { tier: 2, atk: 9, def: 6, lo: 3, hi: 5, hp: 18, speed: 6, grow: 6, cost: 185 },
  nightMode: { tier: 3, atk: 12, def: 10, lo: 8, hi: 11, hp: 50, speed: 8, grow: 3, cost: 520, flies: true },
  hotServer: { tier: 4, atk: 17, def: 19, lo: 20, hi: 34, hp: 180, speed: 4, grow: 1, cost: 2300, keys: 1, trait: 'spread' },
};
/** An upgraded one is this much better. */
export const BETTER = { atk: 2, def: 2, hp: 1.2, dmg: 1.12, speed: 1, cost: 1.3 };
export interface Stats { atk: number; def: number; lo: number; hi: number; hp: number; speed: number; shots: number }
export function statsOf(id: UnitId, up = false): Stats {
  const u = UNITS[id], b = up ? BETTER : { atk: 0, def: 0, hp: 1, dmg: 1, speed: 0 };
  return { atk: u.atk + b.atk, def: u.def + b.def, lo: up ? Math.max(u.lo * b.dmg, u.lo) : u.lo, hi: up ? Math.max(u.hi * b.dmg, u.hi) : u.hi, hp: Math.round(u.hp * b.hp), speed: u.speed + b.speed, shots: (u.shots ?? 0) * (up ? 2 : 1) };
}
const EDGE: Partial<Record<Trait, number>> = { back: 1.12, charge: 1.1, boom: 1.05, luck: 1.15, stick: 1.1, call: 1.3, skip: 1.15, saver: 1.08, learn: 1.15, last: 1.08, shell: 1.12, hang: 1.15, close: 1.15, spread: 1.2, split: 1.2, grid: 1.05 };
/** How much one of them counts for in a fight. */
export function worth(id: UnitId, up = false): number {
  const s = statsOf(id, up), u = UNITS[id];
  return Math.sqrt(s.hp * (1 + 0.05 * s.def) * ((s.lo + s.hi) / 2) * (1 + 0.05 * s.atk)) * (1 + 0.035 * (s.speed - 5)) * (s.shots ? 1.5 : 1) * (u.flies ? 1.1 : 1) * ((u.trait && EDGE[u.trait]) || 1) * 2;
}
export const TOWNS: Record<Town, [UnitId, UnitId][]> = {
  pop: [['popup', 'loudAd'], ['banner', 'timer'], ['lootBox', 'trapSub'], ['popKing', 'adWall']],
  sys: [['lowPower', 'toolTip'], ['autoUpdate', 'stuckBar'], ['payWall', 'hungWindow'], ['setupWizard', 'blueScreen']],
};

// ---- heroes ----------------------------------------------------------------------------------------
export type HeroId = 'badger' | 'kangaroo' | 'hamster' | 'owl' | 'shark' | 'fox' | 'octopus' | 'elephant';
export type Stat = 'atk' | 'def' | 'pow' | 'mem';
export type SkillId = 'melee' | 'ranged' | 'armor' | 'lead' | 'harm' | 'help' | 'scout' | 'trade';
export interface HeroKind { side: Town; stats: Record<Stat, number>; skill: SkillId; keys: KeyId[]; /** Whether it rather fights or rather uses hotkeys. */ bent: 'fight' | 'keys'; shoots?: boolean }
export const HEROES: Record<HeroId, HeroKind> = {
  badger: { side: 'pop', stats: { atk: 2, def: 3, pow: 1, mem: 1 }, skill: 'melee', keys: ['zoom'], bent: 'fight' },
  kangaroo: { side: 'pop', stats: { atk: 2, def: 2, pow: 1, mem: 2 }, skill: 'scout', keys: ['cut'], bent: 'fight' },
  hamster: { side: 'pop', stats: { atk: 1, def: 1, pow: 2, mem: 2 }, skill: 'trade', keys: ['save'], bent: 'keys' },
  owl: { side: 'pop', stats: { atk: 1, def: 0, pow: 2, mem: 2 }, skill: 'harm', keys: ['quit'], bent: 'keys', shoots: true },
  shark: { side: 'sys', stats: { atk: 3, def: 3, pow: 1, mem: 1 }, skill: 'melee', keys: ['zoom'], bent: 'fight' },
  fox: { side: 'sys', stats: { atk: 1, def: 2, pow: 2, mem: 3 }, skill: 'help', keys: ['shrink', 'lock'], bent: 'keys' },
  octopus: { side: 'sys', stats: { atk: 1, def: 1, pow: 2, mem: 2 }, skill: 'harm', keys: ['quit'], bent: 'keys', shoots: true },
  elephant: { side: 'sys', stats: { atk: 3, def: 3, pow: 1, mem: 1 }, skill: 'armor', keys: ['save'], bent: 'fight' },
};
export const SKILLS: SkillId[] = ['melee', 'ranged', 'armor', 'lead', 'harm', 'help', 'scout', 'trade'];
/** What the three levels of each skill give. */
export const SKILL: Record<SkillId, [number, number, number]> = { melee: [10, 20, 35], ranged: [10, 20, 35], armor: [6, 12, 18], lead: [1, 2, 3], harm: [25, 50, 80], help: [25, 50, 80], scout: [12, 24, 36], trade: [250, 500, 900] };
export const MOST_SKILLS = 5;
/** Experience for each level. */
export const need = (level: number) => 150 * level * (level - 1);
export const heroHp = (level: number) => 45 + level * 16;
export const heroHit = (level: number): [number, number] => [5 + level * 3, 8 + level * 4];
export let HERO_COST = 2500, MOST_HEROES = 3;

// ---- hotkeys ---------------------------------------------------------------------------------------
export type KeyId = 'undo' | 'copy' | 'paste' | 'cut' | 'zoom' | 'shrink' | 'fresh' | 'save' | 'find' | 'lock' | 'quit' | 'wipe';
export interface Key { level: 1 | 2; cost: number; on: 'own' | 'foe' | 'cell' | 'none' | 'jump'; kind: 'harm' | 'help' }
export const KEYS: Record<KeyId, Key> = {
  zoom: { level: 1, cost: 4, on: 'own', kind: 'help' },
  shrink: { level: 1, cost: 4, on: 'foe', kind: 'harm' },
  save: { level: 1, cost: 5, on: 'own', kind: 'help' },
  fresh: { level: 1, cost: 4, on: 'own', kind: 'help' },
  find: { level: 1, cost: 5, on: 'foe', kind: 'harm' },
  quit: { level: 1, cost: 6, on: 'foe', kind: 'harm' },
  undo: { level: 2, cost: 8, on: 'own', kind: 'help' },
  cut: { level: 2, cost: 6, on: 'jump', kind: 'help' },
  paste: { level: 2, cost: 8, on: 'none', kind: 'help' },
  lock: { level: 2, cost: 8, on: 'foe', kind: 'harm' },
  copy: { level: 2, cost: 12, on: 'own', kind: 'help' },
  wipe: { level: 2, cost: 12, on: 'cell', kind: 'harm' },
};
export const KEY_IDS = Object.keys(KEYS) as KeyId[];
/** What is written on the caps. */
export const CAPS: Record<KeyId, string> = { undo: 'Ctrl Z', copy: 'Ctrl C', paste: 'Ctrl V', cut: 'Ctrl X', zoom: 'Ctrl +', shrink: 'Ctrl −', fresh: 'F5', save: 'Ctrl S', find: 'Ctrl F', lock: 'Win L', quit: 'Alt F4', wipe: 'Shift Del' };
/** Strength of a hotkey from the hero's power. */
export const FORCE: Partial<Record<KeyId, (pow: number) => number>> = { quit: (p) => 16 + p * 11, wipe: (p) => 25 + p * 13, undo: (p) => 30 + p * 26, fresh: (p) => 15 + p * 10, paste: (p) => 6 + p * 5 };
/** Rounds that a hotkey lasts. */
export let LASTS = 3;
export const EFFECT = { zoom: 0.35, shrink: 0.3, save: 0.3, find: 0.25 };

// ---- extensions ------------------------------------------------------------------------------------
export type ExtId = 'blocker' | 'darkSkin' | 'passBox' | 'mouseWheel' | 'macro' | 'bookmarks' | 'coupon' | 'translator' | 'zoomTool' | 'backup' | 'admin' | 'vpn';
export interface Ext { atk?: number; def?: number; pow?: number; mem?: number; luck?: number; mood?: number; steps?: number; bytes?: number; speed?: number; rank: 1 | 2 | 3 }
export const EXTS: Record<ExtId, Ext> = {
  blocker: { def: 2, rank: 1 }, macro: { atk: 2, rank: 1 }, zoomTool: { pow: 2, rank: 1 }, passBox: { mem: 2, rank: 1 },
  bookmarks: { steps: 3, rank: 1 }, coupon: { bytes: 500, rank: 1 }, darkSkin: { mood: 1, rank: 1 }, translator: { luck: 1, rank: 1 },
  mouseWheel: { speed: 1, rank: 2 }, backup: { def: 3, mem: 2, rank: 2 }, vpn: { atk: 3, pow: 2, rank: 2 },
  admin: { atk: 4, def: 4, pow: 4, mem: 4, rank: 3 },
};
export const MOST_EXTS = 6;

// ---- buildings -------------------------------------------------------------------------------------
export type Res = 'bytes' | 'code' | 'pixel' | 'key';
export const RES: Res[] = ['bytes', 'code', 'pixel', 'key'];
export type Cost = Partial<Record<Res, number>>;
export type BuildId = 'home2' | 'home3' | 'wall' | 'tavern' | 'keys1' | 'keys2' | 'market' | 'post' | 'd1a' | 'd1b' | 'd2a' | 'd2b' | 'd3a' | 'd3b' | 'd4a' | 'd4b' | 'u1' | 'u2' | 'u3' | 'u4';
export interface Build { cost: Cost; /** All of these, where `x|y` means one of them. */ after: string[]; /** Shuts this one out for good. */ not?: BuildId }
export const BUILDS: Record<BuildId, Build> = {
  home2: { cost: { bytes: 2500 }, after: ['tavern'] },
  home3: { cost: { bytes: 5000, code: 5, pixel: 5 }, after: ['home2', 'keys1'] },
  wall: { cost: { bytes: 2500, code: 5, pixel: 5 }, after: [] },
  tavern: { cost: { bytes: 500, code: 3 }, after: [] },
  keys1: { cost: { bytes: 1500, code: 4, pixel: 2 }, after: [] },
  keys2: { cost: { bytes: 2000, code: 4, pixel: 4, key: 2 }, after: ['keys1'] },
  market: { cost: { bytes: 500, code: 3 }, after: [] },
  post: { cost: { bytes: 1000, code: 4 }, after: ['tavern'] },
  d1a: { cost: { bytes: 400, code: 3 }, after: [] },
  d1b: { cost: { bytes: 700, code: 3, pixel: 2 }, after: [] },
  d2a: { cost: { bytes: 1200, code: 5, pixel: 3 }, after: ['d1a|d1b'], not: 'd2b' },
  d2b: { cost: { bytes: 1200, code: 5, pixel: 3 }, after: ['d1a|d1b'], not: 'd2a' },
  d3a: { cost: { bytes: 2500, code: 6, pixel: 6 }, after: ['d2a|d2b', 'wall'], not: 'd3b' },
  d3b: { cost: { bytes: 2500, code: 6, pixel: 6 }, after: ['d2a|d2b', 'wall'], not: 'd3a' },
  d4a: { cost: { bytes: 6000, code: 8, pixel: 8, key: 3 }, after: ['d3a|d3b', 'home2'], not: 'd4b' },
  d4b: { cost: { bytes: 6000, code: 8, pixel: 8, key: 3 }, after: ['d3a|d3b', 'home2'], not: 'd4a' },
  u1: { cost: { bytes: 1000, code: 3 }, after: ['d1a|d1b'] },
  u2: { cost: { bytes: 1500, code: 4, pixel: 2 }, after: ['d2a|d2b'] },
  u3: { cost: { bytes: 2500, code: 4, pixel: 5 }, after: ['d3a|d3b'] },
  u4: { cost: { bytes: 5000, code: 5, pixel: 5, key: 3 }, after: ['d4a|d4b'] },
};
export const BUILD_IDS = Object.keys(BUILDS) as BuildId[];
export const INCOME = { base: 500, home2: 1000, home3: 2000 };
/** With a wall there are this many more every patch day; a popup town has some more anyway. */
export const MORE = { wall: 0.25, pop: 0 };
/** What a day at a mine brings. */
export const MINE: Record<Res, number> = { bytes: 1000, code: 2, pixel: 2, key: 1 };
/** Bytes for one of the others, when buying and when selling. */
export const TRADE: Record<Exclude<Res, 'bytes'>, [buy: number, sell: number]> = { code: [350, 120], pixel: [350, 120], key: [1200, 350] };

export const START: Record<Res, number> = { bytes: 8000, code: 12, pixel: 10, key: 2 };
export const SLOTS = 7;
/** Steps of a day, ten to a tile of grass. */
export let DAY = 150;
export let SIGHT = 5;

/** For a mod, before anything has begun. */
export function tune(t: { heroCost?: number; heroes?: number; lasts?: number; day?: number; sight?: number }): void { HERO_COST = t.heroCost ?? HERO_COST; MOST_HEROES = t.heroes ?? MOST_HEROES; LASTS = t.lasts ?? LASTS; DAY = t.day ?? DAY; SIGHT = t.sight ?? SIGHT; }
