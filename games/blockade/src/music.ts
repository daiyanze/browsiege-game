// Long swells. It is our own.
import { ballad, gameMusic } from '../../../shared/content/music';
import { sound } from './sound';

export const music = gameMusic({
  game: ballad(70,
    'Em7 B4:6 D5:2 | Cmaj7 E5:4 G4:4 | Gmaj7 D5:6 B4:2 | D6 A4:8 | Em7 G5:4 F#5:2 E5:2 | Cmaj7 B4:4 E5:4 | Am7 C5:3 B4 A4:4 | Bsus E5:4 B4:4',
    'Cmaj7 G5:6 E5:2 | D6 F#5:4 D5:4 | Em7 B4:2 E5:2 G5:4 | Bm7 F#5:8 | Cmaj7 E5:3 D5 B4:4 | D6 A4:2 D5:2 F#5:4 | Am7 E5:4 C5:4 | B9 D#5:4 F#4:4'),
}, sound, 0.4);
