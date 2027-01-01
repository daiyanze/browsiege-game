// The rules. They know nothing of the page. Whoever plays, also the computer, acts through an Input;
// chance comes from the seed alone, and the state is plain data.
import { Grid, Rng } from '../../../shared/engine';
import { think } from './bots';
import * as D from './data';
import { HZ, type Change, type HeroId, type PluginId, type Point, type Skill, type Team } from './data';

export type Kind = 'hero' | 'near' | 'far' | 'cookie' | 'captcha' | 'video' | 'boss' | 'tower' | 'core' | 'decoy';
/** What lasts for a while: how strong and how long. */
export type Mark = 'stun' | 'slow' | 'haste' | 'shield' | 'guard' | 'hide' | 'safe' | 'stand' | 'ready' | 'off' | 'shell' | 'held';
export interface Unit {
  id: number; kind: Kind; team: 0 | 1 | 2; x: number; y: number; px: number; py: number; r: number;
  hp: number; max: number; atk: number; gap: number; range: number; speed: number; armor: number;
  cd: number; dead: boolean; marks: Partial<Record<Mark, [n: number, t: number]>>;
  /** Which way it looks, radians. */
  look: number; walk: number;
  /** Seconds since it was hit, since it attacked, since a hero hit it. */
  hit: number; shot: number; sore: number;
  lane: number; at: number; target: number; home: number;
  /** Seen by each side. */
  seen: [boolean, boolean];
  hero: Player | null;
}
export interface Dash { vx: number; vy: number; t: number; k: string; n: number; hits: number[] }
export interface Player {
  id: number; who: HeroId; human: boolean; level: number; xp: number; bytes: number; earned: number;
  cds: [number, number, number]; perks: number[]; plugs: { id: PluginId; level: number }[]; wait: PluginId[];
  gone: number; kills: number; deaths: number; helps: number; streak: number; dealt: number; healed: number; towers: number;
  /** Who hurt it lately, for those who helped. */
  by: Record<number, number>;
  dash: Dash | null; recall: number; pull: number; still: number; moved: number; stacks: number; stackOn: number; backup: number; count: number;
  /** What goes on for a while: a skill that keeps hitting, with the seconds left until the next. */
  busy: { k: string; left: number; next: number; n: number } | null;
  hold: number;
  mind: Mind;
}
export interface Mind { next: number; lane: number; input: Input; plan: string; goal: Point | null; foe: number; err: number; since: number }
export interface Input { mx: number; my: number; ax: number; ay: number; hit: boolean; cast: number; home: boolean; order: string }
export const idle = (): Input => ({ mx: 0, my: 0, ax: 0, ay: 0, hit: false, cast: -1, home: false, order: '' });
export interface Shot { id: number; k: string; team: 0 | 1 | 2; by: number; x: number; y: number; px: number; py: number; vx: number; vy: number; to: number; left: number; speed: number; n: number; hits: number[]; hop: number; skill: boolean; r: number }
export interface Zone { id: number; k: string; team: Team; by: number; x: number; y: number; r: number; wait: number; t: number; of: number; every: number; next: number; n: number; a: number; on: number; count: number }
export type Ev =
  | { e: 'hurt'; id: number; by: number; n: number; skill: boolean; x: number; y: number }
  | { e: 'heal'; id: number; n: number } | { e: 'miss'; id: number }
  | { e: 'cast'; id: number; slot: number; x: number; y: number; tx: number; ty: number }
  | { e: 'boom'; k: string; x: number; y: number; r: number; team: number }
  | { e: 'swing' | 'shoot' | 'level' | 'perk' | 'back' | 'home' | 'put'; id: number }
  | { e: 'bytes'; id: number; n: number; x: number; y: number }
  | { e: 'die'; id: number; by: number; kind: Kind; x: number; y: number; team: number }
  | { e: 'kill'; id: number; by: number; streak: number }
  | { e: 'tower'; team: number; lane: number; n: number } | { e: 'plug'; team: number; lane: number; by: number } | { e: 'open'; team: number } | { e: 'shut'; team: number }
  | { e: 'boss' } | { e: 'reboot'; team: number } | { e: 'turn' } | { e: 'soon'; what: 'turn' | 'boss' } | { e: 'late' } | { e: 'final' } | { e: 'wave' } | { e: 'over'; won: Team } | { e: 'said'; id: number; what: string };

export interface State {
  tick: number; next: number; units: Unit[]; players: Player[]; shots: Shot[]; zones: Zone[]; walls: { x: number; y: number; a: number; half: number; t: number; team: Team }[];
  /** Plugs that are still in, by side and lane. */
  plugs: boolean[][]; reboot: [number, number]; open: [boolean, boolean]; shut: [number, number]; pull: [number, number];
  camps: number[]; boss: number; bossSide: number; belt: 1 | -1; kills: [number, number]; won: Team | -1; call: { what: string; t: number; by: number; team: number }; picks: HeroId[];
}
export interface Settings { seed: number; hero: HeroId; level: number; /** Only for measuring: levels of both sides, and nobody human. */ bots?: [number, number]; picks?: HeroId[]; /** Which of the ten in `picks` are people. Else the first one is. */ people?: number[] }

const dist = (a: { x: number; y: number }, b: { x: number; y: number }) => Math.hypot(a.x - b.x, a.y - b.y);
export const isHero = (u: Unit): boolean => u.kind === 'hero';
export const isMob = (u: Unit): boolean => u.kind === 'near' || u.kind === 'far';
export const isStone = (u: Unit): boolean => u.kind === 'tower' || u.kind === 'core';
export const isWild = (u: Unit): boolean => u.team === 2;
const ROLES: D.Role[] = ['front', 'fight', 'shoot', 'mage', 'help'];
export const inFold = (p: { x: number; y: number }): number => D.FOLDS.findIndex(([x, y]) => Math.abs(p.x - x) < D.FOLD.w && Math.abs(p.y - y) < D.FOLD.h);

/** The ground never changes, so everybody shares it. */
export const ground = (() => {
  const g = new Grid(D.W / D.CELL, D.H / D.CELL, 160);
  for (const [x, y, w, d] of D.WALLS) g.fill(x, y, w, d, 1);
  for (const [x, y] of D.CORES) g.fill(Math.round((x - 60) / D.CELL), Math.round((y - 80) / D.CELL), 3, 4, 1);
  return g;
})();
export const clearWay = (x: number, y: number, tx: number, ty: number): boolean => ground.straight(x / D.CELL, y / D.CELL, tx / D.CELL, ty / D.CELL, 0.5);

export class Sim {
  s: State;
  rng: Rng;
  events: Ev[] = [];
  private byId = new Map<number, Unit>();

