// The rules of "占线": five points, the traffic of two teams, coming back, and guns. No drawing, no
// page and no clock. Everybody, the computer's players too, acts only through an Input, and the
// state is plain data, so that one machine can run it for several players later.
//
// Shooting, throwing and hurting follow the unpacking's rules with its numbers. Once that game is
// merged, both are to share one piece of code for it.
import { Grid, Rng } from '../engine';
import { ARMOR, BLAST, BODY, BURST, CARRY, DT, FLY, GUNS, Gear, GunId, HAMMER, HEAVY, HZ, KIT, Kit, LAG, Length, NIGHT, PIN, PINS, QUIET, RULES, RUN, SMOKE, SQUAD, TOOL, TRAFFIC, Team, TossId, WHITE, isToss } from './data';
import { FLAGS, HOME, flagAt, inside, newGround } from './map';

export interface Input {
  /** Where to walk, as a direction on the map with length 0 to 1. */
  mx: number; mz: number;
  /** 0 looks up the map, a quarter turn looks right. Pitch goes up from level. */
  yaw: number; pitch: number;
  fire?: boolean; use?: boolean; reload?: boolean; jump?: boolean; duck?: boolean; run?: boolean;
  /** The right button: looks through a scope, switches what the gun can switch, or throws short. */
  zoom?: boolean;
  slot?: 1 | 2 | 3 | 4;
  /** Where to come back, a point or -1 for the start, and with what. Only for those who are down. */
  back?: { at: number; kit?: Kit };
}
export const idle = (yaw = 0): Input => ({ mx: 0, mz: 0, yaw, pitch: 0 });

/** `alt` is whether the silencer is on, or three shots at a time. */
export interface Ammo { mag: number; spare: number; alt?: boolean }
export interface Person {
  id: number; team: Team; squad: number; hero: number; kit: Kit;
  x: number; z: number; y: number; vx: number; vz: number; vy: number;
  yaw: number; pitch: number;
  /** 0 is down. */
  hp: number; armor: number; gear: Gear;
  /** Seconds until one can come back, and that one is still safe. */
  back: number; safe: number;
  bag: number; ammo: Partial<Record<GunId, Ammo>>; hand: GunId;
  cd: number; reload: number; heat: number; kick: number; load: number;
  held: boolean; right: boolean; burst: number; white: number;
  slow: number; duck: boolean; zoom: boolean; ground: boolean; run: boolean;
  /** Seconds since the last hit, and since the last thing to throw was handed out. */
  calm: number; stock: number;
  /** Seconds spent lifting a pin. */
  work: number;
  step: number;
  kills: number; deaths: number;
  /** Points taken together with others. */
  taken: number;
}
/** `own` goes from -1, red's, over 0 to 1, blue's. `team` is whose it is, null as long as it is nobody's. */
export interface Post { own: number; team: Team | null; here: [number, number] }
export interface Pin { id: number; by: number; x: number; z: number; y: number; arm: number }
export interface Flying { id: number; by: number; what: TossId; x: number; y: number; z: number; vx: number; vy: number; vz: number; t: number }
export interface Cloud { id: number; x: number; z: number; t: number }

export type Event =
  | { t: 'shot'; id: number; gun: GunId; x: number; y: number; z: number; ends: [x: number, y: number, z: number, hit: boolean][] }
  | { t: 'load' | 'reload' | 'dry' | 'step' | 'jump' | 'take' | 'back' | 'lift'; id: number }
  | { t: 'hit'; id: number; by: number; dmg: number; head: boolean }
  | { t: 'kill'; id: number; by: number; gun: GunId | 'alien'; head: boolean }
  | { t: 'boom' | 'white' | 'smoke' | 'bounce'; x: number; y: number; z: number }
  | { t: 'switch'; id: number; on: boolean }
  /** A point became somebody's, or was lost by them. */
  | { t: 'taken' | 'lost'; at: number; team: Team }
  | { t: 'over'; team: Team };

export interface State {
  over: Team | null;
  tick: number;
  traffic: [number, number];
  posts: Post[];
  people: Person[]; pins: Pin[]; flying: Flying[]; clouds: Cloud[];
  nextId: number;
}

