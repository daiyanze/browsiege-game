// The whole game besides the fights: days, towns, heroes, what lies on the map, and who has won. No page in here.
import { Rng } from '../../../shared/engine';
import { Battle, newBattle, type Army, type BattleState, type Leader, type Side, type Troop } from './battle';
import { BUILDS, DAY, EXTS, HEROES, HERO_COST, INCOME, KEYS, MINE, MORE, MOST_EXTS, MOST_HEROES, MOST_SKILLS, RES, SIGHT, SKILL, SKILLS, SLOTS, START, TOWNS, TRADE, UNITS, need, statsOf, worth, type BuildId, type Cost, type ExtId, type HeroId, type KeyId, type Res, type SkillId, type Stat, type Town, type UnitId } from './data';
import { DARK, ROAD, STEP, TILES, WATER, apart, around, makeWorld, route, straight, ways, xOf, yOf, type Node, type World } from './world';

export interface Hero { id: HeroId; side: Side; at: number; steps: number; level: number; xp: number; stats: Record<Stat, number>; skills: Partial<Record<SkillId, number>>; keys: KeyId[]; exts: ExtId[]; army: Army; mem: number; /** Days until a beaten one is back. */ rest: number }
export interface TownState { side: Side; kind: Town; at: number; built: BuildId[]; done: boolean; /** How many wait in each of the eight dwellings. */ stock: number[]; guard: Army }
export interface Player { town: Town; res: Record<Res, number>; seen: number[]; /** Days since it has had no town. */ lost: number; /** Bytes of the computer, against those of the player. */ gain: number; /** What it has beaten in fights so far, by worth. Games kept from before do not have it. */ beat?: number }
export interface Cart { side: Side; to: HeroId; army: Army; days: number }
/** Who is in a fight: a hero, a town (by its tile), or the ones on the map. */
export type Party = { hero?: HeroId; town?: number; node?: number };
export interface Fight { a: Party; b: Party; state: BattleState; was: [Army, Army] }
export interface GameState {
  v: 1; seed: number; rng: number; day: number; turn: Side; human: Side; hard: number;
  world: World; players: [Player, Player]; towns: [TownState, TownState]; heroes: Hero[]; carts: Cart[]; fight: Fight | null;
  /** What the player has to choose before anything else. */
  ask: Ask[]; over: -1 | Side; won: number;
  /** Two people play against each other. `human` is then whoever sits at this device, and the only thing that is not the same on both. */
  both?: boolean;
}
export type Ask = { k: 'level'; hero: HeroId; level: number; stat: Stat; of: SkillId[] } | { k: 'zip'; hero: HeroId; n: number };
export type Order =
  | { do: 'walk'; hero: HeroId; to: number } | { do: 'end' } | { do: 'build'; what: BuildId } | { do: 'buy'; slot: number; n: number; to: 'hero' | 'guard' }
  | { do: 'camp'; hero: HeroId; n: number } | { do: 'better'; hero: HeroId | null; slot: number } | { do: 'move'; from: Spot; to: Spot; half?: boolean } | { do: 'drop'; at: Spot }
  | { do: 'hire'; id: HeroId } | { do: 'trade'; buy?: Exclude<Res, 'bytes'>; sell?: Exclude<Res, 'bytes'>; n: number } | { do: 'send'; to: HeroId } | { do: 'choose'; n: number };
/** One place of an army: of a hero, or of those who stay in the town. */
export type Spot = { hero: HeroId | null; slot: number };
export type News =
  | { k: 'day'; day: number } | { k: 'patch' } | { k: 'walk'; hero: HeroId; path: number[] } | { k: 'take'; hero: HeroId; node: Node } | { k: 'fight' }
  | { k: 'xp'; hero: HeroId; n: number } | { k: 'level'; hero: HeroId; level: number } | { k: 'beaten'; hero: HeroId } | { k: 'back'; hero: HeroId } | { k: 'cart'; hero: HeroId; ok: boolean } | { k: 'town'; side: Side; by: Side } | { k: 'over'; won: boolean };

const STATS: Stat[] = ['atk', 'def', 'pow', 'mem'];
export const TOWN_KEYS: Record<Town, [KeyId[], KeyId[]]> = { pop: [['zoom', 'fresh', 'quit'], ['copy', 'paste', 'wipe']], sys: [['shrink', 'save', 'find'], ['lock', 'undo', 'cut']] };
export const fits = (army: Army, unit: UnitId, up: boolean) => { const i = army.findIndex((t) => t && t.unit === unit && t.up === up); return i >= 0 ? i : army.findIndex((t) => !t); };
export const empty = (): Army => new Array(SLOTS).fill(null);
export const count = (a: Army) => a.reduce((s, t) => s + (t?.n ?? 0), 0);
export const put = (army: Army, t: Troop): boolean => { const i = fits(army, t.unit, t.up); if (i < 0) return false; army[i] = { ...t, n: t.n + (army[i]?.n ?? 0) }; return true; };
export const powerOf = (a: Army) => a.reduce((s, t) => s + (t ? t.n * worth(t.unit, t.up) : 0), 0);

