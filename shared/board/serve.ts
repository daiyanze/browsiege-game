// The other end of thinker.ts, in a worker of its own. shared/board/build.mjs puts a game's rules and this into one text.
import { replay, type BoardGame } from './game';
export interface Question { id: number; variant: string; log: number[]; level: number; seed: number }
export function serve(game: BoardGame): void {
  const here = self as unknown as { onmessage: ((e: MessageEvent<Question>) => void) | null; postMessage(m: { id: number; m: number }): void };
  here.onmessage = ({ data: q }) => here.postMessage({ id: q.id, m: game.think(replay(game, q.variant, q.log), q.level, q.seed, 1) });
}
