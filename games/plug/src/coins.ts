// What a match is worth in byte coins, at normal difficulty: see shared/content/pay.ts. Only the player's own deeds count.
// These are not the bytes of the shop, which last for one match.
import type { State } from './sim';
const mine = (s: State) => s.players.find((p) => p.human) ?? s.players[0];
/** Helping and healing count too, so that the supports earn as much as those who beat the others. */
export const made = (s: State): number => { const p = mine(s); return p.kills * 60 + p.helps * 40 + (p.dealt + p.healed) * 0.02; };
export const prize = (s: State): number => (s.won === 0 ? 1700 : 0);
