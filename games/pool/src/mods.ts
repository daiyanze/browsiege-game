// What a mod may change at the billiards table. No page in here: the tests look at mods with it too.
import { ModKind, num, type ModOf } from '../../../shared/engine/mods';
import { change, like } from '../../../shared/mods/like';
import { amount, hooks } from '../../../shared/mods/rules';
import type { Ruling } from '../../../shared/mods/ruled';
import { CUSHION, JAW, LEVELS, TABLES, tune } from './data';
import type { Match, News } from './rules';

const bouncy = (k: string, v: unknown) => (typeof v !== 'number' ? undefined : k === 'bounce' || k === 'least' || k === 'loss' || k === 'grip' ? num(0, 1) : null);
export const KIND = new ModKind({
  call: 'Pool', api: 1,
  parts: {
    /** Friction of a ball that slides and of one that rolls, how fast side spin dies away, how much of a blow goes on, and friction between two balls. */
    slide: num(0.02, 1), roll: num(0.003, 0.08), twirl: num(1, 60), bounce: num(0.4, 1), grip: num(0, 0.4),
    cushion: like(CUSHION, bouncy), jaw: like(JAW, bouncy),
    /** How wide the pockets are, against the real ones. And the hardest shot, in metres a second. */
    pockets: num(0.85, 1.5), most: num(2, 12),
    /** How well the computer plays: off by so many radians, by such a share of the force, and how many shots it tries in its mind. */
    minds: like(LEVELS, (k, v) => (typeof v !== 'number' ? undefined : k === 'tries' ? num(1, 80, true) : k === 'plans' ? num(0, 1) : num(0, 0.3))),
    on: hooks('start', 'shot', 'pot', 'foul', 'frame'),
  },
});
export function apply(m: ModOf<typeof KIND>): void {
  tune(m);
  for (const [table, part] of [[CUSHION, m.cushion], [JAW, m.jaw], [LEVELS, m.minds]] as const) change(table, part);
  for (const t of Object.values(TABLES)) {
    if (m.pockets) for (const p of [t.corner, t.side]) { p.gap *= m.pockets; p.hole *= m.pockets; }
    t.most = m.most ?? t.most;
  }
}

type Side = 'mine' | 'theirs';
const whose = (i: number): Side => (i ? 'theirs' : 'mine');
export const RULES: Ruling<Match, News, object> = {
  // Nothing here goes by the clock.
  hz: Infinity, step: 'settle', events: 'news',
  real: (m) => !m.trial,
  names: (e) => (e.n === 'foul' ? ['foul', whose(e.by), e.why] : e.n === 'frame' ? ['frame', whose(e.who)] : null),
  before: (m) => m.s.turn,
  after: (m, turn: number) => { const pots = m.physics.knocks.flatMap((k) => (k.e === 'pot' && k.a ? [k.a] : [])); return [['shot', whose(turn), pots.length], ...pots.map((id): [string, ...unknown[]] => ['pot', whose(turn), id])]; },
  game: (m) => {
    const s = () => m.s, side = (who: unknown): 0 | 1 => (who === 'theirs' ? 1 : 0), up = () => s().phase === 'aim' && !s().isBreak;
    return {
      get kind() { return s().kind; }, get shots() { return s().shots; }, get turn() { return whose(s().turn); }, get mine() { return s().frames[0]; }, get theirs() { return s().frames[1]; }, get points() { return [...s().score]; }, get left() { return s().balls.filter((b) => b.on && b.id).length; },
      /** Who plays next. Not before a decision that somebody has to make. */
      next(who: Side) { if (up()) s().turn = side(who); },
      /** Whoever plays next may put the white one anywhere. */
      hand() { if (up()) m.toHand(s().kind === 'snooker' ? 'd' : 'any'); },
      /** Only in snooker. */
      score(who: Side, n: number) { if (up() && s().kind === 'snooker') s().score[side(who)] = Math.round(amount(s().score[side(who)] + amount(n, -147, 147), 0, 999)); },
    };
  },
};
