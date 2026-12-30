// One battle: whose turn it is, what each can do and what comes of it. No page in here; the state is plain data.
import { Rng } from '../../../shared/engine';
import { EFFECT, FORCE, HEROES, KEYS, LASTS, SKILL, SLOTS, TOWNS, UNITS, heroHit, heroHp, statsOf, worth, type HeroId, type KeyId, type SkillId, type Trait, type UnitId } from './data';
import { COLS, ROWS, cell, flood, gap, near, qOf, real, trail } from './hex';

export type Side = 0 | 1;
/** What lies on a stack, with how many rounds it stays. `lock` and `hang` cost it a turn, `stuck` its steps. */
export type Fx = 'zoom' | 'shrink' | 'save' | 'find' | 'lock' | 'hang' | 'stuck' | 'slow';
const BAD: Fx[] = ['shrink', 'find', 'lock', 'hang', 'stuck', 'slow'];
export interface Stack {
  id: number; side: Side; kind: UnitId | 'hero'; hero?: HeroId; level?: number; up: boolean;
  /** How many there are, how many there were, what the first one has left and what each has. */
  n: number; n0: number; hp: number; max: number;
  at: number; atk: number; def: number; lo: number; hi: number; speed: number; shots: number; flies: boolean; trait?: Trait;
  fx: Partial<Record<Fx, number>>;
  done: boolean; waited: boolean; replied: boolean; guard: boolean; again: boolean; used: boolean; grown: number;
  /** Its place in the army, or -1 for what is only here for this battle. */
  slot: number; copy?: boolean;
}
export interface Troop { unit: UnitId; up: boolean; n: number }
export type Army = (Troop | null)[];
export interface Leader { id: HeroId; level: number; atk: number; def: number; pow: number; mem: number; full: number; keys: KeyId[]; skills: Partial<Record<SkillId, number>>; luck: number; mood: number; speed: number; shoots: boolean }
export interface BattleState { stacks: Stack[]; round: number; now: number; walls: Record<number, number>; tower: number; rocks: number[]; lead: [Leader | null, Leader | null]; over: -1 | Side; fled: boolean; rng: number; uid: number; land: 'grass' | 'dark' }
export type Act =
  | { do: 'go'; to: number } | { do: 'hit'; t: number; from: number } | { do: 'shoot'; t: number }
  | { do: 'cast'; key: KeyId; t?: number; to?: number } | { do: 'wait' } | { do: 'guard' } | { do: 'flee' };
export type Event =
  | { k: 'round'; n: number } | { k: 'go'; id: number; path: number[]; fly: boolean }
  | { k: 'hit'; by: number; to: number; dmg: number; dead: number; left: number; how: 'melee' | 'shot' | 'reply' | 'key' | 'boom' | 'spread' | 'tower'; luck: boolean }
  | { k: 'cast'; by: number; key: KeyId; to: number; at: number } | { k: 'fx'; id: number; fx: Fx } | { k: 'heal'; id: number; n: number; left: number }
  | { k: 'add'; id: number } | { k: 'miss'; id: number; why: 'lock' | 'hang' } | { k: 'mood'; id: number } | { k: 'wall'; at: number; left: number } | { k: 'last'; id: number } | { k: 'gone'; id: number };

/** Rows of a side with so many stacks. The hero keeps the fifth. */
const LINES: Record<number, number[]> = { 0: [], 1: [3], 2: [3, 5], 3: [2, 3, 5], 4: [1, 3, 5, 6], 5: [1, 2, 3, 5, 6], 6: [1, 2, 3, 5, 6, 7], 7: [0, 1, 2, 3, 5, 6, 7] };
export const HOME_ROW = 4, WALL_COL = 8;

