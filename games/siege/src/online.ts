// The front page with friends: up to four guard it together. The money, the animals and the blocks are everybody's.
import type { LiveGame } from '../../../shared/online';
import { one, whole } from '../../../shared/online/check';
import { KINDS, LEVELS } from './data';
import { HZ, Sim, type Order } from './sim';

export interface Opts { level: number }
export interface Input { o: Order | null }

function order(o: any): Order | null {
  const x = whole(o?.x, 0, 99), y = whole(o?.y, 0, 99), id = whole(o?.id, 1, 1e9), kind = one(o?.kind, KINDS);
  switch (o?.do) {
    case 'place': return kind && x !== null && y !== null ? { do: 'place', kind, x, y } : null;
    case 'move': return id && x !== null && y !== null ? { do: 'move', id, x, y } : null;
    case 'turn': case 'raise': case 'sell': return id ? { do: o.do, id } : null;
    case 'call': return { do: 'call' };
    default: return null;
  }
}

export const online: LiveGame<Sim, Input, null, Opts> = {
  seats: [1, 4],
  pick: () => null,
  opts: (raw) => ({ level: whole(raw?.level, 0, LEVELS.length - 1) ?? 0 }),
  start: (_, picks, { level }) => ({ sim: new Sim(LEVELS[level]), seats: picks.map((_, i) => i) }),
  step(sim, by) {
    // What was called or built belongs to this step, and a step forgets what was before it.
    const said = sim.events = [] as Sim['events'];
    for (const { o } of Object.values(by)) if (o) sim.order(o);
    sim.events = [];
    sim.step();
    sim.events = [...said, ...sim.events];
  },
  events: (sim) => sim.events,
  gone() {},
  save: (sim) => sim.s,
  load: (sim, s) => sim.adopt(s),
  over: (sim) => sim.s.phase === 'won' || sim.s.phase === 'lost',
  check: (raw) => (raw && typeof raw === 'object' && 'o' in raw ? { o: order(raw.o) } : null),
  hold: () => ({ o: null }),
  every: Math.round(HZ / 15),
  glide: ['x', 'y'],
  leap: 1,
};
