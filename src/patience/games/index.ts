import type { Rules } from '../kit';
import { canfield } from './canfield';
import { forty } from './forty';
import { baker, freecell } from './freecell';
import { golf } from './golf';
import { klondike } from './klondike';
import { peaks } from './peaks';
import { pyramid } from './pyramid';
import { scorpion } from './scorpion';
import { spider } from './spider';
import { yukon } from './yukon';

/** In the order of the first page. New ones go to the end: the deal of the day goes by the place in here. */
export const GAMES: Rules[] = [klondike, spider, freecell, peaks, pyramid, golf, yukon, scorpion, canfield, forty, baker];
