// One against two: a little sly. It is our own.
import { ballad, gameMusic } from '../../../shared/content/music';
import { sound } from './sound';

export const music = gameMusic({
  game: ballad(76,
    'Cm7 Eb5:3 D5 C5:4 | F9 .:2 A4:2 C5:2 Eb5:2 | Bbmaj7 D5:4 F5:4 | Ebmaj7 G5:3 F5 D5:4 | Am7b5 C5:2 Eb5:2 G4:4 | D7b9 F#4:2 A4:2 C5:4 | Gm7 Bb4:4 D5:4 | Gm7 G4:8',
    'Ebmaj7 G5:2 D5:4 Bb4:2 | Dm7 F5:3 D5 A4:4 | Cm7 Eb5:2 G5:2 D5:4 | Bbmaj7 F5:8 | Ebmaj7 Bb4:2 D5:2 G5:4 | Dm7 A4:2 C5:2 F5:4 | Cm7 Eb5:3 C5 G4:4 | D7b9 A4:4 F#4:4'),
}, sound, 0.4);
