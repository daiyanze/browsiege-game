// The planes of the carriers: squadrons, what ships throw up at them, and fighters. Like a ship, a
// squadron only does what it is told, by the player or by a captain of the computer.
import { AID, ALOFT, DROP, EDGE, GRAVITY, GUARD, HULL, HZ, PLANES, SKILL, SQUAD, THROTTLE, WING, type Plane } from './data';
import type { Ship, Sim } from './sim';
import { hyp } from '../../../shared/content/hyp';

export interface Fly {
  /** Which sort takes off, if none is out. */
  launch: Plane | null;
  /** From -1 to 1: to the left or right, slower or faster. */
  turn: number; push: number;
  /** Begins the run, and during the run lets go. */
  strike: boolean;
  home: boolean;
}
export const glide = (): Fly => ({ launch: null, turn: 0, push: 0, strike: false, home: false });
export interface Squad {
  id: number; by: number; team: 0 | 1; what: Plane;
  x: number; y: number; z: number; yaw: number; speed: number; turning: number;
  planes: number;
  /** What the foremost plane has taken so far. */
  hurt: number;
  /** Ticks since the run began, 0 when there is none. */
  run: number;
  /** How far it would scatter just now, from 1 down to a quarter. */
  loose: number;
  /** Ticks until the next ones can attack. */
  wait: number;
  fuel: number; home: boolean; seen: boolean;
}
export interface Guard { id: number; team: 0 | 1; by: number; x: number; z: number; left: number; planes: number; next: number; /** Over its carrier, and goes where that goes. */ along: boolean; after: number }
export interface Hangar { ready: Record<Plane, number>; /** Ticks into making the next one. */ made: Record<Plane, number>; /** Those that have attacked and are on their way back. */ back: { what: Plane; n: number; left: number }[] }
interface Burst { x: number; y: number; z: number; left: number; by: number; damage: number }
const clamp = (v: number, a: number, b: number): number => Math.max(a, Math.min(b, v));
const towards = (v: number, to: number, by: number): number => (v < to ? Math.min(to, v + by) : Math.max(to, v - by));

export class Air {
  squads: Squad[] = [];
  guards: Guard[] = [];
  hangars = new Map<number, Hangar>();
  told = new Map<number, Fly>();
  private bursts: Burst[] = [];
  constructor(private sim: Sim) {}
  whole() { return { squads: this.squads, guards: this.guards, hangars: [...this.hangars].map(([id, h]) => ({ ...h, id })), bursts: this.bursts }; }
  take({ hangars, ...s }: ReturnType<Air['whole']>): void { Object.assign(this, s); this.hangars = new Map(hangars.map((h) => [h.id, h])); }

  deck(s: Ship): void { this.hangars.set(s.id, { ready: { rocket: SQUAD.hangar, torp: SQUAD.hangar, bomb: SQUAD.hangar }, made: { rocket: 0, torp: 0, bomb: 0 }, back: [] }); }
  /** The squadron that is out, not one on its way home. */
  of(s: Ship): Squad | null { return this.squads.find((q) => q.by === s.id && !q.home) ?? null; }
  /** Where what they let go of now would land. */
  aim(q: Squad): { x: number; z: number } { const r = WING[q.what].reach; return { x: q.x + Math.sin(q.yaw) * r, z: q.z - Math.cos(q.yaw) * r }; }
  guard(s: Ship): void {
    const q = this.of(s);
    this.guards.push({ id: this.sim.number(), team: s.team, by: s.id, x: q?.x ?? s.x, z: q?.z ?? s.z, left: SKILL.guard.secs * HZ, planes: GUARD.planes, next: 0, along: !q, after: -1 });
  }

