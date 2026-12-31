// The rules: sailing, gunnery, torpedoes, armour, who sees whom, fires and floods, and how it ends.
// Nothing here knows about the picture or the page. Everybody acts through an `Order`, the player as
// well as the computer's captains, and the state is plain data.
//
// x goes right and z down the map. A yaw of 0 looks up the map, a quarter turn looks right.
import { Rng } from '../../../shared/engine';
import { CAST, type HeroId } from '../../../shared/content/cast';
import { AID, ALOFT, BELLS, BIG, BLOOM, BREAK, CLOSE, EDGE, FASTER, FEWS, FIRE, FLASH, FLEETS, FLOOD, FULL, GRAVITY, HEAL, HULL, HZ, KNOT, MAP, MATES, RADAR, RING, ROUND, SKILL, SMOKE, STOP, TORP_SEEN, WING, type Ammo, type Kind, type Mode, type Plane, type Skill } from './data';
import { Chart, type ChartId, Ways } from './chart';
import { Air, type Fly } from './air';
import { Mind, think } from './bots';

export interface Order {
  /** Which of the BELLS, and the rudder from -1 to 1. */
  bell: number; helm: number;
  /** What the guns point at, and how high above the water. */
  aim: { x: number; z: number; y: number } | null;
  /** 1 fires one turret, 2 all that are ready. */
  fire: 0 | 1 | 2;
  ammo: Ammo;
  /** Launches one set of tubes in this direction, close together or spread out. */
  torp: { yaw: number; wide: boolean } | null;
  control: boolean;
  /** The two things a ship can call for. */
  use: [boolean, boolean];
  /** What the planes of a carrier are told. */
  fly: Fly | null;
}
export const idle = (): Order => ({ bell: STOP, helm: 0, aim: null, fire: 0, ammo: 'he', torp: null, control: false, use: [false, false], fly: null });

export interface Turret { /** From where it rests, to the right. */ yaw: number; load: number; out: number }
export interface Ship {
  id: number; team: 0 | 1; kind: Kind; hero: HeroId;
  x: number; z: number; yaw: number; speed: number; bell: number; rudder: number; turning: number;
  hp: number; max: number; alive: boolean; sunk: number; by: number;
  turrets: Turret[]; tubes: number[]; ammo: Ammo; swap: number;
  fires: { left: number; by: number }[]; floods: { left: number; by: number }[];
  rudderOut: number; engineOut: number;
  control: number; safe: number;
  skills: { left: number; wait: number; on: number }[];
  bloom: number; second: number;
  /** Seen by the other team, for this many more ticks. */
  seen: number;
  /** In the haze of its own or another's smoke. */
  hidden: boolean;
  aground: boolean;
  did: { damage: number; hits: number; shots: number; sunk: number; fires: number; floods: number; torps: number; spotted: number; planes: number };
}
export interface Shell { id: number; x: number; y: number; z: number; vx: number; vy: number; vz: number; team: 0 | 1; by: number; ammo: Ammo; kind: Kind; small: boolean; from: [number, number]; t: number; /** From a plane. */ air?: Plane }
export interface Torp { id: number; x: number; z: number; yaw: number; speed: number; left: number; team: 0 | 1; by: number; kind: Kind; seen: boolean; damage: number; flood: number; /** How far it still runs before it is live. */ live: number }
export interface Puff { x: number; z: number; left: number }
export type HitKind = 'deep' | 'hit' | 'over' | 'bounce' | 'stop' | 'torp';
export type Event =
  | { e: 'shot'; id: number; turret: number; small: boolean; x: number; y: number; z: number; yaw: number }
  | { e: 'splash'; x: number; z: number; kind: Kind; small: boolean; by: number }
  | { e: 'dust'; x: number; y: number; z: number }
  | { e: 'hit'; id: number; by: number; x: number; y: number; z: number; how: HitKind; damage: number; small: boolean }
  | { e: 'fire' | 'flood' | 'control' | 'sunk' | 'ram'; id: number; by: number }
  | { e: 'broke'; id: number; what: 'turret' | 'rudder' | 'engine' }
  | { e: 'launch'; id: number; x: number; z: number }
  | { e: 'use'; id: number; what: Skill }
  | { e: 'spotted'; id: number }
  /** A squadron takes off or lets go of what it carries, a burst in the air, a plane that comes down and whose it was. */
  | { e: 'takeoff'; id: number; x: number; y: number; z: number } | { e: 'drop'; id: number; what: Plane; x: number; y: number; z: number } | { e: 'flak'; x: number; y: number; z: number } | { e: 'down'; id: number; by: number; x: number; y: number; z: number }
  | { e: 'ring' } | { e: 'over'; winner: -1 | 0 | 1 };

