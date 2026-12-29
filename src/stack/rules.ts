// A run of Full Stack: the way up, the deck, what is won and bought. The page and the computer
// player both go through `act`, and everything is in `s`, plain data that can be kept.
import { Rng } from '../engine';
import { FIRST, POOL, canImprove, def, type Card, type CardId } from './cards';
import { Fight, type Event, type FightState } from './fight';
import { BOSS, EASY, ELITES, HARD, type FoeId } from './foes';
import { ROWS, layMap, type Spot, type Stop } from './map';

/** Plugins last for the whole run. How rare: 1 common, 2 uncommon, 3 rare. */
export const PLUGS = {
  dark: 1, adblock: 1, passwords: 1, autofill: 1, keyboard: 1, speaker: 1, eraser: 1, coupons: 1, screenshot: 1, disk: 1, spelling: 1, mug: 1,
  history: 2, counter: 2, headphones: 2, jar: 2, translator: 2, redButton: 2, shaker: 2,
  pinned: 3, saver: 3, battery: 3,
} as const;
export type PlugId = keyof typeof PLUGS;
export const PLUG_IDS = Object.keys(PLUGS) as PlugId[];
/** Cookies are eaten once, at any time in a fight. `true` are thrown at one foe. */
export const COOKIES = { chocolate: true, mint: false, chili: false, oat: false, espresso: false, cream: false, sour: false, crumbs: false, lucky: false } as const;
export type CookieId = keyof typeof COOKIES;
export const COOKIE_IDS = Object.keys(COOKIES) as CookieId[];
/** Those that also help outside of a fight. */
export const ANYTIME: CookieId[] = ['oat'];
export const EVENTS = ['trial', 'bookmark', 'cleanup', 'wheel', 'update', 'terms', 'copier', 'duck', 'lostFile', 'robot'] as const;
export type EventId = (typeof EVENTS)[number];

export interface Loot { gold: number; cards: Card[]; plugs: PlugId[]; cookie: CookieId | null }
export interface Ware { price: number; card?: Card; plug?: PlugId; cookie?: CookieId; sold?: boolean }
/** Choosing a card of the deck, and what for. */
export type Why = 'improve' | 'remove' | 'double' | 'change';
export type Phase = 'map' | 'fight' | 'loot' | 'shop' | 'rest' | 'event' | 'pick' | 'won' | 'lost';
export interface State {
  v: number;
  seed: number;
  phase: Phase;
  hp: number;
  max: number;
  gold: number;
  deck: Card[];
  plugs: PlugId[];
  cookies: CookieId[];
  map: Spot[][];
  /** The spots gone through, by row. */
  path: number[];
  fight: FightState | null;
  loot: Loot | null;
  shop: { wares: Ware[]; removed: boolean } | null;
  event: { id: EventId; /** Which choice was taken, once it was. */ done: number; note: string } | null;
  pick: { why: Why; back: Phase } | null;
  uid: number;
  seen: EventId[];
  /** Elites and crowds fought so far, which do not come again soon. */
  met: string[];
  tally: { fights: number; dealt: number; turns: number };
}
export type Act =
  | { do: 'go'; to: number } | { do: 'play'; i: number; t: number } | { do: 'cut'; i: number } | { do: 'end' } | { do: 'step' }
  | { do: 'eat'; i: number; t: number } | { do: 'drop'; i: number }
  | { do: 'card'; i: number } | { do: 'plug'; i: number } | { do: 'cookie' } | { do: 'leave' }
  | { do: 'nap' } | { do: 'improve' } | { do: 'buy'; i: number } | { do: 'remove' } | { do: 'pick'; n: number } | { do: 'choose'; i: number };

export const START = { hp: 62, gold: 75, cookies: 3 };
export const REMOVE = 60;
const mix = (a: number, b: number) => (Math.imul(a ^ (b * 0x9e3779b9), 0x85ebca6b) ^ (a >>> 13)) | 0;

export class Game {
  events: Event[] = [];
  fight: Fight | null = null;
  constructor(public s: State) { if (s.fight) this.fight = new Fight(this, s.fight); }

