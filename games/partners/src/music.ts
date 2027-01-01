// Somebody at this table is on your side. It is our own.
import { ballad, gameMusic } from '../../../shared/content/music';
import { sound } from './sound';

export const music = gameMusic({
  game: ballad(74,
    'Gmaj9 B4:3 D5 F#5:4 | Bm7 .:2 A5:2 F#5:2 D5:2 | Cmaj7 E5:3 G5 B4:4 | Am7 C5:4 E5:4 | Gmaj9 A5:3 F#5 D5:4 | Em7 B4:2 D5:2 G5:4 | Am7 E5:3 C5 A4:4 | Dsus G4:8',
    'Em7 G5:3 E5 B4:4 | A9 C#5:3 E5 G5:4 | Dmaj7 F#5:3 D5 A4:4 | Dmaj7 C#5:8 | Cmaj7 B4:2 E5:2 G5:4 | Bm7 F#5:3 D5 B4:4 | Am7 C5:2 E5:2 G5:4 | D9 E5:4 A4:4'),
}, sound, 0.4);
