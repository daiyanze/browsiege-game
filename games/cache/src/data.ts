// What the cache is made of: the board, what each animal can do, and the levels. Numbers only, no page.
import { CAST, type HeroId } from '../../../shared/content/cast';
import type { SpecialFoe } from '../../../shared/content/bigfoes';

export const W = 7, H = 8, N = W * H, HZ = 60;
/** Six colours: like, favourite, chip, message, gem, pointer. */
export const COLOURS = 6;
/** A cell is a number: the colour in the lowest three bits, then what is special about it, then whether it is locked. */
export const ALL = 6, FILE = 7, ROW = 8, COL = 16, POP = 24, LOCK = 32, EMPTY = -1, WALL = -2;
export const kind = (c: number): number => (c < 0 ? c : c & 7);
export const special = (c: number): number => (c < 0 ? 0 : c & 24);
export const locked = (c: number): boolean => c >= 0 && (c & LOCK) > 0;
/** The colour by which it goes together with others, or -1. */
export const colour = (c: number): number => (c < 0 || c & LOCK || (c & 7) >= COLOURS ? -1 : c & 7);
export const movable = (c: number): boolean => c >= 0 && !(c & LOCK);

export const MODES = ['level', 'duel', 'rush', 'calm'] as const;
export type Mode = (typeof MODES)[number];
export const EFFORT = ['easy', 'normal', 'hard'] as const;

export const SKILLS = ['trade', 'smash', 'eat', 'lift', 'paint', 'lines', 'rest', 'hop'] as const;
export type Skill = (typeof SKILLS)[number];
/** How many cells one points at for it. */
export const AIMS: Record<Skill, 0 | 1 | 2> = { trade: 2, smash: 1, eat: 1, lift: 1, paint: 1, lines: 0, rest: 0, hop: 0 };
/** How many stones one has to clear before it can be used: against others, and alone, where other things count. */
export const NEED: Record<Skill, number> = { trade: 23, smash: 16, eat: 36, lift: 20, paint: 90, lines: 62, rest: 32, hop: 27 };
export const ALONE: Record<Skill, number> = { trade: 25, smash: 22, eat: 30, lift: 29, paint: 52, lines: 44, rest: 22, hop: 31 };
export const need = (k: Skill, mode: Mode): number => (mode === 'duel' ? NEED : ALONE)[k];
const TEAMS: Record<Skill, HeroId[]> = {
  trade: ['fox', 'raccoon', 'opossum', 'penguin', 'crab'],
  smash: ['badger', 'gorilla', 'goat', 'rooster', 'kangaroo'],
  eat: ['hamster', 'pig', 'croc', 'shark', 'lemur'],
  lift: ['elephant', 'flamingo', 'squirrel', 'bat'],
  paint: ['chameleon', 'peacock', 'puffer', 'llama'],
  lines: ['octopus', 'otter', 'beaver', 'lion'],
  rest: ['sloth', 'armadillo', 'turtle', 'capybara', 'panda'],
  hop: ['frog', 'rabbit', 'duck', 'owl'],
};
export const skillOf = (h: HeroId): Skill => SKILLS.find((k) => TEAMS[k].includes(h)) ?? 'smash';
/** In the order of what they can do, so that those who share something stand together. */
export const HEROES: HeroId[] = SKILLS.flatMap((k) => TEAMS[k]).filter((h) => CAST.includes(h));

/** Ticks: two stones change places, stones burst, one row of falling, everything is laid out anew. */
export const TICKS = { swap: 9, burst: 15, fall: 3, mix: 32 };
export const POINTS = { stone: 10, step: 150, file: 300 };
/** Seconds. */
export const TIME = { duel: 120, rush: 90 };
export const REST = { steps: 2, secs: 5, freeze: 4, stones: 8 };
/** What sends rows to somebody else: so much power for each row, no more than so many at once, and how long they are on their way. */
export const PRESS = { power: 2, most: 3, secs: 2.2 };
/** How the computer plays: seconds to think, and how often it takes the best it sees. */
export const BOTS = [{ secs: 2.9, best: 0.25 }, { secs: 1.6, best: 0.6 }, { secs: 0.85, best: 0.92 }];

