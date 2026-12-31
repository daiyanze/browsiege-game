// What a mod may change in the unpacking. No page in here: the tests look at mods with it too.
import { ModKind, num, type ModOf } from '../../../shared/engine/mods';
import { change, like } from '../../../shared/mods/like';
import { amount, hooks } from '../../../shared/mods/rules';
import type { Ruling } from '../../../shared/mods/ruled';
import { ARMOR, BLAST, BODY, BURST, FLY, GUNS, HAMMER, HELMET, HZ, LAG, LENGTHS, MONEY, NIGHT, PIN, PRICES, QUIET, RULES, SKILLS, SMOKE, TOOL, WHITE, priced, type Buy } from './data';
import type { Event, Sim } from './sim';

type Side = 'mine' | 'theirs';
/** Where things stand on the belt is the page's, and how large a body is belongs to its picture. What goes too fast goes through walls. */
const fit = (k: string) => (['slot', 'r', 'eye', 'top', 'neck', 'eyeLow', 'topLow', 'neckLow', 'wide', 'headWide'].includes(k) ? null : k === 'speed' ? num(0.5, 12) : k === 'jump' ? num(1, 14) : undefined);
export const KIND = new ModKind({
  call: 'Unpack', api: 1,
  parts: {
    body: like(BODY, fit), guns: like(GUNS, (k) => (k === 'slot' ? null : k === 'pellets' ? num(1, 24, true) : k === 'zoom' ? num(5, 70) : undefined)),
    rules: like(RULES, (k) => (k === 'buy' ? num(2, 60) : undefined)), lengths: like(LENGTHS), money: like(MONEY), level: like(SKILLS),
    armor: like(ARMOR, (k) => (k === 'takes' ? num(0, 1) : undefined)), helmet: like(HELMET), tool: like(TOOL), night: like(NIGHT),
    hammer: like(HAMMER), pin: like(PIN), throw: like(FLY, (k) => (k === 'full' || k === 'short' ? num(2, 30) : k === 'bounce' || k === 'rub' ? num(0, 1) : undefined)), blast: like(BLAST), white: like(WHITE), smoke: like(SMOKE), burst: like(BURST), quiet: like(QUIET), lag: like(LAG),
    on: hooks('start', 'second', 'round', 'live', 'kill', 'hurt', 'bomb', 'won'),
  },
});
export function apply(m: ModOf<typeof KIND>): void {
  for (const [table, part] of [[BODY, m.body], [GUNS, m.guns], [RULES, m.rules], [LENGTHS, m.lengths], [MONEY, m.money], [SKILLS, m.level], [ARMOR, m.armor], [HELMET, m.helmet], [TOOL, m.tool], [NIGHT, m.night], [HAMMER, m.hammer], [PIN, m.pin], [FLY, m.throw], [BLAST, m.blast], [WHITE, m.white], [SMOKE, m.smoke], [BURST, m.burst], [QUIET, m.quiet], [LAG, m.lag]] as const) change(table, part);
  priced();
}

/** Without others at the table the player is always the first. */
const whose = (sim: Sim, id: number): Side => (sim.s.people[id].team === sim.s.people[0].team ? 'mine' : 'theirs');
export const ON: Ruling<Sim, Event, object> = {
  hz: HZ,
  names: (e, sim) => (e.t === 'round' || e.t === 'live' ? [e.t] : e.t === 'kill' ? ['kill', e.by < 0 ? null : whose(sim, e.by), e.gun, e.head, e.by === 0] : e.t === 'hit' ? e.id === 0 && ['hurt', e.dmg] : e.t === 'set' ? ['bomb', whose(sim, e.id)] : e.t === 'end' ? ['won', e.side === sim.side(sim.s.people[0]) ? 'mine' : 'theirs', e.why] : null),
  game: (sim) => {
    const me = () => sim.s.people[0], up = () => sim.s.phase !== 'over', team = (who?: Side) => (who ? sim.s.people.filter((p) => whose(sim, p.id) === (who === 'theirs' ? 'theirs' : 'mine')) : [me()]);
    return {
      get round() { return sim.s.round; }, get phase() { return sim.s.phase; }, get left() { return sim.s.t; }, get side() { return sim.side(me()); }, get mine() { return sim.s.score[me().team]; }, get theirs() { return sim.s.score[1 - me().team]; },
      get hp() { return me().hp; }, get money() { return me().money; }, get kills() { return me().kills; }, get up() { return [team('mine'), team('theirs')].map((t) => t.filter((p) => p.hp > 0).length); },
      /** For the player, or for everybody of a side. */
      pay(n: number, who?: Side) { if (up()) for (const p of team(who)) { p.money = Math.max(0, p.money); sim.earn(p, amount(n, -p.money, 1e5)); } },
      heal(n: number, who?: Side) { if (up()) for (const p of team(who)) if (p.hp > 0) p.hp = amount(p.hp + Math.round(amount(n, -1000, 1000)), 1, BODY.hp); },
      /** What the shop has, for nothing. */
      give(what: Buy, who?: Side) { if (up() && Object.hasOwn(PRICES, what)) for (const p of team(who)) if (p.hp > 0 && !sim.owns(p, what)) sim.give(p, what); },
    };
  },
};
