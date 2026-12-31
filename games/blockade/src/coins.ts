// What a round is worth in byte coins, at normal difficulty: see shared/content/pay.ts. Only the player's own deeds count.
import type { Sim } from './sim';
/** One of the few loads faster and sinks more, so each counts for less. */
export const made = (s: Sim, me = 0): number => { const { sunk, damage } = s.ships[me].did; return (sunk * 80 + damage * 0.008) * (s.few ? 0.5 : 1); };
/** By how long such a battle takes. */
export const prize = (s: Sim, team = 0): number => (s.winner !== team ? 0 : s.few ? { 1: 350, 3: 900, 4: 900 }[s.few.us]! : { 5: 850, 9: 700, 12: 700 }[s.set.size]!);
