// Every number of the basketball game: the courts, the five positions, the 40 animals and the moves.
// Lengths are metres. x goes to the right, y towards the camera from the end line, z up.
/** Steps in a real second. */
export const HZ = 45;
/** Steps in a second of the court: bodies and the ball live a little slower than the clock, so that there is time to see and to answer. */
export const BEAT = 60;
/** One basket and half a court, or two baskets at the ends of a whole one. */
export const COURTS = { half: { half: 8.4, deep: 12.4 }, full: { half: 8.4, deep: 26.8 } } as const;
export type Ground = keyof typeof COURTS;
export const GROUNDS: Ground[] = ['half', 'full'];
export const SIZES = [2, 3, 4] as const;
export type Size = (typeof SIZES)[number];
/** Minutes of a game to choose from. */
export const LENGTHS = [2, 4, 6] as const;
/** The basket as those see it who play on it: on a whole court the other one is the same, turned round. */
export const RIM = { x: 0, y: 1.6, z: 3.05, r: 0.3, tube: 0.03 } as const;
export const BOARD = { y: 1.2, half: 0.98, low: 2.85, high: 4.0 } as const;
export const BALL_R = 0.155;
/** The three-point line: an arc round the rim and two straight ends. */
export const ARC = { r: 7.5, side: 7.35 } as const;
/** The painted place under the rim: half as wide, as deep, and the circle at its end. */
export const PAINT = { half: 2.75, deep: 6.4, r: 2 } as const;
export let MATCH = 4 * 60 * HZ;
/** Set when a mod has set the length of a game: then nobody else does. */
export let FIXED = false;
export let OVERTIME = 60 * HZ;
/** Ticks for an attack. */
export const CLOCK: Record<Ground, number> = { half: 20 * HZ, full: 24 * HZ };

