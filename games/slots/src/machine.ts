// One machine on the page: its three reels, how they turn, and what it shows one after the other. It decides nothing.
import { LINES, SIZE, type Result, type Spin, type Stops } from './rules';

/** Seconds until the first reel stops, and between one and the next. Then how long a win is shown, and a miss. */
const PACE = { first: 0.6, gap: 0.3, freeFirst: 0.42, freeGap: 0.14, win: 1, big: 1.5, miss: 0.2, open: 1.3 };
/** From so many times the bet on, a win is shown for longer. */
const BIG = 5;
interface Turn { from: number; to: number; /** When it stops. 0: it does not turn. */ end: number }
export interface Told { stop?(reel: number): void; /** A picture has come to rest: the pull itself (0) or a free one (1 to 5). */ shown?(spin: Spin, i: number, r: Result): void; next?(i: number, r: Result): void; done?(r: Result): void }

export class Machine {
  readonly reels: HTMLElement[];
  private marks: HTMLElement;
  private at: Stops = [0, 0, 0];
  private turns: Turn[] = [];
  private result: Result | null = null;
  private step = 0;
  private t = 0;
  /** Seconds the picture still stays. Below 0: the reels are turning. */
  private rest = -1;
  /** How far the reels hang down while somebody pulls, in places. */
  drag = 0;
  /** The cookies as far as they have been shown. */
  cash = 0;
  /** Reels that are held, one bit each. */
  pins = 0;

  constructor(readonly box: HTMLElement, strips: string[], private told: Told = {}) {
    this.reels = strips.map((src) => { const r = document.createElement('div'); r.className = 'reel'; r.style.backgroundImage = `url(${src})`; return r; });
    this.marks = document.createElement('div');
    this.marks.className = 'marks';
    box.replaceChildren(...this.reels, this.marks);
  }
  get busy(): boolean { return !!this.result; }
  /** Stands still like this. */
  still(stops: Stops, cash: number): void { this.at = [...stops]; this.cash = cash; this.result = null; this.pins = 0; this.drag = 0; this.mark(null); this.draw(); }
  play(r: Result, calm = false): void {
    this.result = r;
    this.pins = r.pins;
    this.cash -= r.bet;
    this.drag = 0;
    this.step = 0;
    this.spin(calm);
  }
  private spins(): Spin[] { return this.result ? [this.result, ...this.result.free] : []; }
  private spin(calm = false): void {
    const s = this.spins()[this.step], free = this.step > 0, pins = free ? 0 : this.result!.pins;
    let n = 0;
    this.turns = s.stops.map((to, i) => {
      if (pins >> i & 1) return { from: to, to, end: 0 };
      const end = calm ? 0.05 : (free ? PACE.freeFirst : PACE.first) + n++ * (free ? PACE.freeGap : PACE.gap);
      // Everything runs downwards, as it does when a page is pulled.
      const way = (((this.at[i] - to) % SIZE) + SIZE) % SIZE;
      return { from: to + way + SIZE * Math.max(1, Math.round(end * 1.3)), to, end };
    });
    this.t = 0;
    this.rest = -1;
    this.mark(null);
  }
  /** Straight on to what comes next: the reels stop, or the picture has been seen. */
  hurry(): void { if (!this.result) return; if (this.rest < 0) { for (const x of this.turns) x.end = Math.min(x.end, this.t); this.tick(0); } else { this.rest = 0; this.tick(0); } }
  /** To the end of everything, without a word. */
  finish(): void {
    const r = this.result;
    if (!r) return;
    const all = this.spins(), last = all[all.length - 1];
    const cash = this.cash + all.slice(this.rest < 0 ? this.step : this.step + 1).reduce((n, s) => n + s.won, 0);
    this.still(last.stops, cash);
    this.mark(last);
  }
  tick(dt: number): void {
    const r = this.result;
    if (!r) return;
    this.t += dt;
    if (this.rest < 0) {
      let turning = false;
      this.turns.forEach((x, i) => {
        if (!x.end) return;
        if (this.t < x.end) { turning = true; const k = 1 - this.t / x.end; this.at[i] = x.to + (x.from - x.to) * (k * 0.75 + k * k * 0.25); } else { x.end = 0; this.at[i] = x.to; this.told.stop?.(i); }
      });
      this.draw();
      if (turning) return;
      const s = this.spins()[this.step], times = s.hits.reduce((n, h) => n + h.times, 0);
      this.cash += s.won;
      this.mark(s);
      this.rest = !this.step && r.free.length ? PACE.open : times >= BIG ? PACE.big : times ? PACE.win : PACE.miss;
      this.told.shown?.(s, this.step, r);
      return;
    }
    if ((this.rest -= dt) > 0) return;
    if (this.step < r.free.length) { this.step++; this.pins = 0; this.spin(); this.told.next?.(this.step, r); return; }
    this.result = null;
    this.pins = 0;
    this.draw();
    this.told.done?.(r);
  }
  draw(): void {
    this.reels.forEach((e, i) => {
      const held = this.pins >> i & 1, p = this.at[i] - (held ? 0 : this.drag);
      // The picture is eight times as high as the window, so this is how a share of the rest is told.
      e.style.backgroundPositionY = `${(((p % SIZE) + SIZE) % SIZE) / (SIZE - 3) * 100}%`;
      e.classList.toggle('held', !!held);
    });
  }
  /** Puts a frame around what won. */
  private mark(s: Spin | null): void {
    const cells = new Set(s?.hits.flatMap((h) => LINES[h.line].map((row, reel) => row * 3 + reel)));
    this.marks.replaceChildren(...[...cells].map((c) => { const e = document.createElement('i'); e.style.gridArea = `${Math.floor(c / 3) + 1}/${(c % 3) + 1}`; return e; }));
    this.box.classList.toggle('won', cells.size > 0);
  }
}

