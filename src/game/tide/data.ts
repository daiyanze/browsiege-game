// All numbers of the "弹窗潮" (popup tide) mode in one place, so balancing never means
// touching the simulation. Damage is per hit, times are seconds, distances are CSS px.

export type FoeKind = 'popup' | 'banner' | 'note' | 'timer' | 'cookie' | 'crumb' | 'video' | 'captcha' | 'wheel' | 'boss';
export type WeaponId = 'hammer' | 'pistol' | 'shield' | 'rocket' | 'spread' | 'dart';
export type BoostId = 'damage' | 'haste' | 'crit' | 'multi' | 'maxHp' | 'regen' | 'armor' | 'dodge' | 'speed' | 'range' | 'magnet' | 'calm';

export interface FoeSpec {
  hp: number;
  speed: number;
  /** Damage when it touches the player. */
  touch: number;
  /** Half width and half depth of its footprint. */
  rx: number;
  ry: number;
  /** Tall foes can also be hit this far above their footprint. */
  up: number;
  bytes: number;
  /** Passes over blocks. */
  flies: boolean;
  /** Too heavy to be pushed around. */
  heavy: boolean;
}

export const FOES: Record<FoeKind, FoeSpec> = {
  popup: { hp: 10, speed: 92, touch: 8, rx: 15, ry: 9, up: 0, bytes: 1, flies: false, heavy: false },
  banner: { hp: 22, speed: 560, touch: 16, rx: 62, ry: 15, up: 0, bytes: 2, flies: true, heavy: true },
  note: { hp: 8, speed: 135, touch: 6, rx: 26, ry: 10, up: 0, bytes: 1, flies: true, heavy: false },
  timer: { hp: 14, speed: 120, touch: 0, rx: 20, ry: 10, up: 0, bytes: 2, flies: false, heavy: false },
  cookie: { hp: 45, speed: 58, touch: 12, rx: 32, ry: 12, up: 0, bytes: 3, flies: false, heavy: false },
  crumb: { hp: 6, speed: 125, touch: 5, rx: 11, ry: 7, up: 0, bytes: 0, flies: false, heavy: false },
  video: { hp: 30, speed: 72, touch: 8, rx: 32, ry: 12, up: 0, bytes: 3, flies: false, heavy: false },
  captcha: { hp: 36, speed: 60, touch: 8, rx: 26, ry: 12, up: 0, bytes: 3, flies: false, heavy: false },
  wheel: { hp: 900, speed: 42, touch: 14, rx: 40, ry: 14, up: 50, bytes: 25, flies: true, heavy: true },
  boss: { hp: 8000, speed: 170, touch: 14, rx: 108, ry: 20, up: 90, bytes: 60, flies: true, heavy: true },
};

/**
 * Foe health in wave n (from 0) is the base value times 1 + HP_GROWTH n + HP_CURVE n². The square
 * keeps up with weapons that are bought, raised and boosted at the same time. The elite and the
 * first boss are exempt.
 */
export const HP_GROWTH = 0.35;
export const HP_CURVE = 0.04;
/** Foes hit harder by this share with every wave. */
export const DMG_GROWTH = 0.04;
/** After the last planned wave health is multiplied by this every wave, and damage grows too. */
export const ENDLESS_HP = 1.16;
export const ENDLESS_DMG = 0.07;
export const MAX_FOES = 60;
/** Small arenas get fewer foes, but at least this share. A phone held upright is much smaller than a window. */
export const MIN_ROOM = 0.7;
export const MIN_ROOM_TOUCH = 0.65;

/** The countdown popup: how close it gets before it starts to count, for how long, and its blast. */
export const TIMER = { near: 75, secs: 3, radius: 88, dmg: 24, foeDmg: 40 };
export const VIDEO = { range: 300, every: 2.8, warn: 0.6, shots: 12, speed: 150, dmg: 8 };
export const CAPTCHA = { every: 4.2, warn: 0.8, secs: 6, size: 126, slow: 0.5 };
export const WHEEL = { every: 4.6, spin: 1.5, at: 4 };
/** The boss is shielded while its ad counts down, then it can be hurt for a while. */
export const BOSS = { guard: 5, open: 10, extra: 3, addsEvery: 4, rageAt: 120 };

/** The boss's share of health on a phone, where there is less room to stay away from it. */
export const BOSS_TOUCH_HP = 0.85;

export interface WaveSpec {
  secs: number;
  foes: Partial<Record<FoeKind, number>>;
}

