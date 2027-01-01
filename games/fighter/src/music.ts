// Two in a ring, both relaxed. It is our own.
import { ballad, gameMusic } from '../../../shared/content/music';

export const newMusic = (sound: { muted: boolean }) => gameMusic({
  game: ballad(94,
    'Dm7 A4:2 D5 F5 A5:4 | G9 .:2 F5:2 D5:2 B4:2 | Dm7 C5:2 D5 F5 C5:4 | G9 B4:4 A4:4 | Bbmaj7 D5:3 F5 A5:4 | A7b9 G5:3 E5 C#5:4 | Dm7 F5:2 D5:2 A4:4 | Dm7 D5:8',
    'Gm7 Bb4:3 D5 F5:4 | Dm7 A5:3 F5 D5:4 | Gm7 F5:2 D5:2 Bb4:4 | Dm7 A4:8 | Bbmaj7 D5:2 F5:2 A5:4 | C9 G5:3 E5 C5:4 | Em7b5 Bb4:2 D5:2 G5:4 | A7b9 E5:4 C#5:4', { steady: true }),
}, sound, 0.4);
