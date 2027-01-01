// Step by step, and always up. It is our own.
import { ballad, gameMusic } from '../../../shared/content/music';
import { sound } from './sound';

export const music = gameMusic({
  game: ballad(92,
    'Cmaj9 G4 B4 D5 E5 G5:4 | Am7 E5:3 C5 A4:4 | Dm7 A4 C5 D5 F5 A5:4 | G9 F5:3 D5 B4:4 | Em7 B4 D5 E5 G5 B5:4 | A7b9 G5:3 E5 C#5:4 | Dm7 D5:2 F5:2 A5:4 | Gsus G5:4 D5:4',
    'Fmaj7 A4:2 C5:2 E5:4 | Em7 G5:3 E5 B4:4 | Dm7 F5:2 A5:2 C5:4 | Cmaj9 E5:8 | Fmaj7 C5:2 E5:2 A5:4 | Em7 B4:2 E5:2 G5:4 | Dm7 A5:2 F5:2 D5:4 | G9 B4:4 D5:4', { steady: true }),
}, sound, 0.4);