export interface Setup { seed: number; mode: Mode; /** Ships in a duel, or which of FEWS. */ size: number; chart: ChartId; kind: Kind; hero: HeroId; level: number; /** For trials: nobody plays. */ watch?: boolean; /** Everybody who plays, if that is more than the one of `kind` and `hero`. */ people?: Sailor[] }
export interface Sailor { team: 0 | 1; kind: Kind; hero: HeroId }
export const wrap = (a: number): number => a - Math.PI * 2 * Math.round(a / (Math.PI * 2));
const clamp = (v: number, a: number, b: number): number => Math.max(a, Math.min(b, v));
/** Which ships of a fleet these people sail: one of the kind they like, or else one from the end. */
function claim(fleet: Kind[], kinds: Kind[]): number[] {
  const all: number[] = [], free = (i: number): boolean => !all.includes(i);
  for (const k of kinds) { const own = fleet.findIndex((f, i) => f === k && free(i)); all.push(own >= 0 ? own : fleet.map((_, i) => i).filter(free).pop()!); }
  return all;
}
/** That fleet with the kinds people have picked in it. */
function refit(fleet: Kind[], kinds: Kind[]): Kind[] { const out = [...fleet]; claim(fleet, kinds).forEach((at, i) => { out[at] = kinds[i]; }); return out; }
const towards = (v: number, to: number, by: number): number => (v < to ? Math.min(to, v + by) : Math.max(to, v - by));

export class Sim {
  readonly chart: Chart;
  readonly ways: Ways;
  readonly rng: Rng;
  readonly few: (typeof FEWS)[number] | null;
  ships: Ship[] = [];
  shells: Shell[] = [];
  torps: Torp[] = [];
  puffs: Puff[] = [];
  readonly air = new Air(this);
  minds = new Map<number, Mind>();
  tick = 0;
  over = false;
  winner: -1 | 0 | 1 = -1;
  events: Event[] = [];
  private ids = 0;
  /** Which ship each of the people sails. */
  readonly seats: number[] = [];

  constructor(readonly set: Setup) {
    this.chart = new Chart(set.chart);
    this.ways = new Ways(this.chart);
    this.rng = new Rng(set.seed);
    this.few = set.mode === 'few' ? FEWS[set.size] : null;
    const people: Sailor[] = set.people ?? [{ team: 0, kind: set.kind, hero: set.hero }], [ours, theirs] = [0, 1].map((t) => people.filter((p) => p.team === t));
    const names = CAST.filter((h) => !people.some((p) => p.hero === h));
    const name = (): HeroId => names.splice(this.rng.int(names.length), 1)[0];
    if (this.few) {
      const us: Kind[] = [...ours.map((p) => p.kind), ...MATES].slice(0, this.few.us), many = claim(this.few.them.flat(), theirs.map((p) => p.kind));
      let n1 = 0;
      us.forEach((k, i) => this.add(0, k, ours[i] ?? name(), (i - (us.length - 1) / 2) * 46, EDGE - 70, 0));
      // The many come in groups, each on its own round.
      this.few.them.forEach((g, n) => {
        const a = this.few!.them.length > 1 ? (n / (this.few!.them.length - 1) - 0.5) * 1.5 : 0;
        const x = Math.sin(a) * 430 * MAP, z = -Math.cos(a) * 430 * MAP + 40 + (n % 2) * 90;
        g.forEach((k, i) => { const s = this.add(1, k, theirs[many.indexOf(n1++)] ?? name(), ...this.free(x + (i - (g.length - 1) / 2) * 44, z - (i % 2) * 30), Math.PI + a); this.minds.get(s.id)!.group = n; });
      });
    } else {
      // Both have the same fleet, unless people want more than fits into one.
      const kinds = [ours, theirs].map((t) => t.map((p) => p.kind)), wants = [...kinds[0]], rest = [...kinds[0]];
      for (const k of kinds[1]) { const i = rest.indexOf(k); if (i < 0) wants.push(k); else rest.splice(i, 1); }
      const n = FLEETS[set.size].length, fleets = kinds.map((k) => refit(FLEETS[set.size], wants.length > n ? k : wants)), own = kinds.map((k, t) => claim(fleets[t], k)), mine = own[0][0] ?? 0;
      // The small ones ahead, the big ones behind, all across the width.
      const place = (fleet: Kind[], i: number): [number, number] => { const k = fleet[i], same = fleet.map((f, j) => (f === k ? j : -1)).filter((j) => j >= 0), at = same.indexOf(i); return [((at + 0.5) / same.length - 0.5) * (k === 'dd' ? 860 : 700) * MAP + (k === 'ca' ? 35 : k === 'cv' ? 90 : 0), EDGE - { dd: 120, ca: 80, bb: 45, cv: 28 }[k]]; };
      for (const team of [0, 1] as const) for (let j = 0; j < n; j++) {
        const i = team ? j : (j + mine) % n, [x, z] = place(fleets[team], i), k = team ? -1 : 1;
        this.add(team, fleets[team][i], (team ? theirs : ours)[own[team].indexOf(i)] ?? name(), ...this.free(x * k, z * k), team ? Math.PI : 0);
      }
    }
    this.seats = people.map((p) => this.crews.get(p)!);
    if (!set.watch) for (const id of this.seats) this.minds.delete(id);
  }
  private crews = new Map<Sailor, number>();
  /** All that goes on, as plain data, and going on from there. */
  whole() { return { ships: this.ships, shells: this.shells, torps: this.torps, puffs: this.puffs, air: this.air.whole(), minds: [...this.minds].map(([id, m]) => ({ ...m, id })), tick: this.tick, over: this.over, winner: this.winner, ids: this.ids, rng: this.rng.state }; }
  take({ air, minds, rng, ...s }: ReturnType<Sim['whole']>): void { Object.assign(this, s); this.air.take(air); this.minds = new Map(minds.map((m) => [m.id, m])); this.rng.state = rng; }
  /** From now on the computer sails this one. */
  relieve(id: number): void { const m = new Mind(this, this.ships[id]); m.awake = true; this.minds.set(id, m); }
  private free(x: number, z: number): [number, number] {
    for (let i = 0; i < 40 && !this.ways.open(x, z); i++) z += z > 0 ? 12 : -12;
    return [clamp(x, -EDGE + 20, EDGE - 20), clamp(z, -EDGE + 20, EDGE - 20)];
  }
  private add(team: 0 | 1, kind: Kind, who: HeroId | Sailor, x: number, z: number, yaw: number): Ship {
    const hero = typeof who === 'string' ? who : who.hero, h = HULL[kind], hp = h.hp * (this.few && !team ? this.few.hp * (kind === 'cv' ? AID.hp : 1) : 1);
    const s: Ship = {
      id: this.ships.length, team, kind, hero, x, z, yaw, speed: h.knots * KNOT * 0.5, bell: FULL, rudder: 0, turning: 0, hp, max: hp, alive: true, sunk: 0, by: -1,
      turrets: h.guns.at.map(() => ({ yaw: 0, load: 0, out: 0 })), tubes: h.tubes ? h.tubes.at.map(() => 0) : [], ammo: 'he', swap: 0, fires: [], floods: [], rudderOut: 0, engineOut: 0, control: 0, safe: 0,
      skills: h.skills.map(([, n]) => ({ left: n, wait: 0, on: 0 })), bloom: 0, second: 0, seen: 0, hidden: false, aground: false,
      did: { damage: 0, hits: 0, shots: 0, sunk: 0, fires: 0, floods: 0, torps: 0, spotted: 0, planes: 0 },
    };
    this.ships.push(s);
    if (typeof who !== 'string') this.crews.set(who, s.id);
    if (kind === 'cv') this.air.deck(s);
    this.minds.set(s.id, new Mind(this, s));
    return s;
  }

