// Fight the Landlord with friends: up to three at the table. Everybody sees it from their own chair and knows only their own cards.
import { Rng } from '../../../shared/engine';
import { company, from, seen, type TurnGame } from '../../../shared/online';
import { one, whole } from '../../../shared/online/check';
import { CAST, type HeroId } from '../../../shared/content/cast';
import { SKILLS, decide } from './bots';
import { Game, HOUSE, SEATS, view, type Act, type State } from './rules';

export interface Opts { level: number }
export interface Table { g: Game; who: HeroId[]; level: number; chance: Rng }
/** As one of them may know it, with themselves as seat 0. A card that is not known is -1. */
export interface Sight { s: State; who: HeroId[] }

export const online: TurnGame<Table, Act, Sight, HeroId, Opts> = {
  seats: [1, 3],
  pick: (raw) => one(raw, CAST) ?? 'badger',
  opts: (raw) => ({ level: whole(raw?.level, 0, SKILLS.length - 1) ?? 1 }),
  start(seed, picks, { level }) {
    const seats = SEATS.slice(0, picks.length), chance = new Rng(seed);
    return { game: { g: Game.deal(chance.int(2 ** 31)), who: company(picks, seats, 3, CAST, chance), level, chance }, seats };
  },
  turn: ({ g: { s } }) => (s.end ? [] : [s.ask]),
  act: ({ g }, seat, a) => g.act(seat, a),
  bot: ({ g, level }, p) => decide(view(g, p), SKILLS[level], (g.s.seed ^ (g.s.log.length * 7919 + p)) | 0),
  view({ g: { s }, who }, me) {
    const at = (p: number) => seen(p, me, 3), turned = <T extends { seat: number }>(x: T): T => ({ ...x, seat: at(x.seat) });
    return {
      who: from(me, who),
      s: {
        ...s, seed: 0, ask: at(s.ask), first: at(s.first), admin: at(s.admin), bids: from(me, s.bids), laid: from(me, s.laid),
        kitty: s.phase === 'bid' ? s.kitty.map(() => -1) : s.kitty, hands: from(me, s.hands).map((h, i) => (i && !s.end ? h.map(() => -1) : h)),
        top: s.top && turned(s.top), log: s.log.map(turned), end: s.end && { ...s.end, winner: at(s.end.winner), points: from(me, s.end.points) },
      },
    };
  },
  as: (_, seat, me) => seen(seat, me, 3),
  next(t) {
    if (!t.g.s.end) return false;
    t.g = Game.deal(t.chance.int(2 ** 31), (t.g.s.first + 1) % 3);
    return true;
  },
  // One hand after the other, as long as they like.
  over: () => false,
  check(r) {
    if (r?.do === 'no') return { do: 'no' };
    if (r?.do === 'bid') { const n = whole(r.n, 1, HOUSE.most); return n === null ? null : { do: 'bid', n }; }
    return r?.do === 'play' && Array.isArray(r.cards) && r.cards.length > 0 && r.cards.length < 21 && r.cards.every((c: unknown) => whole(c, 0, 53) !== null) ? { do: 'play', cards: [...r.cards] } : null;
  },
};
