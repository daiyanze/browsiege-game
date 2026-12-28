// Sounds made on the spot. They come from the left or the right, and are duller behind a wall.
export class Sound {
  private ac: AudioContext | null = null;
  private out: GainNode | null = null;
  private noise: AudioBuffer | null = null;
  private last = new Map<string, number>();
  muted = false;

  /** Browsers only let sound start from a click or a key, so this is called from one. */
  wake(): void {
    if (!this.ac) {
      try {
        const ac = (this.ac = new AudioContext());
        this.out = ac.createGain();
        this.out.gain.value = this.muted ? 0 : 0.8;
        this.out.connect(ac.createDynamicsCompressor()).connect(ac.destination);
        this.noise = ac.createBuffer(1, ac.sampleRate / 2, ac.sampleRate);
        const d = this.noise.getChannelData(0);
        for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      } catch { return; }
    }
    if (this.ac.state !== 'running') this.ac.resume().catch(() => {});
  }
  mute(on: boolean): void { this.muted = on; if (this.out) this.out.gain.value = on ? 0 : 0.8; }

  /** `v` is how loud, 0 to 1, `side` from -1 left to 1 right, `wall` whether something stands between. */
  play(name: string, v = 1, side = 0, wall = false, tune = 1): void {
    const ac = this.ac;
    if (!ac || this.muted || ac.state !== 'running' || v < 0.03) return;
    const now = ac.currentTime;
    if (now - (this.last.get(name + tune) ?? -1) < 0.03) return;
    this.last.set(name + tune, now);
    const pan = ac.createStereoPanner(), dull = ac.createBiquadFilter();
    pan.pan.value = Math.max(-0.9, Math.min(0.9, side));
    dull.type = 'lowpass';
    dull.frequency.value = wall ? 900 : 20000;
    dull.connect(pan).connect(this.out!);
    const env = (vol: number, dur: number, wait: number): GainNode => {
      const g = ac.createGain();
      g.gain.setValueAtTime(0.0001, now);
      g.gain.setValueAtTime(vol * v, now + wait);
      g.gain.exponentialRampToValueAtTime(0.0006, now + wait + dur);
      g.connect(dull);
      return g;
    };
    const tone = (type: OscillatorType, a: number, b: number, dur: number, vol: number, wait = 0): void => {
      const o = ac.createOscillator();
      o.type = type;
      o.frequency.setValueAtTime(a * tune, now + wait);
      o.frequency.exponentialRampToValueAtTime(Math.max(20, b * tune), now + wait + dur);
      o.connect(env(vol, dur, wait));
      o.start(now + wait);
      o.stop(now + wait + dur);
    };
    const hiss = (dur: number, vol: number, from: number, to = 80, wait = 0): void => {
      const s = ac.createBufferSource(), f = ac.createBiquadFilter();
      s.buffer = this.noise;
      f.type = 'lowpass';
      f.frequency.setValueAtTime(from * tune, now + wait);
      f.frequency.exponentialRampToValueAtTime(to, now + wait + dur);
      s.connect(f).connect(env(vol, dur, wait));
      s.start(now + wait);
      s.stop(now + wait + dur);
    };
    switch (name) {
      case 'small': tone('square', 760, 180, 0.06, 0.12); hiss(0.1, 0.35, 5200); break;
      case 'rifle': tone('square', 430, 90, 0.07, 0.14); hiss(0.1, 0.4, 3400); break;
      case 'shells': hiss(0.3, 0.75, 2600); tone('sine', 160, 42, 0.2, 0.5); break;
      case 'load': tone('sawtooth', 180, 1400, 0.4, 0.07); break;
      case 'beam': tone('sawtooth', 1900, 90, 0.45, 0.22); hiss(0.35, 0.6, 7000, 200); tone('sine', 120, 38, 0.3, 0.5); break;
      case 'swing': hiss(0.16, 0.22, 900, 3000); break;
      case 'throw': hiss(0.14, 0.16, 700, 2200); break;
      case 'heavy': tone('square', 420, 70, 0.12, 0.2); hiss(0.2, 0.65, 3800); tone('sine', 150, 45, 0.16, 0.4); break;
      case 'fast': tone('square', 600, 160, 0.045, 0.1); hiss(0.07, 0.32, 4400); break;
      case 'snipe': tone('sawtooth', 700, 60, 0.2, 0.2); hiss(0.42, 0.75, 5200, 150); tone('sine', 130, 40, 0.24, 0.45); break;
      case 'hush': hiss(0.06, 0.16, 2600); tone('sine', 900, 400, 0.03, 0.05); break;
      case 'switch': tone('square', 900, 900, 0.02, 0.06); tone('square', 1200, 1200, 0.03, 0.06, 0.09); break;
      case 'bounce': tone('triangle', 900, 620, 0.05, 0.16); break;
      case 'white': hiss(0.35, 0.8, 9000, 900); tone('sine', 3200, 2900, 1.1, 0.12); break;
      case 'smoke': hiss(1.4, 0.3, 1800, 500); break;
      case 'step': tone('sine', 120, 60, 0.05, 0.16); hiss(0.05, 0.14, 800); break;
      case 'jump': hiss(0.08, 0.1, 1200); break;
      case 'hit': tone('triangle', 1250, 900, 0.05, 0.2); break;
      case 'head': tone('triangle', 1900, 1500, 0.09, 0.3); tone('triangle', 2500, 2500, 0.12, 0.14, 0.05); break;
      case 'hurt': tone('sawtooth', 190, 80, 0.12, 0.2); hiss(0.1, 0.25, 900); break;
      case 'kill': tone('triangle', 700, 700, 0.07, 0.18); tone('triangle', 1050, 1050, 0.14, 0.18, 0.07); break;
      case 'fall': hiss(0.22, 0.3, 700); tone('square', 240, 50, 0.2, 0.08); break;
      case 'reload': tone('square', 1100, 700, 0.03, 0.06); tone('square', 700, 1200, 0.04, 0.06, 0.55); break;
      case 'dry': tone('square', 1500, 1300, 0.02, 0.07); break;
      case 'take': tone('square', 800, 1000, 0.03, 0.05); break;
      case 'plant': case 'unplug': for (let i = 0; i < 5; i++) tone('square', 1300 + i * 90, 1300 + i * 90, 0.04, 0.07, i * 0.17); break;
      case 'beep': tone('square', 1750, 1750, 0.06, 0.13); break;
      case 'boom': hiss(0.5, 0.9, 1600); tone('sine', 110, 30, 0.45, 0.7); break;
      case 'blast': hiss(0.5, 1, 2400); tone('sine', 90, 24, 1.4, 1); tone('sawtooth', 70, 25, 0.9, 0.3); break;
      case 'buy': tone('triangle', 620, 620, 0.06, 0.16); tone('triangle', 930, 930, 0.1, 0.16, 0.06); break;
      case 'no': tone('square', 220, 180, 0.12, 0.08); break;
      case 'live': for (const [i, f] of [523, 784].entries()) tone('square', f, f, 0.12, 0.1, i * 0.12); break;
      case 'set': for (let i = 0; i < 3; i++) tone('square', 880, 660, 0.14, 0.12, i * 0.2); break;
      case 'win': for (const [i, f] of [523, 659, 784, 1046].entries()) tone('triangle', f, f, 0.32, 0.2, i * 0.12); break;
      case 'lose': for (const [i, f] of [330, 262, 208].entries()) tone('sawtooth', f, f * 0.96, 0.4, 0.1, i * 0.2); break;
    }
  }
}
