// What the card table sounds like.
import { type Hiss, type Note } from '../../../shared/engine';
import { TableSound } from '../../../shared/content/table-sound';

const NOTES = {
  // [wave, from Hz, to Hz, seconds, loudness, wait]
  pick: ['triangle', 520, 640, 0.04, 0.08],
  lay: [['hiss', 3200, 500, 0.09, 0.22], ['triangle', 190, 90, 0.07, 0.16]],
  pass: ['sine', 300, 220, 0.09, 0.07],
  deal: [0, 0.07, 0.14, 0.21, 0.28].map((t): Hiss => ['hiss', 2600, 700, 0.06, 0.14, t]),
  bid: ['triangle', 494, 587, 0.11, 0.14],
  admin: [['triangle', 392, 392, 0.12, 0.16], ['triangle', 523, 523, 0.12, 0.16, 0.11], ['triangle', 784, 784, 0.3, 0.17, 0.22]],
  bomb: [['triangle', 150, 38, 0.4, 0.4], ['hiss', 1800, 120, 0.4, 0.25]],
  rocket: [['hiss', 400, 5200, 0.5, 0.2], ['square', 220, 1320, 0.5, 0.08], ['triangle', 130, 32, 0.5, 0.4, 0.48], ['hiss', 2200, 100, 0.5, 0.28, 0.48]],
  turn: ['sine', 660, 880, 0.12, 0.09],
  won: [['triangle', 440, 440, 0.14, 0.2], ['triangle', 554, 554, 0.14, 0.2, 0.13], ['triangle', 659, 880, 0.5, 0.22, 0.26]],
  lost: [['triangle', 330, 300, 0.2, 0.18], ['triangle', 247, 165, 0.5, 0.18, 0.2]],
} satisfies Record<string, Note | Hiss | (Note | Hiss)[]>;
export const sound = new TableSound(NOTES);
