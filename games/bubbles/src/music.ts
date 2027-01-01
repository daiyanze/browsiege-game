// A light tune, and the same one a little faster and higher when the walls close in. It is our own.
import { gameMusic, slow } from '../../../shared/content/music';
import { sound } from './sound';

const tune = (bpm: number, more = {}) => slow({
  bpm, ...more,
  chords: { C: ['C3', 'G2', 'G3+B3+E4'], Bm: ['B2', 'F#2', 'A3+D4+F#4'], Am: ['A2', 'E2', 'G3+B3+C4+E4'], G: ['G2', 'D3', 'F#3+B3+D4'], D: ['D2', 'A2', 'F#3+C4+E4'], Em: ['E2', 'B2', 'G3+B3+D4'] },
  verse: [['C', 'Bm', 'Am', 'G', 'C', 'Bm', 'Am', 'D'], 'E5:2 G5 E5 B4:4 | .:2 D5:2 F#5:2 D5:2 | C5:2 E5 C5 A4:4 | .:2 B4:2 D5:4 | G5:3 E5 B4:4 | A4:2 D5:2 F#5:4 | E5:2 C5:2 A4:2 B4:2 | A4:4 F#4:4'],
  bridge: [['Em', 'Am', 'D', 'G', 'Em', 'Am', 'C', 'D'], 'B4:2 D5:2 G5:4 | E5:3 C5 A4:4 | F#5:2 E5:2 C5:2 A4:2 | B4:8 | G5:3 D5 B4:4 | C5:2 E5:2 G5:4 | B5:2 G5:2 E5:4 | F#5:4 E5:2 A4:2'],
});
export const music = gameMusic({ hop: tune(86), hurry: tune(100, { steady: true, up: 2 }) }, sound, 0.4);
