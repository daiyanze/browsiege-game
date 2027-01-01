// All numbers of the legion: animals, waves, hired popups, money. What they mean is in sim.ts.
import type { ArmId } from '../../../shared/content/arms';
import type { HeroId } from '../../../shared/content/cast';
import type { Look } from '../../../shared/content/popups';

export const HZ = 30;
/** The most lanes, and so players, of one team. */
export const MOST = 4;
export const WAVES = 30;

// ---- the ground, in cells. A team's four lanes lie above each other and end in one hall. ----------
/** A lane from the way in to the hall. */
export const LANE_L = 24;
export const LANE_H = 7;
/** From one lane to the next. */
export const PITCH = 9;
export const HALL_W = 7;
/** Where animals are placed. */
export const YARD = { x: 10, w: 10, h: LANE_H };
export const HOST = { x: LANE_L + HALL_W / 2 + 0.4, r: 1.3 };
/** Animals stand in steps of half a cell, and each takes up a whole one. */
export const HALF = 0.5;

// ---- who beats whom --------------------------------------------------------------------------------
export const ATTACKS = ['stab', 'hit', 'zap', 'blast', 'all'] as const;
export const ARMOURS = ['light', 'medium', 'heavy', 'solid', 'coded'] as const;
export type Attack = (typeof ATTACKS)[number];
export type Armour = (typeof ARMOURS)[number];
export const TABLE: Record<Attack, Record<Armour, number>> = {
  stab: { light: 1.3, medium: 0.95, heavy: 0.75, solid: 0.8, coded: 0.9 },
  hit: { light: 0.85, medium: 1.3, heavy: 0.95, solid: 0.82, coded: 0.95 },
  zap: { light: 1, medium: 0.8, heavy: 1.25, solid: 0.85, coded: 1.25 },
  blast: { light: 0.95, medium: 0.9, heavy: 0.9, solid: 1.3, coded: 0.85 },
  all: { light: 1, medium: 1, heavy: 1, solid: 1, coded: 1 },
};

// ---- what a fighter can do besides hitting -----------------------------------------------------------
export interface Gifts {
  /** Part of the damage that also hits everybody within a cell and a half. */
  splash?: number;
  /** How much slower the foe gets for two seconds. */
  slow?: number;
  /** Chance to stun for a second. */
  stun?: number;
  /** Chance to hit three times as hard. */
  crit?: number;
  /** Further foes that the blow leaps to, each for 70 % of the one before. */
  chain?: number;
  /** Part of the damage that is dealt again as poison in three seconds. */
  poison?: number;
  /** Part of the damage that heals the one who deals it. */
  leech?: number;
  /** Health a second for friends within four cells, as a part of the giver's damage. */
  heal?: number;
  /** Auras, as `heal`: for friends within `AURA` cells. Of several of a kind only the best counts. */
  power?: number;
  haste?: number;
  guard?: number;
  /** Part of the damage that heals the friend who deals it. */
  thirst?: number;
  /** How much faster below half of its health. */
  rage?: number;
  /** Part of the damage taken close up that goes back. */
  thorns?: number;
  /** Chance to take nothing. */
  dodge?: number;
  /** Damage when it falls, as a part of its health, within two cells. */
  burst?: number;
}
/** How far an aura reaches, in cells. */
export const AURA = 4;
export const AURAS = ['heal', 'guard', 'thirst', 'haste', 'power'] as const satisfies readonly (keyof Gifts)[];
export type Aura = (typeof AURAS)[number];
export const auraOf = (g: Gifts): Aura | undefined => AURAS.find((a) => g[a]);
export interface Stat { hp: number; dmg: number; cd: number; range: number; speed: number; size: number; attack: Attack; armour: Armour; gifts: Gifts; }

const HP = 8.2;
const DPS = 0.66;
/** `tank` moves worth from damage to health, `part` is what is left of it after paying for reach and gifts. */
const stat = (worth: number, tank: number, part: number, cd: number, range: number, speed: number, size: number, attack: Attack, armour: Armour, gifts: Gifts = {}): Stat => ({
  hp: Math.round(worth * HP * tank * part), dmg: Math.round((worth * DPS * part * cd * 10) / tank) / 10, cd, range, speed, size, attack, armour, gifts,
});

