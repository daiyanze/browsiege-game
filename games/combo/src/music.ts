// Together against a big one. It is our own.
import { ballad, gameMusic } from '../../../shared/content/music';

export const newMusic = (sound: { muted: boolean }) => gameMusic({
  game: ballad(86,
    'Bm7 F#5:3 D5 B4:4 | Gmaj7 .:2 D5:2 B4:2 F#4:2 | Em7 G4:3 B4 E5:4 | F#sus C#5:4 B4:4 | Bm7 D5:3 F#5 A5:4 | Gmaj7 F#5:3 D5 B4:4 | Em7 E5:2 G5:2 D5:4 | F#7b9 E5:4 C#5:4',
    'Gmaj7 B4:2 D5:2 F#5:4 | A6 E5:3 C#5 A4:4 | Bm7 D5:2 F#5:2 B5:4 | Bm7 A5:8 | Gmaj7 G5:3 D5 B4:4 | A6 C#5:2 E5:2 A5:4 | Em7 G5:3 E5 B4:4 | F#7b9 C#5:4 A#4:4', { steady: true }),
}, sound, 0.4);
