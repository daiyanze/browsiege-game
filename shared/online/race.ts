// The same task for everybody, each on their own, and whoever is through first has won. Nobody waits for anybody: all that is
// said is how far one is.
import type { Deal, Together } from './deal';
import type { Table } from './table';

/** What a game says about itself to be raced. The task has to come out the same on every device from the seed and `opts`. */
export interface RaceGame<P, O> extends Together<P, O> { race: true }
export interface Runner { id: number; name: string; color: string; me: boolean; /** From 0 to 100. */ far: number; /** Seconds it took, or 0 while they are not through. */ done: number; gone: boolean }

export class Race {
  private from = performance.now();
  private all: Runner[];
  private stop: () => void;
  /** `told` is called when somebody else has got on, is through or is gone. */
  constructor(private table: Table, private deal: Deal<any, any>, told: () => void) {
    this.all = deal.who.map(({ id, name, color }) => ({ id, name, color, me: id === table.me, far: 0, done: 0, gone: false }));
    table.hear('race', (from, m) => {
      const r = this.all.find((x) => x.id === from);
      if (m?.r !== deal.round || !r || r.me || r.done) return;
      if (Number.isFinite(m.far)) r.far = Math.max(0, Math.min(100, Math.round(m.far)));
      if (Number.isFinite(m.done) && m.done > 0) { r.done = m.done; r.far = 100; }
      told();
    });
    this.stop = table.watch(() => { for (const r of this.all) if (!r.me && !r.done && r.gone !== !table.plays(r.id)) { r.gone = !r.gone; told(); } });
  }
  /** Seconds since it began. The clock does not stand still for anybody. */
  get time(): number { return (performance.now() - this.from) / 1000; }
  /** The first one first, then those who have got the furthest. */
  get order(): Runner[] { return [...this.all].sort((a, b) => (a.done || 1e9) - (b.done || 1e9) || b.far - a.far || a.id - b.id); }
  /** Whoever is through first, once somebody is. */
  get first(): Runner | null { const [r] = this.order; return r?.done ? r : null; }
  /** How far one is oneself, and whether one is through. */
  tell(far: number, through = false): void {
    const r = this.all.find((x) => x.me)!;
    if (r.done || (!through && Math.round(far) === r.far)) return;
    r.far = through ? 100 : Math.max(0, Math.min(99, Math.round(far)));
    if (through) r.done = Math.max(0.001, this.time);
    this.table.say('race', { r: this.deal.round, far: r.far, ...(through && { done: r.done }) });
  }
  end(): void { this.stop(); this.table.hear('race', null); }
}
