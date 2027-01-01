// Out in the open, with room to hear the steps of the others. It is our own.
import { ballad, gameMusic } from '../../../shared/content/music';

export const newMusic = (sound: { muted: boolean }) => gameMusic({
  game: ballad(82,
    'Am7 E5:6 C5:2 | Am7 A4:8 | Fmaj7 C5:3 E5 A5:4 | G6 B4:4 D5:4 | Am7 G5:4 E5:4 | Fmaj7 C5:2 A4:2 E4:4 | Dm7 F5:3 D5 A4:4 | Esus B4:8',
    'Dm7 A5:3 F5 D5:4 | Am7 E5:3 C5 A4:4 | Dm7 D5:2 F5:2 C5:4 | Am7 E5:8 | Fmaj7 A5:4 E5:4 | G6 D5:3 B4 G4:4 | Dm7 F5:2 E5:2 D5:4 | E7b9 G#4:4 B4:4', { steady: true }),
}, sound, 0.28);
