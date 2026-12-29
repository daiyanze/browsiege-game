// The rules. Everybody, the computer's lords too, acts only through `give`. Chance comes only from the seed and the state is plain data.
import { Rng, clamp } from '../engine';
import { CALM, CAP, CARRY, CITIES, DAYS, EARNS, EXTRA, FORMS, FRIENDS, HOLDS, INCOME, JOBS, LORDS, NEUTRAL, PEOPLE, PRICES, ROADS, SKILLS, START, TICKS, TRUCE, WAR, type Form, type Job, type Plot, type Skill, type Stat } from './data';

export interface City { side: number; troops: number; spirit: number; shop: number; plant: number; wall: number; stars: number }
export interface Officer {
  side: number;
  /** The city one is in, or -1 in an army or not found yet. */
  city: number;
  /** Whose prisoner, or -1. */
  jail: number;
  loyal: number;
  /** How far each kind of move has come. A level for every 100. */
  skills: number[];
}
export interface Army {
  id: number; side: number; who: number[]; form: Form; troops: number; first: number; spirit: number; days: number;
  x: number; y: number;
  /** Where it still has to go, point by point. */
  path: [number, number][];
  from: number; to: number;
  /** Steps for which it stands still and cannot strike. */
  frozen: number;
  /** Beaten or sent home: it does not fight any more. */
  home: boolean;
  fights: boolean;
  /** The army it last fought, so that one fight is told once. */
  foe: number;
  /** Which way it looks. */
  a: number;
}
export type Order =
  | { do: 'work'; city: number; who: number; job: Job }
  | { do: 'march'; city: number; who: number[]; form: Form; troops: number; to: number }
  | { do: 'turn'; army: number; to: number }
  | { do: 'plot'; who: number; kind: Plot; army: number }
  | { do: 'gift' | 'truce'; who: number; to: number }
  | { do: 'lure' | 'talk'; who: number; whom: number };
export type Given = Order & { side: number; cost: number; day: number; done?: boolean };
export interface Hit { who: number; skill: Skill; n: number }
/** What happened, in the order it did. `a` and `b` are sides, `n` a number. */
export interface Event { day: number; kind: 'work' | 'found' | 'coins' | 'nothing' | 'left' | 'fight' | 'siege' | 'fell' | 'beaten' | 'rout' | 'caught' | 'plot' | 'gift' | 'truce' | 'refused' | 'lured' | 'talked' | 'gone' | 'hungry' | 'back'; a?: number; b?: number; city?: number; who?: number; whom?: number; job?: Job; plot?: Plot; ok?: boolean; n?: number }
export interface Chain { side: number; x: number; y: number; tx: number; ty: number; hits: Hit[]; total: number; froze: boolean }
export interface Side { bytes: number; power: number; out: boolean }
export interface State {
  v: 1; seed: number; turn: number; me: number; level: number; phase: 'plan' | 'run' | 'over'; tick: number; won: number;
  cities: City[]; people: Officer[]; armies: Army[]; sides: Side[]; warm: number[][]; truce: number[][];
  orders: Given[]; log: Event[]; offers: number[]; next: number;
  /** The most cities the player ever had, and for the end. */
  took: number; captured: number;
}

const bent = (a: number, b: number): [number, number][] => {
  const A = CITIES[a], B = CITIES[b];
  const side = ((a * 7 + b * 13) % 5 - 2) * 0.05;
  const mx = (A.x + B.x) / 2 - (B.y - A.y) * side, my = (A.y + B.y) / 2 + (B.x - A.x) * side;
  return Array.from({ length: 13 }, (_, i) => { const t = i / 12, u = 1 - t; return [u * u * A.x + 2 * u * t * mx + t * t * B.x, u * u * A.y + 2 * u * t * my + t * t * B.y]; });
};
/** The points of every road, from its first city to its second. */
export const LINES = ROADS.map(([a, b]) => bent(a, b));
const line = (a: number, b: number): [number, number][] => { const i = ROADS.findIndex(([p, q]) => (p === a && q === b) || (p === b && q === a)); return ROADS[i][0] === a ? LINES[i] : [...LINES[i]].reverse(); };
export const near = (c: number): number[] => ROADS.flatMap(([a, b]) => (a === c ? [b] : b === c ? [a] : []));
export const long = (path: [number, number][]) => path.reduce((n, p, i) => (i ? n + Math.hypot(p[0] - path[i - 1][0], p[1] - path[i - 1][1]) : 0), 0);

const FRIEND = new Set(FRIENDS.flatMap(([a, b]) => { const i = PEOPLE.findIndex((p) => p.hero === a), k = PEOPLE.findIndex((p) => p.hero === b); return [`${i} ${k}`, `${k} ${i}`]; }));
export const friends = (a: number, b: number) => FRIEND.has(`${a} ${b}`);
export const LORD = LORDS.map((h) => PEOPLE.findIndex((p) => p.hero === h));
export const isLord = (i: number) => LORD.includes(i);
export const levelOf = (v: number) => Math.min(3, Math.floor(v / 100));

/** Someone who fights: an army, or the soldiers inside a city. */
interface Unit { side: number; who: number[]; form: Form; troops: number; spirit: number; x: number; y: number; army?: Army; city?: number }

