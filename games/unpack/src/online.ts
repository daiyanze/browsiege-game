// Unpack with friends: up to eight, on one side or on both. The computer has everybody else.
import { both, room, sit, type LiveGame } from '../../../shared/online';
import { num, one, whole } from '../../../shared/online/check';
import { CAST } from '../../../shared/content/cast';
import { Bots } from './bots';
import { FIRST, GUNS, HZ, LENGTHS, PRICES, SIZES, SKILLS, type Buy, type GunId, type Length, type Level, type Side } from './data';
import { MAPS, type MapId } from './map';
import { Sim, idle, type Input as Does } from './sim';

export interface Opts { level: Level; side: Side; length: Length; map: MapId; size: number; versus: boolean }
/** `above`: this one looks from above, and has only so much on screen. */
export type Input = Does & { above?: boolean };

/** A match with those who play it: the rules know nothing of who is a person. */
export class Round {
  sim: Sim;
  bots: Bots;
  people: number[];
  constructor(seed: number, picks: number[], { level, side, length, map, size, versus }: Opts, teams?: number[]) {
    const n = SIZES.find((s) => s >= size && s >= room(picks.length, versus, teams)) ?? SIZES[SIZES.length - 1];
    this.people = sit(picks.length, n, versus, teams);
    // With people on both sides neither has the better computer.
    this.even = both(this.people, n);
    this.level = level;
    this.sim = new Sim(seed, length, side, Object.fromEntries(this.people.map((s, i) => [s, picks[i]])), CAST.length, n, map);
    this.bots = new Bots(this.sim, seed + 1, (p) => SKILLS[p.team === 0 || this.even ? 'normal' : this.level]);
  }
  private even: boolean;
  private level: Level;
  step(inputs: Record<number, Input>): void {
    for (const p of this.people) { const i = inputs[p]; if (i) i.above ? this.bots.low.add(p) : this.bots.low.delete(p); }
    const all = this.bots.think(this.people);
    for (const p of this.people) all[p] = inputs[p] ?? idle(this.sim.s.people[p].yaw);
    this.sim.step(all);
  }
  keep() { const { sim, bots, people } = this; return { s: sim.s, tick: sim.tick, rng: sim.rng.state, bots: bots.keep(), people }; }
  take(o: ReturnType<Round['keep']>): void { const { sim } = this; sim.s = o.s; sim.tick = o.tick; sim.rng.state = o.rng; this.bots.take(o.bots); this.people = o.people; }
}

const GOODS = Object.keys(PRICES) as Buy[], ARMS = [...new Set([...Object.keys(GUNS), ...Object.values(FIRST)])] as GunId[];
export const online: LiveGame<Round, Input, number, Opts> = {
  seats: [1, 8],
  pick: (raw) => whole(raw, 0, CAST.length - 1) ?? 0,
  opts: (raw) => ({
    level: one(raw?.level, Object.keys(SKILLS) as Level[]) ?? 'normal', side: one(raw?.side, ['raid', 'guard'] as const) ?? 'raid', length: one(raw?.length, Object.keys(LENGTHS) as Length[]) ?? 'short',
    map: one(raw?.map, Object.keys(MAPS) as MapId[]) ?? 'beach', size: one(raw?.size, SIZES) ?? SIZES[0], versus: raw?.versus === true,
  }),
  start(seed, picks, opts, teams) { const round = new Round(seed, picks, opts, teams); return { sim: round, seats: [...round.people] }; },
  step: (r, inputs) => r.step(inputs),
  events: (r) => r.sim.events,
  gone(r, seat) { r.people = r.people.filter((p) => p !== seat); r.bots.low.delete(seat); },
  save: (r) => r.keep(),
  load: (r, s) => r.take(s),
  over: (r) => r.sim.s.phase === 'over',
  check(r) {
    const mx = num(r?.mx, -1, 1), mz = num(r?.mz, -1, 1), yaw = num(r?.yaw, -1e5, 1e5), pitch = num(r?.pitch, -2, 2), on = (k: string) => r[k] === true;
    if (mx === null || mz === null || yaw === null || pitch === null) return null;
    return {
      mx, mz, yaw, pitch, fire: on('fire'), use: on('use'), reload: on('reload'), jump: on('jump'), duck: on('duck'), walk: on('walk'), zoom: on('zoom'), drop: on('drop'), above: on('above'),
      slot: one(r.slot, [1, 2, 3, 4] as const) ?? undefined, hold: one(r.hold, ARMS) ?? undefined, buy: one(r.buy, GOODS) ?? undefined,
    };
  },
  hold: ({ slot, hold, buy, drop, jump, ...i }) => i,
  every: HZ / 30,
  glide: ['x', 'y', 'z', 'pitch', 'kick'],
  turn: ['yaw'],
  leap: 1.2,
};
