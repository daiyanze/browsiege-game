// Sounds made on the spot, louder the closer they are.
export class Sound {
  muted = false;
  private ctx: AudioContext | null = null;
  private out: GainNode | null = null;
  private noise: AudioBuffer | null = null;
  private last: Record<string, number> = {};
  private beatAt = 0;

  /** Browsers only let sound start from a click or a touch, so this is called from one. */
  wake(): void {
    if (!this.ctx) {
      try {
        const ac = (this.ctx = new AudioContext());
        this.out = ac.createGain();
        this.out.gain.value = this.muted ? 0 : 0.8;
        const lid = ac.createDynamicsCompressor();
        this.out.connect(lid).connect(ac.destination);
        this.noise = ac.createBuffer(1, ac.sampleRate / 2, ac.sampleRate);
        const d = this.noise.getChannelData(0);
        for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      } catch { return; }
    }
    if (this.ctx.state !== 'running') this.ctx.resume().catch(() => {});
  }
  mute(on: boolean): void {
    this.muted = on;
    if (this.out) this.out.gain.value = on ? 0 : 0.8;
  }
  private env(vol: number, dur: number, wait: number): GainNode {
    const ac = this.ctx!;
    const g = ac.createGain();
    g.gain.setValueAtTime(0.0001, ac.currentTime);
    g.gain.setValueAtTime(vol, ac.currentTime + wait);
    g.gain.exponentialRampToValueAtTime(0.0008, ac.currentTime + wait + dur);
    g.connect(this.out!);
    return g;
  }
  private tone(type: OscillatorType, a: number, b: number, dur: number, vol: number, wait = 0): void {
    const ac = this.ctx!;
    const o = ac.createOscillator();
    o.type = type;
    o.frequency.setValueAtTime(a, ac.currentTime + wait);
    o.frequency.exponentialRampToValueAtTime(Math.max(20, b), ac.currentTime + wait + dur);
    o.connect(this.env(vol, dur, wait));
    o.start(ac.currentTime + wait);
    o.stop(ac.currentTime + wait + dur);
  }
  private hiss(dur: number, vol: number, freq: number, to = 80): void {
    const ac = this.ctx!;
    const s = ac.createBufferSource();
    s.buffer = this.noise;
    const f = ac.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.setValueAtTime(freq, ac.currentTime);
    f.frequency.exponentialRampToValueAtTime(to, ac.currentTime + dur);
    s.connect(f).connect(this.env(vol, dur, 0));
    s.start();
    s.stop(ac.currentTime + dur);
  }
  /** v from 0 to 1 is how near it is. */
  play(name: string, v = 1): void {
    const ac = this.ctx;
    if (!ac || this.muted || ac.state !== 'running' || v < 0.05) return;
    const now = ac.currentTime;
    if (now - (this.last[name] ?? -1) < 0.04) return;
    this.last[name] = now;
    if (name === 'rifle') { this.tone('square', 520, 110, 0.08, 0.05 * v); this.hiss(0.08, 0.13 * v, 3200); }
    else if (name === 'smg') { this.tone('square', 680, 160, 0.05, 0.04 * v); this.hiss(0.05, 0.1 * v, 4200); }
    else if (name === 'shotgun') { this.hiss(0.26, 0.32 * v, 2200); this.tone('sine', 150, 45, 0.18, 0.2 * v); }
    else if (name === 'capsLock' || name === 'cursor' || name === 'firewall') { this.hiss(0.2, 0.24 * v, name === 'cursor' ? 4200 : 2600); this.tone('sine', name === 'cursor' ? 260 : 190, 50, 0.18, 0.18 * v); }
    else if (name === 'massMail') { this.hiss(0.18, 0.24 * v, 2600); this.tone('sine', 170, 50, 0.13, 0.15 * v); }
    else if (name === 'copyPaste' || name === 'endless') { this.tone('square', name === 'endless' ? 760 : 600, 170, 0.045, 0.035 * v); this.hiss(0.045, 0.09 * v, 4600); }
    else if (name === 'magnifier' || name === 'flooder') { this.tone('square', name === 'flooder' ? 380 : 560, 100, 0.08, 0.05 * v); this.hiss(0.09, 0.14 * v, 2900); }
    else if (name === 'byte') { this.tone('square', 1180, 1180, 0.03, 0.035 * v); this.tone('square', 1760, 1760, 0.05, 0.035 * v, 0.035); }
    else if (name === 'buy') { this.tone('square', 660, 660, 0.05, 0.06 * v); this.tone('square', 990, 990, 0.05, 0.06 * v, 0.06); this.tone('square', 1320, 1320, 0.1, 0.06 * v, 0.12); }
    else if (name === 'nade') this.tone('triangle', 500, 260, 0.2, 0.08 * v);
    else if (name === 'hammer') { this.tone('sine', 170, 55, 0.16, 0.18 * v); this.hiss(0.1, 0.12 * v, 1600); }
    else if (name === 'shield') this.tone('triangle', 420, 470, 0.05, 0.025 * v);
    else if (name === 'rocket') { this.hiss(0.4, 0.2 * v, 900, 3200); this.tone('sawtooth', 120, 60, 0.2, 0.08 * v); }
    else if (name === 'boom') { this.hiss(0.6, 0.38 * v, 1400); this.tone('sine', 110, 28, 0.45, 0.32 * v); }
    else if (name === 'dart') this.tone('triangle', 1300, 500, 0.12, 0.07 * v);
    else if (name === 'loadBeam') { this.tone('sawtooth', 220, 1400, 0.1, 0.07 * v); this.tone('square', 1500, 240, 0.24, 0.06 * v, 0.08); }
    else if (name === 'pinMine') this.tone('square', 900, 600, 0.05, 0.05 * v);
    else if (name === 'webCrawler') { this.tone('square', 500, 900, 0.06, 0.05 * v); this.tone('square', 700, 1200, 0.06, 0.05 * v, 0.08); }
    else if (name === 'wifiRouter') { this.tone('sine', 700, 1100, 0.12, 0.09 * v); this.tone('sine', 1100, 1700, 0.18, 0.07 * v, 0.09); }
    else if (name === 'scrollSaw') this.tone('sawtooth', 150, 190, 0.1, 0.05 * v);
    else if (name === 'lagGun') this.tone('sawtooth', 900, 260, 0.09, 0.05 * v);
    else if (name === 'hit') this.hiss(0.04, 0.05 * v, 1500);
    else if (name === 'pop') { this.tone('square', 300, 60, 0.12, 0.05 * v); this.hiss(0.16, 0.1 * v, 1200); }
    else if (name === 'floor') { this.tone('sawtooth', 190, 40, 0.5, 0.12 * v); this.hiss(0.2, 0.12 * v, 700); }
    else if (name === 'turned') { this.tone('sawtooth', 130, 420, 0.5, 0.09 * v); this.tone('sawtooth', 420, 70, 0.7, 0.1 * v, 0.45); this.hiss(0.7, 0.1 * v, 900); }
    else if (name === 'leap') this.tone('sawtooth', 90, 300, 0.25, 0.1 * v);
    else if (name === 'jump') this.tone('triangle', 260, 520, 0.12, 0.07 * v);
    else if (name === 'land') this.hiss(0.05, 0.08 * v, 700);
    else if (name === 'fell') this.tone('triangle', 620, 90, 0.55, 0.12 * v);
    else if (name === 'claw') this.hiss(0.1, 0.12 * v, 5200, 900);
    else if (name === 'reload') { this.tone('square', 1100, 700, 0.03, 0.03 * v); this.tone('square', 700, 1200, 0.04, 0.03 * v, 0.22); }
    else if (name === 'pick') { this.tone('triangle', 620, 620, 0.08, 0.09 * v); this.tone('triangle', 930, 930, 0.14, 0.09 * v, 0.08); }
    else if (name === 'freeze') { this.tone('sine', 1900, 500, 0.5, 0.1 * v); this.hiss(0.5, 0.12 * v, 7000, 1500); }
    else if (name === 'wall') { this.hiss(0.7, 0.22 * v, 900, 200); this.tone('sawtooth', 70, 140, 0.4, 0.08 * v); }
    else if (name === 'gift-dart') this.tone('triangle', 900, 1500, 0.06, 0.035 * v);
    else if (name === 'gift-rooster') { this.tone('sawtooth', 620, 980, 0.14, 0.07 * v); this.tone('sawtooth', 980, 700, 0.4, 0.07 * v, 0.14); }
    else if (name === 'gift-rabbit' || name === 'gift-panda' || name === 'gift-chameleon' || name === 'gift-kangaroo') { this.tone('sine', 420, 1300, 0.18, 0.09 * v); }
    else if (name === 'gift-croc' || name === 'gift-crab' || name === 'gift-lion') { this.hiss(0.07, 0.16 * v, 5200, 900); this.tone('square', 240, 90, 0.09, 0.06 * v); }
    else if (name === 'gift-elephant') this.hiss(0.9, 0.12 * v, 500, 2600);
    else if (name === 'gift-gorilla' || name === 'gift-goat' || name === 'gift-frog' || name === 'gift-duck' || name === 'gift-raccoon') { this.tone('sine', 150, 42, 0.24, 0.24 * v); this.hiss(0.2, 0.16 * v, 1100); }
    else if (name.startsWith('gift-')) { this.tone('triangle', 330, 660, 0.12, 0.06 * v); this.hiss(0.16, 0.08 * v, 2600); }
    else if (name === 'hold') for (let i = 0; i < 3; i++) this.tone('square', 440, 440, 0.16, 0.06, i * 0.24);
    else if (name === 'open') [523, 659, 784, 1046].forEach((f, i) => this.tone('triangle', f, f, 0.22, 0.12, i * 0.1));
    else if (name === 'win') [523, 659, 784, 1046, 1318].forEach((f, i) => this.tone('triangle', f, f, 0.4, 0.13, i * 0.13));
    else if (name === 'lose') [330, 262, 208, 131].forEach((f, i) => this.tone('sawtooth', f, f * 0.96, 0.5, 0.07, i * 0.24));
    else if (name === 'click') { this.tone('square', 1500, 900, 0.03, 0.12); this.tone('square', 900, 1500, 0.03, 0.1, 0.09); }
  }
  /** A pulse under the holds, faster towards their end. */
  beat(share: number): void {
    const ac = this.ctx;
    if (!ac || this.muted || ac.state !== 'running' || ac.currentTime < this.beatAt) return;
    this.beatAt = ac.currentTime + 0.62 - 0.26 * share;
    this.tone('sine', 95, 38, 0.2, 0.26);
    this.tone('sine', 75, 34, 0.16, 0.14, 0.17);
  }
}
