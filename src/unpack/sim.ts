// The rules of "拆包": rounds, money, guns, the bomb. No drawing, no page and no clock. Everybody,
// the computer's players too, acts only through an Input, and the whole state is plain data, so
// that one machine can run it for several players later.
import { Rng } from '../game/rng';
import { HOME, Point, Site, cast, clear, coverAt, groundAt, inside, isWall, pushOut, siteAt } from './map';
import { ARMOR, BLAST, BODY, BURST, Buy, DT, FIRST, FLY, GUNS, GunId, HAMMER, HELMET, LAG, LENGTHS, Length, MONEY, NIGHT, PIN, PRICES, QUIET, RULES, SMOKE, Side, TOSSES, TossId, WHITE, forSide, isToss } from './data';

export type { Side };
export interface Input {
  /** Where to walk, as a direction on the map with length 0 to 1. */
  mx: number; mz: number;
  /** 0 looks up the map, a quarter turn looks right. Pitch goes up from level. */
  yaw: number; pitch: number;
  fire?: boolean; use?: boolean; reload?: boolean; jump?: boolean; duck?: boolean; walk?: boolean;
  /** The right button: looks through a scope, switches what the gun can switch, or throws short. */
  zoom?: boolean;
  /** The fourth slot goes on to the next thing with every press. */
  slot?: 1 | 2 | 3 | 4;
  /** Takes this one thing in hand, if there is one. */
  hold?: GunId;
  /** Lets the main weapon fall. */
  drop?: boolean;
  buy?: Buy;
}
export const idle = (yaw = 0): Input => ({ mx: 0, mz: 0, yaw, pitch: 0 });

/** `alt` is whether the silencer is on, or three shots at a time. */
export interface Ammo { mag: number; spare: number; alt?: boolean }
export interface Person {
  id: number; team: 0 | 1; hero: number;
  x: number; z: number; y: number; vx: number; vz: number; vy: number;
  yaw: number; pitch: number;
  hp: number; armor: number; helmet: boolean; tool: boolean; night: boolean; money: number;
  main: GunId | null; pistol: GunId; bag: Record<TossId, number>; ammo: Partial<Record<GunId, Ammo>>;
  hand: GunId;
  /** Seconds until the next shot, and left of a reload. */
  cd: number; reload: number;
  /** Error and lift that shots have built up. */
  heat: number; kick: number;
  /** How far the bar of a gun that loads first is, 0 to 1. */
  load: number;
  /** The button was already down, so guns that are not automatic wait for a new press. */
  held: boolean; used: boolean; right: boolean;
  /** Shots still to come of three at a time. */
  burst: number;
  /** Seconds until the white page is gone. */
  white: number;
  slow: number; duck: boolean; zoom: boolean; ground: boolean;
  /** Seconds spent planting or unplugging. */
  work: number;
  /** Distance walked since the last step was heard. */
  step: number;
  kills: number; deaths: number;
}
export interface Pin { id: number; by: number; x: number; z: number; y: number; arm: number }
/** Something thrown, on its way. */
export interface Flying { id: number; by: number; what: TossId; x: number; y: number; z: number; vx: number; vy: number; vz: number; t: number }
export interface Cloud { id: number; x: number; z: number; t: number }
export interface Drop { id: number; gun: GunId; ammo: Ammo; x: number; z: number }
export interface Bomb { state: 'held' | 'down' | 'set' | 'gone' | 'safe'; by: number; x: number; z: number; t: number; site: Site | null }
export type Why = 'blast' | 'unplugged' | 'dead' | 'time';

export type Event =
  | { t: 'shot'; id: number; gun: GunId; x: number; y: number; z: number; ends: [x: number, y: number, z: number, hit: boolean][] }
  | { t: 'load' | 'reload' | 'dry' | 'step' | 'jump' | 'plant' | 'unplug' | 'take'; id: number }
  | { t: 'hit'; id: number; by: number; dmg: number; head: boolean }
  | { t: 'kill'; id: number; by: number; gun: GunId | 'bomb'; head: boolean }
  | { t: 'boom'; x: number; y: number; z: number; big: boolean }
  | { t: 'white' | 'smoke' | 'bounce'; x: number; y: number; z: number }
  | { t: 'switch'; id: number; on: boolean }
  | { t: 'set'; site: Site; id: number } | { t: 'bought'; id: number; what: Buy }
  | { t: 'live' } | { t: 'round' } | { t: 'end'; side: Side; why: Why } | { t: 'over' };