export function newGame(seed: number, o: { hero: HeroId; hard?: number; human?: Side; foe?: HeroId; both?: boolean }): GameState {
  const rng = new Rng(seed), human = o.human ?? 0, world = makeWorld(seed), mine = HEROES[o.hero].side, kinds: [Town, Town] = o.both ? [mine, HEROES[o.foe!].side] : human === 0 ? [mine, mine === 'pop' ? 'sys' : 'pop'] : [mine === 'pop' ? 'sys' : 'pop', mine];
  const ids = Object.keys(HEROES) as HeroId[], hard = o.hard ?? 1;
  const g: GameState = {
    v: 1, seed, rng: 0, day: 1, turn: 0, human, hard, world, heroes: [], carts: [], fight: null, ask: [], over: -1, won: 0, ...(o.both && { both: true }),
    players: kinds.map((town, s) => ({ town, res: { ...START }, seen: new Array(TILES).fill(0), lost: 0, gain: s === human || o.both ? 1 : [0.7, 1, 1.8][hard] })) as [Player, Player],
    towns: kinds.map((kind, side) => ({ side, kind, at: world.towns[side], built: ['tavern', 'd1a'], done: false, stock: [UNITS[TOWNS[kind][0][0]].grow, 0, 0, 0, 0, 0, 0, 0], guard: empty() })) as unknown as [TownState, TownState],
  };
  for (const side of [0, 1] as Side[]) {
    const id = side === human ? o.hero : (o.foe ?? rng.pick(ids.filter((h) => HEROES[h].side === kinds[side])));
    const h = freshHero(id, side, world.towns[side]);
    h.army = startArmy(kinds[side], 1);
    g.heroes.push(h);
  }
  g.rng = rng.state;
  const run = new Game(g);
  for (const s of [0, 1] as Side[]) { run.look(s, g.towns[s].at, SIGHT + 1); run.rested(g.heroes[s]); }
  return g;
}
function startArmy(t: Town, k: number): Army { const [[a, b], [c]] = TOWNS[t], out = empty(); out[0] = { unit: a, up: false, n: Math.round(18 * k) }; out[1] = { unit: b, up: false, n: Math.round(8 * k) }; if (k === 1) out[2] = { unit: c, up: false, n: 3 }; return out; }
function freshHero(id: HeroId, side: Side, at: number): Hero { const k = HEROES[id]; return { id, side, at, steps: 0, level: 1, xp: 0, stats: { ...k.stats }, skills: { [k.skill]: 1 }, keys: [...k.keys], exts: [], army: empty(), mem: k.stats.mem * 10, rest: 0 }; }

export class Game {
  news: News[] = [];
  battle: Battle | null = null;
  private rng = new Rng(0);
  constructor(public g: GameState) { this.adopt(g); }
  /** Goes on from there. */
  adopt(g: GameState): void { this.g = g; this.rng.state = g.rng; this.battle = g.fight ? new Battle(g.fight.state) : null; }
  /** Who has to do something now: whoever is asked, whoever's troops are up in a fight, or whose day it is. Those of the map belong to nobody (null). */
  get now(): Side | null {
    const { fight: f, ask, turn } = this.g;
    if (f) return this.battle!.s.over >= 0 ? turn : this.sideAt(this.battle!.now.side ? f.b : f.a);
    return ask.length ? this.hero(ask[0].hero)!.side : turn;
  }

