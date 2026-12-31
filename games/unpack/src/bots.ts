// The computer's players. They see with eyes that look one way, hear steps and shots, tell their
// team what they met, and act through the same Input as a person at the keyboard.
import { Rng } from '../../../shared/engine';
import { H, HOME, Point, SITES, Site, W, clear, coverAt, inside, map, siteAt, straight, wayTo } from './map';
import type { Post } from './maps';
import { Buy, DT, FIRST, GUNS, MAINS, PISTOLS, PRICES, QUIET, RULES, SKILLS, Skill, TossId, forSide, isToss } from './data';
import { Input, Person, Sim, idle, throwAt } from './sim';

interface Mind {
  /** Way that is left, and where it ends. */
  path: Point[]; post: Post | null;
  /** Whom this one sees, and for how long already. */
  foe: number; seen: number;
  /** Where an enemy was last known to be, and how long that is worth something. */
  hint: Point | null; hintT: number;
  yaw: number; pitch: number;
  ex: number; ey: number;
  strafe: number; strafeT: number; burst: number;
  look: number; lookT: number;
  stuck: number; px: number; pz: number;
  wait: number; bought: boolean; zoom: boolean;
  /** Something to throw, where to, and how long it may take. */
  toss: { what: TossId; at: Point; t: number } | null;
  /** Seconds until it thinks of throwing again. */
  calm: number;
  /** Runs from the bomb. */
  away: boolean;
}

/** What standing at a post is worth: share of the reaction that is saved, and the first error of the
 * aim. `come` is that error for guards who come to help and know what waits there. */
const READY = { react: 0.85, err: 0.75, come: 1 };
/** Seconds that the guards wait for each other before they go to a site under attack. */
const GATHER = 10;

const turn = (a: number): number => Math.atan2(Math.sin(a), Math.cos(a));
const toward = (x: number, z: number, x2: number, z2: number): number => Math.atan2(x2 - x, -(z2 - z));

export class Bots {
  private minds = new Map<number, Mind>();
  private rng: Rng;
  private round = 0;
  private site: Site = 'A';
  /** The team that guards knows, or believes to know, where they come. */
  private alarm: Site | null = null;
  /** Seconds until those who come to help go in together. */
  private gather = 0;
  /** How far anybody sees. Less when the player looks from above and has only so much on screen. */
  sight = 40;
  /** The people who look from above while others do not. */
  low = new Set<number>();

  constructor(private sim: Sim, seed: number, private skill: (p: Person) => Skill = () => SKILLS.normal) { this.rng = new Rng(seed); }
  /** All that they have in mind, to go on from there on another device. */
  keep() { const { round, site, alarm, gather } = this; return { round, site, alarm, gather, rng: this.rng.state, minds: [...this.minds], low: [...this.low] }; }
  take({ rng, minds, low, ...o }: ReturnType<Bots['keep']>): void { Object.assign(this, o); this.rng.state = rng; this.minds = new Map(minds); this.low = new Set(low); }

  /** Inputs for everybody not in `humans`. */
  think(humans: number[] = []): Record<number, Input> {
    const { sim } = this, s = sim.s;
    if (s.round !== this.round) this.plan();
    this.gather -= DT;
    this.listen();
    const out: Record<number, Input> = {};
    for (const p of s.people) if (p.hp > 0 && !humans.includes(p.id)) out[p.id] = this.one(p);
    return out;
  }

