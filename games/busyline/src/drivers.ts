// How the computer's players of "占线" use cars: who gets into which, where they drive and fly, and
// what those at the built in guns shoot at.
import { Rng } from '../../../shared/engine';
import type { Mind, Squad } from './bots';
import { BURSTS, CAR, CarKind, DT, GUNS, HAUL, HZ, RULES, Skill } from './data';
import type { Car } from './cars';
import { Input, Person, Sim, idle } from './sim';
import { FLOOR, HOME, inside } from './world';

const turn = (a: number): number => Math.atan2(Math.sin(a), Math.cos(a));
const toward = (x: number, z: number, x2: number, z2: number): number => Math.atan2(x2 - x, -(z2 - z));
/** How soon each kind fills up: those who fight first. The rest goes to those who are told to. */
const LIKES: Record<CarKind, number> = { tank: 5, heli: 4.5, plane: 4.5, apc: 4, jeep: 3, bike: 2, base: -99, truck: -99, station: -99 };

export class Drivers {
  constructor(private sim: Sim, private rng: Rng) {
    // The way back with a truck, so that it is there when somebody needs it.
    for (const c of sim.s.cars) if (c.kind === 'truck') sim.ground.drive.way(c.x, c.z);
  }

  /** The car that somebody at home should take, or null. */
  choose(p: Person, m: Mind, far: number, taken: (car: number) => number): Car | null {
    let best: Car | null = null, most = 1.5;
    if (far < 30) return null;
    for (const c of this.sim.s.cars) {
      if (c.hp <= 0 || c.team !== p.team || Math.hypot(c.x - p.x, c.z - p.z) > 34 || !inside(HOME[p.team], p.x, p.z)) continue;
      const free = c.seats.filter((q) => q < 0).length - taken(c.id), driver = c.seats[0] >= 0;
      if (free <= 0 || (driver && Math.hypot(c.vx, c.vz) > 2)) continue;
      const guns = c.seats.findIndex((q, n) => q < 0 && n > 0 && !!c.mounts[n]);
      // The second in a plane has little to do, and nobody needs four on a flight.
      const like = LIKES[c.kind] - Math.hypot(c.x - p.x, c.z - p.z) * 0.06 + this.rng.next() * 1.4 - (driver || taken(c.id) ? (guns > 0 && c.kind !== 'plane' ? 0.8 : 1.8) : 0);
      if (like > most) { most = like; best = c; }
    }
    return best;
  }

  /** What somebody does who sits in one. */
  ride(p: Person, m: Mind, q: Squad, k: Skill): Input {
    const { sim } = this, { s } = sim, c = s.cars[p.car], t = CAR[c.kind], i = idle(m.yaw), f = sim.ground.flags[q.at], d = Math.hypot(f.x - p.x, f.z - p.z);
    const mount = c.mounts[p.seat];
    i.pitch = 0;
    if (c.kind === 'base' || c.kind === 'truck') { this.haul(p, m, c, i); return i; }
    if (mount) this.aim(p, m, c, i, k); else if (m.foe >= 0 && s.people[m.foe].hp > 0) {
      const o = s.people[m.foe], far = Math.hypot(o.x - p.x, o.z - p.z);
      m.seen += DT;
      i.yaw = m.yaw = turn(m.yaw + Math.max(-k.turn * DT, Math.min(k.turn * DT, turn(toward(p.x, p.z, o.x, o.z) + m.ex - m.yaw) * 0.25)));
      i.pitch = Math.atan2(o.y + 0.6 - sim.eye(p), far) + m.ey;
      i.fire = p.seat > 0 && m.seen > k.react && Math.abs(turn(toward(p.x, p.z, o.x, o.z) - m.yaw)) < 0.12 && s.tick % (GUNS[p.hand].auto ? 60 : 14) < (GUNS[p.hand].auto ? 25 : 3);
    } else i.yaw = m.yaw = turn(m.yaw + turn(c.yaw - m.yaw) * 0.05);
    if (p.seat > 0) {
      // Nobody at the wheel for a while: takes it. Close to the point those without a gun get out.
      if (c.seats[0] < 0 && (m.wait += DT) > 1) { m.wait = 0; i.slot = 1; return i; }
      if (c.seats[0] >= 0) m.wait = 0;
      if (t.air === 'heli' ? d < 6 && !mount : (!mount || c.kind === 'jeep') && d < RULES.reach + 1.5 && Math.hypot(c.vx, c.vz) < 6 && c.kind !== 'plane') i.enter = true;
      return i;
    }
    if (t.air === 'heli') this.hover(m, c, i, f); else if (t.air === 'plane') this.fly(m, c, i, f); else this.drive(p, m, c, i, q, f, d);
    return i;
  }