  // ---- looking things up ----------------------------------------------------------------------------
  hero(id: HeroId): Hero | undefined { return this.g.heroes.find((h) => h.id === id); }
  mine(side: Side): Hero[] { return this.g.heroes.filter((h) => h.side === side && !h.rest); }
  /** The towns of a side, its first one before any it took. */
  town(side: Side): TownState[] { const own = this.g.towns.filter((t) => t.side === side); return own.length > 1 && own[0].at !== this.g.world.towns[side] ? own.reverse() : own; }
  townAt(at: number): TownState | undefined { return this.g.towns.find((t) => t.at === at); }
  heroAt(t: number): Hero | undefined { return this.g.heroes.find((h) => h.at === t && !h.rest); }
  nodeAt(t: number): Node | undefined { return this.g.world.nodes.find((n) => n.at === t); }
  guest(t: TownState): Hero | undefined { const h = this.heroAt(t.at); return h && h.side === t.side ? h : undefined; }
  get player(): Player { return this.g.players[this.g.turn]; }
  sum(h: Hero, k: Stat | 'luck' | 'mood' | 'speed' | 'steps' | 'bytes'): number { return h.exts.reduce((s, e) => s + (EXTS[e][k] ?? 0), STATS.includes(k as Stat) ? h.stats[k as Stat] : 0); }
  full(h: Hero): number { return this.sum(h, 'mem') * 10; }
  stepsOf(h: Hero): number { const slow = Math.min(...h.army.filter((t) => t).map((t) => statsOf(t!.unit, t!.up).speed), 7); return Math.round((DAY + (slow - 4) * 5 + this.sum(h, 'steps') * 10) * (1 + (h.skills.scout ? SKILL.scout[h.skills.scout - 1] : 0) / 100)); }
  rested(h: Hero): void { h.steps = this.stepsOf(h); h.mem = Math.min(this.full(h), h.mem + 4 + this.sum(h, 'mem')); }
  mood(h: Hero): number { const kinds = new Set(h.army.filter((t) => t).map((t) => (TOWNS.pop.flat().includes(t!.unit) ? 'pop' : TOWNS.sys.flat().includes(t!.unit) ? 'sys' : 'wild'))).size; return this.sum(h, 'mood') + (kinds <= 1 ? 1 : kinds === 2 ? 0 : -1); }
  lead(h: Hero): Leader { return { id: h.id, level: h.level, atk: this.sum(h, 'atk'), def: this.sum(h, 'def'), pow: this.sum(h, 'pow'), mem: h.mem, full: this.full(h), keys: [...h.keys], skills: { ...h.skills }, luck: this.sum(h, 'luck'), mood: this.mood(h), speed: this.sum(h, 'speed'), shoots: !!HEROES[h.id].shoots }; }
  /** What all of them come to, the hero with them. */
  power(h: Hero): number { return powerOf(h.army) * (1 + 0.025 * (this.sum(h, 'atk') + this.sum(h, 'def'))) + 25 + 20 * h.level + 12 * this.sum(h, 'pow'); }

  look(side: Side, at: number, r = SIGHT): void {
    const seen = this.g.players[side].seen;
    for (let y = Math.max(0, yOf(at) - r); y <= Math.min(Math.floor(TILES / 44) - 1, yOf(at) + r); y++) for (let x = Math.max(0, xOf(at) - r); x <= Math.min(43, xOf(at) + r); x++) if ((x - xOf(at)) ** 2 + (y - yOf(at)) ** 2 <= r * r + 2) seen[y * 44 + x] = 1;
  }

  // ---- walking ---------------------------------------------------------------------------------------
  /** Those beside whom one has to stop. */
  zone(t: number): Node | undefined { return this.g.world.nodes.find((n) => n.k === 'foe' && apart(n.at, t) <= 1); }
  /** All ways of a hero. `blind` shuts what has not been seen. */
  ways(h: Hero, blind = true): { far: Float64Array; back: Int32Array } {
    const { ground, block, nodes } = this.g.world, seen = this.g.players[h.side].seen, stop = new Uint8Array(TILES), foe = new Uint8Array(TILES);
    for (const n of nodes) { stop[n.at] = 1; if (n.k === 'foe') for (const t of around(n.at)) foe[t] = 1; }
    for (const t of this.g.towns) stop[t.at] = 1;
    for (const o of this.g.heroes) if (!o.rest && o !== h) stop[o.at] = 1;
    return ways(h.at, (t) => (block[t] || ground[t] === WATER || (blind && !seen[t]) ? -1 : STEP[ground[t]]), (t) => !!stop[t], (t) => (foe[t] ? 400 : 0));
  }
  path(h: Hero, to: number, w = this.ways(h)): number[] { return w.far[to] < Infinity ? route(w.back, to) : []; }
  /** The first ones that would stand in the way there. */
  barred(path: number[]): Node | undefined { for (const t of path) { const n = this.zone(t); if (n) return n; } return undefined; }
  /** How far along it gets today. */
  today(h: Hero, path: number[]): number { let left = h.steps, at = h.at, i = 0; for (; i < path.length; i++) { left -= this.cost(at, path[i]); if (left < 0) break; at = path[i]; } return i; }
  days(h: Hero, path: number[]): number { let left = h.steps, at = h.at, d = 1; const full = this.stepsOf(h); for (const t of path) { const c = this.cost(at, t); if (left < c) { left = full; d++; } left -= c; at = t; } return d; }
  private cost(a: number, b: number): number { const c = STEP[this.g.world.ground[b]]; return straight(a, b) ? c : Math.round(c * 1.41); }

