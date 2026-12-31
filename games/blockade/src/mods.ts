// What a mod may change at sea. No page in here: the tests look at mods with it too.
import { ModKind, num, type ModOf } from '../../../shared/engine/mods';
import { change, like } from '../../../shared/mods/like';
import { amount, hooks } from '../../../shared/mods/rules';
import type { Ruling } from '../../../shared/mods/ruled';
import { AID, BREAK, DROP, FEWS, FIRE, FLOOD, GUARD, HEAL, HULL, HZ, LEVELS, RING, SKILL, SMOKE, SQUAD, THROTTLE, WING, tune } from './data';
import type { Event, Sim } from './sim';

/** What is built stays as it is: how long a ship is, and where its guns stand. */
const BUILT = ['at', 'above', 'long', 'beam', 'deck', 'barrels', 'arc', 'each', 'us', 'them', 'low', 'from', 'to'];
const fit = (k: string) => (BUILT.includes(k) ? null : undefined);
export const KIND = new ModKind({
  call: 'Blockade', api: 1,
  parts: {
    /** Seconds of a battle, that a ship is seen after it has shot, and how much faster "boost" makes it. */
    time: num(60, 3600, true), bloom: num(0, 120), boost: num(1, 4),
    /** Lengths are those of the sea: 36 for a kilometre on the screen. */
    ships: like(HULL, fit), planes: like(WING, fit), drop: like(DROP), squad: like(SQUAD), throttle: like(THROTTLE), guard: like(GUARD),
    fire: like(FIRE), flood: like(FLOOD), break: like(BREAK), skills: like(SKILL), smoke: like(SMOKE), heal: like(HEAL), ring: like(RING, fit), few: like(FEWS, fit), aid: like(AID), minds: like(LEVELS),
    on: hooks('start', 'second', 'sunk', 'hit', 'fire', 'ring'),
  },
});
export function apply(m: ModOf<typeof KIND>): void {
  tune(m);
  for (const [table, part] of [[HULL, m.ships], [WING, m.planes], [DROP, m.drop], [SQUAD, m.squad], [THROTTLE, m.throttle], [GUARD, m.guard], [FIRE, m.fire], [FLOOD, m.flood], [BREAK, m.break], [SKILL, m.skills], [SMOKE, m.smoke], [HEAL, m.heal], [RING, m.ring], [FEWS, m.few], [AID, m.aid], [LEVELS, m.minds]] as const) change(table, part);
}

type Side = 'mine' | 'theirs';
const whose = (sim: Sim, id: number): Side => (sim.ships[id]?.team ? 'theirs' : 'mine');
export const RULES: Ruling<Sim, Event, object> = {
  hz: HZ,
  names: (e, sim) => { const I = sim.seats[0]; return e.e === 'sunk' ? ['sunk', whose(sim, e.id), e.by === I] : e.e === 'hit' ? (e.id === I || e.by === I ? ['hit', whose(sim, e.id), e.damage, e.how] : null) : e.e === 'fire' ? (e.id === I || e.by === I ? ['fire', whose(sim, e.id)] : null) : e.e === 'ring' ? ['ring'] : null; },
  game: (sim) => {
    const me = () => sim.ships[sim.seats[0]], up = () => !sim.over && me().alive, all = (who: unknown) => sim.ships.filter((s) => s.alive && (who === undefined ? s === me() : (s.team === 1) === (who === 'theirs')));
    return {
      get left() { return sim.left; }, get mine() { return all('mine').length; }, get theirs() { return all('theirs').length; }, get hp() { return me().hp / me().max; }, get sunk() { return me().did.sunk; }, get kind() { return me().kind; },
      /** A share of all it can take, for the player's ship or for a side. */
      heal(share: number, who?: Side) { if (!sim.over) for (const s of all(who)) s.hp = Math.min(s.max, s.hp + s.max * amount(share, 0, 1)); },
      /** Guns and tubes are loaded. */
      load() { if (up()) { for (const t of me().turrets) t.load = 0; me().tubes = me().tubes.map(() => 0); } },
      /** One more of each of the ship's skills, ready at once. */
      skills() { if (up()) for (const k of me().skills) { k.left = Math.min(9, k.left + 1); k.wait = 0; } },
      /** Everybody of the other side is seen for so long. */
      spot(secs: number) { if (up()) for (const s of all('theirs')) s.seen = Math.max(s.seen, Math.round(amount(secs, 0, 60) * HZ)); },
    };
  },
};
