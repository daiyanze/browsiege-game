// A tune that hops, and the same one in a hurry when the walls close in. It is our own.
import { gameMusic, type Song } from '../../../shared/content/music';
import { sound } from './sound';

/** Each chord is a bar: two notes of the bass, and what answers between the beats. */
const CHORDS = { C: ['C3', 'G2', 'E4+G4'], Am: ['A2', 'E3', 'E4+A4'], F: ['F2', 'C3', 'F4+A4'], G: ['G2', 'D3', 'D4+G4'], Dm: ['D3', 'A2', 'F4+A4'], D: ['D3', 'A2', 'F#4+A4'], GC: ['G2', 'B2', 'F4+B4'] } as const;
type Chord = keyof typeof CHORDS;
const A: Chord[] = ['C', 'Am', 'F', 'G', 'C', 'Am', 'GC', 'C'], B: Chord[] = ['F', 'C', 'F', 'C', 'Dm', 'Am', 'D', 'G'], all = [...A, ...A, ...B, ...A];
const TUNE = 'E5 G5 . E5 C5 . G4 . | A4 C5 . E5 D5 C5 . . | F5 A5 . F5 C5 . A4 . | G4 B4 D5 . G5 . . . | E5 G5 . E5 C5 . G4 . | A4 C5 . E5 A5 . G5 . | F5 . E5 . D5 . B4 . | C5 . G4 . C5 . . . |';
const BRIDGE = 'A5 . G5 . F5 . C5 . | G5 . E5 . C5 . . . | A5 . G5 . F5 . A5 . | G5 . . E5 G5 . . . | F5 F5 . D5 A4 . D5 . | E5 E5 . C5 A4 . C5 . | F#5 . D5 . A4 . F#5 . | G5 . D5 . B4 . G4 . |';
const hop = (bpm: number, up = 0): Song => ({ bpm, up, swing: 0.16, parts: [
  { voice: 'bass', loud: 0.3, notes: all.map((c) => `${CHORDS[c][0]} .:3 ${CHORDS[c][1]} .:3`).join(' | ') },
  { voice: 'keys', loud: 0.06, notes: all.map((c) => `.:2 ${CHORDS[c][2]} .:3 ${CHORDS[c][2]} .`).join(' | ') },
  { voice: 'wood', loud: 0.2, echo: 0.22, notes: TUNE + TUNE + BRIDGE + TUNE },
  // The second time round a flute goes along.
  { voice: 'flute', loud: 0.05, notes: `${'.:8 | '.repeat(8)}E5:4 C5:4 | A4:4 E5:4 | F5:4 C5:4 | D5:8 | E5:4 C5:4 | A4:4 A5:4 | F5:4 D5:4 | C5:8 | ${'.:8 | '.repeat(16)}` },
  { voice: 'kick', loud: 0.3, notes: 'x .:3 x .:3' }, { voice: 'tap', loud: 0.16, notes: '.:2 x .:3 x x' }, { voice: 'hat', loud: 0.05, notes: 'x x x x x x x x' },
] });
export const music = gameMusic({ hop: hop(122), hurry: hop(158, 2) }, sound);
