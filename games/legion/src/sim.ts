// The rules. Nothing here knows of the screen. The state is plain data, all chance comes from one
// seed, and players act only through `order`, so that a round could be played over a network.
import { Rng } from '../../../shared/engine';
import {
  ANIMALS, BOOST, BOSSES, BREAK, EASE, EASE_UP, FIRST_BREAK, FOES, HALL_W, HIRES, HOST, HOST_STAT, HOST_UP, HZ, INCOME, AURA, HALF, LANE_H, LANE_L, LATE, LATE_UP, OVER,
  PER_INCOME, PITCH, QUEUE, RAM, RATE, SELL, SHARE, SQUAD, START, TABLE, THREAD, WAVE, WAVES, YARD, aim, bounty,
  type Attack, type Armour, type Gifts, type HostPart, type Kind, type Lv, type Squad, type Stat,
} from './data';

/** An animal in its place. What fights is a `Body` made from it. */
export interface Pet { id: number; kind: Kind; lv: Lv; x: number; y: number; paid: number; fresh: boolean; kills: number; }
export interface Body {
  id: number; foe: boolean; kind: string; lv: number; own: number; pet: number;
  x: number; y: number; hp: number; max: number; dmg: number; cd: number; range: number; speed: number; size: number; attack: Attack; armour: Armour; gifts: Gifts;
  wait: number; aim: number; slow: number; slowBy: number; stun: number; sick: number; sickBy: number;
  /** From auras nearby, looked up now and then. */
  power: number; haste: number; guard: number; mend: number; thirst: number;
  pay: number; hired: boolean; dir: number; moving: boolean; woken: boolean;
}
export interface Player {
  /** `kinds` are the animals to choose from. Those of a squad, unless they were drawn. */
  squad: Squad | 'drawn'; kinds: Kind[]; human: boolean; more?: number; bytes: number; band: number; threads: number; boost: number; ram: number; income: number;
  pets: Pet[]; queue: number[]; sent: number; leaks: number; kills: number; ready: boolean;
}
export interface Team { base: number; hp: number; up: Record<HostPart, number>; wait: number; pulse: number; }
export interface State {
  /** Lanes of each team, 1 to 4. */
  n: number;
  tick: number; wave: number; phase: 'break' | 'fight' | 'over'; left: number; since: number; next: number; won: number;
  players: Player[]; teams: Team[];
  /** Four lanes and the hall for each team. */
  zones: Body[][]; rng: number;
}
export type Order =
  | { do: 'place'; kind: Kind; x: number; y: number } | { do: 'move'; pet: number; x: number; y: number } | { do: 'raise'; pet: number } | { do: 'sell'; pet: number }
  | { do: 'hire'; n: number } | { do: 'thread' } | { do: 'boost' } | { do: 'ram' } | { do: 'host'; part: HostPart } | { do: 'ready' };
export type No = 'poor' | 'band' | 'ram' | 'taken' | 'locked' | 'most' | 'early' | 'full';
export type Ev =
  | { t: 'hit'; z: number; from: number; x: number; y: number; tx: number; ty: number; attack: Attack; far: boolean; splash: boolean; crit: boolean; own: number }
  | { t: 'die'; z: number; x: number; y: number; foe: boolean; kind: string; pay: number; own: number } | { t: 'host'; team: number } | { t: 'pulse'; team: number } | { t: 'shot'; team: number; x: number; y: number }
  | { t: 'leak'; own: number; kind: string } | { t: 'wave'; n: number } | { t: 'break'; n: number } | { t: 'clear'; own: number } | { t: 'over'; won: number };