  constructor(readonly set: Settings) {
    this.rng = new Rng(set.seed);
    const sides: HeroId[][] = [[], []];
    if (set.picks) { sides[0] = set.picks.slice(0, 5); sides[1] = set.picks.slice(5); } else for (const role of ROLES) {
      // One of each kind on each side, and nobody twice.
      const two = this.rng.shuffle(D.CAST.filter((h) => D.HEROES[h].role === role));
      if (!set.bots && two[1] === set.hero) two.reverse();
      sides[0].push(two[0]); sides[1].push(two[1]);
    }
    const mine = set.bots ? -1 : sides[0].indexOf(set.hero);
    if (mine > 0) { sides[0].splice(mine, 1); sides[0].unshift(set.hero); }
    this.s = { tick: 0, next: 1, units: [], players: [], shots: [], zones: [], walls: [], plugs: [[true, true, true], [true, true, true]], reboot: [0, 0], open: [false, false], shut: [0, 0], pull: [0, 0], camps: D.CAMPS.map(() => D.CAMPING.first), boss: D.BOSS.first, bossSide: this.rng.int(2), belt: this.rng.next() < 0.5 ? 1 : -1, kills: [0, 0], won: -1, call: { what: '', t: 0, by: 0, team: 0 }, picks: sides.flat() };
    for (const team of [0, 1] as Team[]) sides[team].forEach((who, i) => {
      const p: Player = {
        id: 0, who, human: !set.bots && (set.people ?? [0]).includes(team * 5 + i), level: 1, xp: 0, bytes: D.PAY.start, earned: 0, cds: [0, 0, 0], perks: [], plugs: [], wait: [], gone: 0, kills: 0, deaths: 0, helps: 0, streak: 0, dealt: 0, healed: 0, towers: 0, by: {},
        dash: null, recall: 0, pull: 0, still: 0, moved: 0, stacks: 0, stackOn: 0, backup: 0, count: 0, busy: null, hold: 0,
        mind: { next: this.rng.next() * 0.5, lane: -1, input: idle(), plan: '', goal: null, foe: 0, err: 0, since: 0 },
      };
      const [x, y] = D.SPAWNS[team], a = (i / 5) * Math.PI * 2;
      const u = this.add('hero', team, x + Math.cos(a) * 46, y + Math.sin(a) * 90, 24, p);
      p.id = u.id;
      this.s.players.push(p);
      this.stats(u); u.hp = u.max;
    });
    for (const team of [0, 1] as Team[]) {
      for (let lane = 0; lane < 3; lane++) D.TOWERS[team][lane].forEach(([x, y], n) => {
        const u = this.add('tower', team, x, y, D.TOWER.r, null);
        Object.assign(u, { hp: D.TOWER.hp[n], max: D.TOWER.hp[n], atk: D.TOWER.atk, gap: D.TOWER.gap, range: D.TOWER.range, armor: D.TOWER.armor, lane, at: n });
      });
      const [x, y] = D.CORES[team], u = this.add('core', team, x, y, D.CORE.r, null);
      Object.assign(u, { hp: D.CORE.hp, max: D.CORE.hp, atk: D.CORE.atk, gap: D.CORE.gap, range: D.CORE.range, armor: D.CORE.armor });
    }
    this.see();
  }
  /** All there is to go on from, chance too. Who plays is in there once, and not with their body as well. */
  whole() { const { units, ...s } = this.s; return { ...s, units: units.map((u) => (u.hero ? { ...u, hero: null } : u)), rng: this.rng.state }; }
  take({ rng, ...s }: ReturnType<Sim['whole']>): void {
    const own = new Map(s.players.map((p) => [p.id, p]));
    this.s = { ...s, units: s.units.map((u) => { const hero = own.get(u.id); return hero ? { ...u, hero } : u; }) };
    this.byId = new Map(this.s.units.map((u) => [u.id, u]));
    this.rng.state = rng;
  }
  get secs(): number { return this.s.tick / HZ; }
  unit(id: number): Unit | undefined { return this.byId.get(id); }
  get heroes(): Unit[] { return this.s.units.filter(isHero); }
  private add(kind: Kind, team: 0 | 1 | 2, x: number, y: number, r: number, hero: Player | null): Unit {
    const u: Unit = { id: this.s.next++, kind, team, x, y, px: x, py: y, r, hp: 1, max: 1, atk: 0, gap: 1, range: 0, speed: 0, armor: 0, cd: 0, dead: false, marks: {}, look: team === 1 ? Math.PI : 0, walk: 0, hit: 9, shot: 9, sore: 9, lane: -1, at: 0, target: 0, home: -1, seen: [team === 0, team === 1], hero };
    this.s.units.push(u);
    this.byId.set(u.id, u);
    return u;
  }

  // ---- what somebody has -----------------------------------------------------------------------
  mark(u: Unit, k: Mark): number { return u.marks[k]?.[0] ?? 0; }
  has(u: Unit, k: Mark): boolean { return !!u.marks[k]; }
  put(u: Unit, k: Mark, n: number, t: number): void {
    if (isStone(u)) return;
    if ((k === 'stun' || k === 'slow') && this.has(u, 'safe')) return;
    if (u.hero?.who === 'capybara' && (k === 'stun' || k === 'slow')) t *= 0.65;
    if (u.kind === 'boss' && k !== 'shield') { if (k === 'stun') return; n *= 0.4; }
    const had = u.marks[k];
    if (had && k === 'shield') u.marks[k] = [Math.max(had[0], n), Math.max(had[1], t)];
    else if (!had || n >= had[0] || t > had[1]) u.marks[k] = [Math.max(n, had?.[0] ?? 0), Math.max(t, had?.[1] ?? 0)];
    if (k === 'stun' && u.hero) { u.hero.recall = 0; u.hero.pull = 0; if (u.hero.busy) u.hero.busy = null; }
  }
  plug(u: Unit, id: PluginId): number { const p = u.hero?.plugs.find((q) => q.id === id); return p ? D.PLUGINS[id][p.level - 1] : 0; }
  private perk(p: Player, slot: number, what: Change): boolean { return p.perks.length > slot && D.HEROES[p.who].perks[slot][p.perks[slot]] === what; }
  /** A skill as this one has it now. `n` is what it does. */
  skill(p: Player, slot: number): Skill & { v: number } {
    const k = D.HEROES[p.who].skills[slot], has = (c: Change) => this.perk(p, slot, c), u = this.unit(p.id)!;
    const share = k.n[0] < 1 && k.n[0] > 0;
    return {
      ...k, cd: k.cd * (has('cd') ? D.CHANGE.cd : 1) * (1 - this.plug(u, 'saver')), r: k.r * (has('wide') ? D.CHANGE.wide : 1), range: k.range * (has('far') || (has('wide') && k.range === k.r) ? D.CHANGE.far : 1),
      secs: k.secs * (has('long') ? D.CHANGE.long : 1), count: has('more') ? Math.ceil(k.count * 1.34) : k.count,
      v: (k.n[0] + k.n[1] * p.level) * (has('dmg') ? D.CHANGE.dmg : 1) * (share ? 1 : (1 + this.plug(u, 'compute')) * D.HEROES[p.who].hurt),
    };
  }
  can(p: Player, slot: number): boolean { return p.cds[slot] <= 0 && (slot < 2 || p.level >= D.ULT); }
  owed(p: Player): number { return p.perks.length < 3 && p.level >= D.PERKS_AT[p.perks.length] ? p.perks.length : -1; }
  atHome(u: Unit): boolean { return u.team < 2 && Math.hypot(u.x - D.SPAWNS[u.team as Team][0], u.y - D.SPAWNS[u.team as Team][1]) < D.HOME; }
  /** Puts together what the level and the plug-ins give. */
  private stats(u: Unit): void {
    const p = u.hero!, h = D.HEROES[p.who], b = D.BODIES[h.role], l = p.level - 1, was = u.max;
    u.max = Math.round((b.hp + b.hpUp * l) * h.tough + this.plug(u, 'cache'));
    if (was > 1) u.hp = Math.min(u.max, u.hp + Math.max(0, u.max - was));
    u.atk = (b.atk + b.atkUp * l) * h.hurt + this.plug(u, 'double');
    u.armor = b.armor + b.armorUp * l + this.plug(u, 'virus');
    u.gap = b.gap; u.range = b.range; u.speed = b.speed * (1 + this.plug(u, 'shortcut'));
  }
  price(p: Player, id: PluginId): number {
    const have = (p.plugs.find((q) => q.id === id)?.level ?? 0) + p.wait.filter((q) => q === id).length;
    return have >= 3 ? 0 : D.PRICES[have];
  }
  /** Whether there is a place for it. */
  room(p: Player, id: PluginId): boolean { const all = new Set([...p.plugs.map((q) => q.id), ...p.wait]); return all.has(id) || all.size < D.PLACES; }
  /** An order on its own, for a shop in which time stands still. */
  deal(id: number, what: string): void { const u = this.unit(id); if (u?.hero) { this.order(u, what); this.install(u); } }
  /** What was bought starts to work at home. */
  private install(u: Unit): void {
    const p = u.hero!;
    if (!p.wait.length || !(u.dead || this.atHome(u))) return;
    for (const id of p.wait) { const had = p.plugs.find((q) => q.id === id); if (had) had.level = Math.min(3, had.level + 1); else p.plugs.push({ id, level: 1 }); }
    p.wait = []; this.stats(u); this.events.push({ e: 'put', id: u.id });
  }
  private order(u: Unit, what: string): void {
    const p = u.hero!, [k, v] = what.split(':');
    if (k === 'buy') {
      const id = v as PluginId, price = this.price(p, id);
      if (price && p.bytes >= price && this.room(p, id)) { p.bytes -= price; p.wait.push(id); }
    } else if (k === 'sell') {
      const i = p.plugs.findIndex((q) => q.id === v);
      if (i >= 0) { const spent = D.PRICES.slice(0, p.plugs[i].level).reduce((a, b) => a + b, 0); p.plugs.splice(i, 1); p.bytes += Math.round(spent * 0.6); this.stats(u); u.hp = Math.min(u.hp, u.max); }
    } else if (k === 'perk') { if (this.owed(p) >= 0) { p.perks.push(+v ? 1 : 0); this.events.push({ e: 'perk', id: u.id }); } }
    else if (k === 'say' && p.human) { this.s.call = { what: v, t: 16, by: u.id, team: u.team }; this.events.push({ e: 'said', id: u.id, what: v }); }
  }

