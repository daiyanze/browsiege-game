// A late table. It is our own.
import { ballad, gameMusic } from '../../../shared/content/music';
import { sound } from './sound';

export const music = gameMusic({
  game: ballad(80,
    'Ebmaj9 G5:3 F5 D5:4 | Cm7 .:2 Eb5:2 C5:2 G4:2 | Fm7 Ab4:2 C5:2 Eb5:4 | Bb9 D5:4 C5:2 Ab4:2 | Gm7 Bb4:3 D5 F5:4 | Cm7 G5:4 Eb5:4 | Fm7 C5:2 Ab4:2 G4:4 | Bbsus F4:8',
    'Abmaj7 C5:2 Eb5:2 G5:4 | Gm7 F5:3 D5 Bb4:4 | Fm7 Ab4:2 C5:2 F5:4 | Ebmaj9 G5:8 | Abmaj7 G5:3 Eb5 C5:4 | Gm7 D5:2 Bb4:2 F4:4 | Fm7 C5:2 Eb5:2 Ab5:4 | Bb9 F5:4 D5:4'),
}, sound, 0.4);