/** Things are thrown a little higher than one looks. */
const lift = (pitch: number): number => Math.min(1.35, pitch + 0.22 * (1 - Math.abs(pitch) / 1.6));
/** Where to look for a throw that comes down after `d` cells, on level ground. */
export function throwAt(d: number, far = true, y = BODY.eye): number {
  const v = far ? FLY.full : FLY.short;
  let best = 0, off = Infinity;
  for (let pitch = -1.2; pitch < 0.55; pitch += 0.02) {
    const up = lift(pitch), vy = Math.sin(up) * v, t = (vy + Math.sqrt(vy * vy + 2 * FLY.gravity * y)) / FLY.gravity, miss = Math.abs(Math.cos(up) * v * t - d);
    if (miss < off) { off = miss; best = pitch; }
  }
  return best;
}

export class Sim {
  s: State;
  readonly ground: Grid = newGround();
  events: Event[] = [];
  readonly full: number;

  /** `hero` is what the first one of the blue team plays, the rest is drawn by lot. */
  constructor(seed: number, readonly size = 32, length: Length = 'middle', hero = 0, heroes = 36, private rng = new Rng(seed)) {
    this.full = TRAFFIC[length];
    // Within a team nobody looks like another, as long as there are enough to go around.
    const lots = [0, 1].map((t) => { const all = this.rng.shuffle(Array.from({ length: heroes }, (_, i) => i)); if (!t) { all.splice(all.indexOf(hero), 1); all.unshift(hero); } return all; });
    const people = Array.from({ length: size * 2 }, (_, id): Person => {
      const team: Team = id < size ? 0 : 1, n = id % size;
      return {
        id, team, squad: Math.floor(n / SQUAD), hero: lots[team][n % heroes], kit: KIT,
        x: 0, z: 0, y: 0, vx: 0, vz: 0, vy: 0, yaw: 0, pitch: 0, hp: 0, armor: 0, gear: KIT.gear, back: 0, safe: 0,
        bag: 0, ammo: {}, hand: KIT.pistol, cd: 0, reload: 0, heat: 0, kick: 0, load: 0, held: false, right: false, burst: 0, white: 0,
        slow: 0, duck: false, zoom: false, ground: true, run: false, calm: 0, stock: 0, work: 0, step: 0, kills: 0, deaths: 0, taken: 0,
      };
    });
    this.s = { over: null, tick: 0, traffic: [this.full, this.full], posts: FLAGS.map(() => ({ own: 0, team: null, here: [0, 0] })), people, pins: [], flying: [], clouds: [], nextId: 1 };
  }

  eye(p: Person): number { return p.y + (p.duck ? BODY.eyeLow : BODY.eye); }
  has(p: Person, g: GunId): boolean { return g === 'hammer' || g === p.kit.main || g === p.kit.pistol || (g === p.kit.toss && p.bag > 0); }
  quiet(p: Person): boolean { const g = GUNS[p.hand]; return !!g.quiet || (g.alt === 'quiet' && !!p.ammo[p.hand]?.alt); }
  /** Whether a cloud lies between two places. Its rim is thin, and next to each other people still see. */
  smoked(x: number, z: number, x2: number, z2: number): boolean {
    if (!this.s.clouds.length) return false;
    const dx = x2 - x, dz = z2 - z, d = Math.hypot(dx, dz);
    if (d < 1.3) return false;
    for (const c of this.s.clouds) {
      const r = this.wide(c) * 0.92, mid = ((c.x - x) * dx + (c.z - z) * dz) / d, off = Math.abs((c.x - x) * dz - (c.z - z) * dx) / d;
      if (off >= r) continue;
      const half = Math.sqrt(r * r - off * off);
      if (Math.min(d, mid + half) - Math.max(0, mid - half) > 0.9) return true;
    }
    return false;
  }
  wide(c: Cloud): number { return SMOKE.r * Math.min(1, (SMOKE.secs - c.t) / SMOKE.grow + 0.2, c.t / 1.2); }

  step(inputs: Record<number, Input>): void {
    this.events = [];
    const s = this.s;
    if (s.over !== null) return;
    s.tick++;
    this.ground.work(2500);
    // Those who come first in the list must not always shoot first.
    const order = s.tick % 2 ? s.people : [...s.people].reverse();
    for (const p of order) {
      const i = inputs[p.id] ?? idle(p.yaw);
      if (p.hp > 0) this.move(p, i); else { p.back = Math.max(0, p.back - DT); if (i.back && p.back <= 0) this.comeBack(p, i.back.at, i.back.kit); }
    }
    for (const p of order) if (p.hp > 0) this.act(p, inputs[p.id] ?? idle(p.yaw));
    this.pins();
    this.fly();
    this.points();
  }

