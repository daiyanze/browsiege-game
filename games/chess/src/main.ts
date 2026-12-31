// The page: everything but the rules, the pictures and the words is the same in all board games, see shared/board/page.ts.
import { mod } from './mod';
import '../../../shared/content/saving';
import samples from 'mods:chess';
import { boardPage } from '../../../shared/board/page';
import { worth } from './coins';
import { game } from './game';
import { look, ready } from './look';
import { online } from './online';
import { WORDS } from './words';

void ready.then(() => boardPage({ game, online, words: WORDS, look, samples, mod, worth, front: [4, 2, 3, 5, 6, -6, -5, -3, -2, -4] }));
