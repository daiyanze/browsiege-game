// The ball goes its own way. It is our own.
import { ballad, gameMusic } from '../../../shared/content/music';
import { sound } from './sound';

export const music = gameMusic({
  game: ballad(90,
    'Fmaj9 A4 C5 E5 G5 E5:4 | D7b9 F#5:3 Eb5 C5:4 | Gm7 Bb4 D5 F5 D5 Bb4:4 | C9 .:2 D5:2 G5:2 E5:2 | Am7 E5 G5 E5 C5 A4:4 | Dm7 F5:3 C5 A4:4 | Gm7 D5 F5 D5 Bb4 G4:4 | Csus F4:4 C5:4',
    'Bbmaj7 D5:3 A5 F5:4 | Bbm6 Db5:3 G5 F5:4 | Am7 E5:3 G5 C5:4 | D9 F#5:3 E5 C5:4 | Gm7 Bb4:2 D5:2 F5:4 | C9 E5:2 G5:2 D5:4 | Fmaj9 C5:3 A4 E5:4 | C9 G4:4 Bb4:4'),
}, sound, 0.4);
