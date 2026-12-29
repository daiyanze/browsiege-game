// The computer's players of "占线". Squads choose a point and a way there, each of them looks, hears,
// shoots and throws, and all act through the same Input as a person at the keyboard. Looking and
// shooting are those of the unpacking's players, on a larger ground.
import { Rng, Way } from '../engine';
import { DT, GEAR, GUNS, GunId, HEARD, Kit, MAINS, PINS, PISTOLS, QUIET, RULES, SIGHT, SKILLS, SQUAD, Skill, TOSSES, Team, TossId, isToss } from './data';
import { FLAGS, HOME, NODES, Point, W, flagAt } from './map';
import { Input, Person, Sim, idle, throwAt } from './sim';

interface Mind {
  /** Which place of its point is its own, and whether it has gone around by the node of its squad. */
  spot: number; via: boolean;
  /** Whom this one sees, and for how long already. */
  foe: number; seen: number;
  /** Where an enemy was last known to be, and how long that is worth something. */
  hint: Point | null; hintT: number;
  yaw: number; pitch: number; ex: number; ey: number;
  strafe: number; strafeT: number; burst: number;
  look: number; lookT: number;
  stuck: number; px: number; pz: number;
  toss: { at: Point; t: number } | null;
  calm: number;
  /** What it comes back with. */
  kit: Kit;
}
interface Squad { team: Team; ids: number[]; at: number; node: number; t: number }

/** What standing at a post is worth: share of the reaction that is saved, and the first error of the aim. */
const READY = { react: 0.6, err: 0.9 };
/** How much worse the aim gets with each cell beyond a few. */
const SHAKE = 0.4;
const turn = (a: number): number => Math.atan2(Math.sin(a), Math.cos(a));
const toward = (x: number, z: number, x2: number, z2: number): number => Math.atan2(x2 - x, -(z2 - z));

export class Bots {
  private minds: Mind[];
  private squads: Squad[] = [];
  private main = [-1, -1];
  private turns = 0;
  /** Open places within reach of each flag, the ones beside something to hide behind first. */
  private spots: Point[][];
  /** How far anybody sees. Less when the player looks from above and has only so much on screen. */
  sight = SIGHT.eyes;

  constructor(private sim: Sim, seed: number, private skill: (p: Person) => Skill = () => SKILLS.normal, private rng = new Rng(seed)) {
    const { ground: g, s } = sim;
    this.spots = FLAGS.map((f) => {
      const all: { at: Point; worth: number }[] = [];
      for (let z = -4; z <= 4; z++) for (let x = -4; x <= 4; x++) {
        const at: Point = [f.x + x + 0.5, f.z + z + 0.5];
        if (Math.hypot(at[0] - f.x, at[1] - f.z) > RULES.reach - 0.6 || g.over(...at) !== 0) continue;
        let worth = 0;
        for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (g.over(at[0] + a, at[1] + b) > 0) worth++;
        all.push({ at, worth: worth === 1 || worth === 2 ? 1 : 0 });
      }
      all.sort((a, b) => b.worth - a.worth);
      // Not two next to each other.
      const out: Point[] = [];
      for (const { at } of all) if (out.length < 10 && out.every((o) => Math.hypot(o[0] - at[0], o[1] - at[1]) > 1.6)) out.push(at);
      return out;
    });
    this.minds = s.people.map((p) => ({ spot: this.rng.int(10), via: false, foe: -1, seen: 0, hint: null, hintT: 0, yaw: 0, pitch: 0, ex: 0, ey: 0, strafe: 0, strafeT: 0, burst: 0, look: 0, lookT: 0, stuck: 0, px: 0, pz: 0, toss: null, calm: this.rng.range(3, 10), kit: this.arm(p) }));
    for (const p of s.people) {
      if (p.id % sim.size % SQUAD === 0) this.squads.push({ team: p.team, ids: [], at: -1, node: -1, t: 0 });
      this.squads.at(-1)!.ids.push(p.id);
    }
    // All ways that are ever asked for, so that nobody waits for one.
    for (const all of this.spots) for (const at of all) g.way(...at);
    for (const at of NODES) g.way(...at);
    g.work();
    this.squads.forEach((q, n) => this.order(q, n));
  }