  private walk(h: Hero, to: number): boolean {
    if (h.side !== this.g.turn || h.rest || to === h.at) return false;
    const path = this.path(h, to), go: number[] = [];
    if (!path.length) return false;
    const say = () => { if (go.length) this.news.push({ k: 'walk', hero: h.id, path: go.splice(0) }); };
    let moved = false;
    for (const t of path) {
      const c = this.cost(h.at, t);
      if (h.steps < c) break;
      const o = this.heroAt(t), town = this.g.towns.find((x) => x.at === t), n = this.nodeAt(t);
      moved = true;
      if (o) { say(); if (o.side === h.side) return true; h.steps -= c; this.meet(h, { hero: o.id, town: town?.at }); return true; }
      if (n?.k === 'foe') { h.steps -= c; say(); this.meet(h, { node: n.id }); return true; }
      if (town && town.side !== h.side && count(town.guard)) { h.steps -= c; say(); this.meet(h, { town: town.at }); return true; }
      h.steps -= c; h.at = t; go.push(t);
      this.look(h.side, t);
      const foe = this.zone(t);
      if (foe) { say(); this.meet(h, { node: foe.id }); return true; }
      if (town) { say(); if (town.side !== h.side) this.seize(town, h.side); this.visit(h, town); return true; }
      if (n) { say(); this.take(h, n); return true; }
    }
    say();
    return moved;
  }
  private seize(t: TownState, by: Side): void { this.news.push({ k: 'town', side: t.side, by }); t.side = by; t.done = true; t.guard = empty(); this.judge(); }
  /** At home one learns the hotkeys of the town and gets its memory back. */
  visit(h: Hero, t: TownState): void {
    if (t.built.includes('keys1')) { this.teach(h, TOWN_KEYS[t.kind][0]); h.mem = this.full(h); }
    if (t.built.includes('keys2')) this.teach(h, TOWN_KEYS[t.kind][1]);
  }
  private teach(h: Hero, keys: KeyId[]): void { for (const k of keys) if (!h.keys.includes(k)) h.keys.push(k); }

  private take(h: Hero, n: Node): void {
    const p = this.g.players[h.side], gone = () => { this.g.world.nodes = this.g.world.nodes.filter((o) => o !== n); };
    const first = 'for' in n ? !n.for.includes(h.id) : true;
    this.news.push({ k: 'take', hero: h.id, node: { ...n, ...('for' in n ? { for: [...n.for] } : {}) } as Node });
    switch (n.k) {
      case 'mine': case 'camp': n.side = h.side; break;
      case 'pile': p.res[n.res] += n.n; gone(); break;
      case 'zip': gone(); this.ask(h, { k: 'zip', hero: h.id, n: n.n }); break;
      case 'ext': if (h.exts.length < MOST_EXTS) h.exts.push(n.ext); else { const i = h.exts.findIndex((e) => EXTS[e].rank < EXTS[n.ext].rank); if (i >= 0) h.exts[i] = n.ext; else p.res.bytes += 1000; } gone(); break;
      case 'shrine': this.teach(h, [n.key]); break;
      case 'gym': if (first) h.stats[n.stat]++; break;
      case 'well': if (first) h.mem = this.full(h); break;
    }
    if ('for' in n && first) n.for.push(h.id);
  }

