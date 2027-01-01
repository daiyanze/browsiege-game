// Lets the computer think without holding up the page.
import { replay, type BoardGame, type Match, type Position } from './game';
import type { Question } from './serve';

/** How much of its work it does where there is no worker, so that a phone stands still for a moment only. */
const SHARE = 0.12;
export class Thinker<P extends Position> {
  private worker: Worker | null = null;
  private broken: boolean;
  private asked: (Question & { done(m: number): void }) | null = null;
  private n = 0;
  /** `source` is the whole script of the worker. With a mod the rules are others than those in there, so then it thinks here: give ''. */
  constructor(private game: BoardGame<P>, private source: string) { this.broken = !source; }
  /** Asks what to do. A question that is still open is forgotten and never answered. */
  ask(m: Match<P>, level: number, seed: number, done: (m: number) => void): void {
    this.stop();
    const q = (this.asked = { id: ++this.n, variant: m.s.variant, log: [...m.s.log], level, seed, done });
    if (this.broken) return this.here();
    try {
      if (!this.worker) {
        const url = URL.createObjectURL(new Blob([this.source], { type: 'text/javascript' }));
        this.worker = new Worker(url);
        this.worker.onmessage = ({ data }: MessageEvent<{ id: number; m: number }>) => { const a = this.asked; if (a?.id === data.id) { this.asked = null; a.done(data.m); } };
        // Some pages around us allow none.
        this.worker.onerror = (e) => { e.preventDefault(); this.fail(); };
      }
      const { done: _, ...plain } = q;
      this.worker.postMessage(plain);
    } catch { this.fail(); }
  }
  private fail(): void { this.broken = true; this.worker?.terminate(); this.worker = null; if (this.asked) this.here(); }
  private here(): void {
    const q = this.asked!;
    // The picture of the last move comes first.
    setTimeout(() => { if (this.asked !== q) return; const m = this.game.think(replay(this.game, q.variant, q.log), q.level, q.seed, SHARE); if (this.asked === q) { this.asked = null; q.done(m); } }, 60);
  }
  get busy(): boolean { return !!this.asked; }
  stop(): void { if (!this.asked) return; this.asked = null; this.worker?.terminate(); this.worker = null; }
}
