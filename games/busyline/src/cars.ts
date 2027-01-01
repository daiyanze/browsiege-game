// What drives and flies in "占线": getting in and out, seats, driving, flying, the guns that are built
// in, and breaking. It is a part of the rules and works on the same plain state as `Sim`.
import { Arm, BODY, BURSTS, CAR, CarKind, CarType, DRIVE, DT, GARAGE, GUNS, HAUL, Seat, TRUCKS, Team } from './data';
import type { Input, Person, Sim } from './sim';
import { H, HOME, Point, RUNWAY, W, WATER, inside } from './world';
import { hyp, hyp3 } from '../../../shared/content/hyp';

export interface Mount { yaw: number; pitch: number; guns: { mag: number; reload: number; cd: number }[] }
export interface Car {
  id: number; kind: CarKind; team: Team; /** Which place at home is its own. */ place: number;
  x: number; y: number; z: number; vx: number; vy: number; vz: number;
  yaw: number; pitch: number; roll: number; /** How fast it goes ahead. */ pace: number;
  /** 0 is none: it broke, and `back` counts down to the next. */
  hp: number; back: number;
  /** Who sits where, -1 for nobody. The first one drives. */
  seats: number[]; mounts: (Mount | null)[];
  /** Seconds since the last hit and without anybody in it, and who hit it last. */
  calm: number; left: number; by: number;
  /** Seconds for which all of the others know of it. */
  marked: number;
  /** What a truck carries or a station has left, seconds of work spent on it, and the step in which somebody last did. */
  load: number; work: number; tended: number;
  ground: boolean;
}

/** Where cars wait at home: first for those with wheels, of which a mod may have 16 and the last six stand in the second row, then the helicopters, then the planes on their runway. */
function placeOf(team: Team, kind: CarKind, n: number): { x: number; z: number; yaw: number } {
  let p: Point, yaw: number;
  if (kind === 'heli') { p = [12, 33 - n * 6]; yaw = Math.PI / 2; } else if (kind === 'plane') { p = [RUNWAY[0][0][0] + n * 5.5, RUNWAY[0][0][1] - 2 - n * 5]; yaw = 0; } else if (kind === 'base' || kind === 'truck') { p = kind === 'base' ? [16.5, 63.5] : [10.5, 61.5 + n * 4]; yaw = Math.PI / 2; } else { p = n < 10 ? [16.5, [41, 86, 45.5, 81.5, 50, 77, 54.5, 72.5, 58, 69][n]] : [10.5, [41, 86, 45.5, 81.5, 50, 77][n - 10]]; yaw = Math.PI / 2; }
  return team ? { x: W - p[0], z: H - p[1], yaw: yaw + Math.PI } : { x: p[0], z: p[1], yaw };
}
const turn = (a: number): number => Math.atan2(Math.sin(a), Math.cos(a)), within = (v: number, most: number): number => Math.max(-most, Math.min(most, v));

export class Cars {
  constructor(private sim: Sim) {
    const { s, size } = sim, kit = { ...(GARAGE[size] ?? GARAGE[size > 24 ? 32 : 8]), base: 1, truck: TRUCKS(size) };
    for (const team of [0, 1] as const) {
      let wheels = 0;
      for (const kind of [...(sim.vehicles ? (['tank', 'jeep', 'bike', 'apc', 'heli', 'plane'] as const) : []), 'base', 'truck'] as const) for (let n = 0; n < kit[kind]; n++) {
        const c: Car = { id: s.cars.length, kind, team, place: CAR[kind].air || kind === 'base' || kind === 'truck' ? n : wheels++, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, yaw: 0, pitch: 0, roll: 0, pace: 0, hp: 0, back: 0, seats: [], mounts: [], calm: 0, left: 0, by: -1, marked: 0, load: 0, work: 0, tended: -1, ground: true };
        s.cars.push(c);
        this.fresh(c);
      }
    }
  }
  /** Its place at home. */
  stand(c: Car): { x: number; z: number; yaw: number } { return placeOf(c.team, c.kind, c.place); }
  /** Puts a new one at its place at home. */
  private fresh(c: Car): void {
    const at = placeOf(c.team, c.kind, c.place), t = CAR[c.kind];
    Object.assign(c, { ...at, y: this.sim.ground.ground(at.x, at.z), vx: 0, vy: 0, vz: 0, pitch: 0, roll: 0, pace: 0, hp: t.hp, back: 0, calm: 99, left: 0, by: -1, marked: 0, load: 0, work: 0, ground: true, seats: t.seats.map(() => -1), mounts: t.seats.map((q) => (q.guns ? { yaw: at.yaw, pitch: 0, guns: q.guns.map((g) => ({ mag: GUNS[g].mag, reload: 0, cd: 0 })) } : null)) });
  }