  // ---- choices ---------------------------------------------------------------------------------------
  /** The computer chooses at once, the player when asked. */
  private ask(h: Hero, a: Ask): void {
    if (this.g.both || h.side === this.g.human) { this.g.ask.push(a); return; }
    this.settleAsk(a, a.k === 'zip' ? (h.level < 6 && this.g.players[h.side].res.bytes > 2500 ? 1 : 0) : this.better(h, a.of));
  }
  better(h: Hero, of: SkillId[]): number { const like: SkillId[] = HEROES[h.id].bent === 'fight' ? ['melee', 'armor', 'lead', 'ranged', 'scout', 'help', 'harm', 'trade'] : ['harm', 'help', 'armor', 'lead', 'ranged', 'scout', 'melee', 'trade']; return of.length < 2 || like.indexOf(of[0]) < like.indexOf(of[1]) ? 0 : 1; }
  private settleAsk(a: Ask, n: number): void {
    const h = this.hero(a.hero)!;
    if (a.k === 'zip') { if (n) this.xp(h, a.n * 0.6); else this.g.players[h.side].res.bytes += a.n; return; }
    const s = a.of[n];
    if (s) h.skills[s] = (h.skills[s] ?? 0) + 1;
  }
  xp(h: Hero, n: number): void {
    n = Math.round(n);
    h.xp += n;
    this.news.push({ k: 'xp', hero: h.id, n });
    while (h.xp >= need(h.level + 1)) {
      h.level++;
      const odds: [Stat, number][] = HEROES[h.id].bent === 'fight' ? [['atk', 0.38], ['def', 0.72], ['pow', 0.86], ['mem', 1]] : [['atk', 0.14], ['def', 0.3], ['pow', 0.68], ['mem', 1]], x = this.rng.next(), stat = odds.find((o) => x < o[1])![0];
      h.stats[stat]++;
      if (stat === 'mem') h.mem += 10;
      const have = Object.keys(h.skills).length, waiting = this.g.ask.filter((a) => a.k === 'level' && a.hero === h.id).length;
      const more = this.rng.shuffle(SKILLS.filter((s) => (h.skills[s] ?? 0) + waiting < 3 && (h.skills[s] || have + waiting < MOST_SKILLS)));
      // One that it has already, if there is one, and one that is new.
      const old = more.find((s) => h.skills[s]), of = old ? [old, ...more.filter((s) => s !== old && !h.skills[s]), ...more.filter((s) => s !== old && h.skills[s])].slice(0, 2) : more.slice(0, 2);
      this.news.push({ k: 'level', hero: h.id, level: h.level });
      this.ask(h, { k: 'level', hero: h.id, level: h.level, stat, of });
    }
  }

  // ---- fights ----------------------------------------------------------------------------------------
  private sideOf(p: Party): { army: Army; lead: Leader | null } {
    if (p.hero) { const h = this.hero(p.hero)!; return { army: h.army, lead: this.lead(h) }; }
    if (p.town !== undefined) return { army: this.townAt(p.town)!.guard, lead: null };
    const n = this.g.world.nodes.find((o) => o.id === p.node)!, out = empty();
    if (n.k !== 'foe') return { army: out, lead: null };
    // They stand in two to four groups.
    const groups = Math.min(n.n, n.n < 4 ? 1 : n.n < 12 ? 2 : n.n < 40 ? 3 : 4);
    for (let i = 0; i < groups; i++) out[i] = { unit: n.unit, up: n.up && i === 0, n: Math.floor(n.n / groups) + (i < n.n % groups ? 1 : 0) };
    return { army: out, lead: null };
  }
  private setUp(h: Hero, b: Party, seed: number): { a: ReturnType<Game['sideOf']>; d: ReturnType<Game['sideOf']>; state: BattleState } {
    const a = this.sideOf({ hero: h.id }), d = this.sideOf(b), town = b.town !== undefined ? this.townAt(b.town) : undefined;
    const wall = !!town?.built.includes('wall');
    return { a, d, state: newBattle(seed, a.army, d.army, a.lead, d.lead, { wall: wall ? 1 : 0, tower: wall ? 45 : 0, land: this.g.world.ground[h.at] === DARK ? 'dark' : 'grass' }) };
  }
  private meet(h: Hero, b: Party): void {
    if (b.hero && b.town !== undefined) {
      // Those in the town come out to help their hero.
      const t = this.townAt(b.town)!, d = this.hero(b.hero)!;
      t.guard = t.guard.map((x) => (x && !put(d.army, x) ? x : null));
    }
    const { a, d, state } = this.setUp(h, b, this.rng.int(2 ** 31));
    this.g.fight = { a: { hero: h.id }, b, state, was: [a.army.map((t) => t && { ...t }), d.army.map((t) => t && { ...t })] };
    this.battle = new Battle(state);
    this.news.push({ k: 'fight' });
  }
  /** What would come of it, from a few tries: how often one wins and how much is left of the army. */
  guess(h: Hero, b: Party, tries = 3): { win: number; left: number } {
    let win = 0, left = 0;
    for (let i = 0; i < tries; i++) {
      const { a, d, state } = this.setUp(h, b, 77 + i * 991), f = new Battle(state);
      void d;
      f.finish();
      if (f.s.over === 0) { win++; left += powerOf(f.left(0, a.army)) / Math.max(1, powerOf(a.army)); }
    }
    return { win: win / tries, left: win ? left / win : 0 };
  }
  /** After the last blow: who is left goes home, who is beaten rests. */
  settle(): void {
    const f = this.g.fight, b = this.battle;
    if (!f || !b || b.s.over < 0) return;
    const won = b.s.over, parts = [f.a, f.b];
    parts.forEach((p, i) => {
      const side = i as Side, left = b.left(side, f.was[i]), down = b.s.stacks.find((x) => x.side === side && x.kind === 'hero');
      if (p.hero) { const h = this.hero(p.hero)!; h.mem = b.s.lead[side]!.mem; h.army = left; void down; } else if (p.town !== undefined) this.townAt(p.town)!.guard = left; else { const n = this.g.world.nodes.find((o) => o.id === p.node); if (n?.k === 'foe') n.n = Math.max(1, count(left)); }
    });
    const w = parts[won], l = parts[1 - won], killed = powerOf(f.was[1 - won]) - (l.hero || l.town !== undefined || b.s.fled ? powerOf(b.left((1 - won) as Side, f.was[1 - won])) : 0);
    // Who wins gets what it beat, who loses what it took along.
    [f.a, f.b].forEach((p, i) => { const s = this.sideAt(p), foe = (1 - i) as Side; if (s !== null) this.g.players[s].beat = Math.round((this.g.players[s].beat ?? 0) + (i === won ? killed : powerOf(f.was[foe]) - powerOf(b.left(foe, f.was[foe])))); });
    const hero = w.hero ? this.hero(w.hero)! : null, at = hero?.at;
    this.g.fight = null; this.battle = null;
    if (l.node !== undefined) this.g.world.nodes = this.g.world.nodes.filter((n) => n.id !== l.node);
    if (l.hero) {
      const h = this.hero(l.hero)!, spot = h.at;
      // The winner takes the extensions, unless the other one ran.
      if (hero && !b.s.fled) while (h.exts.length && hero.exts.length < MOST_EXTS) hero.exts.push(h.exts.pop()!);
      h.army = empty(); h.rest = b.s.fled ? 2 : 5; h.at = -1; h.steps = 0;
      this.news.push({ k: 'beaten', hero: h.id });
      this.g.carts = this.g.carts.filter((c) => c.to !== h.id || c.side !== h.side || !this.home(h.side, c.army));
      if (hero && l === f.b && l.town !== undefined) this.enter(hero, spot);
    } else if (l.town !== undefined && hero) this.enter(hero, l.town);
    if (hero && won === 0 && at !== undefined && l.node !== undefined) {
      const n = this.nodeAt(hero.at), still = this.zone(hero.at);
      if (still) this.meet(hero, { node: still.id }); else if (n) this.take(hero, n);
    }
    if (hero) this.xp(hero, killed * 0.8 + (l.hero ? 150 : 0));
    this.judge();
    this.g.rng = this.rng.state;
  }
  sideAt(p: Party): Side | null { return p.hero ? this.hero(p.hero)!.side : p.town !== undefined ? this.townAt(p.town)!.side : null; }
  private home(side: Side, army: Army): boolean { const t = this.town(side)[0]; if (t) for (const x of army) if (x) put(t.guard, x); return true; }
  private enter(h: Hero, at: number): void { h.at = at; this.look(h.side, at); const t = this.g.towns.find((t) => t.at === at)!; if (t.side !== h.side) this.seize(t, h.side); this.visit(h, t); }

