// The rules of "占线": five points, the traffic of two teams, coming back, and guns. No drawing, no
// page and no clock. Everybody, the computer's players too, acts only through an Input, and the
// state is plain data, so that one machine can run it for several players later.
//
// Shooting, throwing and hurting follow the unpacking's rules with its numbers. Once that game is
// merged, both are to share one piece of code for it.
import { Rng } from '../../../shared/engine';
import { ARMOR, ASSIST, Arm, BODY, BURST, BURSTS, CAR, CARRY, CHIPS, DOWN, DRIVE, DT, FALL, FITS, FLY, GUNS, Gear, GunId, HAMMER, HEAVY, HZ, ITEM, ITEMS, JOB, KIT, Kit, LAG, Length, NIGHT, PIN, PINS, POINTS, QUIET, RULES, RUN, SMOKE, SQUAD, TOOL, TOW, TRAFFIC, Team, TossId, WHITE, dents, fits, isToss, spareOf } from './data';
import { Car, Cars } from './cars';
import { Items } from './items';
import { FLOOR, HOME, W, H, World, inside } from './world';

export interface Input {
  /** Where to walk, as a direction on the map with length 0 to 1. */
  mx: number; mz: number;
  /** 0 looks up the map, a quarter turn looks right. Pitch goes up from level. */
  yaw: number; pitch: number;
  fire?: boolean; use?: boolean; reload?: boolean; jump?: boolean; duck?: boolean; run?: boolean;
  /** The right button: looks through a scope, switches what the gun can switch, or throws short. */
  zoom?: boolean;
  /** 5 is the launcher. In a car, the seat. */
  slot?: number;
  /** What the own job has for itself. */
  item?: boolean;
  /** Takes the pack next to one, in place of all that one has. */
  pick?: boolean;
  /** Gets into the car next to one, or out of it. */
  enter?: boolean;
  /** For whoever drives: ahead and to the right, seen from the car. Without it, `mx` and `mz` say where to go. */
  drive?: { go: number; turn: number };
  /** Up and down, for a helicopter. */
  up?: number;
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
  bag: number; ammo: Partial<Record<Arm, Ammo>>; hand: Arm;
  cd: number; reload: number; heat: number; kick: number; load: number;
  held: boolean; right: boolean; burst: number; white: number;
  slow: number; duck: boolean; zoom: boolean; ground: boolean; run: boolean;
  /** Seconds since the last hit, and since the last thing was handed out. */
  calm: number; stock: number;
  /** Seconds in which somebody who is down can still be helped up. */
  down: number;
  /** Whom one drags along, and by whom one is dragged, or -1. */
  tow: number; towed: number;
  /** How many of what the job has for itself are left, seconds until the next can be used, and whether the key is still down. */
  item: number; cool: number; busy: boolean;
  /** Seconds that the boost still lasts, and seconds spent on a cover. */
  rush: number; build: number;
  /** Looks through the glass, for how long at whom (a person, or -2 minus a car), and for how much longer all of the others know of this one. */
  glass: boolean; eyed: number; eyeT: number; marked: number;
  /** Seconds spent lifting a pin. */
  work: number;
  step: number;
  kills: number; deaths: number;
  /** Hurt somebody whom another one then brought down, and all that one was given for what one did. */
  assists: number; score: number;
  /** Who hurt this one, how much and when, and who made them known to the others last. */
  hits: [by: number, dmg: number, tick: number][]; spotter: number;
  /** Points taken together with others. */
  taken: number;
  /** The car one sits in and the seat, or -1. */
  car: number; seat: number;
  /** Cars broken. */
  cars: number;
  /** Comes down slowly. `cut` is whether that was given up, and `top` from where on somebody really falls. */
  chute: boolean; cut: boolean; top: number;
}
/** `own` goes from -1, red's, over 0 to 1, blue's. `team` is whose it is, null as long as it is nobody's. */
export interface Post { own: number; team: Team | null; here: [number, number] }
export interface Pin { id: number; by: number; x: number; z: number; y: number; arm: number }
export interface Flying { id: number; by: number; what: TossId; x: number; y: number; z: number; vx: number; vy: number; vz: number; t: number }
/** Somebody's box to take things from. `left` is what is still in it. */
export interface Box { id: number; by: number; team: Team; x: number; y: number; z: number; left: number }
/** All that somebody had who went down there, for `t` more seconds. */
export interface Pack { id: number; by: number; x: number; y: number; z: number; t: number; kit: Kit; ammo: Person['ammo']; bag: number; item: number; armor: number }
/** What somebody built, and which piece of the ground it is. */
export interface Cover { by: number; piece: number }
export interface Cloud { id: number; x: number; y: number; z: number; t: number }
/** A rocket, a shell or a bomb on its way. */
export interface Shell { id: number; by: number; gun: Arm; x: number; y: number; z: number; vx: number; vy: number; vz: number; t: number }