  /** A place of the car itself in the world. */
  at(c: Car, [right, up, ahead]: readonly number[]): [number, number, number] {
    const fx = Math.sin(c.yaw), fz = -Math.cos(c.yaw), flat = ahead * Math.cos(c.pitch) - up * Math.sin(c.pitch), y = up * Math.cos(c.pitch) + ahead * Math.sin(c.pitch);
    return [c.x + fx * flat - fz * right, c.y + y - right * Math.sin(c.roll), c.z + fz * flat + fx * right];
  }
  seat(p: Person): Seat | null { return p.car < 0 ? null : CAR[this.sim.s.cars[p.car].kind].seats[p.seat]; }
  /** The gun that somebody has at the seat, and null who shoots with the own one or not at all. */
  mount(p: Person): Mount | null { return p.car < 0 ? null : this.sim.s.cars[p.car].mounts[p.seat]; }
  /** Whether a shot can hit somebody. */
  bare(p: Person): boolean { return p.car < 0 || !!this.seat(p)?.open; }
  /** Where a gun of the car shoots from. */
  muzzle(c: Car, seat: number, second = false): [number, number, number] {
    const g = CAR[c.kind].seats[seat].gun!, m = c.mounts[seat]!, [x, y, z] = this.at(c, g.at), long = second ? g.long * 0.5 : g.long;
    return [x + Math.sin(m.yaw) * Math.cos(m.pitch) * long, y + Math.sin(m.pitch) * long, z - Math.cos(m.yaw) * Math.cos(m.pitch) * long];
  }

  // ---- getting in and out -----------------------------------------------------------------------

  /** The car that somebody could get into. */
  near(p: Person): Car | null {
    let best: Car | null = null, least = DRIVE.near;
    if (p.car >= 0) return null;
    for (const c of this.sim.s.cars) {
      if (c.hp <= 0 || c.team !== p.team || Math.abs(c.y - p.y) > 1.6 || Math.abs(c.x - p.x) > 5 || Math.abs(c.z - p.z) > 5 || !c.seats.some((_, n) => this.may(p, c, n))) continue;
      const d = this.gap(c, p.x, p.z);
      if (d < least) { least = d; best = c; }
    }
    return best;
  }
  /** How far a place is from the side of a car. */
  gap(c: Car, x: number, z: number): number {
    const t = CAR[c.kind], dx = x - c.x, dz = z - c.z, fx = Math.sin(c.yaw), fz = -Math.cos(c.yaw);
    return hyp(Math.max(0, Math.abs(dx * fx + dz * fz) - t.long / 2), Math.max(0, Math.abs(dz * fx - dx * fz) - t.wide / 2));
  }
  /** The damaged car next to an engineer. */
  broken(p: Person, far: number): Car | null { return p.car >= 0 ? null : this.sim.s.cars.find((c) => c.hp > 0 && c.team === p.team && c.hp < CAR[c.kind].hp && Math.abs(c.y - p.y) < 1.6 && this.gap(c, p.x, p.z) < far) ?? null; }
  /** Only supporters drive a truck. */
  may(p: Person, c: Car, seat: number): boolean { return c.seats[seat] === -1 && (seat > 0 || c.kind !== 'truck' || p.kit.job === 'support'); }
  enter(p: Person, c: Car, seat = c.seats.findIndex((_, n) => this.may(p, c, n))): boolean {
    if (p.car >= 0 || !this.may(p, c, seat) || c.hp <= 0 || c.seats[seat] !== -1 || c.team !== p.team) return false;
    c.seats[seat] = p.id;
    Object.assign(p, { car: c.id, seat, zoom: false, load: 0, burst: 0, reload: 0, work: 0, duck: false, run: false, chute: false, held: true, right: true });
    this.sim.events.push({ t: 'enter', id: p.id, car: c.id });
    return true;
  }
  /** Moves over to another seat, if that one is free. */
  change(p: Person, seat: number): void {
    const c = this.sim.s.cars[p.car];
    if (!this.may(p, c, seat)) return;
    c.seats[p.seat] = -1;
    c.seats[seat] = p.id;
    p.seat = seat;
    p.held = p.right = true;
    p.zoom = false;
  }
  leave(p: Person): void {
    const { sim } = this, c = sim.s.cars[p.car], t = CAR[c.kind], g = sim.ground;
    c.seats[p.seat] = -1;
    p.car = -1;
    // To the left if there is room, then to the right, behind and ahead.
    let [x, z, y] = [c.x, c.z, c.y + 0.1];
    for (const [right, ahead] of [[-1, 0], [1, 0], [0, -1], [0, 1], [-1, -1], [1, 1]]) {
      const [tx, , tz] = this.at(c, [right * (t.wide / 2 + 0.55), 0, ahead * (t.long / 2 + 0.55)]);
      if (tx < 1.5 || tz < 1.5 || tx > W - 1.5 || tz > H - 1.5 || g.solid(Math.floor(tx), Math.floor(tz), c.y + 0.35, c.y + 1.3) || !g.clear(c.x, c.y + 1, c.z, tx, c.y + 1, tz)) continue;
      x = tx; z = tz;
      break;
    }
    x = Math.max(1.5, Math.min(W - 1.5, x));
    z = Math.max(1.5, Math.min(H - 1.5, z));
    y = Math.max(y, g.floor(x, z, BODY.r, y));
    Object.assign(p, { x, y, z, vx: c.vx * 0.5, vz: c.vz * 0.5, vy: 0, ground: false, cut: false, top: y, chute: y - g.floor(x, z, BODY.r, y) > 4, held: true, cd: Math.max(p.cd, 0.3) });
    this.sim.events.push({ t: 'leave', id: p.id, car: c.id });
  }