  // ---- what others ask -------------------------------------------------------------------------
  range(s: Ship): number { return HULL[s.kind].guns.range; }
  reload(s: Ship): number { return HULL[s.kind].guns.reload * (this.few && !s.team ? this.few.load : 1); }
  active(s: Ship, k: Skill): boolean { return HULL[s.kind].skills.some(([n], i) => n === k && s.skills[i].on > 0); }
  top(s: Ship): number { return HULL[s.kind].knots * KNOT * (this.active(s, 'boost') ? FASTER : 1) * (s.floods.length ? FLOOD.slow : 1) * (s.engineOut ? 0.4 : 1); }
  /** From how far this one is seen just now. */
  shows(s: Ship): number { return s.bloom > 0 ? Math.max(HULL[s.kind].seen, this.range(s)) : HULL[s.kind].seen; }
  /** Which way a turret points, on the map. */
  heading(s: Ship, i: number): number { return s.yaw + HULL[s.kind].guns.at[i][2] * Math.PI + s.turrets[i].yaw; }
  /** Where a place on a ship is. */
  on(s: Ship, ahead: number, side = 0): [number, number] { const c = Math.cos(s.yaw), n = Math.sin(s.yaw); return [s.x + n * ahead + c * side, s.z - c * ahead + n * side]; }
  /** How far a turret still has to turn for a direction, or null if it cannot point there. */
  off(s: Ship, i: number, yaw: number): number | null {
    const g = HULL[s.kind].guns, want = wrap(yaw - s.yaw - g.at[i][2] * Math.PI);
    return Math.abs(want) > g.arc ? null : want - s.turrets[i].yaw;
  }
  /** Whether a set of tubes can launch in that direction. */
  tube(s: Ship, i: number, yaw: number): boolean {
    const t = HULL[s.kind].tubes;
    if (!t || s.tubes[i] > 0) return false;
    const rel = wrap(yaw - s.yaw), side = t.at[i][1];
    return Math.abs(rel) > 0.6 && Math.abs(rel) < 2.5 && (!side || side === Math.sign(rel));
  }
  /** Where a target will be when something this fast gets there. */
  lead(from: { x: number; z: number }, to: Ship, speed: number): { x: number; z: number; t: number } {
    const vx = Math.sin(to.yaw) * to.speed, vz = -Math.cos(to.yaw) * to.speed;
    let t = 0;
    for (let i = 0; i < 5; i++) t = Math.hypot(to.x + vx * t - from.x, to.z + vz * t - from.z) / speed;
    return { x: to.x + vx * t, z: to.z + vz * t, t };
  }
  get left(): number { return Math.max(0, ROUND - this.tick / HZ); }
  /** How far one may be from the middle just now. */
  get ring(): number { const t = this.left; return t > RING.secs ? Infinity : RING.to + (RING.from - RING.to) * clamp((t - 30) / (RING.secs - 30), 0, 1); }
  alive(team: 0 | 1): Ship[] { return this.ships.filter((s) => s.alive && s.team === team); }