  // ---- the points and the traffic ---------------------------------------------------------------

  private points(): void {
    const { s } = this, had: [number, number] = [0, 0];
    for (const [n, q] of s.posts.entries()) {
      q.here = [0, 0];
      for (const p of s.people) if (p.hp > 0 && Math.hypot(p.x - FLAGS[n].x, p.z - FLAGS[n].z) <= RULES.reach) q.here[p.team]++;
      const [a, b] = q.here, more = a - b, was = q.own;
      if (more) q.own += Math.sign(more) * (RULES.take + RULES.more * (Math.min(RULES.most, Math.abs(more)) - 1)) * (a && b ? RULES.contested : 1) * DT;
      // Left alone, a flag goes back up for whoever has it, and down for nobody.
      else if (!a && !b) { const to = q.team === null ? 0 : q.team ? -1 : 1; q.own += Math.max(-RULES.take * DT, Math.min(RULES.take * DT, to - q.own)); }
      q.own = Math.max(-1, Math.min(1, q.own));
      if (q.team !== null && (q.team ? q.own >= 0 : q.own <= 0)) { this.events.push({ t: 'lost', at: n, team: q.team }); q.team = null; }
      const won: Team | null = q.own >= 1 ? 0 : q.own <= -1 ? 1 : null;
      if (won !== null && q.team === null && was !== q.own) {
        q.team = won;
        this.events.push({ t: 'taken', at: n, team: won });
        for (const p of s.people) if (p.team === won && p.hp > 0 && Math.hypot(p.x - FLAGS[n].x, p.z - FLAGS[n].z) <= RULES.reach) p.taken++;
      }
      if (q.team !== null) had[q.team]++;
    }
    const lead = had[0] - had[1];
    if (lead) this.lose(lead > 0 ? 1 : 0, RULES.bleed * Math.abs(lead) * DT);
    // Both at once cannot be: the one that has more left wins, and blue if there is no difference.
    if (s.traffic[0] <= 0 || s.traffic[1] <= 0) { s.over = s.traffic[0] >= s.traffic[1] ? 0 : 1; this.events.push({ t: 'over', team: s.over }); }
  }
  /** Somebody gives up and goes down, to come back elsewhere or with other weapons. */
  quit(id: number): void { const p = this.s.people[id]; if (p.hp > 0) { p.hp = 0; p.deaths++; p.back = RULES.back; } }
  private lose(team: Team, n: number): void { this.s.traffic[team] = Math.max(0, this.s.traffic[team] - n); }

  /** Whether somebody of that team can come back there: at the start, or at a point of their own that nobody attacks. */
  open(team: Team, at: number): boolean { return at < 0 || (this.s.posts[at]?.team === team && !this.s.posts[at].here[1 - team]); }

  private comeBack(p: Person, at: number, kit = p.kit): void {
    if (!this.open(p.team, at)) return;
    const { ground: g, rng, s } = this;
    let x = 0, z = 0, best = -Infinity;
    if (at < 0) {
      const h = HOME[p.team];
      x = h.x + 1 + rng.next() * (h.w - 2);
      z = h.z + 1 + rng.next() * (h.d - 2);
    } else for (let n = 0; n < 14; n++) {
      // Near the flag, but not in sight of anybody, or at least as far from them as can be.
      const a = rng.next() * Math.PI * 2, r = rng.range(3, 9), tx = Math.floor(FLAGS[at].x + Math.cos(a) * r) + 0.5, tz = Math.floor(FLAGS[at].z + Math.sin(a) * r) + 0.5;
      if (g.over(tx, tz) !== 0) continue;
      let worth = rng.next();
      for (const o of s.people) {
        if (o.hp <= 0) continue;
        const d = Math.hypot(o.x - tx, o.z - tz);
        if (o.team === p.team) { if (d < 0.7) worth -= 2; } else if (d < 26) worth -= (g.clear(o.x, 1, o.z, tx, 1, tz) ? 6 : 1) * (1 - d / 26);
      }
      if (worth > best) { best = worth; x = tx; z = tz; }
    }
    if (!x) return;
    const ammo = (id: GunId): Ammo => ({ mag: GUNS[id].mag, spare: GUNS[id].spare * 2, alt: p.ammo[id]?.alt });
    Object.assign(p, {
      kit, x, z, y: 0, vx: 0, vz: 0, vy: 0, yaw: at < 0 ? (p.team ? -Math.PI / 2 : Math.PI / 2) : Math.atan2(60 - x, -(42 - z)), pitch: 0, hp: BODY.hp, gear: kit.gear, armor: kit.gear === 'armor' || kit.gear === 'helmet' ? 100 : 0,
      safe: RULES.safe, bag: CARRY[kit.toss], ammo: { [kit.main]: ammo(kit.main), [kit.pistol]: ammo(kit.pistol) }, hand: kit.main,
      cd: 0.3, reload: 0, heat: 0, kick: 0, load: 0, burst: 0, white: 0, slow: 0, duck: false, zoom: false, ground: true, run: false, calm: 0, stock: 0, work: 0, step: 0, held: false, right: false,
    } satisfies Partial<Person>);
    // The very first time costs nothing.
    if (p.deaths) this.lose(p.team, 1);
    this.events.push({ t: 'back', id: p.id });
  }

