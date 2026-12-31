// Maximize with friends: up to four at the table. Everybody sees it from their own chair and knows only their own cards.
import { Rng } from '../../../shared/engine';
import { FOUR, company, from, seen, type TurnGame } from '../../../shared/online';
import { one, whole } from '../../../shared/online/check';
import { CAST, type HeroId } from '../../../shared/content/cast';
import { SKILLS, decide } from './bots';
import { Game, HOUSE, view, type Act, type State } from './rules';

export interface Opts { level: number; long: boolean }
/** `total` is what everybody had paid before this hand, and `lead` begins it. */
interface Match { who: HeroId[]; total: number[]; round: number; lead: number; long: boolean }
export interface Table extends Match { g: Game; level: number; chance: Rng }
/** As one of them may know it, with themselves as seat 0. A card that is not known is -1. */
export interface Sight extends Match { s: State }
const added = (t: Table) => t.total.map((n, p) => n + (t.g.s.end?.points[p] ?? 0));

export const online: TurnGame<Table, Act, Sight, HeroId, Opts> = {
  seats: [1, 4],
  pick: (raw) => one(raw, CAST) ?? 'badger',
  opts: (raw) => ({ level: whole(raw?.level, 0, SKILLS.length - 1) ?? 1, long: raw?.long !== false }),
  start(seed, picks, { level, long }) {
    const seats = FOUR.slice(0, picks.length), chance = new Rng(seed);
    return { game: { g: Game.deal(chance.int(2 ** 31)), who: company(picks, seats, 4, CAST, chance), level, long, total: [0, 0, 0, 0], round: 1, lead: -1, chance }, seats };
  },
  turn: ({ g: { s } }) => (s.end ? [] : [s.ask]),
  act: ({ g }, seat, a) => g.act(seat, a),
  bot: ({ g, level }, p) => decide(view(g, p), SKILLS[level], (g.s.seed ^ (g.s.log.length * 7919 + p)) | 0),
  view({ g: { s }, who, total, round, lead, long }, me) {
    const at = <T extends { seat: number }>(x: T): T => ({ ...x, seat: seen(x.seat, me, 4) });
    return {
      who: from(me, who), total: from(me, total), round, lead: seen(lead, me, 4), long,
      s: {
        ...s, seed: 0, ask: seen(s.ask, me, 4), top: s.top && at(s.top), log: s.log.map(at),
        // In the end everybody shows what they still have.
        hands: from(me, s.hands).map((h, i) => (i && !s.end ? h.map(() => -1) : h)),
        end: s.end && { winner: seen(s.end.winner, me, 4), points: from(me, s.end.points) },
      },
    };
  },
  as: (_, seat, me) => seen(seat, me, 4),
  next(t) {
    if (!t.g.s.end || this.over(t)) return false;
    Object.assign(t, { total: added(t), round: t.round + 1, lead: t.g.s.end.winner });
    t.g = Game.deal(t.chance.int(2 ** 31), t.lead);
    return true;
  },
  over: (t) => !!t.g.s.end && (!t.long || Math.max(...added(t)) >= HOUSE.goal),
  check(r) {
    if (r?.do === 'no') return { do: 'no' };
    return r?.do === 'play' && Array.isArray(r.cards) && r.cards.length < 6 && r.cards.every((c: unknown) => whole(c, 0, 51) !== null) ? { do: 'play', cards: [...r.cards] } : null;
  },
};
