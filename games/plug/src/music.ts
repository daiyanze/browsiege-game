// Three roads, five friends. It is our own.
import { ballad, gameMusic } from '../../../shared/content/music';
import { sound } from './sound';

export const music = gameMusic({
  game: ballad(84,
    'F#m7 C#5:3 E5 A5:4 | Dmaj7 F#5:3 C#5 A4:4 | Bm7 D5:3 F#5 A5:4 | C#m7 G#5:4 E5:4 | F#m7 E5:3 C#5 A4:4 | Dmaj7 A4:2 D5:2 F#5:4 | E6 B4:3 C#5 G#5:4 | C#sus F#5:4 C#5:4',
    'Dmaj7 A5:3 F#5 D5:4 | E6 G#5:3 E5 B4:4 | F#m7 A4:2 C#5:2 F#5:4 | F#m7 E5:8 | Bm7 D5:3 F#5 B4:4 | C#m7 E5:3 G#5 C#5:4 | G#m7b5 D5:2 F#5:2 B4:4 | C#7b9 F5:4 B4:4', { steady: true }),
}, sound, 0.4);
