// On to the right. It is our own.
import { ballad, gameMusic } from '../../../shared/content/music';

export const newMusic = (sound: { muted: boolean }) => gameMusic({
  game: ballad(90,
    'Gm7 D5:3 F5 G5:4 | C9 E5:3 D5 Bb4:4 | Gm7 .:2 Bb4:2 D5:2 F5:2 | C9 E5:4 G4:4 | Fmaj7 A5:3 E5 C5:4 | Dm7 F5:3 D5 A4:4 | Ebmaj7 G5:2 D5:2 Bb4:4 | D7b9 C5:4 F#4:4',
    'Cm7 Eb5:3 G5 Bb4:4 | F9 A4:3 C5 Eb5:4 | Bbmaj7 D5:3 F5 A5:4 | Ebmaj7 G5:8 | Cm7 G4:2 C5:2 Eb5:4 | F9 G5:3 Eb5 C5:4 | Am7b5 C5:2 Eb5:2 G5:4 | D7b9 F#5:4 A4:4', { steady: true }),
}, sound, 0.4);
