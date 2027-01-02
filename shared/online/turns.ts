// Games in which people take turns, such as cards. The one who gave out the round holds the only full game and tells everybody
// what was done and what they may see. Nobody is ever sent somebody else's cards.
import type { Deal, Together } from './deal';
import type { Table } from './table';

/** What a game says about itself to be played by turns. It touches no page, so it can be tested without one. */
export interface TurnGame<G, A, V, P, O> extends Together<P, O> {
  /** Begins a game. `seats` says which place each of the people has. */
  start(seed: number, picks: P[], opts: O): { game: G; seats: number[] };
  /** Whose turn it is. More than one where all choose at once, nobody when it is over or waits for `next`. */
  turn(g: G): number[];
  /** Does it, or gives false and changes nothing. */
  act(g: G, seat: number, a: A): boolean;
  /** What the computer would do in this place. */
  bot(g: G, seat: number): A;
  /** For a computer that thinks for long: goes on with it for a few milliseconds and says whether it knows what `bot` will give. */
  ready?(g: G, seat: number): boolean;
  /** What this place may know, seen from there: oneself is always the first. */
  view(g: G, seat: number): V;
  /** The same turned round for a place: what `seat` is called by the one in place `me`. */
  as(g: G, seat: number, me: number): number;
  /** Goes on after a round of a longer game, when everybody has seen how it ended. False where it cannot. */
  next?(g: G): boolean;
  over(g: G): boolean;
  /** Milliseconds that somebody has, where that is not as in `PATIENCE`. */
  patience?: number;
  /** What happens by itself after something was done, one thing at a time: the next cards, or what the house does. False when there is no more. */
  flow?(g: G): boolean;
  check(raw: any): A | null;
  /** What the others may hear of something that was done, where it is not for everybody. */
  hush?(a: A): A;
  /** Whether what was just done is for nobody to know but whoever did it. The others then hear -2 for a seat, and how things stand for them. */
  quiet?(g: G): boolean;
}
/** Something that was done, by whom as one sees it oneself, and how things stand since. -1 is the start of a round, -2 something that is not told, and -3 what happened by itself. */
export interface Did<A, V> { seat: number; a: A | null; v: V; /** The computer did it for somebody who took too long. */ late?: boolean }

/** Milliseconds that somebody has, and somebody who looks at something else, before the computer does it. Then how quick the computer is, and how long the end of a round is shown at most. */
export const PATIENCE = { here: 45000, away: 8000, bot: 350, next: 20000 };

export class Turns<G, A, V> {
  /** Only there on the device that gave out the round. */
  private game: G | null = null;
  private seat = new Map<number, number>();
  /** What the people are called, by their place as one sees it oneself. Known from the first thing that happens. */
  readonly names = new Map<number, string>();
  private queue: Did<A, V>[] = [];
  private seen = 0;
  private count = 0;
  private timer: ReturnType<typeof setTimeout> | null = null;
  /** Since when it is somebody's turn, and who is ready for the next round. */
  private since = new Map<number, number>();
  private ready = new Set<number>();
  private scoredAt = 0;
  private stop: () => void;
  ended = false;
  /** Everything has been told. From now on nobody is missed. */
  private over = false;
  /** `lost` is called when the one who gave out the round is gone, which ends it. */
  constructor(private table: Table, private deal: Deal<any, any>, private rules: TurnGame<G, A, V, any, any>, private lost: () => void, seed = crypto.getRandomValues(new Int32Array(1))[0], /** An error in the rules, which nobody else would hear of. */ private failed?: (e: unknown) => void) {
    table.hear('turns', (from, m) => { if (m?.r === deal.round) this.heard(from, m); });
    this.stop = table.watch(() => { if (!this.ended && !this.over && !table.plays(deal.lead) && deal.lead !== table.me) { this.end(); this.lost(); } });
    if (deal.lead !== table.me) return;
    // Not from `deal.seed`: everybody has that, and could find out from it who holds what.
    const { game, seats } = rules.start(seed, deal.who.map((w) => rules.pick(w.pick)), rules.opts(deal.opts));
    this.game = game;
    deal.who.forEach((w, i) => this.seat.set(w.id, seats[i]));
    this.tell(-1, null);
    this.flow();
    this.soon();
  }
  /** What happened next, in order, or nothing yet. A page takes one whenever it has shown the last. */
  take(): Did<A, V> | undefined { return this.queue.shift(); }
  get waits(): number { return this.queue.length; }
  /** What one does oneself. It has happened when it comes back through `take`. */
  act(a: A): void { this.send({ k: 'do', a }); }
  /** One has seen how the round ended. */
  next(): void { this.send({ k: 'next' }); }
  private send(m: object): void { const all = { r: this.deal.round, ...m }; if (this.game) this.heard(this.table.me, all); else this.table.say('turns', all, this.deal.lead); }
  end(): void { this.ended = true; if (this.timer !== null) clearTimeout(this.timer); this.stop(); this.table.hear('turns', null); }