// ---- the animals -----------------------------------------------------------------------------------------
export const SQUADS = ['site', 'night', 'rush'] as const;
export type Squad = (typeof SQUADS)[number];
export const KINDS = [
  'pig', 'beaver', 'goat', 'crab', 'badger', 'elephant',
  'hamster', 'frog', 'owl', 'bat', 'octopus', 'shark',
  'duck', 'rabbit', 'squirrel', 'penguin', 'kangaroo', 'lion',
] as const satisfies readonly HeroId[];
export type Kind = (typeof KINDS)[number];
export const SQUAD: Record<Squad, Kind[]> = {
  site: ['pig', 'beaver', 'goat', 'crab', 'badger', 'elephant'],
  night: ['hamster', 'frog', 'owl', 'bat', 'octopus', 'shark'],
  rush: ['duck', 'rabbit', 'squirrel', 'penguin', 'kangaroo', 'lion'],
};

/** What an animal can be raised to: most stop at the second level. */
export type Lv = 0 | 1 | 2;
/** `ups` are the prices of the next levels. */
export interface Animal { cost: number; ups: number[]; ram: number; arm: ArmId; lv: Stat[]; }
type Row = [cost: number, up: number, tank: number, part: number, cd: number, range: number, attack: Attack, armour: Armour, arm: ArmId, first: Gifts, second: Gifts, more?: number, third?: [up: number, part: number, gifts: Gifts]];
const animal = ([cost, up, tank, part, cd, range, attack, armour, arm, first, second, more = part, third]: Row): Animal => {
  const size = 0.38 + Math.min(0.2, cost / 1500);
  const lv = [stat(cost, tank, part, cd, range, 2.4, size, attack, armour, first), stat(cost + up, tank, more, cd, range, 2.5, size + 0.06, attack, armour, second)];
  if (third) lv.push(stat(cost + up + third[0], tank, third[1], cd, range, 2.6, size + 0.12, attack, armour, third[2]));
  return { cost, ups: third ? [up, third[0]] : [up], ram: cost < 100 ? 1 : 2, arm, lv };
};
const M = 0.7;
export const ANIMALS: Record<Kind, Animal> = {
  // The building site: thick skins, close up.
  pig: animal([20, 70, 1.35, 1.135, 1, M, 'hit', 'medium', 'hammer', {}, { thorns: 0.25 }, 1.113, [150, 1.05, { thorns: 0.4, stun: 0.06 }]]),
  beaver: animal([45, 105, 0.85, 1.123, 1.1, 1, 'zap', 'light', 'scrollSaw', { heal: 0.18 }, { heal: 0.3, crit: 0.1 }]),
  goat: animal([80, 135, 1.15, 1.079, 1.2, M, 'blast', 'heavy', 'rocket', { stun: 0.08 }, { stun: 0.16 }, 1.079, [260, 0.98, { stun: 0.2, splash: 0.3 }]]),
  crab: animal([130, 170, 1.5, 1.097, 0.9, M, 'hit', 'solid', 'shield', { rage: 0.3 }, { rage: 0.6 }]),
  badger: animal([185, 215, 0.95, 1.109, 0.8, 0.9, 'all', 'heavy', 'hammer', { leech: 0.12 }, { leech: 0.22 }]),
  elephant: animal([280, 330, 1.35, 0.864, 1.5, 1.3, 'blast', 'heavy', 'rocket', { splash: 0.4, guard: 0.08 }, { splash: 0.5, guard: 0.15 }]),
  // The night shift: from afar, with tricks.
  hamster: animal([15, 60, 1.3, 1.218, 0.8, M, 'hit', 'heavy', 'shield', {}, { dodge: 0.2 }, 1.196, [140, 1.08, { dodge: 0.32, thorns: 0.15 }]]),
  frog: animal([50, 110, 0.95, 1.151, 0.9, 3.6, 'zap', 'light', 'wifiRouter', {}, { poison: 0.45 }, 1.2]),
  owl: animal([90, 140, 0.9, 1.1, 1.2, 4.6, 'stab', 'coded', 'dart', { slow: 0.2 }, { slow: 0.35 }, 1.16, [270, 1.1, { slow: 0.45, crit: 0.15 }]]),
  bat: animal([125, 165, 1.35, 1.123, 1, 1, 'hit', 'medium', 'lagGun', { thirst: 0.08 }, { thirst: 0.16, splash: 0.15 }]),
  octopus: animal([180, 220, 1, 0.967, 1.3, 3.8, 'zap', 'coded', 'pistol', { chain: 1 }, { chain: 3 }]),
  shark: animal([270, 320, 1.35, 0.926, 1.1, 0.9, 'blast', 'heavy', 'scrollSaw', { crit: 0.12 }, { crit: 0.2, rage: 0.3 }]),
  // The express: many, fast, and good for each other.
  duck: animal([20, 65, 1.1, 1.103, 0.7, M, 'stab', 'light', 'pistol', {}, { burst: 0.2 }]),
  rabbit: animal([40, 95, 1.05, 1.115, 0.6, M, 'hit', 'medium', 'webCrawler', { dodge: 0.1 }, { dodge: 0.22 }, 1.051, [190, 1.04, { dodge: 0.3, crit: 0.15 }]]),
  squirrel: animal([75, 130, 0.8, 1.218, 0.7, 3.2, 'stab', 'light', 'pinMine', { poison: 0.25 }, { poison: 0.4 }, 1.159, [250, 1.13, { poison: 0.5, chain: 1 }]]),
  penguin: animal([120, 160, 0.9, 1.02, 1.3, 4.2, 'zap', 'medium', 'dart', { slow: 0.15 }, { splash: 0.5, slow: 0.2 }]),
  kangaroo: animal([170, 210, 1.3, 1.195, 0.9, 0.9, 'hit', 'heavy', 'spread', { haste: 0.08 }, { haste: 0.16, stun: 0.08 }]),
  lion: animal([265, 320, 1.2, 1.081, 1, 1, 'all', 'heavy', 'spread', { power: 0.1 }, { power: 0.18, splash: 0.2 }]),
};
/** A squad drawn by lot: one animal of every price, from all squads. */
export function drawn(rng: { int(n: number): number }): Kind[] { return SQUAD.site.map((_, i) => SQUAD[SQUADS[rng.int(SQUADS.length)]][i]); }
/** Back for an animal that has already fought. One from the same break gives everything back. */
export let SELL = 0.7;

