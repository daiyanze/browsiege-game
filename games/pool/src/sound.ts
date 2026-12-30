// What the table sounds like: recordings of a real one for all that knocks, and a few tones for the game itself.
import CLIPS from 'virtual:clips';
import { Clips, Synth, type Hiss, type Note } from '../../../shared/engine';

const NOTES = {
  foul: ['sawtooth', 240, 120, 0.28, 0.12], turn: ['triangle', 520, 620, 0.09, 0.12], good: [['triangle', 660, 660, 0.08, 0.13], ['triangle', 880, 880, 0.14, 0.13, 0.08]],
  won: [['triangle', 523, 523, 0.16, 0.2], ['triangle', 659, 659, 0.16, 0.2, 0.14], ['triangle', 784, 1046, 0.5, 0.22, 0.28]], lost: ['sawtooth', 260, 60, 0.7, 0.12],
} satisfies Record<string, Note | Hiss | (Note | Hiss)[]>;
export const sound = new Synth(NOTES, 0.02);
export const table = new Clips({ hit: [CLIPS.ball, CLIPS.ball, CLIPS.tick], crack: CLIPS.break, cue: CLIPS.cue, rail: [CLIPS.rail, CLIPS.rail2], pot: CLIPS.pot }, 0.012);
export const hush = (on: boolean): void => { sound.muted = table.muted = on; };
export const wake = (): void => { sound.wake(); table.wake(); };
