// What the patience sounds like.
import { type Hiss, type Note } from '../../../shared/engine';
import { TableSound } from '../../../shared/content/table-sound';

const NOTES = {
  // [wave, from Hz, to Hz, seconds, loudness, wait]
  pick: ['triangle', 520, 640, 0.04, 0.07],
  lay: [['hiss', 3200, 500, 0.08, 0.18], ['triangle', 190, 90, 0.07, 0.14]],
  home: [['hiss', 3200, 700, 0.06, 0.12], ['triangle', 660, 990, 0.12, 0.13, 0.03]],
  no: ['sine', 230, 170, 0.1, 0.1],
  back: ['hiss', 700, 2400, 0.08, 0.14],
  deal: [0, 0.08, 0.16, 0.24, 0.32, 0.4].map((t): Hiss => ['hiss', 2600, 700, 0.06, 0.12, t]),
  dead: [['sine', 392, 370, 0.16, 0.1], ['sine', 294, 277, 0.3, 0.1, 0.17]],
  won: [['triangle', 440, 440, 0.14, 0.2], ['triangle', 554, 554, 0.14, 0.2, 0.13], ['triangle', 659, 880, 0.5, 0.22, 0.26]],
} satisfies Record<string, Note | Hiss | (Note | Hiss)[]>;
export const sound = new TableSound(NOTES);
