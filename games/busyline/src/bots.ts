// The computer's players of "占线". Squads choose a point and a way there, each of them looks, hears,
// shoots and throws, and all act through the same Input as a person at the keyboard. Looking and
// shooting are those of the unpacking's players, on a larger ground.
import { Rng, Way } from '../../../shared/engine';
import { Arm, BODY, CAR, DOWN, DT, GEAR, GUNS, HAUL, HEARD, HZ, ITEM, JOB, Job, Kit, MAINS, PACK, PINS, PISTOLS, QUIET, RULES, SHELF, SIGHT, SKILLS, SQUAD, Skill, TOSSES, TOW, Team, TossId, isToss, dents } from './data';
import type { Car } from './cars';
import { Drivers } from './drivers';
import { FLOOR, H, HOME, House, NONE, Point, W, WINDOW, inside } from './world';
import { Input, Person, Sim, idle, throwAt } from './sim';
import { hyp } from '../../../shared/content/hyp';

export interface Mind {
  /** Which place of its point is its own, and whether it has gone around by the node of its squad. */
  spot: number; via: boolean;
  /** The place that it goes around by, or -1. */
  node: number;
  /** Whom this one sees, and for how long already. */
  foe: number; seen: number;
  /** Where an enemy was last known to be, and how long that is worth something. */
  hint: Point | null; hintT: number; hintY: number;
  yaw: number; pitch: number; ex: number; ey: number;
  strafe: number; strafeT: number; burst: number;
  look: number; lookT: number;
  stuck: number; px: number; pz: number;
  /** Where it was when it last got anywhere, for how long, how often it has tried to slip away since, and which way. */
  hx: number; hy: number; hz: number; held: number; slips: number; slip: number;
  toss: { at: Point; t: number } | null;
  calm: number;
  /** What it comes back with. */
  kit: Kit;
  /** The car it goes to, the car of the others it could break, how long it waits at the wheel, and how a plane's dive goes. */
  car: number; prey: Car | null; wait: number; run: number;
  /** Where it stands while others are at the flag: a window, a roof, or behind something around the point. */
  perch: Perch | null;
  /** How much longer it keeps its place upstairs while the squad has gone on. */
  stay: number;
  /** The floor of a house on which it looks for somebody, and how much longer. */
  hunt: (Perch & { t: number; /** How long it stays there then. */ look?: number }) | null;
  /** How long an assault has been at its window, and the house that it looked through last. */
  idle: number; swept: House | null;
  /** Whom it drags to a medic, or -1. */
  tow: number;
  /** Whom a medic goes to, which way a cover should face and for how long that is tried, whom a sniper looks at through the glass (-2 minus a car), and when the next of these is due. */
  aid: number; wall: number; wallT: number; spy: number; spyT: number; next: number;
  /** The base or the truck that it has to drive, or -1. */
  duty: number;
}
interface Perch { /** None in the open. */ house: House | null; level: number; at: Point; /** Only good for a long rifle. */ far?: boolean }
export interface Squad { team: Team; ids: number[]; at: number; t: number }

/** What standing at a post is worth: share of the reaction that is saved, and the first error of the aim. */
const READY = { react: 0.6, err: 0.9 };
/** How much worse the aim gets with each cell beyond a few. */
const SHAKE = 0.4;
/** Who goes to the flag last. A sniper only does if there is nobody else. */
const LAST: Record<Job, number> = { assault: 0, medic: 0.4, engineer: 0.6, support: 0.8, sniper: 4 };
/** Who takes the shortest way: one to be first at the flag, the other to be soon at a window. */
const STRAIGHT: Job[] = ['assault', 'sniper'];
/** For how long a team remembers from which house it was shot at. */
const LOUD = 12;
/** Seconds for which an assault looks out of one window. */
const SWEEP = 5;
/** How often somebody who comes by a house goes up to look out, and for how long. Assaults do that only near their flag, and briefly. */
const PASSES: Record<Job, { p: number; secs: [number, number] }> = { assault: { p: 0.6, secs: [2, 4] }, medic: { p: 0.35, secs: [8, 16] }, engineer: { p: 0.45, secs: [8, 16] }, support: { p: 0.5, secs: [12, 22] }, sniper: { p: 0, secs: [0, 0] } };
/** How often each of those who are not needed at the flag goes for a window upstairs or a roof. */
const UP: Record<Job, number> = { assault: 0.95, medic: 0.85, engineer: 0.85, support: 0.92, sniper: 1 };
const turn = (a: number): number => Math.atan2(Math.sin(a), Math.cos(a));
const toward = (x: number, z: number, x2: number, z2: number): number => Math.atan2(x2 - x, -(z2 - z));

export class Bots {
  private minds: Mind[] = [];
  private squads: Squad[] = [];
  private main = [-1, -1];
  private turns = 0;
  /** Open places within reach of each flag, the ones beside something to hide behind first. */
  private spots: Point[][];
  /** Windows and roofs with a view of each flag and places around it with something to hide behind, and those to go around by. */
  private perches: Perch[][];
  /** For each team the houses that they were shot at from upstairs, from which floor, and when. */
  private loud: Map<House, { level: number; t: number }>[] = [new Map(), new Map()];
  private nodes: Point[] = [];
  private drivers: Drivers;
  /** How far anybody sees. Less when the player looks from above and has only so much on screen. */
  sight = SIGHT.eyes;
  /** People who look from above. Nobody sees them from farther away than they see. */
  low = new Set<number>();

  constructor(private sim: Sim, seed: number, private skill: (p: Person) => Skill = () => SKILLS.normal, private rng = new Rng(seed)) {
    const { ground: g, s } = sim;
    this.drivers = new Drivers(sim, this.rng);
    this.spots = g.flags.map((f) => {
      const all: { at: Point; worth: number }[] = [];
      for (let z = -4; z <= 4; z++) for (let x = -4; x <= 4; x++) {
        const at: Point = [f.x + x + 0.5, f.z + z + 0.5];
        if (hyp(at[0] - f.x, at[1] - f.z) > RULES.reach - 0.6 || g.walk.over(...at) !== 0) continue;
        let worth = 0;
        for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (g.walk.over(at[0] + a, at[1] + b) > 0) worth++;
        all.push({ at, worth: worth === 1 || worth === 2 ? 1 : 0 });
      }
      all.sort((a, b) => b.worth - a.worth);
      // Not two next to each other.
      const out: Point[] = [];
      for (const { at } of all) if (out.length < 8 && out.every((o) => hyp(o[0] - at[0], o[1] - at[1]) > 1.6)) out.push(at);
      return out;
    });
    for (let n = 0; n < 400 && this.nodes.length < 12; n++) {
      const x = Math.floor(this.rng.range(30, W / 2)) + 0.5, z = Math.floor(this.rng.range(8, H - 8)) + 0.5;
      if (g.drive.over(x, z) || g.wet(x, z) || this.nodes.some((o) => hyp(o[0] - x, o[1] - z) < 16)) continue;
      this.nodes.push([x, z], [W - x, H - z]);
    }
    this.perches = g.flags.map((f) => [...this.windows(f), ...this.around(f)]);
    this.begin();
    // All ways that are ever asked for, so that nobody waits for one.
    for (const all of this.spots) for (const at of all) g.walk.way(...at);
    for (const at of this.nodes) g.walk.way(...at);
    for (const all of this.perches) for (const q of all) g.walk.way(...(q.house?.foot ?? q.at));
    for (const f of g.flags) g.drive.way(f.x, f.z);
    g.walk.work();
    g.drive.work();
    this.squads.forEach((q, n) => this.order(q, n));
  }
  private begin(): void {
    const { sim } = this, { s } = sim;
    this.minds = s.people.map((p) => ({ spot: this.rng.int(10), via: false, node: -1, foe: -1, seen: 0, hint: null, hintT: 0, hintY: 0, yaw: 0, pitch: 0, ex: 0, ey: 0, strafe: 0, strafeT: 0, burst: 0, look: 0, lookT: 0, stuck: 0, px: 0, pz: 0, hx: 0, hy: 0, hz: 0, held: 0, slips: 0, slip: 0, toss: null, calm: this.rng.range(3, 10), kit: this.arm(p), car: -1, prey: null, wait: 0, run: 0, perch: null, stay: 0, hunt: null, idle: 0, swept: null, tow: -1, aid: -1, wall: 0, wallT: 0, spy: -1, spyT: 0, next: this.rng.range(4, 20), duty: -1 }));
    for (const p of s.people) {
      if (p.id % sim.size % SQUAD === 0) this.squads.push({ team: p.team, ids: [], at: -1, t: 0 });
      this.squads.at(-1)!.ids.push(p.id);
    }
  }
  /** Begins to think afresh, on a ground where others have led so far. */
  anew(): void {
    this.squads = [];
    this.loud = [new Map(), new Map()];
    this.turns = 0;
    this.begin();
    for (const p of this.sim.s.people) this.minds[p.id].kit = p.kit;
    this.squads.forEach((q, n) => this.order(q, n));
  }

