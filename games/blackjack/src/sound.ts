// What the table of twenty-one sounds like.
import { type Hiss, type Note } from '../../../shared/engine';
import { TableSound } from '../../../shared/content/table-sound';

const NOTES = {
  // [wave, from Hz, to Hz, seconds, loudness, wait]
  deal: [0, 0.07, 0.14, 0.21, 0.28, 0.35].map((t): Hiss => ['hiss', 2600, 700, 0.06, 0.12, t]),
  card: ['hiss', 3000, 600, 0.07, 0.18],
  chips: [['triangle', 1900, 1500, 0.03, 0.08], ['triangle', 2300, 1700, 0.03, 0.08, 0.05], ['hiss', 5200, 2800, 0.05, 0.07, 0.02]],
  all: [['square', 330, 660, 0.12, 0.08], ['square', 495, 990, 0.14, 0.08, 0.1], ['hiss', 4200, 900, 0.3, 0.16, 0.05]],
  stand: [['triangle', 170, 120, 0.05, 0.2], ['triangle', 170, 120, 0.05, 0.2, 0.1]],
  bust: [['square', 220, 90, 0.2, 0.07], ['hiss', 1600, 300, 0.22, 0.12]],
  full: [['triangle', 784, 784, 0.09, 0.14], ['triangle', 1047, 1047, 0.2, 0.14, 0.08]],
  turn: ['sine', 660, 880, 0.12, 0.09],
  tick: ['triangle', 900, 900, 0.02, 0.05],
  take: [0, 0.06, 0.12, 0.18, 0.24].map((t, i): Note => ['triangle', 1500 + i * 160, 1300 + i * 160, 0.05, 0.08, t]),
  gone: [['triangle', 330, 300, 0.16, 0.14], ['triangle', 247, 200, 0.3, 0.14, 0.16]],
  won: [['triangle', 440, 440, 0.14, 0.2], ['triangle', 554, 554, 0.14, 0.2, 0.13], ['triangle', 659, 880, 0.5, 0.22, 0.26]],
  lost: [['triangle', 330, 300, 0.2, 0.18], ['triangle', 247, 165, 0.5, 0.18, 0.2]],
} satisfies Record<string, Note | Hiss | (Note | Hiss)[]>;
export const sound = new TableSound(NOTES);
