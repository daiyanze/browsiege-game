// What a mod may change in the ring. No page in here: the tests look at mods with it too.
import { ModKind, num, type ModOf } from '../../../shared/engine/mods';
import { change, like } from '../../../shared/mods/like';
import { amount, hooks } from '../../../shared/mods/rules';
import type { Ruling } from '../../../shared/mods/ruled';
import { COST, HZ, LEVELS, MOST, STATS, tune } from './data';
import { KITS } from './kits';
import type { Event, Sim } from './sim';

/** Pictures and light stay as they are, and so does how big somebody is. */
const PICTURE = ['light', 'big', 'high', 'level', 'beat', 'spin', 'pics', 's', 'w', 'h'];
const fit = (k: string) => (PICTURE.includes(k) ? null : undefined);
export const KIND = new ModKind({
  call: 'Fighter', api: 1,
  parts: {
    /** Seconds of a round, and what a team's last one has in its battery at least. */
    clock: num(10, 600, true), last: num(0, 100),
    /** What a winner gets back, ticks until a special becomes the stronger one, and heavy hits until the window breaks. */
    heal: num(0, 1), hold: num(1, 60, true), cracks: num(1, 20, true),
    animals: like(STATS, (k) => (k === 'big' || k === 'high' ? null : undefined)),
    /** Every blow of everybody, by the names in kits.ts: how long, how hard, how far. */
    moves: like(KITS, fit),
    cost: like(COST), most: like(MOST),
    /** How well the computer plays. */
    minds: like(LEVELS, (k, v) => (typeof v !== 'number' ? undefined : k === 'see' ? num(1, 120, true) : num(0, 1))),
    on: hooks('start', 'second', 'round', 'hit', 'block', 'ko', 'crack'),
  },
});
export function apply(m: ModOf<typeof KIND>): void {
  tune(m);
  for (const [table, part] of [[STATS, m.animals], [KITS, m.moves], [COST, m.cost], [MOST, m.most], [LEVELS, m.minds]] as const) change(table, part);
}

type Side = 'mine' | 'theirs';
const side = (s: unknown): 0 | 1 => (s === 'theirs' ? 1 : 0), whose = (i: number): Side => (i ? 'theirs' : 'mine');
export const RULES: Ruling<Sim, Event, object> = {
  hz: HZ,
  names: (e, sim) => (e.e === 'hit' ? ['hit', whose(e.by), e.dmg, e.hits] : e.e === 'block' ? ['block', whose(e.id)] : e.e === 'ko' ? ['ko', whose(e.id)] : e.e === 'round' ? ['round', sim.s.round] : e.e === 'crack' ? ['crack'] : null),
  game: (sim) => {
    const s = () => sim.s, up = () => s().phase === 'intro' || s().phase === 'fight', body = (who: Side) => s().bodies[side(who)];
    return {
      get round() { return s().round; }, get clock() { return s().clock / HZ; }, get mine() { return body('mine').hp; }, get theirs() { return body('theirs').hp; },
      power(who: Side, n: number) { const t = s().teams[side(who)]; if (up()) t.power = amount(t.power + amount(n, -100, 100), 0, 100); },
      /** It cannot take the last of it. */
      heal(who: Side, n: number) { const b = body(who); if (up() && b.hp > 0) b.hp = amount(b.hp + amount(n, -5000, 5000), 1, STATS[b.hero].hp); },
      time(secs: number) { if (up()) s().clock = Math.round(amount(s().clock + amount(secs, -600, 600) * HZ, HZ, 600 * HZ)); },
    };
  },
};
