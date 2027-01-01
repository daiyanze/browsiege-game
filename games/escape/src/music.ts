// Nobody near. For now. It is our own.
import { ballad, gameMusic } from '../../../shared/content/music';
import { sound } from './sound';

export const music = gameMusic({
  game: ballad(68,
    'C#m7 G#4:6 B4:2 | Amaj7 C#5:4 E5:4 | F#m7 A4:3 C#5 E5:4 | G#sus C#5:4 G#4:4 | C#m7 E5:4 B4:4 | Amaj7 G#4:3 C#5 E5:4 | D#m7b5 F#5:4 C#5:4 | G#7b9 C5:4 D#5:4',
    'F#m7 C#5:3 A4 F#4:4 | C#m7 E5:3 C#5 G#4:4 | F#m7 A4:2 C#5:2 E5:4 | C#m7 B4:8 | Amaj7 E5:4 C#5:4 | B6 D#5:4 F#5:4 | D#m7b5 A4:2 C#5:2 F#5:4 | G#7b9 F#5:4 C5:4', { steady: true }),
}, sound, 0.28);
