// The other end of thinker.ts, in a worker of its own. shared/board/build.mjs puts a game's rules and this into one text.
import { thinksFor } from '../engine';
import { answer, type BoardGame, type Question } from './game';
export const serve = (game: BoardGame): void => thinksFor((q: Question) => answer(game, q, 1));