export class Sim {
  private rng: Rng;
  /** For the screen: moves since it last looked. */
  chains: Chain[] = [];
  constructor(public s: State) { this.rng = new Rng(s.seed); }

  static start(seed: number, me = 0, level = 1): Sim {
    const s: State = {
      v: 1, seed, turn: 0, me, level, phase: 'plan', tick: 0, won: -1,
      cities: CITIES.map((c) => ({ side: c.side, troops: c.side < 0 ? NEUTRAL.troops + NEUTRAL.perSize * c.size : START.troops + START.perSize * c.size + (START.extra[c.side] ?? 0), spirit: 60, shop: START.shop + START.perShop * c.size, plant: START.plant + START.perShop * c.size, wall: 1100 + 500 * c.size, stars: 75 })),
      people: PEOPLE.map((p) => ({ side: p.at < 3 ? p.at : -1, city: p.at >= 10 && p.at < 99 ? p.at - 10 : -1, jail: -1, loyal: 80, skills: p.skills.map((n) => n * 100 + (n ? 20 : 0)) })),
      armies: [], sides: LORDS.map(() => ({ bytes: START.bytes, power: START.power, out: false })),
      warm: LORDS.map(() => LORDS.map(() => 40)), truce: LORDS.map(() => LORDS.map(() => 0)), orders: [], log: [], offers: [], next: 1, took: 2, captured: 0,
    };
    const g = new Sim(s);
    s.people.forEach((o, i) => { if (o.side >= 0) { const own = CITIES.flatMap((c, k) => (c.side === o.side ? [k] : [])).sort((a, b) => CITIES[b].size - CITIES[a].size); o.city = own[[0, 1, 3].includes(i % 5) ? 0 : 1]; o.loyal = isLord(i) ? 100 : 74 + g.rng.int(20); } });
    LORDS.forEach((_, i) => { if (i !== me) s.truce[i][me] = s.truce[me][i] = CALM[level]; });
    s.seed = g.rng.state;
    return g;
  }
  /** A copy to try things on or to keep. */
  save(): State { this.s.seed = this.rng.state; return JSON.parse(JSON.stringify(this.s)); }

  // ---- looking ----------------------------------------------------------------------------------------
  cities(side: number): number[] { return this.s.cities.flatMap((c, i) => (c.side === side ? [i] : [])); }
  staff(city: number): number[] { return this.s.people.flatMap((o, i) => (o.city === city && o.jail < 0 && o.side === this.s.cities[city].side ? [i] : [])); }
  at(side: number): number[] { return this.s.people.flatMap((o, i) => (o.side === side && o.jail < 0 ? [i] : [])); }
  busy(who: number): boolean { return this.s.orders.some((o) => (o.do === 'march' ? o.who.includes(who) : 'who' in o && o.who === who)); }
  /** Those in a city who have nothing to do yet, best first. */
  free(side: number, stat: Stat, city = -1): number[] { return this.at(side).filter((i) => this.s.people[i].city >= 0 && (city < 0 || this.s.people[i].city === city) && !this.busy(i)).sort((a, b) => PEOPLE[b][stat] - PEOPLE[a][stat]); }
  most(side: number): number { return Math.min(9, 4 + this.cities(side).length) + (side === this.s.me ? 0 : EXTRA[this.s.level]); }
  left(side: number): number { return this.most(side) - this.s.orders.filter((o) => o.side === side).length; }
  peace(a: number, b: number): boolean { return a === b || (a >= 0 && b >= 0 && this.s.truce[a][b] > this.s.turn); }
  /** Soldiers of a city that no order has taken yet. */
  spare(city: number): number { return this.s.cities[city].troops - this.s.orders.reduce((n, o) => n + (o.do === 'march' && o.city === city ? o.troops : 0), 0); }
  total(side: number): number { return this.s.cities.reduce((n, c) => n + (c.side === side ? c.troops : 0), 0) + this.s.armies.reduce((n, a) => n + (a.side === side ? a.troops : 0), 0); }
  income(side: number): { bytes: number; power: number } {
    const k = side === this.s.me ? 1 : EARNS[this.s.level];
    let bytes = 0, power = 0;
    for (const c of this.s.cities) if (c.side === side) { bytes += c.shop * INCOME.bytes * (0.4 + c.stars / 166) * k; power += c.plant * INCOME.power * (0.4 + c.stars / 166) * k; }
    return { bytes: Math.round(bytes), power: Math.round(power - this.total(side) * INCOME.eats) };
  }
  /** The cities on the way, over one's own land only, except for the last. */
  route(side: number, from: number, to: number): number[] | null {
    const before = new Map<number, number>([[from, -1]]), dist = new Map<number, number>([[from, 0]]), open = [from];
    while (open.length) {
      open.sort((a, b) => dist.get(a)! - dist.get(b)!);
      const c = open.shift()!;
      if (c === to) break;
      if (c !== from && this.s.cities[c].side !== side) continue;
      for (const n of near(c)) { const d = dist.get(c)! + long(line(c, n)); if (d < (dist.get(n) ?? Infinity)) { dist.set(n, d); before.set(n, c); if (!open.includes(n)) open.push(n); } }
    }
    if (!before.has(to) || from === to) return null;
    const out = [to];
    while (out[0] !== from) out.unshift(before.get(out[0])!);
    return out;
  }
  path(side: number, from: number, to: number): [number, number][] | null { const r = this.route(side, from, to); return r && r.slice(1).flatMap((c, i) => line(r[i], c).slice(i ? 1 : 0)); }
  days(side: number, from: number, to: number, form: Form): number { const p = this.path(side, from, to); return p ? Math.max(1, Math.round((long(p) - (this.s.cities[to].side === side ? 0 : WAR.gate)) / (WAR.speed * FORMS[form].speed))) : 0; }
  /** Where an army from here could go. */
  goals(side: number, from: number): number[] { return CITIES.flatMap((_, i) => (i !== from && !(this.s.cities[i].side !== side && this.peace(side, this.s.cities[i].side)) && this.route(side, from, i) ? [i] : [])); }
  holds(who: number[]): number { return who.length ? Math.round(Math.max(...who.map((i) => PEOPLE[i].lead)) * HOLDS / 100) * 100 : 0; }
  /** Who goes first leads: the one with the most command. */
  ranked(who: number[]): number[] { return [...who].sort((a, b) => PEOPLE[b].lead - PEOPLE[a].lead); }
  private worth(u: Unit): [atk: number, def: number] {
    const lead = u.who.length ? Math.max(...u.who.map((i) => PEOPLE[i].lead)) : 40, might = u.who.length ? Math.max(...u.who.map((i) => PEOPLE[i].might)) : 40;
    const f = FORMS[u.form], heart = 0.6 + u.spirit / 170;
    return [((lead + might) / 150) * f.atk * heart, (lead / 72) * f.def * heart];
  }
  /** How an attack would go, roughly. Above 1 is better for the attacker. */
  odds(who: number[], form: Form, troops: number, spirit: number, city: number): number {
    if (!who.length || troops <= 0) return 0;
    const c = this.s.cities[city];
    const [a, d] = this.worth({ side: 0, who, form, troops, spirit, x: 0, y: 0 });
    const [b, e] = this.worth(this.inside(city));
    const help = 1 + 0.12 * (Math.min(5, who.length) - 1);
    // Either all soldiers or the wall have to go, whichever is sooner, while the city strikes back.
    const mine = troops ** 0.7 * WAR.hit * a * help, theirs = Math.max(1, c.troops) ** 0.7 * WAR.hit * b * 0.9 * (1 + 0.12 * Math.min(2, this.staff(city).length));
    const need = Math.min((c.troops / (mine * WAR.inside)) * e * 1.25, c.wall / (mine * WAR.wall * FORMS[form].siege));
    return (troops * 0.75 * d) / Math.max(1, theirs * need);
  }
  inside(i: number): Unit { const c = this.s.cities[i]; const who = this.ranked(c.side < 0 ? this.s.people.flatMap((o, k) => (o.city === i && o.side < 0 && o.jail < 0 ? [k] : [])) : this.staff(i)).slice(0, 3); return { side: c.side, who, form: 'ring', troops: c.troops, spirit: c.spirit, x: CITIES[i].x, y: CITIES[i].y - 12, city: i }; }

