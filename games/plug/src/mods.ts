// What a mod may change in the match of five against five. No page in here: the tests look at mods with it too.
import { ModKind, num, type ModOf } from '../../../shared/engine/mods';
import { change, like } from '../../../shared/mods/like';
import { amount, hooks } from '../../../shared/mods/rules';
import type { Ruling } from '../../../shared/mods/ruled';
import { BACKUP, BODIES, BOSS, CAMP, CAMPING, CHANGE, CORE, HEROES, HZ, MOB, PAY, PLUGINS, PRICES, PULL, TOWER, tune } from './data';
import type { Ev, Sim } from './sim';

/** How large things are, and where they stand, belongs to the field. */
const fit = (k: string) => (k === 'r' || k === 'at' ? null : undefined);
export const KIND = new ModKind({
  call: 'Plug', api: 1,
  parts: {
    /** Seconds until popups grow faster, and until the end begins. */
    late: num(60, 3600, true), final: num(120, 7200, true),
    recall: num(0.5, 20), heal: num(0.01, 1),
    tower: like(TOWER, fit), core: like(CORE, fit), pull: like(PULL), camp: like(CAMP, fit), camping: like(CAMPING, fit), boss: like(BOSS, fit),
    // Too many at once and nobody can draw them.
    mob: like(MOB, (k) => (k === 'every' ? num(8, 250, true) : fit(k))),
    bodies: like(BODIES), animals: like(HEROES), change: like(CHANGE), plugins: like(PLUGINS), prices: like(PRICES), pay: like(PAY), backup: like(BACKUP),
    on: hooks('start', 'second', 'kill', 'dead', 'level', 'tower', 'plug', 'boss'),
  },
});
export function apply(m: ModOf<typeof KIND>): void {
  tune(m);
  for (const [table, part] of [[TOWER, m.tower], [CORE, m.core], [PULL, m.pull], [CAMP, m.camp], [CAMPING, m.camping], [BOSS, m.boss], [MOB, m.mob], [BODIES, m.bodies], [HEROES, m.animals], [CHANGE, m.change], [PLUGINS, m.plugins], [PAY, m.pay], [BACKUP, m.backup]] as const) change(table, part);
  if (m.prices) (PRICES as unknown as number[]).splice(0, PRICES.length, ...(m.prices as readonly number[]));
}

type Side = 'mine' | 'theirs';
const me = (sim: Sim) => sim.s.players[0], whose = (sim: Sim, team: number): Side => (team === sim.teamOf(me(sim)) ? 'mine' : 'theirs');
export const RULES: Ruling<Sim, Ev, object> = {
  hz: HZ,
  names: (e, sim) => {
    const I = me(sim).id;
    return e.e === 'kill' ? (e.id === I ? ['dead'] : ['kill', e.by === I, whose(sim, sim.unit(e.by)?.team ?? 2), e.streak]) : e.e === 'level' ? (e.id === I ? ['level', me(sim).level] : null)
      : e.e === 'tower' ? ['tower', whose(sim, e.team)] : e.e === 'plug' ? ['plug', whose(sim, e.team)] : e.e === 'boss' ? ['boss'] : null;
  },
  game: (sim) => {
    const s = () => sim.s, up = () => s().won < 0, team = (who: Side) => s().players.filter((p) => whose(sim, sim.teamOf(p)) === (who === 'theirs' ? 'theirs' : 'mine'));
    return {
      get secs() { return sim.secs; }, get level() { return me(sim).level; }, get bytes() { return Math.floor(me(sim).bytes); }, get kills() { return me(sim).kills; }, get deaths() { return me(sim).deaths; }, get mine() { return s().kills[sim.teamOf(me(sim))]; }, get theirs() { return s().kills[1 - sim.teamOf(me(sim))]; },
      /** For the player, or for everybody of a side. */
      pay(n: number, who?: Side) { if (up()) for (const p of who ? team(who) : [me(sim)]) p.bytes = amount(p.bytes + amount(n, -1e4, 1e4), 0, 1e5); },
      learn(n: number, who?: Side) { if (up()) for (const p of who ? team(who) : [me(sim)]) sim.learn(p, amount(n, 0, 5000)); },
      /** A share of their health for all of a side. */
      heal(share: number, who: Side = 'mine') { if (up()) for (const p of team(who)) { const u = sim.unit(p.id)!; sim.heal(null, u, u.max * amount(share, 0, 1)); } },
    };
  },
};