  // ---- walking ----------------------------------------------------------------------------------

  private take(p: Person, gun: GunId): void {
    if (p.hand === gun) return;
    p.hand = gun;
    p.cd = Math.max(p.cd, 0.35);
    p.reload = p.load = p.heat = p.burst = 0;
    p.zoom = false;
    this.events.push({ t: 'take', id: p.id });
  }

  private move(p: Person, i: Input): void {
    const { s, ground: g } = this;
    p.yaw = Math.atan2(Math.sin(i.yaw), Math.cos(i.yaw));
    p.pitch = Math.max(-1.5, Math.min(1.5, i.pitch));
    if (i.slot) { const gun = [p.kit.main, p.kit.pistol, 'hammer' as const, p.kit.toss][i.slot - 1]; if (this.has(p, gun)) this.take(p, gun); }
    p.safe = Math.max(0, p.safe - DT);
    p.white = Math.max(0, p.white - DT);
    p.duck = !!i.duck;
    p.slow = Math.max(0, p.slow - DT);
    const len = Math.hypot(i.mx, i.mz), ahead = i.mx * Math.sin(p.yaw) - i.mz * Math.cos(p.yaw);
    // One runs only forwards, and puts the weapon down for it.
    p.run = !!i.run && !p.duck && len > 0.5 && ahead > 0.5 * len && p.load <= 0 && p.burst <= 0;
    if (p.run) p.cd = Math.max(p.cd, RUN.ready);
    p.zoom = !!i.zoom && !!GUNS[p.hand].zoom && p.reload <= 0 && !p.run;
    let v = p.work > 0 || !len ? 0 : BODY.speed * GUNS[p.hand].pace * Math.min(1, len) * (p.duck ? BODY.duck : p.run ? RUN.pace : 1) * (p.slow > 0 ? LAG.pace : 1) * (p.zoom ? 0.5 : 1) * (p.gear === 'helmet' ? HEAVY : 1);
    const gain = Math.min(1, DT * (p.ground ? (v ? 11 : 15) : 2.5));
    p.vx += ((len ? i.mx / len : 0) * v - p.vx) * gain;
    p.vz += ((len ? i.mz / len : 0) * v - p.vz) * gain;
    p.x += p.vx * DT;
    p.z += p.vz * DT;
    if (i.jump && p.ground && p.work <= 0) { p.vy = BODY.jump; p.ground = false; this.events.push({ t: 'jump', id: p.id }); }
    for (const o of s.people) {
      const dx = p.x - o.x, dz = p.z - o.z, gap = BODY.r * 2;
      if (dx > gap || dx < -gap || dz > gap || dz < -gap || o === p || o.hp <= 0 || Math.abs(o.y - p.y) > 1) continue;
      const d = Math.hypot(dx, dz);
      if (d < gap && d > 1e-4) { const k = ((gap - d) / d) * (o.team === p.team ? 0.12 : 0.5); p.x += dx * k; p.z += dz * k; }
    }
    g.push(p, BODY.r, p.y);
    const floor = g.floor(p.x, p.z, BODY.r, p.y);
    if (p.y > floor || p.vy > 0) { p.vy -= BODY.gravity * DT; p.y += p.vy * DT; p.ground = false; }
    if (p.y <= floor) { p.y = floor; p.vy = 0; p.ground = true; }
    v = Math.hypot(p.vx, p.vz);
    if (p.ground && v > BODY.speed * 0.62) { p.step += v * DT; if (p.step > 1.15) { p.step = 0; this.events.push({ t: 'step', id: p.id }); } }
    p.heat = Math.max(0, p.heat - DT * (0.02 + p.heat * 3.2));
    p.kick = Math.max(0, p.kick - DT * (0.06 + p.kick * 4));
    p.cd = Math.max(0, p.cd - DT);
    this.supply(p);
    if (inside(HOME[1 - p.team], p.x, p.z) && s.tick % (HZ / 2) === 0) this.hurt(p, RULES.alien / 2, -1, 'alien', false);
  }