  /** What a job would bring: a number, or for a search the chance in a hundred. */
  brings(job: Job, who: number, city: number): number {
    const p = PEOPLE[who], c = this.s.cities[city], v = p[JOBS[job].stat], size = CITIES[city].size;
    if (job === 'shop' || job === 'plant') return Math.min(Math.round(10 + v * 0.36), CAP.shop * size - c[job]);
    if (job === 'wall') return Math.min(Math.round(100 + v * 4), CAP.wall * (size + 1) - c.wall);
    if (job === 'recruit') return Math.round((400 + v * 18) * (0.4 + c.stars / 130) / 10) * 10;
    if (job === 'drill') return Math.min(Math.round(6 + v * 0.16), CAP.spirit - c.spirit);
    return Math.round(10 + v * 0.6);
  }
  price(o: Order): number {
    return o.do === 'work' ? (o.job === 'recruit' ? Math.round(this.brings('recruit', o.who, o.city) * PRICES.soldier) : JOBS[o.job].cost) : o.do === 'gift' ? PRICES.gift : o.do === 'lure' ? PRICES.lure : 0;
  }
  /** The chance of something said or schemed, in a hundred. */
  chance(o: Order): number {
    if (!('who' in o) || Array.isArray(o.who)) return 100;
    const p = PEOPLE[o.who];
    if (o.do === 'plot') {
      if (o.kind === 'cheer') return 100;
      const a = this.s.armies.find((x) => x.id === o.army);
      const their = a ? Math.max(...a.who.map((i) => PEOPLE[i].wit)) : 50;
      return Math.round(clamp((o.kind === 'fake' ? 34 : 52) + (p.wit - their) * 0.9, 5, 90));
    }
    if (o.do === 'truce') return Math.round(clamp(this.s.warm[o.to][this.sideOf(o.who)] * 0.9 + p.craft * 0.3 - 18 + (this.total(this.sideOf(o.who)) > this.total(o.to) ? 14 : -8), 5, 95));
    if (o.do === 'lure') return Math.round(clamp((78 - this.s.people[o.whom].loyal) * 2 + p.craft * 0.3, 0, 80));
    if (o.do === 'talk') return Math.round(clamp((100 - this.s.people[o.whom].loyal) * 0.9 + p.craft * 0.4, 5, 90));
    return 100;
  }
  private sideOf(i: number): number { return this.s.people[i].side; }

