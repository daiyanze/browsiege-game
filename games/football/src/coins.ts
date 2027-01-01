// What a round is worth in byte coins, at normal difficulty: see shared/content/pay.ts. Only the player's own deeds count.
import type { State } from './sim';
/** The player leads all of a side, so all its goals and shots count. Whether anybody plays at all is for the page to know. */
export const made = (s: State, team: 0 | 1 = 0): number => s.score[team] * 150 + s.tally[team].target * 40 + s.tally[team].corners * 10;
/** Half of it for a draw. `half`: the minutes of a half. */
export const prize = (s: State, half = 3, team: 0 | 1 = 0): number => (s.score[team] > s.score[1 - team] ? 250 : s.score[0] === s.score[1] ? 125 : 0) * half;
