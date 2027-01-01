// What a game is worth in byte coins, at normal difficulty: see shared/board/coins.ts. People take about nine seconds a move with the answer; nobody has timed them.
import type { Worth } from '../../../shared/board/coins';
export const worth: Worth = { move: 15, most: 60 };
