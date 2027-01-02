// Who is who and where everybody walks, for a server with many people in its room. Without one each device tells each
// other one; with 64 that would be fifty thousand messages a second. Here everybody tells the server, and it gives one
// message to all. Nothing is worked out with it: lobby/src/company.ts looks at all of it before it is used.
import type { Room } from './keeper';

/** Where somebody is, in whole numbers: hundredths of a step, which way, and whether they walk. */
export type At = [id: number, x: number, z: number, y: number, way: number, moves: number];
/** From the server: how some look, and where some are. */
export interface All { t: 'all'; me: [id: number, me: unknown][]; at: At[] }

/** With more than so many people all of this goes half as often, here and on the way to here. */
export const MANY = 16;
/** People see where somebody is so many times a second, in milliseconds, and in between they walk on. */
export const often = (people: number): number => (people > MANY ? 160 : 80);
/** Everything is said again after so long, for whoever has missed something. */
const AGAIN = 2000;
/** So many in one message when somebody comes in. One may look like a lot. */
const HEAP = 12;
/** As many characters as somebody may take to say how they look. */
const LONG = 2000;

export class Walks {
  private looks = new Map<number, any>();
  private at = new Map<number, At>();
  private new = new Set<number>();
  private timer: ReturnType<typeof setTimeout> | null = null;
  private full = setInterval(() => { for (const id of this.at.keys()) this.new.add(id); this.soon(); }, AGAIN);
  private greeted = new Set<number>();
  private off: (() => void)[];
  constructor(private room: Room) {
    this.off = [room.on('seats', () => this.seats()), room.on('said', (from, d) => this.said(from, d))];
  }
  /** Only whoever walks there sees the others: not while in a game or in the room without a hall. */
  private looksOn(id: number): boolean { const m = this.looks.get(id); return !!m && !m.in && !m.den; }
  private seats(): void {
    const here = new Set(this.room.seats.filter((s) => !s.gone).map((s) => s.id)), held = new Set(this.room.seats.map((s) => s.id));
    for (const id of this.greeted) if (!here.has(id)) this.greeted.delete(id);
    // Who is away for a moment says nothing of it when back, so what is known of them stays as long as their seat does.
    for (const id of [...this.looks.keys(), ...this.at.keys()]) if (!held.has(id)) { this.looks.delete(id); this.at.delete(id); this.new.delete(id); }
    for (const id of here) if (!this.greeted.has(id)) {
      this.greeted.add(id);
      const all = [...this.looks];
      for (let i = 0; i < all.length; i += HEAP) this.room.say({ t: 'all', me: all.slice(i, i + HEAP), at: [] }, { to: id });
    }
  }
  private said(from: number, d: any): void {
    if (d?.t === 'me') {
      if (JSON.stringify(d).length > LONG) return;
      const saw = this.looksOn(from);
      this.looks.set(from, d);
      // Comes into the hall, and has to know where everybody stands.
      if (!saw && this.looksOn(from) && this.at.size) this.room.say({ t: 'all', me: [], at: [...this.at.values()] }, { to: from });
    } else if (d?.t === 'at' && Array.isArray(d.p) && d.p.length === 5 && d.p.every((n: unknown) => Number.isSafeInteger(n) && Math.abs(n as number) < 1e6)) {
      const now = [from, ...d.p] as At;
      if (this.at.get(from)?.join() === now.join()) return;
      this.at.set(from, now);
      this.new.add(from);
      this.soon();
    }
  }
  private soon(): void { if (this.new.size) this.timer ??= setTimeout(() => this.out(), often(this.room.seats.length)); }
  private out(): void {
    this.timer = null;
    const to = this.room.seats.filter((s) => !s.gone && this.looksOn(s.id)).map((s) => s.id);
    const all = [...this.new].flatMap((id): At[] => { const a = this.at.get(id); return a ? [a] : []; });
    this.new.clear();
    if (all.length && to.length) this.room.say({ t: 'all', me: [], at: all }, { to, fast: true });
  }
  end(): void { for (const f of this.off) f(); clearInterval(this.full); if (this.timer) clearTimeout(this.timer); }
}