/** Who and what is where, with `n` players in a team: player 0 to n-1 are the first team, and each team has a zone for every lane and one for its hall. */
export class Field {
  constructor(readonly n: number) {}
  team(p: number): number { return p < this.n ? 0 : 1; }
  zone(p: number): number { return this.team(p) * (this.n + 1) + (p % this.n); }
  hall(team: number): number { return team * (this.n + 1) + this.n; }
  isHall(z: number): boolean { return z % (this.n + 1) === this.n; }
  teamAt(z: number): number { return z > this.n ? 1 : 0; }
  /** Whom a player's popups go to: the same lane of the other team. */
  rival(p: number): number { return (p + this.n) % (this.n * 2); }
  /** The edge of a player's lane, in the ground of their team. */
  top(p: number): number { return (p % this.n) * PITCH; }
  /** The width of all lanes, and where in it the host stands. */
  get size(): number { return PITCH * this.n - 2; }
  get mid(): number { return this.size / 2; }
}

/** The strength of one popup out of `n` that are together worth `v`. */
export function foeStat(kind: string, v: number, n: number, tank = 1, gifts: Gifts = {}): Stat {
  const f = FOES[kind];
  const part = f.range > 2 ? 0.78 : 1;
  const boss = BOSSES.includes(kind);
  // A single big one is never surrounded by its own, so it gets more, and it hits several at once.
  const k = boss ? 0.5 : 1;
  return {
    hp: Math.round((v * 8.2 * tank * part * k) / n), dmg: ((v * 0.66 * part * (boss ? 0.5 : 1)) / n / tank) * 1, cd: 1, range: f.range, speed: f.speed,
    size: boss ? 1.1 : 0.3 + Math.min(0.2, (v / n) / 1500), attack: f.attack, armour: f.armour, gifts: boss ? { splash: 0.25, ...gifts } : gifts,
  };
}
export const worthOf = (p: Player): number => p.pets.reduce((n, q) => n + q.paid, 0);
export const ramOf = (p: Player): number => p.pets.reduce((n, q) => n + ANIMALS[q.kind].ram, 0);
export const roomOf = (p: Player): number => START.ram + p.ram * RAM.add;
export const hostMax = (t: Team): number => t.base + t.up.hp * HOST_STAT.hpUp;
export const bandOf = (p: Player): number => p.threads * (RATE + p.boost * BOOST.add);
export const sellFor = (q: Pet): number => (q.fresh ? q.paid : Math.floor(q.paid * SELL));
export function waveOf(n: number): { n: number; kind: string; v: number } {
  const [count, kind] = WAVE[Math.min(n, WAVES) - 1];
  return { n: count, kind, v: aim(n) * (EASE + EASE_UP * n) * (1 + Math.max(0, n - WAVES) * OVER) };
}

export class Sim {
  s: State;
  events: Ev[] = [];
  readonly f: Field;
  private rng: Rng;

  /** Two teams of the same size, one after the other. */
  constructor(seed: number, players: { squad: Squad | 'drawn'; kinds?: Kind[]; human: boolean; more?: number }[]) {
    const n = players.length / 2, base = Math.round(HOST_STAT.hp * SHARE[n]);
    this.f = new Field(n);
    this.rng = new Rng(seed);
    const team = (): Team => ({ base, hp: base, up: { hp: 0, dmg: 0, regen: 0 }, wait: 0, pulse: 0 });
    this.s = {
      n, tick: 0, wave: 1, phase: 'break', left: FIRST_BREAK, since: 0, next: 1, won: -1, rng: 0, teams: [team(), team()], zones: Array.from({ length: (n + 1) * 2 }, () => []),
      players: players.map((p) => ({ ...p, kinds: p.kinds ?? SQUAD[p.squad as Squad], bytes: START.bytes, band: START.band, threads: START.threads, boost: 0, ram: 0, income: INCOME, pets: [], queue: [], sent: 0, leaks: 0, kills: 0, ready: false })),
    };
  }

  /** All there is to go on from, chance too. */
  keep(): State { return { ...this.s, rng: this.rng.state }; }
  take(s: State): void { this.s = s; this.rng.state = s.rng; }