  // ---- the station and what is brought there ------------------------------------------------------

  /** A team's station, as long as it stands. */
  station(team: Team): Car | null { return this.sim.s.cars.find((c) => c.kind === 'station' && c.team === team && c.hp > 0) ?? null; }
  /** The point of its own that a base stands at, or -1. */
  site(c: Car): number {
    const { ground: g, s } = this.sim;
    return !c.ground || g.wet(c.x, c.z) ? -1 : g.flags.findIndex((f, n) => s.posts[n].team === c.team && hyp(f.x - c.x, f.z - c.z) <= HAUL.reach);
  }
  /** What somebody could do by holding a key, from a seat or from next to it. */
  chore(p: Person): { c: Car; what: 'deploy' | 'load' | 'unload' } | null {
    const { job } = p.kit;
    if (job !== 'engineer' && job !== 'support') return null;
    for (const c of p.car >= 0 ? [this.sim.s.cars[p.car]] : this.sim.s.cars) {
      if (c.hp <= 0 || c.team !== p.team || c.kind !== (job === 'engineer' ? 'base' : 'truck') || hyp(c.vx, c.vz) > 0.6 || (p.car < 0 && (Math.abs(c.y - p.y) > 1.6 || this.gap(c, p.x, p.z) > DRIVE.near))) continue;
      if (c.kind === 'base') { if (this.site(c) >= 0) return { c, what: 'deploy' }; continue; }
      if (c.load < HAUL.load && inside(HOME[c.team], c.x, c.z)) return { c, what: 'load' };
      const to = this.station(c.team);
      if (to && c.load > 0 && to.load < HAUL.most && this.gap(to, c.x, c.z) < HAUL.r) return { c, what: 'unload' };
    }
    return null;
  }
  /** Goes on with that for one step. Whoever lets go or drives off starts over. */
  toil(p: Person, i: Input): boolean {
    const { sim } = this, { s } = sim, job = i.use && (p.car >= 0 || (p.ground && !sim.pinNear(p))) ? this.chore(p) : null;
    if (!job) { if (p.car >= 0) p.work = 0; return false; }
    const { c, what } = job;
    if (c.tended < s.tick) { c.tended = s.tick; c.work += DT; if (s.tick % 24 === 0) sim.events.push({ t: 'mend', id: p.id }); }
    p.work = c.work;
    if (c.work < HAUL.secs) return true;
    c.work = p.work = 0;
    if (what === 'deploy') this.deploy(c, p);
    else if (what === 'load') { c.load = HAUL.load; sim.events.push({ t: 'loaded', id: p.id, car: c.id, n: c.load }); } else {
      const to = this.station(c.team)!, n = Math.min(c.load, HAUL.most - to.load);
      to.load += n;
      c.load -= n;
      sim.events.push({ t: 'unloaded', id: p.id, car: c.id, n });
      sim.give(p.id, 'haul', n);
    }
    return true;
  }
  private deploy(c: Car, by: Person): void {
    for (const id of [...c.seats]) if (id >= 0) this.leave(this.sim.s.people[id]);
    const { hp } = CAR.station;
    Object.assign(c, { kind: 'station', hp: hp * Math.max(0.5, c.hp / CAR.base.hp), load: HAUL.first, seats: [], mounts: [], vx: 0, vy: 0, vz: 0, pace: 0, pitch: 0, roll: 0, y: this.sim.ground.ground(c.x, c.z) } satisfies Partial<Car>);
    this.sim.events.push({ t: 'deployed', id: by.id, car: c.id });
    this.sim.give(by.id, 'station');
  }