  private heard(from: number, m: any): void {
    if (this.ended) return;
    if (this.game) {
      const seat = this.seat.get(from);
      if (seat === undefined) return;
      if (m.k === 'next') { this.ready.add(from); this.soon(0); return; }
      let a: A | null = null;
      try { a = m.k === 'do' ? this.rules.check(m.a) : null; } catch { /* It was nothing that makes sense. */ }
      if (a !== null) this.play(seat, a);
    } else if (from === this.deal.lead && m.k === 'did' && m.n === this.seen + 1) { this.seen++; this.over = m.o === true; this.name(m.p); this.queue.push({ seat: m.s, a: m.a, v: m.v, late: m.late }); }
  }
  private play(seat: number, a: A, late = false): boolean {
    if (!this.rules.turn(this.game!).includes(seat) || !this.rules.act(this.game!, seat, a)) return false;
    this.tell(seat, a, late);
    this.flow();
    this.soon();
    return true;
  }
  private flow(): void { while (this.rules.flow?.(this.game!)) this.tell(-3, null); }
  /** Everybody hears that it was done, but only what they may know of it. */
  private tell(seat: number, a: A | null, late = false): void {
    const g = this.game!, quiet = seat >= 0 && !!this.rules.quiet?.(g);
    this.count++;
    this.since.clear();
    for (const [id, at] of this.seat) {
      const heard = a !== null && at !== seat && this.rules.hush ? this.rules.hush(a) : a;
      const places = [...this.seat].map(([who, s]): [number, number] => [who, this.rules.as(g, s, at)]);
      const did: Did<A, V> = { seat: seat < 0 ? seat : quiet && at !== seat ? -2 : this.rules.as(g, seat, at), a: quiet && at !== seat ? null : heard, v: structuredClone(this.rules.view(g, at)), late: (late && !(quiet && at !== seat)) || undefined };
      if (id === this.table.me) { this.name(places); this.queue.push(structuredClone(did)); }
      else if (this.table.plays(id)) this.table.say('turns', { r: this.deal.round, k: 'did', n: this.count, s: did.seat, a: did.a, v: did.v, late: did.late, p: places, o: this.rules.over(g) }, id);
    }
  }
  private name(places: unknown): void {
    if (Array.isArray(places)) for (const [id, at] of places) { const w = this.deal.who.find((x) => x.id === id); if (w && id !== this.table.me) this.names.set(at, w.name); }
  }
  private soon(ms = PATIENCE.bot): void { if (this.ended) return; if (this.timer !== null) clearTimeout(this.timer); this.timer = setTimeout(() => { if (!this.failed) return this.look(); try { this.look(); } catch (e) { this.failed(e); } }, ms); }
  /** Does what the computer has to do: for empty places, for those who left, and for those who take too long. */
  private look(): void {
    const g = this.game!, now = Date.now(), turn = this.rules.turn(g);
    if (this.ended) return;
    if (!turn.length) {
      if (this.rules.over(g) || !this.rules.next) return;
      this.scoredAt ||= now;
      if (now - this.scoredAt < PATIENCE.next && [...this.seat.keys()].some((id) => this.table.plays(id) && !this.ready.has(id))) return this.soon(500);
      this.ready.clear();
      this.scoredAt = 0;
      if (this.rules.next(g)) { this.tell(-1, null); this.flow(); this.soon(); }
      return;
    }
    for (const seat of turn) {
      const who = [...this.seat].find(([, s]) => s === seat)?.[0], there = who === undefined ? undefined : this.table.people.find((p) => p.id === who && this.table.plays(who));
      if (!there) { if (this.rules.ready && !this.rules.ready(g, seat)) return this.soon(4); if (this.play(seat, this.rules.bot(g, seat))) return; continue; }
      const since = this.since.get(seat) ?? now;
      this.since.set(seat, since);
      if (now - since > (there.away ? PATIENCE.away : this.rules.patience ?? PATIENCE.here) && this.play(seat, this.rules.bot(g, seat), true)) return;
    }
    this.soon(500);
  }
}
