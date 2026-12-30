// All numbers of "占线". Lengths are cells of the map, times are seconds. The weapons and what they
// do are those of the unpacking and come from there; only what this game does differently is here.
import { ARMOR, BLAST, BODY as OTHERS, BURST, FIRST, FLY, GUNS as OWNED, Gun, GunId as Owned, HAMMER, LAG, MAINS as OLD_MAINS, NIGHT, PIN, PISTOLS, QUIET, SMOKE, Skill, TOSSES, TossId, WHITE, isToss } from '../../unpack/src/data';

/** Slimmer than in the unpacking, as wide as they are drawn. */
export const BODY = { ...OTHERS, wide: 0.27, headWide: 0.25 };
export { ARMOR, BLAST, BURST, FIRST, FLY, HAMMER, LAG, NIGHT, PIN, PISTOLS, QUIET, SMOKE, TOSSES, WHITE, isToss };
export type { Owned, Skill, TossId };
/** Guns that only this game has, so that a supporter and an engineer choose between as many as the others. */
export type NewGun = 'ticker' | 'bigFile' | 'liveGun' | 'splitGun' | 'slugGun';
export type GunId = Owned | NewGun;
/** What somebody gets for what they did, and the ranking goes by it. */
export const POINTS = { kill: 100, head: 25, assist: 50, spot: 25, up: 75, take: 200, car: 150, station: 150, haul: 1, supply: 5 } as const;
/** An assist: at least so much harm in the last seconds before somebody else finished it. */
export const ASSIST = { dmg: 20, secs: 12 };

export const HZ = 60;
export const DT = 1 / HZ;
export type Team = 0 | 1;

export const RULES = {
  /** How far around its flag a point reaches. */
  reach: 5,
  /** What one person moves a flag by in a second, what each further one adds, and up to how many count. From empty to taken is 1. */
  take: 0.05, more: 0.022, most: 6,
  /** Share of that while both sides are there. */
  contested: 0.5,
  /** Traffic that a team loses in a second for each point that the other has more. */
  bleed: 0.25,
  /** Seconds until one can come back, and that one is safe afterwards, unless one shoots. */
  back: 8, safe: 2,
  /** Seconds without a hit until one gets better, and how much of the body's strength comes back in a second. */
  rest: 7, heal: 12,
  /** At the start, at a station and at a box one gets one thing after the other, every so many seconds. */
  supply: 1.2,
  /** Hurt in a second within the start of the others. */
  alien: 30,
};
/** Traffic of each team at the beginning. */
export const TRAFFIC = { short: 400, middle: 800, long: 1200 };
export type Length = keyof typeof TRAFFIC;
/** People in each team that can be chosen. */
export const SIZES = [8, 16, 24, 32];
export const SQUAD = 4;

/** Running: faster, but the weapon is down and needs a moment. */
export const RUN = { pace: 1.45, ready: 0.22 };

/** Falling: from how high above what is below a parachute opens by itself, and from what height on a landing without one hurts, for each cell more. Five floors are 11 cells. */
export const FALL = { chute: 3, free: 2.5, hurt: 10.5 };

/** What one of these does is told in words.ts. */
export const GEAR = ['armor', 'helmet', 'night', 'tool'] as const;
export type Gear = (typeof GEAR)[number];
/** The helmet is heavy, so the plain armour keeps its worth. */
export const HEAVY = 0.95;
/** How far the tool shows pins of the others, and the seconds it takes to lift one. */
export const TOOL = { r: 6, near: 1.3, secs: 0.8 };
/** How many things to throw one carries. Only an assault comes in with it. */
export const CARRY = 1;
/** Pins of one person that lie around at once. */
export const PINS = 4;

// ---- the five jobs ---------------------------------------------------------------------------

export const JOBS = ['assault', 'medic', 'support', 'engineer', 'sniper'] as const;
export type Job = (typeof JOBS)[number];
/** The shelf that each knows best. Anybody may take any weapon, but only with one's own it is faster and stronger. */
export const SHELF: Record<Job, Gun['shelf']> = { assault: 'rifles', medic: 'smgs', support: 'machine', engineer: 'shotguns', sniper: 'snipers' };
export const FITS = { dmg: 1.15, reload: 0.75 };
export const JOB = {
  /** How much sooner the gun of an assault is up after a run. */
  assault: { ready: 0.4 },
  /** How far a medic helps, how much strength that is in a second, and how long nobody may have hit them. */
  medic: { r: 5, heal: 7, calm: 1.5 },
  /** What an engineer mends in a second, and from how far. */
  engineer: { mends: 80, r: 1.6 },
  /** How much of a shot others hear of a sniper. It does not show on the map either. */
  sniper: { heard: 0.5 },
};

