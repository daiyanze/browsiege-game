// Something slow to think by. It is our own.
import { gameMusic, slow } from '../../../shared/content/music';
import { sound } from './sound';

export const music = gameMusic({
  slow: slow({
    bpm: 74,
    chords: { F: ['F2', 'C3', 'A3+C4+E4+G4'], Dm: ['D2', 'A2', 'F3+A3+C4+E4'], Gm: ['G2', 'D3', 'F3+Bb3+D4+A4'], C: ['C3', 'G2', 'E3+Bb3+D4+A4'], Am: ['A2', 'E2', 'G3+C4+E4'], Bb: ['Bb2', 'F2', 'A3+C4+D4+F4'], Cs: ['C3', 'G2', 'F3+Bb3+D4+G4'] },
    verse: [['F', 'Dm', 'Gm', 'C', 'Am', 'Dm', 'Bb', 'Cs'], 'C5:3 A4 G4:4 | .:2 F4:2 A4:2 C5:2 | D5:3 Bb4 A4:4 | .:2 E4:2 G4:2 A4:2 | C5:4 E5:4 | D5:3 C5 A4:4 | .:2 D5:2 C5:2 F4:2 | G4:8'],
    bridge: [['Bb', 'Am', 'Gm', 'F', 'Bb', 'Am', 'Gm', 'C'], 'D5:2 F5:4 A5:2 | G5:3 E5 C5:4 | D5:2 F5:2 Bb4:4 | A4:8 | D5:2 F5:4 C5:2 | E5:2 G5:2 C5:4 | Bb4:2 D5:2 F5:4 | E5:4 D5:2 G4:2'],
  }),
}, sound, 0.4);