  // ---- orders -----------------------------------------------------------------------------------------
  /** False when the order cannot be given. */
  give(side: number, o: Order): boolean {
    const s = this.s, cost = this.price(o);
    if (s.phase !== 'plan' || s.sides[side].out || this.left(side) <= 0 || s.sides[side].bytes < cost) return false;
    const mine = (i: number) => s.people[i]?.side === side && s.people[i].jail < 0 && s.people[i].city >= 0 && !this.busy(i);
    let power = 0;
    if (o.do === 'work') { if (s.cities[o.city]?.side !== side || !mine(o.who) || s.people[o.who].city !== o.city || this.brings(o.job, o.who, o.city) <= 0 || s.orders.some((x) => x.do === 'work' && x.city === o.city && x.job === o.job)) return false; }
    else if (o.do === 'march') {
      power = Math.round(o.troops * CARRY.cost);
      if (s.cities[o.city]?.side !== side || !o.who.length || o.who.length > 5 || new Set(o.who).size !== o.who.length || !o.who.every((i) => mine(i) && s.people[i].city === o.city)) return false;
      if (o.troops < 500 || o.troops > this.spare(o.city) || o.troops > this.holds(o.who) || s.sides[side].power < power || !this.goals(side, o.city).includes(o.to)) return false;
    } else if (o.do === 'turn') { const a = s.armies.find((x) => x.id === o.army); if (!a || a.side !== side || a.home || s.orders.some((x) => x.do === 'turn' && x.army === o.army) || (s.cities[o.to].side !== side)) return false; }
    else if (!mine(o.who)) return false;
    else if (o.do === 'plot') { const a = s.armies.find((x) => x.id === o.army); if (!a || a.home || (o.kind === 'cheer' ? a.side !== side : a.side === side || this.peace(side, a.side)) || s.orders.some((x) => x.side === side && x.do === 'plot' && x.army === o.army && x.kind === o.kind)) return false; }
    else if (o.do === 'gift' || o.do === 'truce') { if (o.to === side || s.sides[o.to].out || s.orders.some((x) => x.side === side && x.do === o.do && x.to === o.to) || (o.do === 'truce' && this.peace(side, o.to))) return false; }
    else if (o.do === 'lure') { const w = s.people[o.whom]; if (w.side < 0 || w.side === side || w.jail >= 0 || w.city < 0 || isLord(o.whom) || this.chance(o) <= 0) return false; }
    else if (o.do === 'talk') { if (s.people[o.whom].jail !== side) return false; }
    s.sides[side].bytes -= cost;
    s.sides[side].power -= power;
    const day = o.do === 'work' ? 3 + this.rng.int(6) : o.do === 'plot' ? 2 : 2 + this.rng.int(5);
    s.orders.push({ ...o, side, cost, day } as Given);
    return true;
  }
  /** Takes back the last order that fits. */
  cancel(side: number, fits: (o: Given) => boolean): boolean {
    const { s } = this;
    const i = s.orders.findIndex((o) => o.side === side && fits(o));
    if (i < 0 || s.phase !== 'plan') return false;
    const [o] = s.orders.splice(i, 1);
    s.sides[side].bytes += o.cost;
    if (o.do === 'march') s.sides[side].power += Math.round(o.troops * CARRY.cost);
    return true;
  }
  /** Done at once and without an order. */
  reward(side: number, who: number): boolean { const o = this.s.people[who]; if (this.s.phase !== 'plan' || o.side !== side || o.jail >= 0 || o.loyal >= 100 || this.s.sides[side].bytes < PRICES.reward) return false; this.s.sides[side].bytes -= PRICES.reward; o.loyal = Math.min(100, o.loyal + 12); return true; }
  release(side: number, who: number): boolean { const o = this.s.people[who]; if (this.s.phase !== 'plan' || o.jail !== side || this.s.orders.some((x) => x.do === 'talk' && x.whom === who)) return false; if (o.side >= 0) this.warmer(o.side, side, 15); this.flee(who); return true; }
  /** The player's answer to a lord who asks for peace. */
  answer(from: number, yes: boolean): void { this.s.offers = this.s.offers.filter((x) => x !== from); if (yes) this.makePeace(from, this.s.me); else this.warmer(from, this.s.me, -6); }
  private warmer(a: number, b: number, n: number): void { for (const [x, y] of [[a, b], [b, a]]) this.s.warm[x][y] = clamp(this.s.warm[x][y] + n, 0, 100); }
  private makePeace(a: number, b: number): void {
    const { s } = this;
    s.truce[a][b] = s.truce[b][a] = s.turn + TRUCE + 1;
    this.tell({ kind: 'truce', a, b });
    for (const x of s.armies) if (!x.home && ((x.side === a && s.cities[x.to].side === b) || (x.side === b && s.cities[x.to].side === a))) this.sendHome(x);
  }
  private tell(e: Omit<Event, 'day'>): void { this.s.log.push({ day: Math.min(DAYS, Math.floor(this.s.tick / TICKS) + 1), ...e }); }