// ---- the popups ----------------------------------------------------------------------------------------------
export interface Foe { look: Look; face?: 'popup' | 'banner' | 'note' | 'timer' | 'cookie' | 'video' | 'captcha' | 'boss'; attack: Attack; armour: Armour; range: number; speed: number; scale: number; }
const L = (w: number, h: number, bar: string, body: string, legs = true): Look => ({ w, h, bar, body, legs });
const foe = (attack: Attack, armour: Armour, look: Look, o: Partial<Foe> = {}): Foe => ({ look, attack, armour, range: M, speed: 2, scale: 1, ...o });
const of = (face: Foe['face'], attack: Attack, armour: Armour, o: Partial<Foe> = {}): Foe => foe(attack, armour, L(0, 0, '', ''), { face, ...o });
/** How many come down each lane, and what they are. Their strength comes from `aim`. */
export const WAVE: [n: number, kind: string][] = [
  [10, 'popup'], [10, 'toast'], [12, 'note'], [9, 'timer'], [8, 'cookie'], [14, 'tab'], [8, 'video'], [9, 'captcha'], [10, 'update'], [1, 'wheel'],
  [12, 'sub'], [10, 'chat'], [14, 'spam'], [8, 'pay'], [10, 'login'], [12, 'survey'], [9, 'share'], [16, 'crumbs'], [8, 'player'], [1, 'full'],
  [12, 'bell'], [10, 'virus'], [14, 'coupon'], [8, 'wall'], [10, 'lag'], [12, 'robot'], [9, 'install'], [16, 'swarm'], [11, 'vault'], [1, 'king'],
];
export const BOSSES = ['wheel', 'full', 'king'];
export const FOES: Record<string, Foe> = {
  popup: of('popup', 'stab', 'light'), toast: foe('hit', 'medium', L(44, 26, '#35a06b', '#e6fff1')), note: of('note', 'stab', 'light', { range: 3, scale: 0.8, speed: 2.3 }),
  timer: of('timer', 'blast', 'medium'), cookie: of('cookie', 'hit', 'heavy', { scale: 0.75, speed: 1.7 }), tab: foe('stab', 'light', L(30, 24, '#8b5cf6', '#f3ecff'), { speed: 2.6 }),
  video: of('video', 'zap', 'heavy', { range: 3.4, scale: 0.75, speed: 1.7 }), captcha: of('captcha', 'blast', 'solid', { scale: 0.85, speed: 1.6 }), update: foe('zap', 'coded', L(50, 34, '#2f9bd8', '#dff3ff')),
  wheel: foe('hit', 'heavy', L(84, 70, '#7a3fc0', '#ffe14d'), { scale: 1.35, speed: 1.4, range: 1.4 }),
  sub: foe('hit', 'medium', L(46, 36, '#e0457b', '#ffe6ef')), chat: foe('zap', 'light', L(42, 30, '#12a89a', '#e2fffb'), { range: 3.2 }), spam: foe('stab', 'medium', L(34, 24, '#c98a4b', '#fff3df'), { speed: 2.5 }),
  pay: foe('blast', 'solid', L(56, 40, '#5b6478', '#d9dee9'), { speed: 1.6 }), login: foe('hit', 'coded', L(46, 40, '#27336b', '#e4e9ff')), survey: foe('stab', 'heavy', L(48, 38, '#d98a00', '#fff6d8'), { range: 3 }),
  share: foe('zap', 'medium', L(44, 32, '#3f7be0', '#dbe8ff')), crumbs: foe('hit', 'light', L(26, 22, '#a8672c', '#f0c98a'), { speed: 2.7 }), player: foe('blast', 'heavy', L(66, 44, '#20242f', '#5a6379'), { range: 3.4, speed: 1.6 }),
  full: foe('hit', 'medium', L(120, 88, '#20242f', '#ffd9d2'), { scale: 1.2, speed: 1.4, range: 1.6 }),
  bell: foe('stab', 'coded', L(40, 30, '#f0a020', '#fff3d6'), { range: 3.2 }), virus: foe('hit', 'medium', L(44, 36, '#3fae49', '#dcffd9')), coupon: foe('hit', 'light', L(52, 26, '#ff5a3c', '#ffe3dc'), { speed: 2.5 }),
  wall: foe('blast', 'solid', L(60, 48, '#7a4a2a', '#e9c9ab'), { speed: 1.5 }), lag: foe('zap', 'heavy', L(50, 38, '#6b7690', '#eceff6')), robot: foe('stab', 'coded', L(42, 42, '#0f8a8a', '#d8fbfb')),
  install: foe('hit', 'light', L(58, 42, '#2f5fb0', '#e7f0ff'), { speed: 1.7 }), swarm: foe('stab', 'light', L(28, 22, '#c0392b', '#ffd9d2'), { speed: 2.8 }), vault: foe('stab', 'medium', L(62, 50, '#37415c', '#b9c3d6'), { speed: 1.5 }),
  king: foe('all', 'solid', L(140, 100, '#7a1f4d', '#ff8fb0'), { scale: 1.25, speed: 1.4, range: 1.8 }),
};
/** What an army should be worth in wave `n`, from 1. */
export const aim = (n: number): number => 170 + 48 * n + 8.5 * n * n;
/** A wave is that army, less this much. After the last wave it only grows. */
export let EASE = 0.62;
export const EASE_UP = 0.013;
export const OVER = 0.12;
/** The bounty for a whole wave, shared by all that came with it. */
export const bounty = (n: number): number => 50 + 14 * n;

