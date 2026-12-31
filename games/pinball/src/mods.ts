// What a mod may change on the tables. No page in here: the tests look at mods with it too.
import { ModKind, num, type ModOf } from '../../../shared/engine/mods';
import { change, like } from '../../../shared/mods/like';
import { amount, hooks } from '../../../shared/mods/rules';
import type { Ruling } from '../../../shared/mods/ruled';
import { AGAIN, FLIP, HARD, KICK, PLUNGE, PULL, PUSH, RING, SPRING, WORTH, tune } from './data';
import type { Ev, Sim } from './sim';

/** The same limits for all numbers of a table. */
const flat = (low: number, high: number) => (k: string) => (k ? num(low, high) : undefined);
/** Walls are thin: nothing may get faster than what they can stop, and a bigger ball does not fit through the lanes. */
export const KIND = new ModKind({
  call: 'Pinball', api: 1,
  parts: {
    size: num(1.2, 2.4), most: num(1, 20, true),
    spring: like(SPRING, flat(0, 0.95)), kick: like(KICK, flat(20, 400)), flip: like(FLIP, (k) => (k === 'up' ? num(6, 22) : k === 'back' ? num(4, 20) : k === 'high' ? num(0.2, 0.8) : k ? null : undefined)),
    plunger: like(PLUNGE, (k) => (k === 'secs' ? num(0.2, 4) : k ? null : undefined)), push: like(PUSH, (k) => (k === 'most' ? num(1, 50) : k === 'calm' ? num(0.1, 10) : flat(0, 200)(k))), magnets: like(PULL, (k) => (k === 'force' ? num(-2500, 2500) : flat(0.3, 12)(k))), ring: like(RING, flat(-4, 4)),
    hard: like(HARD, (k) => (k === 'balls' ? num(1, 20, true) : k === 'save' ? num(0, 60) : k === 'pull' ? num(50, 260) : undefined)), worth: like(WORTH), again: like(AGAIN, flat(0.5, 120)),
    on: hooks('start', 'second', 'hit', 'task', 'clear', 'ball', 'lost', 'tilt', 'shot'),
  },
});
export function apply(m: ModOf<typeof KIND>): void {
  tune(m);
  for (const [table, part] of [[SPRING, m.spring], [KICK, m.kick], [FLIP, m.flip], [PLUNGE, m.plunger], [PUSH, m.push], [PULL, m.magnets], [RING, m.ring], [HARD, m.hard], [WORTH, m.worth], [AGAIN, m.again]] as const) change(table, part);
}

export const RULES: Ruling<Sim, Ev, object> = {
  hz: 60,
  names: (e) => (e.e === 'hit' ? ['hit', e.tag] : e.e === 'task' ? ['task', e.n + 1] : e.e === 'clear' ? ['clear', e.n] : e.e === 'ball' ? ['ball', e.n] : e.e === 'lost' ? ['lost', e.left] : e.e === 'tilt' || e.e === 'shot' ? [e.e] : null),
  game: (sim) => {
    const s = () => sim.s, on = () => s().phase === 'play';
    return {
      get table() { return s().table; }, get score() { return s().score; }, get left() { return s().left; }, get balls() { return s().balls.length; }, get times() { return s().mult; }, get done() { return s().tasks; }, get hits() { return s().hits; },
      points(n: number) { if (on()) s().score = Math.max(0, Math.round(s().score + amount(n, -1e7, 1e7))); },
      /** More balls into this game at once, or for later. */
      more(n = 1) { if (on()) sim.more(Math.round(amount(n, 0, Math.max(0, 6 - s().balls.length)))); },
      extra(n = 1) { if (on()) s().left = Math.min(20, s().left + Math.round(amount(n, 0, 20))); },
      save(secs: number) { if (on()) s().save = Math.max(s().save, amount(secs, 0, 60)); },
      /** Pushes all balls: to the right and down. */
      blow(x: number, y: number) { if (on()) for (const b of s().balls) if (b.rail < 0 && b.hole < 0 && !sim.waits(b)) { b.vx += amount(x, -200, 200); b.vy += amount(y, -200, 200); } },
    };
  },
};