  // ---- what players do ------------------------------------------------------------------------------
  /** Who takes up the place (x, y), counted in cells from the corner of the yard. */
  petAt(p: number, x: number, y: number): Pet | undefined { return this.s.players[p].pets.find((q) => x >= q.x && y >= q.y && x < q.x + 1 && y < q.y + 1); }
  /** Who stands in the way of an animal whose corner is at (x, y). */
  inWay(p: number, x: number, y: number, but = 0): Pet[] { return this.s.players[p].pets.filter((q) => q.id !== but && Math.abs(q.x - x) < 1 && Math.abs(q.y - y) < 1); }
  /** Whether that is a place in the yard, on a step of half a cell. */
  inYard(x: number, y: number): boolean { return x >= 0 && y >= 0 && x <= YARD.w - 1 && y <= YARD.h - 1 && Number.isInteger(x / HALF) && Number.isInteger(y / HALF); }
  /** Does it, or says why not. */
  order(p: number, o: Order): No | null {
    const { s } = this, me = s.players[p];
    const pay = (bytes: number, band = 0): No | null => {
      if (me.bytes < bytes) return 'poor';
      if (me.band < band) return 'band';
      me.bytes -= bytes; me.band -= band;
      return null;
    };
    const pet = 'pet' in o ? me.pets.find((q) => q.id === o.pet) : undefined;
    const free = (x: number, y: number) => this.inYard(x, y) && !this.inWay(p, x, y).length;
    if (s.phase === 'over') return 'locked';
    switch (o.do) {
      case 'place': {
        const a = ANIMALS[o.kind];
        if (s.phase !== 'break') return 'locked';
        if (!me.kinds.includes(o.kind) || !free(o.x, o.y)) return 'taken';
        if (ramOf(me) + a.ram > roomOf(me)) return 'ram';
        const no = pay(a.cost);
        if (no) return no;
        me.pets.push({ id: s.next++, kind: o.kind, lv: 0, x: o.x, y: o.y, paid: a.cost, fresh: true, kills: 0 });
        return null;
      }
      case 'move': {
        if (s.phase !== 'break') return 'locked';
        if (!pet || !this.inYard(o.x, o.y)) return 'taken';
        const others = this.inWay(p, o.x, o.y, pet.id);
        if (others.length > 1) return 'taken';
        // Onto one other: they change places.
        const [other] = others;
        if (other) { const [x, y] = [other.x, other.y]; [other.x, other.y] = [pet.x, pet.y]; [pet.x, pet.y] = [x, y]; } else [pet.x, pet.y] = [o.x, o.y];
        return null;
      }
      case 'raise': {
        if (s.phase !== 'break') return 'locked';
        if (!pet) return 'taken';
        const cost = ANIMALS[pet.kind].ups[pet.lv];
        if (!cost) return 'most';
        const no = pay(cost);
        if (no) return no;
        pet.lv++;
        pet.paid += cost;
        return null;
      }
      case 'sell': {
        if (s.phase !== 'break') return 'locked';
        if (!pet) return 'taken';
        me.bytes += sellFor(pet);
        me.pets = me.pets.filter((q) => q !== pet);
        return null;
      }
      case 'hire': {
        const h = HIRES[o.n];
        if (s.wave < h.from) return 'early';
        if (me.queue.length >= QUEUE) return 'full';
        const no = pay(0, h.cost);
        if (no) return no;
        me.queue.push(o.n);
        me.income += h.cost / PER_INCOME;
        me.sent += h.cost;
        return null;
      }
      case 'thread': { if (me.threads >= THREAD.most) return 'most'; const no = pay(THREAD.bytes(me.threads)); if (!no) me.threads++; return no; }
      case 'boost': { if (me.boost >= BOOST.most) return 'most'; const no = pay(BOOST.bytes(me.boost), BOOST.band(me.boost)); if (!no) me.boost++; return no; }
      case 'ram': { if (me.ram >= RAM.most) return 'most'; const no = pay(RAM.bytes(me.ram), RAM.band(me.ram)); if (!no) me.ram++; return no; }
      case 'host': {
        const t = s.teams[this.f.team(p)];
        if (t.up[o.part] >= HOST_UP.most) return 'most';
        const no = pay(0, HOST_UP.cost);
        if (no) return no;
        t.up[o.part]++;
        if (o.part === 'hp') t.hp += HOST_STAT.hpUp;
        me.income += HOST_UP.income;
        return null;
      }
      case 'ready': if (s.phase === 'break') me.ready = true; return null;
    }
  }

