// Nobody wants the queen. It is our own.
import { ballad, gameMusic } from '../../../shared/content/music';
import { sound } from './sound';

export const music = gameMusic({
  game: ballad(72,
    'Amaj7 C#5:3 E5 G#5:4 | F#m7 .:2 A4:2 C#5:2 E5:2 | Bm7 D5:3 C#5 B4:4 | E9 G#4:4 B4:4 | C#m7 E5:3 B4 G#4:4 | F#m7 A4:2 C#5:2 F#5:4 | Bm7 D5:2 F#5:2 A5:4 | Esus E5:4 B4:4',
    'Dmaj7 F#5:4 A5:4 | C#m7 G#5:3 E5 C#5:4 | Bm7 D5:2 F#5:2 B4:4 | Amaj7 E5:8 | Dmaj7 A4:2 C#5:2 F#5:4 | C#m7 E5:2 C#5:2 G#4:4 | Bm7 B4:2 D5:2 A5:4 | E9 G#5:4 F#5:4'),
}, sound, 0.4);
