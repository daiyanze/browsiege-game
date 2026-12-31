// Unlike with friends: up to four at the table. Everybody sees it from their own chair and knows only their own cards.
import { Rng } from '../../../shared/engine';
import { FOUR, company, from, seen, type TurnGame } from '../../../shared/online';
import { one, whole } from '../../../shared/online/check';
import { CAST, type HeroId } from '../../../shared/content/cast';
import { SKILLS, decide } from './bots';
import { Game, HOUSE, view, type Act, type Card, type State } from './rules';

export interface Opts { level: number; limit: number }
export interface Table { g: Game; who: HeroId[]; level: number }
/** The state as one of them may know it, with themselves as seat 0. A card that is not known is -1. */
export interface Sight { s: State; who: HeroId[] }
const hidden = (cards: readonly Card[]): Card[] => cards.map(() => -1);

export const online: TurnGame<Table, Act, Sight, HeroId, Opts> = {
  seats: [1, 4],
  pick: (raw) => one(raw, CAST) ?? 'badger',
  opts: (raw) => ({ level: whole(raw?.level, 0, SKILLS.length - 1) ?? 1, limit: one(raw?.limit, HOUSE.limits) ?? HOUSE.limits[0] }),
  start(seed, picks, { level, limit }) { const seats = FOUR.slice(0, picks.length); return { game: { g: Game.start(seed, limit), who: company(picks, seats, 4, CAST, new Rng(seed)), level }, seats }; },
  turn({ g: { s } }) { return s.phase === 'pass' ? [0, 1, 2, 3].filter((p) => !s.given[p]) : s.phase === 'play' ? [s.ask] : []; },
  act: ({ g }, seat, a) => g.act(seat, a),
  bot: ({ g, level }, p) => decide(view(g, p), SKILLS[level], (g.s.seed ^ (g.s.round * 65537 + g.s.tricks.length * 7919 + g.s.trick.length * 131 + p)) | 0),
  view({ g: { s }, who }, me) {
    const at = (p: number) => seen(p, me, 4);
    return {
      who: from(me, who),
      s: {
        ...s, seed: 0, ask: at(s.ask),
        hands: from(me, s.hands).map((h, i) => (i ? hidden(h) : h)),
        given: from(me, s.given).map((c, i) => (i && c ? hidden(c) : c)), got: from(me, s.got).map((c, i) => (i ? hidden(c) : c)),
        trick: s.trick.map((x) => ({ ...x, seat: at(x.seat) })), tricks: s.tricks.map((t) => ({ plays: t.plays.map((x) => ({ ...x, seat: at(x.seat) })), winner: at(t.winner) })),
        rounds: s.rounds.map((r) => ({ took: from(me, r.took), points: from(me, r.points), viral: at(r.viral) })), total: from(me, s.total),
      },
    };
  },
  as: (_, seat, me) => seen(seat, me, 4),
  next: ({ g }) => g.deal(),
  over: ({ g }) => g.s.phase === 'over',
  check(r) {
    if (r?.do === 'play') { const card = whole(r.card, 0, 51); return card === null ? null : { do: 'play', card }; }
    return r?.do === 'pass' && Array.isArray(r.cards) && r.cards.length === HOUSE.pass && r.cards.every((c: unknown) => whole(c, 0, 51) !== null) ? { do: 'pass', cards: [...r.cards] } : null;
  },
  hush: (a) => (a.do === 'pass' ? { do: 'pass', cards: hidden(a.cards) } : a),
};
