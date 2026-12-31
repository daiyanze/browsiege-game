// What a mod may change in the climb. No page in here: the tests look at mods with it too.
import { ModKind, flag, group, list, num, pick, type Fault, type ModOf, type Of } from '../../../shared/engine/mods';
import { change, like } from '../../../shared/mods/like';
import { amount, hooks } from '../../../shared/mods/rules';
import type { Ruling } from '../../../shared/mods/ruled';
import { CRUMBLE, DROP, FLOOR, HZ, MOVE, PLANS, STOMP, W, tune, type Plan } from './data';
import type { Ev, Sim } from './sim';
import { Tower } from './tower';

const part = group({ x: num(0, W - 80), w: num(80, 500), h: num(20, FLOOR) }, { kind: pick(['plain', 'crumble', 'slide', 'lift']), by: num(20, 320), secs: num(1.5, 20), spring: num(20, W - 20) });
const floor = group({ parts: list(part, 2, 8) }, { lines: list(group({ x: num(10, W - 10), from: num(20, 280), to: num(60, FLOOR) }), 0, 4), hard: flag() });
export const KIND = new ModKind({
  call: 'Climb', api: 1,
  parts: {
    limit: num(3, 300, true), move: like(MOVE), stomp: like(STOMP), crumble: like(CRUMBLE), popups: like(DROP),
    /** Instead of the game's own floors. Whatever is 300 high is where the next one begins. */
    floors: list(floor, 2, 24),
    on: hooks('start', 'second', 'done', 'stomp', 'hit'),
  },
  check: (m) => (m.floors ? wrong(m.floors.map(planOf), m.floors.some((f) => f.parts.some((p) => (p.kind === 'slide' || p.kind === 'lift') && !(p.by && p.secs)))) : []),
});
type Mod = ModOf<typeof KIND>;
type Floor = Of<typeof floor>;
const planOf = (f: Floor): Plan => ({ hard: !!f.hard, lines: f.lines ?? [], parts: f.parts.map((p) => ({ ...p, kind: p.kind ?? 'plain' })) });

/** As games/climb/test.mjs asks of the game's own floors: any can follow any other, either way round. */
function wrong(plans: Plan[], still: boolean): Fault[] {
  const faults: Fault[] = [];
  if (still) faults.push({ at: 'floors', text: 'has a slide or a lift without by and secs' });
  if (plans.filter((p) => !p.hard).length < 2) faults.push({ at: 'floors', text: 'needs at least two without hard: only those are on the first ten floors' });
  plans.forEach((p, i) => {
    if (!p.parts.some((q) => q.h === FLOOR)) faults.push({ at: `floors[${i}].parts`, text: `needs one with h of ${FLOOR}, where the next floor begins` });
    for (const q of p.parts) if (q.x + q.w > W) faults.push({ at: `floors[${i}].parts`, text: `has one that ends right of ${W}` });
    p.lines.forEach((l, n) => { if (l.from >= l.to - 40 || !p.parts.some((q) => q.h === l.to && q.x <= l.x - 18 && q.x + q.w >= l.x + 18)) faults.push({ at: `floors[${i}].lines[${n}]`, text: 'has to end at a part: the same h as its to, and wide enough on both sides of x' }); });
  });
  if (faults.length) return faults;
  plans.forEach((a, i) => plans.forEach((b, n) => {
    if (faults.length) return;
    for (const m of [false, true]) {
      const t = new Tower(1, 3, [{ plan: a, mirror: false }, { plan: b, mirror: m }, { plan: a, mirror: false }]);
      if (t.toTop().some((c) => c === Infinity)) return void faults.push({ at: `floors[${n}]`, text: `cannot be climbed from everywhere when it comes after floors[${i}]${m ? ', mirrored' : ''}` });
    }
  }));
  return faults;
}
export function apply(m: Mod): void {
  tune(m);
  change(MOVE, m.move); change(STOMP, m.stomp); change(CRUMBLE, m.crumble); change(DROP, m.popups);
  if (m.floors) PLANS.splice(0, PLANS.length, ...m.floors.map(planOf));
}

export const RULES: Ruling<Sim, Ev, object> = {
  hz: HZ,
  names: (e) => (e.e === 'done' ? ['done', e.id] : e.e === 'stomp' || e.e === 'hit' ? [e.e, e.id, e.by] : null),
  game: (sim) => {
    const of = (id: unknown) => sim.s.racers.find((r) => r.id === id && !r.done);
    return {
      get floors() { return sim.tower.floors; },
      /** Number 0 is the player. */
      get racers() { return sim.s.racers.map((r) => ({ id: r.id, hero: r.hero, floor: sim.tower.floorAt(r.y), rank: sim.rankOf(r.id), done: !!r.done })); },
      push(id: number, vx: number, vy: number) { const r = of(id); if (r) { r.vx += amount(vx, -2000, 2000); r.vy += amount(vy, -2500, 2500); if (vy < 0) { r.on = -1; r.rope = -1; } } },
      stun(id: number, secs: number) { const r = of(id); if (r) r.stun = Math.round(amount(secs, 0, 5) * HZ); },
      safe(id: number, secs: number) { const r = of(id); if (r) r.safe = Math.round(amount(secs, 0, 60) * HZ); },
      /** A popup falls on whatever is below, from above where this one is. */
      drop(id: number) { const r = of(id); if (r && sim.s.drops.length < 40) { const floor = Math.floor(sim.tower.floorAt(r.y)); sim.s.drops.push({ id: sim.s.made++, x: amount(r.x, 60, W - 60), y: r.y - DROP.above, end: sim.tower.y(Math.max(0, floor)), wait: Math.round(DROP.warn * HZ) }); } },
    };
  },
};
