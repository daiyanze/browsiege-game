// Puts a mod's own rules into a game's rules, so that neither these nor the page have to know of them.
import type { Saying } from './rules';
import { Rules } from './rules';
import { callIn, sayLine } from './frame';

export interface Ruling<S, E, G> {
  /** Steps in a second. */
  hz: number;
  /** Its method for a step, or several where more than one makes things happen, and its list of what has happened, where they are not `step` and `events`. */
  step?: string | string[]; events?: string;
  /** Whether this one is played. Some try things out in a copy. */
  real?(sim: S): boolean;
  /** For what no event tells: something from before a step, and what then follows from it. */
  before?(sim: S): unknown;
  after?(sim: S, before: any, gave: any): [string, ...unknown[]][];
  /** What a mod's rules get to work with, `say` aside. */
  game(sim: S): G;
  /** Which of the mod's rules an event is for, and what else to give to it. */
  names?(e: E, sim: S): [string, ...unknown[]] | null | undefined | false;
}
/** Where a game writes down nothing. */
const NONE: never[] = [];
/** Only in a round: the title of some games plays by itself. */
const on = (): boolean => { const c = document.body.classList; return c.contains('playing') || c.contains('on'); };

/** `sim.step` fills `sim.events`. Without a mod nothing at all is changed. */
export function ruled<S extends object, E, G extends object>(mod: { on?: object; id: string } | undefined, Sim: { prototype: S }, r: Ruling<S, E, G>): void {
  if (!mod?.on) return;
  const { step: steps = 'step', events = 'events' } = r, proto = Sim.prototype as Record<string, any>, all = new WeakMap<object, { rules: Rules; game: G & Saying }>();
  for (const by of [steps].flat()) { const step = proto[by] as (...a: unknown[]) => unknown; proto[by] = function (this: S, ...a: unknown[]) {
    if (!on() || r.real?.(this) === false) return step.apply(this, a);
    let it = all.get(this);
    if (!it) {
      // Its numbers are read when somebody asks for them, so they stay what they are: getters.
      const game = Object.assign(r.game(this), { say: sayLine }) as G & Saying;
      all.set(this, (it = { rules: new Rules(mod.on as object, callIn(mod)), game }));
      it.rules.start(game);
    }
    const list = () => ((this as Record<string, unknown>)[events] ?? NONE) as E[], had = list(), n = had.length, first = r.before?.(this), said = step.apply(this, a);
    // Some leave there what the steps before have told, and some all of it when nothing goes on any more.
    it.rules.step(it.game, r.hz, list(), (e) => r.names?.(e, this) || null, list() === had ? n : 0);
    for (const [name, ...more] of r.after?.(this, first, said) ?? []) it.rules.tell(name, it.game, ...more);
    return said;
  }; }
}