export function newBattle(seed: number, a: Army, b: Army, la: Leader | null, lb: Leader | null, o: { wall?: number; tower?: number; land?: 'grass' | 'dark' } = {}): BattleState {
  const rng = new Rng(seed), s: BattleState = { stacks: [], round: 0, now: -1, walls: {}, tower: 0, rocks: [], lead: [la, lb], over: -1, fled: false, rng: 0, uid: 1, land: o.land ?? 'grass' };
  ([a, b] as const).forEach((army, side) => {
    const own = army.map((t, slot) => ({ t, slot })).filter((x) => x.t && x.t.n > 0), rows = LINES[Math.min(SLOTS, own.length)], l = s.lead[side];
    own.forEach(({ t, slot }, i) => { const r = rows[i], back = UNITS[t!.unit].shots ? 0 : 1 + (i % 2); s.stacks.push(newStack(s, side as Side, t!, cell(side ? COLS - 1 - (r & 1) - back : back, r), slot, l)); });
    if (l) {
      const [lo, hi] = heroHit(l.level), hp = heroHp(l.level);
      s.stacks.push({ id: s.uid++, side: side as Side, kind: 'hero', hero: l.id, level: l.level, up: false, n: 1, n0: 1, hp, max: hp, at: cell(side ? COLS - 1 : 0, HOME_ROW), atk: l.atk + 4, def: l.def + 4, lo, hi, speed: 6 + l.speed, shots: l.shoots ? 99 : 0, flies: false, ...FRESH(), slot: -1 });
    }
  });
  if (o.wall) { for (let r = 0; r < ROWS; r++) s.walls[cell(WALL_COL, r)] = 2; s.tower = o.tower ?? 0; } else {
    for (let i = 3 + rng.int(4); i > 0; i--) { const c = cell(3 + rng.int(7), rng.int(ROWS)); if (real(c) && !s.rocks.some((x) => gap(x, c) < 2)) s.rocks.push(c); }
  }
  s.rng = rng.state;
  return s;
}
const FRESH = () => ({ fx: {}, done: false, waited: false, replied: false, guard: false, again: false, used: false, grown: 0 });
function newStack(s: BattleState, side: Side, t: Troop, at: number, slot: number, l: Leader | null): Stack {
  const x = statsOf(t.unit, t.up), u = UNITS[t.unit];
  return { id: s.uid++, side, kind: t.unit, up: t.up, n: t.n, n0: t.n, hp: x.hp, max: x.hp, at, atk: x.atk + (l?.atk ?? 0), def: x.def + (l?.def ?? 0), lo: x.lo, hi: x.hi, speed: x.speed + (l?.speed ?? 0), shots: x.shots, flies: !!u.flies, trait: u.trait, ...FRESH(), slot };
}

export class Battle {
  events: Event[] = [];
  private rng: Rng;
  constructor(public s: BattleState) { this.rng = new Rng(0); this.rng.state = s.rng; if (!s.round) this.next(); }

  get(id: number): Stack | undefined { return this.s.stacks.find((x) => x.id === id); }
  get now(): Stack { return this.get(this.s.now)!; }
  at(c: number): Stack | undefined { return this.s.stacks.find((x) => x.n > 0 && x.at === c); }
  side(n: Side): Stack[] { return this.s.stacks.filter((x) => x.n > 0 && x.side === n); }
  shut(c: number): boolean { return this.s.walls[c] > 0 || this.s.rocks.includes(c) || !!this.at(c); }
  skill(side: Side, id: SkillId): number { const l = this.s.lead[side]?.skills[id]; return l ? SKILL[id][l - 1] : 0; }

  // ---- what one can do ---------------------------------------------------------------------------
  speed(x: Stack): number { return x.fx.stuck ? 0 : Math.max(1, x.speed - (x.fx.slow ? 2 : 0)); }
  /** Every cell it can stop on, with the steps to there. */
  reach(x: Stack): Map<number, number> {
    const out = new Map<number, number>([[x.at, 0]]), most = this.speed(x);
    if (x.flies) { for (let c = 0; c < COLS * ROWS; c++) if (real(c) && c !== x.at && !this.shut(c) && gap(c, x.at) <= most) out.set(c, gap(c, x.at)); return out; }
    flood(x.at, (c) => this.shut(c)).steps.forEach((d, c) => { if (d > 0 && d <= most) out.set(c, d); });
    return out;
  }
  pressed(x: Stack): boolean { return near(x.at).some((c) => { const o = this.at(c); return !!o && o.side !== x.side; }); }
  canShoot(x: Stack): boolean { return x.shots > 0 && !this.pressed(x); }
  /** The cells from which it can hit that one, the closest first. */
  spots(x: Stack, t: Stack, reach = this.reach(x)): number[] { return near(t.at).filter((c) => reach.has(c)).sort((a, b) => reach.get(a)! - reach.get(b)!); }
  private walled(a: number, b: number): boolean { return Object.values(this.s.walls).some((v) => v > 0) && (qOf(a) < WALL_COL) !== (qOf(b) < WALL_COL); }

