// What a mod may change about the tabs. No page in here: the tests look at mods with it too.
import { ModKind, num, pick, type ModOf } from '../../../shared/engine/mods';
import { change, like } from '../../../shared/mods/like';
import { amount, hooks } from '../../../shared/mods/rules';
import type { Ruling } from '../../../shared/mods/ruled';
import { HZ, ICONS, LEVELS, MASKS, MORE, MOVES, POINTS, ROW, TIME, TOOLS, type Mask } from './data';
import type { Ev, Sim } from './sim';

/** How large a level is stays: it has to fit on a phone. */
const fit = (k: string) => ({ w: null, h: null, kinds: num(2, ICONS, true), cover: num(0, 0.6), pins: num(0, 20, true), walls: num(0, 20, true), move: pick(MOVES), mask: pick(Object.keys(MASKS) as Mask[]) })[k];
/** The same for each number of a table, which itself comes first and has no key. */
const all = (s: ReturnType<typeof num>) => (k: string) => (k ? s : undefined);
export const KIND = new ModKind({
  call: 'Pairs', api: 1,
  parts: {
    /** Seconds for each pair, pictures more or less, pairs in a row, points, and how often there is help. */
    time: like(TIME, all(num(0.5, 60))), more: like(MORE, all(num(-20, 20, true))), row: like(ROW), points: like(POINTS), tools: like(TOOLS, all(num(0, 99, true))),
    /** All 60, in order; {} leaves one as it is. */
    levels: like(LEVELS, fit),
    on: hooks('start', 'second', 'pair', 'opened', 'shuffled', 'hint', 'late'),
  },
});
export function apply(m: ModOf<typeof KIND>): void { for (const [table, part] of [[TIME, m.time], [MORE, m.more], [ROW, m.row], [POINTS, m.points], [TOOLS, m.tools], [LEVELS, m.levels]] as const) change(table, part); }

export const RULES: Ruling<Sim, Ev, object> = {
  hz: HZ,
  names: (e) => (e.e === 'pair' ? ['pair', e.row] : e.e === 'opened' ? ['opened', e.ids.length] : e.e === 'shuffled' || e.e === 'hint' || e.e === 'late' ? [e.e] : null),
  game: (sim) => {
    const s = () => sim.s, up = () => s().phase === 'play';
    return {
      get level() { return s().level; }, get left() { return s().left; }, get all() { return s().all; }, get secs() { return s().rest / HZ; }, get score() { return s().score; }, get row() { return s().row; },
      /** Seconds more or less. It cannot take the last one. */
      time(n: number) { if (up()) sim.gain(amount(n, -600, 600)); },
      points(n: number) { if (up()) s().score = Math.max(0, s().score + Math.round(amount(n, -10000, 10000))); },
      hint() { if (up()) sim.hint(); },
      shuffle() { if (up()) sim.shuffle(true); },
      /** Lets this many of those come up that are still loading. */
      open(n = 1) { if (up()) sim.open(s().at.flatMap((t, p) => (t?.cover ? [p] : [])).slice(0, Math.round(amount(n, 0, 200)))); },
      tools(hints: number, shuffles = 0) { if (!up()) return; s().hints = Math.min(99, s().hints + Math.round(amount(hints, 0, 99))); s().shuffles = Math.min(99, s().shuffles + Math.round(amount(shuffles, 0, 99))); },
    };
  },
};