/** What each job has for itself, on one key. All but the glass run out. */
export const ITEMS = { assault: 'boost', medic: 'shock', support: 'box', engineer: 'cover', sniper: 'glass' } as const;
export type Item = (typeof ITEMS)[Job];
export const ITEM = {
  /** Seconds it lasts and how much faster one walks and runs. */
  boost: { n: 2, secs: 10, pace: 1.15 },
  /** Seconds that the key is held for one, seconds between two, how far it reaches, and the strength that somebody gets up with. */
  shock: { n: 3, secs: 2, cool: 10, r: 2, hp: 50 },
  /** How far a box helps, and what is in it. */
  box: { n: 1, r: 5, holds: 40 },
  /** Seconds to build one, how wide it is, and how many of one person stand at once. */
  cover: { n: 2, secs: 3, wide: 3, most: 4 },
  /** Seconds on somebody until all know of them, for how long then, how far it reaches, and how far it opens. The scope of a rifle takes longer. */
  glass: { n: 0, secs: 0.5, scope: 1, shows: 10, far: 70, zoom: 14 },
};
/** Whoever goes down can be helped up for so many seconds. The computer's players wait for a medic who is that near. */
export const DOWN = { secs: 30, near: 20 };
/** Dragging somebody who is down: from how near one gets hold of them, how far behind they lie, and how much slower one walks. */
export const TOW = { r: 1.4, gap: 0.75, lose: 1.7, pace: 0.55 };
/** What somebody who went down leaves behind: for how long, from how near it is picked up, and the seconds before the end in which it blinks. */
export const PACK = { secs: 30, r: 1.6, blinks: 6 };
/** What each thing takes out of a box. */
export const COST = { magazine: 1, toss: 3, rocket: 4, boost: 3, shock: 5, cover: 5, box: 20, glass: 0 };

export interface Kit { job: Job; main: GunId; pistol: GunId; toss: TossId; gear: Gear }
export const KIT: Kit = { job: 'assault', main: 'patcher', pistol: 'tabGun', toss: 'errorNade', gear: 'armor' };
/** All of them, those of one shelf beside each other. */
export const MAINS: GunId[] = [...OLD_MAINS, 'ticker', 'bigFile', 'liveGun', 'splitGun', 'slugGun'];
export const fits = (job: Job, gun: Arm): boolean => GUNS[gun].shelf === SHELF[job];

// ---- weapons that only this game has -----------------------------------------------------------

