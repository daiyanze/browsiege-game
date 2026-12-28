// The numbers of the combo game: keycaps, the skills three of them make, foes, waves and the boss.
import type { HeroId } from '../escape/heroes';

/** Steps a second. */
export const HZ = 60;
/** The page they fight on, in map pixels. */
export const W = 1100;
export const H = 760;

/** Overheat, freeze, refresh. */
export type Key = 'H' | 'F' | 'R';
export const KEYS: Key[] = ['H', 'F', 'R'];
/** Any three keys, in any order. A name always lists them in the order of KEYS. */
export const COMBOS = ['HHH', 'HHF', 'HHR', 'FFF', 'HFF', 'FFR', 'RRR', 'HRR', 'FRR', 'HFR'] as const;
export type Combo = (typeof COMBOS)[number];
export const comboOf = (keys: Key[]): Combo => [...keys].sort((a, b) => KEYS.indexOf(a) - KEYS.indexOf(b)).join('') as Combo;
/** The key that says what a skill is about: the one it has most of. The one with all three has none. */
export const mainKey = (c: Combo): Key | null => (c === 'HFR' ? null : c[1] as Key);

export const SLOTS = 4;
export const MAX_LEVEL = 3;
/** What a skill gains with its level. */
export const POWER = [1, 1.5, 2.1];

/** Seconds between two uses. `r` is how far it reaches around where it lands. */
export const SKILLS: Record<Combo, { cd: number; r: number }> = {
  HHH: { cd: 16, r: 130 },
  HHF: { cd: 8, r: 105 },
  HHR: { cd: 13, r: 115 },
  FFF: { cd: 22, r: 0 },
  HFF: { cd: 6, r: 32 },
  FFR: { cd: 14, r: 210 },
  RRR: { cd: 24, r: 0 },
  HRR: { cd: 9, r: 0 },
  FRR: { cd: 15, r: 240 },
  HFR: { cd: 15, r: 150 },
};
/** How far away a skill can land. */
export const REACH = 430;

/** Who can be played, and the key each is good with: skills with it do a fifth more. */
export const HEROES: { id: HeroId; key: Key }[] = [
  { id: 'badger', key: 'H' }, { id: 'penguin', key: 'F' }, { id: 'capybara', key: 'R' },
  { id: 'fox', key: 'H' }, { id: 'owl', key: 'F' }, { id: 'panda', key: 'R' },
];
export const FAVOUR = 1.2;
/** What bots do counts for this much, so that it takes the player to win. */
export const BOT = 0.62;

export const TEAM = 4;
export const HP = 100;
export const SPEED = 172;
export const SHOT = { dmg: 9, every: 0.5, range: 330 };
/** Seconds next to a fallen or a locked teammate until they are free. */
export const RAISE = 3;
export const UNLOCK = 1.1;
export const NEAR = 62;

export type FoeKind = 'popup' | 'video' | 'banner';
export const FOES: Record<FoeKind, { hp: number; speed: number; r: number; dmg: number; every: number }> = {
  popup: { hp: 48, speed: 118, r: 17, dmg: 9, every: 0.8 },
  video: { hp: 85, speed: 70, r: 26, dmg: 11, every: 2.2 },
  banner: { hp: 380, speed: 74, r: 40, dmg: 20, every: 1.4 },
};
/** Each wave: who comes, over how many seconds, and how many keycaps they carry between them. */
export const WAVES: { foes: Partial<Record<FoeKind, number>>; secs: number; keys: number }[] = [
  { foes: { popup: 26 }, secs: 15, keys: 12 },
  { foes: { popup: 30, video: 8 }, secs: 19, keys: 12 },
  { foes: { popup: 36, video: 9, banner: 5 }, secs: 23, keys: 14 },
];
/** Seconds: with the first keycaps at most, and between waves. */
export const PREP = 30;
export const REST = 6;

export const BOSS = {
  hp: 13000, r: 62, speed: 34, touch: 14,
  /** Seconds between two of its attacks, calm and angry, and when it gets angry. */
  every: 2.6, angry: 1.7, rage: 150,
  /** The turning gap: how long it turns, half the width of the gap, and what it costs to be outside. */
  spin: { t: 3.6, half: 0.5, dmg: 58 },
  bars: { t: 1.35, half: 46, dmg: 34 },
  lock: { t: 7, dps: 8 },
  dots: { n: 15, speed: 135, dmg: 10 },
  /** Stuck at 99%: a shield to break in time, all together. */
  stuck: { t: 13, shield: 1500, dmg: 75, stun: 6, open: 1.5 },
};
