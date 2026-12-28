// Short sounds made on the spot, nothing to load.
const NOTES: Record<string, [OscillatorType, number, number, number, number]> = {
  // [wave, from Hz, to Hz, seconds, loudness]
  bounce: ['sine', 150, 62, 0.09, 0.3], pass: ['triangle', 520, 330, 0.07, 0.07], catch: ['triangle', 210, 130, 0.06, 0.14], shot: ['sine', 330, 620, 0.12, 0.07], leap: ['sine', 260, 430, 0.08, 0.05],
  rim: ['square', 880, 640, 0.09, 0.09], board: ['triangle', 240, 110, 0.12, 0.26], net: ['sawtooth', 2600, 500, 0.16, 0.05], drive: ['sine', 420, 760, 0.09, 0.06], block: ['square', 190, 60, 0.18, 0.22], steal: ['triangle', 700, 1150, 0.12, 0.14],
  dunk: ['triangle', 130, 36, 0.34, 0.45], bump: ['triangle', 120, 70, 0.1, 0.16], no: ['square', 210, 160, 0.12, 0.07], call: ['square', 760, 980, 0.09, 0.06], horn: ['sawtooth', 330, 310, 0.6, 0.12], go: ['square', 880, 880, 0.2, 0.08],
  point: ['triangle', 523, 1046, 0.28, 0.16], against: ['triangle', 330, 196, 0.3, 0.12], won: ['triangle', 440, 1320, 0.8, 0.25], lost: ['sawtooth', 260, 70, 0.9, 0.14], pick: ['triangle', 420, 520, 0.05, 0.12],
};
export class Sound {
  private c: AudioContext | null = null;
  private last: Record<string, number> = {};
  muted = false;
  /** Browsers only let sound begin from a press. */
  wake(): void {
    try { this.c ??= new AudioContext(); if (this.c.state !== 'running') void this.c.resume(); } catch { /* No sound, then. */ }
  }
  play(name: string, loud = 1): void {
    const n = NOTES[name];
    const c = this.c;
    if (!n || !c || this.muted || c.state !== 'running' || c.currentTime - (this.last[name] ?? -1) < 0.05) return;
    const t = (this.last[name] = c.currentTime);
    const o = c.createOscillator();
    const g = c.createGain();
    o.type = n[0];
    o.frequency.setValueAtTime(n[1], t);
    o.frequency.exponentialRampToValueAtTime(n[2], t + n[3]);
    g.gain.setValueAtTime(Math.max(0.0002, n[4] * loud), t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + n[3]);
    o.connect(g).connect(c.destination);
    o.start(t);
    o.stop(t + n[3]);
  }
}
