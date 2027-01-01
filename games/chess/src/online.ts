// Chess with a friend: each device has the whole game and only the moves go over the line.
import { together } from '../../../shared/board/online';
import { game } from './game';
export const online = together(game);