  /** Up to two places at the windows of each floor and on the roof of every house near a flag, where one sees it from. */
  private windows(f: { x: number; z: number }): Perch[] {
    const { ground: g } = this.sim, out: Perch[] = [];
    // Something may stand at the flag itself, so a view of any part of the ring will do.
    const marks = [[0, 0], [4, 0], [-4, 0], [0, 4], [0, -4]].map(([a, b]) => ({ x: f.x + a, z: f.z + b })).filter((o) => g.walk.over(o.x, o.z) === 0).map((o) => ({ ...o, y: g.ground(o.x, o.z) + 1.2 }));
    for (const h of g.houses) {
      const off = hyp(h.x + h.w / 2 - f.x, h.z + h.d / 2 - f.z);
      if (off > 36) continue;
      for (let level = off > 25 ? 1 : 0; level <= h.floors; level++) {
        const all: { at: Point; d: number }[] = [];
        for (let z = h.z + 1; z < h.z + h.d - 1; z++) for (let x = h.x + 1; x < h.x + h.w - 1; x++) {
          const c = z * W + x, at: Point = [x + 0.5, z + 0.5], dx = f.x - at[0], dz = f.z - at[1], d = hyp(dx, dz);
          if (g.kind[level][c] !== NONE || (level && !g.slab[level - 1][c]) || (!level && g.walk.over(...at) > 0) || local(h, ...at)[1] < 0.8) continue;
          if (![[1, 0], [-1, 0], [0, 1], [0, -1]].some(([a, b]) => g.kind[level][c + a + b * W] === WINDOW && a * dx + b * dz > d * 0.4)) continue;
          if (marks.some((o) => g.clear(at[0], h.base + level * FLOOR + BODY.eye, at[1], o.x, o.y, o.z))) all.push({ at, d });
        }
        all.sort((a, b) => a.d - b.d);
        const got: Point[] = [];
        for (const { at } of all) if (got.length < 2 && got.every((o) => hyp(o[0] - at[0], o[1] - at[1]) > 2.6)) got.push(at);
        out.push(...got.map((at) => ({ house: h, level, at, far: off > 25 })));
      }
    }
    return out;
  }
  /** Places in the open outside of the ring, beside something to hide behind. */
  private around(f: { x: number; z: number }): Perch[] {
    const { ground: g } = this.sim, all: { at: Point; worth: number }[] = [];
    for (let z = -14; z <= 14; z++) for (let x = -14; x <= 14; x++) {
      const at: Point = [f.x + x + 0.5, f.z + z + 0.5], d = hyp(at[0] - f.x, at[1] - f.z);
      if (d < RULES.reach + 1.5 || d > 14 || g.walk.over(...at) !== 0 || g.houseAt(...at) || g.wet(...at)) continue;
      const hides = [[1, 0], [-1, 0], [0, 1], [0, -1]].filter(([a, b]) => g.walk.over(at[0] + a, at[1] + b) > 0).length;
      all.push({ at, worth: (hides === 1 || hides === 2 ? 1 : 0) + (g.clear(at[0], g.ground(...at) + BODY.eye, at[1], f.x, g.ground(f.x, f.z) + 0.9, f.z) ? 0.6 : 0) + this.rng.next() * 0.5 });
    }
    all.sort((a, b) => b.worth - a.worth);
    const out: Point[] = [];
    for (const { at } of all) if (out.length < 9 && out.every((o) => hyp(o[0] - at[0], o[1] - at[1]) > 4.5)) out.push(at);
    return out.map((at) => ({ house: null, level: 0, at }));
  }

  private arm(p: Person): Kit {
    const { rng } = this, n = p.id % 8;
    // Each squad has a medic, and what else it needs.
    const job: Job = n % 4 === 1 ? 'medic' : n === 5 || n === 7 ? (rng.next() < 0.6 ? 'sniper' : 'assault') : n % 4 === 3 ? 'engineer' : n === 2 ? 'support' : n === 6 ? (rng.next() < 0.5 ? 'engineer' : 'support') : 'assault';
    const own = MAINS.filter((g) => GUNS[g].shelf === SHELF[job]), main = rng.pick(rng.next() < 0.85 ? own : MAINS.filter((g) => GUNS[g].shelf !== 'snipers' && !GUNS[g].pellets));
    const toss: TossId = rng.next() < 0.45 ? 'errorNade' : rng.pick(TOSSES);
    return { job, main, pistol: rng.pick(PISTOLS), toss, gear: rng.next() < 0.6 ? rng.pick(['armor', 'helmet'] as const) : rng.pick(GEAR) };
  }

  /** Inputs for everybody not in `humans`. Whoever is among those leads the squad. */
  think(humans: number[] = []): Record<number, Input> {
    const { sim } = this, { s } = sim;
    this.listen();
    this.aims();
    this.squads.forEach((q, n) => { q.t -= DT; if (q.t <= 0) this.order(q, n, q.ids.find((id) => humans.includes(id))); });
    if (s.tick % 30 === 0) this.crew(humans);
    if (s.tick % 40 === 1) this.posts(humans);
    const out: Record<number, Input> = {};
    for (const p of s.people) if (!humans.includes(p.id)) out[p.id] = p.hp > 0 ? this.one(p) : this.down(p);
    return out;
  }