  // ---- the ten days ---------------------------------------------------------------------------------------
  /** Everybody has given their orders: the ten days begin. */
  begin(): void {
    const { s } = this;
    if (s.phase !== 'plan') return;
    s.phase = 'run';
    s.tick = 0;
    s.log = [];
    s.offers = [];
    for (const o of s.orders) {
      if (o.do === 'march') {
        const c = s.cities[o.city], path = this.path(o.side, o.city, o.to)!, who = this.ranked(o.who);
        c.troops -= o.troops;
        for (const i of who) s.people[i].city = -1;
        s.armies.push({ id: s.next++, side: o.side, who, form: o.form, troops: o.troops, first: o.troops, spirit: Math.min(100, c.spirit + 8), days: CARRY.days, x: path[0][0], y: path[0][1], path: path.slice(1), from: o.city, to: o.to, frozen: 0, home: false, fights: false, foe: 0, a: Math.atan2(path[1][1] - path[0][1], path[1][0] - path[0][0]) });
        this.tell({ kind: 'left', a: o.side, city: o.to, who: who[0], n: o.troops });
        o.done = true;
      } else if (o.do === 'turn') { const a = s.armies.find((x) => x.id === o.army); if (a) this.sendHome(a, o.to, false); o.done = true; }
    }
  }
  /** One step. Returns false once the ten days are over. */
  step(): boolean {
    const { s } = this;
    if (s.phase !== 'run') return false;
    const day = Math.floor(s.tick / TICKS) + 1;
    if (s.tick % TICKS === 0) for (const o of s.orders) if (!o.done && (o.day <= day)) this.carryOut(o, day);
    this.move();
    this.fight();
    s.tick++;
    if (s.tick < DAYS * TICKS && s.phase === 'run') return true;
    if (s.phase === 'run') this.close();
    return false;
  }
  private carryOut(o: Given, day: number): void {
    const { s } = this;
    if (!('who' in o) || Array.isArray(o.who)) return;
    const who = o.who, me = s.people[who], lucky = () => this.rng.next() * 100 < this.chance(o);
    if (o.do === 'plot') {
      const a = s.armies.find((x) => x.id === o.army && !x.home);
      // Best in the middle of a fight. False news goes out at once.
      if (a && o.kind !== 'fake' && !a.fights && day < 7) return;
      o.done = true;
      if (!a || me.side !== o.side || (o.kind !== 'cheer' && this.peace(o.side, a.side))) return;
      const ok = lucky();
      if (ok && o.kind === 'fake') this.sendHome(a, -1, false);
      if (ok && o.kind === 'freeze') { a.frozen = TICKS * 3; a.spirit = Math.max(25, a.spirit - 10); }
      if (o.kind === 'cheer') { a.spirit = Math.min(100, a.spirit + 12 + PEOPLE[who].wit * 0.16); a.frozen = 0; }
      if (o.kind !== 'cheer') this.warmer(o.side, a.side, -4);
      return this.tell({ kind: 'plot', plot: o.kind, ok, a: o.side, b: a.side, who, whom: a.who[0] });
    }
    o.done = true;
    if (me.side !== o.side || me.jail >= 0) return;
    if (o.do === 'work') {
      const c = s.cities[o.city];
      if (c.side !== o.side) return;
      const n = this.brings(o.job, who, o.city);
      if (o.job === 'shop' || o.job === 'plant' || o.job === 'wall') { c[o.job] += Math.max(0, n); c.stars = Math.min(100, c.stars + (o.job === 'wall' ? 0 : 2)); }
      else if (o.job === 'recruit') { c.spirit = Math.round((c.spirit * c.troops + 40 * n) / Math.max(1, c.troops + n)); c.troops += n; c.stars = Math.max(10, c.stars - 5); }
      else if (o.job === 'drill') c.spirit = Math.min(CAP.spirit, c.spirit + n);
      else {
        const hidden = s.people.flatMap((x, i) => (x.side < 0 && x.city < 0 && x.jail < 0 ? [i] : []));
        if (this.rng.next() * 100 >= n) return this.tell({ kind: 'nothing', a: o.side, who, city: o.city });
        if (hidden.length && this.rng.next() < 0.7) { const f = this.rng.pick(hidden); Object.assign(s.people[f], { side: o.side, city: o.city, loyal: 72 + this.rng.int(18) }); return this.tell({ kind: 'found', a: o.side, who, whom: f, city: o.city }); }
        const coins = 120 + this.rng.int(18) * 10;
        s.sides[o.side].bytes += coins;
        return this.tell({ kind: 'coins', a: o.side, who, n: coins });
      }
      return this.tell({ kind: 'work', a: o.side, who, city: o.city, job: o.job, n });
    }
    if (o.do === 'gift' || o.do === 'truce') {
      const { to } = o;
      if (s.sides[to].out) return;
      if (o.do === 'gift') { this.warmer(o.side, to, 12 + Math.round(PEOPLE[who].craft / 10)); s.sides[to].bytes += PRICES.gift; return this.tell({ kind: 'gift', a: o.side, b: to, who }); }
      if (this.peace(o.side, to)) return;
      if (lucky()) this.makePeace(o.side, to); else { this.warmer(o.side, to, 2); this.tell({ kind: 'refused', a: o.side, b: to, who }); }
      return;
    }
    if (o.do !== 'lure' && o.do !== 'talk') return;
    const w = s.people[o.whom];
    if (o.do === 'lure') {
      const from = w.side, ok = w.city >= 0 && w.jail < 0 && from !== o.side && from >= 0 && lucky();
      this.warmer(o.side, from, -5);
      if (ok) Object.assign(w, { side: o.side, city: me.city, loyal: 70 });
      return this.tell({ kind: 'lured', a: o.side, b: from, who, whom: o.whom, ok });
    }
    if (w.jail === o.side) {
      const ok = lucky();
      if (ok) Object.assign(w, { side: o.side, city: w.city, jail: -1, loyal: 72 }); else w.loyal = Math.max(20, w.loyal - 8);
      this.tell({ kind: 'talked', a: o.side, who, whom: o.whom, ok });
    }
  }
  /** Back to a city of one's own: the one given, else the one it came from, else the nearest. */
  private sendHome(a: Army, to = -1, beaten = false): void {
    const { s } = this, own = this.cities(a.side);
    a.home = beaten || to < 0;
    if (!own.length) return;
    const far = (c: number) => Math.hypot(CITIES[c].x - a.x, CITIES[c].y - a.y);
    const goal = to >= 0 && s.cities[to].side === a.side ? to : s.cities[a.from].side === a.side ? a.from : own.sort((x, y) => far(x) - far(y))[0];
    // On the nearest road that ends there, else straight across.
    const roads = near(goal).map((c) => line(c, goal)).map((l) => { let k = 0; l.forEach((p, i) => { if (Math.hypot(p[0] - a.x, p[1] - a.y) < Math.hypot(l[k][0] - a.x, l[k][1] - a.y)) k = i; }); return { l, k, d: Math.hypot(l[k][0] - a.x, l[k][1] - a.y) }; }).sort((x, y) => x.d - y.d)[0];
    a.path = roads && roads.d < 60 ? roads.l.slice(Math.min(roads.k + 1, roads.l.length - 1)) : [[CITIES[goal].x, CITIES[goal].y]];
    a.to = goal;
  }
  private foes(a: Army): Army | null {
    let best: Army | null = null, d = WAR.reach;
    for (const b of this.s.armies) if (b.side !== a.side && !b.home && b.troops > 0 && !this.peace(a.side, b.side)) { const e = Math.hypot(a.x - b.x, a.y - b.y); if (e < d) { d = e; best = b; } }
    return best;
  }
  private gate(a: Army): boolean { const c = CITIES[a.to]; return !a.home && this.s.cities[a.to].side !== a.side && !this.peace(a.side, this.s.cities[a.to].side) && Math.hypot(a.x - c.x, a.y - c.y) <= WAR.gate + 1; }
  private move(): void {
    const { s } = this;
    for (const a of [...s.armies]) {
      a.days -= 1 / TICKS;
      if (a.days <= 0) { if (a.days > -1 / TICKS) this.tell({ kind: 'hungry', a: a.side, who: a.who[0] }); a.spirit -= 5 / TICKS; }
      if (a.frozen > 0) { a.frozen--; continue; }
      if (!a.home && (this.foes(a) || this.gate(a))) continue;
      const c = s.cities[a.to];
      if (c.side !== a.side && (a.home || this.peace(a.side, c.side))) { if (!this.cities(a.side).length) continue; this.sendHome(a, -1, a.home); }
      let go = (WAR.speed * FORMS[a.form].speed * (a.home ? 1.25 : 1)) / TICKS;
      while (go > 0 && a.path.length) {
        const [x, y] = a.path[0], d = Math.hypot(x - a.x, y - a.y);
        if (d > 0.01) a.a = Math.atan2(y - a.y, x - a.x);
        if (d <= go) { a.x = x; a.y = y; a.path.shift(); go -= d; } else { a.x += ((x - a.x) / d) * go; a.y += ((y - a.y) / d) * go; go = 0; }
        if (this.gate(a)) break;
      }
      if (!a.path.length && s.cities[a.to].side === a.side) this.enter(a);
    }
  }
  private enter(a: Army): void {
    const c = this.s.cities[a.to];
    c.spirit = Math.round((c.spirit * c.troops + Math.max(20, a.spirit) * a.troops) / Math.max(1, c.troops + a.troops));
    c.troops += Math.round(a.troops);
    for (const i of a.who) this.s.people[i].city = a.to;
    // What it did not eat goes back into the store.
    this.s.sides[a.side].power += Math.round(a.troops * CARRY.cost * clamp(a.days / CARRY.days, 0, 1));
    this.s.armies = this.s.armies.filter((x) => x !== a);
    this.tell({ kind: 'back', a: a.side, city: a.to, who: a.who[0], n: Math.round(a.troops) });
  }

