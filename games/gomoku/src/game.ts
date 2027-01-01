// The game as the board page, the worker and the tests see it. No page in here.
import type { BoardGame } from '../../../shared/board/game';
import { ahead, decide } from './bots';
import { RULESETS, SIZE, type Ruleset } from './data';
import { Rows } from './rules';

export const game: BoardGame<Rows> = {
  id: 'gomoku', cols: SIZE, rows: SIZE, variants: RULESETS,
  start: (variant) => new Rows(variant === 'renju' ? 'renju' : 'free'),
  from: () => -1, to: (m) => m,
  think: decide, ahead,
};
