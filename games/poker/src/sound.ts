// What the poker table sounds like.
import { type Hiss, type Note } from '../../../shared/engine';
import { TableSound } from '../../../shared/content/table-sound';

const NOTES = {
  // [wave, from Hz, to Hz, seconds, loudness, wait]
  deal: [0, 0.08].map((t): Hiss => ['hiss', 2600, 700, 0.06, 0.14, t]),
  board: [0, 0.09, 0.18].map((t): Hiss => ['hiss', 3000, 600, 0.07, 0.18, t]),
  chips: [['triangle', 1900, 1500, 0.03, 0.08], ['triangle', 2300, 1700, 0.03, 0.08, 0.05], ['hiss', 5200, 2800, 0.05, 0.07, 0.02]],
  raise: [['triangle', 1700, 1400, 0.03, 0.09], ['triangle', 2100, 1700, 0.03, 0.09, 0.05], ['triangle', 2600, 2000, 0.04, 0.09, 0.1], ['hiss', 5200, 2600, 0.12, 0.09, 0.02]],
  all: [['square', 330, 660, 0.12, 0.08], ['square', 495, 990, 0.14, 0.08, 0.1], ['hiss', 4200, 900, 0.3, 0.16, 0.05]],
  check: [['triangle', 170, 120, 0.05, 0.2], ['triangle', 170, 120, 0.05, 0.2, 0.1]],
  fold: ['hiss', 1600, 400, 0.12, 0.12],
  turn: ['sine', 660, 880, 0.12, 0.09],
  tick: ['triangle', 900, 900, 0.02, 0.05],
  take: [0, 0.06, 0.12, 0.18, 0.24].map((t, i): Note => ['triangle', 1500 + i * 160, 1300 + i * 160, 0.05, 0.08, t]),
  won: [['triangle', 440, 440, 0.14, 0.2], ['triangle', 554, 554, 0.14, 0.2, 0.13], ['triangle', 659, 880, 0.5, 0.22, 0.26]],
  lost: [['triangle', 330, 300, 0.2, 0.18], ['triangle', 247, 165, 0.5, 0.18, 0.2]],
} satisfies Record<string, Note | Hiss | (Note | Hiss)[]>;
export const sound = new TableSound(NOTES);