// ---- hired popups -------------------------------------------------------------------------------------------------
export interface Hire { foe: string; cost: number; worth: number; from: number; gifts: Gifts; tank: number; }
export const HIRES: Hire[] = [
  { foe: 'popup', cost: 20, worth: 14, from: 1, tank: 1, gifts: {} },
  { foe: 'note', cost: 40, worth: 30, from: 1, tank: 0.7, gifts: {} },
  { foe: 'cookie', cost: 60, worth: 47, from: 1, tank: 1.6, gifts: {} },
  { foe: 'timer', cost: 100, worth: 77, from: 3, tank: 0.8, gifts: { burst: 0.3 } },
  { foe: 'video', cost: 140, worth: 106, from: 5, tank: 0.8, gifts: { splash: 0.4 } },
  { foe: 'captcha', cost: 200, worth: 162, from: 7, tank: 1.6, gifts: { stun: 0.1 } },
  { foe: 'login', cost: 400, worth: 333, from: 11, tank: 1, gifts: { power: 0.12, heal: 0.3 } },
  { foe: 'vault', cost: 800, worth: 702, from: 16, tank: 1.4, gifts: { splash: 0.4, rage: 0.4 } },
];
/** Bandwidth for one more byte in every break from then on. */
export const PER_INCOME = 20;
/** The most that can be waiting for one neighbour. */
export const QUEUE = 24;