  /** Least and most damage of one blow. `steps` is how far it came. */
  blow(x: Stack, t: Stack, shot: boolean, steps = 0): [number, number] {
    const atk = x.atk + x.grown, def = t.def + t.grown + (t.guard ? 3 + t.def * 0.2 : 0);
    let k = atk >= def ? Math.min(4, 1 + 0.05 * (atk - def)) : Math.max(0.3, 1 - 0.025 * (def - atk));
    const hero = x.kind === 'hero';
    if (shot) { if (gap(x.at, t.at) > 8) k *= 0.5; if (this.walled(x.at, t.at) && x.side === 0) k *= 0.5; if (t.trait === 'shell') k *= 0.5; } else { if (x.shots && !hero && x.trait !== 'close') k *= 0.5; if (x.trait === 'charge') k *= 1 + 0.06 * steps; }
    k *= 1 + this.skill(x.side, shot ? 'ranged' : 'melee') / 100;
    k *= 1 - this.skill(t.side, 'armor') / 100;
    if (x.fx.zoom) k *= 1 + EFFECT.zoom; if (x.fx.shrink) k *= 1 - EFFECT.shrink; if (t.fx.save) k *= 1 - EFFECT.save; if (t.fx.find) k *= 1 + EFFECT.find;
    if (t.trait === 'skip' && this.s.round < 3) k *= 0.5;
    if (t.trait === 'saver' && t.n * 2 < t.n0) k *= 0.75;
    return [Math.max(1, Math.round(x.n * x.lo * k)), Math.max(1, Math.round(x.n * x.hi * k))];
  }
  all(t: Stack): number { return (t.n - 1) * t.max + t.hp; }
  falls(t: Stack, dmg: number): number { const left = this.all(t) - dmg; return left <= 0 ? t.n : t.n - Math.ceil(left / t.max); }
  /** What a blow would do, and what comes back. */
  guess(x: Stack, t: Stack, shot: boolean, steps = 0): { dead: [number, number]; dmg: [number, number]; back: [number, number] | null } {
    const dmg = this.blow(x, t, shot, steps), dead: [number, number] = [this.falls(t, dmg[0]), this.falls(t, dmg[1])];
    let back: [number, number] | null = null;
    if (!shot && !t.replied && dead[0] < t.n) { const n = t.n; t.n = Math.max(1, n - Math.round((dead[0] + dead[1]) / 2)); const b = this.blow(t, x, false); t.n = n; back = [this.falls(x, b[0]), this.falls(x, b[1])]; }
    return { dead, dmg, back };
  }

