// A map that gets wider, day after day. It is our own.
import { ballad, gameMusic } from '../../../shared/content/music';
import { sound } from './sound';

export const music = gameMusic({
  game: ballad(70,
    'Dm7 D5:4 A4:4 | Bbmaj7 F5:3 D5 A4:4 | Fmaj7 C5:3 E5 A5:4 | C6 G5:4 E5:4 | Dm7 F5:3 E5 D5:4 | Bbmaj7 D5:2 F5:2 A5:4 | Gm7 Bb4:3 D5 F5:4 | Asus D5:4 A4:4',
    'Fmaj7 A5:4 E5:4 | C6 G5:3 E5 D5:4 | Gm7 D5:2 F5:2 Bb4:4 | Dm7 A4:8 | Bbmaj7 D5:3 F5 A5:4 | Fmaj7 C5:3 A4 E5:4 | Em7b5 G5:3 E5 Bb4:4 | A7b9 C#5:4 E5:4'),
}, sound, 0.4);
