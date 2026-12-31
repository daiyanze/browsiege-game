// The numbers and the maps of the bubbles. Everything one tunes is here.
import { CAST, type HeroId } from '../../../shared/content/cast';

/** Steps a second. */
export const HZ = 60;
export const COLS = 15;
export const ROWS = 11;

export let FUSE = 2.5;
/** Seconds the messages stay in the air. */
export let FLAME = 0.4;
/** Seconds one hangs before it is over, and is safe after having been helped. */
export let HANG = 5;
export let SAFE = 1.5;
export const MUTE = 3;
/** A bubble that waits for its sender goes by itself after so long. */
export const HELD = 8;
/** Fields a second: walking, each step of speed, a bubble that was pushed, a scroll bar. */
export let WALK = 3.7;
export let FASTER = 0.42;
export let SLIDE = 9;
export const BELT = 1.5;
/** How near somebody has to come to help or to finish. */
export const TOUCH = 0.72;

export const MOST = { more: 6, far: 7, fast: 4 };
/** Seconds of a round before the page closes from its edges, and between two fields that do. */
export let ROUND = 150;
export let CLOSE = 0.13;
export const WARN = 1.2;
export let WINS = 2;
export const ROUNDS = 7;

/** Fetching attachments. */
export const HAUL = { goal: 5, slow: 0.62, pull: 1.5, back: 5, time: 240, gift: 9 };

export const ITEMS = ['more', 'far', 'fast', 'push', 'redo', 'mute', 'timer'] as const;
export type Item = (typeof ITEMS)[number];
/** Those one carries, one at a time, and uses with a button. */
export type Tool = 'redo' | 'mute' | 'timer';
export const isTool = (i: Item): i is Tool => i === 'redo' || i === 'mute' || i === 'timer';
/** Out of a hundred. */
export const ODDS: Record<Item, number> = { more: 27, far: 24, fast: 21, push: 7, redo: 7, mute: 7, timer: 7 };

export type Mode = 'clear' | 'haul';
/** Four against four, two against two, everybody for themselves. */
export type Sides = 'four' | 'two' | 'solo';
export const SIDES: Sides[] = ['four', 'two', 'solo'];
export const LEVELS = ['easy', 'normal', 'hard'] as const;
/** The level of those on the player's side. The one that is chosen is for the others, or both sides would get better together. */
export const MATE = 1;

/** What everybody begins with. Who one is makes no difference. */
export const BASE = { more: 1, far: 2, fast: 0 };
/**
 * What one may take along into every round, '' for nothing, and then the others have nothing either. The first four add to
 * what one is, the others are used with the button for tools and come back after some seconds.
 */
export type Trick = 'undo' | 'step' | 'popup' | 'ghost' | 'direct' | 'jump';
export type Skill = Exclude<Item, 'timer'> | Trick | '';
export const SKILLS: Skill[] = ['', 'more', 'far', 'fast', 'push', 'redo', 'mute', 'undo', 'step', 'popup', 'ghost', 'direct', 'jump'];
/** How much of it, for those that add up. */
export const EXTRA = { more: 2, far: 3, fast: 0.6 };
/** Seconds until it can be used again. */
export const COOL: Partial<Record<Skill, number>> = { redo: 100, mute: 30, undo: 5, step: 22, popup: 10, ghost: 14, direct: 9, jump: 14 };
/** Seconds from the start of a round until it can be used at all. What saves one for certain is worth too much right away. */
export const FIRST: Partial<Record<Skill, number>> = { redo: 60, mute: 40 };
/** How long "mute" lasts as a skill, one cannot be seen and a pop-up stands, in seconds, how far back one steps, and how much further a direct message flies. */
export const QUIET = 1.2, GHOST = 3.5, POPS = 4, BACK = 3, DIRECT = 3;
/** Alone, "refresh" would be a second life, because nobody else can help. */
export const mayTake = (k: Skill, solo: boolean): boolean => !(solo && k === 'redo');
export { CAST, type HeroId };

/** What is on a field. */
export const FLOOR = 0, WALL = 1, BOX = 2, CARD = 3, AD = 4, PHOTO = 5, TORN = 6, FOLD = 7, RIGHT = 8, LEFT = 9, LINK1 = 10, LINK2 = 11, SHUT = 12, HOME1 = 13, HOME2 = 14, POP = 15;
export const soft = (v: number): boolean => (v >= BOX && v <= TORN) || v === POP;
export const hard = (v: number): boolean => v === WALL || v === SHUT;