  /** At each point only as many go to the flag as it takes. The others watch it from windows, from roofs and from behind what stands around, each from a place of their own. */
  private posts(humans: number[]): void {
    const { sim, rng } = this, { s } = sim;
    s.posts.forEach((o, n) => {
      const f = sim.ground.flags[n];
      for (const t of [0, 1] as const) {
        const foes = o.here[1 - t], safe = o.team === t && !foes && Math.abs(o.own) > 0.99;
        let need = safe ? 1 : Math.min(6, Math.max(2, foes + 1));
        const all: { p: Person; m: Mind; v: number }[] = [];
        for (const p of s.people) {
          if (p.team !== t || p.hp <= 0) continue;
          if (humans.includes(p.id) || p.car >= 0) { if (sim.flagAt(p) === n) need--; continue; }
          const m = this.minds[p.id];
          if (this.squadOf(p).at !== n || m.duty >= 0 || m.car >= 0 || m.stay > 0) continue;
          all.push({ p, m, v: hyp(p.x - f.x, p.z - f.z) / 8 + LAST[p.kit.job] + (!m.perch ? 0 : m.perch.house && m.perch.house === sim.ground.houseAt(p.x, p.z) ? 20 : 4) });
        }
        all.sort((a, b) => a.v - b.v);
        const free = this.perches[n].filter((q) => (!q.house || q.house.floors >= q.level) && !all.some((a) => a.m.perch === q)), used = new Set<number>();
        // Not more than half of those at the flag are assaults: the others of them go through the houses. Snipers stay out of it while there is anybody else.
        const men = all.some((a) => a.p.kit.job !== 'sniper'), inside = new Set<Mind>();
        const raids = [...this.loud[t]].filter(([h, o]) => s.tick - o.t < LOUD * HZ && h.floors >= o.level && hyp(h.x + h.w / 2 - f.x, h.z + h.d / 2 - f.z) < 30);
        for (const { p, m } of all) if (p.kit.job === 'assault' && !m.hunt && inside.size < all.length - 1) {
          // Up to three go up to whoever shoots from a window there.
          const raid = raids.find(([h]) => all.filter((a) => a.m.perch?.house === h && a.p.kit.job === 'assault').length < 3 && hyp(h.foot[0] - p.x, h.foot[1] - p.z) < 40), q = raid && m.perch?.house !== raid[0] ? rng.pick(this.perches[n].filter((o) => o.house === raid[0] && o.level === raid[1].level)) : null;
          if (q) { m.perch = q; m.idle = 0; }
          if (raid && m.perch?.house === raid[0]) inside.add(m);
        }
        const ring = new Set<Mind>();
        let first = 0;
        for (const { p, m } of all) if (ring.size < need && !inside.has(m) && !(men && p.kit.job === 'sniper') && (p.kit.job !== 'assault' || first++ < Math.ceil(need / 2))) ring.add(m);
        for (const { p, m } of all) if (ring.size < need && !inside.has(m) && !(men && p.kit.job === 'sniper')) ring.add(m);
        for (const { p, m } of all) {
          const { job } = p.kit;
          if (ring.has(m)) {
            m.perch = null;
            const { length } = this.spots[n];
            for (let q = 0; q < length && used.has(m.spot % length); q++) m.spot++;
            used.add(m.spot % length);
          } else if (!m.perch && free.length) {
            const up = free.filter((q) => q.level && (!q.far || job === 'sniper')), near = free.filter((q) => !q.far), fresh = job === 'assault' ? up.filter((q) => q.house !== m.swept) : up;
            const from = up.length && rng.next() < UP[job] ? fresh.length ? fresh : up : near;
            if (!from.length) continue;
            const q = rng.pick(from);
            m.perch = q;
            free.splice(free.indexOf(q), 1);
          }
        }
      }
    });
  }
  /** Whether it stands where it was told to, outside of the ring. */
  private posted(p: Person, m: Mind): boolean { const q = m.perch; return !!q && hyp(q.at[0] - p.x, q.at[1] - p.z) < 1.2 && (!q.house || Math.abs(p.y - q.house.base - q.level * FLOOR) < 0.6); }
  /** Goes after somebody who was heard or seen in a house, up the stairs if need be, but not everybody at once. */
  private hunts(p: Person, m: Mind): void {
    const { sim: { ground: g, s }, rng } = this;
    if (m.stay > 0 && (m.stay -= DT) <= 0) m.perch = null;
    const rush = p.kit.job === 'assault';
    // An assault does not stay at a window but goes on to look through the next house.
    if (rush && m.perch && !m.hunt && m.foe < 0 && this.posted(p, m) && (m.idle += DT) > SWEEP) { m.swept = m.perch.house; m.perch = null; m.idle = 0; }
    if (m.hunt) { m.hunt.t -= DT; if (m.hunt.t <= 0 || m.hunt.house!.floors < m.hunt.level) m.hunt = null; return; }
    if (this.passes(p, m)) return;
    if (!m.hint || m.hintT <= 0 || (s.tick + p.id) % 24 || p.kit.job === 'sniper' || m.duty >= 0) return;
    const h = g.houseAt(...m.hint), level = h ? Math.floor((m.hintY - h.base) / FLOOR + 0.15) : -1;
    if (!h || level < 0 || level > h.floors || !h.floors || hyp(m.hint[0] - p.x, m.hint[1] - p.z) > (rush ? 32 : 20) || rng.next() > (rush ? 0.95 : 0.5)) return;
    if (this.minds.filter((o, n) => o.hunt?.house === h && s.people[n].team === p.team && s.people[n].hp > 0).length > (rush ? 2 : 1)) return;
    let at: Point | null = null, least = 6;
    for (let z = h.z + 1; z < h.z + h.d - 1; z++) for (let x = h.x + 1; x < h.x + h.w - 1; x++) {
      const c = z * W + x, d = hyp(x + 0.5 - m.hint[0], z + 0.5 - m.hint[1]);
      if (d < least && g.kind[level][c] === NONE && (!level || g.slab[level - 1][c]) && local(h, x + 0.5, z + 0.5)[1] > 0.8) { least = d; at = [x + 0.5, z + 0.5]; }
    }
    if (at) m.hunt = { house: h, level, at, t: rush ? 22 : 14 };
  }

  /** On its way it goes up into a house that it comes by, but not into the same one again. */
  private passes(p: Person, m: Mind): boolean {
    const { sim: { ground: g, s }, rng } = this, { job } = p.kit, how = PASSES[job];
    if ((s.tick + p.id * 7) % HZ || !how.p || m.perch || m.stay > 0 || m.foe >= 0 || m.duty >= 0 || m.car >= 0 || m.aid >= 0 || m.tow >= 0 || inside(HOME[p.team], p.x, p.z)) return false;
    const at = this.squadOf(p).at, f = g.flags[at];
    // Before the flag is theirs, assaults only go up to somebody who has shot from there.
    const rush = job === 'assault' && s.posts[at].team !== p.team;
    if (this.sim.flagAt(p) >= 0 || (job === 'assault' && hyp(f.x - p.x, f.z - p.z) > 30)) return false;
    const near = this.perches.flat().filter((q) => q.house && q.level && q.house !== m.swept && q.house.floors >= q.level && (!rush || this.loud[p.team].has(q.house)) && hyp(q.house.foot[0] - p.x, q.house.foot[1] - p.z) < 11 && !this.minds.some((o, n) => (o.perch?.at === q.at || o.hunt?.at === q.at) && s.people[n].team === p.team));
    if (!near.length) return false;
    const q = rng.pick(near);
    // Whether it goes in or not, it has decided about this house.
    m.swept = q.house;
    if (rng.next() > how.p) return false;
    m.hunt = { ...q, at: q.at, t: 25, look: rng.range(...how.secs) };
    return true;
  }

  /** Sees to it that somebody takes the base out, and a truck whenever the station runs low. */
  private crew(humans: number[]): void {
    const { sim } = this, { s } = sim;
    for (const c of s.cars) {
      if (c.kind !== 'base' && c.kind !== 'truck') { if (c.kind === 'station') for (const m of this.minds) if (m.duty === c.id) m.duty = -1; continue; }
      const has = this.minds.findIndex((m, n) => m.duty === c.id && !humans.includes(n)), to = c.kind === 'truck' ? sim.cars.station(c.team) : null, lead = c.seats[0] >= 0 && humans.includes(c.seats[0]) ? s.people[c.seats[0]] : null;
      // An engineer at the wheel needs nobody, and a truck has one driver.
      const wants = c.hp > 0 && (c.kind === 'base' ? lead?.kit.job !== 'engineer' : !lead && !!to && to.load < (has >= 0 ? HAUL.most * 0.8 : HAUL.most / 2));
      if (has >= 0) { const p = s.people[has]; if (!wants || p.hp <= 0) { this.minds[has].duty = -1; } else continue; }
      if (!wants || (c.kind === 'truck' && s.cars.some((o) => o !== c && o.kind === 'truck' && o.team === c.team && this.minds.some((m) => m.duty === o.id)) && to!.load > 20)) continue;
      let best = -1, least = c.kind === 'base' ? 90 : 60;
      for (const p of s.people) {
        if (p.team !== c.team || p.hp <= 0 || p.car >= 0 || p.kit.job !== this.hand(c) || humans.includes(p.id) || this.minds[p.id].duty >= 0) continue;
        // Those who go with the player stay with them, if there is anybody else.
        const d = hyp(p.x - c.x, p.z - c.z) + (humans.some((id) => s.people[id].team === p.team && s.people[id].squad === p.squad) ? 30 : 0);
        if (d < least) { least = d; best = p.id; }
      }
      if (best >= 0) { this.minds[best].duty = c.id; this.minds[best].stuck = 0; }
    }
  }
  private hand(c: Car): Job { return c.kind === 'base' ? 'engineer' : 'support'; }
  /** On the way to what somebody has to drive, and into it. */
  private duty(p: Person, m: Mind, i: Input): Point | null {
    const { sim } = this, c = sim.s.cars[m.duty], gap = sim.cars.gap(c, p.x, p.z), early = c.kind === 'base' && c.seats[0] < 0 && sim.s.tick < HAUL.wait * HZ;
    if (gap < 1.4 && !early && sim.cars.near(p) === c) { i.enter = true; m.wait = 0; m.stuck = 0; return null; }
    return gap < (early ? 2.5 : 0.6) ? null : [c.x, c.z];
  }

  // ---- what the squads do -----------------------------------------------------------------------

