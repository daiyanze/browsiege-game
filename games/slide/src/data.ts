// All numbers of the game. One unit is about as wide as a figure; `y` runs along the road, `x` across it.
import type { HeroId } from '../../../shared/content/cast';

export const HZ = 60;
export type Level = 'easy' | 'normal' | 'hard';
export const LEVELS: Level[] = ['easy', 'normal', 'hard'];
/** Shares of what foes hold out and of what they do to the team. */
export const HARD: Record<Level, { hp: number; hurt: number; crowd: number }> = {
  easy: { hp: 0.8, hurt: 0.7, crowd: 0.8 }, normal: { hp: 0.97, hurt: 0.94, crowd: 1 }, hard: { hp: 1.12, hurt: 1.12, crowd: 1.05 },
};

/** Half the width of the road, and the middle of each lane. */
export const HALF = 6;
export const LANES = [-4, 0, 4] as const;
export const WALK = 3.3;
/** How fast the team moves to the side. */
export const SIDE = 9.5;
/** How far ahead things wake up, and how far shots go. */
export const AHEAD = 36;
export const RANGE = 25;
export const HEALTH = 100;
/** Health the rest go on with after somebody has fallen. */
export const AGAIN = 65;
export const TEAM = 8;

export type GunId = 'pistol' | 'spread' | 'dart' | 'loadBeam' | 'rocket';
export interface Gun { dmg: number; rate: number; n: number; fan: number; pierce: number; blast: number; speed: number; range: number }
/** `rate` is shots a second, `fan` how far apart those of one shot fly, as a share of the way. */
export const GUNS: Record<GunId, Gun> = {
  pistol: { dmg: 1, rate: 6, n: 1, fan: 0, pierce: 0, blast: 0, speed: 30, range: RANGE },
  spread: { dmg: 1, rate: 3.2, n: 5, fan: 0.07, pierce: 0, blast: 0, speed: 28, range: 17 },
  dart: { dmg: 1.5, rate: 4.8, n: 1, fan: 0, pierce: 3, blast: 0, speed: 34, range: RANGE },
  loadBeam: { dmg: 0.62, rate: 15, n: 1, fan: 0, pierce: 1, blast: 0, speed: 44, range: 22 },
  rocket: { dmg: 3.6, rate: 1.9, n: 1, fan: 0, pierce: 0, blast: 1.7, speed: 20, range: RANGE },
};
export const FOUND: GunId[] = ['spread', 'dart', 'loadBeam', 'rocket'];
/** What every opened wall adds to the damage, whichever gun it held. */
export const GUN_UP = 0.28;
export const GUN_TOP = 5;
/** What a mate's pistol does, as a share of the player's. */
export const MATE = 0.42;

/** The figures of this game. The first four can be played, all of them can join. */
export const HEROES = ['croc', 'fox', 'duck', 'penguin', 'rabbit', 'lion', 'panda', 'owl'] as const satisfies readonly HeroId[];
export type Hero = (typeof HEROES)[number];
export const PLAYED = HEROES.slice(0, 4);
/** Seconds between two uses of a gift, for those that have one that goes off. */
export const GIFT: Partial<Record<Hero, number>> = { croc: 1.3, fox: 2.6, duck: 8.5, penguin: 5.5 };
export const BITE = { dmg: 14, near: 2.4 };
export const HOOK = { dmg: 11 };
export const DUCK = { dmg: 7, r: 2.6 };
export const ICE = { secs: 1.5, far: 11 };
/** Gifts that are always on, as shares. */
export const QUICK = 0.14, STRONG = 0.14, TOUGH = 0.2, SHARP = 0.15;

export type FoeKind = 'popup' | 'crumb' | 'cookie' | 'timer' | 'note' | 'unread';
export interface Foe { hp: number; speed: number; r: number; hurt: number; coin: number; odds: number }
/** `odds` is how often one drops coins, `coin` how many. */
export const FOES: Record<FoeKind, Foe> = {
  popup: { hp: 1.7, speed: 1.7, r: 0.46, hurt: 7, coin: 5, odds: 0.1 },
  crumb: { hp: 1.4, speed: 2.4, r: 0.34, hurt: 5, coin: 4, odds: 0.08 },
  cookie: { hp: 9, speed: 1.2, r: 0.85, hurt: 14, coin: 9, odds: 0.35 },
  timer: { hp: 5, speed: 2.1, r: 0.55, hurt: 18, coin: 8, odds: 0.3 },
  note: { hp: 2.4, speed: 3.4, r: 0.6, hurt: 8, coin: 6, odds: 0.18 },
  unread: { hp: 60, speed: 0.95, r: 1.25, hurt: 34, coin: 40, odds: 1 },
};
/** A timer goes off this wide, also among its own. */
export const BANG = { r: 2.2, dmg: 10 };
/** How much more foes hold out in each of the five parts of the way. */
export const GROW = [1, 1.6, 2.5, 3.7, 5.2];

export const PART = 82;
export const PARTS = 5;
export const CARD = { w: 3.3, hp: [9, 16, 28, 44, 64], step: 0.3 };
export const WALL = { w: 3.6, hp: [32, 78, 165, 290, 470], hurt: 30 };
export const GATE = { w: 3, swing: 3.6, pace: 0.75 };
export const BAR = { hurt: 24, deep: 1.1 };
export const FILM = { w: 2.6, hurt: 22, pace: 1.1 };

export type UpId = 'rate' | 'dmg' | 'pierce' | 'twin' | 'patch' | 'mates' | 'cheap' | 'gifts' | 'fast' | 'shield' | 'slow' | 'pads';
export type UpClass = 'fire' | 'team' | 'dodge';
/** What an upgrade adds each time, and how often one can have it. */
export const UPS: Record<UpId, { of: UpClass; by: number; top: number }> = {
  rate: { of: 'fire', by: 0.16, top: 4 }, dmg: { of: 'fire', by: 0.2, top: 4 }, pierce: { of: 'fire', by: 1, top: 2 }, twin: { of: 'fire', by: 1, top: 2 },
  patch: { of: 'team', by: 60, top: 9 }, mates: { of: 'team', by: 0.35, top: 3 }, cheap: { of: 'team', by: 0.2, top: 2 }, gifts: { of: 'team', by: 0.25, top: 2 },
  fast: { of: 'dodge', by: 0.18, top: 2 }, shield: { of: 'dodge', by: 12, top: 2 }, slow: { of: 'dodge', by: 0.12, top: 3 }, pads: { of: 'dodge', by: 0.22, top: 2 },
};
export const CLASSES: UpClass[] = ['fire', 'team', 'dodge'];

export const BOSS = {
  hp: 5200, off: 15, w: 6.4, slot: 1.9, glide: 0.8, best: 2.2,
  /** Seconds a lane blinks before it is struck, and between two tricks. */
  warn: 1.25, gap: [2.1, 1.5], strike: 30, ball: 13, touch: 40,
};