/** What a foe does each time its turn comes: how many cells, and after how many moves. */
export interface Foe { kind: SpecialFoe; hp: number; act: 'lock' | 'dust'; n: number; every: number }
export interface Level {
  steps: number;
  /** How many of each colour: like, favourite, chip, message, gem, pointer. */
  want?: number[];
  /** `.` a stone, `#` a wall, `d` dust, `D` thick dust, `L` a locked stone, `F` a download. */
  map?: string[];
  foe?: Foe;
}
export const LEVELS: Level[] = [
  { steps: 34, want: [34, 0, 0, 0, 0, 0] },
  { steps: 32, want: [0, 28, 0, 28, 0, 0] },
  { steps: 31, map: ['.......', '.......', '.......', '.......', '.......', '.......', 'ddddddd', 'ddddddd'] },
  { steps: 26, want: [0, 0, 31, 0, 0, 0], map: ['.......', '.......', '.......', 'L.L.L.L', '.......', 'L.L.L.L', '.......', '.......'] },
  { steps: 24, foe: { kind: 'fakeClose', hp: 140, act: 'lock', n: 1, every: 4 } },
  { steps: 27, map: ['..F.F..', '.......', '.......', '.......', '.......', '.......', '.......', '.......'] },
  { steps: 29, want: [28, 0, 0, 0, 28, 0], map: ['#.....#', '.......', '.......', '.......', '.......', '.......', '#.....#', '##...##'] },
  { steps: 22, map: ['.......', '.......', '..ddd..', '.dDDDd.', '.dDDDd.', '..ddd..', '.......', '.......'] },
  { steps: 38, want: [0, 0, 0, 0, 0, 28], map: ['.F...F.', '.......', '.......', '.L...L.', '.L...L.', '.......', '.......', '.......'] },
  { steps: 34, foe: { kind: 'tabHoard', hp: 260, act: 'lock', n: 2, every: 3 } },
  { steps: 30, want: [22, 22, 22, 0, 0, 0], map: ['.......', '.......', '...#...', '..###..', '...#...', '.......', '.......', '.......'] },
  { steps: 34, want: [31, 0, 0, 0, 0, 0], map: ['..F....', '.......', '...L...', '.......', '.......', '....L..', 'dd...dd', 'ddddddd'] },
  { steps: 25, map: ['.......', '.......', 'L.....L', 'dL...Ld', 'ddL.Ldd', 'dddLddd', 'ddddddd', '.......'] },
  { steps: 34, want: [0, 0, 0, 34, 0, 0], foe: { kind: 'stuckBar', hp: 160, act: 'dust', n: 2, every: 3 } },
  { steps: 36, map: ['.F.F.F.', '.......', '.......', '#.....#', '.......', '.......', '.......', '.......'] },
  { steps: 29, want: [0, 0, 28, 0, 28, 0], map: ['.......', '#.....#', '.......', '#.LLL.#', '.......', '#.....#', '.......', '#.....#'] },
  { steps: 40, map: ['DdddddD', 'd.....d', 'd.....d', 'd..L..d', 'd..L..d', 'd.....d', 'd.....d', 'DdddddD'] },
  { steps: 38, map: ['.F...F.', '.......', '.......', '.......', '..#.#..', 'dd...dd', 'ddddddd', '.......'], foe: { kind: 'hungWindow', hp: 120, act: 'lock', n: 1, every: 3 } },
  { steps: 32, want: [25, 25, 0, 25, 0, 25], map: ['L.....L', '.......', '..#.#..', '.......', 'L.....L', '..#.#..', '.......', 'L.....L'] },
  { steps: 44, foe: { kind: 'memLeak', hp: 290, act: 'dust', n: 3, every: 3 }, map: ['.......', '.......', '.......', '.......', '.......', '.......', '.......', 'ddddddd'] },
];