export const ROLES = ['PG', 'SG', 'SF', 'PF', 'C'] as const;
export type Role = (typeof ROLES)[number];
/** From 0 to 10, shown times ten; skills can lift it above that. 5 is somebody who neither shines nor fails at it. */
export interface Stats { run: number; jump: number; power: number; three: number; middle: number; close: number; pass: number; dribble: number; steal: number; block: number; board: number; dunk: number }
const of = (run: number, jump: number, power: number, three: number, middle: number, close: number, pass: number, dribble: number, steal: number, block: number, board: number, dunk: number): Stats => ({ run, jump, power, three, middle, close, pass, dribble, steal, block, board, dunk });
const g = (role: Role, stats: Stats): { role: Role; stats: Stats } => ({ role, stats });
//                 run jump pow  3  mid near pass drib stl blk reb dnk
export const HERO_OF = {
  rabbit: g('PG', of(9, 6, 2, 7, 6, 4, 7, 9, 6, 2, 3, 3)),
  fox: g('PG', of(8, 4, 3, 7, 6, 4, 9, 8, 9, 2, 2, 1)),
  hamster: g('PG', of(9, 5, 2, 7, 6, 4, 7, 8, 7, 1, 3, 2)),
  dog: g('PG', of(10, 7, 2, 6, 6, 5, 8, 8, 8, 2, 1, 3)),
  raccoon: g('PG', of(7, 5, 4, 6, 5, 5, 7, 7, 10, 2, 3, 2)),
  duck: g('PG', of(7, 4, 4, 7, 7, 4, 9, 7, 5, 2, 3, 1)),
  wolf: g('PG', of(8, 3, 3, 6, 7, 6, 7, 10, 6, 2, 2, 2)),
  monkey: g('PG', of(7, 6, 4, 5, 6, 5, 10, 7, 8, 3, 2, 3)),
  frog: g('SG', of(7, 8, 3, 9, 7, 4, 6, 6, 7, 3, 3, 4)),
  penguin: g('SG', of(5, 4, 4, 10, 6, 3, 5, 5, 4, 2, 3, 1)),
  owl: g('SG', of(7, 6, 4, 9, 9, 3, 7, 6, 7, 4, 3, 2)),
  peacock: g('SG', of(6, 6, 4, 8, 9, 4, 6, 7, 5, 2, 2, 3)),
  chameleon: g('SG', of(7, 5, 3, 8, 7, 4, 5, 6, 9, 3, 2, 2)),
  llama: g('SG', of(6, 5, 6, 9, 7, 5, 6, 6, 5, 3, 3, 4)),
  flamingo: g('SG', of(6, 7, 2, 9, 6, 4, 5, 6, 5, 3, 2, 3)),
  cat: g('SG', of(8, 8, 3, 9, 6, 5, 6, 7, 8, 3, 2, 4)),
  badger: g('SF', of(6, 6, 6, 6, 8, 6, 5, 6, 6, 5, 5, 6)),
  kangaroo: g('SF', of(7, 9, 4, 4, 7, 7, 5, 6, 5, 5, 5, 7)),
  lion: g('SF', of(6, 7, 7, 5, 7, 8, 5, 6, 4, 5, 5, 7)),
  bat: g('SF', of(8, 8, 2, 5, 7, 6, 5, 7, 7, 5, 4, 5)),
  rooster: g('SF', of(8, 7, 4, 6, 8, 6, 6, 6, 7, 5, 4, 5)),
  shark: g('SF', of(7, 6, 6, 5, 6, 8, 4, 6, 7, 6, 4, 6)),
  opossum: g('SF', of(6, 6, 4, 7, 8, 5, 7, 6, 6, 4, 5, 4)),
  tiger: g('SF', of(7, 8, 7, 4, 6, 8, 4, 6, 5, 5, 5, 7)),
  croc: g('PF', of(5, 9, 8, 2, 6, 9, 4, 4, 4, 7, 7, 10)),
  pig: g('PF', of(6, 8, 7, 3, 7, 8, 5, 5, 4, 7, 7, 8)),
  goat: g('PF', of(6, 10, 7, 2, 5, 7, 4, 5, 4, 6, 7, 9)),
  crab: g('PF', of(6, 8, 7, 4, 7, 7, 5, 5, 8, 6, 7, 8)),
  beaver: g('PF', of(5, 7, 8, 4, 7, 7, 6, 4, 4, 7, 8, 8)),
  sloth: g('PF', of(3, 8, 7, 6, 8, 8, 6, 4, 4, 7, 7, 8)),
  hippo: g('PF', of(4, 7, 9, 6, 8, 9, 6, 5, 4, 7, 9, 9)),
  rhino: g('PF', of(5, 8, 10, 2, 5, 8, 4, 4, 4, 8, 7, 10)),
  elephant: g('C', of(4, 5, 10, 1, 4, 9, 5, 3, 3, 8, 10, 8)),
  gorilla: g('C', of(5, 7, 9, 1, 3, 9, 3, 3, 4, 10, 8, 9)),
  panda: g('C', of(4, 6, 9, 2, 6, 9, 5, 4, 3, 8, 8, 7)),
  capybara: g('C', of(5, 6, 9, 4, 6, 8, 8, 4, 4, 8, 9, 7)),
  turtle: g('C', of(4, 5, 10, 3, 6, 9, 6, 4, 4, 9, 9, 7)),
  octopus: g('C', of(4, 5, 7, 2, 5, 8, 7, 4, 8, 9, 9, 6)),
  puffer: g('C', of(5, 6, 8, 3, 6, 8, 5, 4, 4, 9, 8, 7)),
  giraffe: g('C', of(4, 4, 7, 4, 6, 8, 7, 3, 4, 9, 10, 8)),
};
export type HeroId = keyof typeof HERO_OF;
/** How tall each of them stands, in centimetres. */
export const TALL: Record<HeroId, number> = {
  rabbit: 168, fox: 178, hamster: 160, dog: 180, raccoon: 172, duck: 166, wolf: 184, monkey: 175,
  frog: 176, penguin: 180, owl: 182, peacock: 190, chameleon: 179, llama: 198, flamingo: 196, cat: 184,
  badger: 188, kangaroo: 203, lion: 201, bat: 190, rooster: 186, shark: 202, opossum: 187, tiger: 200,
  croc: 206, pig: 198, goat: 203, crab: 194, beaver: 195, sloth: 204, hippo: 196, rhino: 210,
  elephant: 216, gorilla: 212, panda: 208, capybara: 204, turtle: 202, octopus: 209, puffer: 205, giraffe: 224,
};
/** Those with the ball in their hands first, those under the hoop last. */
export const HEROES = Object.keys(HERO_OF) as HeroId[];

/** What only some positions can do. Everybody can fade away, but only some do it well. */
export const CAN: Record<Role, { through: boolean; fade: boolean; hook: boolean; float: boolean; box: boolean; dunk: boolean }> = {
  PG: { through: true, fade: false, hook: false, float: true, box: false, dunk: false },
  SG: { through: false, fade: true, hook: false, float: true, box: false, dunk: false },
  SF: { through: false, fade: true, hook: false, float: false, box: false, dunk: true },
  PF: { through: false, fade: false, hook: true, float: false, box: true, dunk: true },
  C: { through: false, fade: false, hook: true, float: false, box: true, dunk: true },
};

