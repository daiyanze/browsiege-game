// What a round is worth in byte coins, at normal difficulty: see shared/content/pay.ts. Only the player's own deeds count.
import type { State } from './sim';
const over = (s: State): number => s.stage + (s.phase === 'won' ? 1 : 0);
/** By levels, bosses count for three. The others can do it without the player, so the page pays only whoever has moved. */
export const made = (s: State): number => {
  let n = 0;
  for (let i = 1; i <= over(s); i++) n += i % 5 ? 90 : 250;
  return n;
};
export const prize = (s: State): number => (s.phase === 'won' ? s.run * 60 : 0);
