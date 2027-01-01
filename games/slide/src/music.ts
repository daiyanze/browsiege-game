// What is heard on the road, and when the last one comes. Both are our own.
import { gameMusic } from '../../../shared/content/music';
import { sound } from './sound';

/** Each chord is a bar: the bass, and the run above it. */
const CHORDS = { Em: ['E2', 'E4 G4 B4 E5'], C: ['C2', 'E4 G4 C5 E5'], G: ['G2', 'D4 G4 B4 D5'], D: ['D2', 'D4 F#4 A4 D5'], Am: ['A2', 'E4 A4 C5 E5'], B: ['B2', 'D#4 F#4 B4 D#5'] } as const;
type Chord = keyof typeof CHORDS;
const A: Chord[] = ['Em', 'C', 'G', 'D', 'Em', 'C', 'Am', 'B'], B: Chord[] = ['C', 'D', 'Em', 'G', 'C', 'D', 'B', 'B'];
const all = [...A, ...A, ...B, ...A];
const bass = all.map((c) => { const low = CHORDS[c][0], high = low.replace('2', '3'); return `${low} ${low} ${high} ${low} ${low} ${high} ${low} ${high}`; }).join(' | ');
const run = all.map((c) => { const [a, b, d, e] = CHORDS[c][1].split(' '); return `${a} ${b} ${d} ${e} ${d} ${b} ${a} ${b} ${d} ${e} ${d} ${b} ${a} ${b} ${d} ${b}`; }).join(' | ');
const REST = '.:8 | '.repeat(8);
const TUNE = 'B4:3 E5:3 D5:2 | E5:2 D5 C5 G4:4 | B4:3 D5:3 G5:2 | F#5:4 D5:2 A4:2 | G5:3 F#5:3 E5:2 | E5:2 G5:2 E5:2 C5:2 | A4:2 C5:2 E5:3 D5 | D#5:4 F#5:2 B4:2 |';
const BRIDGE = 'G5:3 E5 G5:2 A5:2 | F#5:3 D5 F#5:2 A5:2 | G5:2 F#5:2 E5:2 B4:2 | D5:6 .:2 | E5:3 G5 C6:2 B5:2 | A5:3 F#5 D5:4 | B5:2 A5:2 F#5:2 D#5:2 | F#5:2 D#5:2 B4:4 |';
const RIFF = (a: string, b: string) => { const up = a.replace('2', '3'); return `${a} ${a} ${up} ${a} ${b} ${a} ${up} ${a} ${a} ${a} ${up} ${a} ${b} ${b} ${up} ${b}`; };

export const music = gameMusic({
  road: { bpm: 126, parts: [
    { voice: 'kick', loud: 0.5, notes: 'x:2 x:2 x:2 x:2' }, { voice: 'snare', loud: 0.15, notes: '.:2 x:2 .:2 x:2' }, { voice: 'hat', loud: 0.09, notes: '. x . x . x . x' },
    { voice: 'growl', loud: 0.2, notes: bass }, { voice: 'pluck', loud: 0.075, by: 1, echo: 0.3, notes: run },
    { voice: 'lead', loud: 0.1, echo: 0.35, notes: REST + TUNE + BRIDGE + TUNE },
  ] },
  boss: { bpm: 146, parts: [
    { voice: 'kick', loud: 0.55, notes: 'x . x x . x x . | x . x x . x x x' }, { voice: 'snare', loud: 0.2, notes: '.:2 x:2 .:2 x:2' }, { voice: 'hat', loud: 0.08, by: 1, notes: 'x . x x x . x x x . x x x . x x' },
    { voice: 'growl', loud: 0.22, by: 1, notes: [RIFF('E2', 'F2'), RIFF('E2', 'G2'), RIFF('E2', 'F2'), RIFF('B2', 'C2')].join(' | ') },
    { voice: 'pad', loud: 0.055, notes: 'E4+G4+B4:8 | F4+A4+C5:8 | E4+G4+B4:8 | D#4+F#4+B4:8' },
    { voice: 'lead', loud: 0.11, echo: 0.3, notes: `${'.:8 | '.repeat(4)}E5:6 F5:2 | F5:4 C5:4 | B4:6 C5:2 | D#5:4 B4:4 | E5:2 G5:2 B5:4 | A5:2 F5:2 C5:4 | G5:2 E5:2 B4:4 | A4:2 B4:2 D#5:4 | B5:6 C6:2 | A5:4 F5:4 | G5:3 F#5 E5:4 | F#5:2 D#5:2 B4:4 | E5 E5 G5 E5 B5:4 | F5 F5 A5 F5 C6:4 | B5:2 G5:2 E5:2 G5:2 | F#5:4 D#5:2 B4:2` },
  ] },
}, sound);
