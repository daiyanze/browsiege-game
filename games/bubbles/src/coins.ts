// What a round is worth in byte coins, at normal difficulty: see shared/content/pay.ts. Only the player's own deeds count.
import type { State } from './sim';
export const made = (s: State, me = 0): number => { const p = s.people[me]; return p.hits * 90 + p.helps * 60 + p.goods * 35; };
/** For every round won, and for the match. Everybody for themselves is harder and takes longer, "haul" is short. */
export const prize = (s: State, me = 0): number => {
  const t = s.people[me].team, won = s.won === t;
  if (s.goods[0] + s.goods[1] > 0) return won ? 250 : 0;
  return s.wins[t] * (s.wins.length > 2 ? 200 : 120) + (won ? (s.wins.length > 2 ? 1300 : 500) : 0);
};
