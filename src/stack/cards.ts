// The cards of Full Stack: what they cost and what they do. What they are called and say is in words.ts.
import type { Fight } from './fight';

export type Kind = 'hit' | 'guard' | 'trick' | 'run' | 'junk';
/** 0 is a starting card, then common, uncommon and rare. Junk has none of them. */
export type Rare = 0 | 1 | 2 | 3;
export interface Def {
  kind: Kind;
  rare: Rare;
  cost: number;
  /** What it costs once improved, if that changes. */
  cost2?: number;
  /** Whether a foe has to be pointed at. */
  aim?: true;
  /** Its numbers, plain and improved. Texts and `play` use them by position. */
  v: number[];
  v2?: number[];
  /** Gone for the rest of the fight once played. */
  once?: true;
  /** Cannot be played. */
  dead?: true;
  /** For cards that hit: damage before anything is added, as things stand. */
  base?: (f: Fight, v: number[]) => number;
  /** Hits per play, for the texts. */
  play?: (f: Fight, v: number[], t: number) => void;
}

const hit = (rare: Rare, cost: number, v: number[], v2: number[], play: Def['play'], more: Partial<Def> = {}): Def => ({ kind: 'hit', rare, cost, v, v2, aim: true, play, base: (_, n) => n[0], ...more });
const guard = (rare: Rare, cost: number, v: number[], v2: number[], play: Def['play'], more: Partial<Def> = {}): Def => ({ kind: 'guard', rare, cost, v, v2, play, ...more });
const trick = (rare: Rare, cost: number, v: number[], v2: number[], play: Def['play'], more: Partial<Def> = {}): Def => ({ kind: 'trick', rare, cost, v, v2, play, ...more });
/** Runs in the background until the fight is over. */
const run = (id: string, rare: Rare, cost: number, v: number[], v2: number[], more: Partial<Def> = {}): Def => ({ kind: 'run', rare, cost, v, v2, play: (f, n) => { f.s.runs[id] = (f.s.runs[id] ?? 0) + n[0]; }, ...more });