  // ---- a wave ----------------------------------------------------------------------------------------------
  private body(st: Stat, o: Partial<Body>): Body {
    return {
      id: this.s.next++, foe: false, kind: '', lv: 0, own: 0, pet: 0, x: 0, y: 0, max: st.hp, wait: this.rng.next() * 0.4, aim: 0, slow: 0, slowBy: 0, stun: 0, sick: 0, sickBy: 0,
      power: 0, haste: 0, guard: 0, mend: 0, thirst: 0, pay: 0, hired: false, dir: -1, moving: false, woken: false, ...st, gifts: st.gifts, ...o,
    };
  }
  private begin(): void {
    const { s } = this, w = waveOf(s.wave), all = s.players.map((p) => p.queue);
    s.phase = 'fight';
    s.since = 0;
    s.players.forEach((p, i) => {
      const zone = s.zones[this.f.zone(i)], y0 = this.f.top(i);
      for (const q of p.pets) { q.fresh = false; zone.push(this.body(ANIMALS[q.kind].lv[q.lv], { kind: q.kind, lv: q.lv, own: i, pet: q.id, x: YARD.x + q.x + 0.5, y: y0 + q.y + 0.5, dir: -1 })); }
      const rows = Math.min(5, w.n);
      const st = foeStat(w.kind, w.v, w.n);
      for (let k = 0; k < w.n; k++) zone.push(this.body(st, { foe: true, kind: w.kind, own: i, dir: 1, pay: bounty(s.wave) / w.n, x: 0.8 - Math.floor(k / rows) * 1.1, y: y0 + ((k % rows) + 0.5) * (LANE_H / rows) }));
      const queue = all[this.f.rival(i)];
      queue.forEach((n, k) => {
        const h = HIRES[n];
        // They grow a little with the waves, so that early kinds stay of use.
        zone.push(this.body(foeStat(h.foe, h.worth * (1 + 0.012 * s.wave), 1, h.tank, h.gifts), { foe: true, kind: h.foe, own: i, dir: 1, hired: true, pay: h.cost / PER_INCOME, x: 1.7 - Math.floor(k / 6) * 1.1, y: y0 + ((k % 6) + 0.5) * (LANE_H / 6) }));
      });
    });
    for (const p of s.players) { p.queue = []; p.ready = false; }
    this.events.push({ t: 'wave', n: s.wave });
  }
  private end(): void {
    const { s } = this;
    for (const z of s.zones) z.length = 0;
    for (const p of s.players) p.bytes += Math.round(p.income * (1 + (p.more ?? 0)));
    for (const t of s.teams) { t.wait = t.pulse = 0; }
    this.events.push({ t: 'break', n: s.wave });
    s.wave++;
    s.phase = 'break';
    s.left = BREAK;
  }

  step(): void {
    const { s } = this;
    if (s.phase === 'over') return;
    s.tick++;
    for (const p of s.players) p.band += bandOf(p) / HZ;
    if (s.phase === 'break') {
      s.left -= 1 / HZ;
      if (s.left <= 0 || s.players.every((p) => p.ready || !p.human)) this.begin();
      return;
    }
    s.since += 1 / HZ;
    let foes = 0;
    for (let z = 0; z < s.zones.length; z++) { this.zone(z); for (const b of s.zones[z]) if (b.foe) foes++; }
    this.hosts();
    if ((s.phase as string) !== 'over' && !foes) this.end();
    s.rng = this.rng.state;
  }

