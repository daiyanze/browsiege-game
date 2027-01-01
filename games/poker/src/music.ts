// Nobody shows anything. It is our own.
import { ballad, gameMusic } from '../../../shared/content/music';
import { sound } from './sound';

export const music = gameMusic({
  game: ballad(70,
    'Bbm7 F5:3 Db5 Ab4:4 | Eb9 .:2 G4:2 Bb4:2 Db5:2 | Abmaj7 C5:3 Eb5 G5:4 | Dbmaj7 F5:4 C5:4 | Gm7b5 Db5:3 Bb4 F4:4 | C7b9 E5:3 G4 Bb4:4 | Fm7 Ab4:3 C5 Eb5:4 | Fm7 F5:8',
    'Dbmaj7 Ab4:2 C5:2 F5:4 | Cm7 Eb5:3 G5 Bb4:4 | Bbm7 Db5:2 F5:2 Ab5:4 | Abmaj7 G5:8 | Dbmaj7 F5:3 C5 Ab4:4 | Cm7 G4:2 Bb4:2 Eb5:4 | Gm7b5 F5:2 Db5:2 Bb4:4 | C7b9 G4:4 E5:4'),
}, sound, 0.4);
