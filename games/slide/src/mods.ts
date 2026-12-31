// What a mod may change on the road. No page in here: the tests look at mods with it too.
import { ModKind, num, pick, type ModOf } from '../../../shared/engine/mods';
import { change, each, like } from '../../../shared/mods/like';
import { amount, hooks } from '../../../shared/mods/rules';
import type { Ruling } from '../../../shared/mods/ruled';
import { AHEAD, ARMS, BANG, BAR, BITE, BOSS, CARD, DUCK, FILM, FIND, FINDS, FOES, GATE, GIFT, GROW, GUNS, HALF, HARD, HEROES, HOOK, HZ, ICE, LEVEL, OWN, PIN, UPS, WALL, tune, type FindId, type FoeKind, type UpId } from './data';
import type { Ev, Sim } from './sim';

/** How wide things are belongs to the road. */
const fit = (k: string) => (k === 'w' || k === 'off' || k === 'slot' ? null : undefined);
export const KIND = new ModKind({
  call: 'Slide', api: 1,
  parts: {
    walk: num(1, 12), side: num(3, 40), health: num(10, 2000), again: num(1, 2000),
    /** What the gun of a friend does, as a share of one's own. Seconds a foe burns. How often a hit copies itself, how big a big one is, how much more a critical one does. */
    mate: num(0.02, 3), burn: num(0.2, 20), copy: num(0, 1), big: num(1, 10), crit: num(1, 20),
    guns: like(GUNS), own: each(HEROES, () => pick(ARMS)), gifts: like(GIFT), bite: like(BITE), hook: like(HOOK), duck: like(DUCK), ice: like(ICE), pin: like(PIN), level: like(LEVEL),
    hard: like(HARD), foes: like(FOES), bang: like(BANG), grow: like(GROW), items: like(UPS), finds: like(FINDS), find: like(FIND),
    cards: like(CARD, fit), walls: like(WALL, fit), gate: like(GATE, fit), bar: like(BAR), film: like(FILM, fit), boss: like(BOSS, fit),
    on: hooks('start', 'second', 'dead', 'hurt', 'joined', 'fell', 'gun', 'level', 'item', 'boss'),
  },
});
export function apply(m: ModOf<typeof KIND>): void {
  tune(m);
  for (const [table, part] of [[GUNS, m.guns], [OWN, m.own], [GIFT, m.gifts], [BITE, m.bite], [HOOK, m.hook], [DUCK, m.duck], [ICE, m.ice], [PIN, m.pin], [LEVEL, m.level], [HARD, m.hard], [FOES, m.foes], [BANG, m.bang], [UPS, m.items], [FINDS, m.finds], [FIND, m.find], [CARD, m.cards], [WALL, m.walls], [GATE, m.gate], [BAR, m.bar], [FILM, m.film], [BOSS, m.boss]] as const) change(table, part);
  if (m.grow) GROW.splice(0, GROW.length, ...m.grow);
}

export const RULES: Ruling<Sim, Ev, object> = {
  hz: HZ,
  names: (e) => (e.e === 'dead' ? ['dead', e.kind] : e.e === 'hurt' ? ['hurt', e.by] : e.e === 'joined' || e.e === 'fell' ? [e.e, e.hero] : e.e === 'gun' ? ['gun', e.gun, e.lv] : e.e === 'level' ? ['level', e.hero, e.lv] : e.e === 'up' ? ['item', e.up] : e.e === 'boss' ? ['boss'] : null),
  game: (sim) => {
    const s = () => sim.s, up = () => s().phase === 'run' || s().phase === 'boss';
    return {
      get way() { return s().at; }, get part() { return s().part + 1; }, get hp() { return s().hp; }, get kills() { return s().kills; }, get foes() { return s().foes.length; }, get team() { return s().team.map((m) => m.hero); }, get guns() { return s().arms.map((a) => a.gun); },
      /** It cannot take the last of it. */
      heal(n: number) { if (up() && n > 0) sim.heal(amount(n, 0, 2000)); else if (up()) s().hp = Math.max(1, s().hp + amount(n, -2000, 0)); },
      item(id: UpId) { if (up() && Object.hasOwn(UPS, id) && (s().ups[id] ?? 0) < UPS[id].top) sim.gain(id); },
      /** What otherwise lies on the road, at once. */
      find(kind: FindId) { if (up() && Object.hasOwn(FINDS, kind)) sim.take({ id: 0, kind, x: s().x, y: s().at }); },
      send(kind: FoeKind, n = 1) { if (up() && Object.hasOwn(FOES, kind)) for (let i = Math.round(amount(n, 0, 20)), k = i; i > 0 && s().foes.length < 150; i--) sim.foe(kind, ((i - 0.5) / k - 0.5) * 2 * (HALF - 1), s().at + AHEAD - 8 + (i % 3), s().part); },
    };
  },
};