  step(): void {
    const { sim } = this, dt = 1 / HZ;
    for (const [id, h] of this.hangars) {
      const s = sim.ships[id];
      if (!s.alive) continue;
      const out = this.of(s), help = sim.few && !s.team ? sim.few.load : 1;
      for (const b of h.back) if (--b.left <= 0) h.ready[b.what] += b.n;
      h.back = h.back.filter((b) => b.left > 0);
      for (const p of PLANES) {
        const all = h.ready[p] + this.squads.reduce((n, q) => n + (q.by === id && q.what === p ? q.planes : 0), 0) + h.back.reduce((n, b) => n + (b.what === p ? b.n : 0), 0);
        if (all >= SQUAD.hangar) h.made[p] = 0; else if (++h.made[p] >= WING[p].build * HZ * help) { h.made[p] = 0; h.ready[p]++; }
      }
      const { launch } = this.told.get(id) ?? glide();
      if (!launch || out || h.ready[launch] < SQUAD.flight) continue;
      const n = Math.min(SQUAD.size, h.ready[launch]), [x, z] = sim.on(s, HULL.cv.long * 0.6);
      h.ready[launch] -= n;
      this.squads.push({ id: sim.number(), by: id, team: s.team, what: launch, x, y: 3, z, yaw: s.yaw, speed: WING[launch].speed * 0.5, turning: 0, planes: n, hurt: 0, run: 0, loose: 1, wait: HZ, fuel: 1, home: false, seen: false });
      sim.events.push({ e: 'takeoff', id, x, y: 3, z });
    }
    for (const q of this.squads) this.fly(q, dt);
    this.defend(dt);
    this.squads = this.squads.filter((q) => q.planes > 0 && sim.ships[q.by].alive);
  }

