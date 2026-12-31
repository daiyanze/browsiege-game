// Long games by turns, such as strategy. Every device has the whole game and does what was done, one thing after the other, so what
// one does oneself is there at once and nothing is lost with anybody who leaves. Nothing is kept from the others but by what the
// page shows: for cards take `turns.ts`.
import type { Deal, Together } from './deal';
import type { Table } from './table';

/** What a game says about itself to be played move by move. It touches no page, so it can be tested without one. */
export interface MoveGame<G, A, P, O> extends Together<P, O> {
  /** Begins a game. `seats` says which side each of the people is. */
  start(seed: number, picks: P[], opts: O): { game: G; seats: number[] };
  /** Whose move it is, or -1 when it is over. */
  mover(g: G): number;
  /** Does it, or gives false and changes nothing. All chance comes from what `save` keeps. */
  move(g: G, seat: number, a: A): boolean;
  /** What the computer would do for this side. */
  bot(g: G, seat: number): A;
  /** All of it as plain data, the same on every device. At most 60 KB. */
  save(g: G): object;
  load(g: G, state: any): void;
  over(g: G): boolean;
  check(raw: any): A | null;
}
/** Something somebody else did. Without `a`, how things stand was sent anew. */
export interface Moved<A> { seat: number; a: A | null }

/** A short sum of a state, to find out when two devices have come apart: numbers are not the same to the last digit in every browser. */
const sum = (state: object): number => { const s = JSON.stringify(state); let h = 0; for (let i = 0; i < s.length; i++) h = (Math.imul(h, 31) + s.charCodeAt(i)) | 0; return h; };

export class Moves<G, A> {
  readonly game: G;
  /** Which side one is oneself, and which the others are, by their number in the room. */
  readonly mine: number;
  readonly seat = new Map<number, number>();
  private queue: { from: number; n: number; a?: any; h?: number; s?: any }[] = [];
  private n = 0;
  /** Has asked how things stand and takes nothing until it is told. */
  private lost = false;
  constructor(private table: Table, private deal: Deal<any, any>, private rules: MoveGame<G, A, any, any>) {
    const { game, seats } = rules.start(deal.seed, deal.who.map((w) => rules.pick(w.pick)), rules.opts(deal.opts));
    this.game = game;
    deal.who.forEach((w, i) => this.seat.set(w.id, seats[i]));
    this.mine = this.seat.get(table.me)!;
    table.hear('moves', (from, m) => {
      if (m?.r !== deal.round || !this.seat.has(from)) return;
      if (m.k === 'how') this.say({ k: 'all', n: this.n, s: rules.save(this.game) }, from);
      else if (m.k === 'all' ? this.lost : m.k === 'did') { if (m.k === 'all') { this.lost = false; this.queue = this.queue.filter((q) => q.n > m.n); this.queue.unshift({ from, n: m.n, s: m.s }); } else this.queue.push({ from, n: m.n, a: m.a, h: m.h }); }
    });
    // The first one says how it began, in case it began otherwise somewhere.
    if (deal.lead === table.me) this.say({ k: 'did', n: 0, h: sum(rules.save(game)) });
  }
  private say(m: object, to?: number): void { this.table.say('moves', { r: this.deal.round, ...m }, to); }
  /** Whether somebody is there who plays this side. */
  there(seat: number): boolean { return [...this.seat].some(([id, s]) => s === seat && (id === this.table.me || this.table.plays(id))); }
  /** Whether this device has to move: for oneself, or as the first one there for a side that nobody plays. */
  get free(): boolean {
    if (this.queue.length || this.lost) return false;
    const now = this.rules.mover(this.game);
    return now === this.mine || (now >= 0 && !this.there(now) && this.table.people.find((p) => this.seat.has(p.id) && this.table.plays(p.id))?.id === this.table.me);
  }
  /** Does it here and tells the others. */
  act(a: A): boolean {
    if (!this.free || !this.rules.move(this.game, this.rules.mover(this.game), a)) return false;
    this.say({ k: 'did', n: ++this.n, a, h: sum(this.rules.save(this.game)) });
    return true;
  }
  /** Does the next thing somebody else did, and says what it was. A page takes one whenever it has shown the last. */
  take(): Moved<A> | undefined {
    if (this.lost) { if (!this.table.plays(this.asked)) this.lost = false; return undefined; }
    const m = this.queue.shift();
    if (!m) return undefined;
    if (m.s) { this.rules.load(this.game, m.s); this.n = m.n; return { seat: -1, a: null }; }
    if (m.n <= this.n && m.n > 0) return this.take();
    const seat = this.rules.mover(this.game), who = this.seat.get(m.from)!, a = m.n ? this.rules.check(m.a) : null;
    const may = m.n === 0 || (m.n === this.n + 1 && a !== null && (seat === who || !this.there(seat)) && this.rules.move(this.game, seat, a));
    if (may) this.n = m.n;
    if (!may || m.h !== sum(this.rules.save(this.game))) { this.lost = true; this.asked = m.from; this.say({ k: 'how' }, m.from); }
    return may && m.n ? { seat, a } : undefined;
  }
  private asked = -1;
  end(): void { this.table.hear('moves', null); }
}
