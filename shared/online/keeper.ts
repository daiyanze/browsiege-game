// What a server does for the tables in its room, without a page and without a player. The one who sat down first still picks
// the rules and says when; the server gives out the round and is the one who leads it, so nobody's device is missed. A `Keeper`
// knows no game: it gets them all. Whoever runs one is in desktop/server.ts.
import { steady } from 'syndroo/server';
import type { Deal, Together } from './deal';
import { Live, type LiveGame } from './live';
import { SERVER, Table, type Ear, type Line, type Person } from './table';
import { Turns, type TurnGame } from './turns';

/** The part of the engine's `ServerRoom` that this needs. */
export interface Room {
  readonly seats: readonly { id: number; name: string; away: boolean; gone?: boolean }[];
  say(data: unknown, how?: { to?: number | readonly number[]; fast?: boolean }): void;
  on(what: 'seats', fn: () => void): () => void;
  on(what: 'said', fn: (from: number, data: any) => void): () => void;
}
interface Card { ready: boolean; round: number }
/** Steps in a second, for a game that does not say. */
const HZ = 60;

/** One round that is on, with a table of its own: there may be two at once while some still play the last one. */
class Round {
  readonly table: Table;
  private ear: Ear | null = null;
  private stop: () => void = () => {};
  /** For the tests. */
  play: Live<any, any> | Turns<any, any, any> | null = null;
  over = false;
  constructor(readonly deal: Deal<any, any>, game: Together<any, any>, line: Omit<Line, 'listen'>, broke: () => void) {
    this.table = new Table({ me: SERVER, served: true, people: () => line.people(), say: (d, to, fast) => line.say(d, to, fast), listen: (ear) => { this.ear = ear; } });
    // The rules of one table must not take the others with them.
    const safe = (fn: () => void) => { try { fn(); } catch (e) { console.error(e); this.end(); broke(); } };
    safe(() => {
      if ('step' in game) {
        const live = this.play = new Live(this.table, deal, game as LiveGame<any, any, any, any>, () => null, () => {});
        const halt = steady((game as LiveGame<any, any, any, any>).hz ?? HZ, () => safe(() => live.step()));
        this.stop = () => { halt(); live.end(); };
      } else {
        const turns = this.play = new Turns(this.table, deal, game as TurnGame<any, any, any, any, any>, () => {}, undefined, (e) => safe(() => { throw e; }));
        this.stop = () => turns.end();
      }
    });
  }
  heard(from: number, d: any): void { if (!this.over && (d?.p === 'live' || d?.p === 'turns')) this.ear?.heard(from, d); }
  changed(): void { this.ear?.changed(); if (!this.deal.who.some((w) => this.table.plays(w.id))) this.end(); }
  end(): void { if (this.over) return; this.over = true; this.stop(); }
}

/** All tables with one game. */
class Keep {
  private cards = new Map<number, Card>();
  private rounds: Round[] = [];
  private last = 0;
  constructor(private game: Together<any, any>, private line: Omit<Line, 'listen'>) {}
  get busy(): number { return this.rounds.length; }

  heard(from: number, d: any): void {
    if (d?.p !== 'party') { for (const r of this.rounds) r.heard(from, d); return; }
    const m = d.d;
    if (m?.k === 'card') {
      const round = Number(m.round) || 0, last = Number(m.last) || 0;
      this.cards.set(from, { ready: m.ready === true, round });
      if (Number.isSafeInteger(last)) this.last = Math.max(this.last, last);
      // Whoever had begun a round and is not in it any more has gone back to the first screen.
      for (const r of this.rounds) if (last >= r.deal.round && round !== r.deal.round && r.deal.who.some((w) => w.id === from)) r.table.out.add(from);
      this.changed();
    } else if (m?.k === 'go') this.go(from, m.deal);
  }
  changed(): void {
    const there = new Set(this.line.people().map((p) => p.id));
    for (const id of [...this.cards.keys()]) if (!there.has(id)) this.cards.delete(id);
    for (const r of this.rounds) r.changed();
    this.rounds = this.rounds.filter((r) => !r.over);
  }
  end(): void { for (const r of this.rounds) r.end(); this.rounds = []; }

