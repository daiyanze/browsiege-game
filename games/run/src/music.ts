// All the way down. It is our own.
import { ballad, gameMusic } from '../../../shared/content/music';
import { sound } from './sound';

export const music = gameMusic({
  game: ballad(92,
    'Ebm7 Bb4:3 Db5 Eb5:4 | Ab9 C5:3 Eb5 Gb5:4 | Dbmaj7 F5:3 C5 Ab4:4 | Gbmaj7 Bb4:2 Db5:2 F5:4 | Ebm7 Gb5:3 Eb5 Bb4:4 | Ab9 Bb4:2 C5:2 Gb5:4 | Dbmaj7 Ab5:3 F5 C5:4 | Bb7b9 D5:4 F5:4',
    'Gbmaj7 F5:3 Db5 Bb4:4 | Fm7 Ab4:2 C5:2 Eb5:4 | Ebm7 Gb5:2 Db5:2 Bb4:4 | Dbmaj7 F5:8 | Gbmaj7 Db5:2 F5:2 Bb4:4 | Fm7 Eb5:3 C5 Ab5:4 | Cm7b5 Gb5:2 Eb5:2 Bb4:4 | Bb7b9 F5:4 D5:4', { steady: true }),
}, sound, 0.4);