  /** Steps on the way from a place to a goal, in cells. */
  private far(goal: Point, x: number, z: number): number { return this.sim.ground.walk.way(...goal).far[Math.floor(z) * W + Math.floor(x)] / 5; }

  /** Each team as a whole goes for one point of the others for a while, or it would be weak everywhere. */
  private aims(): void {
    const { sim: { s, ground: { flags: FLAGS } }, rng } = this;
    this.turns -= DT;
    if (this.turns > 0) return;
    this.turns = rng.range(35, 60);
    this.main = [0, 1].map((t) => { const all = FLAGS.map((_, i) => i).filter((i) => s.posts[i].team !== t); return all.length ? rng.pick(all) : -1; });
  }

  private order(q: Squad, at: number, lead?: number): void {
    // Counted within the team, or a small one would not play like the other.
    const n = at % (this.sim.size / SQUAD);
    const { sim, rng } = this, { s, ground: { flags: FLAGS } } = sim;
    q.t = rng.range(3, 5);
    const up = q.ids.map((id) => s.people[id]).filter((p) => p.hp > 0), had = q.at;
    const from: Point = up.length ? [up[0].x, up[0].z] : [HOME[q.team].x + 9, HOME[q.team].z + 25];
    let best = -Infinity;
    if (lead !== undefined) {
      // They go where the player goes.
      const p = s.people[lead];
      if (p.hp > 0) FLAGS.forEach((f, i) => { const v = -hyp(f.x - p.x - p.vx * 3, f.z - p.z - p.vz * 3) + (i === had ? 5 : 0); if (v > best) { best = v; q.at = i; } });
    } else FLAGS.forEach((_, i) => {
      const o = s.posts[i], mine = o.team === q.team, sign = q.team ? -1 : 1, foes = o.here[1 - q.team];
      // One's own points are only worth going to when somebody is after them, or now and then to stay.
      let v = mine ? (foes || o.own * sign < 0.95 ? 1.15 : 0.2 + (n % 4 === 3 ? 0.3 : 0)) : o.team === null ? 1.1 : 1;
      v -= this.far(this.spots[i][0], ...from) / 140;
      // Two squads fill a point; more of them only get into each other's way.
      const more = this.squads.filter((r) => r !== q && r.team === q.team && r.at === i).length;
      v -= more * (mine ? 0.4 : 0.2) + Math.max(0, more - 1) * 0.35;
      if (i === this.main[q.team] && n % 4 < 3) v += 0.5;
      v += (i === had ? 0.22 : 0) + rng.next() * 0.25;
      if (v > best) { best = v; q.at = i; }
    });
    if (q.at !== had) this.setOut(q, from);
  }
  /** Chooses how to get there, once for each new goal. */
  private setOut(q: Squad, from: Point): void {
    const { rng, nodes: NODES } = this, goal = this.spots[q.at][0], direct = this.far(goal, ...from);
    for (const id of q.ids) {
      const m = this.minds[id], { job } = this.sim.s.people[id].kit;
      m.via = false;
      m.node = -1;
      m.spot = rng.int(10);
      m.hunt = null;
      // Who has a window keeps it for a while and covers those who go on.
      if (m.perch?.level && this.posted(this.sim.s.people[id], m)) m.stay = job === 'assault' ? 0.1 : job === 'sniper' ? rng.range(30, 70) : rng.range(14, 38);
      else { m.perch = null; m.stay = 0; }
    }
    if (direct < 24 || rng.next() < 0.35) return;
    const ways = NODES.map((_, i) => i).filter((i) => { const [x, z] = NODES[i], first = this.far(NODES[i], ...from); return first > 8 && first + this.far(goal, x, z) < direct * 1.35; });
    // Most stay together, some take a way of their own.
    if (ways.length) { const node = rng.pick(ways); for (const id of q.ids) this.minds[id].node = STRAIGHT.includes(this.sim.s.people[id].kit.job) ? -1 : rng.next() < 0.7 ? node : rng.next() < 0.5 ? rng.pick(ways) : -1; }
  }

  /** Comes back at the point of its own that is closest to where the squad goes. */
  private down(p: Person): Input {
    const i = idle();
    if (p.back > 0 || (this.sim.s.tick + p.id * 5) % 30) return i;
    // With a medic around it is worth waiting: getting up costs nothing.
    if (p.down > 0 && p.towed >= 0) return i;
    if (p.down > 0 && (this.sim.items.medic(p)?.d ?? 99) < DOWN.near) return i;
    const q = this.squadOf(p), goal = this.spots[q.at][0], old = this.minds[p.id];
    old.duty = -1;
    // Empty cars at home are worth a longer way.
    const cars = this.sim.s.cars.filter((c) => c.hp > 0 && c.team === p.team && c.seats[0] < 0 && c.kind !== 'bike' && c.kind !== 'base' && c.kind !== 'truck' && inside(HOME[p.team], c.x, c.z)).length;
    let at = -1, best = this.far(goal, HOME[p.team].x + 9, HOME[p.team].z + 25) * (cars > 1 && p.id % 3 === 0 ? 0.25 : 0.85);
    this.sim.s.posts.forEach((o, n) => { if (!this.sim.open(p.team, n)) return; const d = this.far(goal, ...this.spots[n][0]); if (d < best) { best = d; at = n; } });
    // Somebody is needed there.
    if (this.sim.s.cars.some((c) => c.hp > 0 && c.team === p.team && c.seats[0] < 0 && p.kit.job === this.hand(c) && inside(HOME[p.team], c.x, c.z) && (c.kind === 'base' || (c.kind === 'truck' && (this.sim.cars.station(p.team)?.load ?? 999) < HAUL.most / 2)) && !this.minds.some((o) => o.duty === c.id))) at = -1;
    const m = this.minds[p.id];
    if (at >= 0 && p.deaths % 3 === 2) m.kit = this.arm(p);
    m.foe = -1; m.hint = null; m.hintT = 0; m.toss = null; m.stuck = 0; m.pitch = 0; m.via = at >= 0; m.car = -1; m.prey = null; m.aid = m.tow = -1; m.perch = m.hunt = null; m.stay = 0; m.wallT = m.spyT = 0; m.wait = 0; m.run = 0; m.yaw = p.team ? -Math.PI / 2 : Math.PI / 2;
    i.back = { at, kit: m.kit };
    return i;
  }
  private squadOf(p: Person): Squad { return this.squads[(p.team ? this.squads.length / 2 : 0) + p.squad]; }

  // ---- what each of them knows -------------------------------------------------------------------

  private listen(): void {
    const { sim, rng } = this, { s } = sim;
    for (const e of sim.events) {
      if (e.t === 'shot' || e.t === 'step') {
        const from = s.people[e.id], h = e.t === 'shot' && from.car < 0 ? sim.ground.houseAt(from.x, from.z) : null, level = h ? Math.floor((from.y - h.base) / FLOOR + 0.15) : 0;
        if (h && level > 0) this.loud[1 - from.team].set(h, { level, t: s.tick });
        const far = e.t !== 'shot' ? HEARD.step : e.gun === 'hammer' || isToss(e.gun) || (from.car < 0 && sim.quiet(from)) ? QUIET.heard : HEARD.shot * (from.kit.job === 'sniper' ? JOB.sniper.heard : 1);
        for (const p of s.people) {
          if (p.team === from.team || p.hp <= 0) continue;
          const dx = p.x - from.x, dz = p.z - from.z, m = this.minds[p.id];
          if (dx > far || dx < -far || dz > far || dz < -far || m.hintT > 2 || hyp(dx, dz) > far) continue;
          this.tell(m, from.x + rng.range(-1.5, 1.5), from.z + rng.range(-1.5, 1.5), e.t === 'step' ? 2 : 1.2, from.y);
        }
      } else if (e.t === 'marked') {
        // What a sniper finds is known to those around it.
        const o = e.car ? s.cars[e.id] : s.people[e.id], { team } = s.people[e.by];
        for (const p of s.people) if (p.team === team && p.hp > 0 && this.minds[p.id].hintT <= 0 && hyp(p.x - o.x, p.z - o.z) < 25) this.tell(this.minds[p.id], o.x, o.z, 1.5, o.y);
      } else if (e.t === 'hit' && e.by >= 0) { const by = s.people[e.by]; this.tell(this.minds[e.id], by.x, by.z, 3, by.y); }
    }
  }
  private tell(m: Mind, x: number, z: number, t: number, y: number): void { m.hint = [x, z]; m.hintY = y; m.hintT = Math.max(m.hintT, t); }