  private arm(p: Person): Kit {
    const { rng } = this, far = p.id % 8 === 5;
    const main = rng.pick(MAINS.filter((g) => (GUNS[g].shelf === 'snipers') === far && (!GUNS[g].pellets || rng.next() < 0.5)));
    const toss: TossId = rng.next() < 0.45 ? 'errorNade' : rng.pick(TOSSES);
    return { main, pistol: rng.pick(PISTOLS), toss, gear: rng.next() < 0.6 ? rng.pick(['armor', 'helmet'] as const) : rng.pick(GEAR) };
  }

  /** Inputs for everybody not in `humans`. Whoever is among those leads the squad. */
  think(humans: number[] = []): Record<number, Input> {
    const { sim } = this, { s } = sim;
    this.listen();
    this.aims();
    this.squads.forEach((q, n) => { q.t -= DT; if (q.t <= 0) this.order(q, n, q.ids.find((id) => humans.includes(id))); });
    const out: Record<number, Input> = {};
    for (const p of s.people) if (!humans.includes(p.id)) out[p.id] = p.hp > 0 ? this.one(p) : this.down(p);
    return out;
  }

  // ---- what the squads do -----------------------------------------------------------------------

  /** Steps on the way from a place to a goal, in cells. */
  private far(goal: Point, x: number, z: number): number { return this.sim.ground.way(...goal).far[Math.floor(z) * W + Math.floor(x)] / 5; }

  /** Each team as a whole goes for one point of the others for a while, or it would be weak everywhere. */
  private aims(): void {
    const { sim: { s }, rng } = this;
    this.turns -= DT;
    if (this.turns > 0) return;
    this.turns = rng.range(35, 60);
    this.main = [0, 1].map((t) => { const all = FLAGS.map((_, i) => i).filter((i) => s.posts[i].team !== t); return all.length ? rng.pick(all) : -1; });
  }

  private order(q: Squad, n: number, lead?: number): void {
    const { sim, rng } = this, { s } = sim;
    q.t = rng.range(3, 5);
    const up = q.ids.map((id) => s.people[id]).filter((p) => p.hp > 0), had = q.at;
    const from: Point = up.length ? [up[0].x, up[0].z] : [HOME[q.team].x + 5, HOME[q.team].z + 11];
    let best = -Infinity;
    if (lead !== undefined) {
      // They go where the player goes.
      const p = s.people[lead];
      if (p.hp > 0) FLAGS.forEach((f, i) => { const v = -Math.hypot(f.x - p.x - p.vx * 3, f.z - p.z - p.vz * 3) + (i === had ? 5 : 0); if (v > best) { best = v; q.at = i; } });
    } else FLAGS.forEach((_, i) => {
      const o = s.posts[i], mine = o.team === q.team, sign = q.team ? -1 : 1, foes = o.here[1 - q.team];
      // One's own points are only worth going to when somebody is after them, or now and then to stay.
      let v = mine ? (foes || o.own * sign < 0.95 ? 1.15 : 0.2 + (n % 4 === 3 ? 0.3 : 0)) : o.team === null ? 1.1 : 1;
      v -= this.far(this.spots[i][0], ...from) / 95;
      for (const r of this.squads) if (r !== q && r.team === q.team && r.at === i) v -= mine ? 0.4 : 0.2;
      if (i === this.main[q.team] && n % 4 < 3) v += 0.5;
      v += (i === had ? 0.22 : 0) + rng.next() * 0.25;
      if (v > best) { best = v; q.at = i; }
    });
    if (q.at !== had) this.setOut(q, from);
  }
  /** Chooses how to get there, once for each new goal. */
  private setOut(q: Squad, from: Point): void {
    const { rng } = this, goal = this.spots[q.at][0], direct = this.far(goal, ...from);
    q.node = -1;
    for (const id of q.ids) { this.minds[id].via = false; this.minds[id].spot = rng.int(10); }
    if (direct < 24 || rng.next() < 0.35) return;
    const ways = NODES.map((_, i) => i).filter((i) => { const [x, z] = NODES[i], first = this.far(NODES[i], ...from); return first > 8 && first + this.far(goal, x, z) < direct * 1.35; });
    if (ways.length) q.node = rng.pick(ways);
  }

