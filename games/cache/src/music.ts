// One thing falls into place after the other. It is our own.
import { ballad, gameMusic } from '../../../shared/content/music';
import { sound } from './sound';

export const music = gameMusic({
  game: ballad(88,
    'Dmaj9 F#5:2 A5 F#5 D5:4 | Bm7 .:2 B4:2 D5:2 F#5:2 | Em7 G5:2 E5 D5 B4:4 | A9 .:2 C#5:2 E5:2 G5:2 | F#m7 A5:3 F#5 C#5:4 | Bm7 D5:2 B4:2 F#4:4 | Em7 G4:2 B4:2 E5:4 | Asus D5:4 A4:4',
    'Gmaj7 B4:2 D5:2 F#5:4 | F#m7 E5:3 C#5 A4:4 | Em7 B4:2 E5:2 G5:4 | Dmaj9 F#5:8 | Gmaj7 B5:3 G5 D5:4 | F#m7 A5:3 E5 C#5:4 | Em7 G5:2 D5:2 B4:4 | A9 E5:4 C#5:4'),
}, sound, 0.4);