  private sees(p: Person, o: Person, d: number, view: number): boolean {
    const g = this.sim.ground, y = this.sim.eye(p) + (p.car >= 0 ? 0.5 : 0);
    if (!this.sim.cars.bare(o)) return false;
    if (d > 1.6 && Math.abs(turn(toward(p.x, p.z, o.x, o.z) - p.yaw)) > view) return false;
    return (g.clear(p.x, y, p.z, o.x, o.y + (o.duck ? 0.75 : 1.1), o.z) || g.clear(p.x, y, p.z, o.x, o.y + 0.5, o.z)) && !this.sim.smoked(p.x, p.z, o.x, o.z, y, o.y);
  }
  /** Whoever is in reach, and how far away. */
  private near: Person[] = [];
  private away = new Float64Array(256);
  /** Looks for whom to shoot at. This costs most, so everybody does it only every eighth step. */
  private scan(p: Person, m: Mind, k: Skill): void {
    const { sim, rng } = this, { s } = sim, { near, away } = this; let many = 0;
    if (p.white <= 0.5) for (const o of s.people) {
      if (o.team === p.team || o.hp <= 0) continue;
      const dx = o.x - p.x, dz = o.z - p.z;
      if (dx > this.sight || dx < -this.sight || dz > this.sight || dz < -this.sight) continue;
      const d = hyp(dx, dz);
      if (d <= (this.low.has(o.id) ? SIGHT.above : this.sight)) { near[many] = o; away[many++] = d * (o.id === m.foe ? 0.7 : 1); }
    }
    // Cars of the others, for those who can do something about them.
    if ((s.tick + p.id) % 16 === 0) {
      const arm: Arm | undefined = p.car >= 0 ? sim.cars.seat(p)!.guns?.[0] : p.kit.job === 'engineer' && p.ammo.rocket!.mag + p.ammo.rocket!.spare > 0 ? 'rocket' : p.hand, hard = arm === 'rocket' || arm === 'cannon' || arm === 'autoGun' || arm === 'missile' || arm === 'planeGun';
      m.prey = null;
      let least = this.sight * (p.car >= 0 ? 2 : 1.25);
      for (const c of s.cars) {
        // At a station they shoot now and then only, or none would stand for long.
        if (c.kind === 'station' && (s.tick + p.team * HZ * 30) % (HZ * 60) > HZ * 12) continue;
        if (c.hp <= 0 || c.team === p.team || (!hard && (!arm || dents(arm, c.kind) < 0.15 || c.seats.every((q) => q < 0))) || (c.seats.every((q) => q < 0) && c.calm > 4 && inside(HOME[c.team], c.x, c.z))) continue;
        const d = hyp(c.x - p.x, c.z - p.z);
        if (d < least && (p.car >= 0 || Math.abs(turn(toward(p.x, p.z, c.x, c.z) - p.yaw)) < k.view * 1.3) && sim.ground.clear(p.x, sim.eye(p) + (p.car >= 0 ? 1 : 0), p.z, c.x, c.y + 0.9, c.z)) { least = d; m.prey = c; }
      }
    }
    // The nearest of them that can be seen.
    let best: Person | null = null;
    while (many > 0 && !best) {
      let n = 0;
      for (let j = 1; j < many; j++) if (away[j] < away[n]) n = j;
      const o = near[n];
      if (this.sees(p, o, hyp(o.x - p.x, o.z - p.z), k.view)) best = o;
      many--;
      for (let j = n; j < many; j++) { near[j] = near[j + 1]; away[j] = away[j + 1]; }
    }
    if ((best?.id ?? -1) !== m.foe) {
      const next = m.foe >= 0 && m.seen > k.react;
      m.foe = best?.id ?? -1;
      const ready = m.hintT > 0 || next, wild = k.err * (ready ? READY.err : 2.2);
      m.seen = best && ready ? k.react * READY.react : 0;
      m.ex = rng.range(-wild, wild);
      m.ey = rng.range(-wild, wild) * 0.6;
    }
    if (!best) return;
    this.tell(m, best.x, best.z, 3, best.y);
    // One call tells those around.
    for (const q of s.people) if (q.team === p.team && q !== p && q.hp > 0 && Math.abs(q.x - p.x) < 10 && Math.abs(q.z - p.z) < 10 && this.minds[q.id].hintT <= 0) this.tell(this.minds[q.id], best.x, best.z, 1.5, best.y);
  }

  // ---- what each of them does ----------------------------------------------------------------------

