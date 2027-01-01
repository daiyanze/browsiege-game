// Quiet while one builds, a march while they come. Both are our own.
import { gameMusic } from '../../../shared/content/music';

const REST = '.:8 | '.repeat(8);
const THEME = 'D5:3 E5 F5:2 A5:2 | G5:3 E5 C5:4 | F5:2 E5:2 D5:2 A4:2 | C5:2 B4:2 A4:4 | A4:2 C5:2 F5:4 | E5:3 D5 C5:2 G4:2 | B4:2 D5:2 G5:3 F5 | E5:6 .:2 |';
const CALL = 'A4:3 A4 D5:4 | F5:3 E5 D5:2 A4:2 | Bb4:3 D5 F5:4 | E5:3 D5 C5:2 E5:2 | F5:4 A5:4 | G5:3 E5 C5:4 | D5:2 F5:2 Bb5:2 A5:2 | A5:4 E5:2 C#5:2 |';
/** Plucked, one after the other. */
const plucked = (...bars: string[]) => bars.map((b) => { const [a, c, d] = b.split(' '); return `${a} . ${c} ${d} . ${c} ${d} .`; }).join(' | ');
const march = (low: string, high: string) => `${low}:2 ${high} ${low} ${low}:2 ${high}:2`;

export const newMusic = (sound: { muted: boolean }) => gameMusic({
  build: { bpm: 98, parts: [
    { voice: 'wood', loud: 0.13, echo: 0.3, notes: plucked('D4 F4 A4', 'C4 E4 G4', 'D4 F4 A4', 'A3 E4 A4', 'F4 A4 C5', 'C4 E4 G4', 'G3 D4 G4', 'A3 E4 A4') },
    { voice: 'bass', loud: 0.22, notes: 'D2:4 A2:4 | C3:4 G2:4 | D2:4 A2:4 | A2:4 E2:4 | F2:4 C3:4 | C3:4 G2:4 | G2:4 D2:4 | A2:4 E2:4' },
    { voice: 'flute', loud: 0.11, echo: 0.35, notes: REST + THEME + REST + THEME },
    { voice: 'pad', loud: 0.035, notes: `${REST}${REST}D4+F4+A4:8 | C4+E4+G4:8 | D4+F4+A4:8 | C4+E4+A4:8 | C4+F4+A4:8 | C4+E4+G4:8 | B3+D4+G4:8 | C4+E4+A4:8 | ${REST}` },
    { voice: 'tap', loud: 0.06, notes: 'x . x x . x x .' },
  ] },
  wave: { bpm: 124, parts: [
    { voice: 'kick', loud: 0.45, notes: 'x:2 .:2 x:2 x x' }, { voice: 'snare', loud: 0.085, by: 1, notes: '. . . . x . x x . . . . x . . . | . . . . x . x x x . x . x x x x' },
    { voice: 'growl', loud: 0.17, notes: [march('D2', 'D3'), march('D2', 'D3'), march('Bb2', 'Bb3'), march('C2', 'C3'), march('D2', 'D3'), march('C2', 'C3'), march('Bb2', 'Bb3'), march('A2', 'A3')].join(' | ') },
    { voice: 'pad', loud: 0.05, notes: 'D4+F4+A4:8 | D4+F4+A4:8 | D4+F4+Bb4:8 | E4+G4+C5:8 | D4+F4+A4:8 | E4+G4+C5:8 | D4+F4+Bb4:8 | C#4+E4+A4:8' },
    { voice: 'brass', loud: 0.11, echo: 0.15, notes: CALL + REST + CALL + CALL },
    { voice: 'pluck', loud: 0.09, notes: `${REST}D5 A4 F4 A4 D5 A4 F4 A4 | D5 A4 F4 A4 D5 A4 F4 A4 | D5 Bb4 F4 Bb4 D5 Bb4 F4 Bb4 | E5 C5 G4 C5 E5 C5 G4 C5 | F5 D5 A4 D5 F5 D5 A4 D5 | E5 C5 G4 C5 E5 C5 G4 C5 | D5 Bb4 F4 Bb4 F5 D5 Bb4 D5 | E5 C#5 A4 C#5 E5 C#5 A4 E5 | ${REST}${REST}` },
  ] },
}, sound);
