// The numbers of the island. All of them are our own and were set with games/history/tools/balance.mjs.
import type { Dino } from './art';

export const HZ = 60;
export const W = 2600;
export const H = 2000;
export const CELL = 40;
export let DAY = 70;
/** The first day is longer, for whoever does not know the island yet. */
export let FIRST = 110;
export let NIGHT = 45;
/** How long the mast has to stand once it calls, and when the big one hears it. */
export let CALL = 90;
export const CALL_BOSS = 18;
/** Every how many nights the big one comes when there is no end. */
export let BOSS_EVERY = 4;
/** What is in the bag at first. */
export const BAG = { wood: 14, stone: 6, food: 2 };

export type Mode = 'rescue' | 'endless';
export type BuildKind = 'wall' | 'door' | 'spikes' | 'fire' | 'turret' | 'garden' | 'mill' | 'quarry' | 'catapult' | 'fan' | 'mender';
export type GearKind = 'tool' | 'bow' | 'coat';
export interface Cost { wood: number; stone: number }

export const BUILDS: Record<BuildKind, Cost & { hp: number }> = {
  wall: { wood: 4, stone: 0, hp: 130 },
  door: { wood: 6, stone: 2, hp: 110 },
  spikes: { wood: 3, stone: 2, hp: 90 },
  fire: { wood: 6, stone: 3, hp: 80 },
  turret: { wood: 14, stone: 9, hp: 100 },
  garden: { wood: 10, stone: 2, hp: 70 },
  mill: { wood: 12, stone: 8, hp: 90 },
  quarry: { wood: 16, stone: 4, hp: 90 },
  catapult: { wood: 20, stone: 18, hp: 120 },
  fan: { wood: 12, stone: 12, hp: 90 },
  mender: { wood: 18, stone: 10, hp: 90 },
};
/** Every building has three levels. What it does, what it stands and what the step to the next one costs, as a multiple of the first. */
export const TOP = 3;
export const POWER = [1, 1.5, 2.2];
export const TOUGH = [1, 1.8, 3];
const STEP = [1.25, 2.25];
/** The walls get stone and then more of it, so the step up asks for some. */
export const upgrade = (k: BuildKind, level: number): Cost => ({ wood: Math.ceil(BUILDS[k].wood * STEP[level - 1]), stone: Math.ceil(Math.max(BUILDS[k].stone, 2) * STEP[level - 1]) });
/** What comes back when a building is taken down: this much of everything it cost. */
export const BACK = 0.5;
export const GEAR: Record<GearKind, Cost> = { tool: { wood: 10, stone: 8 }, bow: { wood: 16, stone: 6 }, coat: { wood: 8, stone: 18 } };
export const BUILD_LIST = Object.keys(BUILDS) as BuildKind[];
export const GEAR_LIST = Object.keys(GEAR) as GearKind[];

export const ME = { speed: 132, r: 11, hp: 100, reach: 40, hit: 10, better: 17, every: 0.4, arrow: 15, bowEvery: 0.55, bowFar: 330, coat: 0.65 };
/** How far from the player a building can be put up or upgraded with the mouse, a finger or the right stick. */
export const ARM = 260;
/** By day a meat eater stands still for so many seconds before it comes, and goes home when it is this far from there. */
export const WARN = 1.1;
export const LEASH = 340;
/** No meat eater lives closer to the camp than this. */
export const PEACE = 760;
/** A full stomach lasts this many seconds. */
export const FULL = 250;
export const MEAL = { fill: 22, heal: 5 };
export const FIRE = { r: 125, heal: 4, slow: 0.62 };
export const TURRET = { r: 270, every: 0.85, hit: 10 };
/** Seconds for one piece of food, wood or stone. */
export const MAKES: Partial<Record<BuildKind, ['food' | 'wood' | 'stone', number]>> = { garden: ['food', 17], mill: ['wood', 8], quarry: ['stone', 11] };
export const CATAPULT = { r: 330, near: 70, every: 3.2, hit: 26, blast: 62 };
export const FAN = { r: 130, slow: [0.68, 0.55, 0.42] };
export const MENDER = { r: 150, hp: 5 };
export const SPIKES = { hit: 26, wear: 9 };

/** Those with `bite` eat meat: only they come after the player and only they come at night. The others run when they are hit. */
export const DINOS: Record<Dino, { hp: number; speed: number; r: number; bite: number; every: number; food: number; sees: number; smash?: number; flies?: true; spits?: number; shell?: number }> = {
  scroll: { hp: 70, speed: 46, r: 26, bite: 0, every: 9, food: 7, sees: 0 },
  quick: { hp: 28, speed: 112, r: 13, bite: 7, every: 0.95, food: 2, sees: 150 },
  horn: { hp: 120, speed: 52, r: 23, bite: 0, every: 9, food: 6, sees: 0 },
  crumb: { hp: 11, speed: 128, r: 8, bite: 3, every: 0.8, food: 1, sees: 120 },
  plate: { hp: 95, speed: 40, r: 25, bite: 0, every: 9, food: 7, sees: 0 },
  dome: { hp: 60, speed: 88, r: 16, bite: 0, every: 9, food: 3, sees: 0 },
  flip: { hp: 24, speed: 122, r: 14, bite: 6, every: 1.1, food: 2, sees: 130, flies: true },
  spit: { hp: 40, speed: 72, r: 16, bite: 8, every: 2, food: 3, sees: 190, spits: 185 },
  tank: { hp: 170, speed: 42, r: 24, bite: 0, every: 9, food: 8, sees: 0, shell: 0.45 },
  cache: { hp: 700, speed: 66, r: 34, bite: 27, every: 1.5, food: 20, sees: 9999, smash: 2.2 },
};
/** Who lives on the island by day, and how many of each. */
export const HERDS: [Dino, number][] = [['scroll', 11], ['plate', 7], ['horn', 6], ['quick', 9], ['crumb', 12], ['dome', 4], ['flip', 5], ['spit', 3], ['tank', 2]];
/** Who comes at night: from which night on, and how often compared with the others. */
export const RAIDERS: [Dino, from: number, share: number][] = [['quick', 1, 5], ['crumb', 1, 4], ['flip', 2, 2], ['spit', 3, 2]];
/** `chase`: how many come after the player at once by day, besides those that guard a part. */
export const LEVELS = [{ bite: 0.65, many: 0.7, chase: 1 }, { bite: 1, many: 1, chase: 2 }, { bite: 1.5, many: 1.5, chase: 3 }];
export let MAST_HP = 420;
/** For a mod, before anything has begun. */
export function tune(t: { day?: number; first?: number; night?: number; call?: number; boss?: number; mast?: number }): void {
  DAY = t.day ?? DAY; FIRST = t.first ?? FIRST; NIGHT = t.night ?? NIGHT; CALL = t.call ?? CALL; BOSS_EVERY = t.boss ?? BOSS_EVERY; MAST_HP = t.mast ?? MAST_HP;
}

/** How many come in a night. */
export const pack = (night: number, level: number): number => Math.round((3 + night * 3.6) * LEVELS[level].many);