  private one(p: Person): Input {
    const { sim, rng } = this, { s, ground } = sim, { flags } = ground, m = this.minds[p.id], k = this.skill(p), i = idle(m.yaw), q = this.squadOf(p), post = s.posts[q.at];
    m.hintT -= DT;
    if ((s.tick + p.id) % 8 === 0) this.scan(p, m, k);
    if (m.prey && m.prey.hp <= 0) m.prey = null;
    if (p.car >= 0) { m.car = -1; return this.drivers.ride(p, m, q, k); }
    const duty = m.duty >= 0 ? this.duty(p, m, i) : null, car = m.duty >= 0 ? null : this.board(p, m, i);
    const foe = m.foe >= 0 && s.people[m.foe].hp > 0 ? s.people[m.foe] : null;
    const throwing = this.throws(p, m, i, !!foe);
    this.hunts(p, m);
    const here = sim.flagAt(p) === q.at || this.posted(p, m), spots = this.spots[q.at], goal = spots[m.spot % spots.length];
    // Or it would turn around at the edge of the ring, over and over.
    if (here) m.via = true;
    const errand = car ? null : m.duty >= 0 ? duty ?? [p.x, p.z] as Point : this.errand(p, m, i, !!foe);
    const wants = car ? this.walk(p, m, car) : errand ? this.past(p, this.go(p, m, errand)) : this.past(p, this.steer(p, m, m.node >= 0 && !m.via && !here ? this.nodes[m.node] : goal, goal)), ahead = this.slips(p, m, wants, !!foe);

    let want = m.yaw, tilt = 0;
    const g = GUNS[p.hand], ammo = p.ammo[p.hand], arms: Arm[] = [p.kit.main, p.kit.pistol];
    // An engineer with something in the launcher goes for a car first.
    const prey = m.prey && !car && !throwing && (!foe || CAR[m.prey.kind].soft < 0.3) ? m.prey : null, tube = p.ammo.rocket, launch = !!prey && !!tube && tube.mag + tube.spare > 0 && hyp(prey.x - p.x, prey.z - p.z) > 4;
    if (prey && (launch || (!foe && dents(p.hand, prey.kind) > 0.15 && !isToss(p.hand) && p.hand !== 'hammer' && p.hand !== 'rocket'))) {
      const d = hyp(prey.x - p.x, prey.z - p.z) || 1, t = launch ? d / 32 : 0;
      m.seen += DT;
      want = toward(p.x, p.z, prey.x + prey.vx * t, prey.z + prey.vz * t) + m.ex * 0.3;
      tilt = Math.atan2(prey.y + 0.7 + prey.vy * t + t * t - sim.eye(p), d) - p.kick;
      if (launch && p.hand !== 'rocket') i.slot = 5;
      else i.fire = m.seen > k.react && Math.abs(turn(want - m.yaw)) < 0.02 + 0.5 / d && Math.abs(m.pitch - tilt) < 0.02 + 0.4 / d && (g.auto ? s.tick % 50 < 22 : s.tick % 12 < 3);
      i.duck = launch;
    } else if (foe) {
      if (p.hand === 'rocket') i.slot = 1;
      m.seen += DT;
      const dx = foe.x - p.x, dz = foe.z - p.z, d = hyp(dx, dz) || 1e-3, y = sim.eye(p);
      // The error shrinks while it keeps the enemy in view, and comes back when that one moves.
      const calm = 1 - DT * 2.6;
      // On this large ground most are far away, and there it never gets as steady.
      const wide = k.err * (1 + Math.max(0, d - 7) * SHAKE);
      m.ex = m.ex * calm + rng.range(-1, 1) * wide * (0.12 + 0.05 * hyp(foe.vx, foe.vz));
      m.ey = m.ey * calm + rng.range(-1, 1) * wide * 0.09;
      const chest = ground.clear(p.x, y, p.z, foe.x, foe.y + 0.55, foe.z) ? 0.54 : 1.05;
      want = toward(p.x, p.z, foe.x, foe.z) + m.ex;
      tilt = Math.atan2(foe.y + chest * (foe.duck ? 0.7 : 1) - y, d) + m.ey - p.kick * 0.75;
      if (((p.hand === 'hammer' && d > 2) || isToss(p.hand)) && !throwing) i.slot = 1;
      m.burst -= DT;
      if (m.burst < -0.6 - d * 0.045) m.burst = d < 6 ? 1.2 : d < 13 ? 0.45 : 0.24;
      if (m.seen > k.react && !isToss(p.hand) && Math.abs(turn(want - m.yaw)) < 0.05 + 0.35 / Math.max(1, d)) {
        // Guns that are not automatic need the button let go in between.
        i.fire = g.auto ? m.burst > 0 : s.tick % (d > 12 ? 20 : 13) < 3;
        if (g.charge || (g.alt === 'burst' && ammo?.alt)) i.fire = s.tick % 4 === 0;
      }
      i.zoom = !!g.zoom && d > (g.blind ? 5 : 11);
      m.strafeT -= DT;
      if (m.strafeT <= 0) { m.strafeT = rng.range(0.35, 0.9); m.strafe = d > 14 || g.blind ? (rng.next() < 0.6 ? 0 : rng.pick([-1, 1])) : rng.pick([-1, 1, -1, 1, 0]); }
      // Goes on towards the point while it shoots, unless it is there.
      let fx = 0, fz = 0;
      if (ahead && (!here || errand) && !g.blind) { const e = hyp(ahead[0] - p.x, ahead[1] - p.z) || 1; fx = ((ahead[0] - p.x) / e) * 0.5; fz = ((ahead[1] - p.z) / e) * 0.5; }
      if (g.pellets && d > 3.5) { fx = (dx / d) * 0.9; fz = (dz / d) * 0.9; }
      i.mx = (-dz / d) * m.strafe * 0.8 + fx;
      i.mz = (dx / d) * m.strafe * 0.8 + fz;
      // An assault keeps going until it is there, and leaves whoever is far away to others.
      if (ahead && !here && p.kit.job === 'assault' && d > 9) { const e = hyp(ahead[0] - p.x, ahead[1] - p.z) || 1; i.mx = i.mx * 0.3 + (ahead[0] - p.x) / e; i.mz = i.mz * 0.3 + (ahead[1] - p.z) / e; }
      else if (i.fire && d > 8) { i.mx *= 0.15; i.mz *= 0.15; }
    } else {
      m.seen = 0;
      if (ahead) {
        const d = hyp(ahead[0] - p.x, ahead[1] - p.z) || 1;
        i.mx = (ahead[0] - p.x) / d;
        i.mz = (ahead[1] - p.z) / d;
        want = toward(p.x, p.z, ahead[0], ahead[1]);
        i.run = (m.hintT < 0 || (p.kit.job === 'assault' && !m.hunt && !ground.houseAt(p.x, p.z))) && !here && d > 1.5 && p.reload <= 0;
      } else {
        // Looks away from the flag, where others would come from.
        m.lookT -= DT;
        if (m.lookT <= 0) { m.lookT = rng.range(1, 2.6); m.look = rng.next() < 0.3 ? rng.range(-3, 3) : m.perch && (m.perch.house || post.team !== p.team) ? toward(p.x, p.z, flags[q.at].x, flags[q.at].z) + rng.range(-0.6, 0.6) : toward(flags[q.at].x, flags[q.at].z, p.x, p.z) + rng.range(-1, 1); }
        want = m.look;
      }
      if (m.hint && m.hintT > 0) want = toward(p.x, p.z, m.hint[0], m.hint[1]);
      if (ammo && ammo.mag < g.mag * 0.45 && m.hintT < 0) i.reload = true;
      const main = p.ammo[p.kit.main]!;
      if (p.hand !== p.kit.main && !throwing && main.mag + main.spare > 0) i.slot = 1;
      if (g.alt === 'quiet' && ammo && !ammo.alt && p.id % 2 && m.hintT < 0) i.zoom = s.tick % 40 === 0;
      if ((sim.pinNear(p) || (p.kit.job === 'engineer' && (sim.cars.broken(p, JOB.engineer.r) || sim.items.torn(p)))) && m.hintT < 0) { i.use = true; i.mx = i.mz = 0; }
      const own = this.own(p, m, i, here, !!ahead);
      if (own !== null) want = own;
      if (m.spyT > 0) tilt = this.spies(p, m);
      // Pins go to where it stands guard.
      if (p.kit.toss === 'pinMine' && here && !ahead && p.bag > 0 && post.team === p.team && m.calm < 0 && s.pins.filter((o) => o.by === p.id).length < PINS) {
        if (p.hand !== 'pinMine') i.slot = 4;
        else if (p.cd <= 0) { i.fire = s.tick % 4 === 0; i.slot = undefined; tilt = -0.7; if (i.fire) m.calm = rng.range(3, 8); } else i.slot = undefined;
      }
    }
    if (ammo && ammo.mag + ammo.spare === 0) i.slot = p.hand === 'rocket' ? 1 : p.hand === arms[0] ? 2 : 3;

    if (throwing) {
      const t = m.toss!;
      want = toward(p.x, p.z, t.at[0], t.at[1]);
      tilt = throwAt(hyp(t.at[0] - p.x, t.at[1] - p.z), true, sim.eye(p));
      i.mx = i.mz = 0;
      i.run = false;
      i.slot = p.hand === p.kit.toss ? undefined : 4;
      i.fire = p.hand === p.kit.toss && p.cd <= 0 && !p.held && Math.abs(turn(want - m.yaw)) < 0.05 && Math.abs(m.pitch - tilt) < 0.06;
      if (i.fire) { m.toss = null; m.calm = rng.range(5, 12); }
    }

    const step = k.turn * DT, diff = turn(want - m.yaw);
    m.yaw = turn(m.yaw + Math.max(-step, Math.min(step, diff * (foe ? 0.22 : 0.12))));
    m.pitch += (tilt - m.pitch) * 0.2;
    i.yaw = m.yaw;
    i.pitch = m.pitch;
    return i;
  }

