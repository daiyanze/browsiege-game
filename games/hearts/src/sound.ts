// What this card table sounds like.
import { type Hiss, type Note } from '../../../shared/engine';
import { TableSound } from '../../../shared/content/table-sound';

const NOTES = {
  // [wave, from Hz, to Hz, seconds, loudness, wait]
  pick: ['triangle', 520, 640, 0.04, 0.08],
  lay: [['hiss', 3200, 500, 0.09, 0.22], ['triangle', 190, 90, 0.07, 0.16]],
  deal: [0, 0.07, 0.14, 0.21, 0.28].map((t): Hiss => ['hiss', 2600, 700, 0.06, 0.14, t]),
  pass: [['hiss', 1800, 600, 0.16, 0.16], ['sine', 300, 420, 0.12, 0.07, 0.05]],
  sweep: ['hiss', 900, 2400, 0.14, 0.1],
  like: [['sine', 700, 1050, 0.07, 0.12], ['sine', 1050, 1400, 0.09, 0.08, 0.05]],
  queen: [['triangle', 150, 38, 0.4, 0.4], ['square', 440, 220, 0.3, 0.08, 0.05]],
  turn: ['sine', 660, 880, 0.12, 0.09],
  viral: [0, 0.09, 0.18, 0.27, 0.36, 0.45].map((t, i): Note => ['triangle', 440 * 2 ** (i / 4), 470 * 2 ** (i / 4), 0.22, 0.17, t]),
  won: [['triangle', 440, 440, 0.14, 0.2], ['triangle', 554, 554, 0.14, 0.2, 0.13], ['triangle', 659, 880, 0.5, 0.22, 0.26]],
  lost: [['triangle', 330, 300, 0.2, 0.18], ['triangle', 247, 165, 0.5, 0.18, 0.2]],
} satisfies Record<string, Note | Hiss | (Note | Hiss)[]>;
export const sound = new TableSound(NOTES);