  // ---- hotkeys -----------------------------------------------------------------------------------
  force(key: KeyId, side: Side): number { const l = this.s.lead[side]!; return Math.round((FORCE[key]?.(l.pow) ?? 0) * (1 + this.skill(side, KEYS[key].kind) / 100)); }
  canCast(key: KeyId): boolean { const x = this.now, l = this.s.lead[x.side]; return x.kind === 'hero' && !!l && l.keys.includes(key) && l.mem >= KEYS[key].cost; }
  /** Whether that stack may be meant by it. Those at zero are only there for the one that brings them back. */
  aim(key: KeyId, t: Stack): boolean {
    const k = KEYS[key], own = t.side === this.now.side;
    if (key === 'undo') return own && t.kind !== 'hero' && !t.copy && t.slot >= 0 && (t.n < t.n0 || t.hp < t.max) && (t.n > 0 || !this.shut(t.at));
    if (t.n <= 0) return false;
    if (key === 'copy') return own && t.kind !== 'hero' && !t.copy && near(t.at).some((c) => !this.shut(c));
    if (key === 'fresh') return own && (t.hp < t.max || BAD.some((f) => t.fx[f]));
    if (k.on === 'cell') return true;
    return k.on === 'foe' ? !own : own;
  }
  private cast(x: Stack, a: Extract<Act, { do: 'cast' }>): boolean {
    const { key } = a, l = this.s.lead[x.side]!, k = KEYS[key], t = a.t !== undefined ? this.get(a.t) : undefined, f = this.force(key, x.side);
    if (!this.canCast(key)) return false;
    if (k.on === 'cell' ? a.to === undefined || !real(a.to) : k.on === 'none' ? false : !t || !this.aim(key, t)) return false;
    if (k.on === 'jump' && (a.to === undefined || !real(a.to) || this.shut(a.to))) return false;
    const spot = key === 'paste' ? this.free(x.side) : key === 'copy' ? near(t!.at).find((c) => !this.shut(c)) : 0;
    if (spot === undefined) return false;
    l.mem -= k.cost;
    this.events.push({ k: 'cast', by: x.id, key, to: t?.id ?? -1, at: a.to ?? t?.at ?? spot });
    const lay = (fx: Fx, n = LASTS) => { t!.fx[fx] = n; this.events.push({ k: 'fx', id: t!.id, fx }); };
    switch (key) {
      case 'zoom': case 'shrink': case 'save': case 'find': lay(key); break;
      case 'lock': lay('lock', 9); break;
      case 'fresh': for (const b of BAD) delete t!.fx[b]; t!.hp = Math.min(t!.max, t!.hp + f); this.events.push({ k: 'heal', id: t!.id, n: 0, left: t!.n }); break;
      case 'quit': this.hurt(t!, f, x, 'key'); break;
      case 'wipe': for (const o of this.s.stacks.filter((o) => o.n > 0 && (o.at === a.to || near(a.to!).includes(o.at)))) this.hurt(o, f, x, 'key'); break;
      case 'undo': { const was = t!.n, sum = Math.min(t!.n0 * t!.max, (t!.n > 0 ? this.all(t!) : 0) + f); t!.n = Math.ceil(sum / t!.max); t!.hp = sum - (t!.n - 1) * t!.max; if (!was) { t!.fx = {}; t!.done = true; } this.events.push({ k: 'heal', id: t!.id, n: t!.n - was, left: t!.n }); break; }
      case 'cut': t!.at = a.to!; this.events.push({ k: 'go', id: t!.id, path: [a.to!], fly: true }); break;
      case 'paste': this.add(newStack(this.s, x.side, { unit: TOWNS[HOME(l.id)][0][0], up: false, n: f }, spot, -1, l)); break;
      case 'copy': { const c: Stack = { ...t!, id: this.s.uid++, at: spot, slot: -1, copy: true, fx: {}, done: false, waited: false, replied: false }; this.add(c); break; }
    }
    return true;
  }
  private add(x: Stack): void { this.s.stacks.push(x); this.events.push({ k: 'add', id: x.id }); }
  private free(side: Side): number | undefined { for (const q of [2, 3, 1, 4]) for (const r of [3, 5, 4, 2, 6, 1, 7, 0]) { const c = cell(side ? COLS - 1 - (r & 1) - q + (this.s.tower ? 1 : 0) : q, r); if (real(c) && !this.shut(c)) return c; } return undefined; }

