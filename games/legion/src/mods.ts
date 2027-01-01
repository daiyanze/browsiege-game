// What a mod may change in the legion. No page in here: the tests look at mods with it too.
import { ModKind, group, list, num, pick, type ModOf } from '../../../shared/engine/mods';
import { change, like } from '../../../shared/mods/like';
import { amount, hooks } from '../../../shared/mods/rules';
import type { Ruling } from '../../../shared/mods/ruled';
import { ANIMALS, BOOST, FOES, HANDICAP, HIRES, HOST_STAT, HOST_UP, HZ, QUEUE, RAM, START, TABLE, THREAD, WAVE, tune } from './data';
import type { Ev, Sim } from './sim';

/** How big somebody is belongs to the picture. */
const fit = (k: string) => (k === 'size' || k === 'scale' || k === 'look' ? null : undefined);
const NAMES = Object.keys(FOES);
export const KIND = new ModKind({
  call: 'Legion', api: 1,
  parts: {
    /** Of the popups, against an army that has cost as much. Usually 0.62. */
    strength: num(0.1, 3), income: num(0, 500, true), sell: num(0, 1),
    /** Seconds before the first wave, between two, and until popups get angry. */
    prep: num(5, 300), rest: num(5, 180), late: num(5, 300),
    animals: like(ANIMALS, fit), table: like(TABLE), foes: like(FOES, fit), hires: like(HIRES), start: like(START), thread: like(THREAD), boost: like(BOOST), ram: like(RAM), host: like(HOST_STAT), hostUp: like(HOST_UP), handicap: group({}, { easy: num(-0.9, 5), normal: num(-0.9, 5), hard: num(-0.9, 5) }),
    /** What comes down each lane in the first waves, and how many. The others stay as they are. */
    waves: list(group({ foe: pick(NAMES), n: num(1, 30, true) }), 1, WAVE.length),
    on: hooks('start', 'second', 'wave', 'break', 'dead', 'leak', 'clear'),
  },
});
export function apply(m: ModOf<typeof KIND>): void {
  tune(m);
  for (const [table, part] of [[ANIMALS, m.animals], [TABLE, m.table], [FOES, m.foes], [HIRES, m.hires], [START, m.start], [THREAD, m.thread], [BOOST, m.boost], [RAM, m.ram], [HOST_STAT, m.host], [HOST_UP, m.hostUp], [HANDICAP, m.handicap]] as const) change(table, part);
  m.waves?.forEach((w, i) => { WAVE[i] = [w.n, w.foe]; });
}

/** Where the player sits: as in main.ts. */
const seat = (sim: Sim): number => (sim.s.n > 1 ? 1 : 0);
export const RULES: Ruling<Sim, Ev, object> = {
  hz: HZ,
  names: (e, sim) => (e.t === 'wave' ? ['wave', e.n] : e.t === 'break' ? ['break', e.n] : e.t === 'die' ? (e.foe && e.own === seat(sim) ? ['dead', e.kind] : null) : e.t === 'leak' ? (e.own === seat(sim) ? ['leak', e.kind] : null) : e.t === 'clear' && e.own === seat(sim) ? ['clear'] : null),
  game: (sim) => {
    const s = () => sim.s, me = () => s().players[seat(sim)], up = () => s().phase !== 'over';
    return {
      get wave() { return s().wave; }, get fighting() { return s().phase === 'fight'; }, get bytes() { return Math.floor(me().bytes); }, get band() { return Math.floor(me().band); }, get animals() { return me().pets.length; }, get kills() { return me().kills; }, get leaks() { return me().leaks; }, get host() { return s().teams[0].hp; },
      pay(n: number) { if (up()) me().bytes = amount(me().bytes + amount(n, -1e5, 1e5), 0, 1e6); },
      bandwidth(n: number) { if (up()) me().band = amount(me().band + amount(n, -1e5, 1e5), 0, 1e6); },
      /** For the host of the own side. It cannot take the last of it. */
      heal(n: number) { const t = s().teams[0]; if (up()) t.hp = amount(t.hp + amount(n, -1e5, 1e5), 1, t.base + t.up.hp * HOST_STAT.hpUp); },
      /** A hired popup for the next wave in the player's own lane, or in that of the one across. */
      hire(foe: string, n = 1, across = false) {
        const k = HIRES.findIndex((h) => h.foe === foe), to = seat(sim), from = across ? to : sim.f.rival(to), q = s().players[from].queue;
        for (let i = Math.round(amount(n, 0, QUEUE)); up() && k >= 0 && i > 0 && q.length < QUEUE; i--) q.push(k);
      },
    };
  },
};
