import { still } from './pages';

/**
 * The bar on the way into a game and out of it, and the animal that runs along. A game that starts and a hall that is built
 * keep the page busy for seconds, in which no script runs and nothing is painted. Only what the browser moves by itself goes
 * on: `transform` and `opacity` of an animation that has begun before. So the bar is always on its way to somewhere far off,
 * and is told of a new place when there is time. The frames of the animal are held by keyframes in page.html, not by steps().
 */
export class Filling {
  private parts: [HTMLElement, (at: number) => string][];
  private runs: Animation[] = [];
  private to = 0;
  constructor(private box: HTMLElement) {
    const [bar, runner] = Array.from(box.children) as HTMLElement[];
    this.parts = [[bar, (at) => `scaleX(${at})`], [runner, (at) => `translateX(${at * 100}%)`]];
  }
  /** How full it looks now. */
  get at(): number { const m = new DOMMatrix(getComputedStyle(this.parts[0][0]).transform); return m.a; }
  begin(to: number): void { this.stop(); this.to = 0; this.move(0, to, 9000); }
  /** Further on, but never back. */
  toward(to: number): void { if (to > this.to) this.move(this.at, to, 9000); }
  /** All of it. Resolves when it looks full too. */
  full(): Promise<unknown> { this.move(this.at, 1, still() ? 0 : 180); return Promise.allSettled(this.runs.map((a) => a.finished)); }
  stop(): void { for (const a of this.runs) a.cancel(); this.runs = []; }
  /** Tells those who do not see it. */
  tell(): void { this.box.setAttribute('aria-valuenow', String(Math.round(this.at * 100))); }
  private move(from: number, to: number, duration: number): void {
    const was = this.runs;
    this.to = to;
    this.runs = this.parts.map(([e, put]) => e.animate({ transform: [put(from), put(to)] }, { duration, easing: to === 1 ? 'ease-out' : 'cubic-bezier(.1,.5,.35,1)', fill: 'forwards' }));
    for (const a of was) a.cancel();
  }
}
/** Until what is there now is on the screen and its animations have begun. A page that nobody sees paints nothing. */
export const painted = (): Promise<void> => new Promise((done) => { setTimeout(done, 200); requestAnimationFrame(() => requestAnimationFrame(() => done())); });
