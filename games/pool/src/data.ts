// The numbers of the billiards game: the tables, the balls, how they roll, and the three levels.
// Everything here is in metres, seconds and radians. x runs along the table, y across it, both from its middle.

export type Kind = 'nine' | 'eight' | 'snooker';
export const KINDS: Kind[] = ['nine', 'eight', 'snooker'];

export interface TableData {
  /** Inside of the cushions. */
  w: number; h: number;
  /** The radius of a ball. */
  r: number;
  /** Corner and side pockets. `gap` is the narrowest place between the jaws, `round` how round they are, `turn` how far they turn away from the cushion, `hole` the radius of the hole and `back` how far behind the corner of the cloth it is. */
  corner: { gap: number; round: number; turn: number; hole: number; back: number };
  side: { gap: number; round: number; turn: number; hole: number; back: number };
  /** The line behind which one breaks. */
  line: number;
  /** Speed of the hardest shot. */
  most: number;
}
const deg = Math.PI / 180;
export const TABLES: Record<Kind, TableData> = {
  nine: { w: 2.54, h: 1.27, r: 0.028575, corner: { gap: 0.1155, round: 0, turn: 38 * deg, hole: 0.062, back: 0.036 }, side: { gap: 0.128, round: 0, turn: 76 * deg, hole: 0.064, back: 0.068 }, line: -0.635, most: 7 },
  // The book of rules says nothing about its pockets. These are narrow and round, as on the real ones.
  eight: { w: 2.54, h: 1.27, r: 0.028575, corner: { gap: 0.086, round: 0.045, turn: 45 * deg, hole: 0.052, back: 0.03 }, side: { gap: 0.092, round: 0.036, turn: 84 * deg, hole: 0.052, back: 0.06 }, line: -0.635, most: 7 },
  snooker: { w: 3.569, h: 1.778, r: 0.02625, corner: { gap: 0.085, round: 0.05, turn: 45 * deg, hole: 0.05, back: 0.03 }, side: { gap: 0.093, round: 0.04, turn: 84 * deg, hole: 0.05, back: 0.06 }, line: -1.7845 + 0.737, most: 6.2 },
};
/** The half circle of a snooker table. */
export const D = 0.292;
/** From the middle of the top cushion to the black. */
export const BLACK = 0.324;

/** How thick the cushions are, up to the wood. */
export const RUBBER = 0.05;

// ---- how balls behave. From published measurements (see the README), then set by feel. ----------------
export const G = 9.81;
export let SLIDE = 0.2;
export let ROLL = 0.0105;
/** How fast side spin dies away on the cloth, in radians per second, per second. */
export let TWIRL = 11;
export let BOUNCE = 0.95;
/** Friction between two balls. */
export let GRIP = 0.055;
export const CUSHION = { bounce: 0.8, loss: 0.03, least: 0.5, grip: 0.18, high: 0.2 };
/** The rubber in the pockets is thin and lies on wood: much less comes back. */
export const JAW = { bounce: 0.5, loss: 0.04, least: 0.32, grip: 0.3, high: 0.2 };
/** The furthest from its middle that a ball can be struck, as a share of its radius. */
export const TIP = 0.5;

/** The steepest that the back of the cue can be raised, in radians. */
export const STEEP = 60 * deg;

/** What a colour in snooker is worth is its place in here and two more. */
export const COLOURS = ['yellow', 'green', 'brown', 'blue', 'pink', 'black'] as const;

export interface Level {
  /** How far off the aim is, in radians, and the force, as a share. */
  aim: number; force: number;
  /** How many shots are tried in the mind, and whether the next one and the safe ones count. */
  tries: number; plans: number; safe: boolean;
}
export const LEVELS: Level[] = [
  { aim: 0.016, force: 0.12, tries: 8, plans: 0, safe: false },
  { aim: 0.0055, force: 0.06, tries: 20, plans: 0.5, safe: false },
  { aim: 0.0016, force: 0.025, tries: 44, plans: 1, safe: true },
];
/** Frames to win. */
export const RACES: Record<Kind, number[]> = { nine: [1, 3, 5, 7], eight: [1, 3, 5, 7], snooker: [1, 2, 3] };

/** For a mod, before anything has begun. */
export function tune(t: { slide?: number; roll?: number; twirl?: number; bounce?: number; grip?: number }): void { SLIDE = t.slide ?? SLIDE; ROLL = t.roll ?? ROLL; TWIRL = t.twirl ?? TWIRL; BOUNCE = t.bounce ?? BOUNCE; GRIP = t.grip ?? GRIP; }
