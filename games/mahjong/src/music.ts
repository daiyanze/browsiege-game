// An afternoon with the neighbours. It is our own.
import { ballad, gameMusic } from '../../../shared/content/music';
import { sound } from './sound';

export const music = gameMusic({
  game: ballad(76,
    'G6 D5:3 E5 G5:4 | Em7 .:2 B4:2 D5:2 E5:2 | Am7 G5:3 E5 C5:4 | D9 A4:4 E5:4 | Bm7 D5:3 B4 A4:4 | Em7 G4:2 B4:2 E5:4 | Am7 E5:2 D5:2 C5:4 | Dsus D5:8',
    'Cmaj7 E5:3 G5 B5:4 | Bm7 A5:3 F#5 D5:4 | Am7 E5:2 G5:2 C5:4 | G6 B4:8 | Cmaj7 G5:2 E5:2 D5:4 | G6 B4:2 D5:2 A5:4 | Am7 G5:3 E5 A4:4 | D9 A4:4 F#5:4'),
}, sound, 0.4);