  private plan(): void {
    const { sim, rng } = this;
    this.round = sim.s.round;
    this.alarm = null;
    this.site = rng.pick(['A', 'B'] as const);
    this.minds.clear();
    const lanes = map.lanes[this.site], split = rng.next();
    const posts = rng.next() < 0.5 ? ['A', 'A', 'B', 'B', 'mid'] as const : rng.next() < 0.5 ? ['A', 'A', 'B', 'B', 'A'] as const : ['A', 'A', 'B', 'B', 'B'] as const;
    const taken = { A: 0, B: 0, mid: 0 };
    const from = { A: rng.int(map.hold.A.length), B: rng.int(map.hold.B.length), mid: rng.int(map.hold.mid.length) };
    let guard = 0;
    for (const p of sim.s.people) {
      const raid = sim.side(p) === 'raid';
      const k = raid ? 'mid' : posts[guard++ % posts.length];
      const all = map.hold[k];
      const nth = raid ? 0 : taken[k]++, base = all[(from[k] + nth) % all.length];
      // In large teams several share a post and spread out around it.
      const post: Post | null = raid ? null : nth < all.length ? base : [this.beside(base[0]), base[1]];
      const lane = lanes[split < 0.4 ? Math.floor((split / 0.4) * lanes.length) : p.id % lanes.length];
      const r = SITES[this.site];
      this.minds.set(p.id, {
        path: raid ? [...lane.map(([x, z]): Point => [x + rng.range(-0.6, 0.6), z + rng.range(-0.6, 0.6)]), [r.x + rng.range(0.7, r.w - 0.7), r.z + rng.range(0.7, r.d - 0.7)]] : [post![0]],
        post, foe: -1, seen: 0, hint: null, hintT: 0, yaw: p.yaw, pitch: 0, ex: 0, ey: 0, strafe: 0, strafeT: 0, burst: 0,
        look: 0, lookT: 0, stuck: 0, px: p.x, pz: p.z, wait: raid ? rng.range(1, 2.5) + (rng.next() < 0.3 ? 6 : 0) : rng.range(0, 0.4), bought: false, zoom: false, toss: null, calm: rng.range(2, 7), away: false,
      });
    }
  }

  private listen(): void {
    const { sim } = this, s = sim.s;
    for (const e of sim.events) {
      if (e.t === 'shot' || e.t === 'step') {
        const from = s.people[e.id], far = e.t !== 'shot' ? 7 : e.gun === 'hammer' || isToss(e.gun) || sim.quiet(from) ? QUIET.heard : 16;
        for (const p of s.people) {
          const m = this.minds.get(p.id);
          if (!m || p.team === from.team || p.hp <= 0 || Math.hypot(p.x - from.x, p.z - from.z) > far) continue;
          // Through walls the direction is only roughly right.
          const blur = clear(p.x, 1, p.z, from.x, 1, from.z) ? 0.4 : 1.6;
          this.tell(m, from.x + this.rng.range(-blur, blur), from.z + this.rng.range(-blur, blur), 2.5);
        }
      } else if (e.t === 'hit' && e.by >= 0) {
        const m = this.minds.get(e.id), by = s.people[e.by];
        if (m) this.tell(m, by.x, by.z, 3);
      } else if (e.t === 'set') { this.alarm = e.site; this.gather = Math.max(this.gather, GATHER * 0.6); }
    }
  }
  private tell(m: Mind, x: number, z: number, t: number): void { m.hint = [x, z]; m.hintT = Math.max(m.hintT, t); }

  private sees(p: Person, o: Person, view: number): boolean {
    const d = Math.hypot(o.x - p.x, o.z - p.z);
    if (d > (this.low.has(o.id) ? 13 : this.sight) || p.white > 0.5 || this.sim.smoked(p.x, p.z, o.x, o.z)) return false;
    if (d > 1.6 && Math.abs(turn(toward(p.x, p.z, o.x, o.z) - p.yaw)) > view) return false;
    const y = this.sim.eye(p);
    return clear(p.x, y, p.z, o.x, o.y + (o.duck ? 0.75 : 1.1), o.z) || clear(p.x, y, p.z, o.x, o.y + 0.5, o.z);
  }