  private fight(): void {
    const { s } = this, rounds: { from: Unit; to: Unit }[] = [], struck = new Set<number>();
    for (const a of s.armies) {
      const was = a.fights;
      a.fights = false;
      if (a.home || a.troops <= 0) continue;
      const u: Unit = { side: a.side, who: a.who, form: a.form, troops: a.troops, spirit: a.spirit, x: a.x, y: a.y, army: a };
      const b = this.foes(a);
      if (b) {
        a.fights = true;
        a.a = Math.atan2(b.y - a.y, b.x - a.x);
        if (a.foe !== b.id && b.foe !== a.id) this.tell({ kind: 'fight', a: a.side, b: b.side, who: a.who[0], whom: b.who[0] });
        a.foe = b.id;
        if (!a.frozen) rounds.push({ from: u, to: { side: b.side, who: b.who, form: b.form, troops: b.troops, spirit: b.spirit, x: b.x, y: b.y, army: b } });
      } else if (this.gate(a)) {
        a.fights = true;
        a.a = Math.atan2(CITIES[a.to].y - a.y, CITIES[a.to].x - a.x);
        if (!was) this.tell({ kind: 'siege', a: a.side, b: s.cities[a.to].side, city: a.to, who: a.who[0] });
        const c = this.inside(a.to);
        if (!a.frozen) rounds.push({ from: u, to: c });
        // The city strikes at one army at a time.
        if (!struck.has(a.to)) { struck.add(a.to); rounds.push({ from: c, to: u }); }
      }
    }
    for (const { from, to } of rounds) {
      const [atk] = this.worth(from), [, def] = this.worth(to);
      const n = (from.troops ** 0.7 * WAR.hit * atk) / TICKS;
      if (to.city !== undefined) { this.hurt(to, (n * WAR.inside) / (def * 1.25)); s.cities[to.city].wall -= n * WAR.wall * FORMS[from.form].siege; }
      else this.hurt(to, (n * (from.city !== undefined ? 0.9 : 1)) / def);
      this.moves(from, to, def);
    }
    for (const a of [...s.armies]) {
      if (a.home) continue;
      if (a.troops < Math.max(250, a.first * 0.08)) this.beaten(a);
      else if (a.spirit < WAR.rout) { this.sendHome(a, -1, true); a.spirit = 30; this.tell({ kind: 'rout', a: a.side, who: a.who[0], n: Math.round(a.troops) }); }
    }
    s.cities.forEach((c, i) => {
      if (c.troops > 0 && c.wall > 0) return;
      const at = s.armies.filter((a) => a.to === i && a.fights && !a.home && a.side !== c.side && Math.hypot(a.x - CITIES[i].x, a.y - CITIES[i].y) <= WAR.gate + 2).sort((x, y) => y.troops - x.troops)[0];
      if (at) this.take(at, i); else { c.troops = Math.max(0, c.troops); c.wall = Math.max(1, c.wall); }
    });
  }
  private hurt(u: Unit, n: number): void {
    if (u.army) { const a = u.army; a.troops -= n; a.spirit -= (n / Math.max(400, a.first)) * 62; } else { const c = this.s.cities[u.city!]; c.troops -= n; c.spirit = Math.max(20, c.spirit - (n / Math.max(400, c.troops)) * 25); }
  }
  /** Now and then an officer strikes out, and the others may follow with moves of the same kind. */
  private moves(from: Unit, to: Unit, def: number): void {
    const { s } = this, kinds = FORMS[from.form].skills.map((k) => SKILLS.indexOf(k)), inCity = from.city !== undefined;
    for (let i = 0; i < from.who.length; i++) {
      const can = kinds.filter((k) => s.people[from.who[i]].skills[k] >= 100);
      if (!can.length || this.rng.next() > WAR.chance * (i < 3 ? 1.15 : 0.6) * (inCity ? 0.8 : 1)) continue;
      const k = this.rng.pick(can), row = [from.who[i]];
      for (const o of this.rng.shuffle(from.who.filter((x) => x !== from.who[i]))) if (row.length < 5 && s.people[o].skills[k] >= 100 && this.rng.next() < 0.34 + levelOf(s.people[o].skills[k]) * 0.05 + (row.some((r) => friends(r, o)) ? 0.3 : 0)) row.push(o);
      const hits = row.map((who, n): Hit => {
        const p = PEOPLE[who], lv = levelOf(s.people[who].skills[k]);
        s.people[who].skills[k] = Math.min(399, s.people[who].skills[k] + 7);
        const v = SKILLS[k] === 'plan' ? p.wit * 0.75 : SKILLS[k] === 'shoot' ? (p.might + p.lead) / 2 : p.might;
        return { who, skill: SKILLS[k], n: Math.round((v * WAR.skill * (0.55 + lv * 0.25) * WAR.chain[n] * (0.55 + Math.min(1, from.troops / 9000) * 0.45)) / def) };
      });
      const total = hits.reduce((n, h) => n + h.n, 0), froze = SKILLS[k] === 'plan' && !!to.army && this.rng.next() < 0.3 + 0.1 * row.length;
      if (to.city !== undefined) { this.hurt(to, total * 0.5); s.cities[to.city].wall -= total * 0.3 * FORMS[from.form].siege; } else this.hurt(to, total);
      if (froze && to.army) to.army.frozen = Math.max(to.army.frozen, TICKS);
      this.chains.push({ side: from.side, x: from.x, y: from.y, tx: to.x, ty: to.y, hits, total, froze });
      if (this.chains.length > 40) this.chains.shift();
      return;
    }
  }
  private beaten(a: Army): void {
    const { s } = this;
    // Caught by whoever is near.
    const by = s.armies.filter((b) => b.side !== a.side && !b.home && Math.hypot(a.x - b.x, a.y - b.y) < WAR.reach + 20).map((b) => b.side)[0] ?? (this.s.cities[a.to].side !== a.side && Math.hypot(a.x - CITIES[a.to].x, a.y - CITIES[a.to].y) < 70 ? s.cities[a.to].side : -1);
    s.armies = s.armies.filter((x) => x !== a);
    this.tell({ kind: 'beaten', a: a.side, b: by, who: a.who[0] });
    for (const i of a.who) this.scatter(i, by, 0.35);
  }
  private scatter(i: number, by: number, risk: number): void {
    const o = this.s.people[i];
    if (by >= 0 && !isLord(i) && this.rng.next() < risk) { const own = this.cities(by); if (own.length) { o.jail = by; o.city = own[0]; if (by === this.s.me) this.s.captured++; this.tell({ kind: 'caught', a: by, b: o.side, whom: i }); return; } }
    this.flee(i);
  }
  private flee(i: number): void { const o = this.s.people[i], own = o.side >= 0 ? this.cities(o.side) : []; o.jail = -1; if (own.length) o.city = own[0]; else { o.side = -1; o.city = -1; } }
  private take(a: Army, i: number): void {
    const { s } = this, c = s.cities[i], from = c.side;
    const there = s.people.flatMap((o, k) => (o.city === i ? [k] : []));
    const remain = Math.max(0, c.troops);
    c.side = a.side;
    c.troops = Math.round(a.troops + remain * 0.3);
    c.spirit = Math.round(clamp(a.spirit, 30, 90));
    c.wall = Math.max(500, c.wall * 0.5);
    c.shop = Math.round(c.shop * 0.9);
    c.plant = Math.round(c.plant * 0.9);
    c.stars = Math.max(35, c.stars - 15);
    this.tell({ kind: 'fell', a: a.side, b: from, city: i, who: a.who[0] });
    if (from >= 0) {
      this.warmer(a.side, from, -12);
      const own = this.cities(from).length + 1, f = s.sides[from];
      for (const k of ['bytes', 'power'] as const) { const n = Math.round((Math.max(0, f[k]) / own) * 0.6); f[k] -= n; s.sides[a.side][k] += n; }
    } else s.sides[a.side].bytes += 200;
    for (const k of there) {
      const o = s.people[k];
      if (o.jail >= 0) { if (o.side === a.side) o.jail = -1; else if (o.side < 0) this.flee(k); else this.flee(k); if (o.side === a.side) o.city = i; continue; }
      if (from < 0) { if (this.rng.next() < 0.75) { Object.assign(o, { side: a.side, loyal: 70 + this.rng.int(15) }); this.tell({ kind: 'found', a: a.side, who: a.who[0], whom: k, city: i }); } else { o.city = -1; } } else this.scatter(k, a.side, 0.4);
    }
    for (const k of a.who) s.people[k].city = i;
    s.armies = s.armies.filter((x) => x !== a);
    // Others who were on their way here go in, or home.
    for (const b of s.armies) if (b.to === i && !b.home && b.side !== a.side && (from === b.side || this.peace(b.side, a.side))) this.sendHome(b);
    if (a.side === s.me) s.took = Math.max(s.took, this.cities(s.me).length);
    if (from >= 0 && !this.cities(from).length) this.fallen(from);
    const alive = s.sides.flatMap((x, k) => (x.out ? [] : [k]));
    if (s.sides[s.me]?.out) { s.phase = 'over'; s.won = alive.length === 1 ? alive[0] : -1; } else if (s.cities.every((x) => x.side === a.side)) { s.phase = 'over'; s.won = a.side; }
  }
  private fallen(side: number): void {
    const { s } = this;
    s.sides[side].out = true;
    s.armies = s.armies.filter((a) => a.side !== side);
    for (const o of s.people) if (o.side === side) { o.side = -1; if (o.jail < 0) o.city = -1; o.loyal = Math.min(o.loyal, 50); }
    s.orders = s.orders.filter((o) => o.side !== side || (o.done = true));
    this.tell({ kind: 'gone', a: side });
  }
  /** The end of the ten days: income, food and moods. */
  private close(): void {
    const { s } = this;
    s.sides.forEach((x, i) => {
      if (x.out) return;
      const n = this.income(i);
      x.bytes += n.bytes;
      x.power += n.power;
      if (x.power < 0) { x.power = 0; for (const c of s.cities) if (c.side === i) { c.troops = Math.round(c.troops * 0.95); c.spirit = Math.max(20, c.spirit - 8); } }
    });
    for (const c of s.cities) { c.troops = Math.round(c.troops); c.wall = Math.round(c.wall); if (c.stars < 80) c.stars++; }
    for (const a of s.armies) a.troops = Math.round(a.troops);
    s.people.forEach((o, i) => { if (o.side >= 0 && !isLord(i) && o.jail < 0 && this.rng.next() < 0.28) o.loyal = Math.max(30, o.loyal - 1 - this.rng.int(2)); });
    for (const r of s.warm) r.forEach((v, i) => { if (v < 40) r[i] = v + 1; });
    s.orders = [];
    s.turn++;
    s.phase = 'plan';
  }
}
