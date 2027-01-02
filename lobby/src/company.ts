// Everybody who walks through the same hall. One opens a room and has its code, the others type it. Everyone says who
// they are and where they walk; nobody decides anything for others, so there are no rules to keep in step here.
import { CAST, GAMES } from 'virtual:cast';
import { Beacon, Chat, LanError, Nearby, Room, Voice, aroundTabs, meetTabs, type Around, type Meet, type Why } from 'syndroo/lan';
import { around, type Air } from '../../shared/online/near';
import { ROOM } from '../../shared/online/room';
import { SERVER } from '../../shared/online/table';
import { MANY, often, type All } from '../../shared/online/walks';
import { meetWires, sayAddress, type Wires } from '../../shared/online/wires';
import { LASTING, outfit, wearOf, type Tool } from './goods';
import { TINTS } from './hall/hall';
import { CHAIRS, chairAt, here, there } from './hall/plan';
import type { Outfit } from './wear/dress';

declare global { interface Window { /** From the program for the computer and from the phone app. */ lobbyWires?: Wires; /** From those too, but not from older ones: how the rooms of others are seen without a code. */ lobbyNear?: Air | 'tabs'; /** Rooms between the tabs of one browser, for tests. */ lobbyMeet?: 'tabs'; /** Only from the program for the computer: a room here that needs nobody in it, see desktop/house.js. */ lobbyServer?: Server } }
export interface House { code: string; people: number; lock: boolean }
export interface Server { now(): Promise<House | null>; start(words: { /** Who starts it, for the list of the others. */ name: string; room: string; open: string; stop: string; quit: string }): Promise<House | { no: string }>; stop(): Promise<void>; /** Whether one needs its code although one sees it in the list. */ lock(on: boolean): Promise<void>; on(fn: (now: House | null) => void): () => void }
/** How the devices find each other. A page in a browser has no way to do that by itself, so there one plays alone. */
const way: Meet | null = window.lobbyWires ? meetWires(window.lobbyWires) : window.lobbyMeet === 'tabs' ? meetTabs('browsiege') : null;
if (window.lobbyWires) sayAddress(window.lobbyWires);
export const canMeet = !!way;
const air: Around | null = !way || !window.lobbyNear ? null : window.lobbyNear === 'tabs' ? aroundTabs('browsiege') : around(window.lobbyNear);
export const canSee = !!air;
/** The rooms in the same network, until it is closed. Null where only the code leads into one. */
export const nearby = (): Nearby | null => air && new Nearby(air, ROOM);

/** How one looks to the others. `in` is the game one is playing. */
export interface Self { name: string; hero: string; tint: number; in: string; /** When one sat down at that game: later than everybody who was there. */ sat: number; /** The drink in one's hand, 0 for none. */ cup: number; on: Outfit; /** What they have out of the bag. */ has: Tool[]; /** In the room without the hall, see den.ts, or in a game that began there. */ den: boolean; /** The game one would like to play there, or ''. */ wish: string }
export interface Mate extends Self { id: number; away: boolean }
export interface Spot { x: number; z: number; /** How high the feet are. */ y: number; way: number; moves: boolean }
export interface Told { /** Something for those who have this game open. */ table(from: number, game: string, data: unknown): void; /** Somebody came, went or looks different. */ mates(): void; at(id: number, spot: Spot): void; /** Somebody let something off, or won something: what, and how much of it. */ did(id: number, what: string, n: number): void; /** Somebody takes everybody in the room without the hall into this game, '' for one that is not known here. */ starts(id: number, game: string): void; ended(): void }