  /** Comes back at the point of its own that is closest to where the squad goes. */
  private down(p: Person): Input {
    const i = idle();
    if (p.back > 0 || (this.sim.s.tick + p.id * 5) % 30) return i;
    const q = this.squadOf(p), goal = this.spots[q.at][0];
    let at = -1, best = this.far(goal, HOME[p.team].x + 5, HOME[p.team].z + 11);
    this.sim.s.posts.forEach((o, n) => { if (!this.sim.open(p.team, n)) return; const d = this.far(goal, ...this.spots[n][0]); if (d < best) { best = d; at = n; } });
    const m = this.minds[p.id];
    if (p.deaths % 3 === 2) m.kit = this.arm(p);
    m.foe = -1; m.hint = null; m.hintT = 0; m.toss = null; m.stuck = 0; m.pitch = 0; m.via = at >= 0; m.yaw = p.team ? -Math.PI / 2 : Math.PI / 2;
    i.back = { at, kit: m.kit };
    return i;
  }
  private squadOf(p: Person): Squad { return this.squads[(p.team ? this.squads.length / 2 : 0) + p.squad]; }

  // ---- what each of them knows -------------------------------------------------------------------

  private listen(): void {
    const { sim, rng } = this, { s } = sim;
    for (const e of sim.events) {
      if (e.t === 'shot' || e.t === 'step') {
        const from = s.people[e.id], far = e.t !== 'shot' ? HEARD.step : e.gun === 'hammer' || isToss(e.gun) || sim.quiet(from) ? QUIET.heard : HEARD.shot;
        for (const p of s.people) {
          if (p.team === from.team || p.hp <= 0) continue;
          const dx = p.x - from.x, dz = p.z - from.z, m = this.minds[p.id];
          if (dx > far || dx < -far || dz > far || dz < -far || m.hintT > 2 || Math.hypot(dx, dz) > far) continue;
          this.tell(m, from.x + rng.range(-1.5, 1.5), from.z + rng.range(-1.5, 1.5), e.t === 'step' ? 2 : 1.2);
        }
      } else if (e.t === 'hit' && e.by >= 0) { const by = s.people[e.by]; this.tell(this.minds[e.id], by.x, by.z, 3); }
    }
  }
  private tell(m: Mind, x: number, z: number, t: number): void { m.hint = [x, z]; m.hintT = Math.max(m.hintT, t); }