  // ---- one step -----------------------------------------------------------------------------------

  step(inputs: Record<number, Input>): void {
    const { s } = this.sim;
    for (const c of s.cars) {
      if (c.tended < s.tick) c.work = 0;
      if (c.hp <= 0) {
        if (!CAR[c.kind].back) continue;
        c.back -= DT;
        const at = placeOf(c.team, c.kind, c.place);
        if (c.back <= 0 && !s.cars.some((o) => o !== c && o.hp > 0 && hyp(o.x - at.x, o.z - at.z) < 3) && !s.people.some((p) => p.hp > 0 && p.car < 0 && hyp(p.x - at.x, p.z - at.z) < 2)) this.fresh(c);
        continue;
      }
      if (c.kind === 'station') { c.calm += DT; this.bump(c, CAR.station); continue; }
      const t = CAR[c.kind], driver = c.seats[0] >= 0 ? s.people[c.seats[0]] : null, i = driver ? inputs[driver.id] : undefined;
      if (t.air === 'heli') this.hover(c, t, i); else if (t.air === 'plane') this.glide(c, t, i); else this.roll(c, t, i);
      if (c.hp <= 0) continue;
      if (t.air !== 'plane') { c.x = Math.max(t.long / 2 + 1, Math.min(W - 1 - t.long / 2, c.x)); c.z = Math.max(t.long / 2 + 1, Math.min(H - 1 - t.long / 2, c.z)); }
      this.bump(c, t);
      const home = inside(HOME[c.team], c.x, c.z) && c.y < 3;
      c.calm += DT;
      if (c.hp < t.hp && (home ? c.calm > 2 : c.calm > DRIVE.calm)) c.hp = Math.min(t.hp, c.hp + t.hp * (home ? DRIVE.home : DRIVE.mends) * DT);
      // Whoever leaves one somewhere gets another one at home after a while.
      if (c.seats.some((q) => q >= 0)) c.left = 0;
      else if (!home && t.back && (c.left += DT) > (c.kind === 'truck' ? HAUL.left : DRIVE.left)) { c.hp = 0; c.back = 1; this.sim.events.push({ t: 'gone', car: c.id }); continue; }
      c.mounts.forEach((m, n) => {
        if (!m) return;
        const seat = t.seats[n], p = c.seats[n] >= 0 ? s.people[c.seats[n]] : null, want = p ? inputs[p.id] : undefined;
        const most = seat.gun!.turn * DT, to = want ? turn(want.yaw - m.yaw) : turn(c.yaw - m.yaw);
        m.yaw = turn(m.yaw + within(to, most));
        const low = t.air ? -1.3 : -0.22, tilt = Math.max(low, Math.min(1.2, want?.pitch ?? 0));
        m.pitch += within(tilt - m.pitch, most);
        // What is fixed to a nose points about where that does.
        if (n === 0 && t.air) { m.yaw = turn(c.yaw + within(turn(m.yaw - c.yaw), 0.45)); m.pitch = t.air === 'plane' ? c.pitch + within(m.pitch - c.pitch, 0.35) : Math.max(-0.9, Math.min(0.35, m.pitch)); }
        m.guns.forEach((g, k) => {
          const gun = GUNS[seat.guns![k]];
          g.cd = Math.max(0, g.cd - DT);
          if (g.reload > 0 && (g.reload -= DT) <= 0) { g.reload = 0; g.mag = gun.mag; }
          if (g.mag <= 0 && g.reload <= 0) g.reload = gun.reload;
        });
      });
      this.carry(c, t, inputs);
    }
  }
  /** Whoever sits in it goes with it. */
  private carry(c: Car, t: CarType, inputs: Record<number, Input>): void {
    c.seats.forEach((id, n) => {
      if (id < 0) return;
      const p = this.sim.s.people[id], [x, y, z] = this.at(c, t.seats[n].at), i = inputs[id];
      Object.assign(p, { x, y, z, vx: c.vx, vy: 0, vz: c.vz, ground: true });
      if (i) { p.yaw = turn(i.yaw); p.pitch = Math.max(-1.5, Math.min(1.5, i.pitch)); }
    });
  }

