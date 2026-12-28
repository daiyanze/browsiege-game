/** Wave, from Hz, to Hz, seconds, loudness. */
export type Note = [OscillatorType, number, number, number, number];

/** Short sounds made on the spot, nothing to load. */
export class Synth<N extends string> {
  private c: AudioContext | null = null;
  private last: Partial<Record<N, number>> = {};
  muted = false;

  /** The same sound is not played again within `gap` seconds. `end` is how quiet it has become when it stops. */
  constructor(private notes: Record<N, Note>, private gap = 0.045, private end = 0.0001) {}

  /** Browsers only let sound begin from a press: call it in there. */
  wake(): void {
    try { this.c ??= new AudioContext(); if (this.c.state !== 'running') void this.c.resume(); } catch { /* No sound, then. */ }
  }
  /** `loud` is 1 for what the player does or gets, less for the rest of the crowd. */
  play(name: N, loud = 1): void {
    const c = this.c;
    if (!c || this.muted || c.state !== 'running' || c.currentTime - (this.last[name] ?? -1) < this.gap) return;
    const [wave, from, to, secs, loudness] = this.notes[name];
    const t = (this.last[name] = c.currentTime);
    const o = c.createOscillator();
    const g = c.createGain();
    o.type = wave;
    o.frequency.setValueAtTime(from, t);
    o.frequency.exponentialRampToValueAtTime(to, t + secs);
    g.gain.setValueAtTime(loudness * loud, t);
    g.gain.exponentialRampToValueAtTime(this.end, t + secs);
    o.connect(g).connect(c.destination);
    o.start(t);
    o.stop(t + secs);
  }
}
