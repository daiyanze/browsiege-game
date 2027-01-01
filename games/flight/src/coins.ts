// What a round is worth in byte coins, at normal difficulty: see shared/content/pay.ts. Only the player's own planes count.
import { HOME, type Game } from './rules';
/** What a won match is worth, by how many minutes such a match takes: two, three or four sides with two or four planes each. */
const WORTH: Record<number, number[]> = { 2: [460, 1100], 3: [700, 1900], 4: [1000, 3200] };
const worth = ({ s }: Game): number => WORTH[s.seats.length][s.planes > 2 ? 1 : 0];
/** Half of it for the planes that are home … */
export const made = (g: Game, me = 0): number => (worth(g) / 2) * (g.s.at[me].filter((p) => p === HOME).length / g.s.planes);
/** … and half for being the first. */
export const prize = (g: Game, me = 0): number => (g.s.done[0] === me ? worth(g) / 2 : 0);
