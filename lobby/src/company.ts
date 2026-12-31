// Everybody who walks through the same hall. One opens a room and has its code, the others type it. Everyone says who
// they are and where they walk; nobody decides anything for others, so there are no rules to keep in step here.
import { CAST, GAMES } from 'virtual:cast';
import { LanError, Room, meet, meetTabs, type Seat, type Why } from '@syndroo/engine/lan';
import { LASTING, outfit, wearOf, type Tool } from './goods';
import { TINTS } from './hall/hall';
import type { Outfit } from './wear/dress';

/** What this needs of a room. The engine's has it, and so has the one between tabs below. */
interface Line {
  readonly me: number; readonly code: string; readonly seats: readonly Seat[];
  say(data: unknown, how?: { to?: number; fast?: boolean }): void;
  on(what: 'seats', fn: (all: readonly Seat[]) => void): unknown;
  on(what: 'said', fn: (from: number, data: any) => void): unknown;
  on(what: 'ended', fn: () => void): unknown;
  leave(): void;
}
/** How one looks to the others. `in` is the game one is playing. */
export interface Self { name: string; hero: string; tint: number; in: string; /** The drink in one's hand, 0 for none. */ cup: number; on: Outfit; /** What they have out of the bag. */ has: Tool[] }
export interface Mate extends Self { id: number; away: boolean }
export interface Spot { x: number; z: number; /** How high the feet are. */ y: number; way: number; moves: boolean }
export interface Told { /** Somebody came, went or looks different. */ mates(): void; at(id: number, spot: Spot): void; /** Somebody let something off, or won something: what, and how much of it. */ did(id: number, what: string, n: number): void; ended(): void }

const SEATS = 8, VERSION = 3;
/** People see where somebody is so many times a second, and in between they walk on. */
const OFTEN = 80;

/** 'tabs' is for tests: the real connection, but without a service. */
const way = (url: string) => (url === 'tabs' ? meetTabs('browsiege') : meet(url));

export class Company {
  private known = new Map<number, Self>();
  private sent = 0;
  private last = '';
  private constructor(private line: Line, private self: Self, private told: Told) {
    line.on('seats', () => {
      for (const id of this.known.keys()) if (!line.seats.some((s) => s.id === id)) this.known.delete(id);
      // Whoever has just come knows nobody yet.
      this.tell(); this.last = '';
      told.mates();
    });
    line.on('said', (from, d) => this.hear(from, d));
    line.on('ended', () => told.ended());
    this.tell();
  }
  /** `url` is where the pairing service is. Without one, rooms are only between tabs of one browser, to try it out. */
  static async open(url: string, self: Self, told: Told): Promise<Company> { return new Company(url ? await Room.open({ game: 'browsiege', version: VERSION, seats: SEATS, meet: way(url), name: self.name }) : await Tabs.open(self.name), self, told); }
  static async join(url: string, code: string, self: Self, told: Told): Promise<Company> { return new Company(url ? await Room.join(code, { game: 'browsiege', version: VERSION, meet: way(url), name: self.name }) : await Tabs.join(code, self.name), self, told); }
  static why(e: unknown): Why { return e instanceof LanError ? e.why : 'offline'; }

  get code(): string { return this.line.code; }
  /** Which player one is, from 0, in the order in which they came. */
  get me(): number { return this.line.me; }
  /** Everybody, oneself too, by their number. Each has a colour that no one before them has. */
  get all(): Mate[] {
    const used = new Set<number>();
    return [...this.line.seats].sort((a, b) => a.id - b.id).map((s) => {
      const k = s.id === this.me ? this.self : this.known.get(s.id) ?? { name: s.name, hero: 'badger', tint: s.id % TINTS.length, in: '', cup: 0, on: {}, has: [] };
      let tint = k.tint;
      while (used.has(tint) && used.size < TINTS.length) tint = (tint + 1) % TINTS.length;
      used.add(tint);
      return { ...k, id: s.id, away: s.away, tint };
    });
  }
  /** One looks different now, or has gone into a game. */
  be(self: Self): void { this.self = self; this.tell(); this.told.mates(); }
  private tell(): void { this.line.say({ t: 'me', ...this.self }); }
  /** For all to see: something out of the bag, or what the wheel gave. */
  show(what: string, n = 0): void { this.line.say({ t: 'did', what, n }); }
  walk(p: Spot): void {
    const now = performance.now(), text = `${p.x.toFixed(2)} ${p.z.toFixed(2)} ${p.y.toFixed(2)} ${p.way} ${+p.moves}`;
    if (now - this.sent < OFTEN || (text === this.last && now - this.sent < 1000)) return;
    // What may get lost must be said again, so whoever stands says so once a second.
    this.line.say({ t: 'at', x: Math.round(p.x * 100) / 100, z: Math.round(p.z * 100) / 100, y: Math.round(p.y * 100) / 100, way: p.way, moves: p.moves }, { fast: text !== this.last || p.moves });
    this.sent = now; this.last = text;
  }
  leave(): void { this.line.leave(); }