  // ---- harm and help ---------------------------------------------------------------------------
  /** Whether a building can be hurt now. */
  bare(u: Unit): boolean {
    if (u.kind === 'tower') return u.at === 0 || !this.s.units.some((t) => t.kind === 'tower' && t.team === u.team && t.lane === u.lane && t.at === 0);
    return u.kind !== 'core' || (this.s.plugs[u.team as Team].includes(false) && !this.s.open[u.team as Team]);
  }
  foe(a: { team: number }, b: Unit): boolean { return !b.dead && a.team !== b.team; }
  /** Those around a place whom this side can hurt. Skills leave buildings alone. */
  around(team: number, x: number, y: number, r: number, stones = false): Unit[] {
    return this.s.units.filter((u) => u.team !== team && !u.dead && (stones || !isStone(u)) && Math.hypot(u.x - x, u.y - y) < r + u.r);
  }
  hurt(by: Unit | null, u: Unit, n: number, skill = false, echo = false): number {
    if (u.dead || this.has(u, 'safe') || !this.bare(u)) return 0;
    const p = by?.hero ?? null;
    if (p) {
      if (p.who === 'badger') n *= 1 + 0.32 * (1 - by!.hp / by!.max);
      if (isMob(u) || isWild(u)) n *= 1 + this.plug(by!, 'cleaner');
      if (isStone(u)) n *= 1 + this.plug(by!, 'crack');
      // A building with nobody's popups before it holds out longer.
      if (isStone(u) && !this.s.units.some((m) => isMob(m) && m.team === by!.team && dist(m, u) < D.TOWER.range + 60)) n *= 0.35;
    }
    if (u.hero && by && !p) n *= 1 - this.plug(u, 'adblock');
    if (isMob(by ?? u) && u.hero) n *= 0.8;
    let armor = u.armor * (1 - (by ? this.plug(by, 'pierce') : 0));
    if (u.hero?.who === 'turtle' && u.hero.still > 0.8) armor += 40;
    n *= 100 / (100 + armor);
    n *= 1 - this.mark(u, 'guard');
    // Someone in a shell close by takes a part of it.
    if (u.hero && !echo) {
      const t = this.s.units.find((q) => q.hero && q.team === u.team && q !== u && !q.dead && this.has(q, 'shell') && dist(q, u) < this.skill(q.hero, 1).r);
      if (t) { const part = n * this.mark(t, 'shell'); n -= part; this.hurt(by, t, part * 0.6, skill, true); }
    }
    const shield = u.marks.shield;
    let left = n;
    if (shield) { const off = Math.min(shield[0], left); shield[0] -= off; left -= off; if (shield[0] <= 0) delete u.marks.shield; }
    u.hp -= left;
    u.hit = 0;
    if (p && u.hero) { u.sore = 0; u.hero.by[by!.id] = this.s.tick; by!.sore = Math.min(by!.sore, 1); }
    if (u.hero && (p || by?.kind === 'tower' || by?.kind === 'core')) { u.hero.recall = 0; u.hero.pull = 0; }
    if (p) { if (u.hero || isStone(u)) p.dealt += n; if (!skill && !echo) this.heal(by!, by!, n * this.plug(by!, 'download')); if (skill && p.who === 'fox' && u.hero) { p.bytes += 4; p.earned += 4; } }
    if (!echo && !skill && u.hero && by && !isStone(by)) { const e = this.plug(u, 'echo'); if (e) this.hurt(u, by, n * e, true, true); }
    if (u.hero && u.hp < u.max * D.BACKUP.below && u.hp > 0 && u.hero.backup <= 0 && this.plug(u, 'backup')) { u.hero.backup = D.BACKUP.again; this.put(u, 'shield', this.plug(u, 'backup'), D.BACKUP.secs); }
    if (isWild(u) && by) u.target = by.id;
    this.events.push({ e: 'hurt', id: u.id, by: by?.id ?? 0, n, skill, x: u.x, y: u.y });
    if (u.hp <= 0) this.fall(u, by);
    return n;
  }
  heal(by: Unit | null, u: Unit, n: number): void {
    if (u.dead || n <= 0) return;
    const real = Math.min(n, u.max - u.hp);
    if (real <= 0) return;
    u.hp += real;
    if (by?.hero && by !== u) by.hero.healed += real;
    if (real > 12) this.events.push({ e: 'heal', id: u.id, n: real });
  }
  private pay(p: Player, n: number): void {
    const m = this.set.bots ? D.MINDS[this.set.bots[this.teamOf(p)]].pay : p.human ? 1 : this.teamOf(p) === 1 ? D.MINDS[this.set.level].pay : 1;
    p.bytes += n * m; p.earned += n * m;
  }
  teamOf(p: Player): Team { return this.unit(p.id)!.team as Team; }
  learn(p: Player, n: number): void {
    if (p.level >= D.TOP) return;
    p.xp += n;
    while (p.level < D.TOP && p.xp >= D.need(p.level)) { p.xp -= D.need(p.level); p.level++; this.stats(this.unit(p.id)!); this.events.push({ e: 'level', id: p.id }); }
    if (p.level >= D.TOP) p.xp = 0;
  }
  private fall(u: Unit, by: Unit | null): void {
    const { s } = this;
    u.hp = 0;
    if (u.kind === 'core') { s.open[u.team as Team] = true; s.shut[u.team as Team] = D.CORE.back; s.pull[u.team as Team] = 0; this.events.push({ e: 'open', team: u.team }); return; }
    u.dead = true;
    this.events.push({ e: 'die', id: u.id, by: by?.id ?? 0, kind: u.kind, x: u.x, y: u.y, team: u.team });
    const side = by && by.team < 2 ? (by.team as Team) : u.team < 2 ? ((1 - u.team) as Team) : null;
    if (side === null) return;
    const near = this.heroes.filter((h) => h.team === side && !h.dead && dist(h, u) < D.PAY.near);
    const share = near.length > 1 ? 0.6 + 0.4 / near.length : 1;
    const split = near.length > 1 ? share * (near.length > 2 ? 0.8 : 0.92) : 1;
    if (isMob(u)) {
      const k = 1 + this.secs / 60 * 0.04;
      for (const h of near) { this.learn(h.hero!, D.MOB.xp * split); this.pay(h.hero!, D.MOB.bytes * split * k); }
      if (by?.hero) { this.pay(by.hero, D.MOB.last * k); this.events.push({ e: 'bytes', id: by.id, n: Math.round((D.MOB.bytes * split + D.MOB.last) * k), x: u.x, y: u.y }); }
    } else if (u.kind === 'cookie' || u.kind === 'captcha' || u.kind === 'video') {
      const c = D.CAMP[u.kind], k = 1 + this.secs / 60 * D.CAMPING.grow;
      s.camps[u.home] = D.CAMPING.again;
      for (const h of near) this.learn(h.hero!, c.xp * split * k);
      if (by?.hero) { this.pay(by.hero, c.bytes * k); this.events.push({ e: 'bytes', id: by.id, n: Math.round(c.bytes * k), x: u.x, y: u.y }); }
    } else if (u.kind === 'boss') {
      s.boss = D.BOSS.again; s.bossSide = 1 - s.bossSide;
      s.reboot[1 - side] = D.BOSS.reboot;
      for (const h of this.heroes) if (h.team === side) { this.learn(h.hero!, D.BOSS.xp); this.pay(h.hero!, D.BOSS.bytes); }
      this.events.push({ e: 'reboot', team: 1 - side });
    } else if (u.kind === 'tower') {
      for (const h of this.heroes) if (h.team === side) this.pay(h.hero!, D.TOWER.bytes);
      if (by?.hero) by.hero.towers++;
      this.events.push({ e: 'tower', team: u.team, lane: u.lane, n: u.at });
    } else if (u.hero) {
      const p = u.hero;
      p.deaths++; p.gone = D.back(p.level, this.secs); p.dash = null; p.busy = null; p.recall = 0; p.pull = 0; u.marks = {};
      const helped = Object.entries(p.by).filter(([, t]) => s.tick - t < 10 * HZ).map(([id]) => this.unit(+id)!).filter((h) => h?.hero && h.team === side);
      const killer = by?.hero ? by : helped.sort((a, b) => p.by[b.id] - p.by[a.id])[0] ?? null;
      s.kills[side]++;
      const worth = D.PAY.kill + Math.min(5, p.streak) * D.PAY.streak;
      if (killer) { const k = killer.hero!; k.kills++; k.streak++; this.pay(k, worth); this.events.push({ e: 'bytes', id: killer.id, n: Math.round(worth), x: u.x, y: u.y }); }
      for (const h of helped) if (h !== killer) { h.hero!.helps++; this.pay(h.hero!, D.PAY.help); }
      for (const h of new Set([...near, ...helped])) this.learn(h.hero!, (D.PAY.xp + D.PAY.xpLevel * p.level) * (near.length > 1 ? 1.3 / near.length : 1));
      this.events.push({ e: 'kill', id: u.id, by: killer?.id ?? 0, streak: killer?.hero!.streak ?? 0 });
      p.streak = 0; p.by = {};
    }
  }