  /** Where the driver wants to go: ahead and to the right. On a map somebody just points somewhere. */
  private wish(c: Car, i: Input | undefined): { go: number; turn: number } {
    if (!i) return { go: 0, turn: 0 };
    if (i.drive) return i.drive;
    const len = Math.min(1, hyp(i.mx, i.mz));
    if (len < 0.1) return { go: 0, turn: 0 };
    const off = turn(Math.atan2(i.mx, -i.mz) - c.yaw);
    // Behind it and slow: backwards is shorter.
    if (Math.abs(off) > 2.5 && c.pace < 2) return { go: -len, turn: within(turn(off - Math.PI) * -3, 1) };
    return { go: len * (Math.abs(off) > 1.2 ? 0.35 : 1), turn: within(off * 2.5, 1) };
  }

  private roll(c: Car, t: CarType, i?: Input): void {
    const g = this.sim.ground, w = this.wish(c, i), wet = g.ground(c.x, c.z) < WATER - 0.1;
    const top = t.top * (w.go < 0 ? 0.45 : 1) * (wet ? 0.45 : 1) * (i?.run && c.kind !== 'tank' ? 1.12 : 1);
    if (c.ground) {
      c.pace += (w.go * top - c.pace) * Math.min(1, DT * (Math.abs(w.go) < 0.05 || w.go * c.pace < 0 ? 2.6 : t.gain));
      // Tracks turn on the spot, wheels only while they roll.
      const free = c.kind === 'tank' || c.kind === 'apc', bite = free ? 1 : Math.min(1, Math.abs(c.pace) / 3);
      c.yaw = turn(c.yaw + w.turn * t.turn * bite * (c.pace < -0.3 && i?.drive ? -1 : 1) * (free ? 1 : 1 - 0.35 * Math.min(1, Math.abs(c.pace) / t.top)) * DT);
    }
    const fx = Math.sin(c.yaw), fz = -Math.cos(c.yaw), k = c.ground ? 1 : 0;
    c.vx = k ? fx * c.pace : c.vx;
    c.vz = k ? fz * c.pace : c.vz;
    c.x += c.vx * DT;
    c.z += c.vz * DT;
    this.crash(c, t);
    // The four ends of it say how it stands.
    const a = t.long * 0.4, b = t.wide * 0.45, h = (u: number, v: number): number => g.ground(c.x + fx * u - fz * v, c.z + fz * u + fx * v), front = h(a, 0), rear = h(-a, 0), left = h(0, -b), right = h(0, b), floor = Math.max((front + rear) / 2, g.ground(c.x, c.z));
    if (c.y > floor + 0.12 && !(c.ground && c.vy <= 0 && c.y - floor < 0.3)) { c.vy -= BODY.gravity * DT; c.y += c.vy * DT; c.ground = false; } else {
      // Over the top of a hill it flies.
      const rise = (floor - c.y) / DT;
      if (!c.ground && c.vy < -9 && !c.back) this.hurt(c, (-c.vy - 9) * 25, c.by, 'fall');
      c.vy = c.ground ? Math.max(-6, Math.min(4, rise)) : 0;
      c.ground = true;
    }
    if (c.y <= floor || c.ground) c.y = c.ground ? c.y + (floor - c.y) * Math.min(1, DT * 25) : floor;
    if (c.y < floor - 0.1) c.y = floor - 0.1;
    if (c.ground) { const s = Math.min(1, DT * 12); c.pitch += (Math.atan2(front - rear, a * 2) - c.pitch) * s; c.roll += (Math.atan2(left - right, b * 2) + (c.kind === 'bike' ? within(w.turn * c.pace * 0.045, 0.5) : 0) - c.roll) * s; }
  }