  private drive(p: Person, m: Mind, c: Car, i: Input, q: Squad, f: { x: number; z: number }, d: number): void {
    const { s } = this.sim, heavy = c.kind === 'tank' || c.kind === 'apc';
    // Waits a moment at home for those who are coming.
    if (m.wait > 0) { m.wait -= DT; i.mx = i.mz = 0; return; }
    if (!heavy && d < RULES.reach + 1) { if (Math.hypot(c.vx, c.vz) < 5) i.enter = true; return; }
    if (heavy && d < RULES.reach - 1) return;
    // A tank that has something in front of its barrel stays where it is.
    if (heavy && m.prey && s.tick % 240 < 150) return;
    this.head(p, m, c, i, f, d);
  }
  /** Along the way to a place, and back and forth when something is in it. */
  private head(p: Person, m: Mind, c: Car, i: Input, f: { x: number; z: number }, d: number): void {
    const { ground, s } = this.sim, t = CAR[c.kind], heavy = t.top < 9;
    if ((s.tick + p.id) % 30 === 0) { m.stuck = Math.hypot(c.x - m.px, c.z - m.pz) < 0.5 ? m.stuck + 1 : 0; m.px = c.x; m.pz = c.z; }
    if (m.stuck > 2) { const back = m.stuck % 5 < 3; i.drive = { go: back ? -1 : 1, turn: (m.stuck + p.id) % 2 ? 1 : -1 }; if (m.stuck > 16) i.enter = true; return; }
    const way = ground.drive.way(f.x, f.z), at = ground.drive.next(way, c.x, c.z, 11) ?? (d < 14 ? [f.x, f.z] : null);
    if (!at) { m.stuck = 3; return; }
    const off = turn(toward(c.x, c.z, at[0], at[1]) - c.yaw), slow = Math.abs(off) > 0.9 ? 0.3 : Math.abs(off) > 0.4 ? 0.6 : 1;
    i.drive = { go: Math.min(slow, heavy ? 1 : 0.35 + d / 25) * (t.top > 10 ? 0.85 : 1), turn: Math.max(-1, Math.min(1, off * 2.6)) };
  }

