// Every number of the pinball tables. Lengths: a table is 100 wide, the ball 4.6 across. Seconds and lengths a second.
export const HZ = 60;
/** The ball is moved this often in one step, so that it never gets through a wall. */
export const SUB = 8;
export const WIDE = 100;
export const TABLES = ['home', 'servers', 'spam', 'firewall', 'router', 'split', 'loading', 'scroll', 'feed', 'chat'] as const;
export type TableId = (typeof TABLES)[number];
export const LEVELS = ['easy', 'normal', 'hard'] as const;
export type Level = (typeof LEVELS)[number];

export let R = 2.3;
/** How bouncy a wall, a pin and the rubber of a flipper are, and the fastest a ball may get. */
export const SPRING = { wall: 0.42, pin: 0.62, flip: 0.3, target: 0.5 };
export const TOP_SPEED = 420;
/** Balls in a game, seconds in which a lost ball comes back, and how much the table leans. */
export const HARD: Record<Level, { balls: number; save: number; pull: number }> = {
  easy: { balls: 4, save: 14, pull: 112 }, normal: { balls: 3, save: 9, pull: 130 }, hard: { balls: 3, save: 4, pull: 152 },
};
/** A flipper: how fast it goes up and comes down, in radians a second, and how far down it rests and up it goes. */
export const FLIP = { up: 17, back: 11, rest: 0.47, high: 0.52 };
export const PLUNGE = { least: 120, most: 335, secs: 0.9 };
export const KICK = { bump: 175, sling: 165, core: 190, out: 235, post: 150 };
/** A push: how much it moves the balls, how soon the table has forgotten it, and how many at once are too many. */
export const PUSH = { side: 42, up: 48, calm: 0.45, most: 3 };
/** Magnets pull for `on` of every `every` seconds. */
export const PULL = { force: 900, every: 4.2, on: 1.7 };
export const RING = { turn: 0.9 };
/** A beast: hits until its mouth opens, seconds it stays open, seconds it chews. */
export const BEAST = { hits: 3, open: 14, chew: 1.1 };
/** A cannon: how fast it sweeps, how fast it shoots, and when it goes off by itself. */
export const GUN = { sweep: 2.4, shot: 300, waits: 2.8 };
/** A turning plate: radians a second, how well it grips, and seconds until it turns the other way. */
export const DISC = { turn: 10, grip: 3.2, every: 7 };
/** Paddles go round by themselves, radians a second. Belts push, and turn the other way after some seconds. */
export const ARM = { turn: 3.2, kick: 60 }, BELT = { push: 210, every: 5 };
/** Seconds the post between the flippers stays up, and until another arrow is lit. */
export const POST = 15, ARROW = 12;

/** What everything is worth. */
export const WORTH = {
  bump: 100, sling: 30, peg: 20, target: 200, bank: 1500, lane: 150, lanes: 1000, ramp: 1200, hole: 800, spin: 50, core: 500, brick: 200,
  wall: 4000, port: 600, cross: 500, magnet: 300, lock: 1500, multi: 5000, up: 1000,
  beast: 400, eat: 3000, cannon: 700, captive: 600, disc: 80, mover: 400, kick: 500, guard: 1000, jackpot: 2500, deck: 1500, arm: 60, task: 5000, clear: 25000,
};
export type Tag = Exclude<keyof typeof WORTH, 'task' | 'clear'>;
/** All lights of a row lit: everything counts once more, up to this. */
export let MOST = 5;
/** Seconds until targets that went down come up again, and until a broken wall stands again. */
export const AGAIN = { bank: 2, wall: 25 };
export const HOLD = 0.7;

/** What a mod may change that is no table. */
export function tune(m: { size?: number; most?: number }): void { if (m.size) R = m.size; if (m.most) MOST = m.most; }