  private hover(c: Car, t: CarType, i?: Input): void {
    const g = this.sim.ground, floor = g.floor(c.x, c.z, 0.9, c.y + 0.3), down = c.y <= floor + 0.03;
    let up = i ? i.up ?? 0 : down ? 0 : -0.7;
    if (c.y > DRIVE.high && up > 0) up = 0;
    let ax = 0, az = 0;
    if (i && !down) {
      const f = i.drive, sx = Math.sin(c.yaw), sz = -Math.cos(c.yaw);
      ax = f ? sx * f.go - sz * f.turn * 0.7 : i.mx;
      az = f ? sz * f.go + sx * f.turn * 0.7 : i.mz;
      c.yaw = turn(c.yaw + within(turn(i.yaw - c.yaw) * 3, t.turn) * DT);
    }
    const k = DT * t.gain;
    c.vx += (ax * t.top - c.vx) * k * (down ? 5 : 1);
    c.vz += (az * t.top - c.vz) * k * (down ? 5 : 1);
    c.vy += (up * 7 - c.vy) * DT * 2.4;
    if (down && up <= 0) c.vy = 0;
    c.x += c.vx * DT; c.y += c.vy * DT; c.z += c.vz * DT;
    const low = g.floor(c.x, c.z, 0.9, c.y + 0.3);
    if (c.y < low) { if (c.vy < -5) this.hurt(c, (-c.vy - 4) * 60, c.by, 'fall'); c.y = low; c.vy = Math.max(0, c.vy); }
    c.ground = c.y <= low + 0.03;
    this.crash(c, t);
    const s = Math.min(1, DT * 4), sx = Math.sin(c.yaw), sz = -Math.cos(c.yaw), ahead = (c.vx * sx + c.vz * sz) / t.top, right = (c.vz * sx - c.vx * sz) / t.top;
    c.pace = ahead * t.top;
    c.pitch += ((c.ground ? 0 : -ahead * 0.32) - c.pitch) * s;
    c.roll += ((c.ground ? 0 : right * 0.35) - c.roll) * s;
  }

  /** A plane goes where its pilot looks, as fast as it can turn. On the ground it needs speed first. */
  private glide(c: Car, t: CarType, i?: Input): void {
    const g = this.sim.ground, go = i ? i.drive?.go ?? (hyp(i.mx, i.mz) > 0.3 ? 1 : 0) : -0.4;
    let want = i?.yaw ?? c.yaw, tilt = i ? Math.max(-1, Math.min(0.8, i.pitch)) : -0.25;
    if (c.ground) {
      c.pace += ((go > 0 ? t.top * go : 0) - c.pace) * DT * (go > 0 ? t.gain : 1.1);
      if (go < 0 && c.pace < 1) c.pace = Math.max(-1.5, c.pace - DT * 3);
      if (Math.abs(c.pace) > 0.4) c.yaw = turn(c.yaw + within(turn(want - c.yaw) * 2, c.pace > 6 ? 0.5 : 1.3) * DT);
      c.pitch += (0 - c.pitch) * DT * 6;
      c.roll += (0 - c.roll) * DT * 6;
      if (c.pace > DRIVE.stall && tilt > 0.03) { c.ground = false; c.pitch = 0.08; }
    } else {
      // Beyond the rim of the map it turns back by itself.
      const out = Math.max(-c.x, c.x - W, -c.z, c.z - H);
      if (out > 12) want = Math.atan2(W / 2 - c.x, -(H / 2 - c.z));
      if (c.y > DRIVE.high) tilt = Math.min(tilt, -0.05);
      const slow = DRIVE.stall + 1.5;
      c.pace += ((go > 0 ? t.top : go < 0 ? slow : t.top * 0.8) - c.pace - Math.sin(c.pitch) * 5) * DT * t.gain;
      const off = turn(want - c.yaw), swing = within(off * 2.2, t.turn);
      c.yaw = turn(c.yaw + swing * DT);
      c.pitch += within((tilt - c.pitch) * 3, t.turn) * DT;
      c.roll += (within(swing / t.turn, 1) * 0.95 - c.roll) * DT * 4;
    }
    const flat = Math.cos(c.pitch) * c.pace;
    c.vx = Math.sin(c.yaw) * flat; c.vz = -Math.cos(c.yaw) * flat; c.vy = c.ground ? 0 : Math.sin(c.pitch) * c.pace;
    const ox = c.x, oy = c.y, oz = c.z;
    c.x += c.vx * DT; c.y += c.vy * DT; c.z += c.vz * DT;
    if (c.ground) {
      c.x = Math.max(2, Math.min(W - 2, c.x)); c.z = Math.max(2, Math.min(H - 2, c.z));
      const floor = g.ground(c.x, c.z);
      // Off the edge of a slope it is in the air, whether it wants or not.
      c.y += (floor - c.y) * Math.min(1, DT * 20);
      if (c.pace > 5 && g.solid(Math.floor(c.x), Math.floor(c.z), c.y + 0.5, c.y + 1.2)) { this.hurt(c, 9999, c.by, 'fall'); return; }
      this.crash(c, t);
      return;
    }
    const inMap = c.x > 0 && c.z > 0 && c.x < W && c.z < H, d = hyp3(c.vx, c.vy, c.vz) || 1, floor = g.ground(c.x, c.z);
    if (inMap && g.cast(ox, oy + 0.5, oz, c.vx / d, c.vy / d, c.vz / d, d * DT + 1.2) < d * DT + 1.1 && g.struck?.what !== 'ground') { this.hurt(c, 9999, c.by, 'fall'); return; }
    if (c.y > floor) return;
    // Coming down gently it lands, otherwise that was it.
    if (c.vy > -7.5 && Math.abs(c.roll) < 0.7 && inMap) { c.y = floor; c.ground = true; } else this.hurt(c, 9999, c.by, 'fall');
  }

