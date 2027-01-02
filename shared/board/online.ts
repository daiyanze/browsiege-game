// A board game for two on two devices. Each has the whole match and only the moves go over the line.
import { Rng } from '../engine';
import { CAST, type HeroId } from '../content/cast';
import type { MoveGame } from '../online';
import { one, whole } from '../online/check';
import { Match, type Act, type BoardGame, type MatchState, type Position } from './game';

export interface Opts { level: number; variant: string }
export type BoardOnline<P extends Position = Position> = MoveGame<Match<P>, Act, HeroId, Opts>;
/** For the src/online.ts of a game: `export const online = together(game)`. Who moves first is up to the dice. */
export function together<P extends Position>(game: BoardGame<P>): BoardOnline<P> {
  return {
    seats: [1, 2],
    pick: (raw) => one(raw, CAST) ?? 'badger',
    opts: (raw) => ({ level: whole(raw?.level, 0, game.expert ? 3 : 2) ?? 1, variant: one(raw?.variant, game.variants ?? ['']) ?? game.variants?.[0] ?? '' }),
    start(seed, picks, { variant }) { const first = new Rng(seed).int(2); return { game: new Match(game, variant), seats: picks.map((_, i) => (i + first) % 2) }; },
    mover: (m) => m.mover,
    move: (m, seat, a) => m.act(seat, a),
    bot: (m, seat) => (m.s.asked ? m.answer(seat as 0 | 1) : { do: 'move', m: game.think(m.p, 0, m.count, 0.2) }),
    save: (m) => m.s,
    load: (m, s: MatchState) => m.load(s),
    over: (m) => !!m.end,
    check(r) {
      if (r?.do === 'move') { const m = whole(r.m, 0, 2 ** 31); return m === null ? null : { do: 'move', m }; }
      const it = one(r?.do, ['give', 'back', 'draw', 'yes', 'no'] as const);
      return it && { do: it };
    },
  };
}
