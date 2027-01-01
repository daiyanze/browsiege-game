// Everyone Online with friends: up to eight, on one side or on both. The computer has the lanes that are left.
import { Rng } from '../../../shared/engine';
import { both, room, sit, type LiveGame } from '../../../shared/online';
import { num, one, whole } from '../../../shared/online/check';
import { Bot, MINDS } from './bots';
import { HANDICAP, HIRES, HOSTS, HZ, KINDS, LEVELS, MOST, SQUADS, YARD, drawn, type Level, type Squad } from './data';
import { Sim, type Order } from './sim';

export type Pick = Squad | 'drawn';
export interface Opts { level: Level; size: number; versus: boolean }
export interface Input { o: Order | null }
/** Steps in one while nobody has anything left to do before the wave. */
const HURRY = 14;

/** A round with those who play it: the rules know nothing of who is a person, or who can hardly wait. */
export class Round {
  sim: Sim;
  bots: Bot[];
  events: Sim['events'] = [];
  /** The people, and those of them who are done for this break. */
  people: number[]; ready: number[] = [];
  constructor(readonly seed: number, picks: Pick[], { level, size, versus }: Opts, teams?: number[]) {
    const rng = new Rng(seed), n = Math.min(MOST, Math.max(size, room(picks.length, versus, teams)));
    this.people = sit(picks.length, n, versus, teams);
    // Every team has as many different squads as it can have.
    const all: Pick[] = [];
    for (const team of [0, 1]) {
      const taken = picks.filter((_, i) => +(this.people[i] >= n) === team), left = SQUADS.filter((k) => !taken.includes(k));
      for (let p = team * n; p < (team + 1) * n; p++) { const i = this.people.indexOf(p); all.push(i >= 0 ? picks[i] : left.length ? left.splice(rng.int(left.length), 1)[0] : rng.pick([...SQUADS])); }
    }
    // With people on both sides neither has the better computer.
    const even = both(this.people, n), mind = (i: number): Level => (i < n || even ? 'normal' : level);
    this.sim = new Sim(seed, all.map((k, i) => ({ squad: k, kinds: k === 'drawn' ? drawn(rng) : undefined, human: true, more: i < n || even ? 0 : HANDICAP[level] })));
    this.bots = all.map((_, i) => new Bot(i, MINDS[mind(i)], seed)).filter((b) => !this.people.includes(b.me));
  }
  get hurried(): boolean { return this.sim.s.phase === 'break' && this.people.every((p) => this.ready.includes(p)); }
  step(inputs: Record<number, Input>): void {
    const { sim } = this;
    this.events = [];
    for (const [p, { o }] of Object.entries(inputs)) if (o) { if (o.do !== 'ready') sim.order(+p, o); else if (sim.s.phase === 'break' && !this.ready.includes(+p)) this.ready.push(+p); }
    // The clock runs for all alike, so nobody loses anything by it.
    for (let i = this.hurried ? HURRY : 1; i > 0; i--) {
      const was = sim.s.phase;
      for (const b of this.bots) b.act(sim);
      sim.events = this.events;
      sim.step();
      if (sim.s.phase !== was) { this.ready = []; break; }
    }
  }
}

const place = (v: unknown, most: number): number | null => { const n = num(v, 0, most - 1); return n === null ? null : Math.round(n * 2) / 2; };
function order(o: any): Order | null {
  const pet = whole(o?.pet, 1, 1e9), x = place(o?.x, YARD.w), y = place(o?.y, YARD.h), kind = one(o?.kind, KINDS), n = whole(o?.n, 0, HIRES.length - 1), part = one(o?.part, HOSTS);
  switch (o?.do) {
    case 'place': return kind && x !== null && y !== null ? { do: 'place', kind, x, y } : null;
    case 'move': return pet && x !== null && y !== null ? { do: 'move', pet, x, y } : null;
    case 'raise': case 'sell': return pet ? { do: o.do, pet } : null;
    case 'hire': return n === null ? null : { do: 'hire', n };
    case 'host': return part && { do: 'host', part };
    case 'thread': case 'boost': case 'ram': case 'ready': return { do: o.do };
    default: return null;
  }
}

export const online: LiveGame<Round, Input, Pick, Opts> = {
  seats: [1, MOST * 2],
  pick: (raw) => one(raw, [...SQUADS, 'drawn'] as const) ?? 'site',
  opts: (raw) => ({ level: one(raw?.level, LEVELS) ?? 'easy', size: whole(raw?.size, 1, MOST) ?? MOST, versus: raw?.versus === true }),
  start(seed, picks, opts, teams) { const round = new Round(seed, picks, opts, teams); return { sim: round, seats: [...round.people] }; },
  step: (r, inputs) => r.step(inputs),
  events: (r) => r.events,
  gone(r, seat) { r.people = r.people.filter((p) => p !== seat); r.ready = r.ready.filter((p) => p !== seat); r.bots.push(new Bot(seat, MINDS.normal, r.seed)); },
  save: (r) => ({ s: r.sim.keep(), bots: r.bots.map((b) => b.keep()), people: r.people, ready: r.ready }),
  load(r, s) { r.sim.take(s.s); r.bots = s.bots.map(Bot.from); r.people = s.people; r.ready = s.ready; },
  over: (r) => r.sim.s.phase === 'over',
  check: (raw) => (raw && typeof raw === 'object' && 'o' in raw ? { o: order(raw.o) } : null),
  hold: () => ({ o: null }),
  hz: HZ,
  every: Math.round(HZ / 15),
  glide: ['x', 'y'],
  leap: 0.45,
};