export type Event =
  | { t: 'shot'; id: number; gun: Arm; x: number; y: number; z: number; ends: [x: number, y: number, z: number, hit: boolean][] }
  | { t: 'load' | 'reload' | 'dry' | 'step' | 'jump' | 'take' | 'back' | 'lift' | 'mend' | 'chute' | 'cut' | 'got' | 'boost' | 'cannot' | 'box' | 'built' | 'pick' | 'charge'; id: number }
  /** Somebody is given points, and what for. `who` is whom it was about, or -1. */
  | { t: 'score'; id: number; n: number; why: keyof typeof POINTS; who: number }
  /** Somebody gets hold of a team-mate who is down. */
  | { t: 'tow'; id: number; who: number }
  /** Somebody was helped up by a medic, or became known to all of the others. */
  | { t: 'up'; id: number; by: number }
  | { t: 'marked'; id: number; by: number; car: boolean }
  | { t: 'hit'; id: number; by: number; dmg: number; head: boolean }
  | { t: 'kill'; id: number; by: number; gun: Arm | 'alien'; head: boolean }
  | { t: 'white' | 'smoke' | 'bounce'; x: number; y: number; z: number }
  | { t: 'boom'; x: number; y: number; z: number; r: number }
  | { t: 'enter' | 'leave' | 'deployed'; id: number; car: number }
  /** With how much. */
  | { t: 'loaded' | 'unloaded'; id: number; car: number; n: number }
  /** A bullet that does nothing to the car it hits. */
  | { t: 'scratch'; car: number; by: number }
  | { t: 'dent'; car: number; by: number; dmg: number }
  | { t: 'burst'; car: number; by: number; gun: Arm; x: number; y: number; z: number }
  | { t: 'gone'; car: number }
  /** A wall, something that lay around, or the upper floors of a house. */
  | { t: 'break'; x: number; y: number; z: number; what: string; size: number }
  | { t: 'switch'; id: number; on: boolean }
  /** A point became somebody's, or was lost by them. */
  | { t: 'taken' | 'lost'; at: number; team: Team }
  | { t: 'over'; team: Team };

export interface State {
  over: Team | null;
  tick: number;
  traffic: [number, number];
  posts: Post[];
  people: Person[]; cars: Car[]; shells: Shell[]; pins: Pin[]; flying: Flying[]; clouds: Cloud[]; boxes: Box[]; packs: Pack[]; covers: Cover[];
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
  readonly ground: World;
  readonly cars: Cars;
  readonly items: Items;
  events: Event[] = [];
  readonly full: number;

  /** `hero` is what the first one of the blue team plays, the rest is drawn by lot. Without `vehicles` there are only the base and the trucks. */
  constructor(seed: number, readonly size = 32, length: Length = 'middle', hero = 0, heroes = 36, readonly vehicles = true, private rng = new Rng(seed)) {
    this.full = TRAFFIC[length];
    this.ground = new World(seed);
    // Within a team nobody looks like another, as long as there are enough to go around.
    const lots = [0, 1].map((t) => { const all = this.rng.shuffle(Array.from({ length: heroes }, (_, i) => i)); if (!t) { all.splice(all.indexOf(hero), 1); all.unshift(hero); } return all; });
    const people = Array.from({ length: size * 2 }, (_, id): Person => {
      const team: Team = id < size ? 0 : 1, n = id % size;
      return {
        id, team, squad: Math.floor(n / SQUAD), hero: lots[team][n % heroes], kit: KIT,
        x: 0, z: 0, y: 0, vx: 0, vz: 0, vy: 0, yaw: 0, pitch: 0, hp: 0, armor: 0, gear: KIT.gear, back: 0, safe: 0,
        bag: 0, ammo: {}, hand: KIT.pistol, cd: 0, reload: 0, heat: 0, kick: 0, load: 0, held: false, right: false, burst: 0, white: 0,
        slow: 0, duck: false, zoom: false, ground: true, run: false, calm: 0, stock: 0, down: 0, tow: -1, towed: -1, item: 0, cool: 0, busy: false, rush: 0, build: 0, glass: false, eyed: -1, eyeT: 0, marked: 0, work: 0, step: 0, kills: 0, deaths: 0, assists: 0, score: 0, hits: [], spotter: -1, taken: 0, car: -1, seat: 0, cars: 0, chute: false, cut: false, top: 0,
      };
    });
    this.s = { over: null, tick: 0, traffic: [this.full, this.full], posts: this.ground.flags.map(() => ({ own: 0, team: null, here: [0, 0] })), people, cars: [], shells: [], pins: [], flying: [], clouds: [], boxes: [], packs: [], covers: [], nextId: 1 };
    this.cars = new Cars(this);
    this.items = new Items(this);
  }

  /** All that goes on, as plain data, and going on from there. */
  keep() { return { s: this.s, rng: this.rng.state, blame: this.blame, ground: this.ground.keep() }; }
  adopt(o: ReturnType<Sim['keep']>): void { this.s = o.s; this.rng.state = o.rng; this.blame = o.blame; this.ground.take(o.ground); }

