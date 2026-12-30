// What a round is worth in byte coins, at normal difficulty: see shared/content/pay.ts. Only the player's own deeds count.
import type { State } from './sim';
export const made = (s: State, me = 0): number => { const p = s.people[me]; return p.kills * 40 + p.bombs * 60; };
/** For every round the team won, and for the match. */
export const prize = (s: State, me = 0): number => { const t = s.people[me].team; return s.score[t] * 40 + (s.score[t] > s.score[1 - t] ? 380 : 0); };