  // ---- blows --------------------------------------------------------------------------------------
  private hurt(t: Stack, dmg: number, by: Stack | null, how: Extract<Event, { k: 'hit' }>['how'], luck = false): number {
    const was = t.n, all = this.all(t);
    // Copies do not stand anything.
    let left = t.copy ? 0 : all - dmg, held = false;
    if (left <= 0 && t.trait === 'last' && !t.used && !t.copy && t.n > 0) { t.used = true; left = 1; held = true; }
    t.n = left <= 0 ? 0 : Math.ceil(left / t.max);
    t.hp = left <= 0 ? 0 : left - (t.n - 1) * t.max;
    const dead = was - t.n;
    this.events.push({ k: 'hit', by: by?.id ?? -1, to: t.id, dmg: Math.min(dmg, all), dead, left: t.n, how, luck });
    if (held) this.events.push({ k: 'last', id: t.id });
    if (!t.n) {
      this.events.push({ k: 'gone', id: t.id });
      if (t.trait === 'boom' && !t.copy) for (const c of near(t.at)) { const o = this.at(c); if (o && o.side !== t.side) this.hurt(o, Math.max(1, Math.round(t.n0 * 3)), t, 'boom'); }
      if (t.trait === 'split' && !t.copy && !t.used) { t.used = true; const x = newStack(this.s, t.side, { unit: 'crumb', up: false, n: Math.max(1, Math.round(t.n0 * 1.2)) }, t.at, -1, this.s.lead[t.side]); x.done = true; this.add(x); }
    }
    return dead;
  }
  private strike(x: Stack, t: Stack, how: 'melee' | 'shot' | 'reply', steps = 0): void {
    const [lo, hi] = this.blow(x, t, how === 'shot', steps);
    let dmg = this.rng.range(lo, hi), luck = false;
    const l = this.s.lead[x.side]?.luck ?? 0;
    if ((l && this.rng.next() < l * 0.08) || (x.trait === 'luck' && this.rng.next() < 0.3)) { dmg *= x.trait === 'luck' ? 1.7 : 2; luck = true; }
    const about = x.trait === 'spread' && how !== 'shot' ? near(t.at).map((c) => this.at(c)).filter((o): o is Stack => !!o && o.side === t.side && o !== t) : [];
    this.hurt(t, Math.round(dmg), x, how, luck);
    for (const o of about) this.hurt(o, Math.round(dmg / 2), x, 'spread');
    if (t.n > 0) {
      if (x.trait === 'stick' && how !== 'shot') this.lay(t, 'stuck');
      if (x.trait === 'grid') this.lay(t, 'slow');
      if (x.trait === 'hang' && this.rng.next() < 0.25) this.lay(t, 'hang');
    }
  }
  private lay(t: Stack, fx: Fx): void { t.fx[fx] = 2; this.events.push({ k: 'fx', id: t.id, fx }); }

  act(a: Act): boolean {
    const s = this.s, x = this.now;
    if (s.over >= 0 || !x) return false;
    const from = x.at;
    switch (a.do) {
      case 'go': { const r = this.reach(x); if (a.to === x.at || !r.has(a.to)) return false; this.walk(x, a.to); break; }
      case 'hit': {
        const t = this.get(a.t), r = this.reach(x);
        if (!t || t.n <= 0 || t.side === x.side || !r.has(a.from) || !near(t.at).includes(a.from)) return false;
        const steps = r.get(a.from)!;
        if (a.from !== x.at) this.walk(x, a.from);
        this.strike(x, t, 'melee', steps);
        if (t.n > 0 && x.n > 0 && !t.replied && !t.fx.lock) { t.replied = true; this.strike(t, x, 'reply'); }
        if (x.trait === 'back' && x.n > 0 && x.at !== from && !this.at(from)) this.walk(x, from, true);
        break;
      }
      case 'shoot': { const t = this.get(a.t); if (!t || t.n <= 0 || t.side === x.side || !this.canShoot(x)) return false; x.shots--; this.strike(x, t, 'shot'); break; }
      case 'cast': if (!this.cast(x, a)) return false; break;
      case 'wait': if (x.waited) return false; x.waited = true; this.next(); this.keep(); return true;
      case 'guard': x.guard = true; break;
      case 'flee': if (!s.lead[x.side]) return false; s.fled = true; s.over = (1 - x.side) as Side; this.keep(); return true;
    }
    delete x.fx.stuck;
    x.done = true;
    // In high spirits it sometimes goes again, once a round.
    const mood = (s.lead[x.side]?.mood ?? 0) + this.skill(x.side, 'lead');
    if (!this.finished() && x.n > 0 && x.kind !== 'hero' && a.do !== 'guard' && !x.again && mood > 0 && this.rng.next() < mood * 0.07) { x.again = true; x.done = false; this.events.push({ k: 'mood', id: x.id }); this.keep(); return true; }
    this.next();
    this.keep();
    return true;
  }
  private keep(): void { this.s.rng = this.rng.state; }
  private walk(x: Stack, to: number, home = false): void {
    const path = x.flies || home ? [x.at, to] : trail(flood(x.at, (c) => this.shut(c)).back, to);
    x.at = to;
    this.events.push({ k: 'go', id: x.id, path, fly: x.flies || home });
  }
  private finished(): boolean {
    for (const n of [0, 1] as Side[]) if (!this.side(n).length) { this.s.over = (1 - n) as Side; return true; }
    return this.s.over >= 0;
  }

