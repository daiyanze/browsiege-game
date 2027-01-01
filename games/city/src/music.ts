// In the streets, and while the popups come. Both are our own.
import { ballad, gameMusic } from '../../../shared/content/music';

export const newMusic = (sound: { muted: boolean }) => gameMusic({
  streets: ballad(78,
    'Bbmaj7 F5:3 D5 A4:4 | Gm7 .:2 Bb4:2 D5:2 F5:2 | Ebmaj7 G5:3 D5 Bb4:4 | F9 C5:4 A4:4 | Dm7 F5:3 C5 A4:4 | Gm7 Bb4:3 D5 G5:4 | Cm7 Eb5:2 D5:2 Bb4:4 | Fsus C5:8',
    'Gm7 D5:3 F5 Bb4:4 | C9 E5:3 G5 D5:4 | Fmaj7 A5:3 E5 C5:4 | Dm7 F5:8 | Ebmaj7 D5:2 G5:2 Bb4:4 | Dm7 C5:3 A4 F5:4 | Cm7 G5:3 Eb5 C5:4 | F9 A4:4 Eb5:4'),
  tide: ballad(88,
    'Gm7 G5:3 D5 Bb4:4 | Ebmaj7 .:2 G4:2 Bb4:2 D5:2 | Cm7 Eb5:3 G5 Bb4:4 | D7b9 C5:4 A4:4 | Gm7 D5:3 Bb4 F5:4 | Ebmaj7 G5:3 D5 Bb4:4 | Am7b5 C5:2 Eb5:2 G5:4 | D7b9 F#5:4 C5:4',
    'Cm7 C5:3 Eb5 G5:4 | Gm7 Bb4:3 D5 F5:4 | Cm7 Eb5:2 C5:2 Bb4:4 | Gm7 D5:8 | Ebmaj7 Bb4:2 D5:2 G5:4 | F9 A5:3 G5 Eb5:4 | Am7b5 G5:3 Eb5 C5:4 | D7b9 A4:4 F#5:4', { steady: true }),
}, sound, 0.4);
