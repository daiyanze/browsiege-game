// Lets the computer think without holding up the page.
import { Thinker as Apart } from '../engine';
import { answer, type BoardGame, type Match, type Position, type Question } from './game';

/** How much of its work it does where there is no worker, so that a phone stands still for a moment only. */
const SHARE = 0.12;
export class Thinker<P extends Position> {
  private mind: Apart<Question, number>;
  /** `source` is the whole script of the worker. With a mod the rules are others than those in there, so then it thinks here: give ''. */
  constructor(game: BoardGame<P>, source: string) { this.mind = new Apart(source, (q) => answer(game, q, SHARE)); }
  /** Asks what to do. A question that is still open is forgotten and never answered. */
  ask(m: Match<P>, level: number, seed: number, done: (m: number) => void): void { this.mind.ask({ variant: m.s.variant, log: [...m.s.log], level, seed }, done); }
  get busy(): boolean { return this.mind.busy; }
  /** Whether it has a worker. */
  get apart(): boolean { return this.mind.apart; }
  stop(): void { this.mind.stop(); }
}
