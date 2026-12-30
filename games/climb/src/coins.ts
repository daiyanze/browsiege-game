// What a round is worth in byte coins, at normal difficulty: see shared/content/pay.ts. Only the player's own deeds count.
import type { Sim } from './sim';
/** Every floor pays, and the top once more. `floors`: how many there are. */
export const made = (sim: Sim, floors: number, me = 0): number => { const r = sim.s.racers[me]; return (r.done ? floors : Math.max(0, Math.floor(sim.tower.floorAt(r.y) + 0.02))) * 4 + (r.done ? floors : 0); };
/** Only for the top, the earlier the more: the first of 24 on 30 floors gets 200, the twelfth about 50. */
export const prize = (sim: Sim, floors: number, me = 0): number => { const n = sim.s.racers.length; return sim.s.racers[me].done ? (200 * floors / 30) * ((n - sim.rankOf(me)) / (n - 1 || 1)) ** 2 : 0; };