  /** Where somebody has to go before anything else: to who is down, or to a box when there is little left to shoot. */
  private errand(p: Person, m: Mind, i: Input, foe: boolean): Point | null {
    const { sim } = this, { s } = sim, look = (s.tick + p.id * 3) % 30 === 0;
    if (p.kit.job === 'medic') {
      if (look || (m.aid >= 0 && s.people[m.aid].down <= 0)) {
        m.aid = -1;
        let least: number = DOWN.near;
        if (p.item > 0 && p.cool < 4) for (const o of s.people) {
          if (o.team !== p.team || o.hp > 0 || o.down < 3 || Math.abs(o.y - p.y) > 1.6) continue;
          const d = hyp(o.x - p.x, o.z - p.z);
          // One medic for each is enough.
          if (d < least && !this.minds.some((q, n) => q.aid === o.id && n !== p.id && s.people[n].hp > 0 && hyp(s.people[n].x - o.x, s.people[n].z - o.z) < d)) { least = d; m.aid = o.id; }
        }
      }
      if (m.aid >= 0) {
        const o = s.people[m.aid];
        if (hyp(o.x - p.x, o.z - p.z) < ITEM.shock.r - 0.2 && p.cool <= 0) { if (!foe || p.build > 0) i.item = true; return [p.x, p.z]; }
        return [o.x, o.z];
      }
    }
    const tow = this.tows(p, m, i, foe, look);
    if (tow) return tow;
    // Everything hangs on the station, so engineers come back to it.
    const post = p.kit.job === 'engineer' ? sim.cars.station(p.team) : null;
    if (post && post.hp < CAR.station.hp * 0.8 && hyp(post.x - p.x, post.z - p.z) < 38) return sim.cars.gap(post, p.x, p.z) < JOB.engineer.r - 0.4 ? [p.x, p.z] : [post.x, post.z];
    const a = p.ammo[p.kit.main]!, full = GUNS[p.kit.main].mag;
    if (a.mag + a.spare > full * 0.5) return null;
    let best: Point | null = null, least = 30;
    const c = sim.cars.station(p.team), low = a.mag + a.spare < full * 0.2;
    if (c && c.load >= 1) { const d = hyp(c.x - p.x, c.z - p.z); if (d < HAUL.r) return null; if (d < (low ? 80 : 45)) { least = d - HAUL.r; best = [c.x, c.z]; } }
    // Nothing left at all: back to the start, if that is not across half of the map.
    if (!best && a.mag + a.spare <= 0 && p.ammo[p.kit.pistol]!.mag < 4) { const h = HOME[p.team], at: Point = [h.x + 9, h.z + 25], d = hyp(at[0] - p.x, at[1] - p.z); if (d < 70 && !inside(h, p.x, p.z)) best = at; }
    for (const b of s.boxes) { const d = hyp(b.x - p.x, b.z - p.z); if (b.team === p.team && b.left >= 1 && d < least && Math.abs(b.y - p.y) < 2.5) { least = d; best = [b.x, b.z]; } }
    // What somebody left will do, too. Those whom a squad needs for what they are take it only when they have nothing else.
    if (low || p.kit.job === 'assault' || p.kit.job === 'sniper') for (const q of s.packs) {
      const d = hyp(q.x - p.x, q.z - p.z);
      if (d > (low ? 14 : 7) || d >= least || Math.abs(q.y - p.y) > 1 || q.t < d / 3) continue;
      if (d < PACK.r - 0.2) { i.pick = true; return null; }
      least = d; best = [q.x, q.z];
    }
    return best && (least > ITEM.box.r * 0.6 || s.packs.some((q) => q.x === best![0] && q.z === best![1])) ? best : null;
  }
  /** Drags a team-mate who is down to a medic, when that one is not close already. */
  private tows(p: Person, m: Mind, i: Input, foe: boolean, look: boolean): Point | null {
    const { sim } = this, { s } = sim;
    if (look && p.tow < 0) {
      m.tow = -1;
      let least = m.hintT > 0 ? 3 : 8;
      if (p.kit.job !== 'medic' || !p.item) for (const o of s.people) {
        if (o.team !== p.team || o.hp > 0 || o.down < 8 || o.towed >= 0 || Math.abs(o.y - p.y) > 1.2) continue;
        const d = hyp(o.x - p.x, o.z - p.z);
        if (d >= least || this.minds.some((q, n) => q.tow === o.id && n !== p.id && s.people[n].hp > 0)) continue;
        const help = sim.items.medic(o);
        if (help && help.d > 4 && help.d < 30) { least = d; m.tow = o.id; }
      }
    }
    if (m.tow < 0) return null;
    const o = s.people[m.tow], help = o.down > 0 ? sim.items.medic(o) : null;
    if (!help || help.d < 1.8 || (o.towed >= 0 && o.towed !== p.id)) { m.tow = -1; return null; }
    if (p.tow !== o.id && hyp(o.x - p.x, o.z - p.z) > TOW.r - 0.3) return [o.x, o.z];
    // Whoever has to shoot lets go.
    i.use = !foe;
    return [help.p.x, help.p.z];
  }
  /** Straight there, or along the way. */
  private go(p: Person, m: Mind, to: Point): Point | null {
    const g = this.sim.ground.walk, d = hyp(to[0] - p.x, to[1] - p.z);
    if (d < 0.9) return null;
    if ((this.sim.s.tick + p.id) % 30 === 0) { m.stuck = hyp(p.x - m.px, p.z - m.pz) < 0.25 ? m.stuck + 1 : 0; m.px = p.x; m.pz = p.z; }
    if (m.stuck > 1) return [p.x + Math.cos(p.id + m.stuck * 2.4) * 2, p.z + Math.sin(p.id + m.stuck * 2.4) * 2];
    return d < 12 && g.straight(p.x, p.z, to[0], to[1]) ? to : g.next(g.way(...to), p.x, p.z);
  }
  /** Uses what its job has for itself while nobody is in sight. Says where it has to look for that. */
  private own(p: Person, m: Mind, i: Input, here: boolean, walks: boolean): number | null {
    const { sim, rng } = this, { s } = sim, { job } = p.kit;
    m.next -= DT;
    if (m.wallT > 0) {
      m.wallT -= DT;
      i.mx = i.mz = 0;
      i.item = Math.abs(turn(m.wall - p.yaw)) < 0.2;
      if (m.wallT <= 0 || m.hintT > 2.5 || !p.item) { m.wallT = 0; m.next = rng.range(12, 30); }
      return m.wall;
    }
    if (m.spyT > 0) {
      const o = this.spied(m);
      m.spyT -= DT;
      if (o.hp <= 0 || o.marked > 9) { m.spyT = 0; m.next = 0.2; return null; }
      i.mx = i.mz = 0;
      i.item = true;
      return toward(p.x, p.z, o.x, o.z);
    }
    if (m.next > 0 || (s.tick + p.id) % 12) return null;
    if (job === 'assault') {
      if (p.item > 0 && p.rush <= 0 && walks && i.run && !here) { i.item = true; m.next = rng.range(12, 30); }
    } else if (job === 'support') {
      if (!p.item || s.boxes.some((b) => b.team === p.team && b.left > 8 && hyp(b.x - p.x, b.z - p.z) < 8)) return null;
      const poor = s.people.filter((o) => o.team === p.team && o.hp > 0 && o.car < 0 && hyp(o.x - p.x, o.z - p.z) < 7 && o.ammo[o.kit.main]!.spare < GUNS[o.kit.main].mag * 0.5).length;
      if (poor > 1 || (here && !walks)) { i.item = true; m.next = 3; }
    } else if (job === 'engineer') {
      if (!here || walks || !p.item || m.hintT > 0 || p.y > sim.ground.ground(p.x, p.z) + 0.3) return null;
      const f = sim.ground.flags[this.squadOf(p).at], out = m.hint ? toward(p.x, p.z, ...m.hint) : toward(f.x, f.z, p.x, p.z);
      m.next = rng.range(3, 6);
      if (sim.items.place({ ...p, yaw: out })) { m.wall = out; m.wallT = ITEM.cover.secs + 1.5; }
    } else if (job === 'sniper') {
      // On the way it stops for it, too, but not as often.
      m.next = walks ? rng.range(6, 12) : rng.range(2, 4);
      const all = [...s.people, ...s.cars].filter((o) => o.team !== p.team && o.hp > 0 && o.marked <= 0 && ('kind' in o || sim.cars.bare(o)) && hyp(o.x - p.x, o.z - p.z) < ITEM.glass.far && Math.abs(turn(toward(p.x, p.z, o.x, o.z) - p.yaw)) < 1.6);
      // Looks for a few only, that is enough work.
      for (let n = 0; n < 14 && all.length; n++) {
        const [o] = all.splice(rng.int(all.length), 1);
        if (!sim.ground.clear(p.x, sim.eye(p), p.z, o.x, o.y + 0.95, o.z) || sim.smoked(p.x, p.z, o.x, o.z, p.y, o.y)) continue;
        m.spy = 'kind' in o ? -2 - o.id : o.id;
        m.spyT = 2.2;
        break;
      }
    }
    return null;
  }
  private spied(m: Mind): Person | Car { const { s } = this.sim; return m.spy < -1 ? s.cars[-2 - m.spy] : s.people[m.spy]; }
  private spies(p: Person, m: Mind): number { const o = this.spied(m); return Math.atan2(o.y + ('kind' in o ? CAR[o.kind].tall / 2 : 0.65) - this.sim.eye(p), hyp(o.x - p.x, o.z - p.z)); }

  /** Whether it is about to throw something. Then it stands still and looks there. */
  private throws(p: Person, m: Mind, i: Input, foe: boolean): boolean {
    const what = p.kit.toss;
    m.calm -= DT;
    if (m.toss) {
      m.toss.t -= DT;
      if (m.toss.t <= 0 || foe || !p.bag) m.toss = null;
      return !!m.toss;
    }
    if (m.calm > 0 || foe || !p.bag || what === 'pinMine' || p.white > 0 || (this.sim.s.tick + p.id) % 20) return false;
    const q = this.squadOf(p), f = this.sim.ground.flags[q.at], post = this.sim.s.posts[q.at];
    // At whoever was heard or seen a moment ago, or smoke onto the point before walking in.
    const at: Point | null = what !== 'mosaic' ? (m.hint && m.hintT > 0.3 ? m.hint : null) : post.team !== p.team && post.here[1 - p.team] ? [f.x + this.rng.range(-3, 3), f.z + this.rng.range(-3, 3)] : null;
    const d = at ? hyp(at[0] - p.x, at[1] - p.z) : 0;
    if (!at || d < 4.5 || d > 15 || !this.sim.ground.clear(p.x, this.sim.eye(p) + 0.3, p.z, at[0], this.sim.ground.ground(...at) + 1.3, at[1])) { m.calm = 0.6; return false; }
    m.toss = { at, t: 1.6 };
    return true;
  }

