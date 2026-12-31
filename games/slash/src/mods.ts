// What a mod may change about the banners. No page in here: the tests look at mods with it too.
import { ModKind, list, num, type ModOf } from '../../../shared/engine/mods';
import { change, like } from '../../../shared/mods/like';
import { amount, hooks } from '../../../shared/mods/rules';
import type { Ruling } from '../../../shared/mods/ruled';
import { HEALTH, OFTEN, POINTS, RULES as LEVELS, WAVES, tune } from './data';
import { Sim, type Event } from './sim';

export const KIND = new ModKind({
  call: 'Slash', api: 1,
  parts: {
    health: num(1, 1000, true), /** Every `row` cuts in a row give `heal`, and count once more, up to `most` times. */ row: num(2, 100, true), heal: num(0, 1000), most: num(1, 20, true), /** With what share of its flight left an arrow is there to stay. */ shown: num(0.2, 1),
    levels: like(LEVELS, (k) => (k === 'beat' ? list(num(20, 150), 2, 2) : k === 'flight' ? num(50, 300, true) : k === 'good' ? num(4, 30) : k === 'perfect' ? num(1, 30) : k === 'hurt' || k === 'sorry' ? num(0, 1000) : k === 'boss' ? num(1, 60, true) : undefined)),
    /** How many beats each of the five waves has. */
    waves: list(num(4, 80, true), WAVES.length, WAVES.length),
    often: like(OFTEN, (k) => (k === 'more' ? num(0, 20) : k ? num(0, 1) : undefined)), points: like(POINTS),
    on: hooks('start', 'second', 'cut', 'hurt', 'blocked', 'kept', 'row', 'wave', 'boss'),
  },
});
export function apply(m: ModOf<typeof KIND>): void {
  tune(m);
  change(LEVELS, m.levels); change(OFTEN, m.often); change(POINTS, m.points);
  if (m.waves) WAVES.splice(0, WAVES.length, ...m.waves);
}

export const RULES: Ruling<Sim, Event, object> = {
  hz: 60,
  names: (e) => (e.e === 'cut' ? ['cut', e.note.kind, e.perfect] : e.e === 'hurt' || e.e === 'blocked' ? [e.e, e.why] : e.e === 'row' ? ['row', e.n] : e.e === 'wave' ? ['wave', e.n + 1] : e.e === 'kept' || e.e === 'boss' ? [e.e] : null),
  game: (sim) => {
    const s = () => sim.s, on = () => s().phase === 'run';
    return {
      get health() { return s().hp; }, get score() { return s().score; }, get row() { return s().row; }, get times() { return sim.times; }, get cuts() { return s().cuts; }, get shield() { return s().shield; },
      /** What is on its way, the next one first: which way it wants to be cut, and in how many seconds. */
      get banners() { return s().notes.map((n) => ({ kind: n.kind, way: n.ways[n.done], secs: (Sim.due(n) - s().tick) / 60 })); },
      points(n: number) { if (on()) s().score = Math.max(0, Math.round(s().score + amount(n, -1e5, 1e5))); },
      /** Less than nothing hurts. */
      heal(n: number) { if (on()) s().hp = amount(s().hp + amount(n, -1000, 1000), 0, HEALTH); },
      guard(yes: unknown = true) { if (on()) s().shield = !!yes; },
    };
  },
};
