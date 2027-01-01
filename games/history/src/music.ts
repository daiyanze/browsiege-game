// Old things in the grass. It is our own.
import { ballad, gameMusic } from '../../../shared/content/music';
import { sound } from './sound';

export const music = gameMusic({
  game: ballad(74,
    'Em7 E5:3 G5 B5:4 | A6 .:2 E5:2 C#5:2 F#5:2 | Em7 D5:3 B4 G4:4 | A6 B4:4 C#5:4 | Gmaj7 D5:3 F#5 B5:4 | D6 A5:3 F#5 D5:4 | Cmaj7 E5:2 G5:2 B4:4 | Bsus F#5:4 E5:4',
    'Cmaj7 B4:2 E5:2 G5:4 | G6 D5:3 B4 A4:4 | Cmaj7 G5:2 E5:2 B4:4 | G6 D5:8 | Am7 C5:3 E5 G5:4 | Em7 B4:3 D5 G5:4 | F#m7b5 A4:2 C5:2 E5:4 | B7b9 D#5:4 F#5:4'),
}, sound, 0.4);