  /** Looks for a car at home, once for each life, and gets into it. */
  private board(p: Person, m: Mind, i: Input): Car | null {
    const { sim } = this, { s } = sim, others = (id: number): number => this.minds.filter((o, n) => o.car === id && n !== p.id && s.people[n].hp > 0).length;
    if (m.car === -1 && inside(HOME[p.team], p.x, p.z) && (s.tick + p.id) % 20 === 0) {
      const c = this.drivers.choose(p, m, this.far(this.spots[this.squadOf(p).at][0], p.x, p.z), others);
      m.car = c ? c.id : -2;
    }
    const c = m.car >= 0 ? s.cars[m.car] : null;
    if (!c) return null;
    if (c.hp <= 0 || !c.seats.includes(-1) || hyp(c.x - p.x, c.z - p.z) > 40) { m.car = -2; return null; }
    if (sim.cars.near(p) === c) {
      i.enter = true;
      // Whoever comes first waits for the others who are on their way.
      m.wait = c.seats[0] < 0 && others(c.id) ? 3.5 : 0;
      m.run = 0;
    }
    return c;
  }
  private walk(p: Person, m: Mind, c: Car): Point | null {
    const g = this.sim.ground.walk;
    if ((this.sim.s.tick + p.id) % 30 === 0) { m.stuck = hyp(p.x - m.px, p.z - m.pz) < 0.25 ? m.stuck + 1 : 0; m.px = p.x; m.pz = p.z; }
    if (m.stuck > 9) { m.car = -2; m.stuck = 0; }
    // Around whatever else is parked there.
    if (m.stuck > 0) return [p.x + (p.id + m.stuck) % 3 - 1, p.z + ((p.id + m.stuck) % 2 ? 2 : -2)];
    return g.straight(p.x, p.z, c.x, c.z) ? [c.x, c.z] : g.next(g.way(HOME[p.team].x + 9, HOME[p.team].z + 25), p.x, p.z);
  }

  /** Whoever wants to go on but has not left a place for a while, such as between two cars, tries another direction for a moment, and longer each time. */
  private slips(p: Person, m: Mind, to: Point | null, foe: boolean): Point | null {
    if (foe || !to || hyp(to[0] - p.x, to[1] - p.z) < 0.5) { m.held = 0; return to; }
    if (hyp(p.x - m.hx, p.z - m.hz) > 1.6 || Math.abs(p.y - m.hy) > 0.6) { m.hx = p.x; m.hy = p.y; m.hz = p.z; m.held = m.slips = 0; return to; }
    m.held += DT;
    if (m.held < 2.5) return to;
    if (m.held > 3.2 + m.slips * 0.4) { m.held = 1.5; if (++m.slips > 5) { m.slips = 0; if (m.car >= 0) m.car = -2; m.hunt = m.perch = null; } return to; }
    if (m.held - DT < 2.5) m.slip = this.rng.range(-Math.PI, Math.PI);
    return [p.x + Math.cos(m.slip) * 3, p.z + Math.sin(m.slip) * 3];
  }
  /** Around a car that stands in the way. */
  private past(p: Person, to: Point | null): Point | null {
    if (to) for (const c of this.sim.s.cars) {
      const dx = c.x - p.x, dz = c.z - p.z, ax = to[0] - p.x, az = to[1] - p.z;
      if (c.hp <= 0 || Math.abs(dx) > 4 || Math.abs(dz) > 4 || Math.abs(c.y - p.y) > 1.5 || dx * ax + dz * az < 0 || this.sim.cars.gap(c, p.x, p.z) > 0.8) continue;
      const k = (dx * az - dz * ax > 0 ? 1 : -1) * 2 / (hyp(dx, dz) || 1);
      return [p.x - dz * k, p.z + dx * k];
    }
    return to;
  }

  private steer(p: Person, m: Mind, to: Point, last: Point): Point | null {
    const { ground, s } = this.sim, g = ground.walk, house = ground.houseAt(p.x, p.z), high = !!house && p.y > house.base + 0.12;
    const perch = m.hunt ?? (m.perch && (!m.perch.house || m.perch.house.floors >= m.perch.level) ? m.perch : null);
    if (perch && (to === last || m.hunt)) to = last = perch.house?.foot ?? perch.at;
    const d = hyp(to[0] - p.x, to[1] - p.z), there = !!perch?.house && house === perch.house && to === last;
    if (to !== last && d < 4) m.via = true;
    if ((s.tick + p.id) % 30 === 0) {
      m.stuck = hyp(p.x - m.px, p.z - m.pz) < 0.25 ? m.stuck + 1 : 0;
      m.px = p.x;
      m.pz = p.z;
      // Somebody else stands there: another place will do.
      if (m.stuck > 3 && d < 2 && !perch?.house) { m.spot = this.rng.int(10); m.perch = null; m.stuck = 0; }
    }
    if (high || there) {
      const at = climb(house!, p, there ? perch!.level : 0) ?? (there ? perch!.at : null);
      if (at) {
        if (at === perch?.at && hyp(at[0] - p.x, at[1] - p.z) < 0.3) { m.stuck = 0; if (m.hunt?.look && m.foe < 0) { m.perch = m.hunt; m.stay = m.hunt.look; m.idle = 0; } m.hunt = null; return null; }
        if (m.stuck > 6) { m.perch = m.hunt = null; m.stuck = 0; }
        return m.stuck > 1 && m.stuck % 2 ? [at[0] + this.rng.range(-1.5, 1.5), at[1] + this.rng.range(-1.5, 1.5)] : at;
      }
    }
    if (to === last && d < 0.4) { m.stuck = 0; return null; }
    if (m.stuck > 1) return [p.x + Math.cos(p.id + m.stuck * 2.4) * 2, p.z + Math.sin(p.id + m.stuck * 2.4) * 2];
    if (d < 12 && g.straight(p.x, p.z, to[0], to[1])) return to;
    const way: Way = g.way(...to);
    return g.next(way, p.x, p.z);
  }
}

/** A place as seen from the foot of the stairs: how far along them, 4 is behind the last step, and how far beside them. */
function local(h: House, x: number, z: number): Point {
  const dx = x - h.foot[0], dz = z - h.foot[1];
  return [dx * h.up[0] + dz * h.up[1], dx * (h.footBeside[0] - h.foot[0]) + dz * (h.footBeside[1] - h.foot[1])];
}
/** Where to go next within a house to get to a floor, or null once one is there. */
export function climb(h: House, p: { x: number; y: number; z: number }, want: number): Point | null {
  const [u, v] = local(h, p.x, p.z), high = (p.y - h.base) / FLOOR, level = Math.floor(high + 0.06), beside = v > 0.55, steps = !beside && u > 0.42 && u < 3.62 && high - level > 0.03;
  // Wide enough to reach where "beside" ends, or somebody would turn back and forth between the two.
  const near = (a: Point): boolean => hyp(a[0] - p.x, a[1] - p.z) < 0.5, over = (a: Point, k: number): Point => [a[0] + h.up[0] * k, a[1] + h.up[1] * k];
  if (level < want) {
    if (steps || (!beside && u < 0.6)) return over(h.head, 0.25);
    if (!beside) return u > 2 ? h.headBeside : h.footBeside;
    return near(h.footBeside) || u < 0.5 ? h.foot : h.footBeside;
  }
  if (level > want || steps) {
    if (steps || (!beside && u > 3)) return over(h.foot, -0.15);
    if (!beside) return h.footBeside;
    return near(h.headBeside) ? h.head : h.headBeside;
  }
  return beside ? null : u > 2 ? h.headBeside : h.footBeside;
}