  eye(p: Person): number { return p.y + (p.duck ? BODY.eyeLow : BODY.eye); }
  /** Which point somebody stands in, or -1. Nobody takes one from the air. */
  flagAt(p: { x: number; y: number; z: number }): number { return this.ground.flags.findIndex((f) => Math.hypot(f.x - p.x, f.z - p.z) <= RULES.reach && Math.abs(p.y - this.ground.ground(f.x, f.z)) < 6); }
  has(p: Person, g: Arm): boolean { return g === 'hammer' || (g === 'rocket' && p.kit.job === 'engineer') || g === p.kit.main || g === p.kit.pistol || (g === p.kit.toss && p.bag > 0); }
  quiet(p: Person): boolean { const g = GUNS[p.hand]; return !!g.quiet || (g.alt === 'quiet' && !!p.ammo[p.hand]?.alt); }
  /** Whether a cloud lies between two places. Its rim is thin, and next to each other people still see. */
  smoked(x: number, z: number, x2: number, z2: number, y = 0, y2 = 0): boolean {
    if (!this.s.clouds.length) return false;
    const dx = x2 - x, dz = z2 - z, d = Math.hypot(dx, dz);
    if (d < 1.3) return false;
    for (const c of this.s.clouds) {
      if (Math.min(y, y2) > c.y + 2.6) continue;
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
    this.ground.walk.work(2500);
    this.ground.drive.work(1500);
    // Those who come first in the list must not always shoot first.
    const order = s.tick % 2 ? s.people : [...s.people].reverse();
    for (const p of order) {
      const i = inputs[p.id] ?? idle(p.yaw);
      if (p.hp > 0) this.move(p, i); else { p.back = Math.max(0, p.back - DT); p.down = Math.max(0, p.down - DT); if (i.back && p.back <= 0) this.comeBack(p, i.back.at, i.back.kit); }
    }
    for (const p of order) if (p.hp > 0) this.act(p, inputs[p.id] ?? idle(p.yaw));
    this.cars.step(inputs);
    this.help();
    this.items.step();
    this.pins();
    this.fly();
    this.shells();
    this.rubble();
    this.points();
  }
  /** Tells what broke, and brings down whoever stood in a house that fell. */
  private rubble(): void {
    const { ground: g, s } = this;
    for (const b of g.broken) this.events.push({ t: 'break', ...b });
    g.broken = [];
    for (const { house: h, from } of g.fell.splice(0)) for (const p of s.people) if (p.hp > 0 && p.car < 0 && p.x > h.x && p.z > h.z && p.x < h.x + h.w && p.z < h.z + h.d && p.y > h.base + from * FLOOR - 0.6) { p.cut = true; this.hurt(p, 55, this.blame, 'rubble', false); }
  }
  /** Who broke something last. What falls then is on them. */
  private blame = -1;

  // ---- the points and the traffic ---------------------------------------------------------------

  private points(): void {
    const { s } = this, had: [number, number] = [0, 0], at = s.people.map((p) => (p.hp > 0 ? this.flagAt(p) : -1));
    for (const [n, q] of s.posts.entries()) {
      q.here = [0, 0];
      for (const p of s.people) if (p.hp > 0 && at[p.id] === n) q.here[p.team]++;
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
        for (const p of s.people) if (p.team === won && at[p.id] === n) { p.taken++; this.give(p.id, 'take'); }
      }
      if (q.team !== null) had[q.team]++;
    }
    const lead = had[0] - had[1];
    if (lead) this.lose(lead > 0 ? 1 : 0, RULES.bleed * Math.abs(lead) * DT);
    // Both at once cannot be: the one that has more left wins, and blue if there is no difference.
    if (s.traffic[0] <= 0 || s.traffic[1] <= 0) { s.over = s.traffic[0] >= s.traffic[1] ? 0 : 1; this.events.push({ t: 'over', team: s.over }); }
  }
  /** Points for what somebody did. */
  give(id: number, why: keyof typeof POINTS, times = 1, who = -1): void {
    const n = Math.round(POINTS[why] * times);
    if (id < 0 || !n) return;
    this.s.people[id].score += n;
    this.events.push({ t: 'score', id, n, why, who });
  }
  /** Somebody gives up and goes down, to come back elsewhere or with other weapons. */
  quit(id: number): void { const p = this.s.people[id]; if (p.hp > 0) { if (p.car >= 0) { this.s.cars[p.car].seats[p.seat] = -1; p.car = -1; } p.hp = 0; p.deaths++; p.back = RULES.back; p.down = 0; } }
  private lose(team: Team, n: number): void { this.s.traffic[team] = Math.max(0, this.s.traffic[team] - n); }

  /** Whether somebody of that team can come back there: at the start, or at a point of their own that nobody attacks. */
  open(team: Team, at: number): boolean { return at < 0 || (this.s.posts[at]?.team === team && !this.s.posts[at].here[1 - team]); }

