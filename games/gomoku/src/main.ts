// Everything on the page is made by shared/board/page.ts.
import { mod } from './mod';
import samples from 'mods:gomoku';
import '../../../shared/content/saving';
import { armOf, handOf } from '../../../shared/content/hands';
import { boardPage } from '../../../shared/board/page';
import { worth } from './coins';
import { game } from './game';
import { song } from './music';
import { look, show } from './look';
import { online } from './online';
import { SKINS, words } from './words';

boardPage({ song,
  game, online, words, look, worth, samples, mod, front: [1, 1, 1, 1, 1], skins: { ...SKINS, pick: show }, full: true, hand: (h) => [handOf(h), armOf(h)],
  // A plug that goes in.
  sounds: { lay: [['hiss', 2600, 900, 0.03, 0.35], ['sine', 340, 170, 0.06, 0.4], ['sine', 900, 900, 0.03, 0.08, 0.05]] },
});