  private hosts(): void {
    const { s } = this, H = HOST_STAT, dt = 1 / HZ;
    s.teams.forEach((t, i) => {
      const hall = s.zones[this.f.hall(i)];
      t.hp = Math.min(hostMax(t), t.hp + (H.regen + t.up.regen * H.regenUp) * dt);
      t.wait -= dt;
      t.pulse += dt;
      const hit = H.dmg * SHARE[s.n] * (1 + t.up.dmg * H.dmgUp) * (1 + H.grow * (s.wave - 1));
      if (t.wait <= 0) {
        let best: Body | undefined, d = H.range;
        for (const b of hall) if (b.foe) { const e = Math.hypot(b.x - HOST.x, b.y - this.f.mid); if (e < d) { d = e; best = b; } }
        if (best) {
          t.wait = H.cd;
          this.events.push({ t: 'shot', team: i, x: best.x, y: best.y });
          for (const b of hall) if (b.foe) { const e = Math.hypot(b.x - best.x, b.y - best.y); if (e < 1.4) this.hurt(this.f.hall(i), b, b === best ? hit : hit * 0.5, null); }
        }
      }
      if (t.pulse >= H.wave.every && hall.some((b) => b.foe && Math.hypot(b.x - HOST.x, b.y - this.f.mid) < H.wave.r)) {
        t.pulse = 0;
        this.events.push({ t: 'pulse', team: i });
        for (const b of [...hall]) if (b.foe && Math.hypot(b.x - HOST.x, b.y - this.f.mid) < H.wave.r) { b.stun = Math.max(b.stun, H.wave.stun); this.hurt(this.f.hall(i), b, hit * H.wave.dmg, null); }
      }
    });
    const down = s.teams.map((t) => t.hp <= 0);
    if (down[0] || down[1]) {
      // Both at once: whoever stands less far below nothing.
      s.won = down[0] && down[1] ? +(s.teams[1].hp > s.teams[0].hp) : down[0] ? 1 : 0;
      s.phase = 'over';
      this.events.push({ t: 'over', won: s.won });
    }
  }

