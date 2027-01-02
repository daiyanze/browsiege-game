// Chinese chess for the shared page in shared/board/, and for the worker in which the computer thinks.
import type { BoardGame } from '../../../shared/board/game';
import { COLS, Game, ROWS, fromOf, toOf } from './rules';
import { ahead, think } from './search';

export const game: BoardGame<Game> = { id: 'xiangqi', cols: COLS, rows: ROWS, expert: true, start: () => new Game(), from: fromOf, to: toOf, think, ahead };
