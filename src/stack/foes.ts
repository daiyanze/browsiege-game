// Who one meets on the page layer, and what they do turn by turn.
import type { Rng } from '../engine';

export type FoeId = 'mailAsk' | 'rateUs' | 'allowBox' | 'popup' | 'deadLink' | 'noImage' | 'floatBall' | 'toolTip' | 'dropMenu' | 'loudAd' | 'fakeMouse' | 'fillText' | 'lowPower' | 'weakPass' | 'lootBox' | 'jamPrint' | 'trapSub';
export type Mark = 'hole' | 'lag' | 'boost' | 'spike';
/** What a foe is about to do. The player sees all of it. `id` picks its name in words.ts. */
export interface Move {
  id: string;
  hit?: number;
  times?: number;
  block?: number;
  /** On itself. */
  boost?: number;
  open?: number;
  heal?: number;
  /** On the player. */
  hole?: number;
  lag?: number;
  /** Adverts into the discard pile. */
  ads?: number;
  /** An advert into the clipboard, or whatever is in there blown out. */
  plant?: true;
  blow?: true;
  /** Less power in the next turn. */
  drain?: number;
  /** Hits with every advert it has handed out. */
  perAd?: number;
}
export interface Foe { kind: FoeId; hp: number; max: number; block: number; hole: number; lag: number; boost: number; spike: number; turn: number; last: string; move: Move; memo: number }
export interface FoeDef { hp: [number, number]; spike?: number; big?: true; next(e: Foe, r: Rng, all: Foe[]): Move }

/** One after the other, over and over. */
const round = (...m: Move[]) => (e: Foe) => m[e.turn % m.length];

export const FOES: Record<FoeId, FoeDef> = {
  mailAsk: { hp: [27, 32], next: round({ id: 'cling', hit: 6, lag: 2 }, { id: 'jump', hit: 11 }, { id: 'jump', hit: 11 }) },
  rateUs: { hp: [36, 41], next: (e) => { const n = Math.min(5, 1 + e.turn); return e.turn === 0 ? { id: 'beg', block: 8, boost: 1 } : { id: 'stars', hit: 2, times: n }; } },
  allowBox: { hp: [24, 28], next: round({ id: 'ding', hit: 6, hole: 1 }, { id: 'press', hit: 10 }) },
  popup: { hp: [10, 13], next: round({ id: 'bump', hit: 5 }) },
  deadLink: { hp: [24, 28], next: (e, r, all) => (all.filter((x) => x.kind === 'deadLink' && x.hp > 0).length < 2 && e.memo === 0 ? ((e.memo = 1), { id: 'short', boost: 5 }) : (e.turn + all.indexOf(e)) % 2 ? { id: 'spark', hit: 11 } : { id: 'plug', hit: 5, block: 7 }) },
  noImage: { hp: [24, 28], spike: 2, next: round({ id: 'shards', hit: 3, times: 3 }, { id: 'edge', hit: 9 }) },
  floatBall: { hp: [21, 25], next: round({ id: 'orbit', hit: 3, block: 8 }, { id: 'ram', hit: 14 }) },
  toolTip: { hp: [15, 18], next: (e, r) => (e.last !== 'tips' && r.next() < 0.45 ? { id: 'tips', hit: 4, ads: 1 } : { id: 'poke', hit: 7 }) },
  dropMenu: { hp: [52, 58], next: (e) => (e.turn % 3 === 0 ? { id: 'unfold', hit: 6, boost: 3, block: 8 } : { id: 'slap', hit: 11 }) },
  loudAd: { hp: [38, 43], next: round({ id: 'blast', hit: 9, blow: true }, { id: 'volume', block: 6, boost: 3 }, { id: 'shout', hit: 11 }) },
  fakeMouse: { hp: [28, 32], next: round({ id: 'aim', hit: 4, block: 5 }, { id: 'dive', hit: 20 }, { id: 'stuck', open: 3 }) },
  // Every seven points of health are one letter, and every letter hits.
  fillText: { hp: [28, 32], next: round({ id: 'lorem', hit: 3, times: 0 }, { id: 'lorem', hit: 3, times: 0 }, { id: 'ipsum', block: 6, boost: 1 }) },
  lowPower: { hp: [33, 37], next: round({ id: 'sip', hit: 6, drain: 1 }, { id: 'zap', hit: 10 }, { id: 'zap', hit: 10 }) },
  // ---- elites
  weakPass: { hp: [76, 82], big: true, next: round({ id: 'lock', hit: 6, block: 14, boost: 1 }, { id: 'digits', hit: 4, times: 4 }, { id: 'lid', hit: 19 }) },
  lootBox: { hp: [74, 80], big: true, next: (e, r) => { const all: Move[] = [{ id: 'prize', hit: 21 }, { id: 'confetti', hit: 3, times: 5 }, { id: 'padding', hit: 5, block: 14, boost: 2 }, { id: 'coupons', hit: 11, ads: 2 }]; return r.pick(all.filter((m) => m.id !== e.last && (e.turn || m.id !== 'prize'))); } },
  jamPrint: { hp: [88, 94], big: true, next: round({ id: 'flyers', hit: 8, ads: 2 }, { id: 'feed', hit: 15, block: 7 }, { id: 'pile', hit: 10, perAd: 4 }, { id: 'jam', open: 3 }) },
  // ---- the boss
  trapSub: { hp: [172, 172], big: true, next: (e) => {
    // Halfway it offers a deal, and is angrier from then on.
    if (e.hp <= e.max / 2 && !e.memo) { e.memo = 1; e.turn = -1; return { id: 'stay', heal: 15, boost: 2, block: 14 }; }
    return [{ id: 'renew', hit: 14 }, { id: 'hide', hit: 9, plant: true as const, ads: 1 }, { id: 'fineprint', hit: 5, block: 14, hole: 2 }, { id: 'yearly', hit: 24 }][e.turn % 4];
  } },
};

/** Who comes together: at the bottom of the layer, further up, and the elites. */
export const EASY: FoeId[][] = [['mailAsk'], ['allowBox'], ['floatBall', 'popup'], ['toolTip', 'toolTip'], ['noImage'], ['fakeMouse']];
export const HARD: FoeId[][] = [['rateUs', 'toolTip'], ['deadLink', 'deadLink'], ['dropMenu'], ['loudAd', 'popup'], ['fillText', 'floatBall'], ['lowPower', 'toolTip'], ['mailAsk', 'noImage'], ['fakeMouse', 'popup']];
export const ELITES: FoeId[][] = [['weakPass'], ['lootBox'], ['jamPrint']];
export const BOSS: FoeId[] = ['trapSub'];
/** Letters that are left of the filler text. */
export const letters = (e: Foe) => Math.min(5, Math.max(1, Math.ceil(e.hp / 7)));