  private zone(z: number): void {
    const { s } = this, list = s.zones[z], dt = 1 / HZ;
    if (!list.length) return;
    const hall = this.f.isHall(z), team = this.f.teamAt(z), lane = z % (s.n + 1);
    const y0 = hall ? 0 : lane * PITCH, y1 = hall ? this.f.size : y0 + LANE_H, x0 = hall ? LANE_L : -9, x1 = LANE_L + (hall ? HALL_W : 0.1);
    if (s.tick % 10 === z % 10) this.auras(list);
    const angry = 1 + Math.max(0, s.since - LATE) * LATE_UP;
    let foes = 0;
    for (const b of [...list]) {
      if (b.hp <= 0) continue;
      if (b.foe) foes++;
      if (b.sick > 0) { b.sick -= dt; this.hurt(z, b, b.sickBy * dt, null); if (b.hp <= 0) continue; }
      if (b.mend) b.hp = Math.min(b.max, b.hp + b.mend * dt);
      if (b.slow > 0) b.slow -= dt;
      b.moving = false;
      if (b.stun > 0) { b.stun -= dt; continue; }
      const pace = (b.slow > 0 ? 1 - b.slowBy : 1);
      b.wait -= dt * pace * (1 + b.haste + (b.gifts.rage && b.hp < b.max / 2 ? b.gifts.rage : 0));
      // Whom it goes for. It looks around now and then, and at once when there is nobody.
      let t = b.aim ? list.find((o) => o.id === b.aim && o.hp > 0) : undefined;
      if (!t || (s.tick + b.id) % 12 === 0) {
        let d = b.foe ? (hall ? 2.6 : 5) : b.woken || hall ? 99 : Math.max(6.5, b.range + 2);
        const old = t;
        t = undefined;
        for (const o of list) if (o.foe !== b.foe && o.hp > 0) { const e = Math.hypot(o.x - b.x, o.y - b.y) - o.size - (o === old ? 0.6 : 0); if (e < d) { d = e; t = o; } }
        b.aim = t?.id ?? 0;
        if (t) b.woken = true;
      }
      let [gx, gy] = [b.x, b.y];
      let reach = b.range + b.size;
      const atHost = !t && b.foe && hall;
      if (t) { gx = t.x; gy = t.y; reach += t.size; } else if (atHost) { gx = HOST.x; gy = this.f.mid; reach += HOST.r; } else if (b.foe) { gx = LANE_L + 1; gy = b.y; reach = 0; } else continue;
      const [dx, dy] = [gx - b.x, gy - b.y], d = Math.hypot(dx, dy) || 1e-6;
      if (Math.abs(dx) > 0.05) b.dir = Math.sign(dx);
      if (d <= reach) {
        if (b.wait > 0) continue;
        b.wait = b.cd;
        const dmg = b.dmg * (1 + b.power) * (b.foe ? angry : 1);
        if (t) this.strike(z, b, t, dmg);
        else { s.teams[team].hp -= dmg / (1 + HOST_STAT.harder * (s.wave - 1)); this.events.push({ t: 'hit', z, from: b.id, x: b.x, y: b.y, tx: HOST.x, ty: this.f.mid, attack: b.attack, far: b.range > 2, splash: false, crit: false, own: b.own }, { t: 'host', team }); }
        continue;
      }
      b.moving = true;
      const v = b.speed * pace * dt;
      b.x += (dx / d) * v;
      b.y += (dy / d) * v;
      if (b.foe && !hall && b.x >= LANE_L) {
        b.x = LANE_L + 0.4;
        b.aim = 0;
        list.splice(list.indexOf(b), 1);
        s.zones[this.f.hall(team)].push(b);
        s.players[b.own].leaks++;
        this.events.push({ t: 'leak', own: b.own, kind: b.kind });
      }
    }
    // Nobody stands in anybody else.
    for (let i = 0; i < list.length; i++) for (let j = i + 1; j < list.length; j++) {
      const [a, b] = [list[i], list[j]];
      const dx = b.x - a.x, dy = b.y - a.y, r = (a.size + b.size) * 0.92;
      if (dx > r || dx < -r || dy > r || dy < -r) continue;
      const d = Math.hypot(dx, dy) || 0.01;
      if (d >= r) continue;
      const push = ((r - d) / d) * 0.3, m = b.size / (a.size + b.size);
      const px = (dx || 0.01) * push, py = (dy || (a.id % 2 ? 0.01 : -0.01)) * push;
      a.x -= px * m; a.y -= py * m; b.x += px * (1 - m); b.y += py * (1 - m);
    }
    for (const b of list) {
      b.y = Math.max(y0 + b.size, Math.min(y1 - b.size, b.y));
      if (!(b.foe && !hall)) b.x = Math.max(x0 + b.size, Math.min(x1 - b.size, b.x));
      if (hall && b.hp > 0) { const dx = b.x - HOST.x, dy = b.y - this.f.mid, d = Math.hypot(dx, dy) || 1, r = HOST.r + b.size; if (d < r) { b.x = HOST.x + (dx / d) * r; b.y = this.f.mid + (dy / d) * r; } }
    }
    if (list.some((b) => b.hp <= 0)) s.zones[z] = list.filter((b) => b.hp > 0);
    // A lane that is done sends whoever still stands to help at the host.
    if (!hall && !foes && s.zones[z].length && !s.zones[z].some((b) => b.foe)) {
      const mine = s.zones[z], own = mine[0].own;
      mine.forEach((b, i) => { b.x = HOST.x - 2.2 - (i % 2) * 0.8; b.y = this.f.mid + ((i >> 1) - mine.length / 4) * 0.8; b.aim = 0; b.dir = -1; });
      s.zones[this.f.hall(team)].push(...mine);
      s.zones[z] = [];
      this.events.push({ t: 'clear', own });
    }
  }

