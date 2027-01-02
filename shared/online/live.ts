// Games in which everybody moves at the same time. The one who leads runs the rules and says how things stand; the others send
// what they do and draw what they are told. When the one who leads is gone, the next one goes on from the last state.
import { Match, type Own, type Room, type Rules } from '../engine/lan';
import type { Deal, Together } from './deal';
import { SERVER, type Table } from './table';

/** What a game says about itself to be played together at the same time. It touches no page, so it can be tested without one. */
export interface LiveGame<Sim, I, P, O> extends Together<P, O>, Pick<Rules<any, any>, 'glide' | 'turn' | 'leap' | 'grain'> {
  /** Begins a round. `seats` says which player of the rules each of the people is. Has to come out the same on every device. */
  /** `teams` is there where people have picked theirs: 0 or 1 for each, see `sit`. */
  start(seed: number, picks: P[], opts: O, teams?: number[]): { sim: Sim; seats: number[] };
  /** One step. A player without an entry has nobody who answers. */
  step(sim: Sim, inputs: Record<number, I>): void;
  /** What happened in the last step, for sounds and sparks. Plain data. */
  events(sim: Sim): unknown[];
  /** This player has left for good, and the computer goes on for it. */
  gone(sim: Sim, seat: number): void;
  /** All that the rules need to go on, chance too, as plain data. */
  save(sim: Sim): object;
  /** Goes on from there. Also used for every picture on the devices that do not lead. */
  load(sim: Sim, state: any): void;
  over(sim: Sim): boolean;
  /** What the rules may take of what somebody sent, or null. */
  check(raw: any): I | null;
  /** What goes on while an input is late: without what must only count once, such as a jump. */
  hold?(i: I): I;
  /** Steps from one state that is sent to the next. More sends less. */
  every?: number;
  /** Steps in a second, where it is not 60: a server has no page that would tell. */
  hz?: number;
  own?: Own<any, I>;
}

const text64 = (b: Uint8Array): string => { let s = ''; for (let i = 0; i < b.length; i += 8192) s += String.fromCharCode(...b.subarray(i, i + 8192)); return btoa(s); };
const bytes = (s: string): ArrayBuffer => { const t = atob(s), out = new Uint8Array(t.length); for (let i = 0; i < t.length; i++) out[i] = t.charCodeAt(i); return out.buffer; };

/**
 * A table, as the engine's `Match` wants its room. Everything goes as text: the line of a lobby carries nothing else, and an
 * ArrayBuffer of another frame would not be known as one here.
 */
class Seats {
  readonly closed = false;
  /** A table comes back by itself. Without this the engine takes the one who leads for cut off, and stands still. */
  readonly linked = true;
  private notes: ((from: number, note: any) => void) | null = null;
  private swap: (() => void) | null = null;
  private was: number;
  private stop: () => void;
  constructor(private table: Table, private who: readonly number[], round: number, private server: boolean) {
    this.was = this.lead;
    this.stop = table.watch(() => { if (this.lead === this.was) return; this.was = this.lead; this.swap?.(); });
    table.hear('live', (from, m) => {
      if (m?.r !== round || !(this.who.includes(from) || from === this.lead) || !this.notes) return;
      // Only the one who leads says how things stand, and only that one is told what others do.
      if (typeof m.b === 'string') { if (from === this.lead) this.notes(from, bytes(m.b)); } else if (m.d && (m.d.k === 'do' ? this.host : from === this.lead)) this.notes(from, m.d);
    });
    this.round = round;
  }
  private round: number;
  get me(): number { return this.table.me; }
  /** The server, or the first of those who play. One who has come later never leads this round. */
  get lead(): number { return this.server ? SERVER : this.table.people.find((p) => this.who.includes(p.id) && !this.table.out.has(p.id))?.id ?? this.me; }
  get host(): boolean { return this.lead === this.me; }
  /** What the server sends is then written once for everybody. */
  get served(): boolean { return this.server; }
  get seats() { return this.table.over ? [] : this.table.people.filter((p) => this.who.includes(p.id) && !this.table.out.has(p.id)).map((p) => ({ id: p.id, name: p.name, away: p.away, ping: 0 })); }
  async lock(): Promise<void> {}
  send(to: number, note: any, fast = false): void { this.post(to, note, fast); }
  sendAll(to: readonly number[], note: any, fast = false): void { this.post(to, note, fast); }
  private post(to: number | readonly number[], note: any, fast: boolean): void { this.table.say('live', note instanceof ArrayBuffer ? { r: this.round, b: text64(new Uint8Array(note)) } : { r: this.round, d: note }, to, fast); }
  attend(fn: typeof this.notes, swap: (() => void) | null = null): void { this.notes = fn; this.swap = swap; }
  end(): void { this.stop(); this.table.hear('live', null); }
}

export class Live<Sim, I> {
  readonly sim: Sim;
  /** Which player of the rules one is oneself, and which the others are, by their number in the room. */
  readonly mine: number;
  readonly seat = new Map<number, number>();
  private room: Seats;
  private match: Match<any, I>;
  private left = new Set<number>();
  /** `read` gives what one does in this step. `told` gets what happened, on every device. */
  constructor(private table: Table, deal: Deal<any, any>, private game: LiveGame<Sim, I, any, any>, read: () => I, told: (events: any[]) => void) {
    const teams = deal.who.some((w) => w.team !== undefined) ? deal.who.map((w) => (w.team === 1 ? 1 : 0)) : undefined;
    const { sim, seats } = game.start(deal.seed, deal.who.map((w) => game.pick(w.pick)), game.opts(deal.opts), teams);
    this.sim = sim;
    deal.who.forEach((w, i) => this.seat.set(w.id, seats[i]));
    this.mine = this.seat.get(table.me) ?? seats[0];
    this.room = new Seats(table, deal.who.map((w) => w.id), deal.round, deal.lead === SERVER);
    const { glide, turn, leap, grain, every, own, hold } = game;
    this.match = new Match<any, I>(this.room as unknown as Room, {
      glide, turn, leap, grain, every,
      own: own && { of: (s, id) => own.of(s, this.seat.get(id)!), move: own.move },
      hold: hold && ((i) => hold(i)),
      check: (raw) => { try { return game.check(raw); } catch { return null; } },
      read,
      step: (by) => {
        const inputs: Record<number, I> = {};
        for (const [id, seat] of this.seat) {
          if (id in by) inputs[seat] = by[id];
          if (!table.plays(id) && id !== table.me && !this.left.has(id)) { this.left.add(id); game.gone(sim, seat); }
        }
        game.step(sim, inputs);
        const all = game.events(sim);
        if (all.length) this.match.tell(all);
      },
      save: () => game.save(sim),
      load: (s) => { if (s) game.load(sim, s); },
      told: (all) => { if (Array.isArray(all)) told(all); },
    }, deal.round);
  }
  get leads(): boolean { return this.room.host; }
  /** Whose device runs the rules. */
  get lead(): number { return this.room.lead; }
  get over(): boolean { return this.game.over(this.sim); }
  /** Nothing has come from the one who leads for a second. */
  get waiting(): boolean { return !this.over && this.match.waiting; }
  /** One step of the loop. */
  step(): void { this.match.step(); }
  /**
   * Call before drawing: brings `sim` to what there is to see now. Gives how far the picture is between the last step and
   * the next, for whoever draws in between: on the devices that do not lead, `sim` is that picture already.
   */
  see(between: number): number {
    if (this.leads) return between;
    const s = this.match.state(between);
    if (s) this.game.load(this.sim, s);
    return 1;
  }
  end(): void { this.match.end(); this.room.end(); }
}
