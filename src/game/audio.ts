// Tiny synthesised sound effects. No audio files are shipped.

export class Sfx {
  muted = false;
  private ctx: AudioContext | null = null;
  private noise: AudioBuffer | null = null;
  private last: Record<string, number> = {};

  private ac(): AudioContext | null {
    if (this.muted) return null;
    if (!this.ctx) {
      try {
        this.ctx = new AudioContext();
        const len = this.ctx.sampleRate * 0.5;
        this.noise = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
        const d = this.noise.getChannelData(0);
        for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
      } catch {
        this.muted = true;
        return null;
      }
    }
    if (this.ctx.state !== 'running') this.ctx.resume().catch(() => {});
    return this.ctx;
  }

  /** Phones only let sound start inside a touch, so this is called from one. */
  wake(): void {
    this.ac();
  }

  private tone(type: OscillatorType, f0: number, f1: number, dur: number, vol: number): void {
    const ac = this.ac();
    if (!ac) return;
    const o = ac.createOscillator();
    const g = ac.createGain();
    o.type = type;
    o.frequency.setValueAtTime(f0, ac.currentTime);
    o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), ac.currentTime + dur);
    g.gain.setValueAtTime(vol, ac.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, ac.currentTime + dur);
    o.connect(g).connect(ac.destination);
    o.start();
    o.stop(ac.currentTime + dur);
  }

  private burst(dur: number, vol: number, freq: number): void {
    const ac = this.ac();
    if (!ac || !this.noise) return;
    const s = ac.createBufferSource();
    s.buffer = this.noise;
    const f = ac.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.setValueAtTime(freq, ac.currentTime);
    f.frequency.exponentialRampToValueAtTime(80, ac.currentTime + dur);
    const g = ac.createGain();
    g.gain.setValueAtTime(vol, ac.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, ac.currentTime + dur);
    s.connect(f).connect(g).connect(ac.destination);
    s.start();
    s.stop(ac.currentTime + dur);
  }

  play(name: 'shot' | 'rocket' | 'boom' | 'hit' | 'crash' | 'coin' | 'punch' | 'ok' | 'fail' | 'siren' | 'door'): void {
    const now = performance.now();
    if (now - (this.last[name] || 0) < 45) return;
    this.last[name] = now;
    switch (name) {
      case 'shot':
        this.tone('square', 720, 140, 0.09, 0.05);
        this.burst(0.07, 0.06, 3000);
        break;
      case 'rocket':
        this.burst(0.35, 0.08, 1200);
        this.tone('sawtooth', 220, 60, 0.3, 0.04);
        break;
      case 'boom':
        this.burst(0.55, 0.22, 900);
        this.tone('sine', 110, 30, 0.5, 0.18);
        break;
      case 'hit':
        this.burst(0.05, 0.05, 1800);
        break;
      case 'crash':
        this.burst(0.3, 0.14, 1400);
        this.tone('triangle', 180, 50, 0.25, 0.08);
        break;
      case 'coin':
        this.tone('square', 880, 1320, 0.08, 0.035);
        break;
      case 'punch':
        this.tone('triangle', 160, 70, 0.09, 0.1);
        break;
      case 'ok':
        this.tone('square', 523, 523, 0.1, 0.04);
        setTimeout(() => this.tone('square', 784, 784, 0.16, 0.04), 100);
        break;
      case 'fail':
        this.tone('sawtooth', 300, 90, 0.4, 0.05);
        break;
      case 'siren':
        this.tone('square', 600, 900, 0.22, 0.025);
        break;
      case 'door':
        this.tone('triangle', 220, 330, 0.07, 0.05);
        break;
    }
  }

  dispose(): void {
    this.ctx?.close().catch(() => {});
    this.ctx = null;
  }
}
