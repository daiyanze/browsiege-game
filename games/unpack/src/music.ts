// Careful steps. It is our own.
import { ballad, gameMusic } from '../../../shared/content/music';

export const newMusic = (sound: { muted: boolean }) => gameMusic({
  game: ballad(72,
    'Fm7 C5:6 Ab4:2 | Fm7 Eb5:4 C5:4 | Dbmaj7 F5:3 C5 Ab4:4 | Eb6 G4:4 Bb4:4 | Fm7 Ab5:4 Eb5:4 | Dbmaj7 F4:2 Ab4:2 C5:4 | Bbm7 Db5:3 F5 Ab5:4 | Csus F5:4 C5:4',
    'Bbm7 F5:4 Db5:4 | Fm7 C5:4 Ab4:4 | Bbm7 Db5:2 Ab4:2 F5:4 | Fm7 Eb5:8 | Dbmaj7 C5:3 F5 Ab5:4 | Eb6 G5:3 F5 C5:4 | Gm7b5 Bb4:4 F5:4 | C7b9 E5:4 Bb4:4', { steady: true }),
}, sound, 0.28);