  /** The base to the nearest point of their own, where it becomes a station, and a truck between home and there. */
  private haul(p: Person, m: Mind, c: Car, i: Input): void {
    const { sim } = this, { s, ground: { flags } } = sim, still = Math.hypot(c.vx, c.vz) < 0.6;
    i.yaw = m.yaw = turn(m.yaw + turn(c.yaw - m.yaw) * 0.05);
    i.mx = i.mz = 0;
    if (m.duty !== c.id) { if (still) i.enter = true; return; }
    if (p.seat > 0) {
      // Next to a player who drives: puts it up once that one stops somewhere it can stand.
      if (c.seats[0] >= 0) { m.wait = 0; i.use = !!sim.cars.chore(p) && s.people[c.seats[0]].kit.job !== p.kit.job; } else if ((m.wait += DT) > 4) { m.wait = 0; i.slot = 1; }
      return;
    }
    let to: { x: number; z: number } | null = null, near = 0;
    if (c.kind === 'base') {
      let least = Infinity;
      flags.forEach((f, n) => { const d = Math.hypot(f.x - c.x, f.z - c.z) + s.posts[n].here[1 - c.team] * 12; if (s.posts[n].team === c.team && d < least) { least = d; to = f; } });
      near = m.stuck > 4 ? HAUL.reach - 0.5 : HAUL.reach - 3.5;
    } else {
      const at = sim.cars.station(c.team), full = c.load >= (inside(HOME[c.team], c.x, c.z) ? HAUL.load : 1);
      if (!at) return;
      if (full) { to = at; near = CAR.station.long / 2 + 3.5; } else { to = { x: c.team ? HOME[1].x + HOME[1].w - 8.5 : 10.5, z: sim.cars.stand(c).z }; near = inside(HOME[c.team], c.x, c.z) ? 99 : 0; }
      if (full && at.load + 20 > HAUL.most) return;
    }
    if (!to) return;
    const d = Math.hypot(to.x - c.x, to.z - c.z);
    if (d < near) { if (still) i.use = s.tick % HZ > 0 || c.work > 0; m.stuck = 0; i.drive = { go: 0, turn: 0 }; return; }
    this.head(p, m, c, i, to, d);
  }

  private hover(m: Mind, c: Car, i: Input, f: { x: number; z: number }): void {
    const { s, ground } = this.sim;
    if (m.wait > 0) { m.wait -= DT; i.up = 0; return; }
    // Around the point in a wide circle, high enough for every house, a little lower while it shoots.
    const a = Math.atan2(c.z - f.z, c.x - f.x) + 0.35, r = m.prey ? 17 : 12, tx = f.x + Math.cos(a) * r, tz = f.z + Math.sin(a) * r, d = Math.hypot(tx - c.x, tz - c.z), low = Math.max(ground.ground(c.x, c.z), 0) + FLOOR * 5 + 5;
    i.up = Math.max(-1, Math.min(1, (low - c.y) * 0.5 - c.vy * 0.15));
    if (c.y < low - 6) { i.mx = i.mz = 0; i.yaw = m.yaw = c.yaw; return; }
    const pace = Math.min(1, d / 9) * (m.prey ? 0.35 : 0.8);
    i.mx = ((tx - c.x) / (d || 1)) * pace;
    i.mz = ((tz - c.z) / (d || 1)) * pace;
    if (!m.prey) i.yaw = m.yaw = turn(m.yaw + turn(toward(c.x, c.z, Math.hypot(f.x - c.x, f.z - c.z) > 20 ? tx : f.x, Math.hypot(f.x - c.x, f.z - c.z) > 20 ? tz : f.z) - m.yaw) * 0.05);
  }

