// What a match is worth in byte coins, at normal difficulty: see shared/content/pay.ts. Only the player's own moves count.
import type { Match, Side } from './game';
/** `move` is for one move of the player's own, and after `most` of them there is no more. */
export interface Worth { move: number; most: number }
export const made = (m: Match, me: Side, w: Worth): number => Math.min(w.most, Math.floor((m.count + (me ? 0 : 1)) / 2)) * w.move;
/** Winning is worth as much again as the moves were. */
export const prize = (m: Match, me: Side, w: Worth): number => (m.end?.winner === me ? made(m, me, w) : 0);
