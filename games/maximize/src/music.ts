// Who is out first. It is our own.
import { ballad, gameMusic } from '../../../shared/content/music';
import { sound } from './sound';

export const music = gameMusic({
  game: ballad(82,
    'Dbmaj7 F5:3 Ab5 C5:4 | Bbm7 .:2 Db5:2 F5:2 Ab5:2 | Ebm7 Gb5:3 F5 Db5:4 | Ab9 C5:4 Bb4:4 | Fm7 Eb5:3 C5 Ab4:4 | Bbm7 F5:3 Db5 Bb4:4 | Ebm7 Gb4:2 Bb4:2 Db5:4 | Absus Eb5:4 Db5:4',
    'Gbmaj7 Bb4:2 Db5:2 F5:4 | Fm7 Ab5:3 Eb5 C5:4 | Ebm7 Db5:2 Bb4:2 Gb4:4 | Dbmaj7 Ab4:8 | Gbmaj7 F5:3 Db5 Bb4:4 | Fm7 C5:2 Eb5:2 Ab5:4 | Ebm7 Gb5:2 Eb5:2 Bb4:4 | Ab9 C5:4 Eb5:4'),
}, sound, 0.4);
