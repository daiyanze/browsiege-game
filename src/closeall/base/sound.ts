// Short sounds made on the spot, nothing to load.
/** Wave, from Hz, to Hz, seconds, loudness. */
export type Note = [wave: OscillatorType, from: number, to: number, secs: number, loud: number];

export class Sound<K extends string> {
  private c: AudioContext | null = null;
  private last: Partial<Record<K, number>> = {};
  muted = false;
  constructor(private notes: Record<K, Note>) {}
  /** Browsers only let sound begin from a press. */
  wake(): void {
    try { this.c ??= new AudioContext(); if (this.c.state !== 'running') void this.c.resume(); } catch { /* No sound, then. */ }
  }
  /** `loud` is 1 for what the player does or gets, less for everybody else. */
  play(name: K, loud = 1): void {
    const n = this.notes[name];
    const c = this.c;
    if (!c || this.muted || c.state !== 'running' || c.currentTime - (this.last[name] ?? -1) < 0.045) return;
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