  /** The first one at the table wants to begin. Only those who are there and ready are in it. */
  private go(from: number, d: any): void {
    const people = [...this.line.people()].sort((a, b) => a.sat - b.sat || a.id - b.id), { game } = this;
    if (people[0]?.id !== from || !Array.isArray(d?.who)) return;
    const who = people.filter((p) => this.cards.get(p.id)?.ready && d.who.some((w: any) => w?.id === p.id)).slice(0, game.seats[1])
      .map((p) => { const w = d.who.find((x: any) => x.id === p.id); return { id: p.id, name: p.name, color: String(w.color ?? '').slice(0, 9), pick: game.pick(w.pick), ...(w.team === 0 || w.team === 1 ? { team: w.team } : {}) }; });
    if (who.length < Math.max(2, game.seats[0]) || !who.some((w) => w.id === from)) return;
    // Where every device has the whole game, or runs for itself, there is nothing for a server to work out.
    const mine = 'step' in game || 'turn' in game;
    const deal = { round: ++this.last, seed: Math.floor(Math.random() * 2 ** 31), lead: mine ? SERVER : from, who, opts: game.opts(d.opts) };
    // Asked twice, it begins once.
    for (const w of who) this.cards.set(w.id, { ready: false, round: deal.round });
    this.line.say({ p: 'party', d: { k: 'deal', deal } });
    if (!mine) return;
    // Somebody may still have the one before on the screen that says how it went.
    for (const r of this.rounds) for (const w of who) r.table.out.add(w.id);
    const r = new Round(deal, game, this.line, () => this.line.say({ p: 'party', d: { k: 'broke', round: deal.round } }));
    this.rounds.push(r);
    this.changed();
  }
}

/** Everybody in the room, and who sits where. */
export class Keeper {
  private known = new Map<number, { name: string; in: string; sat: number }>();
  private keeps = new Map<string, Keep>();
  private there = new Map<string, readonly Person[]>();
  private off: (() => void)[];
  constructor(private room: Room, games: Record<string, Together<any, any>>) {
    for (const [id, game] of Object.entries(games)) this.keeps.set(id, new Keep(game, { me: SERVER, people: () => this.at(id), say: (d, to, fast) => room.say({ t: 'table', g: id, d }, { to, fast }) }));
    this.off = [
      room.on('seats', () => { for (const id of [...this.known.keys()]) if (!room.seats.some((s) => s.id === id)) this.known.delete(id); this.changed(); }),
      room.on('said', (from, d) => {
        if (d?.t === 'me') {
          this.known.set(from, { name: Array.from(String(d.name ?? '')).slice(0, 12).join(''), in: typeof d.in === 'string' ? d.in : '', sat: Number.isSafeInteger(d.sat) && d.sat > 0 ? d.sat : 0 });
          this.changed();
        } else if (d?.t === 'table' && this.known.get(from)?.in === d.g) this.keeps.get(String(d.g))?.heard(from, d.d);
      }),
    ];
  }
  /** Rounds that are on. */
  get rounds(): number { return [...this.keeps.values()].reduce((n, k) => n + k.busy, 0); }
  /** Asked with everything that anybody says, so it is only worked out anew when something has changed. */
  private at(game: string): readonly Person[] {
    const was = this.there.get(game);
    if (was) return was;
    const now = this.room.seats.flatMap((s) => { const k = this.known.get(s.id); return k?.in === game ? [{ id: s.id, name: k.name, color: '', away: s.away, sat: k.sat }] : []; });
    this.there.set(game, now);
    return now;
  }
  private changed(): void { this.there.clear(); for (const k of this.keeps.values()) k.changed(); }
  end(): void { for (const f of this.off) f(); for (const k of this.keeps.values()) k.end(); }
}
