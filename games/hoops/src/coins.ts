// What a round is worth in byte coins, at normal difficulty: see shared/content/pay.ts. Only the player's own deeds count.
import type { State } from './sim';
export const made = (s: State, me = 0): number => { const p = s.players[me]; return p.pts * 25 + p.ast * 25 + p.reb * 15 + p.stl * 25 + p.blk * 25; };
export const prize = (s: State, me = 0): number => (s.winner === s.players[me].team ? 700 : 0);
/** For winning a whole cup, on top of the game. */
export const TROPHY = 1200;
