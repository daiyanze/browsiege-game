// The same task for everybody, each on their own, and whoever is through first has won, or whoever holds out the longest. Nobody waits for anybody: all that is
// said is how far one is.
import type { Deal, Together } from './deal';
import type { Table } from './table';

/** What a game says about itself to be raced. The task has to come out the same on every device from the seed and `opts`. */
export interface RaceGame<P, O> extends Together<P, O> {
  race: true;
  /** One can be out of it before one is through. If nobody gets through, whoever has got the furthest once all are out has won. */
  most?: boolean;
  /** The most that `far` can be, 100 if not given. */
  top?: number;
}
export interface Runner { id: number; name: string; color: string; me: boolean; /** From 0 to `top`. */ far: number; /** Decides between those who are equally far. */ more: number; /** It is over for them. */ out: boolean; /** Seconds it took, or 0 while they are not through. */ done: number; gone: boolean }

export class Race {
  private from = performance.now();
  private all: Runner[];
  private stop: () => void;
  private top: number;
  /** `told` is called when somebody else has got on, is through or is gone. */
  constructor(private table: Table, private deal: Deal<any, any>, private game: RaceGame<any, any>, told: () => void) {
    this.top = game.top ?? 100;
    this.all = deal.who.map(({ id, name, color }) => ({ id, name, color, me: id === table.me, far: 0, more: 0, out: false, done: 0, gone: false }));
    table.hear('race', (from, m) => {
      const r = this.all.find((x) => x.id === from);
      if (m?.r !== deal.round || !r || r.me || r.done || r.out) return;
      if (Number.isFinite(m.far)) r.far = Math.max(0, Math.min(this.top, Math.round(m.far)));
      if (Number.isFinite(m.more)) r.more = Math.max(0, Math.round(m.more));
      if (m.out === true) r.out = true;
      if (Number.isFinite(m.done) && m.done > 0) { r.done = m.done; r.far = this.top; }
      told();
    });
    this.stop = table.watch(() => { for (const r of this.all) if (!r.me && !r.done && !r.out && r.gone !== !table.plays(r.id)) { r.gone = !r.gone; told(); } });
  }
  /** Seconds since it began. The clock does not stand still for anybody. */
  get time(): number { return (performance.now() - this.from) / 1000; }
  /** The first one first, then those who have got the furthest. */
  get order(): Runner[] { return [...this.all].sort((a, b) => (a.done || 1e9) - (b.done || 1e9) || b.far - a.far || b.more - a.more || a.id - b.id); }
  /** Whoever has won, once that is certain. */
  get first(): Runner | null { const [r] = this.order; return r?.done || (this.game.most && this.all.every((x) => x.done || x.out || x.gone)) ? r : null; }
  /** How far one is oneself, and whether one is through. */
  tell(far: number, through = false, { more = 0, out = false } = {}): void {
    const r = this.all.find((x) => x.me)!;
    if (r.done || r.out || (!through && !out && Math.round(far) === r.far)) return;
    r.far = through ? this.top : Math.max(0, Math.min(this.top - 1, Math.round(far)));
    Object.assign(r, { more, out });
    if (through) r.done = Math.max(0.001, this.time);
    this.table.say('race', { r: this.deal.round, far: r.far, more, ...(out && { out }), ...(through && { done: r.done }) });
  }
  end(): void { this.stop(); this.table.hear('race', null); }
}
