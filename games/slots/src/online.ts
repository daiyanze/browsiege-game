// Pull to Refresh with friends: up to four, a machine each, for cookies that are for nothing. Everybody decides at the same time, and
// then all reels turn. Only whoever gave out the match rolls the dice, so nobody can know what comes next.
import { Rng } from '../../../shared/engine';
import { FOUR, company, from, seen, type TurnGame } from '../../../shared/online';
import { one, whole } from '../../../shared/online/check';
import { CAST, type HeroId } from '../../../shared/content/cast';
import { SKILLS, decide } from './bots';
import { Game, HOUSE, type Move, type Result, type State } from './rules';

export interface Opts { level: number }
export interface Table { g: Game; who: HeroId[]; level: number; people: number[]; /** What each has decided for the next pull. */ moves: (Move | null)[]; last: Result[] | null }
/** As one of them sees it, with themselves first. */
export interface Sight { s: State; who: HeroId[]; /** What the pull did that has just happened. */ last: Result[] | null; /** Who has decided already. */ set: boolean[] }
const N = HOUSE.seats;

export const online: TurnGame<Table, Move, Sight, HeroId, Opts> = {
  seats: [1, N],
  patience: 15000,
  pick: (raw) => one(raw, CAST) ?? 'badger',
  opts: (raw) => ({ level: whole(raw?.level, 0, SKILLS.length - 1) ?? 1 }),
  start(seed, picks, { level }) {
    const seats = FOUR.slice(0, picks.length), rng = new Rng(seed);
    return { game: { g: Game.start(rng.int(2 ** 31)), who: company(picks, seats, N, CAST, rng), level, people: seats, moves: Array(N).fill(null), last: null }, seats };
  },
  turn: ({ g, people, moves }) => (g.over ? [] : people.filter((p) => !moves[p])),
  act(t, p, m) {
    if (t.moves[p] || !t.people.includes(p) || !t.g.may(p, m)) return false;
    t.moves[p] = m;
    t.last = null;
    return true;
  },
  /** Once all people have decided, the computer does too, and everything turns. */
  flow(t) {
    if (t.g.over || t.people.some((p) => !t.moves[p])) return false;
    t.last = t.g.pull(t.moves.map((m, p) => m ?? online.bot(t, p)));
    t.moves.fill(null);
    return true;
  },
  bot: ({ g: { s }, level }, p) => decide(s.seats[p], SKILLS[level], s.seed, p, s.pull),
  view: ({ g: { s }, who, last, moves }, me) => ({ who: from(me, who), last: last && from(me, last), set: from(me, moves).map(Boolean), s: { ...s, seed: 0, seats: from(me, s.seats) } }),
  as: (_, seat, me) => seen(seat, me, N),
  over: ({ g }) => g.over,
  check(r) { const pins = whole(r?.pins, 0, 6); return pins === null ? null : { pins, force: r.force === true }; },
  // That somebody has decided is for all to know, but not what.
  hush: () => ({ pins: 0, force: false }),
};