  private end = { x: 0, z: 0 };
  /** Runs into walls and what lies around. Heavy ones go through. */
  private crash(c: Car, t: CarType): void {
    const g = this.sim.ground, fx = Math.sin(c.yaw), fz = -Math.cos(c.yaw), r = t.wide / 2, far = Math.max(0, t.long / 2 - r), pace = hyp(c.vx, c.vz);
    let dx = 0, dz = 0;
    const p = this.end, ram = t.smash && pace > 1.2 ? (cx: number, cz: number): void => g.ram(cx, cz, c.y, t.smash * Math.min(1, pace / 5) * (c.kind === 'tank' ? 1 : 0.6)) : undefined;
    // Its front, its rear and its middle, or only that if it is round.
    for (let n = far > 0.2 ? 0 : 2; n < 3; n++) {
      const s = n === 0 ? 1 : n === 1 ? -1 : 0, x = (p.x = c.x + fx * far * s), z = (p.z = c.z + fz * far * s);
      if (!g.push(p, r, c.y, t.tall, ram)) continue;
      dx += p.x - x; dz += p.z - z;
    }
    if (!dx && !dz) return;
    const d = hyp(dx, dz);
    c.x += dx; c.z += dz;
    const into = -(c.vx * dx + c.vz * dz) / d;
    if (into <= 0) return;
    if (into > 6 && !t.smash) this.hurt(c, (into - 5) * (t.air ? 22 : 5), c.by, 'fall');
    c.pace *= t.air ? 1 : Math.max(0, 1 - (into / Math.max(1, pace)) * (t.smash > 100 ? 0.12 : 0.6));
    if (t.air) { c.vx += (dx / d) * into * 1.4; c.vz += (dz / d) * into * 1.4; }
  }
  /** Pushes other cars away and runs over people. */
  private bump(c: Car, t: CarType): void {
    const { sim } = this, { s } = sim, pace = hyp(c.vx, c.vz);
    for (const o of s.cars) {
      if (o.id <= c.id || o.hp <= 0 || Math.abs(o.y - c.y) > 1.5) continue;
      const u = CAR[o.kind], dx = o.x - c.x, dz = o.z - c.z, d = hyp(dx, dz) || 1, gap = (t.wide + t.long) * 0.25 + (u.wide + u.long) * 0.25;
      if (d >= gap) continue;
      // The heavier one moves less, and a station not at all.
      const k = (gap - d) / d, w = !t.top ? 0 : !u.top ? 1 : u.hp / (t.hp + u.hp);
      c.x -= dx * k * w; c.z -= dz * k * w;
      o.x += dx * k * (1 - w); o.z += dz * k * (1 - w);
      const hard = hyp(c.vx - o.vx, c.vz - o.vz);
      if (hard > 5 && c.team !== o.team && c.calm > 0.3) { this.hurt(o, hard * t.hp * 0.018, c.seats[0] ?? -1, 'ram'); this.hurt(c, hard * u.hp * 0.018, o.seats[0] ?? -1, 'ram'); }
    }
    for (const p of s.people) {
      if (p.hp <= 0 || p.car >= 0 || p.y > c.y + t.tall || p.y + 1.2 < c.y || Math.abs(p.x - c.x) > 4 || Math.abs(p.z - c.z) > 4) continue;
      const d = this.gap(c, p.x, p.z);
      if (d >= BODY.r) continue;
      const fx = Math.sin(c.yaw), fz = -Math.cos(c.yaw), dx = p.x - c.x, dz = p.z - c.z, u = dx * fx + dz * fz, v = dz * fx - dx * fz, over = Math.abs(u) - t.long / 2, side = Math.abs(v) - t.wide / 2;
      if (p.team !== c.team && pace > DRIVE.from && c.seats[0] >= 0) sim.hurt(p, (pace - DRIVE.from + 2) * DRIVE.ram, c.seats[0], 'ram', false);
      // Out by the nearest side.
      const k = side > over ? Math.sign(v || 1) * (BODY.r - side) : 0, m = side > over ? 0 : Math.sign(u || 1) * (BODY.r - over);
      p.x += -fz * k + fx * m;
      p.z += fx * k + fz * m;
    }
  }

