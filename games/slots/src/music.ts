// It might be the next one. It is our own.
import { ballad, gameMusic } from '../../../shared/content/music';
import { sound } from './sound';

export const music = gameMusic({
  game: ballad(86,
    'C6 E5 G5 A5 G5 E5:4 | A7b9 C#5:3 E5 G5:4 | Dm7 F5 A5 F5 D5 C5:4 | G9 B4:3 D5 F5:4 | Em7 G5:3 D5 B4:4 | A7b9 E5:3 C#5 G4:4 | Dm7 A4:2 D5:2 F5:4 | Gsus C5:4 D5:4',
    'Fmaj7 A5:3 E5 C5:4 | Fm6 Ab5:3 D5 C5:4 | Em7 G5:3 B4 D5:4 | A9 E5:3 C#5 B4:4 | Dm7 D5:2 F5:2 A5:4 | G9 A5:2 F5:2 D5:4 | C6 E5:3 D5 A4:4 | G9 B4:4 F5:4'),
}, sound, 0.4);