  /** Those who still have their turn, in order. Who waits comes at the end, the slowest first. */
  order(): Stack[] {
    const all = this.s.stacks.filter((x) => x.n > 0 && !x.done), by = (x: Stack) => this.speed(x) * 10 + (x.kind === 'hero' ? 5 : 0) + (x.side === this.s.round % 2 ? 0 : 1);
    return [...all.filter((x) => !x.waited).sort((a, b) => by(b) - by(a) || a.id - b.id), ...all.filter((x) => x.waited).sort((a, b) => by(a) - by(b) || a.id - b.id)];
  }
  private next(): void {
    for (;;) {
      if (this.finished()) return;
      const x = this.order()[0];
      if (!x) { this.round(); continue; }
      this.s.now = x.id;
      x.guard = false;
      const why = x.fx.lock ? 'lock' : x.fx.hang ? 'hang' : null;
      if (!why) return;
      delete x.fx[why];
      x.done = true;
      this.events.push({ k: 'miss', id: x.id, why });
    }
  }
  private round(): void {
    const s = this.s;
    // Nobody can stand there forever: then the one who came gives up.
    if (++s.round > 60) { s.over = 1; return; }
    this.events.push({ k: 'round', n: s.round });
    for (const x of s.stacks) {
      x.done = x.waited = x.replied = x.again = false;
      if (s.round === 1 || x.n <= 0) continue;
      for (const f of Object.keys(x.fx) as Fx[]) if (f !== 'lock' && --x.fx[f]! <= 0) delete x.fx[f];
      if (x.trait === 'learn') x.grown = Math.min(6, x.grown + 1);
    }
    for (const x of s.stacks.filter((x) => x.n > 0 && x.trait === 'call' && !x.copy)) {
      const more = x.n * 4, old = s.stacks.find((o) => o.n > 0 && o.slot === -2 && o.side === x.side && o.kind === 'popup');
      if (old) { old.n += more; old.n0 += more; this.events.push({ k: 'heal', id: old.id, n: more, left: old.n }); continue; }
      const c = near(x.at).find((c) => !this.shut(c));
      if (c !== undefined) this.add(newStack(s, x.side, { unit: 'popup', up: false, n: more }, c, -2, s.lead[x.side]));
    }
    const up = Object.keys(s.walls).map(Number).filter((c) => s.walls[c] > 0);
    if (s.round > 1 && up.length) for (let i = 0; i < 2; i++) {
      // The one who came knocks at the middle first.
      const c = up.filter((c) => s.walls[c] > 0).sort((a, b) => Math.abs(a - cell(WALL_COL, 4)) - Math.abs(b - cell(WALL_COL, 4)))[this.rng.int(2)];
      if (c === undefined) break;
      s.walls[c]--; this.events.push({ k: 'wall', at: c, left: s.walls[c] });
    }
    if (s.tower && s.round > 1) { const t = this.side(0); if (t.length) { const o = t.sort((a, b) => b.n * this.price(b) - a.n * this.price(a))[0]; this.hurt(o, s.tower, null, 'tower'); } }
    this.keep();
  }