  private auras(list: Body[]): void {
    const give = list.filter((b) => b.hp > 0 && (b.gifts.power || b.gifts.haste || b.gifts.guard || b.gifts.heal || b.gifts.thirst));
    for (const b of list) {
      b.power = b.haste = b.guard = b.mend = b.thirst = 0;
      for (const g of give) {
        if (g.foe !== b.foe || Math.hypot(g.x - b.x, g.y - b.y) > AURA) continue;
        b.power = Math.max(b.power, g.gifts.power ?? 0);
        b.haste = Math.max(b.haste, g.gifts.haste ?? 0);
        b.guard = Math.max(b.guard, g.gifts.guard ?? 0);
        b.thirst = Math.max(b.thirst, g.gifts.thirst ?? 0);
        b.mend = Math.max(b.mend, (g.gifts.heal ?? 0) * g.dmg);
      }
    }
  }
  private strike(z: number, a: Body, t: Body, dmg: number): void {
    const { s } = this, g = a.gifts, list = s.zones[z];
    const crit = !!g.crit && this.rng.next() < g.crit;
    if (crit) dmg *= 3;
    this.events.push({ t: 'hit', z, from: a.id, x: a.x, y: a.y, tx: t.x, ty: t.y, attack: a.attack, far: a.range > 2, splash: !!g.splash, crit, own: a.own });
    if (g.slow) { t.slow = 2; t.slowBy = Math.max(t.slow > 0 ? t.slowBy : 0, g.slow); }
    if (g.stun && this.rng.next() < g.stun && !BOSSES.includes(t.kind)) t.stun = Math.max(t.stun, 1);
    if (g.poison) { t.sick = 3; t.sickBy = Math.max(t.sickBy, (dmg * TABLE[a.attack][t.armour] * g.poison) / Math.max(a.cd, 1)); }
    this.hurt(z, t, dmg, a);
    if (g.splash) for (const o of list) if (o !== t && o.foe === t.foe && o.hp > 0 && Math.hypot(o.x - t.x, o.y - t.y) < 1.5 + o.size) this.hurt(z, o, dmg * g.splash, a);
    if (g.chain) {
      const had = new Set([t.id]);
      let from = t, k = dmg;
      for (let i = 0; i < g.chain; i++) {
        k *= 0.7;
        let next: Body | undefined, d = 3;
        for (const o of list) if (o.foe === t.foe && o.hp > 0 && !had.has(o.id)) { const e = Math.hypot(o.x - from.x, o.y - from.y); if (e < d) { d = e; next = o; } }
        if (!next) break;
        this.events.push({ t: 'hit', z, from: a.id, x: from.x, y: from.y, tx: next.x, ty: next.y, attack: a.attack, far: true, splash: false, crit: false, own: a.own });
        had.add(next.id);
        this.hurt(z, next, k, a);
        from = next;
      }
    }
  }
  private hurt(z: number, b: Body, dmg: number, by: Body | null): void {
    if (b.hp <= 0) return;
    if (by) {
      if (b.gifts.dodge && this.rng.next() < b.gifts.dodge) return;
      dmg *= TABLE[by.attack][b.armour] * (1 - b.guard);
      const leech = (by.gifts.leech ?? 0) + by.thirst;
      if (leech) by.hp = Math.min(by.max, by.hp + Math.min(dmg, b.hp) * leech);
    }
    b.hp -= dmg;
    if (by && b.gifts.thorns && by.range < 2 && by.hp > 0) { by.hp -= dmg * b.gifts.thorns; if (by.hp <= 0) this.fall(z, by, b); }
    if (b.hp <= 0) this.fall(z, b, by);
  }
  private fall(z: number, b: Body, by: Body | null): void {
    const { s } = this;
    let pay = 0;
    if (b.foe) {
      const own = by && !by.foe ? by.own : b.own, me = s.players[own];
      me.kills++;
      // What gets through pays the one who let it through half, and whoever helps the other half.
      const leaked = this.f.isHall(z);
      pay = leaked ? b.pay * 0.5 : b.pay;
      s.players[b.own].bytes += pay;
      if (leaked && by && own !== b.own) me.bytes += pay;
      const pet = by && s.players[by.own].pets.find((q) => q.id === by.pet);
      if (pet) pet.kills++;
    }
    this.events.push({ t: 'die', z, x: b.x, y: b.y, foe: b.foe, kind: b.kind, pay, own: b.own });
    if (b.gifts.burst) for (const o of [...s.zones[z]]) if (o.foe !== b.foe && o.hp > 0 && Math.hypot(o.x - b.x, o.y - b.y) < 2) this.hurt(z, o, b.max * b.gifts.burst, null);
  }
}
