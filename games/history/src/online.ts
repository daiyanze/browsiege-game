// The island with friends: up to four, one camp, one bag. More dinosaurs come; whoever falls is back at the camp after a while,
// and all is lost once nobody stands any more.
import type { LiveGame } from '../../../shared/online';
import { num, one, stick, whole } from '../../../shared/online/check';
import { BUILD_LIST, GEAR_LIST, H, W, type Mode } from './data';
import { Sim, idle, type Input } from './sim';

export interface Opts { mode: Mode; level: number }

export const online: LiveGame<Sim, Input, null, Opts> = {
  seats: [1, 4],
  pick: () => null,
  opts: (raw) => ({ mode: one(raw?.mode, ['rescue', 'endless'] as const) ?? 'rescue', level: whole(raw?.level, 0, 2) ?? 1 }),
  start: (seed, picks, opts) => ({ sim: new Sim({ seed, ...opts, people: picks.length }), seats: picks.map((_, i) => i) }),
  step: (sim, by) => sim.step(idle(), by),
  events: (sim) => sim.events,
  gone: (sim, seat) => sim.quit(seat),
  save: (sim) => sim.save(),
  load: (sim, s) => sim.adopt(s),
  over: (sim) => sim.phase !== 'play',
  check(r) {
    const to = stick(r), x = num(r?.at?.x, 0, W), y = num(r?.at?.y, 0, H), want = r?.want === null ? null : one(r?.want, [...BUILD_LIST, ...GEAR_LIST]) ?? undefined;
    if (!to) return null;
    return {
      ...to, at: x === null || y === null ? null : { x, y }, hit: r.hit === true, shoot: r.shoot === true, eat: r.eat === true, place: r.place === true, up: r.up === true, raze: r.raze === true,
      lay: r.lay === true, drag: r.drag === true, ...(r.undo === true && { undo: true }), ...(want !== undefined && { want }),
    };
  },
  hold: ({ x, y, at, hit, shoot, lay, drag }) => ({ ...idle(), x, y, at, hit, shoot, lay, drag }),
  every: 2,
  glide: ['x', 'y'],
  leap: 80,
};
