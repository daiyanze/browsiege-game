// Puts a mod's own rules into a game's rules, so that neither these nor the page have to know of them.
import type { Saying } from './rules';
import { Rules } from './rules';
import { callIn, sayLine } from './frame';

export interface Ruling<S, E, G> {
  /** Steps in a second. */
  hz: number;
  /** What a mod's rules get to work with, `say` aside. */
  game(sim: S): G;
  /** Which of the mod's rules an event is for, and what else to give to it. */
  names(e: E, sim: S): [string, ...unknown[]] | null | undefined | false;
}
/** Only in a round: the title of some games plays by itself. */
const on = (): boolean => { const c = document.body.classList; return c.contains('playing') || c.contains('on'); };

/** `sim.step` starts `sim.events` anew and fills it. Without a mod nothing at all is changed. */
export function ruled<S extends { events: E[]; step(...a: any[]): unknown }, E, G extends object>(mod: { on?: object; id: string } | undefined, Sim: { prototype: S }, r: Ruling<S, E, G>): void {
  if (!mod?.on) return;
  const step = Sim.prototype.step, all = new WeakMap<object, { rules: Rules; game: G & Saying }>();
  Sim.prototype.step = function (this: S, ...a: unknown[]) {
    if (!on()) return step.apply(this, a);
    let it = all.get(this);
    if (!it) {
      // Its numbers are read when somebody asks for them, so they stay what they are: getters.
      const game = Object.assign(r.game(this), { say: sayLine }) as G & Saying;
      all.set(this, (it = { rules: new Rules(mod.on as object, callIn(mod)), game }));
      it.rules.start(game);
    }
    // Some leave what the step before has told, and some their whole list when nothing goes on any more.
    const was = this.events, n = was.length, said = step.apply(this, a);
    it.rules.step(it.game, r.hz, this.events, (e) => r.names(e, this) || null, this.events === was ? n : 0);
    return said;
  } as S['step'];
}
