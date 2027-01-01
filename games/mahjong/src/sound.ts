// What this table sounds like: tiles of something hard on a cloth.
import { type Hiss, type Note } from '../../../shared/engine';
import { TableSound } from '../../../shared/content/table-sound';

const clack = (t: number, loud = 1): (Note | Hiss)[] => [['hiss', 5200, 2600, 0.035, 0.24 * loud, t], ['triangle', 1250, 700, 0.045, 0.2 * loud, t], ['sine', 330, 180, 0.06, 0.16 * loud, t]];
const NOTES = {
  // [wave, from Hz, to Hz, seconds, loudness, wait]
  pick: ['triangle', 760, 900, 0.03, 0.08],
  drop: clack(0),
  draw: ['hiss', 3400, 2200, 0.03, 0.06],
  deal: [0, 0.05, 0.11, 0.16, 0.22, 0.27, 0.34, 0.4].flatMap((t) => clack(t, 0.5)),
  call: [...clack(0), ...clack(0.07), ['square', 392, 523, 0.13, 0.07, 0.05]],
  kong: [...clack(0), ...clack(0.06), ...clack(0.12), ...clack(0.18), ['square', 330, 660, 0.22, 0.08, 0.08]],
  flower: [['sine', 880, 1320, 0.1, 0.1], ['sine', 1175, 1760, 0.12, 0.08, 0.07]],
  turn: ['sine', 660, 880, 0.12, 0.09],
  ask: [['sine', 740, 740, 0.09, 0.12], ['sine', 988, 988, 0.12, 0.12, 0.09]],
  win: [...clack(0), ...[0, 0.1, 0.2, 0.32].map((t, i): Note => ['triangle', [523, 659, 784, 1047][i], [523, 659, 784, 1047][i], 0.2, 0.18, t])],
  dry: [['triangle', 330, 294, 0.2, 0.15], ['triangle', 262, 220, 0.35, 0.15, 0.18]],
  won: [['triangle', 440, 440, 0.14, 0.2], ['triangle', 554, 554, 0.14, 0.2, 0.13], ['triangle', 659, 880, 0.5, 0.22, 0.26]],
  lost: [['triangle', 330, 300, 0.2, 0.18], ['triangle', 247, 165, 0.5, 0.18, 0.2]],
} satisfies Record<string, Note | Hiss | (Note | Hiss)[]>;
export const sound = new TableSound(NOTES);