  /** Up from the runway, then again and again down towards something and up again. */
  private fly(m: Mind, c: Car, i: Input, f: { x: number; z: number }): void {
    i.drive = { go: 1, turn: 0 };
    i.fire = false;
    if (c.ground) { i.yaw = c.team ? Math.PI : 0; i.pitch = c.pace > 13 ? 0.35 : 0; m.run = 0; return; }
    const { s, ground } = this.sim, prey = m.prey, goal = prey ? { x: prey.x + prey.vx, y: prey.y + 0.6, z: prey.z + prey.vz } : { x: f.x, y: ground.ground(f.x, f.z), z: f.z };
    const d = Math.hypot(goal.x - c.x, goal.z - c.z), off = turn(toward(c.x, c.z, goal.x, goal.z) - c.yaw), low = Math.max(0, ground.ground(c.x, c.z)) + FLOOR * 5 + 3;
    // `run` above 0 is a dive, below it is on its way out.
    if (m.run >= 0 && (d < 16 || c.y < low || (m.run > 0 && Math.abs(off) > 0.8))) m.run = -this.rng.range(2.5, 4);
    if (m.run < 0) { m.run = Math.min(0, m.run + DT); i.yaw = c.yaw + (c.id % 2 ? 0.25 : -0.25); i.pitch = c.y > 27 ? 0 : 0.4; return; }
    i.yaw = toward(c.x, c.z, goal.x, goal.z);
    const tilt = Math.atan2(goal.y - c.y - 0.6, d);
    if (d < 58 && c.y > low + 5 && Math.abs(off) < 0.35) { m.run = 1; i.pitch = Math.max(-0.6, tilt); } else i.pitch = c.y < low + 8 ? 0.35 : c.y > 30 ? -0.1 : 0.05;
    m.yaw = i.yaw;
    // The guns when it points there, a bomb when it would come down there.
    i.fire = m.run > 0 && Math.abs(off) < 0.07 && Math.abs(tilt - c.pitch) < 0.09 && d < 52 && !!prey;
    const h = c.y - goal.y, v = c.vy, fall = (v + Math.sqrt(v * v + 24 * Math.max(0, h))) / 12;
    const foes = s.posts[ground.flags.indexOf(f as never)]?.here[1 - c.team] ?? 0;
    i.zoom = m.run > 0 && Math.abs(off) < 0.2 && Math.abs(Math.hypot(c.vx, c.vz) * fall - d) < 2.5 && (!!prey || foes > 0) && s.tick % 2 === 0;
  }

  /** Turns the gun of a car to an enemy: people for bullets, cars for what bursts. */
  private aim(p: Person, m: Mind, c: Car, i: Input, k: Skill): void {
    const { sim } = this, { s, ground } = sim, id = CAR[c.kind].seats[p.seat].guns![0], b = BURSTS[id], foe = m.foe >= 0 && s.people[m.foe].hp > 0 ? s.people[m.foe] : null;
    // A bullet does nothing to a tank.
    const prey = m.prey && (b || id === 'autoGun' || CAR[m.prey.kind].soft > 0.1) ? m.prey : null, o = b || id === 'autoGun' ? prey ?? foe : foe ?? prey;
    if (!o) { m.seen = 0; i.yaw = m.yaw = turn(m.yaw + turn((m.hint && m.hintT > 0 ? toward(c.x, c.z, m.hint[0], m.hint[1]) : c.yaw) - m.yaw) * 0.04); return; }
    m.seen += DT;
    const [x, y, z] = sim.cars.muzzle(c, p.seat), d = Math.hypot(o.x - x, o.z - z) || 1, t = b ? d / (b.v || 20) : 0;
    // What flies past is hard to hit.
    const wide = k.err * 0.8 * (1 + Math.max(0, d - 10) * 0.05) * (1 + Math.hypot(o.vx, o.vz) * ('kind' in o ? 0.16 : 0.05)), calm = 1 - DT * 2.6;
    m.ex = m.ex * calm + this.rng.range(-1, 1) * wide * 0.13;
    m.ey = m.ey * calm + this.rng.range(-1, 1) * wide * 0.08;
    const want = toward(x, z, o.x + o.vx * t, o.z + o.vz * t) + m.ex, up = 'kind' in o ? 0.6 : b ? 0.3 : 0.65;
    i.pitch = Math.atan2(o.y + up + (b ? b.drop * t * t * 0.5 : 0) + o.vy * t - y, d) + m.ey;
    i.yaw = m.yaw = want;
    const at = c.mounts[p.seat]!, on = Math.abs(turn(at.yaw - want)) < 0.03 + 0.5 / d && Math.abs(at.pitch - i.pitch) < 0.03 + 0.4 / d;
    i.fire = on && m.seen > k.react && (!!b || s.tick % 100 < 55) && ground.clear(x, y, z, o.x, o.y + up + 0.2, o.z);
    if (GUNS[id].auto === undefined) i.fire = i.fire && s.tick % 3 === 0;
    // A tank uses its small gun on people.
    if (id === 'cannon' && foe && !prey) { i.zoom = i.fire && d < 26; if (d < 5) i.fire = false; }
  }
}