  // ---- seeing ----------------------------------------------------------------------------------
  private see(): void {
    const { units } = this.s;
    for (const u of units) for (const t of [0, 1] as Team[]) {
      if (u.team === t || isStone(u)) { u.seen[t] = true; continue; }
      const fold = isHero(u) && u.shot > 1 ? inFold(u) : -1, hide = this.has(u, 'hide');
      u.seen[t] = !hide && units.some((w) => {
        if (w.team !== t || w.dead) return false;
        const d = dist(w, u);
        if (fold >= 0 && d > D.SIGHT.near && inFold(w) !== fold) return false;
        return d < (isHero(w) ? D.SIGHT.hero : isMob(w) ? D.SIGHT.mob : isStone(w) ? D.SIGHT.tower : 0);
      });
    }
  }
  /** Whom a basic attack goes for: whoever is most in the direction, or the nearest. */
  pick(u: Unit, ax: number, ay: number, range: number): Unit | null {
    const way = Math.hypot(ax, ay) > 0.05 ? Math.atan2(ay, ax) : null;
    let best: Unit | null = null, least = Infinity;
    for (const o of this.s.units) {
      if (!this.foe(u, o) || !o.seen[u.team as Team] || !this.bare(o) || (this.has(o, 'safe'))) continue;
      const d = dist(u, o) - o.r;
      if (d > range) continue;
      let cost = d + (isHero(o) ? -60 : isStone(o) ? 90 : 0) + (o.id === u.target ? -40 : 0);
      if (way !== null) { let a = Math.abs(Math.atan2(o.y - u.y, o.x - u.x) - way) % (Math.PI * 2); if (a > Math.PI) a = Math.PI * 2 - a; if (a > 1.15 && d > 40) continue; cost += a * 420; }
      if (cost < least) { least = cost; best = o; }
    }
    return best;
  }
  /** Where a skill goes when nobody aims it: length 1 is its whole range. */
  aim(u: Unit, slot: number, mx = 0, my = 0): Point {
    const p = u.hero!, k = this.skill(p, slot), reach = k.aim === 'spot' ? k.range : k.range + k.r;
    const face: Point = [Math.cos(u.look), Math.sin(u.look)];
    if (k.aim === 'mate') {
      const m = this.heroes.filter((h) => h.team === u.team && h !== u && !h.dead && dist(h, u) < k.range).sort((a, b) => a.hp / a.max - b.hp / b.max)[0];
      return m ? [(m.x - u.x) / k.range, (m.y - u.y) / k.range] : [0, 0];
    }
    if (k.use === 'go') { const d = Math.hypot(mx, my); return d > 0.1 ? [mx / d, my / d] : face; }
    if (k.use === 'heal') return [0, 0];
    const all = this.s.units.filter((o) => this.foe(u, o) && !isStone(o) && o.seen[u.team as Team] && dist(o, u) < reach + o.r);
    const o = all.sort((a, b) => dist(a, u) - (isHero(a) ? 900 : 0) - dist(b, u) + (isHero(b) ? 900 : 0))[0];
    if (!o) return k.aim === 'spot' ? [face[0] * 0.6, face[1] * 0.6] : face;
    const late = k.range > 400 ? 0.3 : 0.1, x = o.x + (o.x - o.px) * HZ * late - u.x, y = o.y + (o.y - o.py) * HZ * late - u.y, d = Math.hypot(x, y) || 1;
    if (k.use === 'block') { const q = Math.min(1, (d + 90) / k.range); return [(x / d) * q, (y / d) * q]; }
    return k.aim === 'way' ? [x / d, y / d] : [(x / d) * Math.min(1, d / k.range), (y / d) * Math.min(1, d / k.range)];
  }

