// What it sounds like.
import { Synth, type Hiss, type Note } from '../../../shared/engine';

const NOTES = {
  pistol: ['square', 620, 200, 0.05, 0.028], spread: [['hiss', 2400, 90, 0.12, 0.12], ['triangle', 260, 60, 0.12, 0.1]], dart: ['sine', 900, 380, 0.07, 0.05], loadBeam: ['sawtooth', 1300, 1220, 0.09, 0.012], rocket: ['sawtooth', 170, 420, 0.18, 0.06],
  lagGun: ['sawtooth', 900, 260, 0.08, 0.022], webCrawler: [['square', 500, 900, 0.05, 0.03], ['square', 700, 1200, 0.05, 0.03, 0.07]], scrollSaw: [['sawtooth', 150, 210, 0.16, 0.05], ['hiss', 5200, 90, 0.12, 0.05]], pinMine: [['square', 900, 600, 0.05, 0.035], ['triangle', 200, 90, 0.09, 0.12, 0.05]], wifiRouter: [['sine', 700, 1100, 0.1, 0.06], ['sine', 1100, 1700, 0.14, 0.05, 0.08]],
  massMail: [['hiss', 1500, 80, 0.12, 0.12], ['sine', 480, 720, 0.09, 0.05]], endless: ['square', 760, 420, 0.035, 0.018], magnifier: [['hiss', 3600, 80, 0.2, 0.2], ['triangle', 210, 45, 0.2, 0.22]], firewall: ['hiss', 700, 220, 0.2, 0.11], flooder: ['hiss', 1900, 300, 0.05, 0.05], copyPaste: [['square', 520, 520, 0.03, 0.028], ['square', 700, 700, 0.03, 0.028, 0.045]], capsLock: ['triangle', 420, 120, 0.09, 0.13],
  up: [['triangle', 520, 780, 0.1, 0.14], ['triangle', 780, 1040, 0.16, 0.14, 0.08]], find: [['sine', 660, 990, 0.09, 0.12], ['sine', 990, 1480, 0.13, 0.1, 0.07]], level: [['triangle', 523, 523, 0.09, 0.15], ['triangle', 784, 784, 0.09, 0.15, 0.08], ['triangle', 1046, 1046, 0.2, 0.15, 0.16]], armed: [['triangle', 330, 660, 0.12, 0.2], ['square', 660, 1320, 0.2, 0.05, 0.1]], dodge: ['sine', 1200, 1900, 0.09, 0.05], saved: [['triangle', 392, 784, 0.25, 0.2], ['triangle', 784, 1568, 0.35, 0.16, 0.2]],
  hit: ['square', 300, 200, 0.03, 0.018], dead: ['square', 420, 90, 0.1, 0.05], bang: ['hiss', 1400, 90, 0.4, 0.3], bite: ['triangle', 260, 60, 0.12, 0.2], hook: ['sine', 500, 1000, 0.12, 0.08], quack: ['sawtooth', 420, 260, 0.14, 0.08], ice: ['triangle', 1500, 700, 0.3, 0.09],
  coin: [['square', 988, 988, 0.06, 0.035], ['square', 1319, 1319, 0.14, 0.035, 0.06]], joined: [['triangle', 520, 780, 0.12, 0.16], ['triangle', 780, 1170, 0.18, 0.16, 0.1]], fell: ['sawtooth', 380, 60, 0.6, 0.16],
  gun: [['triangle', 330, 660, 0.12, 0.2], ['square', 660, 1320, 0.22, 0.06, 0.1]], full: ['sine', 620, 1240, 0.16, 0.1], hurt: ['sawtooth', 300, 80, 0.2, 0.17], block: ['square', 1000, 640, 0.12, 0.06],
  warn: [['square', 740, 740, 0.1, 0.06], ['square', 740, 740, 0.1, 0.06, 0.2]], strike: ['triangle', 120, 30, 0.5, 0.45], boss: ['sawtooth', 70, 140, 0.9, 0.17], pick: ['triangle', 420, 640, 0.14, 0.12], picked: ['triangle', 640, 960, 0.14, 0.14],
  won: [['triangle', 523, 523, 0.16, 0.2], ['triangle', 659, 659, 0.16, 0.2, 0.15], ['triangle', 784, 1046, 0.5, 0.22, 0.3]], lost: ['sawtooth', 260, 50, 0.9, 0.16],
} satisfies Record<string, Note | Hiss | (Note | Hiss)[]>;
export type Name = keyof typeof NOTES;
export const heard = (n: string): n is Name => n in NOTES;
export const sound = new Synth<Name>(NOTES);
