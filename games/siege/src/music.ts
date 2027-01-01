// Slow while one builds, and the same tune with a steady beat while they come. It is our own.
import { gameMusic, slow } from '../../../shared/content/music';

const tune = (bpm: number, steady = false) => slow({
  bpm, steady,
  chords: { Gm: ['G2', 'D3', 'F3+Bb3+D4+A4'], Eb: ['Eb2', 'Bb2', 'G3+Bb3+D4'], Cm: ['C3', 'G2', 'Eb3+G3+Bb3+D4'], F: ['F2', 'C3', 'Eb3+A3+D4'], Bb: ['Bb2', 'F2', 'D3+A3+C4'] },
  verse: [['Gm', 'Eb', 'Cm', 'F', 'Gm', 'Eb', 'F', 'Bb'], 'D5:4 Bb4:4 | .:2 G4:2 Bb4:2 D5:2 | Eb5:3 D5 C5:4 | .:2 A4:2 C5:2 D5:2 | F5:4 D5:4 | Bb4:3 G4 D5:4 | C5:2 A4:2 F4:4 | Bb4:8'],
  bridge: [['Eb', 'Bb', 'Cm', 'Gm', 'Eb', 'Bb', 'Cm', 'F'], 'G5:2 F5:2 D5:4 | F5:3 D5 C5:4 | Eb5:2 D5:2 G4:4 | Bb4:8 | G5:4 D5:4 | C5:2 D5:2 F5:4 | Eb5:2 C5:2 G4:4 | A4:4 C5:4'],
});
export const newMusic = (sound: { muted: boolean }) => gameMusic({ build: tune(72), wave: tune(88, true) }, sound, 0.4);