  // ---- one step --------------------------------------------------------------------------------
  step(orders: Record<number, Order>): void {
    this.events = [];
    if (this.over) { this.sink(); return; }
    this.tick++;
    this.air.told.clear();
    if (this.tick % 6 === 0) this.look();
    for (const s of this.ships) if (s.alive) this.sail(s, orders[s.id] ?? (this.minds.has(s.id) ? think(this, s, this.minds.get(s.id)!) : idle()));
    this.bump();
    this.air.step();
    this.fly();
    this.swim();
    for (const s of this.ships) if (s.alive) this.suffer(s);
    for (const p of this.puffs) p.left--;
    if (this.puffs.length && this.puffs[0].left <= 0) this.puffs = this.puffs.filter((p) => p.left > 0);
    this.sink();
    if (Math.round(this.left * HZ) === RING.secs * HZ) this.events.push({ e: 'ring' });
    this.judge();
  }
  private sink(): void { for (const s of this.ships) if (!s.alive) { s.sunk++; s.speed *= 0.985; this.move(s); } }
  private move(s: Ship): void { s.x += (Math.sin(s.yaw) * s.speed) / HZ; s.z -= (Math.cos(s.yaw) * s.speed) / HZ; }

  private sail(s: Ship, o: Order): void {
    const h = HULL[s.kind], g = h.guns, dt = 1 / HZ;
    if (o.fly) this.air.told.set(s.id, o.fly);
    s.bell = clamp(Math.round(o.bell), 0, FULL);
    if (s.rudderOut) s.rudderOut--; else s.rudder = towards(s.rudder, clamp(o.helm, -1, 1), dt / h.helm);
    if (s.engineOut) s.engineOut--;
    const top = this.top(s), want = top * BELLS[s.bell] * (1 - 0.18 * Math.abs(s.rudder));
    // Slowing down takes as long as getting there, going astern to stop is quicker.
    s.speed = towards(s.speed, want, (top / h.gather) * dt * (s.bell === 0 && s.speed > 0 ? 1.8 : 1));
    s.turning = (s.rudder * s.speed) / h.circle;
    s.yaw = wrap(s.yaw + s.turning * dt);
    this.move(s);
    this.ground(s);

    // Guns.
    if (o.ammo !== s.ammo) { s.ammo = o.ammo; const k = this.reload(s) * HZ * 0.5; for (const t of s.turrets) t.load = Math.max(t.load, k); }
    let fired = false;
    s.turrets.forEach((t, i) => {
      if (t.load > 0) t.load = Math.max(0, t.load - 1);
      if (t.out > 0) { t.out--; return; }
      if (!o.aim) return;
      const [x, z] = this.on(s, g.at[i][0]), yaw = Math.atan2(o.aim.x - x, -(o.aim.z - z)), want = wrap(yaw - s.yaw - g.at[i][2] * Math.PI);
      t.yaw = towards(t.yaw, clamp(want, -g.arc, g.arc), g.turn * dt);
      if (!o.fire || t.load > 0 || (o.fire === 1 && fired) || Math.abs(want - t.yaw) > 0.035) return;
      fired = true;
      this.shoot(s, i, x, z, o.aim);
    });
    if (h.second && s.second-- <= 0) this.small(s);

    // Torpedoes.
    if (h.tubes) {
      s.tubes = s.tubes.map((t) => Math.max(0, t - 1));
      const i = o.torp ? s.tubes.findIndex((_, n) => this.tube(s, n, o.torp!.yaw)) : -1;
      if (i >= 0) {
        s.tubes[i] = h.tubes.reload * HZ * (this.few && !s.team ? this.few.load : 1);
        const [x, z] = this.on(s, h.tubes.at[i][0]), n = h.tubes.each, step = o.torp!.wide ? 0.07 : 0.025;
        for (let k = 0; k < n; k++) this.torps.push({ id: this.ids++, x, z, yaw: o.torp!.yaw + (k - (n - 1) / 2) * step, speed: h.tubes.speed, left: h.tubes.range, team: s.team, by: s.id, kind: s.kind, seen: false, damage: h.tubes.damage, flood: h.tubes.flood, live: 0 });
        s.did.torps += n;
        this.events.push({ e: 'launch', id: s.id, x, z });
      }
    }

    // What it can call for.
    if (s.control > 0) s.control--;
    if (s.safe > 0) s.safe--;
    if (o.control && !s.control) {
      s.control = h.control * HZ; s.safe = h.safe * HZ;
      s.fires = []; s.floods = []; s.rudderOut = s.engineOut = 0;
      for (const t of s.turrets) t.out = 0;
      this.events.push({ e: 'control', id: s.id, by: s.id });
    }
    s.skills.forEach((k, i) => {
      const what = h.skills[i][0];
      if (k.on > 0) {
        k.on--;
        if (what === 'heal') s.hp = Math.min(s.max, s.hp + (s.max * HEAL[s.kind]) / (SKILL.heal.secs * HZ));
        if (what === 'smoke' && k.on % Math.round(SMOKE.every * HZ) === 0) { const [x, z] = this.on(s, -h.long * 0.3); this.puffs.push({ x, z, left: SMOKE.secs * HZ }); }
        if (!k.on) k.wait = SKILL[what].wait * HZ;
      } else if (k.wait > 0) k.wait--;
      else if (o.use[i] && k.left > 0) { k.left--; k.on = SKILL[what].secs * HZ; this.events.push({ e: 'use', id: s.id, what }); if (what === 'radar') this.look(); if (what === 'guard') this.air.guard(s); }
    });
    if (s.bloom > 0) s.bloom--;
  }
  /** Off the rocks, and back from the edge of the map. */
  private ground(s: Ship): void {
    const h = HULL[s.kind];
    s.aground = false;
    for (const f of [0.46, 0, -0.46]) {
      const [x, z] = this.on(s, h.long * f), deep = this.chart.height(x, z, false);
      if (deep < -0.9) continue;
      // Down the slope, to where it is deep enough.
      const gx = this.chart.height(x + 1, z, false) - this.chart.height(x - 1, z, false), gz = this.chart.height(x, z + 1, false) - this.chart.height(x, z - 1, false), g = Math.hypot(gx, gz) || 1, push = Math.min(0.35, (deep + 0.9) * 0.2 + 0.03);
      s.x -= (gx / g) * push; s.z -= (gz / g) * push;
      s.speed *= 0.96;
      s.aground = true;
    }
    const lim = EDGE - 6;
    if (Math.abs(s.x) > lim || Math.abs(s.z) > lim) { s.x = clamp(s.x, -lim, lim); s.z = clamp(s.z, -lim, lim); s.speed *= 0.97; }
  }
  private shoot(s: Ship, i: number, x: number, z: number, aim: { x: number; z: number; y: number }): void {
    const g = HULL[s.kind].guns, most = this.range(s), yaw = this.heading(s, i), full = Math.hypot(aim.x - x, aim.z - z), far = clamp(full, 30, most), up = g.at[i][1] + 0.4, n = Math.sin(yaw), c = -Math.cos(yaw);
    s.turrets[i].load = Math.round(this.reload(s) * HZ * (0.98 + this.rng.next() * 0.04));
    s.bloom = BLOOM * HZ;
    const share = far / g.range;
    for (let b = 0; b < g.barrels; b++) {
      const side = (b - (g.barrels - 1) / 2) * 0.45 * BIG, off = this.bell() * g.wide * (0.12 + 0.88 * share), long = this.bell() * g.deep * (0.12 + 0.88 * share);
      const px = x + n * 1.6 - c * side, pz = z + c * 1.6 + n * side;
      this.fire(s, px, up, pz, aim.x + (x - aim.x) * (1 - far / full) + n * long - c * off, far < full ? 0 : aim.y, aim.z + (z - aim.z) * (1 - far / full) + c * long + n * off, g.speed, false);
    }
    s.did.shots += g.barrels;
    this.events.push({ e: 'shot', id: s.id, turret: i, small: false, x: x + n * 2, y: up, z: z + c * 2, yaw });
  }
  /** Chance with most near the middle and none past 1. */
  bell(): number { const r = this.rng; return ((r.next() + r.next() + r.next()) / 1.5 - 1) * 0.9; }
  /** Another number for something that flies or swims. */
  number(): number { return this.ids++; }
  private fire(s: Ship, x: number, y: number, z: number, tx: number, ty: number, tz: number, speed: number, small: boolean): void {
    const d = Math.hypot(tx - x, tz - z) || 1, t = d / speed;
    this.shells.push({ id: this.ids++, x, y, z, vx: ((tx - x) / d) * speed, vy: (ty - y + 0.5 * GRAVITY * t * t) / t, vz: ((tz - z) / d) * speed, team: s.team, by: s.id, ammo: small ? 'he' : s.ammo, kind: s.kind, small, from: [x, z], t: 0 });
  }
  private small(s: Ship): void {
    const w = HULL[s.kind].second!, foe = this.nearest(s, w.range);
    s.second = foe ? w.reload * HZ : 10;
    if (!foe) return;
    const to = this.lead(s, foe, 100), yaw = Math.atan2(to.x - s.x, -(to.z - s.z)), side = Math.sign(wrap(yaw - s.yaw)) || 1, [x, z] = this.on(s, 0, side * 2);
    for (let i = 0; i < w.shells; i++) this.fire(s, x + (i - 1) * Math.sin(s.yaw) * 1.8, 2.4, z - (i - 1) * Math.cos(s.yaw) * 1.8, to.x + this.bell() * 12, 0.8, to.z + this.bell() * 12, 100, true);
    this.events.push({ e: 'shot', id: s.id, turret: -1, small: true, x, y: 2.4, z, yaw });
  }
  nearest(s: Ship, within = Infinity): Ship | null {
    let best: Ship | null = null, least = within;
    for (const o of this.ships) if (o.alive && o.team !== s.team && o.seen > 0) { const d = Math.hypot(o.x - s.x, o.z - s.z); if (d < least) { least = d; best = o; } }
    return best;
  }