  // ---- for the computer --------------------------------------------------------------------------
  price(x: Stack): number { return x.kind === 'hero' ? 25 + 20 * x.level! : worth(x.kind, x.up) * (x.copy ? 0.3 : 1); }
  /** What a good player might do now. */
  think(): Act {
    const x = this.now, foes = this.side((1 - x.side) as Side), own = this.side(x.side);
    let best: Act | null = null, most = 0;
    const offer = (a: Act, v: number) => { if (v > most) { most = v; best = a; } };
    const gain = (t: Stack, dmg: number) => (Math.min(dmg, this.all(t)) / t.max) * this.price(t) * (dmg >= this.all(t) ? 1.15 : 1) * (t.shots ? 1.15 : 1);
    if (x.kind === 'hero') {
      const l = this.s.lead[x.side]!;
      for (const key of l.keys) {
        if (!this.canCast(key)) continue;
        const f = this.force(key, x.side), all = (t: Stack) => t.n * this.price(t), thrift = 1 - KEYS[key].cost / 60;
        if (key === 'wipe') { for (const t of foes) { let v = 0; for (const c of [t.at, ...near(t.at)]) { const o = this.at(c); if (o) v += gain(o, f) * (o.side === x.side ? -1.2 : 1); } offer({ do: 'cast', key, to: t.at }, v * thrift); } continue; }
        if (key === 'paste') { offer({ do: 'cast', key }, f * worth(TOWNS[HOME(l.id)][0][0]) * 0.7 * thrift); continue; }
        if (key === 'cut' || key === 'fresh') continue;
        for (const t of this.s.stacks.filter((t) => this.aim(key, t))) {
          const v = key === 'quit' ? gain(t, f) : key === 'undo' ? (Math.min(f, (t.n0 - t.n) * t.max) / t.max) * this.price(t) * 0.9
            : all(t) * (key === 'copy' ? 0.3 : key === 'lock' ? (t.done ? 0 : 0.3) : key === 'zoom' ? (t.fx.zoom || t.done ? 0 : 0.17) : key === 'find' ? (t.fx.find ? 0 : 0.12) : key === 'shrink' ? (t.fx.shrink ? 0 : 0.14) : t.fx.save ? 0 : 0.12);
          offer({ do: 'cast', key, t: t.id }, v * thrift);
        }
      }
    }
    if (this.canShoot(x)) for (const t of foes) { const [lo, hi] = this.blow(x, t, true); offer({ do: 'shoot', t: t.id }, gain(t, (lo + hi) / 2)); }
    const reach = this.reach(x), ranged = this.canShoot(x);
    if (!ranged || x.trait === 'close') for (const t of foes) {
      const spots = this.spots(x, t, reach);
      if (!spots.length) continue;
      const from = x.trait === 'charge' ? spots[spots.length - 1] : spots[0], g = this.guess(x, t, false, reach.get(from)!);
      const lose = g.back ? ((g.back[0] + g.back[1]) / 2) * this.price(x) + (x.kind === 'hero' ? 8 : 0) : 0;
      offer({ do: 'hit', t: t.id, from }, Math.max(0.5, gain(t, (g.dmg[0] + g.dmg[1]) / 2) - lose * 0.55 + (t.replied ? 1 : 0)));
    }
    if (best) return best;
    if (x.kind === 'hero' && own.length > 1) return { do: 'guard' };
    // Nobody in reach. Those with archers let the others come.
    const mine = own.some((o) => o.shots > 0 && o.kind !== 'hero'), theirs = foes.some((o) => o.shots > 0 && o.kind !== 'hero');
    if (!x.waited && (!theirs || mine)) return { do: 'wait' };
    if (mine && !theirs && this.s.round < 5) return { do: 'guard' };
    const way = flood(x.at, (c) => this.shut(c)), aims = foes.flatMap((t) => near(t.at)).filter((c) => way.steps[c] >= 0).sort((a, b) => way.steps[a] - way.steps[b]);
    if (x.flies) { const t = foes.sort((a, b) => gap(a.at, x.at) - gap(b.at, x.at))[0], c = [...reach.keys()].sort((a, b) => gap(a, t.at) - gap(b, t.at))[0]; return c === x.at ? { do: 'guard' } : { do: 'go', to: c }; }
    if (!aims.length || (this.s.tower && x.side === 1)) {
      // Shut in or shut out: as near as one can get, or stay.
      if (x.side === 0) { const t = [...reach.keys()].sort((a, b) => qOf(b) - qOf(a))[0]; if (t !== x.at && qOf(t) > qOf(x.at)) return { do: 'go', to: t }; }
      if (!aims.length || this.walled(x.at, aims[0])) return { do: 'guard' };
    }
    const path = trail(way.back, aims[0]), to = path[Math.min(path.length - 1, this.speed(x))];
    return to === x.at ? { do: 'guard' } : { do: 'go', to };
  }
  /** Plays it to the end with the computer on both sides. */
  finish(): void { for (let i = 0; i < 4000 && this.s.over < 0; i++) if (!this.act(this.think())) this.act({ do: 'guard' }); this.events = []; }
  /** What is left of an army of so many places. */
  left(side: Side, army: Army): Army { return army.map((t, i) => { const x = this.s.stacks.find((o) => o.side === side && o.slot === i); return t && x && x.n > 0 ? { ...t, n: Math.min(t.n, x.n) } : t && !x ? t : null; }); }
}
const HOME = (id: HeroId) => HEROES[id].side;
