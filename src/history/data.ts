// The numbers of the island. All of them are our own and were set with tools/history/balance.mjs.
import type { Dino } from './art';

export const HZ = 60;
export const W = 2600;
export const H = 2000;
export const CELL = 40;
export const DAY = 70;
export const NIGHT = 45;
/** How long the mast has to stand once it calls, and when the big one hears it. */
export const CALL = 90;
export const CALL_BOSS = 18;
/** Every how many nights the big one comes when there is no end. */
export const BOSS_EVERY = 4;

export type Mode = 'rescue' | 'endless';
export type BuildKind = 'wall' | 'spikes' | 'fire' | 'turret';
export type GearKind = 'tool' | 'bow' | 'coat';
export interface Cost { wood: number; stone: number }

export const BUILDS: Record<BuildKind, Cost & { hp: number }> = {
  wall: { wood: 4, stone: 0, hp: 130 },
  spikes: { wood: 3, stone: 2, hp: 90 },
  fire: { wood: 6, stone: 3, hp: 80 },
  turret: { wood: 14, stone: 9, hp: 100 },
};
export const GEAR: Record<GearKind, Cost> = { tool: { wood: 10, stone: 8 }, bow: { wood: 16, stone: 6 }, coat: { wood: 8, stone: 18 } };
export const BUILD_LIST = Object.keys(BUILDS) as BuildKind[];
export const GEAR_LIST = Object.keys(GEAR) as GearKind[];

export const ME = { speed: 132, r: 11, hp: 100, reach: 40, hit: 10, better: 17, every: 0.4, arrow: 15, bowEvery: 0.55, bowFar: 330, coat: 0.65 };
/** A full stomach lasts this many seconds. */
export const FULL = 250;
export const MEAL = { fill: 22, heal: 5 };
export const FIRE = { r: 125, heal: 4, slow: 0.62 };
export const TURRET = { r: 270, every: 0.85, hit: 10 };
export const SPIKES = { hit: 26, wear: 9 };

export const DINOS: Record<Dino, { hp: number; speed: number; r: number; bite: number; every: number; food: number; sees: number }> = {
  scroll: { hp: 70, speed: 46, r: 26, bite: 0, every: 9, food: 7, sees: 0 },
  quick: { hp: 28, speed: 112, r: 13, bite: 7, every: 0.95, food: 2, sees: 150 },
  horn: { hp: 120, speed: 52, r: 23, bite: 20, every: 1.3, food: 6, sees: 0 },
  cache: { hp: 620, speed: 66, r: 34, bite: 27, every: 1.5, food: 20, sees: 9999 },
};
/** What the big one does to walls, compared with animals. */
export const SMASH = 2.2;
export const LEVELS = [{ bite: 0.65, many: 0.7 }, { bite: 1, many: 1 }, { bite: 1.35, many: 1.35 }];
export const MAST_HP = 420;

/** How many come in a night. */
export const pack = (night: number, level: number): number => Math.round((2 + night * 2.2) * LEVELS[level].many);
