// Mahjong with friends: up to four at the table. Everybody sees it from their own chair and knows only their own tiles.
import { Rng } from '../../../shared/engine';
import { FOUR, company, from, type TurnGame } from '../../../shared/online';
import { one, whole } from '../../../shared/online/check';
import { CAST, type HeroId } from '../../../shared/content/cast';
import { SKILLS, decide } from './bots';
import { Game, HOUSE, RULES_OF, seatFrom, sight, type Act, type Rule, type State } from './rules';

export interface Opts { level: number; rule: Rule; length: number; swaps: boolean }
export interface Table { g: Game; who: HeroId[]; level: number }
/** The state as one of them may know it, with themselves as seat 0. A tile that is not known is -1. */
export interface Sight { s: State; who: HeroId[] }

export const online: TurnGame<Table, Act, Sight, HeroId, Opts> = {
  seats: [1, 4],
  pick: (raw) => one(raw, CAST) ?? 'badger',
  opts: (raw) => ({ level: whole(raw?.level, 0, SKILLS.length - 1) ?? 1, rule: one(raw?.rule, RULES_OF) ?? 'gb', length: one(raw?.length, HOUSE.lengths) ?? HOUSE.lengths[0], swaps: raw?.swaps !== false }),
  start(seed, picks, { level, rule, length, swaps }) { const seats = FOUR.slice(0, picks.length); return { game: { g: Game.start(seed, rule, length, swaps), who: company(picks, seats, 4, CAST, new Rng(seed)), level }, seats }; },
  turn: ({ g }) => g.turns(),
  act: ({ g }, seat, a) => g.act(seat, a),
  bot: ({ g, level }, p) => decide(sight(g, p), SKILLS[level], (g.s.seed ^ (g.s.hand * 65537 + g.s.told * 7919 + p)) | 0),
  view: ({ g, who }, me) => ({ who: from(me, who), s: sight(g, me) }),
  as: (_, seat, me) => seatFrom(seat, me),
  next: ({ g }) => g.deal(),
  over: ({ g }) => g.s.phase === 'over',
  check(r) {
    const k = whole(r?.k, 0, 33);
    switch (r?.do) {
      case 'swap': return Array.isArray(r.tiles) && r.tiles.length === HOUSE.sc.swap && r.tiles.every((c: unknown) => whole(c, 0, 107) !== null) ? { do: 'swap', tiles: [...r.tiles] } : null;
      case 'void': { const suit = whole(r.suit, 0, 2); return suit === null ? null : { do: 'void', suit }; }
      case 'drop': { const tile = whole(r.tile, 0, 135); return tile === null ? null : { do: 'drop', tile }; }
      case 'kong': case 'chow': return k === null ? null : { do: r.do, k };
      case 'win': case 'pung': case 'pass': return { do: r.do };
    }
    return null;
  },
  // What the others may know of it is in the state. A kong in the hand and a win that was let go by are nobody's business.
  hush: (a) => (a.do === 'drop' || a.do === 'win' ? a : { do: 'pass' }),
  quiet: ({ g }) => g.s.quiet,
};
