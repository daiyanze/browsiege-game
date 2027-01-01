// Two of a kind, and two of a kind. It is our own.
import { ballad, gameMusic } from '../../../shared/content/music';
import { sound } from './sound';

export const music = gameMusic({
  game: ballad(84,
    'Emaj7 G#4 G#4 B4 B4 D#5:4 | C#m7 E5 E5 B4 B4 G#4:4 | F#m7 A4 A4 C#5 C#5 E5:4 | B9 F#5:4 C#5:4 | G#m7 D#5 D#5 B4 B4 F#4:4 | C#m7 E5:3 C#5 G#5:4 | F#m7 A5 A5 E5 E5 C#5:4 | Bsus B4:8',
    'Amaj7 C#5:2 E5:2 G#5:4 | G#m7 F#5:3 D#5 B4:4 | F#m7 E5:2 C#5:2 A4:4 | Emaj7 B4:8 | Amaj7 G#5:3 E5 C#5:4 | G#m7 D#5:2 F#5:2 B5:4 | F#m7 A5:2 E5:2 C#5:4 | B9 D#5:4 F#5:4'),
}, sound, 0.4);
