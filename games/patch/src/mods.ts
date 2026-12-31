// What a mod may change on patch day. No page in here: the tests look at mods with it too.
import { ModKind, num, type ModOf } from '../../../shared/engine/mods';
import { change, like } from '../../../shared/mods/like';
import { amount, hooks } from '../../../shared/mods/rules';
import type { Ruling } from '../../../shared/mods/ruled';
import { BETTER, BUILDS, EFFECT, EXTS, HEROES, INCOME, KEYS, MINE, MORE, RES, SKILL, START, TRADE, UNITS, tune, type Res, type UnitId } from './data';
import { put, type Game, type News } from './rules';

type Side = 'mine' | 'theirs';
export const KIND = new ModKind({
  call: 'PatchDay', api: 1,
  parts: {
    /** What a second hero costs, how many a side has at most, and the rounds that a hotkey lasts. */
    heroCost: num(0, 50000, true), most: num(1, 6, true), lasts: num(1, 20, true),
    /** The steps of a day, ten to a tile of grass, and how far one sees. */
    day: num(50, 1000, true), sight: num(2, 15, true),
    units: like(UNITS, (k) => (k === 'tier' ? null : k === 'speed' ? num(1, 12, true) : k === 'grow' ? num(0, 100, true) : undefined)), better: like(BETTER, (k) => (k === 'speed' ? num(0, 5, true) : k === 'hp' || k === 'dmg' || k === 'cost' ? num(1, 5) : undefined)),
    heroes: like(HEROES, (k, v) => (typeof v === 'number' ? num(0, 20, true) : k === 'shoots' ? null : undefined)), skill: like(SKILL), keys: like(KEYS, (k) => (k === 'level' ? null : undefined)), effect: like(EFFECT, (_, v) => (typeof v === 'number' ? num(0.02, 0.9) : undefined)), exts: like(EXTS, (k) => (k === 'rank' ? null : undefined)),
    builds: like(BUILDS), income: like(INCOME), more: like(MORE), mine: like(MINE), trade: like(TRADE), first: like(START),
    on: hooks('start', 'day', 'patch', 'take', 'fight', 'beaten', 'level', 'town'),
  },
});
export function apply({ most, ...m }: ModOf<typeof KIND>): void {
  tune({ heroCost: m.heroCost, lasts: m.lasts, day: m.day, sight: m.sight, heroes: most });
  for (const [table, part] of [[UNITS, m.units], [BETTER, m.better], [HEROES, m.heroes], [SKILL, m.skill], [KEYS, m.keys], [EFFECT, m.effect], [EXTS, m.exts], [BUILDS, m.builds], [INCOME, m.income], [MORE, m.more], [MINE, m.mine], [TRADE, m.trade], [START, m.first]] as const) change(table, part);
}

export const ON: Ruling<Game, News, object> = {
  hz: Infinity, step: ['order', 'settle'], events: 'news',
  names: (e, run) => { const of = (id: string): Side | null => { const h = run.g.heroes.find((h) => h.id === id); return h ? (h.side === run.g.human ? 'mine' : 'theirs') : null; }; return e.k === 'day' ? ['day', e.day] : e.k === 'patch' || e.k === 'fight' ? [e.k] : e.k === 'take' ? ['take', of(e.hero), e.node.k] : e.k === 'beaten' ? ['beaten', of(e.hero)] : e.k === 'level' ? ['level', of(e.hero), e.level] : e.k === 'town' ? ['town', e.by === run.g.human ? 'mine' : 'theirs'] : null; },
  game: (run) => {
    const g = () => run.g, up = () => g().over < 0, team = (who: Side) => (who === 'theirs' ? 1 - g().human : g().human) as 0 | 1;
    return {
      get day() { return g().day; }, get turn() { return g().turn === g().human ? 'mine' : 'theirs'; }, get store() { return { ...g().players[g().human].res }; }, get level() { return run.mine(g().human)[0]?.level ?? 0; }, get fighting() { return !!g().fight; },
      /** Bytes, code, pixels or keys. */
      pay(what: Res, n: number, who: Side = 'mine') { if (up() && RES.includes(what)) { const r = g().players[team(who)].res; r[what] = Math.round(amount(r[what] + amount(n, -1e6, 1e6), 0, 1e6)); } },
      /** New troops wait at home. */
      troops(unit: UnitId, n: number, who: Side = 'mine') { const t = run.town(team(who))[0], k = Math.round(amount(n, 0, 1000)); if (up() && !g().fight && t && k && Object.hasOwn(UNITS, unit)) put(t.guard, { unit, up: false, n: k }); },
      /** For the first hero of a side. */
      learn(n: number, who: Side = 'mine') { const h = run.mine(team(who))[0]; if (up() && h && n > 0) run.xp(h, amount(n, 0, 3000)); },
      /** Steps that the heroes of a side can still go today. */
      steps(n: number, who: Side = 'mine') { if (up()) for (const h of run.mine(team(who))) h.steps = Math.round(amount(h.steps + amount(n, -5000, 5000), 0, 5000)); },
    };
  },
};