export interface State {
  phase: 'buy' | 'live' | 'end' | 'over';
  /** Seconds left of the phase. While the bomb is set, its own clock counts. */
  t: number;
  round: number; score: [number, number]; lost: [number, number];
  /** Team 0 attacks unless the sides are swapped. */
  swapped: boolean;
  people: Person[]; pins: Pin[]; flying: Flying[]; clouds: Cloud[]; drops: Drop[]; bomb: Bomb;
  last: { side: Side; why: Why } | null;
  nextId: number;
}

const bag = (): Record<TossId, number> => ({ errorNade: 0, whitePage: 0, mosaic: 0, pinMine: 0 });
const BARE = { main: null, armor: 0, helmet: false, tool: false, night: false } as const;

/** Two rows of six, for teams of more than five. */
function rows(x: number, gap: number, ...at: number[]): Point[] { return at.flatMap((z) => Array.from({ length: 6 }, (_, i): Point => [x + i * gap, z])); }
const START: Record<Side, Point[]> = {
  raid: [[19.2, 28.4], [21.8, 28.8], [24.4, 28.8], [17.4, 28.2], [26.6, 28.2], ...rows(16.4, 2.2, 27, 30)],
  guard: [[24.6, 2.8], [19.8, 3.4], [22, 3.4], [17.6, 2.8], [26.6, 3], ...rows(17, 2, 1.6, 4.8)],
};

