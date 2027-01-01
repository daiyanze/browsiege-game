// The numbers of the combo game: keycaps, the skills three of them make, foes, waves and the boss.
import type { HeroId } from '../../../shared/content/cast';

/** Steps a second. */
export const HZ = 60;
/** The page they fight on, in map pixels. */
export const W = 1100;
export const H = 760;

/** Overheat, freeze, refresh, current, firewall. */
export type Key = 'H' | 'F' | 'R' | 'E' | 'W';
export const KEYS: Key[] = ['H', 'F', 'R', 'E', 'W'];
/** Any three keys, in any order. A name always lists them in the order of KEYS. */
export const COMBOS = [
  'HHH', 'HHF', 'HHR', 'HHE', 'HHW', 'FFF', 'HFF', 'FFR', 'FFE', 'FFW', 'RRR', 'HRR', 'FRR', 'RRE', 'RRW',
  'EEE', 'HEE', 'FEE', 'REE', 'EEW', 'WWW', 'HWW', 'FWW', 'RWW', 'EWW',
  'HFR', 'HFE', 'HFW', 'HRE', 'HRW', 'HEW', 'FRE', 'FRW', 'FEW', 'REW',
] as const;
export type Combo = (typeof COMBOS)[number];
export const comboOf = (keys: Key[]): Combo => [...keys].sort((a, b) => KEYS.indexOf(a) - KEYS.indexOf(b)).join('') as Combo;
/** The key that says what a skill is about: the one it has most of. Three different ones have none. */
export const mainKey = (c: Combo): Key | null => (new Set(c).size === 3 ? null : c[1] as Key);

export const SLOTS = 4;
export const MAX_LEVEL = 5;
/** What a skill gains with its level. */
export const POWER = [1, 1.45, 1.9, 2.35, 2.8];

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
  HHE: { cd: 9, r: 90 },
  HHW: { cd: 12, r: 46 },
  FFE: { cd: 12, r: 150 },
  FFW: { cd: 14, r: 125 },
  RRE: { cd: 16, r: 0 },
  RRW: { cd: 18, r: 115 },
  EEE: { cd: 17, r: 0 },
  HEE: { cd: 8, r: 60 },
  FEE: { cd: 11, r: 0 },
  REE: { cd: 14, r: 0 },
  EEW: { cd: 13, r: 125 },
  WWW: { cd: 22, r: 0 },
  HWW: { cd: 13, r: 0 },
  FWW: { cd: 13, r: 135 },
  RWW: { cd: 10, r: 0 },
  EWW: { cd: 8, r: 70 },
  HFE: { cd: 12, r: 0 },
  HFW: { cd: 13, r: 230 },
  HRE: { cd: 18, r: 0 },
  HRW: { cd: 15, r: 300 },
  HEW: { cd: 11, r: 85 },
  FRE: { cd: 16, r: 260 },
  FRW: { cd: 24, r: 200 },
  FEW: { cd: 14, r: 250 },
  REW: { cd: 16, r: 0 },
};
/** How far away a skill can land. */
export const REACH = 430;

/** Who can be played, and the key each is good with: skills with it do a fifth more. */
export const HEROES: { id: HeroId; key: Key }[] = [
  { id: 'badger', key: 'H' }, { id: 'penguin', key: 'F' }, { id: 'capybara', key: 'R' },
  { id: 'squirrel', key: 'E' }, { id: 'turtle', key: 'W' },
  { id: 'fox', key: 'H' }, { id: 'owl', key: 'F' }, { id: 'panda', key: 'R' }, { id: 'rooster', key: 'E' }, { id: 'elephant', key: 'W' },
];
export let FAVOUR = 1.2;
/** What bots do counts for this much, so that it takes the player to win. */
export let BOT = 0.62;

export const TEAM = 4;
export let HP = 100;
export let SPEED = 172;
export const SHOT = { dmg: 9, every: 0.5, range: 330 };
/** Seconds next to a fallen or a locked teammate until they are free. */
export let RAISE = 3;
export let UNLOCK = 1.1;
export const NEAR = 62;

