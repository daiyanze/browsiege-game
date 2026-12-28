// Players that follow a plan. The title shows the first one at work, the balance tool runs them all.
import { ANIMALS, KINDS, type Kind } from './data';
import type { Sim } from './sim';

export interface Plan {
  /** Blocks to drag before the first wave: [which, column, row]. */
  moves: [number, number, number][];
  /** Bought in this order: an animal with its place, or `['up', n]`, one more level for the n-th animal. */
  buys: ([Kind, number, number] | ['up', number])[];
}

export const PLANS: Record<string, Plan> = {
  // The road runs from side to side past two pits.
  both: {
    moves: [[5, 4, 9]],
    buys: [
      ['fox', 6, 3], ['badger', 5, 3], ['flamingo', 7, 6], ['kangaroo', 6, 9], ['snail', 3, 6], ['badger', 2, 6], ['puffer', 3, 9], ['up', 1], ['up', 5],
      ['flamingo', 6, 5], ['up', 6], ['up', 1], ['badger', 6, 10], ['up', 0], ['up', 3], ['up', 5], ['up', 2], ['flamingo', 3, 7], ['up', 6], ['up', 9], ['up', 7], ['up', 7], ['up', 2],
    ],
  },
  // As long a road as can be, and nothing that shoves.
  maze: {
    moves: [[5, 4, 9]],
    buys: [
      ['badger', 6, 3], ['flamingo', 5, 3], ['flamingo', 7, 6], ['badger', 2, 6], ['snail', 3, 6], ['badger', 6, 9], ['puffer', 3, 9], ['up', 0], ['up', 3], ['up', 5],
      ['puffer', 7, 7], ['up', 6], ['up', 1], ['up', 0], ['up', 3], ['up', 2], ['up', 7], ['up', 5], ['up', 6], ['up', 1], ['up', 7], ['up', 2], ['up', 4],
    ],
  },
  // Fists and hooks at every pit, a few hearts for what flies.
  pits: {
    moves: [[5, 4, 9]],
    buys: [
      ['kangaroo', 5, 3], ['badger', 5, 4], ['flamingo', 7, 4], ['snail', 7, 2], ['flamingo', 7, 6], ['kangaroo', 6, 9], ['kangaroo', 3, 6], ['up', 1], ['up', 0], ['up', 4], ['up', 5], ['up', 2],
      ['puffer', 3, 9], ['up', 9], ['up', 1], ['up', 0], ['badger', 7, 5], ['up', 4], ['up', 5], ['up', 2], ['puffer', 7, 7], ['up', 7], ['up', 9], ['up', 8], ['up', 10], ['up', 8],
    ],
  },
  // Good animals along a road left as it is.
  road: {
    moves: [],
    buys: [
      ['badger', 6, 4], ['flamingo', 3, 5], ['badger', 2, 8], ['puffer', 4, 4], ['snail', 4, 7], ['badger', 4, 10], ['flamingo', 5, 8], ['up', 0], ['up', 2], ['up', 3], ['up', 5],
      ['puffer', 4, 8], ['up', 1], ['up', 6], ['up', 0], ['up', 2], ['up', 3], ['up', 5], ['up', 7], ['up', 7], ['up', 1],
    ],
  },
};

export class Bot {
  private at = 0;
  constructor(private plan: Plan) {}
  /** Does what it can afford. True when there is nothing left to do for now. */
  act(sim: Sim): boolean {
    if (!sim.s.wave && !this.at) for (const [i, x, y] of this.plan.moves) sim.move(sim.s.blocks[i], x, y);
    const buy = this.plan.buys[this.at];
    if (!buy) return true;
    if (buy[0] === 'up') {
      const p = sim.s.pets[buy[1]];
      if (p && p.lv < 2 && sim.s.money < sim.raiseCost(p)) return true;
      if (p) sim.raise(p);
      this.at++;
      return false;
    }
    if (sim.s.money < ANIMALS[buy[0]].cost) return true;
    // Somebody may be standing there: then once they have gone.
    if (!sim.place(buy[0], buy[1], buy[2]) && sim.locked) return true;
    this.at++;
    return false;
  }
}

/** Buys anything and puts it anywhere, or next to the road. */
export function scatter(sim: Sim, random: () => number, byRoad: boolean): void {
  for (let i = 0; i < 14 && sim.s.money >= 45; i++) {
    const { pets } = sim.s;
    if (pets.length && random() < 0.35) { sim.raise(pets[Math.floor(random() * pets.length)]); continue; }
    const kind = KINDS[Math.floor(random() * KINDS.length)];
    let [x, y] = [Math.floor(random() * 9), Math.floor(random() * 14)];
    if (byRoad) {
      const road = sim.path();
      const [u, v] = road[Math.floor(random() * road.length)];
      [x, y] = [u + Math.floor(random() * 3) - 1, v + Math.floor(random() * 3) - 1];
    }
    sim.place(kind, x, y);
  }
}
