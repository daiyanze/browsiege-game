// Pulling the Plug with friends: up to eight, as many as a room holds. The computer has everybody else.
import { Rng } from '../../../shared/engine';
import { both, sit, type LiveGame } from '../../../shared/online';
import { num, one, whole } from '../../../shared/online/check';
import { CAST, HEROES, HZ, PLUGIN_IDS, type HeroId, type Role } from './data';
import { Sim, idle, type Input } from './sim';
import { hyp } from '../../../shared/content/hyp';

export interface Opts { level: number; versus: boolean }
export const SIDE = 5;
const ROLES = [...new Set(CAST.map((h) => HEROES[h].role))] as Role[];
const ORDER = new Set(['', ...PLUGIN_IDS.flatMap((id) => [`buy:${id}`, `sell:${id}`]), 'perk:0', 'perk:1', 'say:come', 'say:back', 'say:boss']);

/** Whom people have picked, and whoever a side still lacks: one of each kind, and nobody twice as long as that can be. */
export function sides(seed: number, picks: HeroId[], seats: number[]): HeroId[] {
  const rng = new Rng(seed), all: HeroId[] = [], taken = new Set(picks);
  for (const side of [0, 1]) {
    const mine = picks.filter((_, i) => Math.floor(seats[i] / SIDE) === side), roles = ROLES.filter((r) => !mine.some((h) => HEROES[h].role === r));
    for (let p = side * SIDE; p < (side + 1) * SIDE; p++) {
      const i = seats.indexOf(p);
      if (i >= 0) { all.push(picks[i]); continue; }
      const role = roles.shift()!, of = rng.shuffle(CAST.filter((h) => HEROES[h].role === role)), who = of.find((h) => !taken.has(h)) ?? of[0];
      taken.add(who);
      all.push(who);
    }
  }
  return all;
}

export const online: LiveGame<Sim, Input, HeroId, Opts> = {
  seats: [1, 8],
  pick: (raw) => one(raw, CAST) ?? 'badger',
  opts: (raw) => ({ level: whole(raw?.level, 0, 2) ?? 1, versus: raw?.versus === true }),
  start(seed, picks, { level, versus }, teams) {
    const people = sit(picks.length, SIDE, versus, teams);
    // With people on both sides neither has the better computer.
    const sim = new Sim({ seed, hero: picks[0], level: both(people, SIDE) ? 1 : level, picks: sides(seed, picks, people), people });
    return { sim, seats: people.map((i) => sim.s.players[i].id) };
  },
  // Whoever does not answer for a moment stands still: the computer takes over only from those who have gone.
  step: (sim, inputs) => sim.step(Object.fromEntries(sim.s.players.filter((p) => p.human).map((p) => [p.id, inputs[p.id] ?? idle()]))),
  events: (sim) => sim.events,
  gone(sim, seat) { sim.unit(seat)!.hero!.human = false; },
  save: (sim) => sim.whole(),
  load: (sim, s) => sim.take(s),
  over: (sim) => sim.s.won >= 0,
  check(r) {
    const mx = num(r?.mx, -1, 1), my = num(r?.my, -1, 1), ax = num(r?.ax, -1, 1), ay = num(r?.ay, -1, 1), cast = whole(r?.cast, -1, 2);
    if (mx === null || my === null || ax === null || ay === null || cast === null) return null;
    const d = Math.max(1, hyp(mx, my));
    return { mx: mx / d, my: my / d, ax, ay, hit: r.hit === true, cast, home: r.home === true, order: ORDER.has(r.order) ? r.order : '' };
  },
  hold: (i) => ({ ...i, cast: -1, home: false, order: '' }),
  hz: HZ,
  every: HZ / 30,
  glide: ['x', 'y', 'px', 'py'],
  turn: ['look'],
  leap: 120,
};