  // ---- skills ----------------------------------------------------------------------------------
  private zone(z: Partial<Zone> & { k: string; x: number; y: number; r: number; t: number }, u: Unit): Zone {
    const all: Zone = { id: this.s.next++, team: u.team as Team, by: u.id, wait: 0, every: 0.5, next: 0, n: 0, a: 0, on: 0, count: 0, of: z.t, ...z };
    this.s.zones.push(all);
    return all;
  }
  private shoot(u: Unit, more: Partial<Shot> & { k: string; n: number; speed: number }): void {
    this.s.shots.push({ id: this.s.next++, team: u.team, by: u.id, x: u.x, y: u.y, px: u.x, py: u.y, vx: 0, vy: 0, to: 0, left: 1600, hits: [], hop: 0, skill: false, r: 14, ...more });
  }
  private dash(u: Unit, a: number, len: number, secs: number, k: string, n = 0): void {
    u.hero!.dash = { vx: (Math.cos(a) * len) / secs, vy: (Math.sin(a) * len) / secs, t: secs, k, n, hits: [] };
  }
  /** Moves somebody at once, but not into a wall. */
  private shove(u: Unit, a: number, len: number): void {
    if (isStone(u) || u.kind === 'boss') return;
    for (let i = 0; i < 8; i++) { u.x += (Math.cos(a) * len) / 8; u.y += (Math.sin(a) * len) / 8; this.fit(u); }
    if (u.hero) { u.hero.dash = null; u.hero.recall = 0; }
  }
  private cast(u: Unit, slot: number, ax: number, ay: number): void {
    const p = u.hero!, k = this.skill(p, slot), len = Math.hypot(ax, ay);
    const a = len > 0.02 ? Math.atan2(ay, ax) : u.look, far = Math.min(1, len) * k.range;
    const tx = u.x + Math.cos(a) * (k.aim === 'spot' ? far : k.range), ty = u.y + Math.sin(a) * (k.aim === 'spot' ? far : k.range);
    const key = `${p.who}${slot}`, boom = (x: number, y: number, r: number, name = key) => this.events.push({ e: 'boom', k: name, x, y, r, team: u.team });
    const heroes = (x: number, y: number, r: number) => this.heroes.filter((h) => h.team === u.team && !h.dead && Math.hypot(h.x - x, h.y - y) < r);
    p.cds[slot] = k.cd; p.recall = 0; p.pull = 0; u.shot = 0;
    delete u.marks.hide;
    if (len > 0.02 && k.aim !== 'self') u.look = a;
    this.events.push({ e: 'cast', id: u.id, slot, x: u.x, y: u.y, tx, ty });
    switch (key) {
      case 'elephant0': {
        const o = this.around(u.team, u.x + Math.cos(a) * 80, u.y + Math.sin(a) * 80, k.r).filter((q) => q.kind !== 'boss').sort((q, w) => +isHero(w) - +isHero(q) || dist(q, u) - dist(w, u))[0];
        if (!o) { p.cds[slot] *= 0.4; break; }
        this.hurt(u, o, k.v, true); if (!o.dead) { this.put(o, 'stun', 1, k.secs); this.shove(o, a + Math.PI, dist(o, u) + 170); }
        boom(o.x, o.y, 60); break;
      }
      case 'elephant1': this.s.walls.push({ x: tx, y: ty, a: a + Math.PI / 2, half: k.r, t: k.secs, team: u.team as Team }); boom(tx, ty, k.r); break;
      case 'elephant2': p.hold = 0.4; this.zone({ k: key, x: u.x, y: u.y, r: k.r, wait: 0.4, t: 0.1, every: 9, n: k.v, on: k.secs }, u); break;
      case 'turtle0': this.dash(u, a, k.range, 0.42, 'slide', k.v); break;
      case 'turtle1': this.put(u, 'shell', k.v, k.secs); this.put(u, 'guard', 0.3, k.secs); break;
      case 'turtle2': for (const h of heroes(u.x, u.y, k.r)) this.put(h, 'guard', k.v, k.secs); boom(u.x, u.y, k.r); break;
      case 'badger0': { const x = u.x + Math.cos(a) * k.range, y = u.y + Math.sin(a) * k.range; for (const o of this.around(u.team, x, y, k.r)) { this.hurt(u, o, k.v, true); this.put(o, 'slow', 0.3, k.secs); } p.hold = 0.18; boom(x, y, k.r); break; }
      case 'badger1': this.put(u, 'safe', 1, k.secs); this.dash(u, a, k.range, k.secs, 'dig'); break;
      case 'badger2': p.busy = { k: 'smash', left: k.count, next: 0.15, n: k.v }; break;
      case 'croc0': this.dash(u, a, k.range, 0.22, 'bite', k.v); break;
      case 'croc1': for (const o of this.around(u.team, u.x, u.y, k.r)) { this.hurt(u, o, k.v, true); this.put(o, 'slow', 0.35, k.secs); } boom(u.x, u.y, k.r); break;
      case 'croc2': p.hold = 0.35; this.zone({ k: key, x: u.x + Math.cos(a) * 150, y: u.y + Math.sin(a) * 150, r: k.r, wait: 0.35, t: 0.1, every: 9, n: k.v, a }, u); break;
      case 'penguin0': this.shoot(u, { k: 'close', n: k.v, speed: 850, vx: Math.cos(a) * 850, vy: Math.sin(a) * 850, left: k.range, hop: k.count - 1, skill: true, r: k.r }); break;
      case 'penguin1': this.dash(u, a, k.range, 0.3, 'skate'); this.put(u, 'haste', k.v, k.secs + 0.3); break;
      case 'penguin2': for (let i = 0; i < 4; i++) { const d = 110 + (i * (k.range - 110)) / 3; this.zone({ k: 'ice', x: u.x + Math.cos(a) * d, y: u.y + Math.sin(a) * d, r: k.r, wait: 0.12 * i, t: k.secs, every: 0.5, n: k.v / 2, a }, u); } break;
      case 'flamingo0': this.put(u, 'stand', k.v, k.secs); break;
      case 'flamingo1': this.dash(u, a, k.range, 0.28, 'hop'); this.put(u, 'ready', k.v, k.secs); break;
      case 'flamingo2': p.hold = k.secs; this.zone({ k: 'beam', x: u.x, y: u.y, r: k.r, wait: 0.7, t: 0.1, every: 9, n: k.v, a, on: k.range }, u); break;
      case 'octopus0': this.zone({ k: 'ink', x: tx, y: ty, r: k.r, wait: 0.3, t: k.secs, every: 0.5, n: k.v * 0.6 }, u); this.put(u, 'ready', 0, 5); break;
      case 'octopus1': p.busy = { k: 'arms', left: k.count, next: 0, n: k.v }; this.put(u, 'ready', 0, 5); break;
      case 'octopus2': this.zone({ k: 'whirl', x: tx, y: ty, r: k.r, wait: 0.35, t: k.secs, every: 0.4, n: k.v * 0.6 }, u); this.put(u, 'ready', 0, 5); break;
      case 'fox0': {
        const mine = this.s.zones.filter((z) => z.k === 'mail' && z.by === u.id);
        if (mine.length >= k.count) mine[0].t = 0;
        this.zone({ k: 'mail', x: tx, y: ty, r: k.r, wait: 0.45, t: 22, every: 9, n: k.v, on: k.secs }, u); break;
      }
      case 'fox1': {
        const d = this.add('decoy', u.team, u.x, u.y, 24, null);
        Object.assign(d, { hp: u.max * 0.45, max: u.max, armor: u.armor, look: u.look, target: u.id, cd: 3 });
        this.put(u, 'hide', 1, k.secs); this.put(u, 'haste', k.v, k.secs); this.dash(u, a, k.range, 0.25, 'slip'); break;
      }
      case 'fox2': this.zone({ k: 'mails', x: tx, y: ty, r: k.r, wait: 0.3, t: k.secs, every: k.secs / k.count, n: k.v }, u); break;
      case 'squirrel0': case 'squirrel2': {
        const m = heroes(u.x, u.y, k.range).filter((h) => h !== u).sort((q, w) => (len > 0.02 ? Math.hypot(q.x - u.x - ax * k.range, q.y - u.y - ay * k.range) - Math.hypot(w.x - u.x - ax * k.range, w.y - u.y - ay * k.range) : 0))[0] ?? u;
        if (slot === 2) { this.zone({ k: 'swarm', x: m.x, y: m.y, r: k.r, t: k.secs, every: 0.4, n: k.v * 0.55, on: m.id }, u); break; }
        if (m !== u) { const d = dist(m, u); this.dash(u, Math.atan2(m.y - u.y, m.x - u.x), Math.max(0, d - 50), Math.max(0.12, d / 1500), 'fly'); this.put(m, 'shield', k.v, k.secs); if (m.hero) p.healed += k.v * 0.5; }
        this.put(u, 'shield', k.v, k.secs); break;
      }
      case 'squirrel1': this.zone({ k: 'resin', x: tx, y: ty, r: k.r, wait: 0.35, t: k.secs, every: 0.5, n: k.v / 2 }, u); break;
      case 'capybara0': this.zone({ k: 'load', x: u.x, y: u.y, r: k.r, wait: k.secs, t: 0.1, every: 9, n: k.v, on: u.id }, u); break;
      case 'capybara1': for (const o of this.around(u.team, u.x, u.y, k.r)) { this.hurt(u, o, k.v, true); if (!o.dead) { this.shove(o, Math.atan2(o.y - u.y, o.x - u.x), 175); this.put(o, 'slow', 0.4, k.secs + 0.6); } } boom(u.x, u.y, k.r); break;
      case 'capybara2': this.zone({ k: 'spa', x: tx, y: ty, r: k.r, wait: 0.2, t: k.secs, every: 0.5, n: k.v / 2 }, u); break;
    }
  }
  private zones(dt: number): void {
    const { s } = this;
    for (const z of s.zones) {
      const u = this.unit(z.by)!;
      if (z.k === 'load') { z.x = u.x; z.y = u.y; if (u.dead) z.t = 0; }
      if (z.k === 'swarm') { const m = this.unit(z.on); if (!m || m.dead) { z.t = 0; continue; } z.x = m.x; z.y = m.y; }
      if (z.wait > 0) { z.wait -= dt; if (u.dead && (z.k === 'elephant2' || z.k === 'beam' || z.k === 'croc2')) z.t = 0; continue; }
      z.t -= dt;
      const there = () => this.around(z.team, z.x, z.y, z.r), boom = (k = z.k, x = z.x, y = z.y, r = z.r) => this.events.push({ e: 'boom', k, x, y, r, team: z.team });
      if (z.k === 'whirl') for (const o of there()) { const d = dist(o, z); if (d > 20 && o.kind !== 'boss' && !this.has(o, 'safe')) { o.x += ((z.x - o.x) / d) * 150 * dt; o.y += ((z.y - o.y) / d) * 150 * dt; this.fit(o); } }
      if (z.k === 'ice' || z.k === 'resin' || z.k === 'ink' || z.k === 'whirl') for (const o of there()) this.put(o, 'slow', { ice: 0.42, resin: 0.45, ink: 0.25, whirl: 0.35 }[z.k], 0.3);
      if (z.k === 'mail') {
        if (this.around(z.team, z.x, z.y, 48).length) { for (const o of there()) { this.hurt(u, o, z.n, true); this.put(o, 'stun', 1, z.on); } boom(); z.t = 0; }
        continue;
      }
      if ((z.next -= dt) > 0) continue;
      z.next += z.every;
      switch (z.k) {
        case 'elephant2': for (const o of there()) { this.hurt(u, o, z.n, true); this.put(o, 'stun', 1, z.on); } boom(); break;
        case 'croc2': { let n = 0; for (const o of there()) { const d = this.hurt(u, o, z.n, true); n += d * (isHero(o) ? 0.6 : 0.12); this.put(o, 'slow', 0.3, 1); } this.heal(u, u, n); boom(); break; }
        case 'beam': { const c = Math.cos(z.a), q = Math.sin(z.a); for (const o of s.units) { if (!this.foe(z, o) || isStone(o)) continue; const x = o.x - z.x, y = o.y - z.y, along = x * c + y * q; if (along > 0 && along < z.on && Math.abs(x * q - y * c) < z.r + o.r) this.hurt(u, o, z.n, true); } boom('beam', z.x, z.y, z.a); break; }
        case 'mails': { const a = this.rng.next() * 6.283, d = Math.sqrt(this.rng.next()) * z.r, x = z.x + Math.cos(a) * d, y = z.y + Math.sin(a) * d; for (const o of this.around(z.team, x, y, 95)) this.hurt(u, o, z.n, true); boom('mails', x, y, 95); break; }
        case 'load': for (const h of this.heroes) if (h.team === z.team && !h.dead && dist(h, z) < z.r) this.heal(u, h, z.n); boom(); break;
        case 'spa': for (const h of this.heroes) if (h.team === z.team && !h.dead && dist(h, z) < z.r) this.heal(u, h, z.n); break;
        default: for (const o of there()) this.hurt(u, o, z.n, true);
      }
    }
    s.zones = s.zones.filter((z) => z.t > 0);
    for (const w of s.walls) w.t -= dt;
    s.walls = s.walls.filter((w) => w.t > 0);
  }

