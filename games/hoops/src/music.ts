// After school, until the lights go out. It is our own.
import { ballad, gameMusic } from '../../../shared/content/music';
import { sound } from './sound';

export const music = gameMusic({
  game: ballad(94,
    'Bbmaj9 D5:2 F5 D5 C5:4 | Gm7 .:2 Bb4:2 D5:2 F5:2 | Cm7 G5:2 Eb5 C5 Bb4:4 | F9 A4:4 C5:4 | Dm7 F5:2 A5 F5 D5:4 | G7b9 F5:3 D5 B4:4 | Cm7 Eb5:2 G5:2 Bb4:4 | Fsus Bb4:4 F4:4',
    'Ebmaj7 G5:3 F5 D5:4 | Dm7 F5:3 D5 A4:4 | Cm7 Eb5:3 D5 C5:4 | Bbmaj9 D5:8 | Ebmaj7 Bb4:2 D5:2 G5:4 | Dm7 A5:3 F5 C5:4 | Cm7 G4:2 Bb4:2 Eb5:4 | F9 G5:4 C5:4', { steady: true }),
}, sound, 0.4);
