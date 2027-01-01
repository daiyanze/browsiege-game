// Mahjong for four, by the Chinese official rules (`gb`) or as in Sichuan, where they play on until three have won (`sc`).
// Seat 1 sits to the right of seat 0, 2 opposite and 3 to the left. Play goes to the right.
import { Rng } from '../../../shared/engine';
import * as gb from './gb';
import * as sc from './sc';
import { count, kindOf, rankOf, suitOf, FLOWER, type Kind, type Tile } from './tiles';

export type Rule = 'gb' | 'sc';
export const RULES_OF: Rule[] = ['gb', 'sc'];
/** What a mod may change, and what is settled at this table. */
export const HOUSE = {
  /** How many hands a game has. */
  lengths: [4, 8, 16],
  gb: { /** Points that a hand needs. */ least: 8, /** What everybody pays on top of them. */ base: 8 },
  sc: { /** No hand is worth more. */ most: 8, /** What everybody adds for a win with one's own tile. */ self: 1, /** Paid for a kong: hidden, by everybody. With a tile that was thrown, by who threw it. Added to a pung, by everybody. */ kongs: [2, 2, 1], /** Tiles that change hands at the start. */ swap: 3 },
};
export function tune(h: { lengths?: number[]; gb?: Partial<typeof HOUSE.gb>; sc?: Partial<typeof HOUSE.sc> } = {}): void { if (h.lengths) HOUSE.lengths = h.lengths; Object.assign(HOUSE.gb, h.gb); Object.assign(HOUSE.sc, h.sc); }

export interface Meld { t: 'chow' | 'pung' | 'kong'; k: Kind; tiles: Tile[]; /** Who threw one of them, or -1. */ from: number; hidden?: boolean }
export interface Win { p: number; /** Who it was taken from, or -1. */ from: number; tile: Tile; points: number; fans: [string, number][]; gain: number }
/** Points that went from one to another beside a win: for a kong, or for not being ready in the end. `back` was paid back again. */
export interface Pay { why: 'kong' | 'ready'; to: number; from: number; n: number; back?: boolean }
/** Something to be seen or heard. `c` is a tile that everybody may see. */
export interface News { p: number; do: 'deal' | 'swap' | 'void' | 'flower' | 'draw' | 'drop' | 'chow' | 'pung' | 'kong' | 'win' | 'wall'; c?: Tile; from?: number }
export type Act = { do: 'swap'; tiles: Tile[] } | { do: 'void'; suit: number } | { do: 'drop'; tile: Tile } | { do: 'kong'; k: Kind } | { do: 'win' } | { do: 'pung' } | { do: 'chow'; k: Kind } | { do: 'pass' };
/** What may be done now. `chows` are the lowest kinds of the rows. */
export interface May { drops: Tile[]; kongs: Kind[]; win: { points: number; fans: [string, number][] } | null; pung: boolean; chows: Kind[]; pass: boolean }
export interface State {
  rule: Rule; seed: number; length: number; swaps: boolean;
  /** Which hand it is, from 0, who deals, and who dealt first. */
  hand: number; dealer: number; first: number;
  phase: 'swap' | 'void' | 'turn' | 'claim' | 'scored' | 'over';
  /** Taken from the front, and from the back after a kong or a flower. */
  wall: Tile[];
  hands: Tile[][]; melds: Meld[][]; flowers: Tile[][]; rivers: Tile[][];
  turn: number;
  /** The tile just drawn by whose turn it is, or -1, and whether it came after a kong. */
  drawn: Tile; spare: boolean;
  /** The tile that others may take: one that was thrown, or added to a pung. `kong` is the pay of a kong that came right before. */
  last: { p: number; c: Tile; rob: boolean; kong: number[] | null } | null;
  /** For each seat the most it may do with that tile, 0 to 3, and what it has said. */
  asked: number[]; said: (Act | null)[];
  /** Sichuan: what each gives away and got, which way, the suit each does without, and points of a win that was let go by. */
  given: (Tile[] | null)[]; got: Tile[][]; way: number; without: number[]; missed: number[];
  wins: Win[]; pays: Pay[];
  /** Points of this hand so far, and of the game. */
  now: number[]; total: number[];
  /** How many hands each has won. */
  won: number[];
  /** Which pays are for the last kong, while its tile is still in the hand. */
  kong: number[] | null;
  news: News[]; told: number;
  /** What was done last is for nobody else to know. */
  quiet: boolean;
}
const SEATS = [0, 1, 2, 3], four = <T>(f: (p: number) => T): T[] => SEATS.map(f);
export const kindsOf = (tiles: readonly Tile[]): Kind[] => tiles.map(kindOf);