  private fly(q: Squad, dt: number): void {
    const { sim } = this, w = WING[q.what], s = sim.ships[q.by], o = { ...(this.told.get(q.by) ?? glide()) };
    if (o.home) { q.home = true; q.run = 0; }
    if (q.home) {
      // By itself, straight back to the deck.
      const far = hyp(s.x - q.x, s.z - q.z), rel = Math.atan2(s.x - q.x, -(s.z - q.z)) - q.yaw;
      Object.assign(o, { turn: clamp(Math.atan2(Math.sin(rel), Math.cos(rel)) * 2, -1, 1), push: far > 90 ? 1 : -1, strike: false });
      if (far < 22) { this.hangars.get(q.by)!.ready[q.what] += q.planes; q.planes = 0; return; }
    }
    // Faster only as long as there is something left for it.
    const fast = o.push > 0 && q.fuel > 0 ? 1 + (THROTTLE.fast - 1) * Math.min(1, o.push) : o.push < 0 ? 1 + (1 - THROTTLE.slow) * Math.max(-1, o.push) : 1;
    q.fuel = clamp(q.fuel + (o.push > 0 ? -dt / THROTTLE.secs : dt / THROTTLE.fill), 0, 1);
    q.speed = towards(q.speed, w.speed * (q.run ? 1 : fast), w.speed * 0.8 * dt);
    q.turning = towards(q.turning, clamp(o.turn, -1, 1) * w.turn * (q.run ? 0.38 : 1), w.turn * 4 * dt);
    q.yaw += q.turning * dt;
    q.x += Math.sin(q.yaw) * q.speed * dt; q.z -= Math.cos(q.yaw) * q.speed * dt;
    const lim = EDGE + 40;
    if (Math.abs(q.x) > lim || Math.abs(q.z) > lim) { q.x = clamp(q.x, -lim, lim); q.z = clamp(q.z, -lim, lim); }
    // Over the islands, never into them.
    let y = q.run ? w.low : SQUAD.high;
    for (const d of [0, 14, 30, 48]) y = Math.max(y, sim.chart.height(q.x + Math.sin(q.yaw) * d, q.z - Math.cos(q.yaw) * d) + 5);
    q.y = towards(q.y, y, (y > q.y ? 26 : 12) * dt);

    if (q.wait > 0) q.wait--;
    if (q.run) {
      q.run++;
      q.loose = clamp(q.loose - (0.75 / w.steady) * dt + Math.abs(q.turning) * 0.9 * dt, 0.25, 1);
      if ((o.strike && q.run > HZ * 0.3) || q.run > SQUAD.longest * HZ) this.drop(q);
    } else if (o.strike && !q.wait && !q.home) { q.run = 1; q.loose = 1; }
  }
  /** The foremost three let go and turn for home. */
  private drop(q: Squad): void {
    const { sim } = this, w = WING[q.what], n = Math.min(SQUAD.flight, q.planes), at = this.aim(q), s = Math.sin(q.yaw), c = -Math.cos(q.yaw), kind = 'cv' as const, base = { team: q.team, by: q.by, kind };
    for (let i = 0; i < n; i++) for (let k = 0; k < w.each; k++) {
      const side = i - (n - 1) / 2;
      if (q.what === 'torp') {
        sim.torps.push({ ...base, id: sim.number(), x: at.x - c * side * 5, z: at.z + s * side * 5, yaw: q.yaw + side * w.wide * (q.loose - 0.25), speed: DROP.speed, left: DROP.range, seen: false, damage: w.damage * (sim.few && !q.team ? AID.damage : 1), flood: w.fire, live: DROP.live });
        continue;
      }
      const off = sim.bell() * w.wide * q.loose + side * 0.6, long = sim.bell() * w.deep * q.loose, tx = at.x + s * long - c * off, tz = at.z + c * long + s * off, x = q.x - c * side * 4, z = q.z + s * side * 4, d = hyp(tx - x, tz - z), v = q.what === 'rocket' ? 95 : 27, t = d / v;
      sim.shells.push({ ...base, id: sim.number(), x, y: q.y, z, vx: (tx - x) / t, vy: (0.4 - q.y + 0.5 * GRAVITY * t * t) / t, vz: (tz - z) / t, ammo: 'he', small: false, from: [x, z], t: 0, air: q.what });
    }
    sim.ships[q.by].did[q.what === 'torp' ? 'torps' : 'shots'] += n * w.each;
    sim.events.push({ e: 'drop', id: q.by, what: q.what, x: q.x, y: q.y, z: q.z });
    this.hangars.get(q.by)!.back.push({ what: q.what, n, left: SQUAD.back * HZ });
    q.planes -= n; q.run = 0; q.wait = SQUAD.pause * HZ; q.hurt = 0;
  }
  private harm(q: Squad, damage: number, by: number): void {
    const { sim } = this, hp = WING[q.what].hp * (sim.few && !q.team ? AID.planes : 1);
    q.hurt += damage;
    while (q.hurt >= hp && q.planes > 0) {
      q.hurt -= hp; q.planes--;
      sim.ships[by].did.planes++;
      sim.events.push({ e: 'down', id: q.by, by, x: q.x, y: q.y, z: q.z });
    }
  }
  /** Guns and fighters against planes. */
  private defend(dt: number): void {
    const { sim } = this;
    if (sim.tick % 6 === 0) for (const q of this.squads) {
      // Who has been seen is lost a little farther out, or planes along the rim would come and go.
      const far = ALOFT.seen * (q.seen ? 1.12 : 1);
      q.seen = sim.ships.some((s) => s.alive && s.team !== q.team && hyp(s.x - q.x, s.z - q.z) < far) || this.squads.some((p) => p.team !== q.team && hyp(p.x - q.x, p.z - q.z) < far * 0.5);
    }
    if (this.squads.length) for (const s of sim.ships) {
      if (!s.alive) continue;
      const f = HULL[s.kind].flak;
      let near = f.range, foe: Squad | null = null;
      for (const q of this.squads) if (q.team !== s.team && q.planes > 0) { const d = hyp(q.x - s.x, q.z - s.z); if (d < near) { near = d; foe = q; } }
      if (!foe) continue;
      this.harm(foe, f.hit * dt, s.id);
      // The bursts go off where they will be if they fly on like this. Who turns is not there.
      if ((sim.tick + s.id * 7) % 32 === 0 && near > 30) {
        const t = 1, r = sim.rng, v = foe.speed * t;
        this.bursts.push({ x: foe.x + Math.sin(foe.yaw) * v + r.range(-5, 5), y: foe.y + r.range(-1.5, 1.5), z: foe.z - Math.cos(foe.yaw) * v + r.range(-5, 5), left: t * HZ, by: s.id, damage: f.burst });
      }
    }
    for (const b of this.bursts) {
      if (--b.left > 0) continue;
      sim.events.push({ e: 'flak', x: b.x, y: b.y, z: b.z });
      for (const q of this.squads) if (q.team !== sim.ships[b.by].team && hyp(q.x - b.x, q.z - b.z) < 7) this.harm(q, b.damage, b.by);
    }
    this.bursts = this.bursts.filter((b) => b.left > 0);
    for (const g of this.guards) {
      g.left--;
      const s = sim.ships[g.by];
      if (g.along && s.alive) { g.x = s.x; g.z = s.z; }
      const q = this.squads.find((p) => p.team !== g.team && p.planes > 0 && hyp(p.x - g.x, p.z - g.z) < GUARD.radius + (p.id === g.after ? 50 : 0));
      g.after = q?.id ?? -1;
      if (!q) { g.next = GUARD.every * HZ * 1.6; continue; }
      if (g.next-- > 0) continue;
      g.next = GUARD.every * HZ; g.planes--;
      q.hurt = Math.max(q.hurt, 0); this.harm(q, WING[q.what].hp * (sim.few && !q.team ? AID.planes : 1), g.by);
    }
    this.guards = this.guards.filter((g) => g.left > 0 && g.planes > 0);
  }
}