export let RUN = 3.6;
export const runOf = (s: Stats): number => RUN + s.run * 0.15;
/** Running flat out: how much faster that is, without and with the ball, for how many ticks somebody has the breath for it, how fast it comes back, and how much it takes to begin again after it was all gone. */
export const SPRINT = { free: 1.27, ball: 1.21, most: 150, back: 0.5, again: 50 } as const;
/** Upward speed of a jump, m/s. */
export const leapOf = (s: Stats): number => 6 + s.jump * 0.14;
export let GRAVITY = 9.8;
/** What pulls the players down. More than the ball, so that they go up high and still come down in time. */
export let FALL = 14;
/** How many times quicker than that a jump for the ball and a jump shot are over, as high as ever. */
export const QUICK = { leap: 1.72, shot: 1.13 } as const;
/** A jump for the ball or at a shot goes this much less hard than the legs could: one still sees who gets up higher, but nobody flies. */
export const SPRING = 0.82;
/** Seconds to the top of a jump for the ball. */
export const riseOf = (s: Stats): number => (leapOf(s) * SPRING) / (FALL * QUICK.leap);
/** Ticks after the ball has hit the iron or the board until paws may reach for it. */
export const RING = 9;
/** Somebody who guards closely can knock over who has the ball: every so many ticks that they touch it may happen, how likely that is between two who are equal, for each point of power between them and for each of the handle, and the least and the most. */
export const KNOCK = { every: 12, base: 0.055, power: 0.013, handle: 0.004, least: 0.004, most: 0.16 } as const;
/** How high the paws reach from the ground, standing with arms up. */
export const REACH = 2.3;
/** The same for one of them: the tall ones get a little further up. */
export const reachOf = (h: HeroId): number => REACH + (TALL[h] - 195) * 0.006;
export const BODY = 0.33;