// ---- money ------------------------------------------------------------------------------------------------------------
export const START = { bytes: 260, band: 40, threads: 1, ram: 11 };
export let INCOME = 14;
/** Each thread costs more than the last, so that earning more is not always the best thing to buy. */
export const THREAD = { most: 10, bytes: (n: number) => 40 + 20 * n };
/** Bandwidth a second of one thread, and how much each boost adds. */
export const RATE = 0.38;
export const BOOST = { add: 0.05, most: 12, bytes: (n: number) => 50 + 20 * n, band: (n: number) => 20 + 10 * n };
export const RAM = { add: 6, most: 8, bytes: (n: number) => 40 + 15 * n, band: (n: number) => 30 + 20 * n };
export const HOSTS = ['hp', 'dmg', 'regen'] as const;
export type HostPart = (typeof HOSTS)[number];
export const HOST_UP = { cost: 80, income: 3, most: 20 };
export const HOST_STAT = { hp: 4500, dmg: 56, cd: 0.8, range: 5.5, regen: 1.5, hpUp: 300, dmgUp: 0.09, regenUp: 1.2, grow: 0.26, harder: 0.36, wave: { every: 10, dmg: 4, r: 4.5, stun: 0.8 } };

// ---- the clock, in seconds -------------------------------------------------------------------------------------------------
export let BREAK = 28;
export let FIRST_BREAK = 50;
/** From then on in a wave popups hit harder every second, so that every wave ends. */
export let LATE = 50;
export const LATE_UP = 0.04;

export const LEVELS = ['easy', 'normal', 'hard'] as const;
export type Level = (typeof LEVELS)[number];

/** How much of a host there is for a team of so many, since fewer leak into it. */
export const SHARE = [0, 0.6, 0.7, 0.86, 1];
/** Every wave the computer on the other side earns this much of its income more or less. The title says so. */
export const HANDICAP: Record<Level, number> = { easy: 0, normal: 0, hard: 0.2 };

/** For a mod, before anything has begun. */
export function tune(t: { strength?: number; income?: number; rest?: number; prep?: number; late?: number; sell?: number }): void { EASE = t.strength ?? EASE; INCOME = t.income ?? INCOME; BREAK = t.rest ?? BREAK; FIRST_BREAK = t.prep ?? FIRST_BREAK; LATE = t.late ?? LATE; SELL = t.sell ?? SELL; }
