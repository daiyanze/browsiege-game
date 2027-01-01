import { mod } from './mod';
import '../../../shared/content/saving';
import samples from 'mods:xiangqi';
import { armOf, handOf } from '../../../shared/content/hands';
import { boardPage } from '../../../shared/board/page';
import { WORTH } from './coins';
import { game } from './game';
import { song } from './music';
import { look, wear } from './look';
import { online } from './online';
import { A, B, C, K, N, P, R } from './rules';
import { SKINS, words } from './words';

boardPage({ song, game, online, words, look, worth: WORTH, samples, mod, front: [K, A, B, N, -R, -C, -P], skins: { ...SKINS, pick: wear }, full: true, hand: (h) => [handOf(h), armOf(h)] });