export type FoeKind = 'popup' | 'video' | 'banner';
export const FOES: Record<FoeKind, { hp: number; speed: number; r: number; dmg: number; every: number }> = {
  popup: { hp: 48, speed: 118, r: 17, dmg: 9, every: 0.8 },
  video: { hp: 85, speed: 70, r: 26, dmg: 11, every: 2.2 },
  banner: { hp: 380, speed: 74, r: 40, dmg: 20, every: 1.4 },
};
/** How many levels a run can have. Every fifth is a boss, so they all end with one. */
export const RUNS = [10, 20, 30];
export const bossAt = (stage: number): boolean => stage % 5 === 4;
/** Who comes in a level, over how many seconds, and how many keycaps they carry between them. */
export interface Wave { foes: Partial<Record<FoeKind, number>>; secs: number; keys: number }
/** Waves of a mod, which come instead. */
export const OWN: Partial<Wave>[] = [];
export function waveOf(stage: number): Wave {
  const n = Math.max(0, stage);
  return {
    foes: { popup: Math.round(20 + Math.min(22, n * 1.1)), video: n < 1 ? 0 : Math.min(12, 2 + Math.floor(n * 0.5)), banner: n < 2 ? 0 : Math.min(8, 1 + Math.floor(n / 3)) },
    secs: 17, keys: n ? 10 : 12, ...OWN[n],
  };
}
/** How much more foes hold, and how much harder they hit, the further one has come. */
export const tough = (stage: number): number => 1 + 0.07 * Math.min(stage, 14) + 0.03 * Math.max(0, stage - 14);
export const fierce = (stage: number): number => 1 + 0.012 * stage;
/** The small ones gain on that, as people have ever better skills against them. */
export const swarm = (stage: number): number => 1 + 0.018 * stage;
/** Seconds: with the first keycaps at most, and between levels. */
export let PREP = 30;
export let REST = 7;

/** What a boss can do. */
export type Move = 'dots' | 'spin' | 'bars' | 'lock' | 'rush' | 'tiles' | 'rain' | 'pull' | 'spiral' | 'call';
/** The bosses in the order they come: health, pace, what they do in turn, and whether they hide behind a shield half way. */
export const BOSSES: { hp: number; speed: number; moves: Move[]; stuck: boolean }[] = [
  { hp: 6500, speed: 34, stuck: true, moves: ['dots', 'spin', 'bars', 'lock', 'dots', 'bars', 'spin', 'lock'] },
  { hp: 10500, speed: 52, stuck: false, moves: ['rush', 'dots', 'rush', 'call', 'rush', 'bars'] },
  { hp: 13500, speed: 26, stuck: true, moves: ['tiles', 'dots', 'lock', 'dots', 'tiles', 'bars'] },
  { hp: 18500, speed: 30, stuck: false, moves: ['pull', 'rain', 'dots', 'pull', 'call', 'rain'] },
  { hp: 21500, speed: 26, stuck: true, moves: ['spiral', 'rain', 'bars', 'spiral', 'lock', 'dots'] },
  { hp: 25000, speed: 38, stuck: true, moves: ['spin', 'tiles', 'rush', 'spiral', 'pull', 'bars', 'rain', 'call'] },
];

export const BOSS = {
  r: 62, touch: 14,
  /** Seconds between two of its attacks, calm and angry, and when it gets angry. */
  every: 2.6, angry: 1.7, rage: 150,
  /** The turning gap: how long it turns, half the width of the gap, and what it costs to be outside. */
  spin: { t: 3.6, half: 0.5, dmg: 58 },
  bars: { t: 1.35, half: 46, dmg: 34 },
  lock: { t: 7, dps: 8 },
  /** Runs along a red lane, after a warning. */
  rush: { t: 1.05, half: 60, far: 560, speed: 680, dmg: 36 },
  /** Every other square of the floor, then the others. */
  tiles: { t: 1.95, w: 184, h: 152, dmg: 27 },
  /** Round marks under everybody, three times. */
  rain: { t: 1.25, r: 68, dmg: 26 },
  /** Draws everybody in, then bursts. */
  pull: { t: 3.2, speed: 92, r: 205, dmg: 46 },
  spiral: { t: 4.6, every: 0.13, speed: 138, dmg: 9 },
  dots: { n: 15, speed: 135, dmg: 10 },
  /** Stuck at 99%: a shield to break in time, all together. */
  stuck: { t: 13, /** Of all its health. */ shield: 0.115, dmg: 75, stun: 6, open: 1.5 },
};

/** For a mod, before anything has begun. */
export function tune(t: { favour?: number; bot?: number; hp?: number; speed?: number; raise?: number; unlock?: number; prep?: number; rest?: number }): void { FAVOUR = t.favour ?? FAVOUR; BOT = t.bot ?? BOT; HP = t.hp ?? HP; SPEED = t.speed ?? SPEED; RAISE = t.raise ?? RAISE; UNLOCK = t.unlock ?? UNLOCK; PREP = t.prep ?? PREP; REST = t.rest ?? REST; }