  static start(seed: number): Game {
    return new Game({
      v: 1, seed, phase: 'map', hp: START.hp, max: START.hp, gold: START.gold, deck: FIRST.map((id, n) => ({ n, id, up: false })), plugs: [], cookies: [],
      map: layMap(seed), path: [], fight: null, loot: null, shop: null, event: null, pick: null, uid: FIRST.length, seen: [], met: [], tally: { fights: 0, dealt: 0, turns: 0 },
    });
  }
  copy(): Game { this.fight?.sync(); return new Game(structuredClone(this.s)); }
  has(p: PlugId): boolean { return this.s.plugs.includes(p); }
  get row(): number { return this.s.path.length; }
  get room(): number { return START.cookies + (this.has('jar') ? 1 : 0); }
  /** Dice that belong to this station, whatever was done before it. */
  private dice(salt: number): Rng { return new Rng(mix(mix(this.s.seed, this.row * 16 + (this.s.path[this.row - 1] ?? 0)), salt)); }
  /** Spots that can be gone to next. */
  ways(): number[] {
    const { s } = this;
    if (s.phase !== 'map') return [];
    return this.row ? (this.row > ROWS ? [] : s.map[this.row - 1][s.path[this.row - 1]].to) : s.map[0].map((_, i) => i);
  }
  heal(n: number): void { const { s } = this, was = s.hp; s.hp = Math.min(s.max, s.hp + n); this.events.push({ k: 'heal', to: -1, n: s.hp - was }); }
  private pay(n: number): void { this.s.gold += n; this.events.push({ k: 'gold', n }); }
  private newCard(id: CardId, up = false): Card { return { n: this.s.uid++, id, up }; }
  private add(id: CardId, up = false): void { this.s.deck.push(this.newCard(id, up)); }

  // ---- what there is to win
  private anyCard(r: Rng, not: CardId[], best = 0): CardId {
    const x = r.next(), rare = x < 0.06 + best * 0.2 ? 2 : x < 0.38 + best ? 1 : 0;
    return r.pick(POOL[rare].filter((id) => !not.includes(id)));
  }
  private threeCards(r: Rng, best = 0): Card[] {
    const ids: CardId[] = [];
    while (ids.length < (this.has('translator') ? 4 : 3)) ids.push(this.anyCard(r, ids, best));
    return ids.map((id) => this.newCard(id, r.next() < 0.04 * this.row));
  }
  private anyPlug(r: Rng, not: PlugId[] = []): PlugId | null {
    const free = PLUG_IDS.filter((p) => !this.has(p) && !not.includes(p));
    const x = r.next(), rare = x < 0.15 ? 3 : x < 0.5 ? 2 : 1;
    const of = free.filter((p) => PLUGS[p] === rare);
    return of.length ? r.pick(of) : free.length ? r.pick(free) : null;
  }
  private gain(p: PlugId): void {
    const { s } = this;
    s.plugs.push(p);
    if (p === 'disk') { s.max += 10; s.hp += 10; }
    if (p === 'screenshot') this.improveAny(2);
  }
  private improveAny(n: number): Card[] { const all = this.dice(7).shuffle(this.s.deck.filter(canImprove)).slice(0, n); for (const c of all) c.up = true; return all; }