  /** Shells in the air. */
  private fly(): void {
    const dt = 1 / HZ, keep: Shell[] = [];
    for (const b of this.shells) {
      const { x, y, z } = b, vy = b.vy;
      b.vy -= GRAVITY * dt; b.t++;
      b.x += b.vx * dt; b.y += ((vy + b.vy) / 2) * dt; b.z += b.vz * dt;
      let done = false;
      if (b.y < 14) for (const s of this.ships) {
        if (s.team === b.team || !s.alive || Math.abs(s.x - b.x) > 27 || Math.abs(s.z - b.z) > 27) continue;
        if (this.strike(b, s, x, y, z)) { done = true; break; }
      }
      if (!done && b.y < 40 && b.t % 2 === 0) { const h = this.chart.height(b.x, b.z); if (h > 0 && b.y < h) { this.events.push({ e: 'dust', x: b.x, y: Math.min(h, y), z: b.z }); done = true; } }
      if (!done && b.y <= 0) { this.events.push({ e: 'splash', x: b.x, z: b.z, kind: b.kind, small: b.small, by: b.by }); done = true; }
      if (!done) keep.push(b);
    }
    this.shells = keep;
  }
  /** Whether a shell meets a ship on its way from there to where it is, and what it does. */
  private strike(b: Shell, s: Ship, x: number, y: number, z: number): boolean {
    const h = HULL[s.kind], c = Math.cos(s.yaw), n = Math.sin(s.yaw), at = (px: number, pz: number): [number, number] => [(px - s.x) * n - (pz - s.z) * c, (px - s.x) * c + (pz - s.z) * n];
    const [f1, r1] = at(x, z), [f2, r2] = at(b.x, b.z);
    for (let i = 0; i <= 7; i++) {
      const k = i / 7, f = f1 + (f2 - f1) * k, r = r1 + (r2 - r1) * k, up = y + (b.y - y) * k;
      if (up < -0.3) return false;
      const hull = up < h.deck && Math.abs(f) < h.long / 2 && Math.abs(r) < half(s.kind, f) + 0.12;
      if (!hull && !h.above.some(([a, e, w, top]) => f > a && f < e && Math.abs(r) < w + 0.1 && up < top)) continue;
      this.pierce(b, s, f, up, Math.abs(r2 - r1) / (Math.hypot(f2 - f1, r2 - r1) || 1), hull, x + (b.x - x) * k, z + (b.z - z) * k);
      return true;
    }
    return false;
  }
  /** `square` is how squarely it comes from the side, 0 to 1. */
  private pierce(b: Shell, s: Ship, f: number, up: number, square: number, hull: boolean, x: number, z: number): void {
    const from = HULL[b.kind], to = HULL[s.kind], g = from.guns, middle = Math.abs(f) < to.long * 0.3;
    let how: HitKind, damage = 0;
    if (b.air) {
      // It comes from above, where the armour is a third as thick.
      const w = WING[b.air];
      how = hull && middle && to.belt * (b.air === 'bomb' ? 0.35 : 1) > w.pen ? 'stop' : 'hit';
      damage = w.damage * (how === 'hit' ? 0.33 : 0.06) * (this.few && !b.team ? AID.damage : 1);
    } else if (b.small) { damage = hull && middle && to.belt > 3 ? 0 : from.second!.damage * 0.33; how = damage ? 'hit' : 'stop'; } else if (b.ammo === 'he') {
      // On thick armour it only scorches the paint.
      how = hull && middle && to.belt > g.hePen ? 'stop' : 'hit';
      damage = g.he * (how === 'hit' ? 0.33 : 0.06);
    } else {
      const pen = g.apPen * (1 - 0.45 * Math.min(1, Math.hypot(x - b.from[0], z - b.from[1]) / g.range));
      const thick = (hull ? (middle ? to.belt : to.belt * 0.45) : to.belt * 0.2) / Math.max(0.2, hull ? square : 1);
      // Steeper than this and it slides off, unless the plate is nothing to it.
      if (hull && square < 0.4 && pen < to.belt * 2.6) how = 'bounce';
      else if (pen < thick) how = 'stop';
      else if (pen > thick * 8) { how = 'over'; damage = g.ap * 0.1; } else if (hull && middle && square > 0.6 && up < to.deck * 0.72 && s.kind !== 'dd') { how = 'deep'; damage = g.ap; } else if (!hull) { how = 'over'; damage = g.ap * 0.14; } else { how = 'hit'; damage = g.ap * 0.33; }
    }
    const by = this.ships[b.by];
    by.did.hits++;
    this.events.push({ e: 'hit', id: s.id, by: b.by, x, y: up, z, how, damage: Math.round(damage), small: b.small });
    this.hurt(s, damage, b.by);
    if (!s.alive) return;
    if (b.ammo === 'he' && s.fires.length < FIRE.most && !s.safe && this.rng.next() < (b.air ? WING[b.air].fire : b.small ? 0.03 : g.fire) * (s.kind === 'dd' ? 0.7 : 1)) { s.fires.push({ left: FIRE.secs * HZ, by: b.by }); by.did.fires++; this.events.push({ e: 'fire', id: s.id, by: b.by }); }
    if (how === 'stop' || !damage || s.safe || b.small || this.rng.next() > BREAK.odds) return;
    const i = to.guns.at.findIndex(([a]) => Math.abs(a - f) < 1.5 * BIG);
    if (i >= 0) { s.turrets[i].out = BREAK.turret * HZ; this.events.push({ e: 'broke', id: s.id, what: 'turret' }); } else if (f < -to.long * 0.36) { s.rudderOut = BREAK.rudder * HZ; this.events.push({ e: 'broke', id: s.id, what: 'rudder' }); } else if (Math.abs(f) < to.long * 0.15) { s.engineOut = BREAK.engine * HZ; this.events.push({ e: 'broke', id: s.id, what: 'engine' }); }
  }
  hurt(s: Ship, damage: number, by: number): void {
    if (!s.alive || damage <= 0) return;
    const d = Math.min(s.hp, damage);
    s.hp -= d;
    const m = this.minds.get(s.id);
    if (m) m.hurt = this.tick;
    if (by >= 0) this.ships[by].did.damage += d;
    if (s.hp > 0.5) return;
    s.hp = 0; s.alive = false; s.by = by; s.seen = 0;
    this.events.push({ e: 'sunk', id: s.id, by });
    if (by < 0 || this.ships[by].team === s.team) return;
    const k = this.ships[by];
    k.did.sunk++;
    if (this.few && !k.team && k.alive) { k.hp = Math.min(k.max, k.hp + k.max * this.few.back); k.skills.forEach((c, i) => { if (c.left < HULL[k.kind].skills[i][1]) c.left++; }); }
  }