export class Game {
  constructor(readonly s: State) {}
  static start(seed: number, rule: Rule = 'gb', length = HOUSE.lengths[0], swaps = true): Game {
    const first = Math.floor(new Rng(seed).next() * 4);
    const g = new Game({ rule, seed, length, swaps, hand: -1, dealer: first, first, phase: 'scored', wall: [], hands: [], melds: [], flowers: [], rivers: [], turn: -1, drawn: -1, spare: false, last: null, asked: [0, 0, 0, 0], said: four(() => null), given: four(() => null), got: four(() => []), way: 0, without: [-1, -1, -1, -1], missed: [0, 0, 0, 0], wins: [], pays: [], now: [0, 0, 0, 0], total: [0, 0, 0, 0], won: [0, 0, 0, 0], kong: null, news: [], told: 0, quiet: false });
    g.deal();
    return g;
  }
  private tell(n: News): void { const s = this.s; s.news.push(n); if (s.news.length > 24) s.news.shift(); s.told++; }

  // ---- a hand begins ----
  deal(): boolean {
    const s = this.s;
    if (s.phase !== 'scored') return false;
    if (s.rule === 'gb') s.dealer = (s.first + s.hand + 1) % 4;
    // Who won first deals next. Who gave a tile to several who did deals too, and after a hand that nobody won it stays.
    else if (s.wins.length) { const w = s.wins[0]; s.dealer = w.from >= 0 && s.wins.filter((x) => x.tile === w.tile).length > 1 ? w.from : w.p; }
    s.hand++;
    const rng = new Rng((s.seed * 7919 + s.hand * 104729) | 0), wall = Array.from({ length: s.rule === 'gb' ? 144 : 108 }, (_, i) => i);
    for (let i = wall.length - 1; i > 0; i--) { const j = Math.floor(rng.next() * (i + 1)); [wall[i], wall[j]] = [wall[j], wall[i]]; }
    Object.assign(s, { hands: four((p) => wall.slice(p * 13, p * 13 + 13)), wall: wall.slice(52), melds: four(() => []), flowers: four(() => []), rivers: four(() => []), turn: s.dealer, drawn: -1, spare: false, last: null, given: four(() => null), got: four(() => []), way: 1 + Math.floor(rng.next() * 3), without: [-1, -1, -1, -1], missed: [0, 0, 0, 0], wins: [], pays: [], now: [0, 0, 0, 0], kong: null, quiet: false, news: [] });
    this.hush();
    this.tell({ p: s.dealer, do: 'deal' });
    if (s.rule === 'sc') { s.phase = s.swaps ? 'swap' : 'void'; return true; }
    for (let i = 0; i < 4; i++) {
      const p = (s.dealer + i) % 4, h = s.hands[p];
      for (let j = 0; j < h.length; j++) while (suitOf(kindOf(h[j])) === FLOWER) { this.tell({ p, do: 'flower', c: h[j] }); s.flowers[p].push(h[j]); h[j] = s.wall.pop()!; }
    }
    this.draw(s.dealer);
    return true;
  }
  private hush(): void { this.s.asked = [0, 0, 0, 0]; this.s.said = four(() => null); }
  /** The winds of a seat and of the round, from 0 for the east. */
  windOf(p: number): number { return (p - this.s.dealer + 4) % 4; }
  get round(): number { return Math.floor(this.s.hand / 4) % 4; }
  out(p: number): boolean { return this.s.wins.some((w) => w.p === p); }
  private after(p: number): number { do p = (p + 1) % 4; while (this.out(p)); return p; }

  private draw(p: number, spare = false): void {
    const s = this.s;
    s.last = null;
    this.hush();
    s.drawn = -1;
    s.turn = p;
    s.missed[p] = 0;
    for (;;) {
      if (!s.wall.length) return this.dry();
      const c = spare ? s.wall.pop()! : s.wall.shift()!;
      if (suitOf(kindOf(c)) !== FLOWER) { s.hands[p].push(c); s.drawn = c; break; }
      s.flowers[p].push(c);
      this.tell({ p, do: 'flower', c });
      // What comes for a flower does not come for a kong.
      s.kong = null;
      spare = true;
    }
    s.spare = spare && !!s.kong;
    s.phase = 'turn';
    this.tell({ p, do: 'draw' });
  }

