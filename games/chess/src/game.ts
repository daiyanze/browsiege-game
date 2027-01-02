// Chess as the board games' shared parts want it: see shared/board/game.ts. There a cell counts from the top left, here from a1.
import type { BoardGame, End, Position } from '../../../shared/board/game';
import { SKILLS, decide, lead } from './bots';
import { Game, from, to } from './rules';

/** The same both ways. */
const turned = (s: number): number => s ^ 56;

export class Chess implements Position {
  readonly g = Game.start();
  get turn() { return this.g.turn; }
  get log(): readonly number[] { return this.g.s.moves; }
  get end(): End | null { const e = this.g.s.end; return e && { winner: e.won, why: e.why }; }
  moves(): number[] { return this.g.moves(); }
  play(m: number): void { this.g.act(this.g.turn, m); }
  at(cell: number): number { return this.g.board.at[turned(cell)]; }
  checked(): number { return this.g.checked ? turned(this.g.board.kings[this.g.turn]) : -1; }
  set(cell: number, code: number): boolean { return this.g.put(turned(cell), code); }
}
export const game: BoardGame<Chess> = {
  id: 'chess', cols: 8, rows: 8, expert: true,
  start: () => new Chess(),
  from: (m) => turned(from(m)), to: (m) => turned(to(m)),
  think(p, level, seed, share) { const k = SKILLS[level]; return decide(p.g, { ...k, nodes: Math.max(1500, k.nodes * share) }, seed); },
  ahead: (p, side) => lead(p.g) * (side ? -1 : 1),
};