  private one(p: Person): Input {
    const { sim, rng } = this, s = sim.s, m = this.minds.get(p.id)!, k = this.skill(p), i = idle(m.yaw);
    if (s.phase === 'buy') { i.buy = this.shop(p, m); return i; }
    const raid = sim.side(p) === 'raid', b = s.bomb;
    m.hintT -= DT;

    // Whom it sees. Looking around is spread over the ticks, because it costs most.
    if ((sim.tick + p.id) % 6 === 0) {
      let best = -1, near = Infinity;
      for (const o of s.people) {
        if (o.hp <= 0 || o.team === p.team || !this.sees(p, o, k.view)) continue;
        const d = Math.hypot(o.x - p.x, o.z - p.z) * (o.id === m.foe ? 0.7 : 1);
        if (d < near) { near = d; best = o.id; }
      }
      if (best !== m.foe) {
        m.foe = best;
        // It takes less time to react to somebody who was expected there.
        // And whoever stands at a post has the sights on the way in already.
        const ready = (!m.path.length && !!m.post) || this.waits(p, m, raid);
        m.seen = best < 0 ? 0 : ready ? k.react * (raid ? READY.react : 1 - (1 - READY.react) * map.calm) : m.hintT > 0 || (!raid && this.alarm) ? k.react * 0.35 : 0;
        const wild = k.err * (ready ? READY.err * (raid ? 1 : map.calm) : !raid && this.alarm ? READY.come : 2.2);
        m.ex = rng.range(-wild, wild);
        m.ey = rng.range(-wild, wild) * 0.6;
      }
      if (best >= 0) {
        const o = s.people[best];
        this.tell(m, o.x, o.z, 3);
        // One call tells the team.
        for (const q of s.people) if (q.team === p.team && q.id !== p.id && q.hp > 0 && Math.hypot(q.x - o.x, q.z - o.z) < 14) { const n = this.minds.get(q.id); if (n && n.hintT <= 0) this.tell(n, o.x, o.z, 1.5); }
        if (!raid && !this.alarm && b.state !== 'set') { const at = this.near(o.x, o.z); if (at && s.people.filter((q) => q.hp > 0 && q.team !== p.team && this.near(q.x, q.z) === at).length > 1) { this.alarm = at; this.gather = GATHER; } }
      }
    }
    const foe = m.foe >= 0 && s.people[m.foe].hp > 0 ? s.people[m.foe] : null;

    // Where to go.
    const work = this.errand(p, m, i, raid, !!foe);
    const throwing = this.throws(p, m, i, raid, !!foe, work);
    const goal = m.path[0];
    let ahead: Point | null = null;
    if (goal && m.wait <= 0 && !this.waits(p, m, raid)) ahead = this.steer(p, m, goal);
    m.wait -= DT;

    let want = m.yaw, tilt = 0;
    const g = GUNS[p.hand], ammo = p.ammo[p.hand];
    if (foe) {
      m.seen += DT;
      const dx = foe.x - p.x, dz = foe.z - p.z, d = Math.hypot(dx, dz);
      // The error shrinks while it keeps the enemy in view, and comes back when that one moves.
      const calm = 1 - DT * 2.6;
      m.ex = m.ex * calm + rng.range(-1, 1) * k.err * (0.12 + 0.05 * Math.hypot(foe.vx, foe.vz));
      m.ey = m.ey * calm + rng.range(-1, 1) * k.err * 0.09;
      const chest = p.hand === 'loadBeam' || g.pellets ? 0.52 : 0.55;
      const hy = clear(p.x, sim.eye(p), p.z, foe.x, foe.y + 0.55, foe.z) ? chest : 1.05;
      want = toward(p.x, p.z, foe.x, foe.z) + m.ex;
      tilt = Math.atan2(foe.y + hy * (foe.duck ? 0.7 : 1) - sim.eye(p), d) + m.ey - p.kick * 0.75;
      const off = Math.abs(turn(want - m.yaw));
      if (((p.hand === 'hammer' && d > 2) || isToss(p.hand)) && !throwing) i.slot = p.main ? 1 : 2;
      m.burst -= DT;
      if (m.burst < -0.35 - d * 0.012) m.burst = d < 6 ? 1.2 : d < 13 ? 0.45 : 0.24;
      if (m.seen > k.react && !isToss(p.hand) && off < 0.05 + 0.35 / Math.max(1, d) && !work) {
        // Guns that are not automatic need the button let go in between.
        i.fire = g.auto ? m.burst > 0 : sim.tick % (d > 12 ? 20 : 13) < 3;
        if (g.charge || g.alt === 'burst') i.fire = sim.tick % 4 === 0;
      }
      i.zoom = !!g.zoom && d > (g.blind ? 5 : 11);
      // Moves sideways between bursts, stands for the long shots.
      m.strafeT -= DT;
      if (m.strafeT <= 0) { m.strafeT = rng.range(0.35, 0.9); m.strafe = d > 11 || g.blind ? (rng.next() < 0.6 ? 0 : rng.pick([-1, 1])) : rng.pick([-1, 1, -1, 1, 0]); }
      if (!work) {
        const close = g.pellets && d > 3.5 ? 0.9 : raid && d > 9 && !g.blind ? 0.35 : 0;
        i.mx = (-dz / d) * m.strafe * 0.8 + (dx / d) * close;
        i.mz = (dx / d) * m.strafe * 0.8 + (dz / d) * close;
        if (i.fire && d > 8) { i.mx *= 0.15; i.mz *= 0.15; }
      }
    } else {
      m.seen = 0;
      if (ahead && !work) {
        const d = Math.hypot(ahead[0] - p.x, ahead[1] - p.z) || 1;
        i.mx = (ahead[0] - p.x) / d;
        i.mz = (ahead[1] - p.z) / d;
        want = toward(p.x, p.z, ahead[0], ahead[1]);
      } else if (m.post && !this.alarm) {
        want = toward(p.x, p.z, m.post[1][0], m.post[1][1]) + this.glance(m, 0.35);
      } else want = m.look + this.glance(m, 1.1);
      if (m.hint && m.hintT > 0 && !work) want = toward(p.x, p.z, m.hint[0], m.hint[1]);
      if (!foe && ammo && ammo.mag < GUNS[p.hand].mag * 0.45 && m.hintT < 0) i.reload = true;
      if (p.main && p.hand !== p.main && !work && !throwing && p.ammo[p.main]!.mag + p.ammo[p.main]!.spare > 0) i.slot = 1;
    }
    if (ammo && ammo.mag + ammo.spare === 0) i.slot = p.hand === p.main ? 2 : 3;
    // The silencer goes on while nobody is near, and three at a time stay as they are.
    if (!foe && m.hintT < 0 && g.alt === 'quiet' && ammo && !ammo.alt && p.id % 2 && !throwing) i.zoom = sim.tick % 40 === 0;
    if (p.hand === 'pinMine' && p.cd <= 0.1 && !foe) { i.fire = sim.tick % 4 === 0; tilt = -0.7; }

    if (throwing) {
      const q = m.toss!, d = Math.hypot(q.at[0] - p.x, q.at[1] - p.z);
      want = toward(p.x, p.z, q.at[0], q.at[1]);
      tilt = throwAt(d, true, sim.eye(p));
      i.mx = i.mz = 0;
      i.hold = q.what;
      i.fire = p.hand === q.what && p.cd <= 0 && !p.held && Math.abs(turn(want - m.yaw)) < 0.05 && Math.abs(m.pitch - tilt) < 0.06;
      if (i.fire) { m.toss = null; m.calm = rng.range(4, 9); }
    }

    const step = k.turn * DT, diff = turn(want - m.yaw);
    m.yaw = turn(m.yaw + Math.max(-step, Math.min(step, diff * (foe ? 0.22 : 0.12))));
    m.pitch += (tilt - m.pitch) * 0.2;
    i.yaw = m.yaw;
    i.pitch = m.pitch;
    return i;
  }