  private sees(p: Person, o: Person, d: number, view: number): boolean {
    const g = this.sim.ground, y = this.sim.eye(p);
    if (d > 1.6 && Math.abs(turn(toward(p.x, p.z, o.x, o.z) - p.yaw)) > view) return false;
    return (g.clear(p.x, y, p.z, o.x, o.y + (o.duck ? 0.75 : 1.1), o.z) || g.clear(p.x, y, p.z, o.x, o.y + 0.5, o.z)) && !this.sim.smoked(p.x, p.z, o.x, o.z);
  }
  /** Looks for whom to shoot at. This costs most, so everybody does it only every eighth step. */
  private scan(p: Person, m: Mind, k: Skill): void {
    const { sim, rng } = this, { s } = sim, near: [number, Person][] = [];
    if (p.white <= 0.5) for (const o of s.people) {
      if (o.team === p.team || o.hp <= 0) continue;
      const dx = o.x - p.x, dz = o.z - p.z;
      if (dx > this.sight || dx < -this.sight || dz > this.sight || dz < -this.sight) continue;
      const d = Math.hypot(dx, dz);
      if (d <= this.sight) near.push([d * (o.id === m.foe ? 0.7 : 1), o]);
    }
    near.sort((a, b) => a[0] - b[0]);
    const best = near.find(([, o]) => this.sees(p, o, Math.hypot(o.x - p.x, o.z - p.z), k.view))?.[1] ?? null;
    if ((best?.id ?? -1) !== m.foe) {
      const next = m.foe >= 0 && m.seen > k.react;
      m.foe = best?.id ?? -1;
      const ready = m.hintT > 0 || next, wild = k.err * (ready ? READY.err : 2.2);
      m.seen = best && ready ? k.react * READY.react : 0;
      m.ex = rng.range(-wild, wild);
      m.ey = rng.range(-wild, wild) * 0.6;
    }
    if (!best) return;
    this.tell(m, best.x, best.z, 3);
    // One call tells those around.
    for (const q of s.people) if (q.team === p.team && q !== p && q.hp > 0 && Math.abs(q.x - p.x) < 10 && Math.abs(q.z - p.z) < 10 && this.minds[q.id].hintT <= 0) this.tell(this.minds[q.id], best.x, best.z, 1.5);
  }

  // ---- what each of them does ----------------------------------------------------------------------

