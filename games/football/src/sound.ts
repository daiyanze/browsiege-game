// What the football sounds like: short sounds from the engine, and a crowd that rises with the attack.
import { Synth, type Note } from '../../../shared/engine';

const NOTES = {
  // [wave, from Hz, to Hz, seconds, loudness]
  kick: ['triangle', 190, 62, 0.1, 0.34], hard: ['triangle', 230, 46, 0.17, 0.55], touch: ['sine', 150, 90, 0.05, 0.12], bounce: ['sine', 120, 60, 0.07, 0.14],
  post: ['triangle', 1240, 1050, 0.42, 0.24], net: ['sawtooth', 900, 160, 0.16, 0.05], whistle: ['square', 2350, 2230, 0.26, 0.05], long: ['square', 2350, 2180, 0.7, 0.055],
  tackle: ['square', 170, 60, 0.09, 0.12], slide: ['sawtooth', 320, 90, 0.22, 0.05], save: ['triangle', 320, 120, 0.12, 0.35], goal: ['triangle', 440, 1320, 0.8, 0.24], sad: ['sawtooth', 260, 60, 0.8, 0.1], pick: ['triangle', 420, 520, 0.05, 0.12],
} satisfies Record<string, Note>;
export const sound = new Synth(NOTES);

/** The murmur of the stands: noise, and nothing but its loudness and brightness changes. */
class Crowd {
  /** How loud the player wants it. */
  level = 1;
  private c: AudioContext | null = null;
  private gain!: GainNode;
  private tone!: BiquadFilterNode;
  private roar = 0;
  /** Turns the sound card off once the crowd has faded. */
  private off = 0;
  wake(): void {
    try {
      clearTimeout(this.off);
      if (this.c) { if (this.c.state !== 'running') void this.c.resume(); return; }
      const c = (this.c = new AudioContext());
      const n = c.sampleRate * 3;
      const b = c.createBuffer(1, n, c.sampleRate);
      const d = b.getChannelData(0);
      let v = 0;
      for (let i = 0; i < n; i++) { v = v * 0.965 + (Math.random() * 2 - 1) * 0.12; d[i] = v * (0.8 + 0.2 * Math.sin((i / n) * Math.PI * 2 * 5)); }
      const src = c.createBufferSource();
      src.buffer = b;
      src.loop = true;
      this.tone = c.createBiquadFilter();
      this.tone.type = 'bandpass';
      this.tone.Q.value = 0.6;
      this.gain = c.createGain();
      this.gain.gain.value = 0;
      src.connect(this.tone).connect(this.gain).connect(c.destination);
      src.start();
    } catch { /* No crowd, then. */ }
  }
  /** `heat` is from 0 to 1. `cheer` adds a roar that dies away. Call once a frame. */
  set(heat: number, dt: number, cheer = 0): void {
    this.roar = Math.max(cheer, this.roar - dt * 0.28);
    if (!this.c) return;
    if (this.off) { clearTimeout(this.off); this.off = 0; void this.c.resume(); }
    if (this.c.state !== 'running') return;
    const t = this.c.currentTime;
    this.gain.gain.setTargetAtTime(sound.muted ? 0 : (0.05 + heat * 0.09 + this.roar * 0.3) * this.level, t, 0.18);
    this.tone.frequency.setTargetAtTime(480 + heat * 260 + this.roar * 420, t, 0.2);
  }
  hush(): void {
    if (!this.c) return;
    this.gain.gain.setTargetAtTime(0, this.c.currentTime, 0.1);
    clearTimeout(this.off);
    this.off = window.setTimeout(() => { void this.c?.suspend(); }, 1000);
  }
}
export const crowd = new Crowd();