  // ---- going somewhere
  private go(to: number): boolean {
    const { s } = this;
    if (!this.ways().includes(to)) return false;
    s.path.push(to);
    const boss = this.row > ROWS, kind: Stop = boss ? 'fight' : s.map[this.row - 1][to].kind, r = this.dice(1);
    if (boss) this.meet(BOSS);
    else if (kind === 'fight') this.meet(this.crowd(r));
    else if (kind === 'elite') { const e = r.pick(ELITES.filter((x) => !s.met.includes(x[0]))); s.met.push(e[0]); this.meet(e); }
    else if (kind === 'load') { const a = this.anyPlug(r)!, b = this.anyPlug(r, [a]); s.loot = { gold: 0, cards: [], plugs: b ? [a, b] : [a], cookie: null }; s.phase = 'loot'; }
    else if (kind === 'rest') s.phase = 'rest';
    else if (kind === 'shop') this.open(r);
    else { const id = r.pick(EVENTS.filter((e) => !s.seen.includes(e))); s.seen.push(id); s.event = { id, done: -1, note: '' }; s.phase = 'event'; }
    return true;
  }
  /** Never the same crowd twice. */
  private crowd(r: Rng): FoeId[] {
    const c = r.pick((this.row <= 3 ? EASY : HARD).filter((x) => !this.s.met.includes(x.join())));
    this.s.met.push(c.join());
    return c;
  }
  private meet(kinds: FoeId[]): void {
    const { s } = this;
    s.fight = Fight.start(this, kinds, mix(this.dice(2).int(2 ** 31), 3));
    this.fight = new Fight(this, s.fight);
    s.phase = 'fight';
    this.check();
  }
  /** Whether the fight is decided. */
  private check(): void {
    const { s, fight } = this;
    if (!fight || s.phase !== 'fight') return;
    if (s.hp <= 0) { s.phase = 'lost'; return; }
    if (fight.alive.length) return;
    s.tally.fights++;
    s.tally.turns += fight.s.turn;
    if (this.has('autofill')) this.heal(5);
    const boss = this.row > ROWS, elite = ELITES.some((e) => e[0] === fight.s.foes[0].kind), r = this.dice(4);
    s.fight = this.fight = null;
    if (boss) { s.phase = 'won'; return; }
    const gold = elite ? 28 + r.int(9) : 13 + r.int(8);
    const p = elite || s.event ? this.anyPlug(r) : null;
    s.event = null;
    s.loot = { gold, cards: this.threeCards(r, elite ? 0.25 : 0), plugs: p ? [p] : [], cookie: r.next() < 0.4 ? r.pick(COOKIE_IDS) : null };
    this.pay(gold);
    s.phase = 'loot';
  }
  private open(r: Rng): void {
    const { s } = this, off = this.has('coupons') ? 0.7 : 1, wares: Ware[] = [], ids: CardId[] = [], plugs: PlugId[] = [];
    const price = (n: number) => Math.round(n * off * r.range(0.9, 1.1));
    for (const kind of ['hit', 'hit', 'guard', 'trick', 'any']) {
      const rare = r.next() < 0.1 ? 2 : r.next() < 0.4 ? 1 : 0;
      const of = POOL[rare].filter((id) => !ids.includes(id) && (kind === 'any' || def(id).kind === kind));
      const id = r.pick(of.length ? of : POOL[0].filter((x) => !ids.includes(x)));
      ids.push(id);
      wares.push({ price: price([45, 68, 120][def(id).rare - 1]), card: this.newCard(id) });
    }
    for (let i = 0; i < 2; i++) { const p = this.anyPlug(r, plugs); if (p) { plugs.push(p); wares.push({ price: price([110, 140, 175][PLUGS[p] - 1]), plug: p }); } }
    for (const c of r.shuffle([...COOKIE_IDS]).slice(0, 2)) wares.push({ price: price(40), cookie: c });
    s.shop = { wares, removed: false };
    s.phase = 'shop';
  }
  get removal(): number { return Math.round(REMOVE * (this.has('coupons') ? 0.7 : 1)); }
  get nap(): number { return Math.round(this.s.max * 0.3) + (this.has('mug') ? 10 : 0); }
  /** Cards of the deck that can be chosen now. */
  choices(why = this.s.pick?.why): Card[] { return this.s.deck.filter((c) => (why === 'improve' ? canImprove(c) : why === 'remove' ? true : def(c.id).kind !== 'junk')); }
  private ask(why: Why, back: Phase): boolean { if (!this.choices(why).length) return false; this.s.pick = { why, back }; this.s.phase = 'pick'; return true; }

  private pick(n: number): boolean {
    const { s } = this, p = s.pick!, back = () => { s.pick = null; s.phase = p.back; };
    // Thought better of it. An event asks only once.
    if (n < 0) { if (p.back === 'event') return false; back(); return true; }
    const c = this.choices().find((x) => x.n === n);
    if (!c) return false;
    if (p.why === 'improve') c.up = true;
    else if (p.why === 'remove') { s.deck.splice(s.deck.indexOf(c), 1); if (p.back === 'shop') { this.pay(-this.removal); s.shop!.removed = true; } }
    else if (p.why === 'double') this.add(c.id, c.up);
    else { const r = this.dice(9), rare = Math.max(1, def(c.id).rare), id = r.pick(POOL[rare - 1].filter((x) => x !== c.id)); s.deck[s.deck.indexOf(c)] = this.newCard(id, true); s.event!.note = id; }
    back();
    if (p.back === 'rest') this.away();
    return true;
  }
  private away(): void { const { s } = this; s.loot = s.shop = s.event = s.pick = null; s.phase = 'map'; }

  // ---- unknown links
  /** Which of an event's choices can be taken. */
  able(i: number): boolean { const { s } = this, id = s.event!.id; return i !== 0 || (id === 'wheel' ? s.gold >= 30 : id === 'cleanup' || id === 'copier' || id === 'lostFile' ? this.choices(id === 'cleanup' ? 'remove' : 'double').length > 0 : id !== 'bookmark' || s.hp > 7); }
  private choose(i: number): boolean {
    const { s } = this, e = s.event!, r = this.dice(5);
    if (e.done >= 0 || i < 0 || i > 1 || !this.able(i)) return false;
    e.done = i;
    const cookies = (n: number) => { for (let k = 0; k < n && s.cookies.length < this.room; k++) s.cookies.push(r.pick(COOKIE_IDS)); };
    const lose = (n: number) => { s.hp = Math.max(1, s.hp - n); this.events.push({ k: 'hurt', n, stopped: 0, self: true }); };
    switch (e.id) {
      case 'trial': if (i) this.heal(6); else { cookies(3); this.add('bundle'); } break;
      case 'bookmark': if (i) this.pay(20); else { lose(7); s.loot = { gold: 0, cards: this.threeCards(r, 0.62), plugs: [], cookie: null }; s.event = null; s.phase = 'loot'; } break;
      case 'cleanup': if (i) this.heal(12); else this.ask('remove', 'event'); break;
      case 'wheel': if (i) break; this.pay(-30); { const x = r.int(3), p = x ? null : this.anyPlug(r); if (p) { this.gain(p); e.note = p; } else if (x === 1) { this.pay(75); e.note = '75'; } else e.note = ''; } break;
      case 'update': if (i) this.heal(5); else { lose(8); e.note = this.improveAny(2).map((c) => c.id).join(); } break;
      case 'terms': if (i) { lose(5); this.pay(45); } else { const p = this.anyPlug(r); if (p) { this.gain(p); e.note = p; } this.add('bundle'); } break;
      case 'copier': if (i) this.pay(25); else this.ask('double', 'event'); break;
      case 'duck': if (i) { s.max += 5; s.hp += 5; } else this.heal(18); break;
      case 'lostFile': if (i) this.pay(35); else this.ask('change', 'event'); break;
      case 'robot': if (i) this.pay(25); else this.meet(['lowPower', 'floatBall']); break;
    }
    return true;
  }