  // ---- shooting and breaking ---------------------------------------------------------------------

  /** What somebody at a built in gun does. */
  fire(p: Person, i: Input): void {
    const { sim } = this, c = sim.s.cars[p.car], m = c.mounts[p.seat]!, { guns } = CAR[c.kind].seats[p.seat];
    guns!.forEach((id, k) => {
      const g = m.guns[k], gun = GUNS[id], press = k ? i.zoom : i.fire, had = k ? p.right : p.held;
      if (i.reload && g.mag < gun.mag && g.reload <= 0) g.reload = gun.reload;
      if (!press || g.reload > 0 || g.cd > 0 || g.mag <= 0 || (!gun.auto && had && id !== 'bomb')) return;
      g.mag--;
      g.cd = gun.cd;
      p.safe = 0;
      const from: [number, number, number] = id === 'bomb' ? this.at(c, [0, -0.5, 0]) : this.muzzle(c, p.seat, k > 0);
      sim.send(p, id, ...from, m.yaw, m.pitch, c);
    });
    p.held = !!i.fire;
    p.right = !!i.zoom;
  }
  /** The first car of the others that a ray meets. */
  met(team: Team, x: number, y: number, z: number, dx: number, dy: number, dz: number, far: number): { c: Car; d: number } | null {
    let best: Car | null = null, near = far;
    for (const c of this.sim.s.cars) {
      if (c.hp <= 0 || c.team === team) continue;
      const ox = x - c.x, oz = z - c.z, along = -(ox * dx + oz * dz);
      if (along < -4 || along > near + 4 || Math.abs(ox * dz - oz * dx) > 4) continue;
      const t = CAR[c.kind], fx = Math.sin(c.yaw), fz = -Math.cos(c.yaw);
      let a = 0, b = near;
      for (const [o, d, h] of [[ox * fx + oz * fz, dx * fx + dz * fz, t.long / 2], [oz * fx - ox * fz, dz * fx - dx * fz, t.wide / 2], [y - c.y - t.tall / 2, dy, t.tall / 2]]) {
        if (Math.abs(d) < 1e-6) { if (Math.abs(o) > h) a = Infinity; continue; }
        const u = (-h - o) / d, v = (h - o) / d;
        a = Math.max(a, Math.min(u, v));
        b = Math.min(b, Math.max(u, v));
      }
      if (a < b && a < near) { near = a; best = c; }
    }
    return best && { c: best, d: near };
  }
  hurt(c: Car, dmg: number, by: number, gun: Arm): void {
    if (c.hp <= 0 || dmg <= 0) return;
    const { sim } = this, { s } = sim;
    c.hp -= dmg;
    c.calm = 0;
    if (by >= 0) c.by = by;
    sim.events.push({ t: 'dent', car: c.id, by, dmg });
    if (c.hp > 0) return;
    c.hp = 0;
    c.back = CAR[c.kind].back;
    const inside = c.seats.filter((q) => q >= 0);
    // Out first, so that they lie beside it.
    for (const id of inside) { const p = s.people[id]; p.car = -1; p.y = c.y; p.safe = 0; }
    c.seats.fill(-1);
    sim.events.push({ t: 'burst', car: c.id, by, gun, x: c.x, y: c.y, z: c.z });
    if (by >= 0 && s.people[by].team !== c.team) { s.people[by].cars++; sim.give(by, 'car'); }
    for (const id of inside) { sim.hurt(s.people[id], 9999, by, gun, false); s.people[id].down = 0; }
    sim.explode(c.x, c.y + 0.6, c.z, 'wreck', by, false);
  }
  /** Hurts all of the others' that are near where something burst. */
  blast(x: number, y: number, z: number, arm: Arm, by: number, team: Team, straight: Car | null): void {
    const b = BURSTS[arm]!;
    for (const c of this.sim.s.cars) {
      if (c.hp <= 0 || c.team === team) continue;
      const t = CAR[c.kind], full = b.car * (t.hard ?? 1);
      if (c === straight) { this.hurt(c, full, by, arm); continue; }
      const d = hyp(this.gap(c, x, z), Math.max(0, Math.abs(y - c.y - t.tall / 2) - t.tall / 2));
      if (d < b.r) this.hurt(c, full * 0.7 * (1 - d / b.r), by, arm);
    }
  }
}