  /** Other people's pages say this, so nothing is taken as it comes. */
  private hear(from: number, d: any): void {
    if (d?.t === 'at' && typeof d.x === 'number' && typeof d.z === 'number') this.told.at(from, { x: d.x, z: d.z, y: Number(d.y), way: Number(d.way), moves: d.moves === true });
    if (d?.t === 'did' && (['confetti', 'rocket', 'coins', 'cookies', 'tool', 'drink', 'jackpot'].includes(d.what) || (typeof d.what === 'string' && wearOf(d.what)))) this.told.did(from, d.what, Number.isInteger(d.n) && d.n >= 0 && d.n <= 5000 ? d.n : 0);
    if (d?.t !== 'me') return;
    this.known.set(from, {
      name: Array.from(String(d.name ?? '').replace(/[\p{C}\p{Z}]+/gu, ' ').trim()).slice(0, 12).join(''),
      hero: Object.hasOwn(CAST, String(d.hero)) ? String(d.hero) : 'badger',
      tint: Number.isInteger(d.tint) && TINTS[d.tint] ? d.tint : 0,
      in: GAMES.some((g) => g.id === d.in) ? String(d.in) : '',
      cup: [1, 2, 3].includes(d.cup) ? d.cup : 0,
      on: outfit(d.on), has: LASTING.filter((h) => Array.isArray(d.has) && d.has.includes(h)),
    });
    this.told.mates();
  }
}

/** A room between tabs of one browser on one site. It needs no service and no network. */
class Tabs implements Line {
  me = 0;
  seats: Seat[] = [];
  private heard: Record<string, ((...a: any[]) => void)[]> = { seats: [], said: [], ended: [] };
  private wire: BroadcastChannel;
  private guests = new Map<string, number>();
  /** How many times somebody was asked whether they are there and did not answer: a tab may go without a word. */
  private quiet = new Map<string, number>();
  private timer = 0;
  private readonly mine = Math.random().toString(36).slice(2);
  private bye = (): void => this.leave();
  private constructor(readonly code: string, private host: boolean, private name: string) {
    this.wire = new BroadcastChannel(`browsiege-hall/${code}`);
    addEventListener('pagehide', this.bye);
  }
  static async open(name: string): Promise<Tabs> {
    const letters = 'BCDFGHJKMNPQRSTVWXZ23456789', r = new Tabs(Array.from({ length: 4 }, () => letters[Math.floor(Math.random() * letters.length)]).join(''), true, name);
    r.seats = [{ id: 0, name, away: false, ping: 0 }];
    r.wire.onmessage = ({ data: m }) => {
      if (m.t === 'knock') {
        const id = Array.from({ length: SEATS }, (_, i) => i).find((i) => !r.seats.some((s) => s.id === i));
        if (id === undefined) return r.wire.postMessage({ t: 'full', to: m.by });
        r.guests.set(m.by, id);
        r.seats = [...r.seats, { id, name: String(m.name), away: false, ping: 0 }];
        r.wire.postMessage({ t: 'in', to: m.by, id, seats: r.seats });
        r.changed();
      } else if (m.t === 'bye') r.drop(m.by);
      else if (m.t === 'here') r.quiet.set(m.by, 0);
      else r.hear(m);
    };
    r.timer = window.setInterval(() => {
      for (const by of [...r.guests.keys()]) { const n = (r.quiet.get(by) ?? 0) + 1; r.quiet.set(by, n); if (n > 4) r.drop(by); }
      r.wire.postMessage({ t: 'there' });
    }, 1000);
    return r;
  }
  static join(code: string, name: string): Promise<Tabs> {
    return new Promise((done, fail) => {
      const r = new Tabs(code, false, name), no = (why: Why) => { clearTimeout(late); r.shut(); fail(new LanError(why)); }, late = setTimeout(() => no('unknown'), 1500);
      let inside = false;
      r.wire.onmessage = ({ data: m }) => {
        if (m.t === 'in' && m.to === r.mine) { clearTimeout(late); inside = true; r.me = m.id; r.seats = m.seats; done(r); }
        else if (m.t === 'full' && m.to === r.mine) no('full');
        else if (!inside) return;
        else if (m.t === 'there') r.wire.postMessage({ t: 'here', by: r.mine });
        else if (m.t === 'seats') { r.seats = m.seats; for (const f of r.heard.seats) f(r.seats); }
        else if (m.t === 'end') { r.shut(); for (const f of r.heard.ended) f(); }
        else r.hear(m);
      };
      r.wire.postMessage({ t: 'knock', by: r.mine, name });
    });
  }
  private drop(by: string): void { const id = this.guests.get(by); if (id === undefined) return; this.guests.delete(by); this.quiet.delete(by); this.seats = this.seats.filter((s) => s.id !== id); this.changed(); }
  private hear(m: any): void { if (m.t === 'say' && m.from !== this.me) for (const f of this.heard.said) f(m.from, m.d); }
  private changed(): void { this.wire.postMessage({ t: 'seats', seats: this.seats }); for (const f of this.heard.seats) f(this.seats); }
  private shut(): void { clearInterval(this.timer); removeEventListener('pagehide', this.bye); this.wire.close(); }
  on(what: string, fn: (...a: any[]) => void): void { this.heard[what].push(fn); }
  say(d: unknown): void { try { this.wire.postMessage({ t: 'say', from: this.me, d }); } catch { /* It is closed. */ } }
  leave(): void { try { this.wire.postMessage(this.host ? { t: 'end' } : { t: 'bye', by: this.mine }); } catch { return; } this.shut(); }
}