  private comeBack(p: Person, at: number, kit = p.kit): void {
    if (!this.open(p.team, at)) return;
    const { ground: g, rng, s } = this;
    let x = 0, z = 0, best = -Infinity;
    if (at < 0) {
      const h = HOME[p.team];
      x = h.x + (p.team ? 4.5 : 5.5) + rng.next() * 8;
      z = h.z + 12 + rng.next() * (h.d - 24);
    } else for (let n = 0; n < 14; n++) {
      // Near the flag, but not in sight of anybody, or at least as far from them as can be.
      const a = rng.next() * Math.PI * 2, r = rng.range(3, 10), tx = Math.floor(g.flags[at].x + Math.cos(a) * r) + 0.5, tz = Math.floor(g.flags[at].z + Math.sin(a) * r) + 0.5;
      if (g.walk.over(tx, tz) !== 0 || s.cars.some((c) => c.hp > 0 && Math.hypot(c.x - tx, c.z - tz) < 3)) continue;
      const y = g.ground(tx, tz) + 1;
      let worth = rng.next();
      for (const o of s.people) {
        if (o.hp <= 0) continue;
        const d = Math.hypot(o.x - tx, o.z - tz);
        if (o.team === p.team) { if (d < 0.7) worth -= 2; } else if (d < 26) worth -= (g.clear(o.x, this.eye(o), o.z, tx, y, tz) ? 6 : 1) * (1 - d / 26);
      }
      if (worth > best) { best = worth; x = tx; z = tz; }
    }
    if (!x) return;
    const ammo = (id: Arm): Ammo => ({ mag: GUNS[id].mag, spare: spareOf(id), alt: p.ammo[id]?.alt });
    Object.assign(p, {
      kit, x, z, y: g.floor(x, z, BODY.r, g.ground(x, z) + 0.3), vx: 0, vz: 0, vy: 0, yaw: at < 0 ? (p.team ? -Math.PI / 2 : Math.PI / 2) : Math.atan2(W / 2 - x, -(H / 2 - z)), pitch: 0, hp: BODY.hp, gear: kit.gear, armor: kit.gear === 'armor' || kit.gear === 'helmet' ? 100 : 0,
      safe: RULES.safe, bag: kit.job === 'assault' ? CARRY : 0, ammo: { [kit.main]: ammo(kit.main), [kit.pistol]: ammo(kit.pistol), ...(kit.job === 'engineer' ? { rocket: ammo('rocket') } : {}) }, hand: kit.main,
      cd: 0.3, reload: 0, heat: 0, kick: 0, load: 0, burst: 0, white: 0, slow: 0, duck: false, zoom: false, ground: true, run: false, calm: 0, stock: 0, down: 0, tow: -1, towed: -1, item: ITEM[ITEMS[kit.job]].n, cool: 0, busy: true, rush: 0, build: 0, glass: false, eyed: -1, eyeT: 0, marked: 0, hits: [], work: 0, step: 0, held: false, right: false, car: -1, chute: false, cut: false, top: 0,
    } satisfies Partial<Person>);
    // The very first time costs nothing.
    if (p.deaths) this.lose(p.team, 1);
    this.events.push({ t: 'back', id: p.id });
  }

  // ---- walking ----------------------------------------------------------------------------------

  private take(p: Person, gun: Arm): void {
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
    if (p.tow >= 0 || i.use) this.items.drag(p, i);
    if (p.car >= 0) {
      if (i.enter) this.cars.leave(p); else if (i.slot) this.cars.change(p, i.slot - 1);
      if (p.car < 0) return;
      // In the open one may still hide behind what the car has.
      p.zoom = !!i.zoom && !!GUNS[p.hand].zoom && p.reload <= 0 && !this.cars.mount(p);
      p.duck = p.run = p.glass = false;
      p.build = 0;
      this.rest(p);
      return;
    }
    if (i.pick) this.items.pick(p);
    // Let go of the key, a tap has only just begun to work on something.
    if (i.enter && (p.work <= 0 || !i.use)) { const c = this.cars.near(p); if (c && this.cars.enter(p, c)) return; }
    if (i.slot) { const gun = ([p.kit.main, p.kit.pistol, 'hammer', p.kit.toss, 'rocket'] as const)[i.slot - 1]; if (gun && this.has(p, gun)) this.take(p, gun); }
    // Under something low one stays down.
    p.duck = !!i.duck || (p.duck && g.over(p.x, p.z, BODY.r * 0.8, p.y + BODY.topLow) < p.y + BODY.top + 0.02);
    const len = Math.hypot(i.mx, i.mz), ahead = i.mx * Math.sin(p.yaw) - i.mz * Math.cos(p.yaw);
    // One runs only forwards, and puts the weapon down for it.
    p.run = !!i.run && p.tow < 0 && !p.duck && len > 0.5 && ahead > 0.5 * len && p.load <= 0 && p.burst <= 0;
    if (p.run) p.cd = Math.max(p.cd, RUN.ready * (p.kit.job === 'assault' ? JOB.assault.ready : 1));
    this.items.use(p, i);
    p.zoom = !!i.zoom && !!GUNS[p.hand].zoom && p.reload <= 0 && !p.run && !p.glass;
    let v = p.work > 0 || p.build > 0 || !len ? 0 : BODY.speed * GUNS[p.hand].pace * Math.min(1, len) * (p.duck ? BODY.duck : p.run ? RUN.pace : 1) * (p.slow > 0 ? LAG.pace : 1) * (p.zoom || p.glass ? 0.5 : 1) * (p.tow >= 0 ? TOW.pace : 1) * (p.rush > 0 ? ITEM.boost.pace : 1) * (p.gear === 'helmet' ? HEAVY : 1) * (p.ground && g.wet(p.x, p.z) && p.y < g.ground(p.x, p.z) + 0.1 ? 0.6 : 1);
    const gain = Math.min(1, DT * (p.ground ? (v ? 11 : 15) : p.chute ? 1.6 : 2.5));
    p.vx += ((len ? i.mx / len : 0) * v - p.vx) * gain;
    p.vz += ((len ? i.mz / len : 0) * v - p.vz) * gain;
    p.x += p.vx * DT;
    p.z += p.vz * DT;
    // In the air the same key lets go of the parachute.
    if (i.jump && p.chute) { p.chute = false; p.cut = true; p.top = p.y; this.events.push({ t: 'cut', id: p.id }); }
    if (i.jump && p.ground && p.tow < 0 && p.work <= 0 && p.build <= 0) { p.vy = BODY.jump; p.ground = false; this.events.push({ t: 'jump', id: p.id }); }
    for (const o of s.people) {
      const dx = p.x - o.x, dz = p.z - o.z, gap = BODY.r * 2;
      if (dx > gap || dx < -gap || dz > gap || dz < -gap || o === p || o.hp <= 0 || o.car >= 0 || Math.abs(o.y - p.y) > 1) continue;
      const d = Math.hypot(dx, dz);
      if (d < gap && d > 1e-4) { const k = ((gap - d) / d) * (o.team === p.team ? 0.12 : 0.5); p.x += dx * k; p.z += dz * k; }
    }
    const tall = p.duck ? BODY.topLow : BODY.top;
    g.push(p, BODY.r, p.y, tall);
    p.x = Math.max(1 + BODY.r, Math.min(W - 1 - BODY.r, p.x));
    p.z = Math.max(1 + BODY.r, Math.min(H - 1 - BODY.r, p.z));
    const floor = g.floor(p.x, p.z, BODY.r, p.y);
    if (p.vy > 0) { const lid = g.over(p.x, p.z, BODY.r * 0.8, p.y + tall); if (p.y + tall + p.vy * DT > lid) p.vy = 0; }
    // Down a slope and down stairs one keeps the feet on the ground.
    if (p.ground && p.vy <= 0 && p.y > floor && p.y - floor < 0.3) p.y = floor;
    if (p.y > floor || p.vy > 0) {
      p.vy -= BODY.gravity * DT;
      if (p.chute) p.vy = Math.max(p.vy, -DRIVE.chute);
      p.y += p.vy * DT;
      p.ground = false;
      p.top = p.chute ? p.y : Math.max(p.top, p.y);
      if (p.vy < 0 && !p.chute && !p.cut && p.y - floor > FALL.chute) { p.chute = true; this.events.push({ t: 'chute', id: p.id }); }
    }
    if (p.y <= floor) {
      const far = p.ground || p.chute ? 0 : p.top - floor;
      p.y = p.top = floor; p.vy = 0; p.ground = true; p.chute = p.cut = false;
      if (far > FALL.free) this.hurt(p, (far - FALL.free) * FALL.hurt, -1, 'fall', false);
      if (p.hp <= 0) return;
    }
    v = Math.hypot(p.vx, p.vz);
    if (p.ground && v > BODY.speed * 0.62) { p.step += v * DT; if (p.step > 1.15) { p.step = 0; this.events.push({ t: 'step', id: p.id }); } }
    this.rest(p);
  }
  /** What goes on by itself, on foot and in a car. */
  private rest(p: Person): void {
    p.safe = Math.max(0, p.safe - DT);
    p.white = Math.max(0, p.white - DT);
    p.slow = Math.max(0, p.slow - DT);
    p.heat = Math.max(0, p.heat - DT * (0.02 + p.heat * 3.2));
    p.kick = Math.max(0, p.kick - DT * (0.06 + p.kick * 4));
    p.cd = Math.max(0, p.cd - DT);
    this.supply(p);
    if (inside(HOME[1 - p.team], p.x, p.z) && p.y < 9 && this.s.tick % (HZ / 2) === 0) this.hurt(p, RULES.alien / 2, -1, 'alien', false);
  }