  // ---- what may be done ----
  /** Of this kind, the three others that everybody can see. */
  private seen(k: Kind, c: Tile): boolean {
    const s = this.s, open = [...s.rivers.flat(), ...s.melds.flat().filter((m) => !m.hidden).flatMap((m) => m.tiles)];
    return new Set(open.filter((x) => x !== c && kindOf(x) === k)).size === 3;
  }
  /** What this tile would make of the hand, if it may win at all. `from` is -1 for one's own draw. */
  worth(p: number, c: Tile, from: number, rob = false, how: { hand?: Tile[]; bare?: boolean } = {}): { points: number; fans: [string, number][] } | null {
    const s = this.s, self = from < 0, melds = s.melds[p], hand = kindsOf(how.hand ?? s.hands[p].filter((x) => x !== c)), last = kindOf(c), end = !how.bare && !s.wall.length;
    if (s.rule === 'gb') {
      const w = gb.score({ melds, hand, last, self, end: end && !rob, kong: !how.bare && (self ? s.spare : rob), fourth: !how.bare && !rob && this.seen(last, c), seat: this.windOf(p), round: this.round, flowers: s.flowers[p].length });
      return w && w.points - s.flowers[p].length >= HOUSE.gb.least ? w : null;
    }
    return sc.score({ melds, hand, last, self, without: s.without[p], end, kong: how.bare ? undefined : self ? (s.spare ? 'own' : undefined) : rob ? 'rob' : s.last?.kong ? 'theirs' : undefined }, HOUSE.sc.most);
  }
  may(p: number): May {
    const s = this.s, no: May = { drops: [], kongs: [], win: null, pung: false, chows: [], pass: false }, hand = s.hands[p] ?? [];
    if (this.out(p)) return no;
    if (s.phase === 'turn' && s.turn === p) {
      const n = count(kindsOf(hand)), mine = s.drawn >= 0, bad = hand.filter((c) => suitOf(kindOf(c)) === s.without[p]), kongs: Kind[] = [];
      if (mine && s.wall.length) n.forEach((x, k) => { if (suitOf(k) !== s.without[p] && (x === 4 || (x && s.melds[p].some((m) => m.t === 'pung' && m.k === k)))) kongs.push(k); });
      return { ...no, drops: bad.length ? bad : [...hand], kongs, win: mine ? this.worth(p, s.drawn, -1) : null };
    }
    if (s.phase !== 'claim' || !s.asked[p] || s.said[p]) return no;
    return { ...this.claims(p), pass: true };
  }
  /** What a seat could do with the tile that lies there. */
  private claims(p: number): May {
    const s = this.s, { c, p: from, rob } = s.last!, k = kindOf(c), n = count(kindsOf(s.hands[p])), win = this.worth(p, c, from, rob), no: May = { drops: [], kongs: [], win: win && win.points > s.missed[p] ? win : null, pung: false, chows: [], pass: false };
    // The very last tile can only be won with.
    if (rob || !s.wall.length || suitOf(k) === s.without[p]) return no;
    const chows = s.rule === 'gb' && p === (from + 1) % 4 && k < 27 ? [k - 2, k - 1, k].filter((a) => a >= 0 && suitOf(a) === suitOf(k) && rankOf(a) < 7 && [a, a + 1, a + 2].every((x) => x === k || n[x])) : [];
    return { ...no, pung: n[k] >= 2, kongs: n[k] === 3 ? [k] : [], chows };
  }
  /** Who has to do something. */
  turns(): number[] {
    const s = this.s;
    return s.phase === 'swap' ? SEATS.filter((p) => !s.given[p]) : s.phase === 'void' ? SEATS.filter((p) => s.without[p] < 0) : s.phase === 'turn' ? [s.turn] : s.phase === 'claim' ? SEATS.filter((p) => s.asked[p] && !s.said[p]) : [];
  }