  // ---- moving ----------------------------------------------------------------------------------
  /** Puts a body where it may stand. */
  private fit(u: Unit, through = false): void {
    u.x = Math.max(u.r + 8, Math.min(D.W - u.r - 8, u.x)); u.y = Math.max(u.r + 50, Math.min(D.H - u.r - 8, u.y));
    if (through) return;
    const q = { x: u.x / D.CELL, z: u.y / D.CELL }, r = Math.min(0.55, u.r / D.CELL);
    if (ground.over(q.x, q.z) > 0) {
      // In the middle of a wall: out by the shortest way.
      const [x, y, w, d] = [...D.WALLS, ...D.CORES.map(([a, b]) => [(a - 60) / D.CELL, (b - 80) / D.CELL, 3, 4, 0] as const)].find(([a, b, c, e]) => q.x >= Math.floor(a) && q.x < Math.ceil(a) + c && q.z >= Math.floor(b) && q.z < Math.ceil(b) + e)!;
      const out = [q.x - Math.round(x), Math.round(x) + w - q.x, q.z - Math.round(y), Math.round(y) + d - q.z], i = out.indexOf(Math.min(...out));
      if (i === 0) q.x = Math.round(x) - r; else if (i === 1) q.x = Math.round(x) + w + r; else if (i === 2) q.z = Math.round(y) - r; else q.z = Math.round(y) + d + r;
    }
    ground.push(q, r, 0);
    u.x = q.x * D.CELL; u.y = q.z * D.CELL;
    for (const t of this.s.units) if (t.kind === 'tower' && !t.dead) { const d = dist(t, u), min = t.r + u.r * 0.7; if (d < min) { const a = d > 1 ? Math.atan2(u.y - t.y, u.x - t.x) : 1; u.x = t.x + Math.cos(a) * min; u.y = t.y + Math.sin(a) * min; } }
    for (const w of this.s.walls) if (w.team !== u.team) {
      const c = Math.cos(w.a), n = Math.sin(w.a), x = u.x - w.x, y = u.y - w.y, along = x * c + y * n, off = -x * n + y * c, min = 18 + u.r;
      if (Math.abs(along) < w.half + u.r * 0.5 && Math.abs(off) < min) { const to = off < 0 ? -min : min; u.x += -n * (to - off); u.y += c * (to - off); }
    }
  }
  private pace(u: Unit): number { return u.speed * (1 - Math.min(0.75, this.mark(u, 'slow'))) * (1 + this.mark(u, 'haste')); }
  private move(u: Unit, x: number, y: number, dt: number, share = 1): void {
    const d = Math.hypot(x, y);
    if (d < 0.05) { u.walk = 0; return; }
    const v = this.pace(u) * share * Math.min(1, d) * dt;
    u.x += (x / d) * v; u.y += (y / d) * v;
    u.look = Math.atan2(y, x); u.walk++;
    this.fit(u);
  }

  // ---- whoever plays ---------------------------------------------------------------------------
  private act(u: Unit, i: Input, dt: number): void {
    const { s } = this, p = u.hero!;
    if (i.order) this.order(u, i.order);
    for (let n = 0; n < 3; n++) p.cds[n] = Math.max(0, p.cds[n] - dt);
    p.backup -= dt;
    this.install(u);
    if (u.dead) {
      if ((p.gone -= dt) <= 0) { const [x, y] = D.SPAWNS[u.team as Team]; Object.assign(u, { dead: false, hp: u.max, x, y: y + (this.rng.next() - 0.5) * 150, marks: {}, cd: 0, hit: 9, sore: 9 }); u.px = u.x; u.py = u.y; this.events.push({ e: 'back', id: u.id }); }
      return;
    }
    if (this.atHome(u)) this.heal(null, u, u.max * D.HEAL * dt);
    this.heal(null, u, (2 + p.level * 0.4 + this.plug(u, 'autosave') + (p.who === 'elephant' && u.hit > 4 ? u.max * 0.018 : 0)) * dt);
    const stuck = this.has(u, 'stun') || this.has(u, 'held');
    p.hold = Math.max(0, p.hold - dt);
    if (p.dash) this.dashing(u, p.dash, dt);
    else if (!stuck && p.hold <= 0) {
      const going = Math.hypot(i.mx, i.my) > 0.05;
      if (going) {
        if (p.recall) p.recall = 0;
        delete u.marks.stand;
        p.still = 0;
        let quick = 1;
        if (p.busy?.k === 'smash') quick = 0.55; else if (this.has(u, 'shell')) quick = 0.7; else if (u.shot < 0.22 && !this.has(u, 'haste')) quick = 0.62;
        if (this.s.units.some((b) => b.hero?.who === 'squirrel' && b.team === u.team && !b.dead && b !== u && dist(b, u) < 340)) quick *= 1.07;
        this.move(u, i.mx, i.my, dt, quick);
      } else { u.walk = 0; p.still += dt; }
    } else p.still = 0;
    // The scrollbar takes along whoever stands on it.
    if (Math.abs(u.x - D.BELT.x) < D.BELT.half && u.y > D.BELT.top && u.y < D.BELT.end && !p.dash) { u.y += s.belt * D.BELT.speed * dt; this.fit(u); if (u.y >= D.BELT.end || u.y <= D.BELT.top) u.y -= s.belt * D.BELT.speed * dt; }
    if (stuck) return;
    if (i.home && !p.recall && !this.atHome(u) && u.sore > 1) p.recall = D.RECALL;
    if (p.recall > 0 && (p.recall -= dt) <= 0) { const [x, y] = D.SPAWNS[u.team as Team]; p.recall = 0; u.x = u.px = x; u.y = u.py = y; this.events.push({ e: 'home', id: u.id }); }
    if (p.busy && p.hold <= 0) this.keep(u, p.busy, i, dt);
    if (i.cast >= 0 && i.cast < 3 && this.can(p, i.cast) && !p.dash && p.hold <= 0 && !p.busy) {
      const k = D.HEROES[p.who].skills[i.cast], none = Math.hypot(i.ax, i.ay) < 0.02, [ax, ay] = none || k.aim === 'self' ? this.aim(u, i.cast, i.mx, i.my) : [i.ax, i.ay];
      this.cast(u, i.cast, ax, ay);
    }
    u.cd -= dt;
    if (i.hit && u.cd <= 0 && !p.dash && p.hold <= 0 && p.busy?.k !== 'smash') this.strike(u, i);
    this.pulling(u, dt);
  }
  private strike(u: Unit, i: Input): void {
    const p = u.hero!, stand = this.mark(u, 'stand'), range = Math.max(u.range, stand ? this.skill(p, 0).range : 0);
    const o = this.pick(u, i.ax, i.ay, range);
    if (!o) { if (p.human && u.cd < -0.25) { u.cd = 0.3; if (u.range < 200) this.events.push({ e: 'swing', id: u.id }); } return; }
    if (p.who === 'flamingo') { p.stacks = p.stackOn === o.id ? Math.min(8, p.stacks + 1) : 0; p.stackOn = o.id; }
    u.cd = u.gap / (1 + this.plug(u, 'boost') + stand + p.stacks * 0.04);
    u.target = o.id; u.look = Math.atan2(o.y - u.y, o.x - u.x); u.shot = 0; p.recall = 0; p.pull = 0;
    delete u.marks.hide;
    let n = u.atk;
    const ready = u.marks.ready;
    if (ready && p.who === 'flamingo') { n += ready[0]; delete u.marks.ready; }
    const lag = this.plug(u, 'lag');
    if (u.range < 200) {
      this.events.push({ e: 'swing', id: u.id });
      const d = this.hurt(u, o, n);
      if (lag) this.put(o, 'slow', lag, 1);
      if (p.who === 'croc' && isHero(o) && o.hp < o.max * 0.45) this.heal(u, u, d * 0.35);
    } else {
      this.events.push({ e: 'shoot', id: u.id });
      p.count++;
      this.shoot(u, { k: p.who, n, speed: 1050, to: o.id, hop: p.who === 'penguin' && p.count % 4 === 0 ? 1 : 0 });
      if (ready && p.who === 'octopus') { delete u.marks.ready; for (const q of this.around(u.team, u.x, u.y, range).filter((w) => w !== o && w.seen[u.team as Team]).slice(0, 2)) this.shoot(u, { k: p.who, n: n * 0.8, speed: 1050, to: q.id }); }
    }
  }
  /** Skills that go on for a while. */
  private keep(u: Unit, b: NonNullable<Player['busy']>, i: Input, dt: number): void {
    if ((b.next -= dt) > 0) return;
    const p = u.hero!;
    if (b.k === 'smash') {
      const k = this.skill(p, 2); b.next += 0.32;
      if (Math.hypot(i.ax, i.ay) > 0.05) u.look = Math.atan2(i.ay, i.ax);
      const x = u.x + Math.cos(u.look) * k.range * 0.75, y = u.y + Math.sin(u.look) * k.range * 0.75;
      for (const o of this.around(u.team, x, y, k.r)) { this.hurt(u, o, b.n, true); this.put(o, 'slow', 0.25, 0.4); }
      this.events.push({ e: 'boom', k: 'badger2', x, y, r: k.r, team: u.team });
    } else {
      const k = this.skill(p, 1); b.next += 0.2;
      const all = this.around(u.team, u.x, u.y, k.range).filter((o) => o.seen[u.team as Team]).sort((a, c) => +isHero(c) - +isHero(a) || dist(a, u) - dist(c, u));
      if (all.length) this.shoot(u, { k: 'arms', n: b.n, speed: 1100, to: all[b.left % Math.min(3, all.length)].id, skill: true });
    }
    if (--b.left <= 0) p.busy = null;
  }
  private dashing(u: Unit, d: Dash, dt: number): void {
    const p = u.hero!, t = Math.min(dt, d.t);
    u.x += d.vx * t; u.y += d.vy * t; d.t -= dt;
    const [bx, by] = [u.x, u.y];
    this.fit(u, d.k === 'dig' || d.k === 'fly');
    if (Math.hypot(u.x - bx, u.y - by) > 12) d.t = 0;
    if (d.k === 'slide' || d.k === 'bite') for (const o of this.around(u.team, u.x, u.y, 34)) {
      if (d.hits.includes(o.id)) continue;
      d.hits.push(o.id);
      this.hurt(u, o, d.n * (isHero(o) ? 1 : 0.7), true);
      if (!isHero(o) && o.kind !== 'boss' || o.dead) continue;
      const k = this.skill(p, 0);
      d.t = 0;
      if (d.k === 'slide') this.put(o, 'stun', 1, k.secs);
      else if (o.hero) { this.put(o, 'held', u.id, k.secs); this.put(o, 'stun', 1, k.secs); }
      this.events.push({ e: 'boom', k: d.k, x: o.x, y: o.y, r: 60, team: u.team });
      break;
    }
    if (d.t <= 0) { p.dash = null; this.fit(u); }
  }
  /** Standing still at a socket pulls the plug. Popups do not disturb, whoever plays does. */
  private pulling(u: Unit, dt: number): void {
    const { s } = this, p = u.hero!, t = (1 - u.team) as Team;
    const lane = s.plugs[t].findIndex((there, l) => there && Math.hypot(u.x - D.PLUGS[t][l][0], u.y - D.PLUGS[t][l][1]) < D.PULL.near && !s.units.some((q) => q.kind === 'tower' && q.team === t && q.lane === l && !q.dead));
    const main = s.open[t] && Math.hypot(u.x - D.CORES[t][0], u.y - D.CORES[t][1]) < D.PULL.core;
    if ((lane < 0 && !main) || p.still < 0.15 || u.shot < 0.3 || u.sore < 0.4) { p.pull = 0; return; }
    p.pull += dt;
    if (p.pull < D.PULL.secs) return;
    p.pull = 0;
    if (main) return this.end(u.team as Team);
    s.plugs[t][lane] = false;
    for (const h of this.heroes) if (h.team === u.team) this.pay(h.hero!, 100);
    this.events.push({ e: 'plug', team: t, lane, by: u.id });
  }
  private end(won: Team): void { if (this.s.won >= 0) return; this.s.won = won; this.events.push({ e: 'over', won }); }

