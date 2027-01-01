// Everybody at once, and still no hurry. It is our own.
import { ballad, gameMusic } from '../../../shared/content/music';
import { sound } from './sound';

export const music = gameMusic({
  game: ballad(90,
    'Fm7 C5:3 Eb5 F5:4 | Dbmaj7 .:2 Ab4:2 C5:2 F5:2 | Ab6 Eb5:3 C5 Ab4:4 | Eb9 .:2 G4:2 Bb4:2 Db5:2 | Fm7 Ab5:3 F5 Eb5:4 | Dbmaj7 C5:4 Ab4:4 | Gm7b5 Bb4:2 Db5:2 F5:4 | C7b9 E5:4 G4:4',
    'Bbm7 F5:3 Db5 Bb4:4 | Fm7 C5:3 Ab4 F4:4 | Bbm7 Db5:2 F5:2 Ab5:4 | Fm7 C5:8 | Dbmaj7 F5:3 Ab5 C5:4 | Eb9 G5:3 F5 Db5:4 | Gm7b5 Bb4:2 Db5:2 F5:4 | C7b9 E5:2 G5:2 C5:4', { steady: true }),
}, sound, 0.4);