/** The launcher, what is built into the cars, and what else somebody can fall to. */
export type Arm = GunId | 'rocket' | 'topGun' | 'autoGun' | 'cannon' | 'missile' | 'planeGun' | 'bomb' | 'ram' | 'wreck' | 'fall' | 'rubble';
const built = { slot: 1, shelf: null, price: 0, head: 1, bite: 0.8, spare: 0, run: 0, heat: 0, kick: 0, far: 60, pace: 1 } as const;
const none = { ...built, dmg: 0, cd: 0, mag: 0, reload: 0, spread: 0, noise: 'throw', tone: 1, color: '#fff' } as const;
const machine = { slot: 1, shelf: 'machine', price: 0, head: 3.4, far: 18, auto: true, run: 0.055, noise: 'rifle' } as const;
const shells = { slot: 1, shelf: 'shotguns', price: 0, run: 0.015, heat: 0, noise: 'shells', color: '#ffc48a' } as const;
export const GUNS: Record<Arm, Gun> = {
  ...OWNED,
  // Whoever hardly ever has to reload pays with a gun that climbs and scatters: good for near, and in short bursts for far.
  flooder: { ...OWNED.flooder, heat: 0.0075, kick: 0.012 },
  endless: { ...OWNED.endless, heat: 0.007, kick: 0.009 },
  ticker: { ...machine, dmg: 22, bite: 0.35, cd: 0.088, mag: 70, spare: 0, reload: 3, spread: 0.01, heat: 0.008, kick: 0.0115, pace: 0.96, tone: 1.05, color: '#ffe14d' }, // light, one walks nearly as fast
  bigFile: { ...machine, dmg: 36, bite: 0.65, cd: 0.155, mag: 60, spare: 0, reload: 4, spread: 0.006, heat: 0.012, kick: 0.022, far: 26, pace: 0.86, tone: 0.65, color: '#ffd9a0' }, // few and heavy, for far
  liveGun: { ...machine, dmg: 17, bite: 0.3, cd: 0.056, mag: 150, spare: 0, reload: 5, spread: 0.017, heat: 0.006, kick: 0.008, far: 13, pace: 0.84, tone: 1.3, color: '#ff9ad0' }, // a flood of small ones, for near
  splitGun: { ...shells, dmg: 19, head: 1.5, bite: 0, cd: 0.28, mag: 2, spare: 0, reload: 1.7, spread: 0.075, kick: 0.07, pellets: 8, far: 5, pace: 1, tone: 0.8 }, // two barrels, then it is empty
  slugGun: { ...shells, dmg: 74, head: 1.7, bite: 0.35, cd: 0.85, mag: 6, spare: 0, reload: 2.6, spread: 0.005, kick: 0.05, far: 15, pace: 0.96, tone: 1.35 }, // one lump instead of many, for further away
  rocket: { ...built, slot: 1, zoom: 34, dmg: 95, bite: 0.2, cd: 1, mag: 1, spare: 1, reload: 2.8, spread: 0.004, run: 0.05, kick: 0.05, pace: 0.9, noise: 'heavy', tone: 0.6, color: '#ffd37a' },
  topGun: { ...built, dmg: 19, cd: 0.11, mag: 60, reload: 3.2, auto: true, spread: 0.012, far: 34, noise: 'rifle', tone: 0.75, color: '#ffe0b8' },
  autoGun: { ...built, dmg: 38, cd: 0.24, mag: 16, reload: 2.6, auto: true, spread: 0.006, far: 45, noise: 'heavy', tone: 0.8, color: '#ffc48a' },
  cannon: { ...built, dmg: 115, cd: 0.5, mag: 1, reload: 2.8, spread: 0.002, noise: 'snipe', tone: 0.55, color: '#ffe14d' },
  missile: { ...built, dmg: 62, cd: 0.22, mag: 8, reload: 6, auto: true, spread: 0.014, noise: 'heavy', tone: 0.7, color: '#ffd37a' },
  planeGun: { ...built, dmg: 26, cd: 0.07, mag: 70, reload: 3.5, auto: true, spread: 0.012, far: 60, noise: 'rifle', tone: 1.2, color: '#ffe0b8' },
  bomb: { ...built, dmg: 150, cd: 0.45, mag: 3, reload: 9, spread: 0, noise: 'throw', tone: 0.6, color: '#fff' },
  ram: none, wreck: none, fall: none, rubble: none,
};
/** Those that send something that flies and bursts: how fast, how much it falls, how far it bursts, and what that does to a car that is hit and to walls. */
export const BURSTS: Partial<Record<Arm, { v: number; drop: number; r: number; car: number; wall: number }>> = {
  rocket: { v: 32, drop: 2, r: 2.6, car: 320, wall: 260 }, // two for a jeep or a plane, three for a helicopter, four for an apc, five for a tank or the base
  cannon: { v: 55, drop: 4, r: 3, car: 340, wall: 270 },
  missile: { v: 42, drop: 2, r: 2.2, car: 130, wall: 130 },
  bomb: { v: 0, drop: 12, r: 4.4, car: 430, wall: 380 },
  errorNade: { v: 0, drop: 0, r: BLAST.r, car: 110, wall: 150 },
  pinMine: { v: 0, drop: 0, r: PIN.blast, car: 430, wall: 90 },
  wreck: { v: 0, drop: 0, r: 3.2, car: 60, wall: 120 },
};
/** What a bullet does to a wall and to what lies around, as a share of what it does to a body. */
export const CHIPS = { wall: 0.03, piece: 0.1, autoWall: 0.7 };
/** One magazine more for a main gun, half of one for the large ones, none for a pistol. */
export const spareOf = (g: Arm): number => (g === 'rocket' ? 1 : GUNS[g].slot === 2 ? 0 : Math.ceil(GUNS[g].mag * (GUNS[g].shelf === 'machine' ? 0.5 : 1)));

// ---- cars, and what flies --------------------------------------------------------------------------