  // ---- doing it ----
  /** Does it, or gives false and changes nothing. */
  act(p: number, a: Act): boolean {
    const s = this.s;
    s.quiet = false;
    if (a.do === 'swap') {
      const k = kindsOf(a.tiles);
      if (s.phase !== 'swap' || s.given[p] || a.tiles.length !== HOUSE.sc.swap || new Set(a.tiles).size !== a.tiles.length || a.tiles.some((c) => !s.hands[p].includes(c)) || new Set(k.map(suitOf)).size > 1) return false;
      s.given[p] = [...a.tiles];
      s.quiet = !s.given.every(Boolean);
      if (s.quiet) return true;
      for (const q of SEATS) s.got[(q + s.way) % 4] = s.given[q]!;
      s.hands = s.hands.map((h, q) => [...h.filter((c) => !s.given[q]!.includes(c)), ...s.got[q]]);
      s.phase = 'void';
      this.tell({ p, do: 'swap' });
      return true;
    }
    if (a.do === 'void') {
      if (s.phase !== 'void' || s.without[p] >= 0 || ![0, 1, 2].includes(a.suit)) return false;
      s.without[p] = a.suit;
      s.quiet = s.without.some((x) => x < 0);
      if (!s.quiet) { this.tell({ p, do: 'void' }); this.draw(s.dealer); }
      return true;
    }
    const may = this.may(p);
    if (s.phase === 'claim') {
      const ok = a.do === 'pass' ? may.pass : a.do === 'win' ? !!may.win : a.do === 'pung' ? may.pung : a.do === 'kong' ? may.kongs.includes(a.k) : a.do === 'chow' && may.chows.includes(a.k);
      if (!ok) return false;
      s.said[p] = a;
      if (s.rule === 'sc' && a.do !== 'win' && may.win) s.missed[p] = Math.max(s.missed[p], may.win.points);
      s.quiet = !this.settle();
      return true;
    }
    if (a.do === 'drop') {
      if (!may.drops.includes(a.tile)) return false;
      s.hands[p] = s.hands[p].filter((c) => c !== a.tile);
      s.rivers[p].push(a.tile);
      s.drawn = -1;
      this.tell({ p, do: 'drop', c: a.tile });
      this.offer(p, a.tile, false);
      return true;
    }
    if (a.do === 'kong') {
      if (!may.kongs.includes(a.k)) return false;
      const own = s.hands[p].filter((c) => kindOf(c) === a.k), pung = s.melds[p].find((m) => m.t === 'pung' && m.k === a.k);
      s.hands[p] = s.hands[p].filter((c) => kindOf(c) !== a.k);
      if (!pung) {
        s.melds[p].push({ t: 'kong', k: a.k, tiles: own, from: -1, hidden: true });
        this.tell({ p, do: 'kong' });
        this.reward(p, HOUSE.sc.kongs[0]);
        this.draw(p, true);
        return true;
      }
      pung.t = 'kong';
      pung.tiles.push(own[0]);
      this.tell({ p, do: 'kong', c: own[0] });
      // One that was kept back first pays nothing.
      this.fresh = own[0] === s.drawn;
      s.drawn = -1;
      this.offer(p, own[0], true);
      return true;
    }
    if (a.do !== 'win' || !may.win) return false;
    this.win(p, -1, s.drawn, may.win);
    this.on(p);
    return true;
  }
  private get fresh(): boolean { return this.s.spare; }
  /** While a kong may be robbed nobody has drawn, so the mark for that is free. */
  private set fresh(on: boolean) { this.s.spare = on; }
  /** Asks everybody who could take this tile. When nobody can, play goes on at once. */
  private offer(p: number, c: Tile, rob: boolean): void {
    const s = this.s;
    s.last = { p, c, rob, kong: rob ? null : s.kong };
    if (!rob) { s.kong = null; s.spare = false; }
    this.hush();
    for (const q of SEATS) if (q !== p && !this.out(q)) { const m = this.claims(q); s.asked[q] = m.win ? 3 : m.pung || m.kongs.length ? 2 : m.chows.length ? 1 : 0; }
    s.phase = 'claim';
    if (!s.asked.some(Boolean)) this.settle();
  }
  /** Goes on as soon as nobody who has not spoken yet could change it. */
  private settle(): boolean {
    const s = this.s, { p: from, c, rob } = s.last!, far = (q: number) => (q - from + 4) % 4, open = SEATS.filter((q) => s.asked[q] && !s.said[q]);
    const wins = SEATS.filter((q) => s.said[q]?.do === 'win').sort((a, b) => far(a) - far(b));
    if (wins.length) {
      // By the official rules only the nearest one wins, in Sichuan all of them do.
      if (open.some((q) => s.asked[q] === 3 && (s.rule === 'sc' || far(q) < far(wins[0])))) return false;
      const all = s.rule === 'sc' ? wins : wins.slice(0, 1), worth = all.map((q) => this.worth(q, c, from, rob)!), kong = s.last!.kong;
      if (rob) { const m = s.melds[from].find((x) => x.t === 'kong' && x.tiles.includes(c))!; m.t = 'pung'; m.tiles = m.tiles.filter((x) => x !== c); } else s.rivers[from].pop();
      s.kong = null;
      // What a kong brought goes on to whoever wins with the tile that was thrown after it.
      if (kong && s.rule === 'sc') { const n = kong.reduce((x, i) => x + s.pays[i].n, 0); all.forEach((q, i) => this.pay('kong', q, from, Math.floor(n / all.length) + +(i < n % all.length))); }
      all.forEach((q, i) => this.win(q, from, c, worth[i]));
      this.on(all[all.length - 1]);
      return true;
    }
    const best = Math.max(0, ...SEATS.map((q) => { const a = s.said[q]?.do; return a === 'pung' || a === 'kong' ? 2 : a === 'chow' ? 1 : 0; }));
    if (open.some((q) => s.asked[q] > best)) return false;
    if (!best) {
      if (!rob) { this.draw(this.after(from)); return true; }
      if (s.spare) this.reward(from, HOUSE.sc.kongs[2]); else s.kong = [];
      this.draw(from, true);
      return true;
    }
    const q = SEATS.find((x) => { const a = s.said[x]?.do; return best === 2 ? a === 'pung' || a === 'kong' : a === 'chow'; })!, a = s.said[q]!, k = kindOf(c), h = s.hands[q];
    const need = a.do === 'chow' ? [a.k, a.k + 1, a.k + 2].filter((x) => x !== k) : Array(a.do === 'kong' ? 3 : 2).fill(k), used: Tile[] = [];
    for (const x of need) used.push(h.find((y) => kindOf(y) === x && !used.includes(y))!);
    s.rivers[from].pop();
    s.hands[q] = h.filter((x) => !used.includes(x));
    s.melds[q].push({ t: a.do as Meld['t'], k: a.do === 'chow' ? a.k : k, tiles: a.do === 'chow' ? [c, ...used] : [...used, c], from });
    this.tell({ p: q, do: a.do as 'chow', c, from });
    if (a.do === 'kong') { this.reward(q, HOUSE.sc.kongs[1], from); this.draw(q, true); return true; }
    s.last = null;
    this.hush();
    s.turn = q; s.drawn = -1; s.kong = null; s.spare = false; s.missed[q] = 0; s.phase = 'turn';
    return true;
  }
  private pay(why: Pay['why'], to: number, from: number, n: number): number { const s = this.s; if (n) { s.now[to] += n; s.now[from] -= n; } return s.pays.push({ why, to, from, n }) - 1; }
  /** A kong pays at once in Sichuan. */
  private reward(p: number, n: number, from = -1): void {
    const s = this.s;
    s.kong = s.rule === 'gb' ? [] : SEATS.filter((q) => q !== p && !this.out(q) && (from < 0 || q === from)).map((q) => this.pay('kong', p, q, n));
  }
  private win(p: number, from: number, c: Tile, w: { points: number; fans: [string, number][] }): void {
    const s = this.s, before = s.now[p], give = (q: number, n: number) => { s.now[q] -= n; s.now[p] += n; };
    for (const q of SEATS) {
      if (q === p || this.out(q)) continue;
      if (s.rule === 'gb') give(q, HOUSE.gb.base + (from < 0 || q === from ? w.points : 0));
      else if (from < 0) give(q, w.points + HOUSE.sc.self); else if (q === from) give(q, w.points);
    }
    s.hands[p] = s.hands[p].filter((x) => x !== c);
    s.wins.push({ p, from, tile: c, points: w.points, fans: w.fans, gain: s.now[p] - before });
    s.won[p]++;
    s.kong = null; s.spare = false; s.drawn = -1;
    this.tell({ p, do: 'win', c, from });
  }
  /** After a win: the hand is over, or the others play on. */
  private on(p: number): void { if (this.s.rule === 'gb' || this.s.wins.length > 2) this.end(); else this.draw(this.after(p)); }
  /** What would complete a hand, and what for. */
  ready(p: number, hand = this.s.hands[p]): { k: Kind; points: number }[] {
    const s = this.s, k = kindsOf(hand), all = s.rule === 'gb' ? gb.waits(k, s.melds[p].length) : sc.waits(k, s.without[p], s.melds[p]);
    // A tile of the kind that is nobody's, so that none in the hand is taken for it.
    return all.filter((x) => k.filter((y) => y === x).length + s.melds[p].reduce((n, m) => n + m.tiles.filter((c) => kindOf(c) === x).length, 0) < 4).map((x) => ({ k: x, points: this.worth(p, x * 4 + [0, 1, 2, 3].find((i) => !hand.includes(x * 4 + i))!, p, false, { hand: [...hand], bare: true })?.points ?? 0 }));
  }
  /** The wall is empty. In Sichuan those who are not ready pay those who are, and give back what they got for kongs. */
  private dry(): void {
    const s = this.s, left = SEATS.filter((p) => !this.out(p));
    this.tell({ p: s.turn, do: 'wall' });
    if (s.rule === 'sc') {
      const most = four((p) => (left.includes(p) ? Math.max(0, ...this.ready(p).map((w) => w.points)) : 0));
      for (const p of left) if (!most[p]) {
        for (const x of s.pays) if (x.why === 'kong' && x.to === p && x.n && !x.back) { x.back = true; s.now[p] -= x.n; s.now[x.from] += x.n; }
        for (const q of left) if (most[q]) this.pay('ready', q, p, most[q]);
      }
    }
    this.end();
  }
  private end(): void {
    const s = this.s;
    s.total = s.total.map((n, p) => n + s.now[p]);
    s.phase = s.hand + 1 >= s.length ? 'over' : 'scored';
    s.turn = -1; s.last = null; s.kong = null; s.drawn = -1;
    this.hush();
  }
  /** Those with the most points. More than one if they are level. */
  winners(): number[] { const top = Math.max(...this.s.total); return SEATS.filter((p) => this.s.total[p] === top); }
}

