// Every number of the climb. Lengths are world units, about a CSS pixel on a desktop; times are seconds.
export const HZ = 60;
/** How wide the tower is, and how high each floor. */
export const W = 900;
export const FLOOR = 300;
/** Room above the top and below the start. */
export const HEAD = 420;
export const FOOT = 170;
/** Every so many floors there is one without a gap, which ends every fall. */
export const REST = 5;

export const MOVE = {
  run: 310, ground: 3400, air: 2300,
  gravity: 2600, fastest: 1150,
  /** The first jump and the one in the air: 156 and 123 high, so a whole floor is just out of reach. */
  jump: 900, again: 800,
  climb: 185, slide: 300,
  /** From an "expand" button: a bit more than a floor and a half. */
  spring: 1560,
  /** A jump still counts this long after the edge, or this long before landing. */
  late: 0.08, early: 0.11,
} as const;
/** Half a body, and how high it is. */
export const BODY = { half: 17, tall: 66 } as const;
export const STOMP = { up: 1010, stun: 0.5, safe: 4, atStart: 3 } as const;
export const CRUMBLE = { hold: 1, gone: 3 } as const;
/** Popups that fall, from this floor on. */
export const DROP = { from: 16, every: 2.1, warn: 1, speed: 560, half: 48, tall: 70, stun: 0.6, above: 820 } as const;
/** Floors before this one have plain ground, ground that crumbles and things to climb. Nothing else. */
export const MOVING_FROM = 11;

export const RACERS = { least: 2, most: 24 } as const;
export const HEIGHTS = [10, 20, 30, 50] as const;
/** What everybody else has left once the first one is up. */
export let LIMIT = 10;
/** For a mod, before anything has begun. */
export const tune = (t: { limit?: number }): void => { LIMIT = t.limit ?? LIMIT; };
/** From the least to the most able of the computer's animals. They run and jump exactly like the player. */
export const LEVELS = [[0, 0.25], [0.3, 0.65], [0.75, 1], [0, 1]] as const;

export type Look = 'card' | 'button' | 'picture' | 'rest';
export type Kind = 'plain' | 'crumble' | 'slide' | 'lift';
/** A piece of a floor: kind, left edge, width, how far above the floor. `spring` is where on it the button is. */
export interface Part { kind: Kind; x: number; w: number; h: number; by?: number; secs?: number; spring?: number }
/** Something to climb: where, from how far above the floor, to which height. It always ends at a piece. */
export interface Line { x: number; from: number; to: number }
export interface Plan { hard: boolean; parts: Part[]; lines: Line[] }

const p = (x: number, w: number, h: number, spring?: number): Part => ({ kind: 'plain', x, w, h, spring });
const c = (x: number, w: number, h: number): Part => ({ kind: 'crumble', x, w, h });
const slide = (x: number, w: number, h: number, by: number, secs: number): Part => ({ kind: 'slide', x, w, h, by, secs });
const lift = (x: number, w: number, h: number, by: number, secs: number): Part => ({ kind: 'lift', x, w, h, by, secs });
const l = (x: number, from: number, to: number): Line => ({ x, from, to });
const easy = (parts: Part[], ...lines: Line[]): Plan => ({ hard: false, parts, lines });
const hard = (parts: Part[], ...lines: Line[]): Plan => ({ hard: true, parts, lines });

/**
 * The floors, made by hand and seen from the floor below. Whatever is 300 high is where the next one
 * begins. Each may also come mirrored. `games/climb/test.mjs` checks that any can follow any other.
 */
export const PLANS: Plan[] = [
  // Steps to the right, with a scrollbar on the left for those who like it safe.
  easy([p(40, 230, 110), p(360, 190, 205), p(640, 220, 300), p(70, 200, 300)], l(170, 125, 300)),
  // Two ladders of buttons around a chain of links.
  easy([p(60, 170, 150), p(670, 170, 150), p(330, 240, 300), p(30, 150, 300)], l(450, 40, 300)),
  // The short way crumbles.
  easy([c(370, 160, 150), p(60, 200, 120), p(650, 200, 120), p(250, 180, 300), p(560, 220, 300)], l(700, 135, 300)),
  // A long card, then a choice.
  easy([p(150, 330, 130), c(610, 130, 190), p(700, 170, 300), p(200, 220, 300)], l(300, 145, 300)),
  // Zigzag.
  easy([p(520, 260, 105), p(170, 220, 200), p(480, 200, 300), c(70, 160, 300)], l(590, 120, 300)),
  // Two scrollbars, and buttons in the middle.
  easy([p(350, 200, 155), p(60, 200, 300), p(640, 200, 300)], l(140, 30, 300), l(760, 30, 300)),
  // Crumbling stairs beside a network cable.
  easy([c(110, 130, 110), c(290, 130, 205), p(420, 240, 300), p(690, 160, 130), p(720, 150, 300)], l(790, 145, 300)),
  // A roof on the left, open on the right.
  easy([p(60, 380, 160), p(620, 180, 120), p(120, 200, 300), p(560, 200, 300)], l(660, 135, 300)),
  // Narrow buttons with a chain next to them.
  easy([p(250, 110, 110), p(540, 110, 110), p(395, 110, 210), p(180, 170, 300), p(550, 170, 300)], l(230, 60, 300)),
  // The middle is gone.
  easy([p(30, 190, 140), p(680, 190, 140), p(60, 210, 300), p(630, 210, 300), c(370, 160, 230)], l(120, 155, 300), l(780, 155, 300)),

  // A picture that slides to and fro.
  hard([slide(360, 180, 150, 210, 4.4), p(60, 200, 300), p(620, 220, 300)], l(130, 40, 300)),
  // One that goes up and down.
  hard([lift(380, 150, 150, 85, 3.6), p(90, 160, 130), p(130, 200, 300), p(600, 220, 300)], l(180, 145, 300)),
  // "Expand": straight past the next floor for whoever steers well.
  hard([p(560, 220, 60, 670), p(120, 210, 130), p(330, 190, 300), p(620, 180, 300)], l(400, 90, 300)),
  // Two that slide past each other.
  hard([slide(200, 150, 120, 140, 3.8), slide(550, 150, 210, 140, 4.6), p(90, 180, 300), p(640, 190, 300)], l(780, 40, 300)),
  // Everything crumbles but the cable.
  hard([c(130, 130, 120), c(390, 120, 200), c(640, 130, 120), p(280, 200, 300), p(700, 160, 300)], l(810, 135, 300)),
  // A spring in a corner.
  hard([p(40, 170, 90, 110), p(420, 190, 150), p(230, 170, 300), p(620, 190, 300)], l(690, 60, 300)),
  // A lift in a narrow place.
  hard([lift(130, 130, 140, 90, 4), c(400, 130, 160), p(660, 160, 120), p(270, 190, 300), p(640, 190, 300)], l(740, 135, 300)),
  // Wide gaps.
  hard([p(390, 120, 140), p(50, 140, 200), p(710, 140, 200), p(200, 160, 300), p(560, 160, 300)], l(610, 60, 300)),
  // A slow slide over the whole width.
  hard([slide(360, 210, 170, 300, 6), p(330, 240, 300), p(20, 160, 300)], l(80, 40, 300)),
  // A spring on ground that others wait for.
  hard([p(330, 240, 70, 450), c(80, 140, 180), c(680, 140, 180), p(130, 190, 300), p(590, 190, 300)], l(170, 195, 300)),
];
