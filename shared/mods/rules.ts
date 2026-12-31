// The rules that a mod brings itself: functions that the game calls when something happens. Only a .js mod can have them.
import { group, run, textIn, type Shape, type Texts } from '../engine/mods';

type Fn = (...args: any[]) => unknown;
type Fns<K extends string> = { [N in K]?: Fn };
/** `on: hooks('start', 'second')` of a mod. */
export const hooks = <K extends string>(...names: K[]): Shape<Fns<K>> => group({}, Object.fromEntries(names.map((n) => [n, run<Fn>()]))) as unknown as Shape<Fns<K>>;

/** What every game gives to a mod's rules, next to what is its own. */
export interface Saying { /** Shows a line on the screen for a moment. */ say(line: Texts): void }
/** Turns what a rule calls `say` with into one line. Whatever else it may be is left out. */
export function lineOf(line: unknown, lang: string): string {
  try { return typeof line === 'string' || (line && typeof line === 'object') ? String(textIn(line as Texts, lang)).slice(0, 80) : ''; } catch { return ''; }
}

export class Rules {
  private steps = 0;
  /** `call` is the engine's `Door.run`. */
  constructor(private on: Fns<string> | undefined, private call: (at: string, fn: () => void) => void) {}
  tell(name: string, ...args: unknown[]): void { const f = this.on && Object.hasOwn(this.on, name) ? this.on[name] : undefined; if (f) this.call(`on.${name}`, () => { f(...args); }); }
  /** A new round. */
  start(game: unknown): void { this.steps = 0; this.tell('start', game); }
  /**
   * After every step of the rules, before anybody else looks at `events`: what the mod does is added to them. `names` says which of
   * the mod's rules an event is for, and what else to give to it. Those before `from` have been told.
   */
  step<E>(game: unknown, hz: number, events: readonly E[], names: (e: E) => [string, ...unknown[]] | null | undefined, from = 0): void {
    if (!this.on) return;
    // A rule may set off itself. At some point that is enough.
    for (let i = from; i < events.length && i < from + 2000; i++) { const n = names(events[i]); if (n) this.tell(n[0], game, ...n.slice(1)); }
    if (++this.steps % hz === 0) this.tell('second', game, this.steps / hz);
  }
}

/** A number that a rule gives, kept between the two. What is no number counts as nought. */
export const amount = (v: unknown, low: number, high: number): number => Math.min(high, Math.max(low, typeof v === 'number' && !Number.isNaN(v) ? v : 0));