export class Company {
  private known = new Map<number, Self>();
  private sent = 0;
  private last = '';
  /** Counts what is different about the people, and the list as it was with that. */
  private news = 0;
  private list: { news: number; seats: unknown; all: Mate[] } | null = null;
  private late = 0;
  /** What others in the network see of this room, while one leads it. */
  private sign: Beacon | null;
  /** Everybody knows it, so that it stays so when another one leads. */
  private shut = false;
  private constructor(private line: Room, private self: Self, private told: Told) {
    this.sign = air && new Beacon(line, air, { name: self.name, data: this.shown });
    line.on('seats', () => {
      for (const id of this.known.keys()) if (!line.seats.some((s) => s.id === id)) this.known.delete(id);
      // Whoever has just come knows nobody yet. A server tells them itself.
      if (!this.served) { this.tell(); this.last = ''; }
      this.changed();
    });
    // Whoever has taken over has another code from then on.
    line.on('door', () => told.mates());
    line.on('said', (from, d) => this.hear(from, d));
    line.on('ended', () => told.ended());
    this.tell();
  }
  /** Whoever opened the room may leave: another one takes over, and the others stay together. */
  private static about(name: string) { if (!way) throw new LanError('unsupported'); return { ...ROOM, meet: way, name, handover: true }; }
  static async open(self: Self, told: Told): Promise<Company> { return new Company(await Room.open(Company.about(self.name)), self, told); }
  static async join(code: string, self: Self, told: Told): Promise<Company> { return new Company(await Room.join(code, Company.about(self.name)), self, told); }
  static why(e: unknown): Why { return e instanceof LanError ? e.why : 'offline'; }

  get code(): string { return this.line.code; }
  /** A server holds the room, and nobody in it is missed. */
  get served(): boolean { return this.line.served; }
  /** Who has the room, or -1 for a server. */
  get lead(): number { return this.line.lead; }
  /** Which player one is, from 0, in the order in which they came. */
  get me(): number { return this.line.me; }
  /** Everybody, oneself too, by their number. Each has a colour that no one before them has. */
  get all(): Mate[] {
    if (this.list?.news === this.news && this.list.seats === this.line.seats) return this.list.all;
    const all = this.sorted();
    this.list = { news: this.news, seats: this.line.seats, all };
    return all;
  }
  /** Tells the page. Where many come and go at once it hears of it a few times a second. */
  private changed(): void {
    this.news++;
    if (this.line.seats.length <= MANY) { this.told.mates(); return; }
    this.late ||= window.setTimeout(() => { this.late = 0; if (!this.line.closed) this.told.mates(); }, 100);
  }
  private sorted(): Mate[] {
    const used = new Set<number>();
    return [...this.line.seats].sort((a, b) => a.id - b.id).map((s) => {
      const k = s.id === this.me ? this.self : this.known.get(s.id) ?? { name: s.name, hero: 'badger', tint: s.id % TINTS.length, in: '', sat: 0, cup: 0, on: {}, has: [], den: false, wish: '' };
      let tint = k.tint;
      while (used.has(tint) && used.size < TINTS.length) tint = (tint + 1) % TINTS.length;
      used.add(tint);
      return { ...k, id: s.id, away: s.away, tint };
    });
  }
  /** One looks different now, or has gone into a game. */
  be(self: Self): void {
    self.sat = !self.in ? 0 : self.in === this.self.in ? this.self.sat : 1 + Math.max(0, ...[...this.known.values()].map((m) => m.sat));
    this.self = self; this.news++;
    if (this.sign) { this.sign.data = this.shown; this.sign.name = self.name; }
    this.tell(); this.told.mates(); }
  /** What the list of the others says of it besides the name. */
  private get shown(): { in: string; lock?: true } { return { in: this.self.in, ...(this.shut && { lock: true }) }; }
  /** Whether others see it in their list, but only come in with the code. */
  get locked(): boolean { return this.shut; }
  /** Only whoever leads can, and only where there is such a list. A server is locked where it was started. */
  get locks(): boolean { return !!this.sign && this.lead === this.me; }
  lock(on: boolean): void { if (this.locks) { this.bolt(on); this.tell(); } }
  private bolt(on: boolean): void { if (on === this.shut) return; this.shut = on; if (this.sign) this.sign.data = this.shown; this.told.mates(); }
  private tell(): void { this.line.say({ t: 'me', ...this.self, lock: this.shut }); }
  /** To those at the table with this game on it, or to one of them. */
  hand(game: string, d: unknown, to?: number, fast = false): void { this.line.say({ t: 'table', g: game, d }, { to, fast }); }
  /** For all to see: something out of the bag, or what the wheel gave. */
  show(what: string, n = 0): void { this.line.say({ t: 'did', what, n }); }
  /** Everybody who waits comes along into this game. */
  start(game: string): void { this.line.say({ t: 'go', g: game }); }
  walk(p: Spot): void {
    const now = performance.now(), { served } = this, text = `${p.x.toFixed(2)} ${p.z.toFixed(2)} ${p.y.toFixed(2)} ${p.way} ${+p.moves}`;
    if (now - this.sent < often(this.line.seats.length) || (text === this.last && now - this.sent < (served ? 5000 : 1000))) return;
    if (served) {
      this.line.say({ t: 'at', p: [p.x * 100, p.z * 100, p.y * 100, p.way, +p.moves].map(Math.round) }, { to: SERVER });
      this.sent = now; this.last = text;
      return;
    }
    // Apps with the hall before this one read `x`, `z`, `y` and `d`, so those say where one would be there. `h` is where one really is.
    const old = there(p.x, p.z, p.y), cut = (n: number) => Math.round(n * 100) / 100;
    // What may get lost must be said again, so whoever stands says so once a second.
    this.line.say({ t: 'at', x: cut(old.x), z: cut(old.z), y: cut(old.y), way: p.way, moves: p.moves, d: old.d, c: p.moves ? -1 : CHAIRS.indexOf(chairAt(p.x, p.z)!), h: [cut(p.x), cut(p.z), cut(p.y)] }, { fast: text !== this.last || p.moves });
    this.sent = now; this.last = text;
  }
  leave(): void { this.line.leave(); }
  /** What people write and say in this room, see talk.ts. They go their own way through the room, so other versions of the lobby do not mind. */
  chat(quick: Record<string, string>): Chat { return new Chat(this.line, { quick }); }
  voice(channel: string): Voice { return new Voice(this.line, channel); }