  /** Whoever comes to help from elsewhere stops outside the site until the others are there too. */
  private waits(p: Person, m: Mind, raid: boolean): boolean {
    if (raid || !this.alarm || this.gather <= 0 || !m.path.length || this.near(p.x, p.z) === this.alarm) return false;
    const r = SITES[this.alarm];
    return wayTo(r.x + r.w / 2, r.z + r.d / 2)[cell(p)] < 20;
  }
  private glance(m: Mind, wide: number): number {
    m.lookT -= DT;
    if (m.lookT <= 0) { m.lookT = this.rng.range(1, 2.6); m.strafe = this.rng.range(-wide, wide); }
    return m.strafe;
  }
  /** Open ground close to a place and in sight of it. */
  private beside([x, z]: Point): Point {
    for (let n = 0; n < 12; n++) {
      const a = this.rng.next() * 7, d = this.rng.range(0.8, 2.6), q: Point = [x + Math.cos(a) * d, z + Math.sin(a) * d];
      if (coverAt(Math.floor(q[0]), Math.floor(q[1])) === 0 && straight(x, z, q[0], q[1])) return q;
    }
    return [x, z];
  }
  private near(x: number, z: number): Site | null { return inside(map.zone.A, x, z) ? 'A' : inside(map.zone.B, x, z) ? 'B' : null; }

