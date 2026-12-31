// What one hears in the lobby: short sounds, and a small band that plays for as long as nobody is in a game. All of it
// is made on the spot. The tune is our own: four chords that go round, a bass that walks, and a bell that makes it up.
import { Synth } from '../../shared/engine';

type Name = 'move' | 'pick' | 'back' | 'here' | 'tick' | 'win' | 'come' | 'go' | 'jump' | 'land' | 'pop' | 'rocket';
const fx = new Synth<Name>({
  move: ['triangle', 620, 700, 0.05, 0.1], pick: [['triangle', 520, 780, 0.09, 0.2], ['triangle', 780, 1040, 0.12, 0.18, 0.07]], back: ['triangle', 520, 330, 0.12, 0.18],
  jump: ['sine', 280, 620, 0.13, 0.1], land: ['sine', 170, 90, 0.08, 0.12],
  here: [['sine', 660, 660, 0.1, 0.12], ['sine', 990, 990, 0.16, 0.1, 0.06]], tick: ['square', 900, 700, 0.03, 0.05],
  pop: [['square', 260, 90, 0.09, 0.2], ['triangle', 880, 1320, 0.16, 0.12, 0.05], ['triangle', 1175, 1760, 0.2, 0.1, 0.12]],
  rocket: [['sine', 320, 1500, 0.5, 0.1], ['square', 140, 50, 0.3, 0.16, 0.5], ['square', 150, 50, 0.3, 0.14, 0.85], ['square', 130, 45, 0.35, 0.14, 1.2]],
  win: [['triangle', 523, 523, 0.12, 0.2], ['triangle', 659, 659, 0.12, 0.2, 0.1], ['triangle', 784, 784, 0.3, 0.2, 0.2]],
  come: [['sine', 440, 660, 0.14, 0.2], ['sine', 660, 880, 0.2, 0.16, 0.12]], go: [['sine', 660, 440, 0.14, 0.2], ['sine', 440, 330, 0.2, 0.16, 0.12]],
}, 0.04);

/** Half a second of rushing air, for the brush. */
const air = (c: AudioContext): AudioBuffer => { const b = c.createBuffer(1, c.sampleRate / 2, c.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; return b; };

const BEAT = 60 / 104;
/** Root of the bass and the notes of the chord above it, as half tones from the A below middle C. */
const CHORDS: [root: number, notes: number[]][] = [[-9, [3, 7, 10, 14]], [-12, [0, 7, 10, 16]], [-7, [5, 8, 12, 15]], [-14, [2, 5, 10, 12]], [-9, [3, 7, 10, 14]], [-4, [8, 12, 15, 19]], [-7, [5, 8, 12, 15]], [-2, [2, 5, 8, 12]]];
const hz = (n: number): number => 220 * 2 ** (n / 12);

class Band {
  private c: AudioContext | null = null;
  private out!: GainNode;
  private noise!: AudioBuffer;
  private timer = 0;
  private next = 0;
  private beat = 0;
  private seed = 7;
  private bell = 10;
  constructor(public level: number) {}
  /** Plays or rests. A browser only lets it begin from a press. */
  play(on: boolean): void {
    if (on && this.level && !this.timer) {
      try {
        if (!this.c) { this.c = new AudioContext(); this.out = this.c.createGain(); this.out.connect(this.c.destination); this.noise = air(this.c); }
        void this.c.resume();
      } catch { return; }
      this.next = this.c.currentTime + 0.1;
      this.timer = window.setInterval(() => this.ahead(), 120);
    } else if ((!on || !this.level) && this.timer) { clearInterval(this.timer); this.timer = 0; void this.c?.suspend(); }
    if (this.c && this.level) this.out.gain.setTargetAtTime((this.level / 10) ** 2 * 1.2, this.c.currentTime, 0.05);
  }
  get playing(): boolean { return !!this.timer; }
  private chance(): number { this.seed = (this.seed * 16807) % 2147483647; return this.seed / 2147483647; }
  private note(type: OscillatorType, f: number, at: number, secs: number, loud: number): void {
    const c = this.c!, o = c.createOscillator(), g = c.createGain();
    o.type = type; o.frequency.value = f;
    g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(loud, at + 0.012); g.gain.exponentialRampToValueAtTime(0.0005, at + secs);
    o.connect(g).connect(this.out);
    o.start(at); o.stop(at + secs + 0.02);
  }
  private brush(at: number, loud: number): void {
    const c = this.c!, s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
    s.buffer = this.noise; f.type = 'highpass'; f.frequency.value = 6500;
    g.gain.setValueAtTime(loud, at); g.gain.exponentialRampToValueAtTime(0.0005, at + 0.09);
    s.connect(f).connect(g).connect(this.out);
    s.start(at); s.stop(at + 0.1);
  }
  private ahead(): void {
    const c = this.c!;
    // Out of sight for a while: no need to catch up.
    if (this.next < c.currentTime) this.next = c.currentTime + 0.05;
    while (this.next < c.currentTime + 0.35) {
      const t = this.next, b = this.beat, [root, notes] = CHORDS[Math.floor(b / 4) % CHORDS.length], after = CHORDS[(Math.floor(b / 4) + 1) % CHORDS.length][0], late = t + BEAT * 0.64;
      this.note('triangle', hz([root, root + 7, root + 12, after + (after > root ? -1 : 1)][b % 4] - 12), t, BEAT * 1.1, 0.42);
      if (b % 2) this.brush(t, 0.22);
      this.brush(late, 0.09);
      if (b % 4 === 1 || (b % 8 === 6 && this.chance() < 0.7)) notes.forEach((n, i) => this.note('sine', hz(n), (b % 4 === 1 ? late : t) + i * 0.008, 0.5, 0.1));
      // The bell rests every other line, so that it stays a song and does not become a machine.
      if (Math.floor(b / 16) % 3 !== 2 && this.chance() < 0.55) {
        const near = notes.flatMap((n) => [n, n + 12]).sort((x, y) => Math.abs(x - this.bell) - Math.abs(y - this.bell));
        this.bell = near[1 + Math.floor(this.chance() * 3)];
        this.note('sine', hz(this.bell + 12), this.chance() < 0.4 ? late : t, 0.75, 0.13);
        this.note('sine', hz(this.bell + 24), t, 0.2, 0.03);
      }
      this.beat++; this.next += BEAT;
    }
  }
}

export const band = new Band(5);
let level = 7, wanted = false, woken = false;
export function volumes(sound: number, music: number): void { level = sound; fx.muted = !sound; band.level = music; if (woken) band.play(wanted); }
/** Gives the sound card to a game, and takes it back. */
export function rests(on: boolean): void { if (on) fx.close(); else if (woken) fx.wake(); }
export const play = (n: Name, loud = 1): void => fx.play(n, loud * (level / 7) ** 1.6);
/** Whether there should be music now. It begins with the first press. */
export function music(on: boolean): void { wanted = on; if (woken) band.play(on); }
for (const type of ['pointerdown', 'pointerup', 'keydown'] as const) addEventListener(type, () => { fx.wake(); woken = true; band.play(wanted && !document.hidden); }, { capture: true, passive: true });
document.addEventListener('visibilitychange', () => { if (woken) band.play(wanted && !document.hidden); });