  private eat(i: number, t: number): boolean {
    const { s, fight: f } = this, id = s.cookies[i];
    if (!id || (!f && !(ANYTIME.includes(id) && ['map', 'loot', 'shop', 'rest', 'event'].includes(s.phase))) || (f && f.s.at >= 0)) return false;
    if (COOKIES[id] && !(f!.s.foes[t]?.hp > 0)) return false;
    if (id === 'lucky' && !f!.s.clip) return false;
    s.cookies.splice(i, 1);
    switch (id) {
      case 'chocolate': f!.wound(f!.s.foes[t], 20); break;
      case 'mint': f!.guard(16); break;
      case 'chili': f!.anger(5); break;
      case 'oat': this.heal(14); break;
      case 'espresso': f!.power(2); break;
      case 'cream': f!.draw(3); break;
      case 'sour': f!.markAll('lag', 3); break;
      case 'crumbs': f!.markAll('hole', 3); break;
      case 'lucky': f!.give(f!.s.clip!.id, f!.s.clip!.up); f!.s.hand[f!.s.hand.length - 1].free = true; break;
    }
    return true;
  }

  /** Does one thing. False if it is not allowed now, and then nothing has changed. */
  act(a: Act): boolean {
    this.events = [];
    const { s, fight: f } = this;
    const ok = ((): boolean => {
      if (a.do === 'eat') return this.eat(a.i, a.t);
      if (a.do === 'drop') { if (!s.cookies[a.i]) return false; s.cookies.splice(a.i, 1); return true; }
      switch (s.phase) {
        case 'map': return a.do === 'go' && this.go(a.to);
        case 'fight':
          if (a.do === 'play') return f!.play(a.i, a.t);
          if (a.do === 'cut') return f!.cut(a.i);
          if (a.do === 'end') return f!.end();
          if (a.do === 'step' && f!.s.at >= 0) { f!.step(); return true; }
          return false;
        case 'loot': {
          const l = s.loot!;
          if (a.do === 'card' && l.cards[a.i]) { s.deck.push(l.cards[a.i]); l.cards = []; return true; }
          if (a.do === 'plug' && l.plugs[a.i]) { this.gain(l.plugs[a.i]); l.plugs = []; return true; }
          if (a.do === 'cookie' && l.cookie && s.cookies.length < this.room) { s.cookies.push(l.cookie); l.cookie = null; return true; }
          if (a.do === 'leave') { this.away(); return true; }
          return false;
        }
        case 'rest':
          if (a.do === 'nap') { this.heal(this.nap); this.away(); return true; }
          return a.do === 'improve' ? this.ask('improve', 'rest') : false;
        case 'shop': {
          if (a.do === 'leave') { this.away(); return true; }
          if (a.do === 'remove') return !s.shop!.removed && s.gold >= this.removal && this.ask('remove', 'shop');
          const w = a.do === 'buy' ? s.shop!.wares[a.i] : undefined;
          if (!w || w.sold || w.price > s.gold || (w.cookie && s.cookies.length >= this.room)) return false;
          this.pay(-w.price);
          w.sold = true;
          if (w.card) s.deck.push(w.card);
          if (w.plug) this.gain(w.plug);
          if (w.cookie) s.cookies.push(w.cookie);
          return true;
        }
        case 'pick': return a.do === 'pick' && this.pick(a.n);
        case 'event':
          if (a.do === 'choose') return this.choose(a.i);
          if (a.do === 'leave' && s.event!.done >= 0) { this.away(); return true; }
          return false;
      }
      return false;
    })();
    if (ok) { for (const e of this.events) if (e.k === 'hit') s.tally.dealt += e.n; this.check(); this.fight?.sync(); }
    return ok;
  }
}
