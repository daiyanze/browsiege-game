// What a mod may change on the busy line. No page in here: the tests look at mods with it too.
import { ModKind, num, type ModOf } from '../../../shared/engine/mods';
import { change, like } from '../../../shared/mods/like';
import { amount, hooks } from '../../../shared/mods/rules';
import type { Ruling } from '../../../shared/mods/ruled';
import { ARMOR, ASSIST, BLAST, BODY, BURST, BURSTS, CAR, CHIPS, COST, DOWN, DRIVE, FALL, FITS, FLY, GARAGE, GUNS, HAMMER, HAUL, HZ, ITEM, JOB, LAG, NIGHT, PACK, PIN, POINTS, QUIET, RULES, RUN, SKILLS, SMOKE, TOOL, TOW, TRAFFIC, WHITE } from './data';
import type { Event, Sim } from './sim';

type Side = 'mine' | 'theirs';
/** How large things are belongs to their pictures. What goes too fast goes through walls. */
const body = (k: string) => (['r', 'eye', 'top', 'neck', 'eyeLow', 'topLow', 'neckLow', 'wide', 'headWide'].includes(k) ? null : k === 'speed' ? num(0.5, 12) : k === 'jump' ? num(1, 14) : undefined);
const cars = (k: string) => (['seats', 'long', 'wide', 'tall'].includes(k) ? null : k === 'top' ? num(1, 40) : k === 'soft' || k === 'hard' ? num(0, 1) : undefined);
const guns = (k: string) => (k === 'slot' || k === 'price' ? null : k === 'pellets' ? num(1, 24, true) : k === 'zoom' ? num(5, 70) : undefined);
export const KIND = new ModKind({
  call: 'Busyline', api: 1,
  parts: {
    body: like(BODY, body), guns: like(GUNS, guns), bursts: like(BURSTS, (k) => (k === 'v' ? num(5, 90) : k === 'r' ? num(0.5, 15) : undefined)), chips: like(CHIPS),
    rules: like(RULES, (k) => (k === 'most' ? num(1, 32, true) : k === 'contested' ? num(0, 1) : undefined)), traffic: like(TRAFFIC), run: like(RUN, (k) => (k === 'pace' ? num(0.5, 3) : undefined)), fall: like(FALL), points: like(POINTS), assist: like(ASSIST),
    armor: like(ARMOR, (k) => (k === 'price' ? null : k === 'takes' ? num(0, 1) : undefined)), night: like(NIGHT, (k) => (k === 'price' ? null : undefined)), tool: like(TOOL), hammer: like(HAMMER), pin: like(PIN), blast: like(BLAST), white: like(WHITE), smoke: like(SMOKE), burst: like(BURST), quiet: like(QUIET), lag: like(LAG),
    throw: like(FLY, (k) => (k === 'full' || k === 'short' ? num(2, 30) : k === 'bounce' || k === 'rub' ? num(0, 1) : undefined)),
    fits: like(FITS), jobs: like(JOB), items: like(ITEM, (k) => (k === 'wide' ? null : k === 'pace' ? num(0.5, 3) : k === 'zoom' ? num(5, 60) : undefined)), down: like(DOWN), tow: like(TOW, (k) => (k === 'pace' ? num(0.1, 2) : k === 'gap' ? null : undefined)), pack: like(PACK), cost: like(COST),
    cars: like(CAR, cars), garage: like(GARAGE, (k, v) => (typeof v === 'number' ? num(0, 4, true) : undefined)), haul: like(HAUL), drive: like(DRIVE, (k) => (k === 'high' ? num(10, 34) : k === 'stall' ? num(3, 20) : undefined)), level: like(SKILLS),
    on: hooks('start', 'second', 'kill', 'hurt', 'helped', 'taken', 'lost', 'points'),
  },
});
export function apply(m: ModOf<typeof KIND>): void {
  for (const [table, part] of [[BODY, m.body], [GUNS, m.guns], [BURSTS, m.bursts], [CHIPS, m.chips], [RULES, m.rules], [TRAFFIC, m.traffic], [RUN, m.run], [FALL, m.fall], [POINTS, m.points], [ASSIST, m.assist], [ARMOR, m.armor], [NIGHT, m.night], [TOOL, m.tool], [HAMMER, m.hammer], [PIN, m.pin], [BLAST, m.blast], [WHITE, m.white], [SMOKE, m.smoke], [BURST, m.burst], [QUIET, m.quiet], [LAG, m.lag], [FLY, m.throw], [FITS, m.fits], [JOB, m.jobs], [ITEM, m.items], [DOWN, m.down], [TOW, m.tow], [PACK, m.pack], [COST, m.cost], [CAR, m.cars], [GARAGE, m.garage], [HAUL, m.haul], [DRIVE, m.drive], [SKILLS, m.level]] as const) change(table, part);
}

/** Without others at the table the player is always the first. */
const mine = (sim: Sim) => sim.s.people[0].team, whose = (sim: Sim, team: number): Side => (team === mine(sim) ? 'mine' : 'theirs');
export const ON: Ruling<Sim, Event, object> = {
  hz: HZ,
  names: (e, sim) => (e.t === 'kill' ? ['kill', e.by < 0 ? null : whose(sim, sim.s.people[e.by].team), e.gun, e.head, e.by === 0] : e.t === 'hit' ? e.id === 0 && ['hurt', e.dmg] : e.t === 'up' ? ['helped', whose(sim, sim.s.people[e.id].team), e.by === 0] : e.t === 'taken' || e.t === 'lost' ? [e.t, e.at, whose(sim, e.team)] : e.t === 'score' ? e.id === 0 && ['points', e.n, e.why] : null),
  game: (sim) => {
    const me = () => sim.s.people[0], up = () => sim.s.over === null, side = (who: Side) => (who === 'theirs' ? 'theirs' : 'mine'), team = (who?: Side) => (who ? sim.s.people.filter((p) => whose(sim, p.team) === side(who)) : [me()]);
    return {
      get mine() { return sim.s.traffic[mine(sim)]; }, get theirs() { return sim.s.traffic[1 - mine(sim)]; }, get posts() { return sim.s.posts.map((p) => (p.team === null ? null : whose(sim, p.team))); },
      get hp() { return me().hp; }, get job() { return me().kit.job; }, get car() { return sim.s.cars[me().car]?.kind ?? null; },
      heal(n: number, who?: Side) { if (up()) for (const p of team(who)) if (p.hp > 0) p.hp = amount(p.hp + amount(n, -1000, 1000), 1, BODY.hp); },
      /** Traffic, which is what a side fights with. */
      lose(who: Side, n: number) { if (up()) sim.lose(side(who) === 'mine' ? mine(sim) : mine(sim) ? 0 : 1, amount(n, 0, 1e4)); },
      /** What a side has on wheels and in the air. */
      mend(n: number, who: Side = 'mine') { if (up()) for (const c of sim.s.cars) if (c.hp > 0 && whose(sim, c.team) === side(who)) c.hp = amount(c.hp + amount(n, -1e4, 1e4), 1, CAR[c.kind].hp); },
      /** Those who are waiting come back at once. */
      back(who: Side = 'mine') { if (up()) for (const p of team(who)) if (p.hp <= 0) p.back = 0; },
    };
  },
};