  private judge(): void {
    if (this.g.over >= 0) return;
    for (const s of [0, 1] as Side[]) if (!this.town(s).length && (!this.mine(s).length || this.g.players[s].lost > 7)) this.g.over = (1 - s) as Side;
    if (this.g.over >= 0) { this.g.won = this.g.day; this.news.push({ k: 'over', won: this.g.over === this.g.human }); }
  }

  // ---- the town --------------------------------------------------------------------------------------
  can(side: Side, c: Cost, times = 1): boolean { return RES.every((r) => (c[r] ?? 0) * times <= this.g.players[side].res[r]); }
  private pay(side: Side, c: Cost, times = 1): void { for (const r of RES) this.g.players[side].res[r] -= (c[r] ?? 0) * times; }
  /** Why it cannot be built, or null if it can. */
  bar(t: TownState, id: BuildId): 'built' | 'shut' | 'after' | 'done' | 'res' | null {
    const b = BUILDS[id];
    if (t.built.includes(id)) return 'built';
    if (b.not && t.built.includes(b.not)) return 'shut';
    if (!b.after.every((a) => a.split('|').some((x) => t.built.includes(x as BuildId)))) return 'after';
    if (t.done) return 'done';
    return this.can(t.side, b.cost) ? null : 'res';
  }
  growth(t: TownState, i: number): number { const id = `d${(i >> 1) + 1}${i & 1 ? 'b' : 'a'}` as BuildId; return t.built.includes(id) ? Math.max(1, Math.round(UNITS[TOWNS[t.kind][i >> 1][i & 1]].grow * (1 + (t.built.includes('wall') ? MORE.wall : 0) + (t.kind === 'pop' ? MORE.pop : 0)))) : 0; }
  unitCost(unit: UnitId, up: boolean): Cost { const u = UNITS[unit]; return { bytes: Math.round(u.cost * (up ? 1.3 : 1)), ...(u.keys ? { key: u.keys } : {}) }; }
  isUp(t: TownState, i: number): boolean { return t.built.includes(`u${(i >> 1) + 1}` as BuildId); }
  income(side: Side): Record<Res, number> {
    const out = { bytes: 0, code: 0, pixel: 0, key: 0 };
    for (const t of this.town(side)) out.bytes += t.built.includes('home3') ? INCOME.home3 : t.built.includes('home2') ? INCOME.home2 : INCOME.base;
    for (const n of this.g.world.nodes) if (n.k === 'mine' && n.side === side) out[n.res] += MINE[n.res];
    for (const h of this.mine(side)) out.bytes += (h.skills.trade ? SKILL.trade[h.skills.trade - 1] : 0) + this.sum(h, 'bytes');
    out.bytes = Math.round((out.bytes * this.g.players[side].gain) / 10) * 10;
    return out;
  }
  hirable(side: Side): HeroId[] { const t = this.town(side)[0]; return t ? (Object.keys(HEROES) as HeroId[]).filter((id) => HEROES[id].side === this.g.players[side].town && !this.hero(id)) : []; }
  /** Days for a cart from the town to that hero. */
  cartDays(t: TownState, h: Hero): number { return Math.max(1, Math.ceil(apart(t.at, h.at) / 16)); }

