// What a round is worth in byte coins, at normal difficulty: see shared/content/pay.ts. Only the player's own deeds count.
import type { State } from './sim';
/** The player leads all of blue, so all its goals and shots count. Whether anybody plays at all is for the page to know. */
export const made = (s: State): number => s.score[0] * 150 + s.tally[0].target * 40 + s.tally[0].corners * 10;
/** Half of it for a draw. `half`: the minutes of a half. */
export const prize = (s: State, half = 3): number => (s.score[0] > s.score[1] ? 250 : s.score[0] === s.score[1] ? 125 : 0) * half;
