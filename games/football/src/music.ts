// A warm evening in the stadium. It is our own.
import { ballad, gameMusic } from '../../../shared/content/music';
import { sound } from './sound';

export const music = gameMusic({
  game: ballad(88,
    'G6 B4:3 D5 E5:4 | Em7 .:2 G5:2 E5:2 D5:2 | Cmaj7 E5:3 D5 B4:4 | D9 A4:4 C5:4 | G6 D5:3 E5 A5:4 | E7b9 G#5:4 F5:2 D5:2 | Am7 C5:2 E5:2 G5:4 | Dsus D5:4 A4:4',
    'Cmaj7 G5:3 E5 B4:4 | Bm7 D5:3 F#5 A5:4 | Am7 E5:2 C5:2 A4:4 | G6 B4:8 | Cmaj7 E5:2 G5:2 B5:4 | Bm7 A5:3 F#5 D5:4 | Am7 C5:3 E5 G5:4 | D9 F#5:4 E5:4'),
}, sound, 0.4);
