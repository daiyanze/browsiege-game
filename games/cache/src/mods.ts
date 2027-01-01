// What a mod may change in the cache. No page in here: the tests look at mods with it too.
import { ModKind, group, num, type ModOf } from '../../../shared/engine/mods';
import { change, like } from '../../../shared/mods/like';
import { amount, hooks } from '../../../shared/mods/rules';
import type { Ruling } from '../../../shared/mods/ruled';
import { ALL, ALONE, COL, LEVELS, NEED, POINTS, POP, PRESS, REST, ROW, TIME, HZ, colour, special } from './data';
import type { Ev, Sim } from './sim';

const KINDS = { row: ROW, col: COL, pop: POP, all: ALL } as const;
type Kind = keyof typeof KINDS;
const called = (k: number): Kind => (Object.keys(KINDS) as Kind[]).find((n) => KINDS[n] === k) ?? 'all';
/** The same limits for all numbers of a table. */
const flat = (low: number, high: number, all = false) => (k: string) => (k ? num(low, high, all) : undefined);
export const KIND = new ModKind({
  call: 'Cache', api: 1,
  parts: {
    /** Seconds of a versus and of a timed game. */
    time: like(TIME, flat(20, 900, true)),
    /** Stones that fill each skill, what one stone, a move that is left and a file are worth, and what "slow down" gives. */
    need: like(NEED, flat(3, 300, true)), points: like(POINTS, flat(0, 5000, true)), rest: like(REST, flat(0, 30, true)),
    /** How much it takes to send a grey row, how many at once, and seconds on their way. */
    press: like(PRESS, (k) => (k === 'power' ? num(1, 20, true) : k === 'most' ? num(0, 6, true) : k ? num(0.2, 20) : undefined)),
    /** For every level: times its moves, its stones to collect and the strength of the popups. */
    levels: group({}, { steps: num(0.3, 5), want: num(0, 5), foe: num(0.1, 8) }),
    on: hooks('start', 'second', 'clear', 'made', 'skill', 'file', 'down', 'press', 'won', 'lost'),
  },
});
export function apply(m: ModOf<typeof KIND>): void {
  for (const [table, part] of [[TIME, m.time], [NEED, m.need], [ALONE, m.need], [POINTS, m.points], [REST, m.rest], [PRESS, m.press]] as const) change(table, part);
  const { steps = 1, want = 1, foe = 1 } = m.levels ?? {};
  for (const l of LEVELS) { l.steps = Math.max(1, Math.round(l.steps * steps)); if (l.want) l.want = l.want.map((n) => Math.ceil(n * want)); if (l.foe) l.foe.hp = Math.max(1, Math.round(l.foe.hp * foe)); }
}

type Side = 'mine' | 'theirs';
export const RULES: Ruling<Sim, Ev, object> = {
  hz: HZ,
  names: (e) => { const whose = (p: number): Side => (p ? 'theirs' : 'mine'); return e.e === 'clear' ? ['clear', e.at.length, e.chain, whose(e.p)] : e.e === 'made' ? ['made', called(e.k), whose(e.p)] : e.e === 'skill' ? ['skill', whose(e.p)] : e.e === 'file' || e.e === 'down' ? [e.e] : e.e === 'press' ? ['press', e.n, whose(e.p)] : e.e === 'over' ? [e.won === 0 ? 'won' : 'lost'] : null; },
  game: (sim) => {
    const s = () => sim.s, on = () => s().phase === 'play', of = (who: unknown) => s().people.filter((p) => (who === 'theirs' ? p.id > 0 : !p.id));
    return {
      get mode() { return s().mode; }, get level() { return s().level + 1; }, get score() { return s().people[0].score; }, get best() { return Math.max(0, ...of('theirs').map((p) => p.score)); }, get steps() { return s().steps; }, get clock() { return Math.round(s().clock / HZ); }, get charge() { return s().people[0].charge; },
      points(n: number, who?: Side) { if (on()) for (const p of of(who)) p.score = Math.max(0, Math.round(p.score + amount(n, -1e6, 1e6))); },
      /** Stones towards the skill. */
      fill(n: number, who?: Side) { if (on()) for (const p of of(who)) p.charge = Math.max(0, Math.round(p.charge + amount(n, 0, 300))); },
      more(n: number) { if (on() && s().mode === 'level') s().steps = Math.min(999, s().steps + Math.round(amount(n, 0, 99))); },
      time(secs: number) { if (on() && (s().mode === 'duel' || s().mode === 'rush')) s().clock = Math.max(HZ, s().clock + Math.round(amount(secs, -60, 120) * HZ)); },
      /** Turns some stones into special ones, once the board is still. */
      give(what: Kind, n = 1, who?: Side) { if (!on() || !(what in KINDS)) return; for (const p of of(who)) for (let i = Math.round(amount(n, 0, 20)); i--;) { const free = p.cells.flatMap((c, j) => (colour(c) >= 0 && !special(c) && !p.gone.includes(j) ? [j] : [])); if (free.length) { const j = sim.pick(free); p.cells[j] = what === 'all' ? ALL : colour(p.cells[j]) | KINDS[what]; } } },
      stop(secs: number, who?: Side) { if (on()) for (const p of of(who)) p.ice = Math.max(p.ice, Math.round(amount(secs, 0, 20) * HZ)); },
    };
  },
};
