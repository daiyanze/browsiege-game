import type { Rules } from '../kit';
import { freecell } from './freecell';
import { klondike } from './klondike';
import { peaks } from './peaks';
import { pyramid } from './pyramid';
import { spider } from './spider';

/** In the order of the first page. */
export const GAMES: Rules[] = [klondike, spider, freecell, peaks, pyramid];