  /** Torpedoes in the water. */
  private swim(): void {
    const keep: Torp[] = [];
    for (const t of this.torps) {
      const d = t.speed / HZ;
      t.x += Math.sin(t.yaw) * d; t.z -= Math.cos(t.yaw) * d; t.left -= d; t.live -= d;
      if (t.left <= 0 || Math.abs(t.x) > EDGE + 40 || Math.abs(t.z) > EDGE + 40 || ((t.id + this.tick) % 4 === 0 && this.chart.height(t.x, t.z, false) > -0.6)) continue;
      let hit: Ship | null = null;
      for (const s of this.ships) {
        if (s.team === t.team || !s.alive) continue;
        const dx = t.x - s.x, dz = t.z - s.z, far = Math.abs(dx) + Math.abs(dz);
        if (far > 130) continue;
        if (!t.seen && Math.hypot(dx, dz) < TORP_SEEN) t.seen = true;
        const f = dx * Math.sin(s.yaw) - dz * Math.cos(s.yaw), r = dx * Math.cos(s.yaw) + dz * Math.sin(s.yaw);
        if (t.live <= 0 && Math.abs(f) < HULL[s.kind].long / 2 && Math.abs(r) < half(s.kind, f) + 0.25) { hit = s; break; }
      }
      if (!hit) { keep.push(t); continue; }
      const damage = t.damage * (hit.kind === 'bb' ? 0.7 : hit.kind === 'dd' ? 0.75 : 1) * (0.9 + this.rng.next() * 0.2);
      this.ships[t.by].did.hits++;
      this.events.push({ e: 'hit', id: hit.id, by: t.by, x: t.x, y: 0.3, z: t.z, how: 'torp', damage: Math.round(damage), small: false });
      this.hurt(hit, damage, t.by);
      if (hit.alive && !hit.safe && hit.floods.length < FLOOD.most && this.rng.next() < t.flood) { hit.floods.push({ left: FLOOD.secs * HZ, by: t.by }); this.ships[t.by].did.floods++; this.events.push({ e: 'flood', id: hit.id, by: t.by }); }
    }
    this.torps = keep;
  }

