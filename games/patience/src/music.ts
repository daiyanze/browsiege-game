// Something slow to think by: soft keys, a bell now and then, a brush. It is our own.
import { gameMusic } from '../../../shared/content/music';
import { sound } from './sound';

/** Each chord is a bar: the bass and the keys. */
const CHORDS = { F: ['F2', 'C3', 'A3+C4+E4+G4'], Dm: ['D2', 'A2', 'F3+A3+C4+E4'], Gm: ['G2', 'D3', 'F3+Bb3+D4+A4'], C: ['C3', 'G2', 'E3+Bb3+D4+A4'], Am: ['A2', 'E2', 'G3+C4+E4'], Bb: ['Bb2', 'F2', 'A3+C4+D4+F4'], Cs: ['C3', 'G2', 'F3+Bb3+D4+G4'] } as const;
type Chord = keyof typeof CHORDS;
const A: Chord[] = ['F', 'Dm', 'Gm', 'C', 'Am', 'Dm', 'Bb', 'Cs'], B: Chord[] = ['Bb', 'Am', 'Gm', 'F', 'Bb', 'Am', 'Gm', 'C'], all = [...A, ...A, ...B, ...A];
const TUNE = 'C5:3 A4 G4:4 | .:2 F4:2 A4:2 C5:2 | D5:3 Bb4 A4:4 | .:2 E4:2 G4:2 A4:2 | C5:4 E5:4 | D5:3 C5 A4:4 | .:2 D5:2 C5:2 F4:2 | G4:8 |';
const BRIDGE = 'D5:2 F5:4 A5:2 | G5:3 E5 C5:4 | D5:2 F5:2 Bb4:4 | A4:8 | D5:2 F5:4 C5:2 | E5:2 G5:2 C5:4 | Bb4:2 D5:2 F5:4 | E5:4 D5:2 G4:2 |';
export const music = gameMusic({
  slow: { bpm: 74, swing: 0.28, parts: [
    { voice: 'bass', loud: 0.22, notes: all.map((c) => `${CHORDS[c][0]}:3 ${CHORDS[c][0]} ${CHORDS[c][1]}:4`).join(' | ') },
    { voice: 'keys', loud: 0.05, echo: 0.2, notes: all.map((c, i) => (i % 2 ? `.:1 ${CHORDS[c][2]}:3 .:1 ${CHORDS[c][2]}:3` : `${CHORDS[c][2]}:5 ${CHORDS[c][2]}:3`)).join(' | ') },
    { voice: 'bell', loud: 0.085, echo: 0.4, notes: `${'.:8 | '.repeat(8)}${TUNE}${BRIDGE}${TUNE}` },
    { voice: 'kick', loud: 0.18, notes: 'x:4 . x x:2' }, { voice: 'brush', loud: 0.05, notes: '.:2 x:2 .:2 x x' }, { voice: 'hat', loud: 0.018, notes: 'x x x x x x x x' },
  ] },
}, sound, 0.4);