  /** Other people's pages say this, so nothing is taken as it comes. */
  private hear(from: number, d: any): void {
    if (from === SERVER && d?.t === 'all') { this.hearAll(d); return; }
    if (d?.t === 'at' && typeof d.x === 'number' && typeof d.z === 'number') {
      const [x, z, y] = Array.isArray(d.h) ? d.h.map(Number) : [], same = [x, z, y].every(Number.isFinite);
      this.told.at(from, { ...(same ? { x, z, y } : here(d.x, d.z, Number(d.y), d.d > 45 && d.d < 500 ? Number(d.d) : 104.5, Number(d.c))), way: Number(d.way), moves: d.moves === true });
    }
    if (d?.t === 'did' && (['confetti', 'rocket', 'coins', 'cookies', 'tool', 'drink', 'jackpot'].includes(d.what) || (typeof d.what === 'string' && wearOf(d.what)))) this.told.did(from, d.what, Number.isInteger(d.n) && d.n >= 0 && d.n <= 5000 ? d.n : 0);
    if (d?.t === 'table') this.told.table(from, String(d.g), d.d);
    if (d?.t === 'go' && this.known.get(from)?.den) this.told.starts(from, GAMES.some((g) => g.id === d.g) ? d.g : '');
    if (d?.t !== 'me' || from === SERVER) return;
    if (from === this.lead) this.bolt(d.lock === true);
    this.learn(from, d);
    this.changed();
  }
  /** What a server says for everybody. */
  private hearAll({ me, at }: Partial<All>): void {
    const here = (id: unknown): id is number => id !== this.me && this.line.seats.some((s) => s.id === id);
    for (const p of Array.isArray(at) ? at : []) if (Array.isArray(p) && here(p[0]) && p.every(Number.isFinite)) this.told.at(p[0], { x: p[1] / 100, z: p[2] / 100, y: p[3] / 100, way: p[4], moves: p[5] === 1 });
    let news = false;
    for (const m of Array.isArray(me) ? me : []) if (Array.isArray(m) && here(m[0]) && m[1]) { this.learn(m[0], m[1]); news = true; }
    if (news) this.changed();
  }
  private learn(from: number, d: any): void {
    this.known.set(from, {
      name: Array.from(String(d.name ?? '').replace(/[\p{C}\p{Z}]+/gu, ' ').trim()).slice(0, 12).join(''),
      hero: Object.hasOwn(CAST, String(d.hero)) ? String(d.hero) : 'badger',
      tint: Number.isInteger(d.tint) && TINTS[d.tint] ? d.tint : 0,
      in: GAMES.some((g) => g.id === d.in) ? String(d.in) : '',
      sat: Number.isSafeInteger(d.sat) && d.sat > 0 ? d.sat : 0,
      cup: [1, 2, 3].includes(d.cup) ? d.cup : 0,
      on: outfit(d.on), has: LASTING.filter((h) => Array.isArray(d.has) && d.has.includes(h)),
      den: d.den === true, wish: GAMES.some((g) => g.id === d.wish) ? String(d.wish) : '',
    });
  }
}
