// All numbers of "拆包". Lengths are cells of the map, times are seconds.
import type { WeaponId } from '../game/tide/data';

export const HZ = 60;
export const DT = 1 / HZ;

/** The weapons of the popup tide that this first version has. */
export type GunId = Extract<WeaponId, 'hammer' | 'pistol' | 'spread' | 'lagGun' | 'loadBeam' | 'pinMine'>;

export interface Gun {
  /** Number key and place on the belt: 1 main weapon, 2 pistol, 3 hammer, 4 pins. */
  slot: 1 | 2 | 3 | 4;
  price: number;
  /** Damage to the body. For the spread, of one pellet. */
  dmg: number;
  /** What a hit to the head multiplies it by. */
  head: number;
  cd: number;
  mag: number;
  /** Rounds carried besides those in the weapon. */
  spare: number;
  reload: number;
  /** Keeps firing while the button is held. */
  auto?: boolean;
  /** Aiming error in radians: standing, what running adds, and what each shot adds. */
  spread: number; run: number; heat: number;
  /** How far each shot lifts the aim, in radians. */
  kick: number;
  /** Beyond this distance the damage falls off, to half at twice the distance. */
  far: number;
  pellets?: number;
  /** Holds its fire until the bar is full. */
  charge?: number;
  /** Goes through covers and people, not through walls. */
  pierce?: boolean;
  /** Pace while carrying it. */
  pace: number;
}

export const GUNS: Record<GunId, Gun> = {
  hammer: { slot: 3, price: 0, dmg: 55, head: 1, cd: 0.6, mag: 0, spare: 0, reload: 0, auto: true, spread: 0, run: 0, heat: 0, kick: 0, far: 9, pace: 1.08 },
  pistol: { slot: 2, price: 0, dmg: 25, head: 3.4, cd: 0.17, mag: 12, spare: 36, reload: 1.5, spread: 0.007, run: 0.03, heat: 0.012, kick: 0.012, far: 13, pace: 1.04 },
  spread: { slot: 1, price: 1700, dmg: 21, head: 1.5, cd: 0.9, mag: 6, spare: 24, reload: 2.3, spread: 0.06, run: 0.015, heat: 0, kick: 0.05, far: 5, pellets: 5, pace: 1 },
  lagGun: { slot: 1, price: 2900, dmg: 28, head: 3.7, cd: 0.105, mag: 28, spare: 84, reload: 2.2, auto: true, spread: 0.005, run: 0.045, heat: 0.0065, kick: 0.011, far: 18, pace: 0.97 },
  loadBeam: { slot: 1, price: 4700, dmg: 115, head: 2, cd: 1.3, mag: 5, spare: 15, reload: 2.9, spread: 0.001, run: 0.09, heat: 0, kick: 0.07, far: 60, charge: 0.4, pierce: true, pace: 0.9 },
  pinMine: { slot: 4, price: 300, dmg: 105, head: 1, cd: 0.7, mag: 0, spare: 0, reload: 0, spread: 0, run: 0, heat: 0, kick: 0, far: 9, pace: 1.04 },
};
export const MAINS: GunId[] = ['spread', 'lagGun', 'loadBeam'];

export const HAMMER = { reach: 1.5, arc: 0.7, push: 5 };
export const PIN = { most: 2, arm: 0.9, near: 0.75, blast: 2.3, throw: 2.4 };
/** What a hit of the lag gun leaves of somebody's pace, and for how long. In the popup tide it is half. */
export const LAG = { pace: 0.62, secs: 0.5 };
export const ARMOR = { price: 650, takes: 0.3 };
/** The tool halves the time it takes to unplug the bomb. Only for those who guard. */
export const TOOL = { price: 200 };

export type Buy = GunId | 'armor' | 'tool';
export const PRICES: Record<Buy, number> = { ...(Object.fromEntries(Object.entries(GUNS).map(([k, g]) => [k, g.price])) as Record<GunId, number>), armor: ARMOR.price, tool: TOOL.price };

export const BODY = {
  hp: 100, r: 0.3, speed: 3.5, walk: 0.5, duck: 0.45,
  /** Eyes, top of the head, and where the head begins; the same three when ducked. */
  eye: 1.05, top: 1.25, neck: 0.78, eyeLow: 0.68, topLow: 0.86, neckLow: 0.5,
  /** How wide a body and a head are for a shot, from the middle. */
  wide: 0.34, headWide: 0.3,
  jump: 4.4, gravity: 13,
};

export const RULES = {
  buy: 10, round: 105, after: 4.5, late: 15,
  bomb: 40, plant: 3, unplug: 8, unplugTool: 4,
  blast: 9, blastDmg: 220,
};
/** Rounds to win, and after how many the sides swap. */
export const LENGTHS = { short: { win: 4, swap: 3 }, long: { win: 7, swap: 6 } };
export type Length = keyof typeof LENGTHS;
/** People in each team that can be chosen. */
export const SIZES = [5, 10, 16];

export const MONEY = { start: 800, most: 16000, kill: 300, win: 3000, planted: 500, lose: 1400, loseMore: 500, loseMost: 2900 };

/** How good the computer's players are: seconds until they shoot, error of their aim, how fast they turn, and how wide they look. */
export interface Skill { react: number; err: number; turn: number; view: number }
export const SKILLS = {
  easy: { react: 0.75, err: 0.085, turn: 4, view: 0.9 },
  normal: { react: 0.48, err: 0.05, turn: 6, view: 1 },
  hard: { react: 0.28, err: 0.026, turn: 9, view: 1.1 },
} satisfies Record<string, Skill>;
export type Level = keyof typeof SKILLS;
