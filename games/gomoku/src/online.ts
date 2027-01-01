// Five in a row for two in the same network.
import { together } from '../../../shared/board/online';
import { game } from './game';
export const online = together(game);