/**
 * The left half with the middle column, the right half is its mirror. A is where the left team begins, L its folder,
 * # a wall, b c a things that come apart, p a picture that takes two messages, ~ folded text to hide in,
 * > a scroll bar that carries one along, 1 and 2 links to the same sign on the other side.
 */
export interface Plan { id: 'comments' | 'footer' | 'album' | 'header'; look: number; drop: number; rows: string[] }
export const PLANS: Plan[] = [
  { id: 'comments', look: 2, drop: 0.45, rows: [
    'A..bcb.b',
    '.#b#.#b#',
    '..cb.bc.',
    'A.#.##.b',
    '.b.b.~~a',
    'L>>>.~#.',
    '.b.c.~~a',
    'A.#.##.b',
    '..cb.bc.',
    '.#b#.#c#',
    'A..cbb.b',
  ] },
  { id: 'footer', look: 0, drop: 0.45, rows: [
    'A..b1#.c',
    '.#.#.#b.',
    '..bcb.b#',
    'A#b#.#..',
    '..c.bb.#',
    'L.b#c.b.',
    '..b.cb.#',
    'A#c#.#..',
    '..bbb.c#',
    '.#.#.#b.',
    'A..c2#.b',
  ] },
  { id: 'album', look: 1, drop: 0.55, rows: [
    'A..pb.b.',
    '..#..#.p',
    '.b.pb.p.',
    'A.b#..#b',
    '.#.b.p..',
    'L.p..#pp',
    '.#.b.p..',
    'A.b#..#c',
    '.c.pb.p.',
    '..#..#.p',
    'A..pc.b.',
  ] },
  { id: 'header', look: 3, drop: 0.7, rows: [
    'A..b..c.',
    '.#...#.b',
    '...b....',
    'A.#..b.#',
    '..b.#...',
    'L....b.b',
    '..b.#...',
    'A.#..c.#',
    '...c....',
    '.#...#.b',
    'A..b..c.',
  ] },
];
const SIGNS: Record<string, number> = { '.': FLOOR, A: FLOOR, '#': WALL, b: BOX, c: CARD, a: AD, p: PHOTO, '~': FOLD, '>': RIGHT, L: HOME1, 1: LINK1, 2: LINK2 };
/** The fields of a map and where people begin, first those of the left team. */
export function lay(plan: Plan): { grid: number[]; starts: number[][] } {
  const grid = new Array<number>(COLS * ROWS).fill(FLOOR);
  const starts: number[][] = [[], []];
  plan.rows.forEach((row, r) => [...row].forEach((sign, c) => {
    const v = SIGNS[sign], m = r * COLS + COLS - 1 - c;
    grid[m] = v === RIGHT ? LEFT : v === HOME1 ? HOME2 : v;
    grid[r * COLS + c] = v;
    if (sign === 'A') { starts[0].push(r * COLS + c); starts[1].push(m); }
  }));
  return { grid, starts };
}
/** The order in which the page closes: round and round, towards the middle. */
export const SPIRAL: number[] = (() => {
  const out: number[] = [];
  let [l, t, r, b] = [0, 0, COLS - 1, ROWS - 1];
  while (l <= r && t <= b) {
    for (let c = l; c <= r; c++) out.push(t * COLS + c);
    for (let y = t + 1; y <= b; y++) out.push(y * COLS + r);
    if (b > t) for (let c = r - 1; c >= l; c--) out.push(b * COLS + c);
    if (r > l) for (let y = b - 1; y > t; y--) out.push(y * COLS + l);
    l++; t++; r--; b--;
  }
  return out;
})();

/** For a mod, before anything has begun. */
export function tune(t: { fuse?: number; flame?: number; hang?: number; safe?: number; walk?: number; faster?: number; slide?: number; time?: number; close?: number; wins?: number }): void { FUSE = t.fuse ?? FUSE; FLAME = t.flame ?? FLAME; HANG = t.hang ?? HANG; SAFE = t.safe ?? SAFE; WALK = t.walk ?? WALK; FASTER = t.faster ?? FASTER; SLIDE = t.slide ?? SLIDE; ROUND = t.time ?? ROUND; CLOSE = t.close ?? CLOSE; WINS = t.wins ?? WINS; }
