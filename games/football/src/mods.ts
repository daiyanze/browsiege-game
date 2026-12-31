// What a mod may change on the pitch. No page in here: the tests look at mods with it too.
import { ModKind, group, num, type ModOf } from '../../../shared/engine/mods';
import { change, like } from '../../../shared/mods/like';
import { amount, hooks } from '../../../shared/mods/rules';
import type { Ruling } from '../../../shared/mods/ruled';
import { BALL, HZ, PLAY, SKILLS, tune } from './data';
import type { Event, Sim } from './sim';

type Side = 'mine' | 'theirs';
export const KIND = new ModKind({
  call: 'Football', api: 1,
  parts: {
    /** Half its width, and its height. */
    goal: group({}, { half: num(2.5, 12), high: num(2.5, 8) }),
    ball: group({}, { gravity: num(4, 40), bounce: num(0, 0.95), grip: num(0, 1), roll: num(1, 20), air: num(0, 0.03), curl: num(0, 4), calm: num(0.1, 2) }),
    play: group({}, { pace: num(5, 22), quick: num(0, 12), shot: num(15, 55), power: num(0, 30), tackle: num(0, 1), fouls: num(0, 10), cards: num(0, 5) }),
    /** From 0 to 1; 0.5 is the ordinary player. */
    animals: like(SKILLS, (_, v) => (typeof v === 'number' ? num(0, 1) : undefined)),
    on: hooks('start', 'second', 'goal', 'save', 'miss', 'tackle', 'foul', 'offside', 'half'),
  },
});
export function apply(m: ModOf<typeof KIND>): void {
  tune(m);
  for (const [table, part] of [[BALL, m.ball], [PLAY, m.play], [SKILLS, m.animals]] as const) change(table, part);
}

const side = (team: number): Side => (team ? 'theirs' : 'mine'), team = (who: Side): 0 | 1 => (who === 'theirs' ? 1 : 0);
export const RULES: Ruling<Sim, Event, object> = {
  hz: HZ,
  names: (e, sim) => { const of = (id: number) => side(sim.s.players[id].team); return e.e === 'goal' ? ['goal', side(e.team), e.own] : e.e === 'save' || e.e === 'tackle' || e.e === 'offside' ? [e.e, of(e.id)] : e.e === 'foul' ? ['foul', of(e.id), e.card] : e.e === 'miss' ? ['miss', side(e.team)] : e.e === 'half' ? ['half'] : null; },
  game: (sim) => {
    const up = () => sim.s.phase !== 'over';
    return {
      get half() { return sim.s.half; }, get secs() { return sim.s.clock / HZ; }, get length() { return sim.setup.half; }, get mine() { return sim.s.score[0]; }, get theirs() { return sim.s.score[1]; }, get ball() { return sim.ours() ? 'mine' : 'theirs'; },
      /** Goals more, or fewer. */
      score(who: Side, n: number) { if (up()) sim.s.score[team(who)] = Math.round(amount(sim.s.score[team(who)] + amount(n, -99, 99), 0, 99)); },
      /** What breath a side gets back, or loses, as a share of all of it. */
      breath(who: Side, share: number) { if (up()) for (const p of sim.side(team(who))) p.breath = amount(p.breath + amount(share, -1, 1), 0.15, 1); },
      /** Yellow cards are forgotten. */
      forgive(who: Side) { if (up()) for (const p of sim.side(team(who))) p.yellow = false; },
    };
  },
};
