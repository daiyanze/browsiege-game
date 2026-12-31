// What a mod may change on the island. No page in here: the tests look at mods with it too.
import { ModKind, group, list, num, pick, type ModOf } from '../../../shared/engine/mods';
import { change, like } from '../../../shared/mods/like';
import { amount, hooks } from '../../../shared/mods/rules';
import type { Ruling } from '../../../shared/mods/ruled';
import type { Dino } from './art';
import { BAG, BUILDS, CATAPULT, DINOS, FAN, FIRE, GEAR, HERDS, HZ, LEVELS, MAKES, ME, MEAL, MENDER, POWER, RAIDERS, SPIKES, TOUGH, TURRET, tune } from './data';
import type { Said, Sim } from './sim';

const KINDS = Object.keys(DINOS) as Dino[], MEAT = KINDS.filter((k) => DINOS[k].bite && k !== 'cache');
const TABLES = { me: ME, bag: BAG, builds: BUILDS, gear: GEAR, dinos: DINOS, meal: MEAL, fire: FIRE, turret: TURRET, catapult: CATAPULT, fan: FAN, mender: MENDER, spikes: SPIKES } as const;
/** How big somebody is belongs to the picture. */
const shape = <T extends object>(t: T) => like(t, (k) => (k === 'r' && (t as unknown) === DINOS ? null : undefined));
export const KIND = new ModKind({
  call: 'Island', api: 1,
  parts: {
    /** Seconds. */ day: num(10, 900), first: num(10, 900), night: num(10, 600), /** How long the mast calls. */ call: num(20, 600), /** Every how many nights the big one comes when there is no end. */ boss: num(1, 50, true), mast: num(10, 9999, true),
    me: shape(ME), bag: group({}, { wood: num(0, 999, true), stone: num(0, 999, true), food: num(0, 999, true) }), builds: shape(BUILDS), gear: shape(GEAR), dinos: shape(DINOS), meal: shape(MEAL), fire: shape(FIRE), turret: shape(TURRET), catapult: shape(CATAPULT), fan: shape(FAN), mender: shape(MENDER), spikes: shape(SPIKES),
    power: list(num(0.1, 20), 3, 3), tough: list(num(0.1, 20), 3, 3), levels: like(LEVELS),
    /** Seconds for one piece. */ makes: group({}, { garden: num(0.5, 200), mill: num(0.5, 200), quarry: num(0.5, 200) }),
    herds: list(group({ dino: pick(KINDS), n: num(0, 30, true) }), 0, 12),
    raiders: list(group({ dino: pick(MEAT) }, { from: num(1, 50, true), share: num(0.1, 100) }), 1, 10),
    on: hooks('start', 'second', 'night', 'day', 'dead', 'built'),
  },
  check: (m) => (m.raiders && !m.raiders.some((r) => (r.from ?? 1) === 1) ? [{ at: 'raiders', text: 'needs one from the first night on' }] : []),
});
export function apply(m: ModOf<typeof KIND>): void {
  tune(m);
  for (const k of Object.keys(TABLES) as (keyof typeof TABLES)[]) change(TABLES[k], m[k]);
  change(POWER, m.power); change(TOUGH, m.tough); change(LEVELS, m.levels);
  for (const [k, secs] of Object.entries(m.makes ?? {}) as ['garden', number][]) MAKES[k]![1] = secs;
  if (m.herds) HERDS.splice(0, HERDS.length, ...m.herds.map((h): [Dino, number] => [h.dino, h.n]));
  if (m.raiders) RAIDERS.splice(0, RAIDERS.length, ...m.raiders.map((r): [Dino, number, number] => [r.dino, r.from ?? 1, r.share ?? 1]));
}

export const RULES: Ruling<Sim, Said, object> = {
  hz: HZ,
  names: (e) => (e.e === 'night' || e.e === 'day' ? [e.e, e.n] : e.e === 'dead' || e.e === 'built' ? [e.e, e.what] : null),
  game: (sim) => {
    const on = () => sim.phase === 'play';
    return {
      get day() { return sim.day; }, get dark() { return sim.dark; }, get left() { return sim.left; }, get health() { return sim.me.hp; }, get bag() { return { ...sim.bag }; }, get kills() { return sim.kills; },
      give(what: 'wood' | 'stone' | 'food', n: number) { if (on() && Object.hasOwn(sim.bag, what)) sim.bag[what] = Math.round(amount(sim.bag[what] + amount(n, -999, 999), 0, 999)); },
      /** It cannot knock anybody out. */
      heal(n: number) { if (on() && sim.me.hp > 0) sim.me.hp = amount(sim.me.hp + amount(n, -999, 999), 1, ME.hp); },
      send(dino: Dino, n = 1) { if (on() && (MEAT.includes(dino) || dino === 'cache') && sim.beasts.length < 120) sim.send(dino, Math.round(amount(n, 0, 12))); },
      repair(n: number) { if (on()) for (const b of sim.builds) b.hp = amount(b.hp + amount(n, 0, 9999), 1, b.max); },
    };
  },
};