  /** Strength comes back by itself after a while, ammunition only at places of one's own. */
  private supply(p: Person): void {
    p.calm += DT;
    if (p.calm > RULES.rest && p.hp < BODY.hp && this.s.tick % Math.round(HZ / RULES.heal) === 0) p.hp++;
    if ((this.s.tick + p.id) % Math.round(HZ * RULES.ammo) === 0 && this.atHome(p)) for (const id of [p.kit.main, p.kit.pistol]) { const a = p.ammo[id]; if (a) a.spare = Math.min(GUNS[id].spare * 2, a.spare + GUNS[id].mag); }
    if (p.bag >= CARRY[p.kit.toss] || !this.atHome(p)) p.stock = 0;
    else if ((p.stock += DT) >= RULES.toss) { p.stock = 0; p.bag++; }
  }
  /** Whether somebody is where the own team hands things out. */
  atHome(p: Person): boolean { const n = flagAt(p.x, p.z, RULES.reach); return n >= 0 ? this.s.posts[n].team === p.team : inside(HOME[p.team], p.x, p.z); }

  // ---- shooting ---------------------------------------------------------------------------------

  private act(p: Person, i: Input): void {
    this.liftPin(p, i);
    const gun = GUNS[p.hand], a = p.ammo[p.hand];
    if (p.reload > 0 && a) {
      p.reload -= DT;
      if (p.reload <= 0) { p.reload = 0; const n = Math.min(gun.mag - a.mag, a.spare); a.mag += n; a.spare -= n; }
    } else if (a && a.spare > 0 && (p.cd <= 0 || p.run) && ((i.reload && a.mag < gun.mag) || a.mag === 0)) {
      p.reload = gun.reload;
      p.burst = p.load = 0;
      this.events.push({ t: 'reload', id: p.id });
    }
    const press = !!i.fire && !p.held, right = !!i.zoom && !p.right;
    if (gun.alt && right && a && p.reload <= 0 && p.cd <= 0) { a.alt = !a.alt; p.cd = gun.alt === 'quiet' ? 0.9 : 0.15; this.events.push({ t: 'switch', id: p.id, on: a.alt }); }
    const ready = p.cd <= 0 && p.reload <= 0 && p.work <= 0;
    if (gun.charge) {
      if (p.load > 0 || (press && ready && a!.mag > 0)) {
        if (!p.load) this.events.push({ t: 'load', id: p.id });
        p.load = ready ? p.load + DT / gun.charge : 0;
        if (p.load >= 1) { p.load = 0; this.shoot(p); }
      }
    } else if (p.burst > 0) {
      if (ready && a!.mag > 0) { this.shoot(p); p.burst--; p.cd = p.burst ? BURST.cd : BURST.rest; } else if (ready) p.burst = 0;
    } else if (ready && p.hand === 'pinMine') { if (press) this.throwPin(p); }
    else if (ready && isToss(p.hand)) { if (press || right) this.toss(p, press); }
    else if (ready && (gun.auto ? i.fire : press)) {
      if (p.hand === 'hammer') this.swing(p);
      else if (gun.alt === 'burst' && a!.alt && a!.mag > 0) p.burst = Math.min(BURST.shots, a!.mag);
      else if (a!.mag > 0) this.shoot(p);
      else if (press) this.events.push({ t: 'dry', id: p.id });
    }
    p.held = !!i.fire;
    p.right = !!i.zoom;
  }

