// Short sounds made on the spot, nothing to load.
type Note = [wave: OscillatorType, from: number, to: number, secs: number, loud: number, wait?: number];
const NOTES: Record<string, Note[]> = {
  shot: [['sine', 760, 520, 0.05, 0.03]],
  key: [['square', 1300, 900, 0.03, 0.06], ['triangle', 520, 660, 0.09, 0.14, 0.03]],
  made: [['triangle', 523, 523, 0.12, 0.17], ['triangle', 659, 659, 0.12, 0.17, 0.08], ['triangle', 1046, 1046, 0.26, 0.17, 0.16]],
  no: [['square', 150, 110, 0.13, 0.08]],
  H: [['triangle', 150, 42, 0.32, 0.36], ['sawtooth', 260, 60, 0.2, 0.09]],
  F: [['sine', 1900, 620, 0.34, 0.14], ['triangle', 900, 1400, 0.12, 0.1, 0.05]],
  R: [['sine', 440, 880, 0.24, 0.17], ['sine', 660, 1320, 0.26, 0.12, 0.1]],
  E: [['sawtooth', 1500, 180, 0.16, 0.09], ['square', 2400, 500, 0.1, 0.05, 0.04]],
  W: [['triangle', 190, 130, 0.22, 0.3], ['square', 620, 610, 0.12, 0.04]],
  boom: [['triangle', 160, 48, 0.24, 0.24]],
  zap: [['sawtooth', 1300, 400, 0.05, 0.025]],
  block: [['square', 520, 380, 0.06, 0.04]],
  mix: [['square', 220, 880, 0.2, 0.07], ['triangle', 880, 220, 0.28, 0.2, 0.14]],
  pop: [['square', 330, 80, 0.1, 0.05]],
  hurt: [['sawtooth', 210, 80, 0.16, 0.14]],
  fall: [['sawtooth', 320, 60, 0.6, 0.16]],
  up: [['triangle', 330, 990, 0.3, 0.2]],
  wave: [['square', 330, 330, 0.12, 0.07], ['square', 440, 440, 0.2, 0.07, 0.14]],
  rest: [['triangle', 523, 1046, 0.35, 0.18]],
  boss: [['sawtooth', 70, 55, 1.1, 0.2], ['square', 220, 110, 0.7, 0.06, 0.2]],
  warn: [['square', 620, 620, 0.1, 0.07], ['square', 620, 620, 0.1, 0.07, 0.18]],
  slam: [['triangle', 110, 32, 0.5, 0.45], ['sawtooth', 180, 40, 0.35, 0.12]],
  bang: [['triangle', 170, 45, 0.25, 0.28]],
  dots: [['square', 700, 300, 0.12, 0.05]],
  broke: [['triangle', 1200, 200, 0.4, 0.2], ['square', 900, 1800, 0.16, 0.06, 0.05]],
  won: [['triangle', 523, 523, 0.3, 0.2], ['triangle', 659, 659, 0.3, 0.2, 0.13], ['triangle', 784, 784, 0.3, 0.2, 0.26], ['triangle', 1046, 1046, 0.7, 0.22, 0.39]],
  lost: [['sawtooth', 330, 300, 0.4, 0.1], ['sawtooth', 208, 190, 0.4, 0.1, 0.24], ['sawtooth', 131, 60, 0.8, 0.12, 0.48]],
};
export class Sound {
  muted = false;
  private c: AudioContext | null = null;
  private last: Record<string, number> = {};
  /** Browsers only let sound begin from a press. */
  wake(): void { try { this.c ??= new AudioContext(); if (this.c.state !== 'running') void this.c.resume(); } catch { /* No sound, then. */ } }
  play(name: string, loud = 1): void {
    const c = this.c;
    if (!c || this.muted || c.state !== 'running' || c.currentTime - (this.last[name] ?? -1) < 0.06) return;
    this.last[name] = c.currentTime;
    for (const [wave, from, to, secs, v, wait = 0] of NOTES[name] || []) {
      const o = c.createOscillator();
      const g = c.createGain();
      const t = c.currentTime + wait;
      o.type = wave;
      o.frequency.setValueAtTime(from, t);
      o.frequency.exponentialRampToValueAtTime(to, t + secs);
      g.gain.setValueAtTime(v * loud, t);
      g.gain.exponentialRampToValueAtTime(0.0008, t + secs);
      o.connect(g).connect(c.destination);
      o.start(t);
      o.stop(t + secs);
    }
  }
}