  /** Strength comes back by itself after a while, ammunition only at places of one's own. */
  private supply(p: Person): void {
    p.calm += DT;
    if (p.calm > RULES.rest && p.hp < BODY.hp && this.s.tick % Math.round(HZ / RULES.heal) === 0) p.hp++;
    this.items.supply(p);
  }
  /** What medics do for those around them, without being asked. */
  private help(): void {
    const { s } = this;
    if (s.tick % 6) return;
    for (const p of s.people) {
      const { r, heal } = JOB.medic;
      if (p.hp <= 0 || p.kit.job !== 'medic' || (s.tick / 6 + p.id) % Math.max(1, Math.round(HZ / heal / 6))) continue;
      for (const o of s.people) {
        if (o.team !== p.team || o.hp <= 0 || Math.abs(o.x - p.x) > r || Math.abs(o.z - p.z) > r || Math.abs(o.y - p.y) > 3) continue;
        if (o.hp < BODY.hp && o.calm > JOB.medic.calm) o.hp++;
      }
    }
  }

  // ---- shooting ---------------------------------------------------------------------------------

  private act(p: Person, i: Input): void {
    if (this.cars.toil(p, i)) { p.held = p.right = true; return; }
    if (this.cars.mount(p)) { this.cars.fire(p, i); return; }
    if (p.car >= 0 && !this.cars.bare(p)) { p.held = p.right = true; return; }
    if (p.tow < 0) this.liftPin(p, i);
    // Both hands are taken.
    if (p.tow >= 0 || p.glass || p.build > 0) { p.held = p.right = true; return; }
    const gun = GUNS[p.hand], a = p.ammo[p.hand];
    if (p.reload > 0 && a) {
      p.reload -= DT;
      if (p.reload <= 0) { p.reload = 0; const n = Math.min(gun.mag - a.mag, a.spare); a.mag += n; a.spare -= n; }
    } else if (a && a.spare > 0 && (p.cd <= 0 || p.run) && ((i.reload && a.mag < gun.mag) || a.mag === 0)) {
      p.reload = gun.reload * (fits(p.kit.job, p.hand) ? FITS.reload : 1);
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
    const q = i.use && p.ground && p.car < 0 ? this.pinNear(p) : undefined;
    if (!q) {
      // An engineer mends a car or a cover for as long as one likes.
      const able = i.use && p.ground && p.kit.job === 'engineer', c = able ? this.cars.broken(p, JOB.engineer.r) : null, wall = able && !c ? this.items.torn(p) : null;
      p.work = c || wall ? (p.work % TOOL.secs) + DT : 0;
      if (wall) { this.ground.mendPiece(wall.piece, JOB.engineer.mends * DT); if (this.s.tick % 20 === 0) this.events.push({ t: 'mend', id: p.id }); }
      if (c) { c.hp = Math.min(CAR[c.kind].hp, c.hp + JOB.engineer.mends * DT); if (this.s.tick % 20 === 0) this.events.push({ t: 'mend', id: p.id }); }
      return;
    }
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
    p.ammo[p.hand]!.mag--;
    p.cd = GUNS[p.hand].cd;
    p.safe = 0;
    this.send(p, p.hand, p.x, this.eye(p), p.z, p.yaw, p.pitch + p.kick, null);
    p.heat += GUNS[p.hand].heat;
    p.kick += GUNS[p.hand].kick;
  }
  /** Something leaves a barrel: the hand's, or one that is built into the car `from`. */
  send(p: Person, gun: Arm, x: number, y: number, z: number, yaw0: number, pitch0: number, from: Car | null): void {
    const g = GUNS[gun], own = !from, power = g.dmg * (own && g.alt === 'quiet' && p.ammo[gun]!.alt ? QUIET.dmg : 1) * (own && fits(p.kit.job, gun) ? FITS.dmg : 1), b = BURSTS[gun];
    const err = own ? this.error(p) : g.spread * (1 + Math.min(1, Math.hypot(from.vx, from.vz) / 12)), ends: [number, number, number, boolean][] = [];
    // Pellets that hit the same body add up to one hit.
    const hurt = new Map<Person, { dmg: number; head: boolean }>();
    for (let n = 0; n < (g.pellets ?? 1); n++) {
      const a = this.rng.next() * Math.PI * 2, r = Math.sqrt(this.rng.next()) * err, yaw = yaw0 + Math.cos(a) * r, pitch = pitch0 + Math.sin(a) * r;
      const dx = Math.sin(yaw) * Math.cos(pitch), dy = Math.sin(pitch), dz = -Math.cos(yaw) * Math.cos(pitch);
      if (b) { const k = gun === 'bomb' ? 1 : 0.35; this.s.shells.push({ id: this.s.nextId++, by: p.id, gun, x, y, z, vx: dx * b.v + (from ? from.vx * k : 0), vy: dy * b.v + (from ? from.vy * k : 0), vz: dz * b.v + (from ? from.vz * k : 0), t: 5 }); continue; }
      // What pierces goes through low things and people, not through walls.
      let far = this.ground.cast(x, y, z, dx, dy, dz, 110, g.pierce ? 'thin' : false), wall = this.ground.struck;
      const met = this.met(p, x, y, z, dx, dy, dz, far), car = this.cars.met(p.team, x, y, z, dx, dy, dz, far), drop = (d: number): number => (d < g.far ? 1 : Math.max(0.5, 1 - 0.5 * (d / g.far - 1)));
      // Those who sit in the open are in front of what they sit in.
      if (car) { while (met.length && met.at(-1)!.d > car.d + (met.at(-1)!.p.car === car.c.id ? 2.5 : 0)) met.pop(); }
      if (!g.pierce && met.length) { met.length = 1; far = met[0].d; wall = null; } else if (car) { far = car.d; wall = null; const part = dents(gun, car.c.kind); if (part) this.cars.hurt(car.c, power * drop(far) * part, p.id, gun); else if (!n) this.events.push({ t: 'scratch', car: car.c.id, by: p.id }); }
      if (wall) this.dint(wall, power, gun, p.id);
      for (const m of met) {
        const h = hurt.get(m.p) ?? { dmg: 0, head: false };
        hurt.set(m.p, { dmg: h.dmg + power * (m.head ? g.head : 1) * drop(m.d), head: h.head || m.head });
      }
      ends.push([x + dx * far, y + dy * far, z + dz * far, met.length > 0]);
    }
    this.events.push({ t: 'shot', id: p.id, gun, x, y, z, ends });
    for (const [o, h] of hurt) { if (g.lags) o.slow = LAG.secs; this.hurt(o, h.dmg, p.id, gun, h.head); }
  }
  /** What a bullet leaves of a wall. */
  private dint(at: NonNullable<World['struck']>, power: number, gun: Arm, by: number): void {
    if (at.what !== 'wall' && at.what !== 'piece') return;
    // Bullets do not get through what engineers build.
    if (gun !== 'autoGun' && at.what === 'piece' && this.ground.builtAt(at.cell)) return;
    this.blame = by;
    this.ground.chip(at.cell, at.layer, power * (gun === 'autoGun' ? CHIPS.autoWall : at.what === 'piece' ? CHIPS.piece : CHIPS.wall));
  }

  /** Enemies that a ray meets, near ones first. Shots pass through one's own team. */
  private met(p: Person, px: number, y: number, pz: number, dx: number, dy: number, dz: number, far: number): { p: Person; d: number; head: boolean }[] {
    const out: { p: Person; d: number; head: boolean }[] = [], flat = Math.hypot(dx, dz);
    if (flat < 1e-4) return out;
    for (const o of this.s.people) {
      if (o.hp <= 0 || o.team === p.team || !this.cars.bare(o)) continue;
      const ox = o.x - px, oz = o.z - pz, off = Math.abs(ox * dz - oz * dx) / flat;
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
    // It also takes down what is in front, bit by bit.
    const far = this.ground.cast(p.x, y, p.z, Math.sin(p.yaw) * Math.cos(p.pitch), Math.sin(p.pitch), -Math.cos(p.yaw) * Math.cos(p.pitch), HAMMER.reach + 0.2);
    if (far < HAMMER.reach && this.ground.struck && this.ground.struck.what !== 'ground') { this.blame = p.id; this.ground.chip(this.ground.struck.cell, this.ground.struck.layer, 45); }
    for (const o of this.s.people) {
      if (o.hp <= 0 || o.team === p.team || Math.abs(o.y - p.y) > 1.2 || !this.cars.bare(o)) continue;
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
    const d = Math.max(0.2, Math.min(PIN.throw, down, g.cast(p.x, p.y + 0.5, p.z, dx, 0, dz, PIN.throw) - 0.25)), x = p.x + dx * d, z = p.z + dz * d;
    const own = s.pins.filter((q) => q.by === p.id);
    if (own.length >= PINS) s.pins.splice(s.pins.indexOf(own[0]), 1);
    s.pins.push({ id: s.nextId++, by: p.id, x, z, y: g.floor(x, z, 0.05, p.y + 0.5), arm: PIN.arm });
    this.events.push({ t: 'shot', id: p.id, gun: 'pinMine', x: p.x, y: p.y + 0.5, z: p.z, ends: [] });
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
      const hit = (x: number, z: number): boolean => q.y < g.ground(x, z) - 0.3 || g.solid(Math.floor(x), Math.floor(z), q.y - 0.02, q.y + 0.08, x, z);
      if (hit(q.x + q.vx * DT, q.z)) { q.vx *= -FLY.bounce; q.vz *= 0.8; knock = true; } else q.x += q.vx * DT;
      if (hit(q.x, q.z + q.vz * DT)) { q.vz *= -FLY.bounce; q.vx *= 0.8; knock = true; } else q.z += q.vz * DT;
      const was = q.y, floor = g.floor(q.x, q.z, 0.02, was) + 0.1;
      q.y += q.vy * DT;
      if (q.vy > 0 && g.over(q.x, q.z, 0.02, was) < q.y + 0.1) { q.y = was; q.vy *= -0.3; }
      if (q.y <= floor) {
        q.y = floor;
        if (q.vy < -1.2) { q.vy *= -FLY.bounce; q.vx *= FLY.rub; q.vz *= FLY.rub; knock = true; } else { q.vy = 0; q.vx *= 0.9; q.vz *= 0.9; }
      }
      if (knock) this.events.push({ t: 'bounce', x: q.x, y: q.y, z: q.z });
      // Smoke waits until it lies still.
      if (q.t > 0 || (q.what === 'mosaic' && q.t > -1.5 && Math.hypot(q.vx, q.vy, q.vz) > 0.8)) continue;
      s.flying.splice(s.flying.indexOf(q), 1);
      if (q.what === 'mosaic') { s.clouds.push({ id: q.id, x: q.x, y: q.y, z: q.z, t: SMOKE.secs }); this.events.push({ t: 'smoke', x: q.x, y: q.y, z: q.z }); }
      else if (q.what === 'whitePage') this.white(q);
      else this.explode(q.x, q.y + 0.3, q.z, 'errorNade', q.by, true);
    }
  }
  /** Rockets, shells and bombs fly until they meet something. */
  private shells(): void {
    const { s, ground: g } = this;
    for (const q of [...s.shells]) {
      const b = BURSTS[q.gun]!, p = s.people[q.by], v = Math.hypot(q.vx, q.vy, q.vz) || 1e-3, dx = q.vx / v, dy = q.vy / v, dz = q.vz / v, far = v * DT;
      q.t -= DT;
      const inMap = q.x > 0 && q.z > 0 && q.x < W && q.z < H;
      let d = inMap ? g.cast(q.x, q.y, q.z, dx, dy, dz, far) : q.y < 0 ? 0 : far;
      const car = this.cars.met(p.team, q.x, q.y, q.z, dx, dy, dz, d), met = this.met(p, q.x, q.y, q.z, dx, dy, dz, car?.d ?? d)[0];
      if (car) d = car.d;
      if (met) d = met.d;
      q.x += dx * d; q.y += dy * d; q.z += dz * d;
      q.vy -= b.drop * DT;
      if (d >= far - 1e-6 && !met && !car && q.t > 0) continue;
      s.shells.splice(s.shells.indexOf(q), 1);
      this.explode(q.x - dx * 0.1, q.y - dy * 0.1, q.z - dz * 0.1, q.gun, q.by, q.gun === 'rocket', met ? null : car?.c ?? null);
    }
  }
  /** Something bursts: it hurts whoever is near and not behind something, cars, and walls. `self` is whether the one who sent it gets it too; nobody else of the team does. */
  explode(x: number, y: number, z: number, gun: Arm, by: number, self: boolean, straight: Car | null = null): void {
    const { r, wall } = BURSTS[gun]!, dmg = gun === 'wreck' ? 70 : GUNS[gun].dmg, team = by >= 0 ? this.s.people[by].team : null;
    this.events.push({ t: 'boom', x, y, z, r });
    for (const o of this.s.people) {
      const d = Math.hypot(o.x - x, o.z - z, Math.max(0, y - o.y - 1, o.y - y));
      if (o.hp <= 0 || d > r || (o.team === team && !(self && o.id === by)) || !this.cars.bare(o) || !this.ground.clear(x, y, z, o.x, o.y + 0.7, o.z)) continue;
      this.hurt(o, dmg * (gun === 'pinMine' ? 1 - 0.7 * (d / r) : 1 - (d / r) ** 1.4), by, gun, false);
    }
    this.cars.blast(x, y, z, gun, by, (team ?? 2) as Team, straight);
    this.blame = by;
    this.ground.blast(x, y, z, r, wall);
  }
  private white(q: Flying): void {
    const { s } = this, { team } = s.people[q.by];
    this.events.push({ t: 'white', x: q.x, y: q.y, z: q.z });
    for (const o of s.people) {
      const dx = q.x - o.x, dz = q.z - o.z, d = Math.hypot(dx, dz);
      if (o.hp <= 0 || (o.team === team && o.id !== q.by) || d > WHITE.r || !this.cars.bare(o) || !this.ground.clear(o.x, this.eye(o), o.z, q.x, q.y + 0.25, q.z)) continue;
      const looks = d < 0.6 || (dx * Math.sin(o.yaw) - dz * Math.cos(o.yaw)) / d > 0.45;
      o.white = Math.max(o.white, (looks ? WHITE.secs : WHITE.away) * (1 - 0.65 * (d / WHITE.r)) * (o.gear === 'night' ? NIGHT.white : 1));
    }
  }
  private pins(): void {
    const { s } = this;
    for (const q of [...s.pins]) {
      q.arm -= DT;
      const { team } = s.people[q.by];
      // Whoever has the tool out sees it and steps around it. Cars roll over it either way.
      if (q.arm > 0) continue;
      const foot = s.people.some((o) => o.hp > 0 && o.car < 0 && o.team !== team && o.gear !== 'tool' && Math.hypot(o.x - q.x, o.z - q.z) < PIN.near && Math.abs(o.y - q.y) < 0.6), car = foot ? null : s.cars.find((c) => c.hp > 0 && c.team !== team && Math.abs(c.y - q.y) < 0.8 && Math.abs(c.x - q.x) < 3 && this.cars.gap(c, q.x, q.z) < 0.1);
      if (!foot && !car) continue;
      s.pins.splice(s.pins.indexOf(q), 1);
      this.explode(q.x, q.y + 0.4, q.z, 'pinMine', q.by, false, car);
    }
  }

  hurt(o: Person, dmg: number, by: number, gun: Arm | 'alien', head: boolean): void {
    if (o.hp <= 0 || o.safe > 0) return;
    if (o.armor > 0 && gun !== 'alien' && gun !== 'fall' && (!head || o.gear === 'helmet')) {
      const off = Math.min(o.armor, dmg * ARMOR.takes * (1 - GUNS[gun].bite));
      o.armor = Math.round(o.armor - off);
      dmg -= off;
    }
    dmg = Math.min(o.hp, Math.max(1, Math.round(dmg)));
    o.hp -= dmg;
    o.calm = 0;
    this.events.push({ t: 'hit', id: o.id, by, dmg, head });
    if (by >= 0 && this.s.people[by].team !== o.team) {
      const h = o.hits.find((q) => q[0] === by);
      if (h && this.s.tick - h[2] < ASSIST.secs * HZ) { h[1] += dmg; h[2] = this.s.tick; } else { o.hits = o.hits.filter((q) => q[0] !== by); o.hits.push([by, dmg, this.s.tick]); }
    }
    if (o.hp > 0) return;
    o.deaths++;
    o.work = 0;
    o.chute = false;
    // Nobody gets up again who went down with a car, under a house or far behind the others' lines.
    o.down = o.car >= 0 || gun === 'wreck' || gun === 'rubble' || gun === 'alien' ? 0 : DOWN.secs;
    if (o.car >= 0) { this.s.cars[o.car].seats[o.seat] = -1; o.car = -1; }
    o.y = Math.max(this.ground.floor(o.x, o.z, BODY.r, o.y), this.ground.ground(o.x, o.z));
    o.back = RULES.back;
    this.items.leave(o);
    this.events.push({ t: 'kill', id: o.id, by, gun, head });
    if (by >= 0 && this.s.people[by].team !== o.team) {
      this.s.people[by].kills++;
      this.give(by, 'kill', 1, o.id);
      if (head) this.give(by, 'head', 1, o.id);
    }
    for (const [id, all, tick] of o.hits) if (id !== by && all >= ASSIST.dmg && this.s.tick - tick < ASSIST.secs * HZ) { this.s.people[id].assists++; this.give(id, 'assist', 1, o.id); }
    // Whoever showed them to the others has a part in it, too.
    if (o.marked > 0 && o.spotter !== by && !o.hits.some((q) => q[0] === o.spotter && q[1] >= ASSIST.dmg)) this.give(o.spotter, 'spot', 1, o.id);
    o.hits = [];
  }
}