/** Things are thrown a little higher than one looks. */
const lift = (pitch: number): number => Math.min(1.35, pitch + 0.22 * (1 - Math.abs(pitch) / 1.6));
/** Where to look for a throw that comes down after `d` cells, on level ground. The lower of the two ways. */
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
  events: Event[] = [];
  rng: Rng;
  tick = 0;
  readonly rules: { win: number; swap: number };

  /** `first` is the side team 0 begins on. `heroes` says who plays what; the rest is drawn by lot. `size` is how many each team has. */
  constructor(seed: number, length: Length = 'short', first: Side = 'raid', heroes: Record<number, number> = {}, cast_ = 36, readonly size = 5) {
    this.rng = new Rng(seed);
    this.rules = LENGTHS[length];
    const free = this.rng.shuffle(Array.from({ length: cast_ }, (_, i) => i).filter((i) => !Object.values(heroes).includes(i)));
    const people = Array.from({ length: size * 2 }, (_, id): Person => ({
      id, team: id < size ? 0 : 1, hero: heroes[id] ?? free.pop()!,
      x: 0, z: 0, y: 0, vx: 0, vz: 0, vy: 0, yaw: 0, pitch: 0, hp: 0, ...BARE, money: MONEY.start,
      pistol: 'pistol', bag: bag(), ammo: {}, hand: 'pistol', cd: 0, reload: 0, heat: 0, kick: 0, load: 0, held: false, used: false, right: false, burst: 0, white: 0,
      slow: 0, duck: false, zoom: false, ground: true, work: 0, step: 0, kills: 0, deaths: 0,
    }));
    this.s = {
      phase: 'buy', t: RULES.buy, round: 0, score: [0, 0], lost: [0, 0], swapped: first === 'guard', people, pins: [], flying: [], clouds: [], drops: [],
      bomb: { state: 'held', by: 0, x: 0, z: 0, t: 0, site: null }, last: null, nextId: 1,
    };
    this.startRound();
  }

  side(p: Person): Side { return (p.team === 0) !== this.s.swapped ? 'raid' : 'guard'; }
  teamOf(side: Side): 0 | 1 { return (side === 'raid') !== this.s.swapped ? 0 : 1; }
  alive(side: Side): Person[] { return this.s.people.filter((p) => p.hp > 0 && this.side(p) === side); }
  eye(p: Person): number { return p.y + (p.duck ? BODY.eyeLow : BODY.eye); }
  /** Whether somebody can buy right now. */
  shop(p: Person): boolean {
    const s = this.s;
    return p.hp > 0 && inside(HOME[this.side(p)], p.x, p.z) && (s.phase === 'buy' || (s.phase === 'live' && s.t > RULES.round - RULES.late && s.bomb.state !== 'set'));
  }
  has(p: Person, gun: GunId): boolean { return gun === 'hammer' || gun === p.pistol || (isToss(gun) ? p.bag[gun] > 0 : p.main === gun); }
  /** Whether nobody hears the next shot from afar. */
  quiet(p: Person): boolean { const g = GUNS[p.hand]; return !!g.quiet || (g.alt === 'quiet' && !!p.ammo[p.hand]?.alt); }
  /** Whether a cloud lies between two places. Its rim is thin, and next to each other people still see. */
  smoked(x: number, z: number, x2: number, z2: number): boolean {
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
  /** How far a cloud reaches: it grows, stays and fades. */
  wide(c: Cloud): number { return SMOKE.r * Math.min(1, (SMOKE.secs - c.t) / SMOKE.grow + 0.2, c.t / 1.2); }

  private startRound(): void {
    const s = this.s;
    s.round++;
    s.phase = 'buy';
    s.t = RULES.buy;
    s.pins = [];
    s.flying = [];
    s.clouds = [];
    s.drops = [];
    const at = { raid: 0, guard: 0 };
    for (const p of s.people) {
      const side = this.side(p);
      const [x, z] = START[side][at[side]++];
      if (p.hp <= 0 || s.round === 1) Object.assign(p, BARE, { pistol: FIRST[side], bag: bag() });
      if (side === 'raid') p.tool = false;
      Object.assign(p, { x, z, y: 0, vx: 0, vz: 0, vy: 0, yaw: side === 'raid' ? 0 : Math.PI, pitch: 0, hp: BODY.hp, cd: 0, reload: 0, heat: 0, kick: 0, load: 0, slow: 0, duck: false, zoom: false, burst: 0, white: 0, work: 0, step: 0 });
      p.ammo = Object.fromEntries([p.pistol, p.main].filter((g) => g !== null).map((g) => [g, { ...this.full(g), alt: p.ammo[g]?.alt }]));
      p.hand = p.main ?? p.pistol;
    }
    const by = this.rng.pick(this.alive('raid'));
    s.bomb = { state: 'held', by: by.id, x: by.x, z: by.z, t: 0, site: null };
    this.events.push({ t: 'round' });
  }
  private full(gun: GunId): Ammo { return { mag: GUNS[gun].mag, spare: GUNS[gun].spare }; }

  step(inputs: Record<number, Input>): void {
    this.events = [];
    const s = this.s;
    this.tick++;
    if (s.phase === 'over') return;
    // Those who come first in the list must not always shoot first.
    const order = this.tick % 2 ? s.people : [...s.people].reverse();
    for (const p of order) if (p.hp > 0) this.move(p, inputs[p.id] ?? idle(p.yaw));
    if (s.phase !== 'buy') for (const p of order) if (p.hp > 0) this.act(p, inputs[p.id] ?? idle(p.yaw));
    this.pins();
    this.fly();
    this.bomb();
    this.clock();
  }

  private clock(): void {
    const s = this.s;
    s.t -= DT;
    if (s.phase === 'buy') { if (s.t <= 0) { s.phase = 'live'; s.t = RULES.round; this.events.push({ t: 'live' }); } return; }
    if (s.phase === 'end') {
      if (s.t > 0) return;
      if (Math.max(...s.score) >= this.rules.win) { s.phase = 'over'; this.events.push({ t: 'over' }); return; }
      if (s.round === this.rules.swap) this.swap();
      this.startRound();
      return;
    }
    const raid = this.alive('raid').length, guard = this.alive('guard').length;
    if (s.bomb.state === 'gone') this.end('raid', 'blast');
    else if (s.bomb.state === 'safe') this.end('guard', 'unplugged');
    else if (!guard) this.end('raid', 'dead');
    else if (s.bomb.state === 'set') return;
    else if (!raid) this.end('guard', 'dead');
    else if (s.t <= 0) this.end('guard', 'time');
  }

  /** Both teams start over with nothing on the other side. */
  private swap(): void {
    this.s.swapped = !this.s.swapped;
    this.s.lost = [0, 0];
    for (const p of this.s.people) Object.assign(p, BARE, { money: MONEY.start, pistol: FIRST[this.side(p)], bag: bag() });
  }

  private end(side: Side, why: Why): void {
    const s = this.s;
    const win = this.teamOf(side), lose = (1 - win) as 0 | 1;
    s.score[win]++;
    s.lost[win] = 0;
    const pay = Math.min(MONEY.loseMost, MONEY.lose + MONEY.loseMore * s.lost[lose]);
    s.lost[lose]++;
    for (const p of s.people) this.earn(p, p.team === win ? MONEY.win : pay + (side === 'guard' && s.bomb.site ? MONEY.planted : 0));
    s.phase = 'end';
    s.t = RULES.after;
    s.last = { side, why };
    this.events.push({ t: 'end', side, why });
  }
  private earn(p: Person, n: number): void { p.money = Math.min(MONEY.most, p.money + n); }

  buy(p: Person, what: Buy): boolean {
    const price = this.price(p, what);
    if (!this.shop(p) || p.money < price || this.owns(p, what) || !forSide(what, this.side(p))) return false;
    if (what === 'armor') p.armor = 100;
    else if (what === 'helmet') { p.armor = 100; p.helmet = true; }
    else if (what === 'tool' || what === 'night') p[what] = true;
    else if (isToss(what)) p.bag[what]++;
    else if (GUNS[what].slot === 1) { this.drop(p); p.main = what; p.ammo[what] = this.full(what); this.take(p, what); }
    else if (GUNS[what].slot === 2) { delete p.ammo[p.pistol]; const had = p.hand; p.pistol = what; p.ammo[what] = this.full(what); if (had !== p.main) this.take(p, what); }
    else return false;
    p.money -= price;
    this.events.push({ t: 'bought', id: p.id, what });
    return true;
  }
  /** Only the helmet, if the rest is there. */
  price(p: Person, what: Buy): number { return what === 'helmet' && p.armor >= 100 ? HELMET.only : PRICES[what]; }
  /** Whether somebody has it already, or as many as can be carried. */
  owns(p: Person, what: Buy): boolean {
    if (what === 'armor') return p.armor >= 100;
    if (what === 'helmet') return p.helmet && p.armor >= 100;
    if (what === 'tool' || what === 'night') return p[what];
    return isToss(what) ? p.bag[what] >= GUNS[what].most! : p.main === what || p.pistol === what;
  }
  private take(p: Person, gun: GunId): void {
    if (p.hand === gun) return;
    p.hand = gun;
    p.cd = Math.max(p.cd, 0.35);
    p.reload = p.load = p.heat = p.burst = 0;
    p.zoom = false;
    this.events.push({ t: 'take', id: p.id });
  }
  private drop(p: Person): void {
    if (!p.main) return;
    this.s.drops.push({ id: this.s.nextId++, gun: p.main, ammo: p.ammo[p.main]!, x: p.x, z: p.z });
    delete p.ammo[p.main];
    if (p.hand === p.main) this.take(p, p.pistol);
    p.main = null;
  }
  private pick(p: Person, d: Drop): void {
    this.s.drops.splice(this.s.drops.indexOf(d), 1);
    this.drop(p);
    p.main = d.gun;
    p.ammo[d.gun] = d.ammo;
    this.take(p, d.gun);
  }

  private move(p: Person, i: Input): void {
    const s = this.s;
    p.yaw = Math.atan2(Math.sin(i.yaw), Math.cos(i.yaw));
    p.pitch = Math.max(-1.5, Math.min(1.5, i.pitch));
    if (i.buy) this.buy(p, i.buy);
    if (i.slot) {
      const have = TOSSES.filter((k) => p.bag[k] > 0);
      const gun = i.slot === 1 ? p.main : i.slot === 2 ? p.pistol : i.slot === 3 ? 'hammer' : have[(have.indexOf(p.hand as TossId) + 1) % have.length];
      if (gun) this.take(p, gun);
    }
    if (i.hold && this.has(p, i.hold)) this.take(p, i.hold);
    if (i.drop && p.main) this.drop(p);
    p.white = Math.max(0, p.white - DT);
    // Up again only where nothing is in the way, which on this map is everywhere.
    p.duck = !!i.duck;
    p.zoom = !!i.zoom && !!GUNS[p.hand].zoom && p.reload <= 0;
    p.slow = Math.max(0, p.slow - DT);
    const len = Math.hypot(i.mx, i.mz);
    const still = s.phase === 'buy' || p.work > 0;
    let v = still || !len ? 0 : BODY.speed * GUNS[p.hand].pace * Math.min(1, len) * (p.duck ? BODY.duck : i.walk ? BODY.walk : 1) * (p.slow > 0 ? LAG.pace : 1) * (p.zoom ? 0.5 : 1);
    const gain = Math.min(1, DT * (p.ground ? (v ? 11 : 15) : 2.5));
    p.vx += ((len ? i.mx / len : 0) * v - p.vx) * gain;
    p.vz += ((len ? i.mz / len : 0) * v - p.vz) * gain;
    p.x += p.vx * DT;
    p.z += p.vz * DT;
    if (i.jump && p.ground && !still) { p.vy = BODY.jump; p.ground = false; this.events.push({ t: 'jump', id: p.id }); }
    // People do not walk through each other, except out of the start, where they stand close.
    for (const o of s.people) {
      if (o === p || o.hp <= 0 || Math.abs(o.y - p.y) > 1) continue;
      const dx = p.x - o.x, dz = p.z - o.z, d = Math.hypot(dx, dz), gap = BODY.r * 2;
      if (d < gap && d > 1e-4) { const k = ((gap - d) / d) * (o.team === p.team ? 0.12 : 0.5); p.x += dx * k; p.z += dz * k; }
    }
    pushOut(p, BODY.r, p.y);
    const floor = groundAt(p.x, p.z, BODY.r, p.y);
    if (p.y > floor || p.vy > 0) {
      p.vy -= BODY.gravity * DT;
      p.y += p.vy * DT;
      p.ground = false;
    }
    if (p.y <= floor) { p.y = floor; p.vy = 0; p.ground = true; }
    v = Math.hypot(p.vx, p.vz);
    // Walking slowly or ducked makes no sound.
    if (p.ground && v > BODY.speed * 0.62) { p.step += v * DT; if (p.step > 1.15) { p.step = 0; this.events.push({ t: 'step', id: p.id }); } }
    p.heat = Math.max(0, p.heat - DT * (0.02 + p.heat * 3.2));
    p.kick = Math.max(0, p.kick - DT * (0.06 + p.kick * 4));
    p.cd = Math.max(0, p.cd - DT);
  }

  private act(p: Person, i: Input): void {
    const s = this.s, live = s.phase === 'live';
    this.work(p, i, live);
    const gun = GUNS[p.hand], a = p.ammo[p.hand];
    if (p.reload > 0 && a) {
      p.reload -= DT;
      if (p.reload <= 0) { p.reload = 0; const n = Math.min(gun.mag - a.mag, a.spare); a.mag += n; a.spare -= n; }
    } else if (a && a.spare > 0 && p.cd <= 0 && ((i.reload && a.mag < gun.mag) || a.mag === 0)) {
      p.reload = gun.reload;
      p.burst = 0;
      p.load = 0;
      this.events.push({ t: 'reload', id: p.id });
    }
    const press = !!i.fire && !p.held, right = !!i.zoom && !p.right;
    if (gun.alt && right && a && p.reload <= 0 && p.cd <= 0) { a.alt = !a.alt; p.cd = gun.alt === 'quiet' ? 0.9 : 0.15; this.events.push({ t: 'switch', id: p.id, on: a.alt }); }
    const ready = p.cd <= 0 && p.reload <= 0 && p.work <= 0;
    if (gun.charge) {
      // The bar fills once pressed, and then the shot goes off by itself.
      if (p.load > 0 || (press && ready && a!.mag > 0)) {
        if (!p.load) this.events.push({ t: 'load', id: p.id });
        p.load = ready ? p.load + DT / gun.charge : 0;
        if (p.load >= 1) { p.load = 0; this.shoot(p); }
      }
    } else if (p.burst > 0) {
      if (ready && a!.mag > 0) { this.shoot(p); p.burst--; p.cd = p.burst ? BURST.cd : BURST.rest; } else if (ready) p.burst = 0;
    } else if (ready && p.hand === 'pinMine' && press) this.throwPin(p);
    else if (ready && isToss(p.hand)) { if (press || right) this.toss(p, press); }
    else if (ready && (gun.auto ? i.fire : press)) {
      if (p.hand === 'hammer') this.swing(p);
      else if (gun.alt === 'burst' && a!.alt && a!.mag > 0) p.burst = Math.min(BURST.shots, a!.mag);
      else if (a!.mag > 0) this.shoot(p);
      else if (press) this.events.push({ t: 'dry', id: p.id });
    }
    p.held = !!i.fire;
    p.right = !!i.zoom;
    p.used = !!i.use;
  }

  /** Planting, unplugging and picking things up. */
  private work(p: Person, i: Input, live: boolean): void {
    const b = this.s.bomb, side = this.side(p);
    const plant = b.state === 'held' && b.by === p.id && siteAt(p.x, p.z);
    const unplug = b.state === 'set' && side === 'guard' && Math.hypot(b.x - p.x, b.z - p.z) < 1;
    if (live && i.use && p.ground && (plant || unplug)) {
      if (!p.work) this.events.push({ t: plant ? 'plant' : 'unplug', id: p.id });
      p.work += DT;
      if (plant && p.work >= RULES.plant) {
        p.work = 0;
        this.s.bomb = { state: 'set', by: p.id, x: p.x, z: p.z, t: RULES.bomb, site: siteAt(p.x, p.z) };
        this.earn(p, MONEY.kill);
        this.events.push({ t: 'set', site: this.s.bomb.site!, id: p.id });
      } else if (unplug && p.work >= this.unplugTime(p)) { p.work = 0; b.state = 'safe'; b.by = p.id; }
      return;
    }
    p.work = 0;
    if (b.state === 'down' && side === 'raid' && Math.hypot(b.x - p.x, b.z - p.z) < 0.7) { b.state = 'held'; b.by = p.id; }
    const near = this.dropNear(p);
    if (near && (!p.main || (i.use && !p.used))) this.pick(p, near);
  }
  unplugTime(p: Person): number { return p.tool ? RULES.unplugTool : RULES.unplug; }
  dropNear(p: Person): Drop | undefined { return this.s.drops.find((d) => Math.hypot(d.x - p.x, d.z - p.z) < 0.8); }

  /** Error of the next shot in radians. */
  error(p: Person): number {
    const g = GUNS[p.hand];
    const run = Math.min(1, Math.hypot(p.vx, p.vz) / BODY.speed);
    return (g.spread * (p.duck ? 0.75 : 1) * (p.zoom && !g.blind ? 0.7 : 1) * (this.quiet(p) && !g.quiet ? QUIET.spread : 1) + (g.blind && !p.zoom ? g.blind : 0) + g.run * run * run + (p.ground ? 0 : 0.08) + p.heat);
  }

  private shoot(p: Person): void {
    const g = GUNS[p.hand], gun = p.hand, power = g.dmg * (g.alt === 'quiet' && p.ammo[gun]!.alt ? QUIET.dmg : 1);
    p.ammo[gun]!.mag--;
    p.cd = g.cd;
    const err = this.error(p), y = this.eye(p);
    const ends: [number, number, number, boolean][] = [];
    // Pellets that hit the same body add up to one hit.
    const hurt = new Map<Person, { dmg: number; head: boolean }>();
    for (let n = 0; n < (g.pellets ?? 1); n++) {
      const a = this.rng.next() * Math.PI * 2, r = Math.sqrt(this.rng.next()) * err;
      const yaw = p.yaw + Math.cos(a) * r, pitch = p.pitch + p.kick + Math.sin(a) * r;
      const dx = Math.sin(yaw) * Math.cos(pitch), dy = Math.sin(pitch), dz = -Math.cos(yaw) * Math.cos(pitch);
      let far = cast(p.x, y, p.z, dx, dy, dz, 70, g.pierce);
      const met = this.met(p, y, dx, dy, dz, far);
      if (!g.pierce && met.length) { met.length = 1; far = met[0].d; }
      for (const m of met) {
        const dmg = power * (m.head ? g.head : 1) * (m.d < g.far ? 1 : Math.max(0.5, 1 - 0.5 * (m.d / g.far - 1)));
        const h = hurt.get(m.p) ?? { dmg: 0, head: false };
        hurt.set(m.p, { dmg: h.dmg + dmg, head: h.head || m.head });
      }
      ends.push([p.x + dx * far, y + dy * far, p.z + dz * far, met.length > 0]);
    }
    p.heat += g.heat;
    p.kick += g.kick;
    this.events.push({ t: 'shot', id: p.id, gun, x: p.x, y, z: p.z, ends });
    for (const [o, h] of hurt) {
      if (g.lags) o.slow = LAG.secs;
      this.hurt(o, h.dmg, p.id, gun, h.head);
    }
  }

  /** Enemies that a ray meets, near ones first. Shots pass through one's own team. */
  private met(p: Person, y: number, dx: number, dy: number, dz: number, far: number): { p: Person; d: number; head: boolean }[] {
    const out: { p: Person; d: number; head: boolean }[] = [];
    const flat = Math.hypot(dx, dz);
    if (flat < 1e-4) return out;
    for (const o of this.s.people) {
      if (o.hp <= 0 || o.team === p.team) continue;
      const ox = o.x - p.x, oz = o.z - p.z;
      const along = (ox * dx + oz * dz) / flat, off = Math.abs(ox * dz - oz * dx) / flat;
      if (along < 0 || off > BODY.wide) continue;
      const d = along / flat, h = y + dy * d - o.y;
      const top = o.duck ? BODY.topLow : BODY.top, neck = o.duck ? BODY.neckLow : BODY.neck;
      if (d > far + 0.05 || h < 0 || h > top || (h > neck && off > BODY.headWide)) continue;
      out.push({ p: o, d, head: h > neck });
    }
    return out.sort((a, b) => a.d - b.d);
  }

  private swing(p: Person): void {
    p.cd = GUNS.hammer.cd;
    const y = this.eye(p) - 0.3;
    this.events.push({ t: 'shot', id: p.id, gun: 'hammer', x: p.x, y, z: p.z, ends: [] });
    for (const o of this.s.people) {
      if (o.hp <= 0 || o.team === p.team || Math.abs(o.y - p.y) > 1.2) continue;
      const dx = o.x - p.x, dz = o.z - p.z, d = Math.hypot(dx, dz) || 1e-4;
      if (d > HAMMER.reach || (dx * Math.sin(p.yaw) - dz * Math.cos(p.yaw)) / d < Math.cos(HAMMER.arc)) continue;
      if (!clear(p.x, y, p.z, o.x, o.y + 0.7, o.z)) continue;
      // From behind it takes one blow.
      const back = (dx * Math.sin(o.yaw) - dz * Math.cos(o.yaw)) / d > 0.6;
      o.vx += (dx / d) * HAMMER.push;
      o.vz += (dz / d) * HAMMER.push;
      this.hurt(o, GUNS.hammer.dmg * (back ? 2.7 : 1), p.id, 'hammer', false);
    }
  }

  private throwPin(p: Person): void {
    p.cd = GUNS.pinMine.cd;
    p.bag.pinMine--;
    const dx = Math.sin(p.yaw), dz = -Math.cos(p.yaw);
    const down = p.pitch < -0.2 ? this.eye(p) / Math.tan(-p.pitch) : PIN.throw;
    const d = Math.max(0.2, Math.min(PIN.throw, down, cast(p.x, 0.5, p.z, dx, 0, dz, PIN.throw) - 0.25));
    const x = p.x + dx * d, z = p.z + dz * d;
    this.s.pins.push({ id: this.s.nextId++, by: p.id, x, z, y: coverAt(Math.floor(x), Math.floor(z)), arm: PIN.arm });
    this.events.push({ t: 'shot', id: p.id, gun: 'pinMine', x: p.x, y: 0.5, z: p.z, ends: [] });
    if (!p.bag.pinMine) this.take(p, p.main ?? p.pistol);
  }

  /** Throws what is in hand, far or short. */
  private toss(p: Person, far: boolean): void {
    const what = p.hand as TossId, v = far ? FLY.full : FLY.short, up = lift(p.pitch), y = this.eye(p);
    const dx = Math.sin(p.yaw), dz = -Math.cos(p.yaw), ahead = Math.max(0, Math.min(0.35, cast(p.x, y, p.z, dx, 0, dz, 0.6) - 0.15));
    p.cd = GUNS[what].cd;
    p.bag[what]--;
    this.s.flying.push({ id: this.s.nextId++, by: p.id, what, x: p.x + dx * ahead, y, z: p.z + dz * ahead, vx: dx * Math.cos(up) * v + p.vx * 0.4, vy: Math.sin(up) * v, vz: dz * Math.cos(up) * v + p.vz * 0.4, t: FLY.fuse });
    this.events.push({ t: 'shot', id: p.id, gun: what, x: p.x, y, z: p.z, ends: [] });
    if (!p.bag[what]) this.take(p, p.main ?? p.pistol);
  }

  /** What was thrown flies, bounces off walls, covers and the ground, and goes off. */
  private fly(): void {
    const s = this.s;
    for (const c of s.clouds) c.t -= DT;
    s.clouds = s.clouds.filter((c) => c.t > 0);
    for (const q of [...s.flying]) {
      q.t -= DT;
      q.vy -= FLY.gravity * DT;
      const hits = (x: number, z: number): boolean => isWall(Math.floor(x), Math.floor(z)) || coverAt(Math.floor(x), Math.floor(z)) > q.y;
      let knock = false;
      if (hits(q.x + q.vx * DT, q.z)) { q.vx *= -FLY.bounce; q.vz *= 0.8; knock = true; } else q.x += q.vx * DT;
      if (hits(q.x, q.z + q.vz * DT)) { q.vz *= -FLY.bounce; q.vx *= 0.8; knock = true; } else q.z += q.vz * DT;
      q.y += q.vy * DT;
      const floor = coverAt(Math.floor(q.x), Math.floor(q.z)) + 0.1;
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
      else {
        this.events.push({ t: 'boom', x: q.x, y: q.y, z: q.z, big: false });
        for (const o of s.people) {
          const d = Math.hypot(o.x - q.x, o.z - q.z);
          // The thrower too, but nobody else of the team.
          if (o.hp <= 0 || (o.team === s.people[q.by].team && o.id !== q.by) || d > BLAST.r || !clear(q.x, q.y + 0.3, q.z, o.x, o.y + 0.7, o.z)) continue;
          this.hurt(o, GUNS.errorNade.dmg * (1 - (d / BLAST.r) ** 1.4), q.by, 'errorNade', false);
        }
      }
    }
  }
  private white(q: Flying): void {
    const s = this.s;
    this.events.push({ t: 'white', x: q.x, y: q.y, z: q.z });
    for (const o of s.people) {
      const dx = q.x - o.x, dz = q.z - o.z, d = Math.hypot(dx, dz), y = this.eye(o);
      if (o.hp <= 0 || (o.team === s.people[q.by].team && o.id !== q.by) || d > WHITE.r || !clear(o.x, y, o.z, q.x, q.y + 0.25, q.z)) continue;
      const looks = d < 0.6 || (dx * Math.sin(o.yaw) - dz * Math.cos(o.yaw)) / d > 0.45;
      const secs = (looks ? WHITE.secs : WHITE.away) * (1 - 0.65 * (d / WHITE.r)) * (o.night ? NIGHT.white : 1);
      o.white = Math.max(o.white, secs);
    }
  }

  private pins(): void {
    const s = this.s;
    for (const q of [...s.pins]) {
      q.arm -= DT;
      const by = s.people[q.by];
      if (q.arm > 0 || !s.people.some((o) => o.hp > 0 && o.team !== by.team && Math.hypot(o.x - q.x, o.z - q.z) < PIN.near && Math.abs(o.y - q.y) < 0.6)) continue;
      s.pins.splice(s.pins.indexOf(q), 1);
      this.events.push({ t: 'boom', x: q.x, y: q.y, z: q.z, big: false });
      for (const o of s.people) {
        const d = Math.hypot(o.x - q.x, o.z - q.z);
        if (o.hp <= 0 || o.team === by.team || d > PIN.blast || !clear(q.x, q.y + 0.4, q.z, o.x, o.y + 0.6, o.z)) continue;
        this.hurt(o, GUNS.pinMine.dmg * (1 - 0.7 * (d / PIN.blast)), q.by, 'pinMine', false);
      }
    }
  }

  private bomb(): void {
    const s = this.s, b = s.bomb;
    if (b.state === 'held') { const p = s.people[b.by]; b.x = p.x; b.z = p.z; }
    if (b.state !== 'set' || s.phase !== 'live') return;
    b.t -= DT;
    if (b.t > 0) return;
    b.state = 'gone';
    this.events.push({ t: 'boom', x: b.x, y: 0, z: b.z, big: true });
    for (const o of s.people) {
      const d = Math.hypot(o.x - b.x, o.z - b.z);
      if (o.hp > 0 && d < RULES.blast) this.hurt(o, RULES.blastDmg * (1 - d / RULES.blast), -1, 'bomb', false);
    }
  }

  private hurt(o: Person, dmg: number, by: number, gun: GunId | 'bomb', head: boolean): void {
    if (o.hp <= 0) return;
    if (o.armor > 0 && gun !== 'bomb' && (!head || o.helmet)) {
      const off = Math.min(o.armor, dmg * ARMOR.takes * (1 - GUNS[gun].bite));
      o.armor = Math.round(o.armor - off);
      dmg -= off;
    }
    dmg = Math.min(o.hp, Math.max(1, Math.round(dmg)));
    o.hp -= dmg;
    this.events.push({ t: 'hit', id: o.id, by, dmg, head });
    if (o.hp > 0) return;
    o.deaths++;
    o.work = 0;
    if (by >= 0 && by !== o.id) { this.s.people[by].kills++; this.earn(this.s.people[by], MONEY.kill); }
    this.drop(o);
    const b = this.s.bomb;
    if (b.state === 'held' && b.by === o.id) { b.state = 'down'; b.x = o.x; b.z = o.z; }
    // On top of a cover nobody else could reach it.
    if (b.state === 'down' && coverAt(Math.floor(b.x), Math.floor(b.z)) > 0) { const q = { x: b.x, z: b.z }; pushOut(q, 0.4, 0); if (coverAt(Math.floor(q.x), Math.floor(q.z)) === 0) Object.assign(b, q); else b.z += 1.5; }
    this.events.push({ t: 'kill', id: o.id, by, gun, head });
  }
}
