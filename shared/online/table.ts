// The people of one room who have the same game open. The lobby holds the room and puts a `Line` to it on its window; a game
// finds it there and has a table, or finds nothing and is played alone. Nothing in here knows a game, or how one is kept in step.
/** What a server is called where people have their numbers. It is at every table and sits at none, see keeper.ts. */
export const SERVER = -1;
export interface Person {
  /** Their number in the room, from 0. It stays the same as long as they are there. */
  id: number;
  name: string; color: string;
  /** Looking at something else at the moment. */
  away: boolean;
  /** Who sat down before whom. Whoever leaves for a while sits down anew, so the first is always one who is there. */
  sat: number;
}
export interface Ear { heard(from: number, data: any): void; /** Somebody came, went or looks away. */ changed(): void; /** The room is gone. */ over(): void }
export interface Line {
  readonly me: number;
  /** The room is on a server. */
  readonly served?: boolean;
  /** Everybody who has this game open, oneself too. */
  people(): readonly Person[];
  /** To everybody at the table, or to one, or from a server to several. `fast` may get lost and never waits. At most 60 KB. */
  say(data: unknown, to?: number | readonly number[], fast?: boolean): void;
  listen(ear: Ear | null): void;
  /** Who hears each other's voices from now on: those who say the same here, or with '' everybody in the room. */
  hush?(team: string): void;
}
declare global { interface Window { lobbyTable?: Line | null } }

/** The line of the lobby around this page, which may be more than one frame away. */
export function lineHere(): Line | null {
  if (typeof window === 'undefined') return null;
  // With a mod the page is in a frame that sees nothing around it, and shared/mods/friends.ts puts the line here.
  if (window.lobbyTable) return window.lobbyTable;
  try { for (let w: Window = window; w.parent !== w; w = w.parent) if (w.parent.lobbyTable) return w.parent.lobbyTable; } catch { /* Somebody else's page is around this one. */ }
  return null;
}

/** What is said at a table goes to one of its parts: getting ready, keeping in step, or taking turns. */
export type Part = 'party' | 'live' | 'turns' | 'moves' | 'race' | 'aim' | 'teams' | /** Which mod, and what the games with it say. */ 'mods' | 'modded';
type Heard = (from: number, data: any) => void;

export class Table {
  private parts = new Map<Part, Heard>();
  /** What came before its part began to listen: others may be a little quicker. */
  private early: [Part, number, any][] = [];
  private changes = new Set<() => void>();
  over = false;
  private from: readonly Person[] | null = null;
  private sorted: readonly Person[] = [];
  constructor(private line: Line) {
    line.listen({
      heard: (from, m) => {
        if (!m || typeof m !== 'object' || !this.has(from)) return;
        const fn = this.parts.get(m.p);
        if (fn) fn(from, m.d); else if (this.early.push([m.p, from, m.d]) > 400) this.early.shift();
      },
      changed: () => this.tell(),
      over: () => { this.over = true; this.tell(); },
    });
  }
  /** For the parts: something changed that is not in the list of people. */
  tell(): void { for (const fn of [...this.changes]) fn(); }
  get me(): number { return this.line.me; }
  /** A server gives out the rounds and leads them. */
  get served(): boolean { return this.line.served === true; }
  /** In the order in which they sat down. */
  get people(): readonly Person[] {
    const now = this.line.people();
    if (now !== this.from) { this.from = now; this.sorted = [...now].sort((a, b) => a.sat - b.sat || a.id - b.id); }
    return this.sorted;
  }
  /** Who decides: whoever has been here longest. Everybody works it out from the same list, so nobody has to be asked. */
  get lead(): number { return this.people[0]?.id ?? this.me; }
  get leads(): boolean { return this.lead === this.me; }
  has(id: number): boolean { return !this.over && (id === SERVER ? this.served : this.people.some((p) => p.id === id)); }
  /** Those who are here but have gone out of the round that is on. */
  out = new Set<number>();
  plays(id: number): boolean { return this.has(id) && !this.out.has(id); }

  say(part: Part, d: unknown, to?: number | readonly number[], fast = false): void { if (!this.over) this.line.say({ p: part, d }, to, fast); }
  /** Voices only within this team, or with '' in the whole room again. */
  hush(team: string): void { this.line.hush?.(team); }
  /** Only one listens to each part. Null stops it. */
  hear(part: Part, fn: Heard | null): void {
    if (!fn) { this.parts.delete(part); return; }
    this.parts.set(part, fn);
    const mine = this.early.filter(([p]) => p === part);
    this.early = this.early.filter(([p]) => p !== part);
    for (const [, from, d] of mine) fn(from, d);
  }
  /** Returns what stops it again. */
  watch(fn: () => void): () => void { this.changes.add(fn); return () => { this.changes.delete(fn); }; }
}