  private army(s: Spot): Army | null { if (s.hero) { const h = this.hero(s.hero); return h && h.side === this.g.turn && !h.rest ? h.army : null; } return this.town(this.g.turn)[0]?.guard ?? null; }
  /** Two armies can swap if both are in the town, or if two heroes stand side by side. */
  near(a: Spot, b: Spot): boolean {
    if (a.hero === b.hero) return true;
    const place = (s: Spot) => (s.hero ? this.hero(s.hero)!.at : this.town(this.g.turn)[0]?.at ?? -9);
    return a.hero && b.hero ? apart(place(a), place(b)) <= 1 : place(a) === place(b);
  }

  order(o: Order): boolean {
    const g = this.g, side = g.turn, t = this.town(side)[0];
    if (g.over >= 0 || g.fight || (g.ask.length && o.do !== 'choose')) return false;
    const ok = ((): boolean => {
      switch (o.do) {
        case 'choose': { const a = g.ask.shift(); if (!a) return false; this.settleAsk(a, o.n); return true; }
        case 'walk': { const h = this.hero(o.hero); return !!h && this.walk(h, o.to); }
        case 'end': this.end(); return true;
        case 'build': { if (!t || this.bar(t, o.what)) return false; this.pay(side, BUILDS[o.what].cost); t.built.push(o.what); t.done = true; const m = /^d(\d)([ab])$/.exec(o.what); if (m) t.stock[(+m[1] - 1) * 2 + (m[2] === 'b' ? 1 : 0)] = UNITS[TOWNS[t.kind][+m[1] - 1][m[2] === 'b' ? 1 : 0]].grow; const h = this.guest(t); if (h) this.visit(h, t); return true; }
        case 'buy': {
          if (!t || o.n < 1 || t.stock[o.slot] < o.n) return false;
          const unit = TOWNS[t.kind][o.slot >> 1][o.slot & 1], up = this.isUp(t, o.slot), c = this.unitCost(unit, up), h = this.guest(t), army = o.to === 'hero' ? h?.army : t.guard;
          if (!army || !this.can(side, c, o.n) || !put(army, { unit, up, n: o.n })) return false;
          this.pay(side, c, o.n); t.stock[o.slot] -= o.n; return true;
        }
        case 'camp': { const h = this.hero(o.hero), n = h && this.nodeAt(h.at); if (!h || h.side !== side || n?.k !== 'camp' || o.n < 1 || n.stock < o.n || !this.can(side, this.unitCost(n.unit, false), o.n) || !put(h.army, { unit: n.unit, up: false, n: o.n })) return false; this.pay(side, this.unitCost(n.unit, false), o.n); n.stock -= o.n; return true; }
        case 'better': {
          const a = this.army({ hero: o.hero, slot: o.slot }), x = a?.[o.slot], h = o.hero ? this.hero(o.hero) : null;
          if (!t || !a || !x || x.up || (h && h.at !== t.at) || !TOWNS[t.kind].flat().includes(x.unit) || !t.built.includes(`u${UNITS[x.unit].tier}` as BuildId)) return false;
          const c = { bytes: Math.round(UNITS[x.unit].cost * 0.3) * x.n };
          if (!this.can(side, c)) return false;
          this.pay(side, c); a[o.slot] = null; put(a, { ...x, up: true }); return true;
        }
        case 'move': {
          const a = this.army(o.from), b = this.army(o.to);
          if (!a || !b || (a === b && o.from.slot === o.to.slot) || !this.near(o.from, o.to)) return false;
          const x = a[o.from.slot], y = b[o.to.slot];
          if (!x) return false;
          if (o.half) { if (y && (y.unit !== x.unit || y.up !== x.up)) return false; const n = Math.floor(x.n / 2); if (!n) return false; x.n -= n; b[o.to.slot] = { ...x, n: n + (y?.n ?? 0) }; return true; }
          if (y && y.unit === x.unit && y.up === x.up) { y.n += x.n; a[o.from.slot] = null; } else { b[o.to.slot] = x; a[o.from.slot] = y; }
          return true;
        }
        case 'drop': { const a = this.army(o.at); if (!a?.[o.at.slot]) return false; a[o.at.slot] = null; return true; }
        case 'hire': {
          if (!t?.built.includes('tavern') || this.heroAt(t.at) || g.heroes.filter((h) => h.side === side).length >= MOST_HEROES || !this.hirable(side).includes(o.id) || !this.can(side, { bytes: HERO_COST })) return false;
          this.pay(side, { bytes: HERO_COST });
          const h = freshHero(o.id, side, t.at); h.army = startArmy(this.g.players[side].town, 0.4); this.rested(h); g.heroes.push(h); this.visit(h, t); return true;
        }
        case 'trade': { if (!t?.built.includes('market') || o.n < 1) return false; const p = g.players[side].res; if (o.buy) { const c = TRADE[o.buy][0] * o.n; if (p.bytes < c) return false; p.bytes -= c; p[o.buy] += o.n; } else if (o.sell) { if (p[o.sell] < o.n) return false; p[o.sell] -= o.n; p.bytes += TRADE[o.sell][1] * o.n; } else return false; return true; }
        case 'send': { const h = this.hero(o.to); if (!t?.built.includes('post') || !h || h.side !== side || h.rest || h.at === t.at || !count(t.guard)) return false; g.carts.push({ side, to: h.id, army: t.guard, days: this.cartDays(t, h) }); t.guard = empty(); return true; }
      }
    })();
    g.rng = this.rng.state;
    return ok;
  }