  /** Decides about the bomb and the way. True while its hands are busy with the bomb. */
  private errand(p: Person, m: Mind, i: Input, raid: boolean, foe: boolean): boolean {
    const { sim, rng } = this, s = sim.s, b = s.bomb;
    if (s.phase !== 'live') return false;
    const to = (x: number, z: number): void => { m.path = [[x, z]]; m.wait = 0; };
    const goal = m.path.at(-1);
    if (raid) {
      if (b.state === 'held' && b.by === p.id) {
        if (siteAt(p.x, p.z) && !foe) {
          // Somewhere open, so that it can be reached.
          if (coverAt(Math.floor(p.x), Math.floor(p.z)) === 0) { i.use = true; return true; }
        }
        // Late in the round there is no more waiting.
        if (s.t < 30) m.wait = 0;
      } else if (b.state === 'down') {
        const first = sim.alive('raid').sort((x, y) => wayTo(b.x, b.z)[cell(x)] - wayTo(b.x, b.z)[cell(y)])[0];
        if (first === p && (!goal || goal[0] !== b.x)) to(b.x, b.z);
      } else if (b.state === 'held' && !m.path.length && !siteAt(s.people[b.by].x, s.people[b.by].z) && (this.sim.tick + p.id * 7) % 240 === 0) {
        // The new carrier needs a way, the others look around.
        const at = rng.pick(map.keep[this.site]);
        to(at[0], at[1]);
      } else if (b.state === 'set' && m.post === null && !m.away) {
        const at = s.people.length > 10 ? this.beside(map.keep[b.site!][p.id % 5]) : map.keep[b.site!][p.id % 5];
        m.post = [at, [b.x, b.z]];
        to(at[0], at[1]);
      }
      if (b.state === 'held' && b.by === p.id && !m.path.length) {
        const r = SITES[this.site];
        to(r.x + rng.range(0.7, r.w - 0.7), r.z + rng.range(0.7, r.d - 0.7));
      }
      // Seconds before the bomb goes off, they run.
      if (b.state === 'set' && b.t < 6 && Math.hypot(p.x - b.x, p.z - b.z) < RULES.blast + 1 && !m.away) { m.away = true; m.post = null; to(HOME.raid.x + HOME.raid.w / 2, HOME.raid.z + 0.7 + (p.id % 4)); }
      return false;
    }
    if (b.state === 'set') {
      const guards = sim.alive('guard').sort((x, y) => Math.hypot(x.x - b.x, x.z - b.z) - Math.hypot(y.x - b.x, y.z - b.z));
      const late = b.t < sim.unplugTime(p) + 3, lost = b.t < sim.unplugTime(p) - p.work && Math.hypot(p.x - b.x, p.z - b.z) < 12;
      if (lost) { if (!m.away) { m.away = true; to(HOME.guard.x + HOME.guard.w / 2, HOME.guard.z + 0.7 + (p.id % 4)); } return false; }
      const mine = guards[0] === p;
      if (mine && Math.hypot(p.x - b.x, p.z - b.z) < 0.9 && (!foe || late || p.work > sim.unplugTime(p) * 0.7)) { i.use = true; return true; }
      if (!goal || (mine ? goal[0] !== b.x : Math.hypot(goal[0] - b.x, goal[1] - b.z) > 6)) {
        if (mine) to(b.x, b.z);
        else { const at = rng.pick(map.keep[b.site!]); to(at[0], at[1]); m.look = toward(at[0], at[1], b.x, b.z); }
      }
      return false;
    }
    if (this.alarm && m.post && this.near(...m.post[0]) !== this.alarm && (p.id * 7 + s.round) % 5 > 0) {
      const [spot, look] = rng.pick(map.hold[this.alarm]);
      m.post = [s.people.length > 10 ? this.beside(spot) : spot, look];
      to(m.post[0][0], m.post[0][1]);
      m.wait = rng.range(0.4, 1.4);
    }
    // A pin on the way in, once it stands at its post.
    if (!m.path.length && p.bag.pinMine > 0 && !foe && p.hand !== 'pinMine' && !m.toss) i.hold = 'pinMine';
    return false;
  }