const turned = <T>(me: number, l: readonly T[]): T[] => l.map((_, i) => l[(i + me) % 4]);
/** Seat `p` as the one in seat `me` counts. */
export const seatFrom = (p: number, me: number): number => (p < 0 ? p : (p - me + 4) % 4);
const hidden = (t: readonly Tile[]): Tile[] => t.map(() => -1);
/**
 * All that one seat may know, with itself as seat 0. The computer players get no more, and nobody else in the network does.
 * Hands lie open when a hand is over.
 */
export function sight(g: Game, me: number): State {
  const s = g.s, at = (p: number) => seatFrom(p, me), shut = s.phase !== 'scored' && s.phase !== 'over', won = (i: number) => g.out((i + me) % 4);
  return structuredClone({
    ...s, seed: 0, dealer: at(s.dealer), first: at(s.first), turn: at(s.turn), wall: hidden(s.wall),
    hands: turned(me, s.hands).map((h, i) => (i && shut ? hidden(h) : h)), flowers: turned(me, s.flowers), rivers: turned(me, s.rivers),
    // A hidden kong stays one: nobody has seen it.
    melds: turned(me, s.melds).map((l, i) => l.map((m) => ({ ...m, from: at(m.from), ...(i && m.hidden && s.rule === 'gb' && shut && !won(i) ? { k: -1, tiles: hidden(m.tiles) } : {}) }))),
    drawn: s.turn === me ? s.drawn : -1, last: s.last && { ...s.last, p: at(s.last.p) },
    asked: turned(me, s.asked).map((n, i) => (i ? 0 : n)), said: turned(me, s.said).map((a, i) => (i ? null : a)),
    given: turned(me, s.given).map((t, i) => (i && t ? hidden(t) : t)), got: turned(me, s.got).map((t, i) => (i ? hidden(t) : t)),
    without: turned(me, s.without).map((x, i) => (i && s.phase === 'void' ? -1 : x)), missed: turned(me, s.missed).map((x, i) => (i ? 0 : x)),
    wins: s.wins.map((w) => ({ ...w, p: at(w.p), from: at(w.from) })), pays: s.pays.map((x) => ({ ...x, to: at(x.to), from: at(x.from) })),
    now: turned(me, s.now), total: turned(me, s.total), won: turned(me, s.won), news: s.news.map((n) => ({ ...n, p: at(n.p), ...(n.from === undefined ? {} : { from: at(n.from) }) })),
  });
}