  /** Fires, floods and the ring. */
  private suffer(s: Ship): void {
    for (const f of s.fires) { f.left--; this.hurt(s, (s.max * FIRE.share) / HZ, f.by); }
    for (const f of s.floods) { f.left--; this.hurt(s, (s.max * FLOOD.share) / HZ, f.by); }
    if (s.fires.length) s.fires = s.fires.filter((f) => f.left > 0);
    if (s.floods.length) s.floods = s.floods.filter((f) => f.left > 0);
    if (Math.hypot(s.x, s.z) > this.ring) this.hurt(s, (s.max * RING.burn) / HZ, -1);
  }
  /** Ships that touch push each other away. Foes tear each other open. */
  private bump(): void {
    const all = this.ships.filter((s) => s.alive);
    for (let i = 0; i < all.length; i++) for (let j = i + 1; j < all.length; j++) {
      const a = all[i], b = all[j], la = HULL[a.kind], lb = HULL[b.kind];
      if (Math.abs(a.x - b.x) + Math.abs(a.z - b.z) > la.long + lb.long) continue;
      for (const f of [-0.36, 0, 0.36]) for (const g of [-0.36, 0, 0.36]) {
        const [ax, az] = this.on(a, la.long * f), [bx, bz] = this.on(b, lb.long * g), dx = ax - bx, dz = az - bz, d = Math.hypot(dx, dz) || 0.1, r = (la.beam + lb.beam) * 0.62 + 0.4;
        if (d > r) continue;
        const k = ((r - d) / d) * 0.25, w = lb.hp / (la.hp + lb.hp);
        a.x += dx * k * w; a.z += dz * k * w; b.x -= dx * k * (1 - w); b.z -= dz * k * (1 - w);
        // Friends slide past each other, or two that meet would never get apart.
        const drag = a.team === b.team ? 0.998 : 0.985;
        a.speed *= drag; b.speed *= drag;
        if (a.team !== b.team) { if (this.tick % 15 === 0) this.events.push({ e: 'ram', id: a.id, by: b.id }); const [x, y] = [a.max, b.max]; this.hurt(a, (y * 0.12) / HZ, b.id); this.hurt(b, (x * 0.12) / HZ, a.id); }
      }
    }
  }