  /** Whether it is about to throw something. Then it stands still and looks there. */
  private throws(p: Person, m: Mind, i: Input, raid: boolean, foe: boolean, work: boolean): boolean {
    const { sim, rng } = this, s = sim.s;
    m.calm -= DT;
    if (m.toss) {
      m.toss.t -= DT;
      if (m.toss.t <= 0 || foe || work || !p.bag[m.toss.what]) m.toss = null;
      return !!m.toss;
    }
    if (m.calm > 0 || foe || work || s.phase !== 'live' || (sim.tick + p.id) % 20 || p.white > 0) return false;
    const go = (what: TossId, x: number, z: number, near: number, far: number): boolean => {
      const d = Math.hypot(x - p.x, z - p.z);
      if (!p.bag[what] || d < near || d > far || !clear(p.x, 1.3, p.z, x, 1.3, z)) return false;
      m.toss = { what, at: [x, z], t: 1.6 };
      return true;
    };
    // Whoever was heard or seen a moment ago gets something thrown at.
    if (m.hint && m.hintT > 0.3) {
      const [x, z] = m.hint;
      const done = rng.next() < 0.5 ? go('errorNade', x, z, 4.5, 14) || go('whitePage', x, z, 4, 14) : go('whitePage', x, z, 4, 14) || go('errorNade', x, z, 4.5, 14);
      if (!done) m.calm = 0.8;
      return done;
    }
    // The attackers put smoke in front of the site before they walk in.
    if (raid && s.bomb.state !== 'set' && p.bag.mosaic) {
      const r = SITES[this.site], x = r.x + r.w / 2, z = r.z + r.d / 2;
      if (go('mosaic', x + rng.range(-2, 2), z + rng.range(-2, 2), 5, 15)) return true;
    }
    m.calm = 0.5;
    return false;
  }

