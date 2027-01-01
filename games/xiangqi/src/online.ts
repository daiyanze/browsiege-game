// With a friend: see shared/board/online.ts.
import { together } from '../../../shared/board/online';
import { game } from './game';
export const online = together(game);