/** T.tide.hints has one line for each wave. The last one is the boss: it ends when the boss is gone. */
export const WAVES: WaveSpec[] = [
  { secs: 20, foes: { popup: 24 } },
  { secs: 25, foes: { popup: 28, banner: 4 } },
  { secs: 30, foes: { popup: 32, banner: 4, note: 11 } },
  { secs: 35, foes: { popup: 46, timer: 9, note: 14 } },
  { secs: 40, foes: { popup: 44, banner: 6, cookie: 6, wheel: 1 } },
  { secs: 45, foes: { popup: 58, note: 18, video: 8, timer: 9 } },
  { secs: 50, foes: { popup: 64, banner: 9, cookie: 10, captcha: 6 } },
  { secs: 55, foes: { popup: 72, timer: 14, video: 11, note: 22 } },
  { secs: 60, foes: { popup: 66, banner: 9, cookie: 8, video: 10, captcha: 6 } },
  { secs: 0, foes: { boss: 1 } },
];

/** Wave n counted from 0. Past the planned ones it is made up: every fifth has a wheel, every tenth a boss. */
export function waveSpec(n: number): WaveSpec {
  if (n < WAVES.length) return WAVES[n];
  if ((n + 1) % 10 === 0) return { secs: 0, foes: { boss: 1 } };
  const k = 1 + 0.06 * (n - WAVES.length + 1);
  const foes: WaveSpec['foes'] = { popup: Math.round(44 * k), note: Math.round(12 * k), timer: Math.round(10 * k) };
  if (n % 2) Object.assign(foes, { banner: Math.round(9 * k), video: Math.round(9 * k) });
  else Object.assign(foes, { cookie: Math.round(9 * k), captcha: Math.round(6 * k), video: Math.round(5 * k) });
  if ((n + 1) % 5 === 0) foes.wheel = 1;
  return { secs: 60, foes };
}

export function hpGrowth(n: number): number {
  const last = WAVES.length - 1;
  const k = Math.min(n, last);
  return (1 + HP_GROWTH * k + HP_CURVE * k * k) * Math.pow(ENDLESS_HP, Math.max(0, n - last));
}

/** Bytes for surviving wave n (counted from 0). */
export const waveBonus = (n: number): number => 6 + n * 2;

/** Names and descriptions are in T.tide.weapons and T.tide.boosts. */
export interface WeaponSpec {
  dmg: number;
  cd: number;
  range: number;
}

export const WEAPONS: Record<WeaponId, WeaponSpec> = {
  hammer: { dmg: 20, cd: 0.6, range: 74 },
  pistol: { dmg: 8, cd: 0.35, range: 320 },
  shield: { dmg: 11, cd: 0.32, range: 56 },
  rocket: { dmg: 30, cd: 1.8, range: 340 },
  /** Damage of each of the five pellets. */
  spread: { dmg: 6, cd: 0.9, range: 185 },
  dart: { dmg: 12, cd: 1.1, range: 240 },
};
/** How far a rocket's explosion reaches. */
export const ROCKET_BLAST = 70;
/** What a run can start with. The others come from the shop. */
export const STARTERS: WeaponId[] = ['hammer', 'pistol', 'shield'];
export const WEAPON_IDS = Object.keys(WEAPONS) as WeaponId[];
export const LEVEL_MULT = [0, 1, 1.5, 2.2];
export const MAX_LEVEL = 3;
export const SLOTS = 4;
/** What a weapon does to the page's blocks, before the level multiplier. */
export const BLOCK_DMG = 14;

export interface BoostSpec {
  price: number;
  /** How often it can be bought. */
  max: number;
}

export const BOOSTS: Record<BoostId, BoostSpec> = {
  damage: { price: 18, max: 99 },
  haste: { price: 18, max: 8 },
  crit: { price: 18, max: 6 },
  multi: { price: 24, max: 3 },
  maxHp: { price: 15, max: 99 },
  regen: { price: 15, max: 6 },
  armor: { price: 17, max: 5 },
  dodge: { price: 17, max: 5 },
  speed: { price: 15, max: 5 },
  range: { price: 15, max: 4 },
  magnet: { price: 12, max: 4 },
  calm: { price: 14, max: 4 },
};
export const BOOST_IDS = Object.keys(BOOSTS) as BoostId[];

export const WEAPON_PRICE = 20;
/** Price of raising a weapon to level 2 and 3. */
export const UPGRADE_PRICE = [0, 0, 22, 30];
export const PRICE_GROWTH = 0.15;
export const rerollPrice = (wave: number): number => 3 + wave;

export const PLAYER = { hp: 100, speed: 190, magnet: 90, graceSecs: 0.35 };
/** City money earned per ten bytes, and the most one run can bring home. */
export const MAX_REWARD = 100;

/** Speed boosts add up to this much at most. */
export const MAX_SPEED_BONUS = 0.4;
