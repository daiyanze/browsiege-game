// Smoke-free, and nearly empty. It is our own.
import { ballad, gameMusic } from '../../../shared/content/music';
import { sound } from './sound';

export const music = gameMusic({
  game: ballad(72,
    'Cm7 Bb4:3 G4 C5:4 | Cm7 .:2 Eb5:2 D5:2 C5:2 | Fm7 Ab4:3 C5 Eb5:4 | Cm7 G5:4 Eb5:4 | Abmaj7 C5:3 G5 Eb5:4 | G7b9 F5:3 D5 B4:4 | Cm7 C5:3 Eb5 G4:4 | G7b9 B4:4 D5:4',
    'Fm7 C5:3 Ab4 Eb5:4 | Bb9 D5:3 F5 C5:4 | Ebmaj7 G5:3 D5 Bb4:4 | Abmaj7 C5:8 | Dm7b5 F5:3 D5 Ab4:4 | G7b9 B4:3 D5 F5:4 | Cm7 Eb5:2 C5:2 G4:4 | G7b9 D5:4 B4:4'),
}, sound, 0.4);