  /** The pin of the others that somebody with the tool could lift. */
  pinNear(p: Person): Pin | undefined { return p.gear === 'tool' ? this.s.pins.find((q) => this.s.people[q.by].team !== p.team && Math.hypot(q.x - p.x, q.z - p.z) < TOOL.near) : undefined; }
  private liftPin(p: Person, i: Input): void {
    const q = i.use && p.ground ? this.pinNear(p) : undefined;
    if (!q) { p.work = 0; return; }
    p.work += DT;
    if (p.work < TOOL.secs) return;
    p.work = 0;
    this.s.pins.splice(this.s.pins.indexOf(q), 1);
    this.events.push({ t: 'lift', id: p.id });
  }

  /** Error of the next shot in radians. */
  error(p: Person): number {
    const g = GUNS[p.hand], run = Math.min(1, Math.hypot(p.vx, p.vz) / BODY.speed);
    return g.spread * (p.duck ? 0.75 : 1) * (p.zoom && !g.blind ? 0.7 : 1) * (this.quiet(p) && !g.quiet ? QUIET.spread : 1) + (g.blind && !p.zoom ? g.blind : 0) + g.run * run * run + (p.ground ? 0 : 0.08) + p.heat;
  }

  private shoot(p: Person): void {
    const gun = p.hand, g = GUNS[gun], power = g.dmg * (g.alt === 'quiet' && p.ammo[gun]!.alt ? QUIET.dmg : 1);
    p.ammo[gun]!.mag--;
    p.cd = g.cd;
    p.safe = 0;
    const err = this.error(p), y = this.eye(p), ends: [number, number, number, boolean][] = [];
    // Pellets that hit the same body add up to one hit.
    const hurt = new Map<Person, { dmg: number; head: boolean }>();
    for (let n = 0; n < (g.pellets ?? 1); n++) {
      const a = this.rng.next() * Math.PI * 2, r = Math.sqrt(this.rng.next()) * err, yaw = p.yaw + Math.cos(a) * r, pitch = p.pitch + p.kick + Math.sin(a) * r;
      const dx = Math.sin(yaw) * Math.cos(pitch), dy = Math.sin(pitch), dz = -Math.cos(yaw) * Math.cos(pitch);
      // What pierces goes through low things and people, not through walls.
      let far = this.ground.cast(p.x, y, p.z, dx, dy, dz, 90, g.pierce ? 2.2 : 0);
      const met = this.met(p, y, dx, dy, dz, far);
      if (!g.pierce && met.length) { met.length = 1; far = met[0].d; }
      for (const m of met) {
        const dmg = power * (m.head ? g.head : 1) * (m.d < g.far ? 1 : Math.max(0.5, 1 - 0.5 * (m.d / g.far - 1))), h = hurt.get(m.p) ?? { dmg: 0, head: false };
        hurt.set(m.p, { dmg: h.dmg + dmg, head: h.head || m.head });
      }
      ends.push([p.x + dx * far, y + dy * far, p.z + dz * far, met.length > 0]);
    }
    p.heat += g.heat;
    p.kick += g.kick;
    this.events.push({ t: 'shot', id: p.id, gun, x: p.x, y, z: p.z, ends });
    for (const [o, h] of hurt) { if (g.lags) o.slow = LAG.secs; this.hurt(o, h.dmg, p.id, gun, h.head); }
  }

  /** Enemies that a ray meets, near ones first. Shots pass through one's own team. */
  private met(p: Person, y: number, dx: number, dy: number, dz: number, far: number): { p: Person; d: number; head: boolean }[] {
    const out: { p: Person; d: number; head: boolean }[] = [], flat = Math.hypot(dx, dz);
    if (flat < 1e-4) return out;
    for (const o of this.s.people) {
      if (o.hp <= 0 || o.team === p.team) continue;
      const ox = o.x - p.x, oz = o.z - p.z, off = Math.abs(ox * dz - oz * dx) / flat;
      if (off > BODY.wide) continue;
      const along = (ox * dx + oz * dz) / flat;
      if (along < 0) continue;
      const d = along / flat, h = y + dy * d - o.y, top = o.duck ? BODY.topLow : BODY.top, neck = o.duck ? BODY.neckLow : BODY.neck;
      if (d > far + 0.05 || h < 0 || h > top || (h > neck && off > BODY.headWide)) continue;
      out.push({ p: o, d, head: h > neck });
    }
    return out.sort((a, b) => a.d - b.d);
  }

