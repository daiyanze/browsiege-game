// What a mod may change in the basketball game. No page in here: the tests look at mods with it too.
import { ModKind, num, type ModOf } from '../../../shared/engine/mods';
import { change, like } from '../../../shared/mods/like';
import { amount, hooks } from '../../../shared/mods/rules';
import type { Ruling } from '../../../shared/mods/ruled';
import { CAN, DIVE, HERO_OF, HZ, MOVE, STEAL, tune } from './data';
import type { Ev, Sim } from './sim';

export const KIND = new ModKind({
  call: 'Hoops', api: 1,
  parts: {
    /** Seconds of a game, of extra time and of an attack. */
    time: num(20, 1800, true), extra: num(10, 600, true), clock: num(5, 120, true),
    /** Metres a second, metres a second squared, and from how far a ball is laid up or dunked. */
    pace: num(2, 12), gravity: num(4, 20), layup: num(1, 6),
    /** What each animal is good at, from 0 to 10, and what each position may do. */
    animals: like(HERO_OF, (k, v) => (typeof v === 'number' ? num(0, 10, true) : undefined)), positions: like(CAN),
    moves: like(MOVE), steal: like(STEAL), dive: like(DIVE),
    on: hooks('start', 'second', 'shot', 'score', 'steal', 'block', 'rebound'),
  },
});
export function apply(m: ModOf<typeof KIND>): void {
  tune(m);
  for (const [table, part] of [[HERO_OF, m.animals], [CAN, m.positions], [MOVE, m.moves], [STEAL, m.steal], [DIVE, m.dive]] as const) change(table, part);
}

type Side = 'mine' | 'theirs';
const side = (s: unknown): 0 | 1 => (s === 'theirs' ? 1 : 0);
export const RULES: Ruling<Sim, Ev, object> = {
  hz: HZ,
  // With a mod one plays alone against the computer, and the first team is one's own.
  names: (e, sim) => { const who = (id: number): Side => (sim.s.players[id].team ? 'theirs' : 'mine'); return e.e === 'shot' ? ['shot', who(e.id), e.pts, e.kind] : e.e === 'score' ? ['score', who(e.id), e.pts, e.kind] : e.e === 'steal' || e.e === 'block' || e.e === 'rebound' ? [e.e, who(e.id)] : null; },
  game: (sim) => {
    const s = () => sim.s, up = () => s().phase !== 'over';
    return {
      get mine() { return s().score[0]; }, get theirs() { return s().score[1]; }, get left() { return s().left / HZ; }, get clock() { return s().clock / HZ; }, get extra() { return s().extra; },
      points(who: Side, n: number) { const i = side(who); if (up()) s().score[i] = Math.round(amount(s().score[i] + amount(n, -99, 99), 0, 999)); },
      /** More or less of the game. Its last second goes by itself. */
      time(secs: number) { if (up() && s().left > HZ) s().left = Math.round(amount(s().left + amount(secs, -600, 600) * HZ, HZ, 1800 * HZ)); },
      /** Nobody of them gets anywhere for so long. */
      slow(who: Side, secs: number) { for (const p of s().players) if (p.team === side(who)) p.slow = Math.max(p.slow, Math.round(amount(secs, 0, 20) * HZ)); },
    };
  },
};