export const CARDS = {
  // ---- the first ten
  tap: hit(0, 1, [6], [9], (f, v, t) => f.hit(t, f.game.has('spelling') ? v[0] + 3 : v[0]), { base: (f, v) => v[0] + (f.game.has('spelling') ? 3 : 0) }),
  wall: guard(0, 1, [6], [9], (f, v) => f.guard(v[0])),
  slam: hit(0, 2, [9, 2], [12, 3], (f, v, t) => f.hit(t, v[0] + v[1] * f.s.rage), { base: (f, v) => v[0] + v[1] * f.s.rage }),
  shrug: trick(0, 0, [3, 3], [2, 4], (f, v) => { f.bleed(v[0]); f.anger(v[1]); }),
  // ---- common
  double: hit(1, 1, [5], [7], (f, v, t) => { f.hit(t, v[0]); f.hit(t, v[0]); }),
  closeAll: hit(1, 1, [6], [9], (f, v) => f.hitAll(v[0]), { aim: undefined }),
  drag: hit(1, 1, [8, 1], [11, 1], (f, v, t) => { f.hit(t, v[0]); f.draw(v[1]); }),
  enter: hit(1, 2, [18], [24], (f, v, t) => f.hit(t, v[0])),
  shove: hit(1, 1, [5, 5], [7, 7], (f, v, t) => { f.hit(t, v[0]); f.guard(v[1]); }),
  probe: hit(1, 1, [6, 2], [8, 3], (f, v, t) => { f.hit(t, v[0]); f.mark(t, 'hole', v[1]); }),
  bite: hit(1, 0, [4, 3, 5], [6, 3, 7], (f, v, t) => f.hit(t, v[0] + (f.s.rage >= v[1] ? v[2] : 0)), { base: (f, v) => v[0] + (f.s.rage >= v[1] ? v[2] : 0) }),
  rightClick: hit(1, 1, [7, 2], [9, 3], (f, v, t) => { f.hit(t, v[0]); f.mark(t, 'lag', v[1]); }),
  hold: hit(1, 1, [8], [11], (f, v, t) => f.hit(t, f.pasting ? v[0] * 2 : v[0]), { base: (f, v) => (f.pasting ? v[0] * 2 : v[0]) }),
  curl: guard(1, 2, [14], [20], (f, v) => f.guard(v[0])),
  isolate: guard(1, 1, [6, 1], [8, 2], (f, v) => { f.guard(v[0]); f.markAll('lag', v[1]); }),
  saveAs: guard(1, 1, [6, 4], [8, 6], (f, v) => f.guard(v[0] + (f.s.clip ? v[1] : 0))),
  grudge: guard(1, 1, [6, 2], [8, 3], (f, v) => { f.guard(v[0]); f.anger(v[1]); }),
  reload: trick(1, 0, [0], [1], (f, v) => { const n = f.s.hand.length; f.tossHand(); f.draw(n + v[0]); }),
  search: trick(1, 1, [3], [4], (f, v) => f.draw(v[0])),
  // ---- uncommon
  unlock: hit(2, 1, [9], [13], (f, v, t) => { f.strip(t); f.hit(t, v[0]); }),
  mash: hit(2, 1, [3, 4], [3, 6], (f, v, t) => { for (let i = 0; i < v[1]; i++) f.hit(t, v[0]); }),
  sweep: hit(2, 2, [12, 3], [16, 4], (f, v) => f.hitAll(v[0] + v[1] * f.spend()), { aim: undefined, base: (f, v) => v[0] + v[1] * f.s.rage }),
  charge: hit(2, 2, [14, 6], [18, 8], (f, v, t) => f.hit(t, v[0] + (f.card?.grown ?? 0)), { base: (f, v) => v[0] + (f.card?.grown ?? 0) }),
  snapBack: hit(2, 1, [7], [11], (f, v, t) => f.hit(t, v[0] + f.s.hurt), { base: (f, v) => v[0] + f.s.hurt }),
  forceQuit: hit(2, 2, [13, 15], [17, 20], (f, v, t) => { f.hit(t, v[0]); f.quit(t, v[1]); }),
  headbutt: hit(2, 1, [15, 3], [20, 3], (f, v, t) => { f.bleed(v[1]); f.anger(1); f.hit(t, v[0]); }),
  copy: trick(2, 1, [1], [1], (f, v) => { f.s.twice += v[0]; }, { cost2: 0 }),
  paste: trick(2, 0, [0], [1], (f, v) => { if (f.s.clip) f.s.clip.free = true; f.draw(v[0]); }),
  breathe: guard(2, 1, [8, 3], [10, 4], (f, v) => f.guard(v[0] + v[1] * f.spend())),
  plugIn: trick(2, 0, [2], [3], (f, v) => { f.power(v[0]); }, { once: true }),
  hush: trick(2, 1, [3, 1], [5, 1], (f, v) => { f.markAll('lag', v[0]); f.draw(v[1]); }, { once: true }),
  backup: guard(2, 1, [8], [11], (f, v) => { f.guard(v[0]); if (f.s.clip) f.give(f.s.clip.id, f.s.clip.up); }, { once: true }),
  stand: guard(2, 1, [9], [12], (f, v) => { f.guard(v[0]); f.s.taunt = 1; }),
  preload: guard(2, 1, [4, 2, 1], [7, 2, 1], (f, v) => { f.guard(v[0]); f.s.later.draw += v[1]; f.s.later.power += v[2]; }),
  autoUpdate: run('autoUpdate', 2, 1, [1], [2]),
  resident: run('resident', 2, 1, [4], [6]),
  thick: run('thick', 2, 1, [2], [3]),
  overclock: run('overclock', 2, 1, [2], [3]),
  blocker: run('blocker', 2, 1, [4], [6]),
  // ---- rare
  erase: hit(3, 3, [26, 3], [34, 4], (f, v, t) => f.hit(t, v[0] + v[1] * f.spend()), { once: true, base: (f, v) => v[0] + v[1] * f.s.rage }),
  frenzy: hit(3, 1, [4], [6], (f, v) => { for (let i = 0, n = 1 + Math.floor(f.s.rage / 2); i < n; i++) f.hit(f.anyFoe(), v[0]); }, { aim: undefined }),
  cloud: run('cloud', 3, 2, [1], [1], { cost2: 1 }),
  awake: { ...run('awake', 3, 1, [4], [6]), play: (f, v) => { f.s.runs.awake = Math.max(f.s.runs.awake ?? 0, v[0]); f.anger(v[0]); } },
  restore: trick(3, 1, [10], [15], (f, v) => f.game.heal(v[0]), { once: true }),
  // ---- junk
  ad: { kind: 'junk', rare: 0, cost: 1, v: [], once: true, play: () => {} },
  bundle: { kind: 'junk', rare: 0, cost: 0, v: [], dead: true },
} satisfies Record<string, Def>;
export type CardId = keyof typeof CARDS;
export const CARD_IDS = Object.keys(CARDS) as CardId[];
export const def = (id: CardId): Def => CARDS[id];
/** What can be won or bought, by how rare it is. */
export const POOL = ([1, 2, 3] as const).map((r) => CARD_IDS.filter((id) => def(id).rare === r));
export const FIRST: CardId[] = ['tap', 'tap', 'tap', 'tap', 'wall', 'wall', 'wall', 'wall', 'slam', 'shrug'];

/** A card of the deck. `n` tells it from others of its kind. */
export interface Card { n: number; id: CardId; up: boolean; free?: boolean; grown?: number }
export const values = (c: Card): number[] => { const d = def(c.id); return (c.up && d.v2) || d.v; };
export const canImprove = (c: Card) => !c.up && def(c.id).kind !== 'junk';