  private swing(p: Person): void {
    p.cd = GUNS.hammer.cd;
    p.safe = 0;
    const y = this.eye(p) - 0.3;
    this.events.push({ t: 'shot', id: p.id, gun: 'hammer', x: p.x, y, z: p.z, ends: [] });
    for (const o of this.s.people) {
      if (o.hp <= 0 || o.team === p.team || Math.abs(o.y - p.y) > 1.2) continue;
      const dx = o.x - p.x, dz = o.z - p.z, d = Math.hypot(dx, dz) || 1e-4;
      if (d > HAMMER.reach || (dx * Math.sin(p.yaw) - dz * Math.cos(p.yaw)) / d < Math.cos(HAMMER.arc) || !this.ground.clear(p.x, y, p.z, o.x, o.y + 0.7, o.z)) continue;
      // From behind it takes one blow.
      const back = (dx * Math.sin(o.yaw) - dz * Math.cos(o.yaw)) / d > 0.6;
      o.vx += (dx / d) * HAMMER.push;
      o.vz += (dz / d) * HAMMER.push;
      this.hurt(o, GUNS.hammer.dmg * (back ? 2.7 : 1), p.id, 'hammer', false);
    }
  }

  // ---- things that are thrown -------------------------------------------------------------------

  private spend(p: Person): void { p.cd = GUNS[p.hand].cd; p.safe = 0; if (--p.bag <= 0) this.take(p, p.kit.main); }

  private throwPin(p: Person): void {
    const { s, ground: g } = this, dx = Math.sin(p.yaw), dz = -Math.cos(p.yaw);
    const down = p.pitch < -0.2 ? this.eye(p) / Math.tan(-p.pitch) : PIN.throw;
    const d = Math.max(0.2, Math.min(PIN.throw, down, g.cast(p.x, 0.5, p.z, dx, 0, dz, PIN.throw) - 0.25)), x = p.x + dx * d, z = p.z + dz * d;
    const own = s.pins.filter((q) => q.by === p.id);
    if (own.length >= PINS) s.pins.splice(s.pins.indexOf(own[0]), 1);
    s.pins.push({ id: s.nextId++, by: p.id, x, z, y: Math.min(3, g.over(x, z)), arm: PIN.arm });
    this.events.push({ t: 'shot', id: p.id, gun: 'pinMine', x: p.x, y: 0.5, z: p.z, ends: [] });
    this.spend(p);
  }
  private toss(p: Person, far: boolean): void {
    const what = p.hand as TossId, v = far ? FLY.full : FLY.short, up = lift(p.pitch), y = this.eye(p);
    const dx = Math.sin(p.yaw), dz = -Math.cos(p.yaw), ahead = Math.max(0, Math.min(0.35, this.ground.cast(p.x, y, p.z, dx, 0, dz, 0.6) - 0.15));
    this.s.flying.push({ id: this.s.nextId++, by: p.id, what, x: p.x + dx * ahead, y, z: p.z + dz * ahead, vx: dx * Math.cos(up) * v + p.vx * 0.4, vy: Math.sin(up) * v, vz: dz * Math.cos(up) * v + p.vz * 0.4, t: FLY.fuse });
    this.events.push({ t: 'shot', id: p.id, gun: what, x: p.x, y, z: p.z, ends: [] });
    this.spend(p);
  }

