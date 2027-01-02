// Sounds made on the spot, louder the closer they are. Those of the gifts begin with "gift-".
import { Stereo, type Hiss, type Note } from '../../../shared/engine';
import { CAST, type HeroId } from './heroes';

/** One tone after the other, so many seconds apart. */
const tune = (wave: OscillatorType, tones: number[], secs: number, loud: number, apart: number, bend = 1): Note[] => tones.map((f, i) => [wave, f, f * bend, secs, loud, i * apart]);
/** What the gifts of these heroes sound like. */
const as = (heroes: HeroId[], ...notes: (Note | Hiss)[]) => Object.fromEntries(heroes.map((h) => [`gift-${h}`, notes]));

const SOUNDS: Record<string, (Note | Hiss)[]> = {
  // All that have none of their own below.
  ...as([...CAST], ['triangle', 330, 660, 0.12, 0.06], ['hiss', 2600, 80, 0.16, 0.08]),
  rifle: [['square', 520, 110, 0.08, 0.05], ['hiss', 3200, 80, 0.08, 0.13]],
  smg: [['square', 680, 160, 0.05, 0.04], ['hiss', 4200, 80, 0.05, 0.1]],
  shotgun: [['hiss', 2200, 80, 0.26, 0.32], ['sine', 150, 45, 0.18, 0.2]],
  capsLock: [['hiss', 2600, 80, 0.2, 0.24], ['sine', 190, 50, 0.18, 0.18]],
  cursor: [['hiss', 4200, 80, 0.2, 0.24], ['sine', 260, 50, 0.18, 0.18]],
  firewall: [['hiss', 2600, 80, 0.2, 0.24], ['sine', 190, 50, 0.18, 0.18]],
  massMail: [['hiss', 2600, 80, 0.18, 0.24], ['sine', 170, 50, 0.13, 0.15]],
  copyPaste: [['square', 600, 170, 0.045, 0.035], ['hiss', 4600, 80, 0.045, 0.09]],
  endless: [['square', 760, 170, 0.045, 0.035], ['hiss', 4600, 80, 0.045, 0.09]],
  magnifier: [['square', 560, 100, 0.08, 0.05], ['hiss', 2900, 80, 0.09, 0.14]],
  flooder: [['square', 380, 100, 0.08, 0.05], ['hiss', 2900, 80, 0.09, 0.14]],
  byte: [['square', 1180, 1180, 0.03, 0.035], ['square', 1760, 1760, 0.05, 0.035, 0.035]],
  buy: [['square', 660, 660, 0.05, 0.06], ['square', 990, 990, 0.05, 0.06, 0.06], ['square', 1320, 1320, 0.1, 0.06, 0.12]],
  nade: [['triangle', 500, 260, 0.2, 0.08]],
  hammer: [['sine', 170, 55, 0.16, 0.18], ['hiss', 1600, 80, 0.1, 0.12]],
  plate: [['triangle', 520, 520, 0.09, 0.1], ['triangle', 780, 780, 0.16, 0.1, 0.09]],
  ram: [['hiss', 900, 80, 0.3, 0.3], ['square', 320, 300, 0.3, 0.07]],
  shield: [['triangle', 420, 470, 0.05, 0.025]],
  rocket: [['hiss', 900, 3200, 0.4, 0.2], ['sawtooth', 120, 60, 0.2, 0.08]],
  boom: [['hiss', 1400, 80, 0.6, 0.38], ['sine', 110, 28, 0.45, 0.32]],
  dart: [['triangle', 1300, 500, 0.12, 0.07]],
  loadBeam: [['sawtooth', 220, 1400, 0.1, 0.07], ['square', 1500, 240, 0.24, 0.06, 0.08]],
  pinMine: [['square', 900, 600, 0.05, 0.05]],
  webCrawler: [['square', 500, 900, 0.06, 0.05], ['square', 700, 1200, 0.06, 0.05, 0.08]],
  wifiRouter: [['sine', 700, 1100, 0.12, 0.09], ['sine', 1100, 1700, 0.18, 0.07, 0.09]],
  scrollSaw: [['sawtooth', 150, 190, 0.1, 0.05]],
  lagGun: [['sawtooth', 900, 260, 0.09, 0.05]],
  hit: [['hiss', 1500, 80, 0.04, 0.05]],
  pop: [['square', 300, 60, 0.12, 0.05], ['hiss', 1200, 80, 0.16, 0.1]],
  floor: [['sawtooth', 190, 40, 0.5, 0.12], ['hiss', 700, 80, 0.2, 0.12]],
  turned: [['sawtooth', 130, 420, 0.5, 0.09], ['sawtooth', 420, 70, 0.7, 0.1, 0.45], ['hiss', 900, 80, 0.7, 0.1]],
  leap: [['sawtooth', 90, 300, 0.25, 0.1]],
  jump: [['triangle', 260, 520, 0.12, 0.07]],
  land: [['hiss', 700, 80, 0.05, 0.08]],
  fell: [['triangle', 620, 90, 0.55, 0.12]],
  bar: [['hiss', 1800, 300, 0.07, 0.1], ['square', 170, 90, 0.05, 0.05]],
  built: [['square', 190, 120, 0.05, 0.1], ['hiss', 1400, 300, 0.06, 0.12], ['square', 150, 90, 0.07, 0.1, 0.13], ['hiss', 1100, 200, 0.08, 0.13, 0.13]],
  broken: [['hiss', 1500, 120, 0.3, 0.24], ['square', 220, 60, 0.2, 0.09]],
  claw: [['hiss', 5200, 900, 0.1, 0.12]],
  reload: [['square', 1100, 700, 0.03, 0.03], ['square', 700, 1200, 0.04, 0.03, 0.22]],
  pick: [['triangle', 620, 620, 0.08, 0.09], ['triangle', 930, 930, 0.14, 0.09, 0.08]],
  freeze: [['sine', 1900, 500, 0.5, 0.1], ['hiss', 7000, 1500, 0.5, 0.12]],
  wall: [['hiss', 900, 200, 0.7, 0.22], ['sawtooth', 70, 140, 0.4, 0.08]],
  'gift-dart': [['triangle', 900, 1500, 0.06, 0.035]],
  'gift-rooster': [['sawtooth', 620, 980, 0.14, 0.07], ['sawtooth', 980, 700, 0.4, 0.07, 0.14]],
  ...as(['rabbit', 'panda', 'chameleon', 'kangaroo'], ['sine', 420, 1300, 0.18, 0.09]),
  ...as(['croc', 'crab', 'lion'], ['hiss', 5200, 900, 0.07, 0.16], ['square', 240, 90, 0.09, 0.06]),
  'gift-elephant': [['hiss', 500, 2600, 0.9, 0.12]],
  ...as(['gorilla', 'goat', 'frog', 'duck', 'raccoon'], ['sine', 150, 42, 0.24, 0.24], ['hiss', 1100, 80, 0.2, 0.16]),
  click: [['square', 1500, 900, 0.03, 0.12], ['square', 900, 1500, 0.03, 0.1, 0.09]],
  hold: tune('square', [440, 440, 440], 0.16, 0.06, 0.24),
  open: tune('triangle', [523, 659, 784, 1046], 0.22, 0.12, 0.1),
  win: tune('triangle', [523, 659, 784, 1046, 1318], 0.4, 0.13, 0.13),
  lose: tune('sawtooth', [330, 262, 208, 131], 0.5, 0.07, 0.24, 0.96),
  // The pulse under the holds.
  beat: [['sine', 95, 38, 0.2, 0.26], ['sine', 75, 34, 0.16, 0.14, 0.17]],
};
/** A sound from straight ahead comes out of each side at half its power, which the volume makes up for. */
export const sound = new Stereo(SOUNDS, 0.04, 0.8 * Math.SQRT2);