  private one(p: Person): Input {
    const { sim, rng } = this, { s, ground } = sim, m = this.minds[p.id], k = this.skill(p), i = idle(m.yaw), q = this.squadOf(p), post = s.posts[q.at];
    m.hintT -= DT;
    if ((s.tick + p.id) % 8 === 0) this.scan(p, m, k);
    const foe = m.foe >= 0 && s.people[m.foe].hp > 0 ? s.people[m.foe] : null;
    const throwing = this.throws(p, m, i, !!foe);
    const here = flagAt(p.x, p.z, RULES.reach) === q.at, spots = this.spots[q.at], goal = spots[m.spot % spots.length];
    const ahead = this.steer(p, m, q.node >= 0 && !m.via && !here ? NODES[q.node] : goal, goal);

    let want = m.yaw, tilt = 0;
    const g = GUNS[p.hand], ammo = p.ammo[p.hand], arms: GunId[] = [p.kit.main, p.kit.pistol];
    if (foe) {
      m.seen += DT;
      const dx = foe.x - p.x, dz = foe.z - p.z, d = Math.hypot(dx, dz) || 1e-3, y = sim.eye(p);
      // The error shrinks while it keeps the enemy in view, and comes back when that one moves.
      const calm = 1 - DT * 2.6;
      // On this large ground most are far away, and there it never gets as steady.
      const wide = k.err * (1 + Math.max(0, d - 7) * SHAKE);
      m.ex = m.ex * calm + rng.range(-1, 1) * wide * (0.12 + 0.05 * Math.hypot(foe.vx, foe.vz));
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
      if (ahead && !here && !g.blind) { const e = Math.hypot(ahead[0] - p.x, ahead[1] - p.z) || 1; fx = ((ahead[0] - p.x) / e) * 0.5; fz = ((ahead[1] - p.z) / e) * 0.5; }
      if (g.pellets && d > 3.5) { fx = (dx / d) * 0.9; fz = (dz / d) * 0.9; }
      i.mx = (-dz / d) * m.strafe * 0.8 + fx;
      i.mz = (dx / d) * m.strafe * 0.8 + fz;
      if (i.fire && d > 8) { i.mx *= 0.15; i.mz *= 0.15; }
    } else {
      m.seen = 0;
      if (ahead) {
        const d = Math.hypot(ahead[0] - p.x, ahead[1] - p.z) || 1;
        i.mx = (ahead[0] - p.x) / d;
        i.mz = (ahead[1] - p.z) / d;
        want = toward(p.x, p.z, ahead[0], ahead[1]);
        i.run = m.hintT < 0 && !here && d > 1.5 && p.reload <= 0;
      } else {
        // Looks away from the flag, where others would come from.
        m.lookT -= DT;
        if (m.lookT <= 0) { m.lookT = rng.range(1, 2.6); m.look = rng.next() < 0.3 ? rng.range(-3, 3) : toward(FLAGS[q.at].x, FLAGS[q.at].z, p.x, p.z) + rng.range(-1, 1); }
        want = m.look;
      }
      if (m.hint && m.hintT > 0) want = toward(p.x, p.z, m.hint[0], m.hint[1]);
      if (ammo && ammo.mag < g.mag * 0.45 && m.hintT < 0) i.reload = true;
      const main = p.ammo[p.kit.main]!;
      if (p.hand !== p.kit.main && !throwing && main.mag + main.spare > 0) i.slot = 1;
      if (g.alt === 'quiet' && ammo && !ammo.alt && p.id % 2 && m.hintT < 0) i.zoom = s.tick % 40 === 0;
      if (sim.pinNear(p) && m.hintT < 0) { i.use = true; i.mx = i.mz = 0; }
      // Pins go to where it stands guard.
      if (p.kit.toss === 'pinMine' && here && !ahead && p.bag > 0 && post.team === p.team && m.calm < 0 && s.pins.filter((o) => o.by === p.id).length < PINS) {
        if (p.hand !== 'pinMine') i.slot = 4;
        else if (p.cd <= 0) { i.fire = s.tick % 4 === 0; i.slot = undefined; tilt = -0.7; if (i.fire) m.calm = rng.range(3, 8); } else i.slot = undefined;
      }
    }
    if (ammo && ammo.mag + ammo.spare === 0) i.slot = p.hand === arms[0] ? 2 : 3;

    if (throwing) {
      const t = m.toss!;
      want = toward(p.x, p.z, t.at[0], t.at[1]);
      tilt = throwAt(Math.hypot(t.at[0] - p.x, t.at[1] - p.z), true, sim.eye(p));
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
    const q = this.squadOf(p), f = FLAGS[q.at], post = this.sim.s.posts[q.at];
    // At whoever was heard or seen a moment ago, or smoke onto the point before walking in.
    const at: Point | null = what !== 'mosaic' ? (m.hint && m.hintT > 0.3 ? m.hint : null) : post.team !== p.team && post.here[1 - p.team] ? [f.x + this.rng.range(-3, 3), f.z + this.rng.range(-3, 3)] : null;
    const d = at ? Math.hypot(at[0] - p.x, at[1] - p.z) : 0;
    if (!at || d < 4.5 || d > 15 || !this.sim.ground.clear(p.x, 1.3, p.z, at[0], 1.3, at[1])) { m.calm = 0.6; return false; }
    m.toss = { at, t: 1.6 };
    return true;
  }

  private steer(p: Person, m: Mind, to: Point, last: Point): Point | null {
    const { ground: g, s } = this.sim, d = Math.hypot(to[0] - p.x, to[1] - p.z);
    if (to !== last && d < 4) m.via = true;
    if (to === last && d < 0.4) { m.stuck = 0; return null; }
    if ((s.tick + p.id) % 30 === 0) {
      m.stuck = Math.hypot(p.x - m.px, p.z - m.pz) < 0.25 ? m.stuck + 1 : 0;
      m.px = p.x;
      m.pz = p.z;
      // Somebody else stands there: another place will do.
      if (m.stuck > 3 && d < 2) { m.spot = this.rng.int(10); m.stuck = 0; }
    }
    if (m.stuck > 1) return [p.x + Math.cos(p.id + m.stuck * 2.4) * 2, p.z + Math.sin(p.id + m.stuck * 2.4) * 2];
    if (d < 12 && g.straight(p.x, p.z, to[0], to[1])) return to;
    const way: Way = g.way(...to);
    return g.next(way, p.x, p.z);
  }
}