  /** What was thrown flies, bounces off walls and the ground, and goes off. */
  private fly(): void {
    const { s, ground: g } = this;
    for (const c of s.clouds) c.t -= DT;
    s.clouds = s.clouds.filter((c) => c.t > 0);
    for (const q of [...s.flying]) {
      q.t -= DT;
      q.vy -= FLY.gravity * DT;
      let knock = false;
      if (g.over(q.x + q.vx * DT, q.z) > q.y) { q.vx *= -FLY.bounce; q.vz *= 0.8; knock = true; } else q.x += q.vx * DT;
      if (g.over(q.x, q.z + q.vz * DT) > q.y) { q.vz *= -FLY.bounce; q.vx *= 0.8; knock = true; } else q.z += q.vz * DT;
      q.y += q.vy * DT;
      const floor = g.over(q.x, q.z) + 0.1;
      if (q.y <= floor) {
        q.y = floor;
        if (q.vy < -1.2) { q.vy *= -FLY.bounce; q.vx *= FLY.rub; q.vz *= FLY.rub; knock = true; } else { q.vy = 0; q.vx *= 0.9; q.vz *= 0.9; }
      }
      if (knock) this.events.push({ t: 'bounce', x: q.x, y: q.y, z: q.z });
      // Smoke waits until it lies still.
      if (q.t > 0 || (q.what === 'mosaic' && q.t > -1.5 && Math.hypot(q.vx, q.vy, q.vz) > 0.8)) continue;
      s.flying.splice(s.flying.indexOf(q), 1);
      if (q.what === 'mosaic') { s.clouds.push({ id: q.id, x: q.x, z: q.z, t: SMOKE.secs }); this.events.push({ t: 'smoke', x: q.x, y: q.y, z: q.z }); }
      else if (q.what === 'whitePage') this.white(q);
      else this.blast(q.x, q.y + 0.3, q.z, BLAST.r, q.by, 'errorNade', (k) => 1 - k ** 1.4, true);
    }
  }
  /** Hurts whoever is near and not behind something. `self` is whether the thrower gets it too; nobody else of the team does. */
  private blast(x: number, y: number, z: number, r: number, by: number, gun: GunId, power: (share: number) => number, self: boolean): void {
    this.events.push({ t: 'boom', x, y, z });
    const { team } = this.s.people[by];
    for (const o of this.s.people) {
      const d = Math.hypot(o.x - x, o.z - z);
      if (o.hp <= 0 || d > r || (o.team === team && !(self && o.id === by)) || !this.ground.clear(x, y, z, o.x, o.y + 0.7, o.z)) continue;
      this.hurt(o, GUNS[gun].dmg * power(d / r), by, gun, false);
    }
  }
  private white(q: Flying): void {
    const { s } = this, { team } = s.people[q.by];
    this.events.push({ t: 'white', x: q.x, y: q.y, z: q.z });
    for (const o of s.people) {
      const dx = q.x - o.x, dz = q.z - o.z, d = Math.hypot(dx, dz);
      if (o.hp <= 0 || (o.team === team && o.id !== q.by) || d > WHITE.r || !this.ground.clear(o.x, this.eye(o), o.z, q.x, q.y + 0.25, q.z)) continue;
      const looks = d < 0.6 || (dx * Math.sin(o.yaw) - dz * Math.cos(o.yaw)) / d > 0.45;
      o.white = Math.max(o.white, (looks ? WHITE.secs : WHITE.away) * (1 - 0.65 * (d / WHITE.r)) * (o.gear === 'night' ? NIGHT.white : 1));
    }
  }
  private pins(): void {
    const { s } = this;
    for (const q of [...s.pins]) {
      q.arm -= DT;
      const { team } = s.people[q.by];
      // Whoever has the tool out sees it and steps around it.
      if (q.arm > 0 || !s.people.some((o) => o.hp > 0 && o.team !== team && o.gear !== 'tool' && Math.hypot(o.x - q.x, o.z - q.z) < PIN.near && Math.abs(o.y - q.y) < 0.6)) continue;
      s.pins.splice(s.pins.indexOf(q), 1);
      this.blast(q.x, q.y + 0.4, q.z, PIN.blast, q.by, 'pinMine', (k) => 1 - 0.7 * k, false);
    }
  }

  private hurt(o: Person, dmg: number, by: number, gun: GunId | 'alien', head: boolean): void {
    if (o.hp <= 0 || o.safe > 0) return;
    if (o.armor > 0 && gun !== 'alien' && (!head || o.gear === 'helmet')) {
      const off = Math.min(o.armor, dmg * ARMOR.takes * (1 - GUNS[gun].bite));
      o.armor = Math.round(o.armor - off);
      dmg -= off;
    }
    dmg = Math.min(o.hp, Math.max(1, Math.round(dmg)));
    o.hp -= dmg;
    o.calm = 0;
    this.events.push({ t: 'hit', id: o.id, by, dmg, head });
    if (o.hp > 0) return;
    o.deaths++;
    o.work = 0;
    o.back = RULES.back;
    if (by >= 0 && by !== o.id) this.s.people[by].kills++;
    this.events.push({ t: 'kill', id: o.id, by, gun, head });
  }
}
