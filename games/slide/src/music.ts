// What is heard on the road, and a darker one when the last one comes. Both are our own.
import { gameMusic, slow, type Chord } from '../../../shared/content/music';
import { sound } from './sound';

const chords = { Dm: ['D2', 'A2', 'F3+A3+C4+E4'], G: ['G2', 'D3', 'F3+B3+E4'], Em: ['E2', 'B2', 'G3+B3+D4'], Am: ['A2', 'E2', 'G3+C4+E4'], C: ['C3', 'G2', 'E3+B3+D4'], F: ['F2', 'C3', 'A3+C4+E4'], E: ['E2', 'B2', 'G#3+B3+D4'] } satisfies Record<string, Chord>;
export const music = gameMusic({
  road: slow({
    bpm: 84, chords,
    verse: [['Dm', 'G', 'Em', 'Am', 'Dm', 'G', 'C', 'C'], 'E5:3 C5 A4:4 | .:2 B4:2 D5:2 E5:2 | G5:3 E5 D5:4 | .:2 C5:2 E5:2 C5:2 | F5:4 E5:4 | D5:3 B4 G4:4 | .:2 E4:2 G4:2 B4:2 | D5:8'],
    bridge: [['F', 'Em', 'Dm', 'C', 'F', 'Em', 'Dm', 'G'], 'C5:2 E5:4 A5:2 | G5:3 D5 B4:4 | A4:2 C5:2 F5:4 | E5:8 | A5:2 E5:4 C5:2 | B4:2 D5:2 G5:4 | F5:2 E5:2 C5:4 | B4:4 D5:2 G4:2'],
  }),
  boss: slow({
    bpm: 92, chords, steady: true,
    verse: [['Am', 'F', 'Dm', 'E', 'Am', 'F', 'Dm', 'E'], 'A4:3 C5 E5:4 | .:2 C5:2 A4:4 | D5:3 F5 E5:4 | .:2 D5:2 B4:2 G#4:2 | A4:3 C5 G5:4 | E5:4 C5:4 | F5:2 E5:2 D5:2 C5:2 | B4:4 G#4:4'],
    bridge: [['Dm', 'Am', 'Dm', 'Am', 'F', 'Em', 'Dm', 'E'], 'F5:3 D5 A4:4 | E5:3 C5 A4:4 | F5:2 E5:2 D5:2 A4:2 | C5:8 | A5:4 E5:4 | G5:3 D5 B4:4 | F5:2 D5:2 C5:4 | B4:2 D5:2 E5:4'],
  }),
}, sound, 0.4);
