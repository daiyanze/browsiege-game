// Short sounds made on the spot, nothing to load.
const NOTES: Record<string, [OscillatorType, number, number, number, number]> = {
  // [wave, from Hz, to Hz, seconds, loudness]
  jump: ['sine', 300, 560, 0.09, 0.07], swing: ['triangle', 420, 240, 0.07, 0.05], light: ['square', 240, 90, 0.08, 0.12], heavy: ['triangle', 170, 42, 0.24, 0.4],
  block: ['square', 620, 480, 0.06, 0.08], broken: ['sawtooth', 700, 90, 0.4, 0.16], trick: ['sine', 420, 880, 0.14, 0.1], rescue: ['sine', 360, 1150, 0.22, 0.1], dodge: ['sine', 700, 420, 0.1, 0.06],
  boom: ['triangle', 140, 40, 0.28, 0.36], cry: ['square', 1500, 700, 0.2, 0.06], ko: ['sawtooth', 520, 45, 0.6, 0.24], back: ['triangle', 400, 900, 0.2, 0.1], charged: ['sine', 900, 1300, 0.08, 0.08],
  count: ['square', 440, 440, 0.12, 0.1], go: ['square', 880, 880, 0.3, 0.12], won: ['triangle', 440, 1320, 0.8, 0.25], lost: ['sawtooth', 260, 50, 0.9, 0.18], pick: ['triangle', 420, 520, 0.05, 0.12],
};
export class Sound {
  private c: AudioContext | null = null;
  private last: Record<string, number> = {};
  muted = false;
  /** Browsers only let sound begin from a press. */
  wake(): void {
    try { this.c ??= new AudioContext(); if (this.c.state !== 'running') void this.c.resume(); } catch { /* No sound, then. */ }
  }
  /** `loud` is 1 for what the player does or gets, less for the rest of the crowd. */
  play(name: keyof typeof NOTES, loud = 1): void {
    const n = NOTES[name];
    const c = this.c;
    if (!n || !c || this.muted || c.state !== 'running' || c.currentTime - (this.last[name] ?? -1) < 0.045) return;
    const t = (this.last[name] = c.currentTime);
    const o = c.createOscillator();
    const g = c.createGain();
    o.type = n[0];
    o.frequency.setValueAtTime(n[1], t);
    o.frequency.exponentialRampToValueAtTime(n[2], t + n[3]);
    g.gain.setValueAtTime(n[4] * loud, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + n[3]);
    o.connect(g).connect(c.destination);
    o.start(t);
    o.stop(t + n[3]);
  }
}