  // ---- days ------------------------------------------------------------------------------------------
  private end(): void {
    const g = this.g;
    if (g.turn === 0) { g.turn = 1; this.begin(1); return; }
    g.turn = 0; g.day++;
    this.news.push({ k: 'day', day: g.day });
    if (g.day % 7 === 1) this.patch();
    this.begin(0);
  }
  private begin(side: Side): void {
    const g = this.g, p = g.players[side], own = this.town(side)[0];
    if (g.day > 1) { const inc = this.income(side); for (const r of RES) p.res[r] += inc[r]; }
    for (const t of this.town(side)) t.done = false;
    p.lost = own ? 0 : p.lost + 1;
    for (const h of g.heroes.filter((h) => h.side === side)) {
      if (h.rest) { if (h.rest > 1) h.rest--; else if (own && !this.heroAt(own.at)) { h.rest = 0; h.at = own.at; h.mem = this.full(h); this.visit(h, own); this.news.push({ k: 'back', hero: h.id }); } }
      if (!h.rest) { this.rested(h); const t = this.g.towns.find((t) => t.at === h.at && t.side === side); if (t) this.visit(h, t); }
    }
    for (const c of g.carts.filter((c) => c.side === side)) if (--c.days <= 0) {
      g.carts.splice(g.carts.indexOf(c), 1);
      const h = this.hero(c.to), army = c.army.filter((x) => x && !(h && !h.rest && put(h.army, x)));
      if (army.length) this.home(side, army);
      this.news.push({ k: 'cart', hero: c.to, ok: !army.length });
    }
    this.judge();
  }
  /** Every seventh day there are new ones everywhere. */
  private patch(): void {
    this.news.push({ k: 'patch' });
    for (const t of this.g.towns) for (let i = 0; i < 8; i++) t.stock[i] += this.growth(t, i);
    for (const n of this.g.world.nodes) { if (n.k === 'camp') n.stock = Math.min(UNITS[n.unit].grow * 3, n.stock + UNITS[n.unit].grow); if (n.k === 'foe') n.n = Math.max(n.n, Math.round(n.n * 1.07)); if (n.k === 'well') n.for = []; }
  }
}
export { ROAD, KEYS };