/** Ticks of a jump shot: how long the button must be down for one, and from then on: leaving the ground, letting go, the end. */
export const SHOT = { least: 8, up: 7, go: 23, end: 46 } as const;
/** Shots off the board: between which angles, in degrees from straight in front, and from how far; layups from further round. So high they hit it, so many seconds later they are in, and that much more surely. */
export const BANK = { shot: [30, 62], near: 1.5, far: 5.2, layup: [18, 82], z: 3.52, secs: 0.3, gain: 0.03 } as const;
/** Ticks in which everything stands still when a paw hits the ball of a shot. */
export const SWAT = 5;
export const FAKE = 25;
/** Ticks of a dunk or a layup before the feet leave the ground, and how high they go. */
export const GATHER = { dunk: 13, layup: 8 } as const;
/** Ticks somebody flying at the rim holds a pass in the air before it goes down, so that the others can still get to it. */
export const HOLD = 20;
export const HIGH = { dunk: 1.5, layup: 1.05 } as const;
export const MOVES = ['dash', 'cross', 'behind', 'under', 'spin', 'back', 'hesi'] as const;
/** Moves that only a skill brings, now and then, in place of a plain one: each is called like its skill. */
export const TRICKS = ['tunnel', 'loop', 'hop', 'buffer', 'hover', 'split', 'roller', 'whirl', 'bounce', 'rewind'] as const;
export type Trick = (typeof TRICKS)[number];
export type Move = (typeof MOVES)[number] | Trick;
export const isTrick = (m: Move): m is Trick => (TRICKS as readonly string[]).includes(m);
/** Ticks for which a change of sides first goes the wrong way, so that the other one follows. */
export const LURE = 9;
/** The moves past somebody: how long, how fast compared with running, after how many ticks the next thing can follow, and how well it fools. */
export const MOVE: Record<Move, { t: number; k: number; next: number; fool: number }> = {
  dash: { t: 24, k: 1.75, next: 12, fool: 0.26 },
  cross: { t: 33, k: 1.5, next: 21, fool: 0.5 },
  behind: { t: 35, k: 1.45, next: 22, fool: 0.54 },
  under: { t: 37, k: 1.5, next: 24, fool: 0.58 },
  spin: { t: 33, k: 1.35, next: 21, fool: 0.44 },
  back: { t: 24, k: 1.35, next: 15, fool: 0.3 },
  hesi: { t: 31, k: 1.3, next: 17, fool: 0.46 },
  tunnel: { t: 38, k: 1.2, next: 30, fool: 0.62 },
  loop: { t: 44, k: 0.8, next: 36, fool: 0.6 },
  hop: { t: 42, k: 1.15, next: 34, fool: 0.62 },
  buffer: { t: 42, k: 0.7, next: 30, fool: 0.6 },
  hover: { t: 46, k: 0.75, next: 38, fool: 0.58 },
  split: { t: 40, k: 0.9, next: 32, fool: 0.6 },
  roller: { t: 44, k: 0.85, next: 36, fool: 0.6 },
  whirl: { t: 46, k: 1.05, next: 38, fool: 0.58 },
  bounce: { t: 42, k: 1, next: 34, fool: 0.6 },
  rewind: { t: 44, k: 0.85, next: 34, fool: 0.62 },
};
/** How long the pause is that has to come after a row of moves. */
export const CHAIN = { wait: 40 } as const;
export const STEAL = { hit: 6, end: 20, miss: 34, reach: 1.2 } as const;
export const DIVE = { t: 44, go: 12, speed: 6.2, reach: 0.75 } as const;
/** From where near the rim somebody on the run lays the ball up or dunks it. */
export let LAYUP = 3;
/** How often each position dunks where it could lay the ball up as well: with nobody in the way, and over somebody. */
export const SLAMS: Record<Role, [free: number, over: number, most: number]> = { PG: [0.06, 0, 0.12], SG: [0.1, 0.02, 0.18], SF: [0.28, 0.07, 0.42], PF: [0.8, 0.5, 0.94], C: [0.72, 0.4, 0.86] };
/** What somebody in each position is usually worth at the dunk: who is better than that dunks more often, who is worse less. */
export const DUNKER: Record<Role, number> = { PG: 2, SG: 3, SF: 6, PF: 9, C: 7.5 };
/** How often a skill that keeps the ball of a block really keeps it, by position. Else the ball is hit away as by anybody. */
export const GRIP: Record<Role, number> = { PG: 0.03, SG: 0.05, SF: 0.14, PF: 0.36, C: 0.36 };
/** How surely a layup and a dunk can go in at best for each position, whatever somebody is good at and takes along. */
export const FINISH: Record<Role, { layup: number; dunk: number }> = { PG: { layup: 0.8, dunk: 0.8 }, SG: { layup: 0.8, dunk: 0.84 }, SF: { layup: 0.84, dunk: 0.9 }, PF: { layup: 0.87, dunk: 0.97 }, C: { layup: 0.88, dunk: 0.94 } };
/** How quickly each position makes its moves and bursts out of them, and how many it can make in a row. */
export const HANDLE: Record<Role, { rate: number; most: number }> = { PG: { rate: 1, most: 3 }, SG: { rate: 0.94, most: 2 }, SF: { rate: 0.88, most: 2 }, PF: { rate: 0.78, most: 1 }, C: { rate: 0.7, most: 1 } };
/** Letting go of the button lets go of the ball: how many ticks around the best moment are as good, what the best moment is worth, what each tick besides costs, and how late it still goes. */
export const TIMING = { exact: 2, gain: 0.04, loss: 0.032, most: 0.45, late: 12 } as const;
/** The same for one kind of shot: after a change of paws in the air there is more room to let go. */
export const easeOf = (kind: string): { exact: number; loss: number } => (kind === 'switch' ? { exact: 4, loss: 0.018 } : TIMING);
/** Ticks from the catch in the air until somebody taps the ball back in, and how fast they rise once more. */
export const TIP = { go: 10, up: 3 } as const;
/** Ticks for which a push to the side counts as part of a row of them. */
export const FLICK = 24;
/** For how many ticks a tap on the shoot button waits for the ball to come, and when such a shot lets go by itself, after the best moment. */
export const READY = { wait: 75, go: 3 };
export const dunkFrom = (s: Stats): number => 0.8 + s.jump * 0.09 + s.dunk * 0.09;

/** For a mod, before anything has begun. */
export function tune(t: { time?: number; extra?: number; clock?: number; pace?: number; gravity?: number; layup?: number }): void {
  if (t.time !== undefined) { MATCH = Math.round(t.time * HZ); FIXED = true; }
  if (t.extra !== undefined) OVERTIME = Math.round(t.extra * HZ);
  if (t.clock !== undefined) CLOCK.half = CLOCK.full = Math.round(t.clock * HZ);
  RUN = t.pace ?? RUN; if (t.gravity !== undefined) { FALL *= t.gravity / GRAVITY; GRAVITY = t.gravity; } LAYUP = t.layup ?? LAYUP;
}