export const CARS = ['bike', 'jeep', 'apc', 'tank', 'heli', 'plane'] as const;
/** What there is besides those that fight: one that becomes the team's station, that station, and what brings things to it. */
export type CarKind = (typeof CARS)[number] | 'base' | 'truck' | 'station';
/** `at` is where its person sits: to the right, up and ahead of the middle. Whoever sits in the `open` can be shot, and shoots with own weapons unless there is a gun. */
export interface Seat { at: [right: number, up: number, ahead: number]; open?: boolean; guns?: Arm[]; /** Where that gun turns, how long it is and how fast it follows. */ gun?: { at: [number, number, number]; long: number; turn: number } }
export interface CarType {
  hp: number; /** Cells in a second, how soon it gets there, and how fast it turns. */ top: number; gain: number; turn: number;
  long: number; wide: number; tall: number;
  /** Share of a bullet's damage that gets through. */
  soft: number; /** Share of what bursts that gets through, all of it if there is none. */ hard?: number; /** What it does to a wall when it drives into it. */ smash: number;
  air?: 'heli' | 'plane'; seats: Seat[]; /** Seconds until there is another one, or 0 for never. */ back: number;
}
const TOP = { turn: 7 };
export const CAR: Record<CarKind, CarType> = {
  bike: { hp: 130, top: 14, gain: 1.6, turn: 3, long: 1.9, wide: 0.7, tall: 0.9, soft: 0.8, smash: 0, back: 15, seats: [{ at: [0, 0.35, 0.05], open: true }, { at: [0, 0.42, -0.6], open: true }] },
  jeep: {
    hp: 480, top: 11.5, gain: 1.2, turn: 2.2, long: 3, wide: 1.6, tall: 1.05, soft: 0.35, smash: 40, back: 25,
    seats: [{ at: [-0.38, 0.35, 0.1], open: true }, { at: [0, 0.8, -0.85], open: true, guns: ['topGun'], gun: { at: [0, 1.75, -0.6], long: 0.9, ...TOP } }, { at: [0.38, 0.35, 0.1], open: true }, { at: [0.45, 0.4, -1], open: true }],
  },
  apc: {
    hp: 1150, top: 8.5, gain: 0.9, turn: 1.6, long: 3.6, wide: 2, tall: 1.6, soft: 0.05, smash: 160, back: 40,
    seats: [{ at: [0, 0.4, 0.8], guns: ['autoGun'], gun: { at: [0, 1.85, 0.2], long: 1.3, turn: 3.4 } }, { at: [0, 0.4, -0.2], guns: ['topGun'], gun: { at: [0.5, 2.1, -0.9], long: 0.8, ...TOP } }, { at: [-0.5, 0.4, -0.6] }, { at: [0.5, 0.4, -0.6] }, { at: [-0.5, 0.4, -1.2] }, { at: [0.5, 0.4, -1.2] }],
  },
  tank: {
    hp: 1600, top: 6.2, gain: 0.8, turn: 1.4, long: 3.8, wide: 2.3, tall: 1.55, soft: 0.02, smash: 320, back: 50,
    seats: [{ at: [0, 0.4, 0.3], guns: ['cannon', 'topGun'], gun: { at: [0, 1.5, 0], long: 2.3, turn: 2.2 } }, { at: [0, 0.6, -0.4], guns: ['topGun'], gun: { at: [0.45, 2, -0.3], long: 0.8, ...TOP } }],
  },
  heli: {
    hp: 760, top: 13, gain: 1.1, turn: 2.4, long: 4, wide: 1.6, tall: 1.8, soft: 0.25, smash: 0, air: 'heli', back: 50,
    seats: [{ at: [0, 0.35, 1], guns: ['missile'], gun: { at: [0, 0.5, 0.9], long: 0.8, ...TOP } }, { at: [0, 0.2, 1.5], guns: ['topGun'], gun: { at: [0, 0.15, 1.6], long: 0.6, ...TOP } }, { at: [-0.75, 0.35, -0.1], open: true }, { at: [0.75, 0.35, -0.1], open: true }],
  },
  plane: {
    hp: 560, top: 23, gain: 0.55, turn: 1.15, long: 4.2, wide: 1.4, tall: 1.2, soft: 0.35, smash: 0, air: 'plane', back: 45,
    seats: [{ at: [0, 0.35, 0.4], guns: ['planeGun', 'bomb'], gun: { at: [0, 0.6, 1.6], long: 0.8, ...TOP } }, { at: [0, 0.35, -0.5], guns: ['topGun'], gun: { at: [0, 1.25, -0.6], long: 0.6, ...TOP } }],
  },
  base: { hp: 1500, top: 7, gain: 0.8, turn: 1.5, long: 4.2, wide: 2.1, tall: 1.9, soft: 0.04, smash: 120, back: 0, seats: [{ at: [-0.45, 0.6, 1.3] }, { at: [0.45, 0.6, 1.3] }, { at: [-0.45, 0.6, 0.3] }, { at: [0.45, 0.6, 0.3] }] },
  truck: { hp: 680, top: 9.5, gain: 1, turn: 1.8, long: 4, wide: 1.8, tall: 1.7, soft: 0.3, smash: 40, back: 40, seats: [{ at: [-0.4, 0.6, 1.2], open: true }, { at: [0.4, 0.6, 1.2], open: true }, { at: [0, 0.75, -1.5], open: true }] },
  station: { hp: 1800, top: 0, gain: 0, turn: 0, long: 3.2, wide: 3.2, tall: 3, soft: 0.03, hard: 0.3, smash: 0, back: 0, seats: [] },
};
/**
 * The share of a bullet that gets through to a car. Common guns do nothing to steel, which takes what bursts or the
 * cannon of an installer, and what flies is only hurt by machine guns, those on cars and those of a supporter.
 */