  // ---- everything else that moves ----------------------------------------------------------------
  private bite(u: Unit, o: Unit): void {
    u.cd = u.gap; u.shot = 0; u.look = Math.atan2(o.y - u.y, o.x - u.x);
    if (u.range > 200) this.shoot(u, { k: u.kind, n: u.atk, speed: isStone(u) ? 780 : 620, to: o.id, r: isStone(u) ? 20 : 12 });
    else { this.events.push({ e: 'swing', id: u.id }); this.hurt(u, o, u.atk); }
  }
  private mob(u: Unit, dt: number): void {
    if (this.has(u, 'stun')) return;
    u.cd -= dt;
    const { s } = this;
    let o = this.unit(u.target);
    if (!o || o.dead || !this.bare(o) || dist(o, u) > D.MOB.see + 80 || (s.tick + u.id) % 10 === 0) {
      let least = Infinity; o = undefined;
      for (const q of s.units) {
        if (!this.foe(u, q) || q.team === 2 || !this.bare(q) || !q.seen[u.team as Team]) continue;
        const d = dist(q, u) - q.r;
        if (d > D.MOB.see) continue;
        const cost = d + (isHero(q) ? 130 : 0);
        if (cost < least) { least = cost; o = q; }
      }
      u.target = o?.id ?? 0;
    }
    if (o) {
      if (dist(o, u) - o.r > u.range) this.walkTo(u, o.x, o.y, dt); else { u.walk = 0; if (u.cd <= 0) this.bite(u, o); }
    } else {
      const lane = D.LANES[u.lane], step = u.team ? -1 : 1;
      let [x, y] = lane[u.at];
      while (Math.hypot(x - u.x, y - u.y) < 60 && lane[u.at + step]) { u.at += step; [x, y] = lane[u.at]; }
      if (!lane[u.at + step] && Math.hypot(x - u.x, y - u.y) < 70) [x, y] = D.CORES[1 - u.team];
      this.walkTo(u, x, y, dt);
    }
  }
  private walkTo(u: Unit, x: number, y: number, dt: number): void {
    const to = path(u, x, y);
    this.move(u, to[0] - u.x, to[1] - u.y, dt);
  }
  private wild(u: Unit, dt: number): void {
    if (this.has(u, 'stun')) return;
    u.cd -= dt;
    const boss = u.kind === 'boss', [hx, hy] = boss ? D.BOSS.at[this.s.bossSide] : D.CAMPS[u.home].at;
    let o = this.unit(u.target);
    if (o && (o.dead || o.team === 2 || Math.hypot(o.x - hx, o.y - hy) > D.CAMPING.leash + (boss ? 120 : 0))) { o = undefined; u.target = 0; }
    if (o) {
      const range = u.range;
      if (dist(o, u) - o.r > range) { if (!boss) this.walkTo(u, o.x, o.y, dt); else if (dist(o, u) > range + 180) u.target = 0; }
      else if (u.cd <= 0) {
        if (!boss) this.bite(u, o);
        else { u.cd = u.gap; u.shot = 0; const { x, y } = o; for (const q of this.heroes) if (!q.dead && Math.hypot(q.x - x, q.y - y) < 120) this.hurt(u, q, u.atk); this.events.push({ e: 'boom', k: 'boss', x, y, r: 120, team: 2 }); }
      }
    } else {
      if (Math.hypot(u.x - hx, u.y - hy) > 12) this.walkTo(u, hx, hy, dt); else u.walk = 0;
      if (u.hit > 4) u.hp = Math.min(u.max, u.hp + u.max * 0.12 * dt);
    }
  }
  private tower(u: Unit, dt: number): void {
    const { s } = this, t = u.team as Team;
    u.cd -= dt;
    if (u.kind === 'core') {
      if (s.open[t]) {
        const busy = this.heroes.some((h) => h.team !== t && h.hero!.pull > 0 && dist(h, u) < D.PULL.core + 10);
        if (!busy && (s.shut[t] -= dt) <= 0) { s.open[t] = false; u.hp = u.max * 0.22; this.events.push({ e: 'shut', team: t }); }
        return;
      }
      if (this.secs > D.FINAL) { u.hp -= u.max * D.DRAIN * dt; if (u.hp <= 0) this.end((1 - t) as Team); }
      else if (u.hit > 12) u.hp = Math.min(u.max, u.hp + u.max * 0.004 * dt);
    }
    if (s.reboot[t] > 0) { u.target = 0; u.at = u.kind === 'tower' ? u.at : 0; return; }
    let o = this.unit(u.target);
    const reach = (q: Unit) => dist(q, u) - q.r < u.range;
    // Whoever hurts one of ours beside a firewall is shot at first.
    const bully = this.heroes.find((h) => h.team !== t && !h.dead && h.sore < 0.9 && h.shot < 0.6 && reach(h) && h.seen[t] && this.heroes.some((v) => v.team === t && v.sore < 0.5 && reach(v)));
    if (bully && !(o?.hero)) o = bully;
    else if (!o || o.dead || !reach(o) || !o.seen[t]) {
      o = undefined; let least = Infinity;
      for (const q of s.units) if (q.team === 1 - t && !q.dead && reach(q) && q.seen[t]) { const cost = dist(q, u) + (isHero(q) ? 2000 : 0); if (cost < least) { least = cost; o = q; } }
    }
    if (o?.id !== u.target) { u.target = o?.id ?? 0; u.walk = 0; }
    if (o && u.cd <= 0) {
      // Each shot at the same one hurts more.
      const n = u.atk * (isHero(o) ? 1 + u.walk * D.TOWER.more : 1.25) * (1 + this.secs / 60 * 0.035);
      u.walk = Math.min(5, u.walk + 1); u.cd = u.gap;
      this.shoot(u, { k: 'tower', n, speed: 800, to: o.id, r: 20, y: u.y - 110, py: u.y - 110 });
    }
  }
  private fly(dt: number): void {
    const { s } = this;
    for (const b of s.shots) {
      b.px = b.x; b.py = b.y;
      const by = this.unit(b.by) ?? null;
      if (b.to) {
        const o = this.unit(b.to);
        if (!o || o.dead) { b.left = 0; continue; }
        const d = Math.hypot(o.x - b.x, o.y - 20 - b.y), v = b.speed * dt;
        if (d > v + 8) { b.x += ((o.x - b.x) / d) * v; b.y += ((o.y - 20 - b.y) / d) * v; continue; }
        b.x = o.x; b.y = o.y - 20;
        if (this.has(o, 'safe')) { b.left = 0; continue; }
        this.hurt(by, o, b.n, b.skill);
        if (by?.hero && !b.skill) { const lag = this.plug(by, 'lag'); if (lag) this.put(o, 'slow', lag, 1); }
        b.hits.push(o.id);
        this.hop(b, o);
      } else {
        const v = b.speed * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.left -= v;
        if (ground.over(b.x / D.CELL, b.y / D.CELL) > 0) { b.left = 0; continue; }
        const o = this.around(b.team, b.x, b.y, b.r).find((q) => !b.hits.includes(q.id));
        if (o) { this.hurt(by, o, b.n, true); b.hits.push(o.id); this.hop(b, o); }
      }
    }
    s.shots = s.shots.filter((b) => b.left > 0);
  }
  /** On to the next one close by, or it is over. */
  private hop(b: Shot, from: Unit): void {
    const o = b.hop > 0 ? this.around(b.team, from.x, from.y, 330).filter((q) => !b.hits.includes(q.id) && q.seen[b.team as Team]).sort((a, c) => (isHero(a) ? 0 : 200) + dist(a, from) - (isHero(c) ? 0 : 200) - dist(c, from))[0] : null;
    if (!o) { b.left = 0; return; }
    b.hop--; b.to = o.id; b.vx = b.vy = 0; b.n *= 0.85;
  }

