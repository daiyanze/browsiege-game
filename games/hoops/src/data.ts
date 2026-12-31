// Every number of the basketball game: the court, the five positions, the ten animals and the moves.
// Lengths are metres. x goes to the right, y towards the camera from the end line, z up.
export const HZ = 60;
export const COURT = { half: 7.5, deep: 11 } as const;
export const RIM = { x: 0, y: 1.6, z: 3.05, r: 0.34, tube: 0.03 } as const;
export const BOARD = { y: 1.2, half: 1.05, low: 2.8, high: 4.15 } as const;
export const BALL_R = 0.2;
/** The three-point line: an arc round the rim and two straight ends. */
export const ARC = { r: 6.75, side: 6.6 } as const;
export let MATCH = 5 * 60 * HZ;
export let OVERTIME = 60 * HZ;
export let SHOT_CLOCK = 20 * HZ;

export const HEROES = ['rabbit', 'fox', 'frog', 'penguin', 'badger', 'kangaroo', 'croc', 'pig', 'elephant', 'gorilla'] as const;
export type HeroId = (typeof HEROES)[number];
export const ROLES = ['PG', 'SG', 'SF', 'PF', 'C'] as const;
export type Role = (typeof ROLES)[number];

/** From 0 to 10. 5 is somebody who neither shines nor fails at it. */
export interface Stats { run: number; jump: number; power: number; three: number; middle: number; close: number; pass: number; dribble: number; steal: number; block: number; board: number }
const of = (run: number, jump: number, power: number, three: number, middle: number, close: number, pass: number, dribble: number, steal: number, block: number, board: number): Stats => ({ run, jump, power, three, middle, close, pass, dribble, steal, block, board });
//                    run jump pow  3  mid near pass drib stl blk reb
export const HERO_OF: Record<HeroId, { role: Role; stats: Stats }> = {
  rabbit: { role: 'PG', stats: of(9, 5, 2, 6, 5, 4, 8, 9, 7, 2, 2) },
  fox: { role: 'PG', stats: of(8, 4, 3, 6, 6, 3, 9, 8, 9, 2, 2) },
  frog: { role: 'SG', stats: of(7, 7, 3, 8, 6, 4, 5, 7, 7, 3, 3) },
  penguin: { role: 'SG', stats: of(7, 4, 4, 9, 7, 3, 6, 7, 6, 2, 3) },
  badger: { role: 'SF', stats: of(6, 6, 6, 6, 8, 6, 5, 6, 6, 5, 5) },
  kangaroo: { role: 'SF', stats: of(7, 8, 4, 5, 8, 7, 5, 6, 5, 5, 5) },
  croc: { role: 'PF', stats: of(5, 7, 8, 2, 6, 9, 4, 4, 4, 7, 8) },
  pig: { role: 'PF', stats: of(6, 6, 7, 3, 7, 8, 5, 5, 4, 6, 7) },
  elephant: { role: 'C', stats: of(4, 6, 10, 1, 4, 9, 5, 3, 3, 8, 10) },
  gorilla: { role: 'C', stats: of(4, 7, 9, 1, 3, 9, 3, 3, 4, 10, 8) },
};

/** What only some positions can do. */
export const CAN: Record<Role, { through: boolean; fade: boolean; hook: boolean; box: boolean; dunk: boolean }> = {
  PG: { through: true, fade: false, hook: false, box: false, dunk: false },
  SG: { through: false, fade: true, hook: false, box: false, dunk: false },
  SF: { through: false, fade: true, hook: false, box: false, dunk: true },
  PF: { through: false, fade: false, hook: true, box: true, dunk: true },
  C: { through: false, fade: false, hook: true, box: true, dunk: true },
};

export let RUN = 4.1;
export const runOf = (s: Stats): number => RUN + s.run * 0.17;
/** Upward speed of a jump, m/s. */
export const leapOf = (s: Stats): number => 4.3 + s.jump * 0.13;
export let GRAVITY = 9.8;
/** How high the paws reach from the ground, standing with arms up. */
export const REACH = 2.45;
export const BODY = 0.42;

/** Ticks of a jump shot: how long the button must be down for one, and from then on: leaving the ground, letting go, the end. */
export const SHOT = { least: 9, up: 6, go: 19, end: 38 } as const;
export const FAKE = 20;
export const DRIVE = { t: 22, k: 1.75, wait: 46 } as const;
export const STEAL = { hit: 7, end: 22, miss: 34, reach: 1.35 } as const;
/** From where near the rim somebody on the run lays the ball up or dunks it. */
export let LAYUP = 3.1;
export const dunkFrom = (s: Stats): number => 0.9 + s.jump * 0.11 + s.close * 0.06;

/** For a mod, before anything has begun. */
export function tune(t: { time?: number; extra?: number; clock?: number; pace?: number; gravity?: number; layup?: number }): void { MATCH = (t.time === undefined ? MATCH : Math.round(t.time * HZ)); OVERTIME = (t.extra === undefined ? OVERTIME : Math.round(t.extra * HZ)); SHOT_CLOCK = (t.clock === undefined ? SHOT_CLOCK : Math.round(t.clock * HZ)); RUN = t.pace ?? RUN; GRAVITY = t.gravity ?? GRAVITY; LAYUP = t.layup ?? LAYUP; }
