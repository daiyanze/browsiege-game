// Short sounds made on the spot, nothing to load.
const NOTES: Record<string, [OscillatorType, number, number, number, number]> = {
  // [wave, from Hz, to Hz, seconds, loudness]
  place: ['triangle', 260, 420, 0.1, 0.25], pick: ['triangle', 420, 520, 0.05, 0.12], no: ['square', 150, 110, 0.14, 0.1],
  smash: ['triangle', 150, 50, 0.16, 0.3], punch: ['square', 230, 90, 0.09, 0.13], hook: ['sine', 500, 900, 0.13, 0.12], heart: ['sine', 900, 1250, 0.05, 0.035],
  shot: ['sine', 700, 1000, 0.05, 0.035], blast: ['triangle', 130, 45, 0.18, 0.22], shout: ['square', 520, 700, 0.18, 0.06], cone: ['sawtooth', 900, 500, 0.12, 0.04], line: ['triangle', 320, 140, 0.12, 0.14], dam: ['triangle', 200, 260, 0.08, 0.14], back: ['sine', 300, 1200, 0.25, 0.14], kept: ['square', 300, 300, 0.12, 0.1],
  spikes: ['sawtooth', 700, 300, 0.07, 0.05], fall: ['sine', 620, 70, 0.42, 0.22], die: ['square', 420, 640, 0.05, 0.05], slam: ['triangle', 110, 45, 0.12, 0.25],
  leak: ['sawtooth', 210, 70, 0.4, 0.2], wave: ['square', 330, 440, 0.22, 0.09], clear: ['triangle', 520, 1040, 0.3, 0.2], won: ['triangle', 440, 1320, 0.8, 0.25], lost: ['sawtooth', 260, 50, 0.9, 0.18], raise: ['triangle', 400, 1000, 0.18, 0.2],
};
export class Sound {
  private c: AudioContext | null = null;
  private last: Record<string, number> = {};
  muted = false;
  /** Browsers only let sound begin from a press. */
  wake(): void {
    try { this.c ??= new AudioContext(); if (this.c.state !== 'running') void this.c.resume(); } catch { /* No sound, then. */ }
  }
  play(name: string): void {
    const n = NOTES[name];
    const c = this.c;
    if (!n || !c || this.muted || c.state !== 'running' || c.currentTime - (this.last[name] ?? -1) < 0.05) return;
    this.last[name] = c.currentTime;
    const o = c.createOscillator();
    const g = c.createGain();
    const t = c.currentTime;
    o.type = n[0];
    o.frequency.setValueAtTime(n[1], t);
    o.frequency.exponentialRampToValueAtTime(n[2], t + n[3]);
    g.gain.setValueAtTime(n[4], t);
    g.gain.exponentialRampToValueAtTime(0.001, t + n[3]);
    o.connect(g).connect(c.destination);
    o.start(t);
    o.stop(t + n[3]);
  }
}
