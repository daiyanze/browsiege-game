// All numbers of "占线". Lengths are cells of the map, times are seconds. The weapons and what they
// do are those of the unpacking and come from there; only what this game does differently is here.
import { ARMOR, BLAST, BODY, BURST, FIRST, FLY, GUNS, GunId, HAMMER, LAG, MAINS, NIGHT, PIN, PISTOLS, QUIET, SMOKE, Skill, TOSSES, TossId, WHITE, isToss } from '../unpack/data';

export { ARMOR, BLAST, BODY, BURST, FIRST, FLY, GUNS, HAMMER, LAG, MAINS, NIGHT, PIN, PISTOLS, QUIET, SMOKE, TOSSES, WHITE, isToss };
export type { GunId, Skill, TossId };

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
  /** At a point of one's own, or at the start, there is a new magazine every so many seconds, and something to throw. */
  ammo: 2.5, toss: 12,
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

/** What one of these does is told in words.ts. */
export const GEAR = ['armor', 'helmet', 'night', 'tool'] as const;
export type Gear = (typeof GEAR)[number];
/** The helmet is heavy, so the plain armour keeps its worth. */
export const HEAVY = 0.95;
/** How far the tool shows pins of the others, and the seconds it takes to lift one. */
export const TOOL = { r: 6, near: 1.3, secs: 0.8 };
/** How many of a kind one carries. */
export const CARRY: Record<TossId, number> = { errorNade: 2, whitePage: 2, mosaic: 2, pinMine: 3 };
/** Pins of one person that lie around at once. */
export const PINS = 4;

export interface Kit { main: GunId; pistol: GunId; toss: TossId; gear: Gear }
export const KIT: Kit = { main: 'patcher', pistol: 'tabGun', toss: 'errorNade', gear: 'armor' };

/** How far the computer's players see and shoot, through eyes and when the player looks from above and has only so much on screen. */
export const SIGHT = { eyes: 28, above: 15 };
/** What somebody hears of the others, in cells: shots, and steps. Those who duck make none. */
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