  // ---- who sees whom ---------------------------------------------------------------------------
  private look(): void {
    for (const s of this.ships) s.hidden = s.alive && this.puffs.some((p) => Math.hypot(p.x - s.x, p.z - s.z) < SMOKE.radius);
    for (const s of this.ships) {
      if (!s.alive) continue;
      const was = s.seen > 0;
      let by = -1;
      for (const o of this.ships) if (o.alive && o.team !== s.team && this.sees(o, s)) { by = o.id; break; }
      // Planes see it from closer by, and over the islands.
      if (by < 0) for (const q of this.air.squads) if (q.team !== s.team && Math.hypot(q.x - s.x, q.z - s.z) < HULL[s.kind].seen * ALOFT.spots && !s.hidden) { by = q.by; break; }
      if (by >= 0) { s.seen = 60; if (!was) { this.events.push({ e: 'spotted', id: s.id }); this.ships[by].did.spotted++; } } else s.seen = Math.max(0, s.seen - 6);
    }
  }
  sees(o: Ship, s: Ship): boolean {
    const d = Math.hypot(o.x - s.x, o.z - s.z);
    if (d < CLOSE || (d < RADAR && this.active(o, 'radar'))) return true;
    if (d > this.shows(s)) return false;
    if (this.puffs.length && !(s.bloom > 0 && d < FLASH) && this.puffs.some((p) => near(p, o, s) < SMOKE.radius)) return false;
    return this.chart.clear(o.x, o.z, s.x, s.z);
  }

  private judge(): void {
    const [us, them] = [this.alive(0), this.alive(1)];
    let winner: -1 | 0 | 1 | null = null;
    if (!us.length || !them.length) winner = us.length ? 0 : them.length ? 1 : -1;
    else if (this.left <= 0) {
      // The few have to sink them all. In a duel, whoever has more left has won.
      const [a, b] = [us, them].map((t) => t.reduce((n, s) => n + s.hp, 0));
      winner = this.few ? 1 : a > b ? 0 : b > a ? 1 : -1;
    }
    if (winner === null) return;
    this.over = true; this.winner = winner;
    this.events.push({ e: 'over', winner });
  }
  /** One to three stars for the few. */
  get stars(): number {
    if (!this.few || this.winner !== 0) return 0;
    const us = this.ships.filter((s) => !s.team), lost = us.filter((s) => !s.alive).length, hp = us.reduce((n, s) => n + s.hp / s.max, 0) / us.length;
    return 1 + +(lost * 2 <= us.length - 1 && hp > 0.35) + +(this.left > ROUND * 0.4 && !lost);
  }
}
/** Half as wide as the hull is there: pointed at the bow, round at the stern. */
export function half(kind: Kind, f: number): number {
  const h = HULL[kind], t = f / h.long + 0.5;
  return (h.beam / 2) * (t > 0.5 ? Math.max(0.05, 1 - (t * 2 - 1) ** 2.5) ** 0.9 : Math.max(0.05, 1 - (1 - t * 2) ** 3.2) ** 0.62);
}
/** How far a place is from the way between two others. */
function near(p: { x: number; z: number }, a: { x: number; z: number }, b: { x: number; z: number }): number {
  const dx = b.x - a.x, dz = b.z - a.z, k = clamp(((p.x - a.x) * dx + (p.z - a.z) * dz) / (dx * dx + dz * dz || 1), 0, 1);
  return Math.hypot(a.x + dx * k - p.x, a.z + dz * k - p.z);
}
