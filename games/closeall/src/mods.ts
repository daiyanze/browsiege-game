// What a mod may change in "close all". No page in here: the tests look at mods with it too.
import { ModKind, group, list, num, pick, type Fault, type ModOf, type Shape } from '../../../shared/engine/mods';
import { change, like } from '../../../shared/mods/like';
import { amount, hooks } from '../../../shared/mods/rules';
import type { Ruling } from '../../../shared/mods/ruled';
import { BOOST, BOSS, BURST, COOKIE, CUT, ENERGY, FOE, FOES, FORWARD, HZ, ITEMS, LEVELS, LOAD, POPUP, SLASH, SLIP, STATS, TIMER, VIDEO, WIDE, tune, type FoeId, type ItemId, type Stretch } from './data';
import type { Ev, Sim } from './sim';

const SIDES = ['right', 'left', 'both', 'top'] as const;
const TABLES = { heroes: STATS, foes: FOE, energy: ENERGY, forward: FORWARD, burst: BURST, boost: BOOST, load: LOAD, slip: SLIP, slash: SLASH, cut: CUT, popup: POPUP, cookie: COOKIE, timer: TIMER, video: VIDEO, boss: BOSS } as const;
/** `h`, `w` are how big the picture is, and where in it a blow hits belongs to the picture as well. */
const fit = (k: string): Shape<any> | null | undefined => (k === 'w' || k === 'h' || k === 'box' ? null : undefined);
const parts = Object.fromEntries(Object.entries(TABLES).map(([k, t]) => [k, like<object>(t, fit)])) as { [K in keyof typeof TABLES]: Shape<object> };
export const KIND = new ModKind({
  call: 'CloseAll', api: 1,
  parts: {
    ...parts, levels: like(LEVELS as unknown as Record<string, number>[]),
    tries: num(1, 99, true), coffee: num(1, 150), lag: num(30, 3000, true), drop: num(0, 1),
    /** Instead of the game's own. In the last one is the boss. */
    stretches: list(group({ waves: list(list(group({ foe: pick(FOES), n: num(1, 12, true) }, { from: pick(SIDES) }), 1, 6), 1, 8) }, { boxes: list(group({ x: num(60, WIDE - 60), y: num(0, 330) }, { gives: pick(ITEMS) }), 0, 8) }), 1, 10),
    on: hooks('start', 'second', 'gone', 'cleared', 'hit'),
  },
  check(m) {
    const all = m.stretches, faults: Fault[] = [];
    if (!all) return faults;
    all.forEach((s, i) => { const n = s.waves.flat().filter((g) => g.foe === 'boss').reduce((a, g) => a + g.n, 0); if (n !== +(i === all.length - 1)) faults.push({ at: `stretches[${i}].waves`, text: i === all.length - 1 ? 'is the last one and needs one boss' : 'has a boss, which only the last one may have' }); });
    return faults;
  },
});
export function apply(m: ModOf<typeof KIND>): void {
  for (const k of Object.keys(TABLES) as (keyof typeof TABLES)[]) change(TABLES[k], m[k]);
  change(LEVELS, m.levels);
  tune({ ...m, stretches: m.stretches?.map((s): Stretch => ({ waves: s.waves.map((w) => w.map((g) => [g.foe, g.n, g.from ?? (g.foe === 'boss' ? 'top' : 'both')])), boxes: (s.boxes ?? []).map((b) => [b.x, b.y, b.gives ?? '']) })) });
}

export const RULES: Ruling<Sim, Ev, object> = {
  hz: HZ,
  names: (e) => (e.e === 'gone' ? ['gone', e.kind] : e.e === 'cleared' ? ['cleared'] : e.e === 'hit' ? ['hit', e.id, e.by, e.dmg] : null),
  game: (sim) => {
    const on = () => !sim.s.over;
    return {
      get stretch() { return sim.s.at + 1; }, get wave() { return sim.s.wave + 1; }, get tries() { return sim.s.tries; }, get foes() { return sim.foes().length; }, get health() { return sim.me.hp; },
      /** Of everybody on the player's side. It cannot knock anybody out. */
      heal(n: number) { if (on()) for (const b of sim.heroes()) b.hp = amount(b.hp + amount(n, -999, 999), 1, b.max); },
      charge(n: number) { if (on()) for (const b of sim.heroes()) b.energy = amount(b.energy + amount(n, -150, 150), 0, ENERGY.full); },
      send(foe: FoeId, n = 1, from: (typeof SIDES)[number] = 'both') { if (on() && sim.s.locked && FOES.includes(foe) && foe !== 'boss' && foe !== 'box' && SIDES.includes(from) && sim.foes().length < 20) sim.arrive(foe, Math.round(amount(n, 0, 8)), from); },
      give(item: ItemId) { if (on() && ITEMS.includes(item) && sim.s.bag.length < 3) sim.s.bag.push(item); },
      slow(secs: number) { if (on()) sim.s.laggy = Math.round(amount(secs, 0, 60) * HZ); },
    };
  },
};
