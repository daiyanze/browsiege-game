// What a match is worth in byte coins, at normal difficulty: see shared/content/pay.ts. Only the player's own deeds count.
// These are not the bytes of the shop, which last for one match.
import type { State } from './sim';
const mine = (s: State, me: number) => s.players.find((p) => (me ? p.id === me : p.human)) ?? s.players[0];
/** Helping and healing count too, so that the supports earn as much as those who beat the others. */
export const made = (s: State, me = 0): number => { const p = mine(s, me); return p.kills * 60 + p.helps * 40 + (p.dealt + p.healed) * 0.02; };
export const prize = (s: State, team = 0): number => (s.won === team ? 1700 : 0);
