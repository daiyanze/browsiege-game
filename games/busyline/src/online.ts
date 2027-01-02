// Busy Line with friends: as many as there are places on both sides, which takes a server; without one the room holds eight. The computer has everybody else.
import { both, room, sit, type LiveGame } from '../../../shared/online';
import { num, one, whole } from '../../../shared/online/check';
import { CAST } from '../../../shared/content/cast';
import { Bots } from './bots';
import { GEAR, HZ, JOBS, MAINS, PISTOLS, SIZES, SKILLS, TOSSES, TRAFFIC, type Kit, type Length, type Level } from './data';
import { NAMES } from './world';
import { Sim, idle, type Input } from './sim';

export interface Opts { level: Level; length: Length; size: number; vehicles: boolean; versus: boolean }
/** `above`: this one looks from above, and has only so much on screen. `quit`: goes down, to come back elsewhere. */
export type Does = Input & { above?: boolean; quit?: boolean };

/** As big a team as was picked, or the next one with a place for `each`. */
export const bigger = (size: number, each: number): number => SIZES.find((s) => s >= Math.max(size, each)) ?? SIZES[SIZES.length - 1];

/** A battle with those who play it: the rules know nothing of who is a person. */
export class Round {
  sim: Sim;
  bots: Bots;
  people: number[];
  /** Another device has led so far, so the computer's players have to look around first. */
  private new = false;
  constructor(seed: number, picks: number[], { level, length, size: wanted, vehicles, versus }: Opts, teams?: number[]) {
    const size = bigger(wanted, room(picks.length, versus, teams));
    this.people = sit(picks.length, size, versus, teams);
    // With people on both sides neither has the better computer.
    const even = both(this.people, size), sim = (this.sim = new Sim(seed, size, length, picks[0], CAST.length, vehicles));
    // Whoever had that animal on the same team takes the other one.
    this.people.forEach((id, i) => { const p = sim.s.people[id], o = sim.s.people.find((q) => q.team === p.team && q.hero === picks[i] && !this.people.slice(0, i).includes(q.id)); if (o) o.hero = p.hero; p.hero = picks[i]; });
    this.bots = new Bots(sim, seed + 1, (p) => SKILLS[p.team === 0 || even ? 'normal' : level]);
  }
  /** What everybody does in this step. */
  think(inputs: Record<number, Does>): Record<number, Input> {
    if (this.new) { this.new = false; this.bots.anew(); }
    for (const p of this.people) { const i = inputs[p]; if (i) i.above ? this.bots.low.add(p) : this.bots.low.delete(p); }
    const all = this.bots.think(this.people);
    for (const p of this.people) all[p] = inputs[p] ?? idle(this.sim.s.people[p].yaw);
    return all;
  }
  step(inputs: Record<number, Does>): void {
    const all = this.think(inputs);
    for (const p of this.people) if (inputs[p]?.quit) this.sim.quit(p);
    this.sim.step(all);
  }
  keep() { return { ...this.sim.keep(), people: this.people }; }
  take({ people, ...o }: ReturnType<Round['keep']>): void { this.sim.adopt(o); this.people = people; this.new = true; }
}

const kit = (r: any): Kit | null => {
  const job = one(r?.job, JOBS), main = one(r?.main, MAINS), pistol = one(r?.pistol, PISTOLS), toss = one(r?.toss, TOSSES), gear = one(r?.gear, GEAR);
  return job && main && pistol && toss && gear ? { job, main, pistol, toss, gear } : null;
};
export const online: LiveGame<Round, Does, number, Opts> = {
  seats: [1, SIZES[SIZES.length - 1] * 2],
  pick: (raw) => whole(raw, 0, CAST.length - 1) ?? 0,
  opts: (raw) => ({ level: one(raw?.level, Object.keys(SKILLS) as Level[]) ?? 'normal', length: one(raw?.length, Object.keys(TRAFFIC) as Length[]) ?? 'short', size: one(raw?.size, SIZES) ?? 16, vehicles: raw?.vehicles !== false, versus: raw?.versus === true }),
  start(seed, picks, opts, teams) { const round = new Round(seed, picks, opts, teams); return { sim: round, seats: [...round.people] }; },
  step: (r, inputs) => r.step(inputs),
  events: (r) => r.sim.events,
  gone(r, seat) { r.people = r.people.filter((p) => p !== seat); r.bots.low.delete(seat); },
  save: (r) => r.keep(),
  load: (r, s) => r.take(s),
  over: (r) => r.sim.s.over !== null,
  check(r) {
    const mx = num(r?.mx, -1, 1), mz = num(r?.mz, -1, 1), yaw = num(r?.yaw, -1e5, 1e5), pitch = num(r?.pitch, -2, 2), on = (k: string) => r[k] === true;
    if (mx === null || mz === null || yaw === null || pitch === null) return null;
    const at = whole(r.back?.at, -1, NAMES.length - 1), with_ = kit(r.back?.kit), go = num(r.drive?.go, -1, 1), turn = num(r.drive?.turn, -1, 1), up = num(r.up, -1, 1);
    return {
      mx, mz, yaw, pitch, fire: on('fire'), use: on('use'), reload: on('reload'), jump: on('jump'), duck: on('duck'), run: on('run'), zoom: on('zoom'), item: on('item'), pick: on('pick'), enter: on('enter'), above: on('above'), quit: on('quit'),
      slot: whole(r.slot, 1, 6) ?? undefined, drive: go === null || turn === null ? undefined : { go, turn }, up: up ?? undefined, back: at === null ? undefined : { at, ...(with_ && { kit: with_ }) },
    };
  },
  hold: ({ slot, jump, pick, enter, quit, back, ...i }) => i,
  every: HZ / 20,
  grain: { x: 0.01, y: 0.01, z: 0.01, vx: 0.05, vy: 0.05, vz: 0.05, yaw: 0.01, pitch: 0.01, roll: 0.01, heat: 0.01, kick: 0.01 },
  glide: ['x', 'y', 'z', 'pitch', 'roll', 'kick'],
  turn: ['yaw'],
  leap: 3,
};
