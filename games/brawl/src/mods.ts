// What a mod may change in the brawl. No page in here: the tests look at mods with it too.
import { ModKind, group, list, num, pick, type ModOf } from '../../../shared/engine/mods';
import { change, like } from '../../../shared/mods/like';
import { amount, hooks } from '../../../shared/mods/rules';
import type { Ruling } from '../../../shared/mods/ruled';
import { DODGE, FLIGHT, FLOOR, HZ, MOVE, PLATS, SHIELD, SPOTS, STATS, SWINGS, TRICKS, tune, type Plat } from './data';
import type { Ev, Sim } from './sim';

const plat = group({ x: num(0, 1800), y: num(200, 1000), w: num(80, 1920) }, { h: num(20, 400), look: pick(['card', 'picture', 'button', 'tab']) });
export const KIND = new ModKind({
  call: 'Brawl', api: 1,
  parts: {
    lives: num(1, 99, true), time: num(20, 900, true),
    heroes: like(STATS), move: like(MOVE), swings: like(SWINGS), tricks: like(TRICKS), flight: like(FLIGHT), shield: like(SHIELD), dodge: like(DODGE),
    /** The first is the ground and nobody can drop through it. */
    plats: list(plat, 1, 12),
    on: hooks('start', 'second', 'ko', 'hit'),
  },
  check: (m) => (m.plats ?? []).flatMap((p, i) => [
    ...(p.x + p.w > 1920 ? [{ at: `plats[${i}]`, text: 'ends right of the page, which is 1920 wide' }] : []),
    ...(!i && (p.w < 700 || p.y < 600) ? [{ at: 'plats[0]', text: 'is the ground: it needs w of 700 or more and y of 600 or more' }] : []),
  ]),
});
export function apply(m: ModOf<typeof KIND>): void {
  tune(m);
  for (const [table, part] of [[STATS, m.heroes], [MOVE, m.move], [SWINGS, m.swings], [TRICKS, m.tricks], [FLIGHT, m.flight], [SHIELD, m.shield], [DODGE, m.dodge]] as const) change(table, part);
  if (!m.plats) return;
  const [ground, ...rest] = m.plats;
  Object.assign(FLOOR, { h: 76 }, ground, { solid: true, look: 'floor' });
  PLATS.splice(1, PLATS.length, ...rest.map((p): Plat => ({ h: 50, look: 'card', ...p })));
  // Everybody begins on the ground, each team on its side.
  SPOTS.forEach((s, i) => { const n = i % 6, half = FLOOR.w / 2 - 60, at = 40 + (n * (half - 40)) / 5; s[0] = Math.round(i < 6 ? FLOOR.x + at : FLOOR.x + FLOOR.w - at); s[1] = FLOOR.y; });
}

export const RULES: Ruling<Sim, Ev, object> = {
  hz: HZ,
  names: (e, sim) => (e.e === 'ko' ? ['ko', e.id, e.by] : e.e === 'hit' && sim.s.fighters[e.id] ? ['hit', e.id, e.by, e.dmg] : null),
  game: (sim) => {
    const all = () => sim.s.fighters, of = (id: unknown) => all().find((f) => f.id === id && !f.out);
    return {
      get lives() { return [...sim.s.lives]; }, get left() { return Math.ceil(sim.s.left / HZ); },
      /** Numbers 0 to 5 are blue and 6 to 11 orange. */
      get fighters() { return all().map((f) => ({ id: f.id, team: f.team, hero: f.hero, hurt: f.pct, x: f.x, y: f.y, out: !!f.out, kos: f.kos })); },
      give(team: number, lives: number) { if ((team === 0 || team === 1) && sim.s.phase === 'play') sim.s.lives[team] = Math.round(amount(sim.s.lives[team] + amount(lives, -99, 99), 1, 99)); },
      hurt(id: number, more: number) { const f = of(id); if (f) f.pct = amount(f.pct + amount(more, -999, 999), 0, 999); },
      push(id: number, vx: number, vy: number) { const f = of(id); if (f) { f.vx += amount(vx, -3000, 3000); f.vy += amount(vy, -3000, 3000); if (vy < 0) f.on = -1; } },
      ready(id: number) { const f = of(id); if (f) f.cd = 0; },
    };
  },
};
