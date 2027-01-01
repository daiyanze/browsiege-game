// Everybody of a room who has the same game open sits at one table. Here the game that is open gets its `Line` to them, see
// shared/online/table.ts. What is said there is the game's own business: it is only handed on.
import type { Ear, Line } from '../../shared/online/table';
import type { Company } from './company';
import { TINTS } from './hall/hall';

/** At this table, by the game on it. */
export class Seated implements Line {
  private ear: Ear | null = null;
  private was = '';
  constructor(private company: Company, readonly game: string, /** Voices only within one team of this table, or with '' in the whole room. */ private quiet: (team: string) => void) {}
  get me(): number { return this.company.me; }
  get served(): boolean { return this.company.served; }
  people() { return this.company.all.filter((m) => m.in === this.game).map((m) => ({ id: m.id, name: m.name, color: TINTS[m.tint], away: m.away, sat: m.sat })); }
  say(data: unknown, to?: number, fast = false): void { this.company.hand(this.game, data, to, fast); }
  listen(ear: Ear | null): void { this.ear = ear; }
  hush(team: string): void { this.quiet(team && `${this.game}:${team}`); }

  // ---- for the lobby ----
  heard(from: number, game: string, data: unknown): void { if (game === this.game) this.ear?.heard(from, data); }
  /** Something about the people of the room is different. Only what the table sees is passed on. */
  changed(): void { const now = JSON.stringify(this.people()); if (now !== this.was) { this.was = now; this.ear?.changed(); } }
  over(): void { this.ear?.over(); this.ear = null; }
}