  private steer(p: Person, m: Mind, goal: Point): Point | null {
    if (Math.hypot(goal[0] - p.x, goal[1] - p.z) < (m.path.length > 1 ? 1 : 0.35)) {
      m.path.shift();
      if (!m.path.length) m.look = m.yaw;
      return m.path[0] ?? null;
    }
    // Standing in front of something: a step aside.
    if ((this.sim.tick + p.id) % 30 === 0) {
      m.stuck = Math.hypot(p.x - m.px, p.z - m.pz) < 0.25 ? m.stuck + 1 : 0;
      m.px = p.x;
      m.pz = p.z;
      if (m.stuck > 6 && m.path.length === 1 && this.sim.s.bomb.state !== 'set') { m.path = []; m.stuck = 0; return null; }
    }
    if (m.stuck > 1) return [p.x + Math.cos(p.id + m.stuck * 2.4) * 2, p.z + Math.sin(p.id + m.stuck * 2.4) * 2];
    if (straight(p.x, p.z, goal[0], goal[1])) return goal;
    const f = wayTo(goal[0], goal[1]);
    let x = Math.floor(p.x), z = Math.floor(p.z), best: Point | null = null;
    // Follows the field for some cells and heads for the last one in a straight line from here.
    for (let n = 0; n < 9; n++) {
      let low = f[z * W + x], nx = x, nz = z;
      if (!isFinite(low)) low = 1e9;
      for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) {
        const cx = x + a, cz = z + b;
        if (cx < 0 || cz < 0 || cx >= W || cz >= H || f[cz * W + cx] >= low || (a && b && (coverAt(x, cz) > 0 || coverAt(cx, z) > 0))) continue;
        low = f[cz * W + cx]; nx = cx; nz = cz;
      }
      if (nx === x && nz === z) break;
      x = nx; z = nz;
      if (best && !straight(p.x, p.z, x + 0.5, z + 0.5)) break;
      best = [x + 0.5, z + 0.5];
    }
    return best;
  }

  /** One thing at a time, some ticks apart. Saves when the money is short. */
  private shop(p: Person, m: Mind): Buy | undefined {
    if (m.bought || (this.sim.tick + p.id * 11) % 24) return;
    const { sim, rng } = this, side = sim.side(p), c = p.money, first = sim.s.round === 1 || sim.s.round === sim.rules.swap + 1;
    const pick = (all: Buy[]): Buy | undefined => (all.length ? rng.pick(all) : undefined);
    const within = (all: Buy[], most: number, least = 0): Buy[] => all.filter((g) => forSide(g, side) && PRICES[g] <= most && PRICES[g] >= least);
    if (!p.main && !first) {
      // A rifle or better if it can be paid with something to spare, a cheaper weapon now and then, or nothing.
      const good = within(MAINS, c - (side === 'guard' ? 50 : 700), 2500);
      // The dear ones are heavy and only now and then worth it.
      const best = good.filter((g) => (PRICES[g] < 4000 && g !== 'cursor') || rng.next() < 0.3);
      if (best.length) return pick(best);
      const cheap = within(MAINS, c - 300, 1200);
      if (cheap.length && rng.next() < 0.6) return pick(cheap);
    }
    if (p.armor < 60 && c >= PRICES.helmet && (p.main || c > 2200)) return 'helmet';
    if (p.armor < 60 && c >= PRICES.armor && (p.main || (first && p.id % 3 > 0))) return 'armor';
    if (!p.main && p.pistol === FIRST[side] && rng.next() < 0.5) { const g = pick(within(PISTOLS, Math.min(c, 800), 550)); if (g) return g; }
    if (side === 'guard' && !p.tool && c >= PRICES.tool && (p.main || first)) return 'tool';
    for (const [what, odds] of [['errorNade', 0.5], ['whitePage', 0.5], ['mosaic', side === 'raid' ? 0.35 : 0.1], ['pinMine', side === 'guard' ? 0.35 : 0]] as const) {
      if (!p.bag[what] && c >= PRICES[what] + (p.main ? 0 : 200) && rng.next() < odds) return what;
    }
    m.bought = true;
    return undefined;
  }
}
const cell = (p: Person): number => Math.floor(p.z) * W + Math.floor(p.x);