export const dents = (gun: Arm, kind: CarKind): number => {
  const { soft, air } = CAR[kind];
  if (gun === 'autoGun') return soft * (3 + (1 - soft) * 8);
  if (soft < 0.1 || (air && gun !== 'topGun' && gun !== 'planeGun' && GUNS[gun].shelf !== 'machine')) return 0;
  return soft;
};
/** How many of each a team has, by its size. Trucks and the base are there in every match. */
export const GARAGE: Record<number, Record<(typeof CARS)[number], number>> = {
  8: { bike: 1, jeep: 1, apc: 1, tank: 1, heli: 1, plane: 1 }, 16: { bike: 2, jeep: 2, apc: 1, tank: 1, heli: 1, plane: 1 },
  24: { bike: 2, jeep: 3, apc: 1, tank: 2, heli: 1, plane: 1 }, 32: { bike: 3, jeep: 3, apc: 2, tank: 2, heli: 1, plane: 2 },
};
export const TRUCKS = (size: number): number => (size > 16 ? 2 : 1);
/** The base becomes a station, and trucks bring things there. */
export const HAUL = {
  /** Seconds that putting it up, loading and unloading take, and how far from a flag of one's own the base may stand for it. */
  secs: 5, reach: 12,
  /** How far a station hands things out, what is in it at first and at most, and what a truck takes. */
  r: 6, first: 50, most: 200, load: 100,
  /** Seconds a truck waits somewhere without anybody, and that a base waits for a player before the computer takes it. */
  left: 90, wait: 20,
};
export const DRIVE = {
  /** From how far one gets in, and how long a car waits for somebody away from home. */
  near: 1.7, left: 35,
  /** Hurt for each cell in a second that somebody is run over with, and from what pace on. */
  ram: 11, from: 4,
  /** Seconds without a hit until it mends itself, and the share of its strength a second, away from home and at home. */
  calm: 12, mends: 0.012, home: 0.08,
  /** How high they fly at most, how slowly a plane can, and how fast one falls on the way down from there. */
  high: 34, stall: 11, chute: 4.2,
};

/** How far the computer's players see and shoot, through eyes and when the player looks from above and has only so much on screen. */
export const SIGHT = { eyes: 32, above: 15 };
/** What somebody hears of the others, in cells: shots, and steps. Those who duck make none. */
/** How far one sees the mark over an enemy whom no sniper has found, and over a car. */
export const MARK = { far: 15, car: 30 };
export const HEARD = { shot: 20, step: 7 };
/** How good the computer's players are. With so many of them around, each is a worse shot than in the unpacking. */
export const SKILLS = {
  easy: { react: 0.95, err: 0.12, turn: 3.5, view: 0.85 },
  normal: { react: 0.75, err: 0.09, turn: 4.5, view: 0.95 },
  hard: { react: 0.42, err: 0.055, turn: 7, view: 1.05 },
} satisfies Record<string, Skill>;
export type Level = keyof typeof SKILLS;
/** Half of what the raised camera shows from top to bottom. */
export const TALL = 10.5;