  private spawn(): void {
    const { s } = this, t = this.secs, m = t / 60, grow = 1 + m * D.MOB.grow + Math.max(0, t - D.LATE) / 60 * D.MOB.late;
    for (const team of [0, 1] as Team[]) for (let lane = 0; lane < 3; lane++) {
      const strong = !s.plugs[1 - team][lane], l = D.LANES[lane], at = team ? l.length - 1 : 0, [bx, by] = l[team ? at - 1 : 1], d = Math.hypot(bx - l[at][0], by - l[at][1]), cx = (l[at][0] - bx) / d, cy = (l[at][1] - by) / d;
      for (let i = 0; i < 4; i++) {
        const kind = i < 3 ? 'near' : 'far', b = D.MOB[kind], u = this.add(kind, team, l[at][0] + cx * i * 20 - cy * (i % 2 ? 20 : -20), l[at][1] + cy * i * 20 + cx * (i % 2 ? 20 : -20), b.r, null);
        const hp = b.hp * grow * (strong ? D.MOB.strong.hp : 1);
        Object.assign(u, { hp, max: hp, atk: b.atk * grow * (strong ? D.MOB.strong.atk : 1), gap: b.gap, range: b.range, speed: b.speed, lane, at, home: strong ? 1 : -1 });
      }
    }
    this.events.push({ e: 'wave' });
  }
  /** One step of 1/30 second. Who has no input is played by the computer. */
  step(inputs: Record<number, Input> = {}): void {
    const { s } = this, dt = 1 / HZ;
    this.events = [];
    if (s.won >= 0) return;
    s.tick++;
    const t = s.tick, at = (secs: number) => t === Math.round(secs * HZ);
    if (t >= D.MOB.first * HZ && (t - D.MOB.first * HZ) % (D.MOB.every * HZ) === 0) this.spawn();
    if (t % (D.BELT.turn * HZ) === 0) { s.belt = s.belt === 1 ? -1 : 1; this.events.push({ e: 'turn' }); }
    if (at(D.LATE)) this.events.push({ e: 'late' });
    if (at(D.FINAL)) this.events.push({ e: 'final' });
    s.camps.forEach((c, i) => {
      if (c <= 0) return;
      if ((s.camps[i] = c - dt) > 0) return;
      s.camps[i] = 0;
      const { at: [x, y], kind } = D.CAMPS[i], b = D.CAMP[kind], u = this.add(kind, 2, x, y, D.CAMPING.r, null), k = 1 + this.secs / 60 * D.CAMPING.grow;
      Object.assign(u, { hp: b.hp * k, max: b.hp * k, atk: b.atk * k, gap: b.gap, range: b.range, speed: D.CAMPING.speed, home: i });
    });
    if (s.boss > 0) {
      if (s.boss > 20 && s.boss - dt <= 20) this.events.push({ e: 'soon', what: 'boss' });
      if ((s.boss -= dt) <= 0) {
        s.boss = 0;
        const [x, y] = D.BOSS.at[s.bossSide], u = this.add('boss', 2, x, y, D.BOSS.r, null), k = 1 + Math.max(0, this.secs - D.BOSS.first) / 60 * 0.12;
        Object.assign(u, { hp: D.BOSS.hp * k, max: D.BOSS.hp * k, atk: D.BOSS.atk * k, gap: D.BOSS.gap, range: D.BOSS.range, armor: D.BOSS.armor });
        this.events.push({ e: 'boss' });
      }
    }
    for (const n of [0, 1] as Team[]) s.reboot[n] = Math.max(0, s.reboot[n] - dt);
    if (s.call.t > 0) s.call.t -= dt;
    if (t % HZ === 0) for (const p of s.players) this.pay(p, D.PAY.every);
    for (const u of s.units) {
      u.px = u.x; u.py = u.y;
      u.hit += dt; u.shot += dt; u.sore += dt;
      for (const k in u.marks) { const m = u.marks[k as Mark]!; if ((m[1] -= dt) <= 0) delete u.marks[k as Mark]; }
    }
    if (t % 3 === 0) this.see();
    // Nobody is always the first to act.
    for (const u of t % 2 ? s.units.slice() : s.units.slice().reverse()) {
      if (u.hero) {
        const mine = inputs[u.id];
        this.act(u, mine ?? think(this, u, dt), dt);
        if (s.won >= 0) return;
        const held = u.marks.held;
        if (held && !u.dead) { const c = this.unit(held[0]); if (c && !c.dead) { u.x = c.x + Math.cos(c.look) * 52; u.y = c.y + Math.sin(c.look) * 52; this.fit(u); } else { delete u.marks.held; delete u.marks.stun; } }
      } else if (u.dead) continue;
      else if (isMob(u)) this.mob(u, dt);
      else if (isStone(u)) { this.tower(u, dt); if (s.won >= 0) return; }
      else if (u.kind === 'decoy') { if ((u.cd -= dt) <= 0) u.dead = true; }
      else this.wild(u, dt);
    }
    // Popups do not stand inside of each other.
    const mobs = s.units.filter((u) => isMob(u) && !u.dead);
    for (let i = 0; i < mobs.length; i++) for (let j = i + 1; j < mobs.length; j++) {
      const a = mobs[i], b = mobs[j], x = b.x - a.x, y = b.y - a.y;
      if (Math.abs(x) > 36 || Math.abs(y) > 30) continue;
      const d = Math.hypot(x, y * 1.2) || 1;
      if (d < 36) { const k = (36 - d) * 0.12; a.x -= (x / d || 0.7) * k; b.x += (x / d || 0.7) * k; a.y -= (y / d) * k; b.y += (y / d) * k; }
    }
    this.zones(dt);
    this.fly(dt);
    for (const u of s.units) if (u.dead && !u.hero) this.byId.delete(u.id);
    s.units = s.units.filter((u) => !u.dead || u.hero);
  }
}
/** Where to head for to get somewhere around the walls. */
export function path(u: { x: number; y: number }, x: number, y: number): Point {
  if (clearWay(u.x, u.y, x, y)) return [x, y];
  let cx = Math.floor(x / D.CELL), cy = Math.floor(y / D.CELL);
  if (ground.at(cx, cy) > 0) {
    // Not into a wall: to the nearest open place.
    let least = Infinity; const [ox, oy] = [cx, cy];
    for (let a = -5; a <= 5; a++) for (let b = -5; b <= 5; b++) if (ground.at(ox + a, oy + b) === 0 && a * a + b * b < least) { least = a * a + b * b; cx = ox + a; cy = oy + b; }
  }
  const w = ground.way(cx, cy);
  if (!w.done) ground.work();
  const n = ground.next(w, u.x / D.CELL, u.y / D.CELL);
  return n ? [n[0] * D.CELL, n[1] * D.CELL] : [x, y];
}
