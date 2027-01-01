// The line holds. It is our own.
import { ballad, gameMusic } from '../../../shared/content/music';

export const newMusic = (sound: { muted: boolean }) => gameMusic({
  game: ballad(80,
    'Cm7 G4:3 C5 Eb5:4 | Abmaj7 G5:3 Eb5 C5:4 | Bb6 D5:3 F5 G5:4 | Gm7 F5:4 D5:4 | Cm7 Eb5:3 D5 C5:4 | Abmaj7 C5:3 Eb5 Ab5:4 | Fm7 Ab4:2 C5:2 Eb5:4 | G7b9 D5:4 B4:4',
    'Abmaj7 Eb5:4 C5:4 | Bb6 D5:4 F5:4 | Cm7 G5:3 Eb5 Bb4:4 | Cm7 C5:8 | Fm7 C5:2 Eb5:2 Ab5:4 | Gm7 F5:2 D5:2 Bb4:4 | Dm7b5 F5:3 D5 Ab4:4 | G7b9 F5:4 B4:4', { steady: true }),
}, sound, 0.4);
