// The music behind a round. A game writes its songs as text in its own src/music.ts and says in its loop what is to be
// heard; everything is made on the spot, so there is nothing to load. How loud it is stands on the page of settings
// (settings.ts finds it by itself), and where a game has no such page the music is silent when its sounds are.
import { Music, type Tune } from '../engine';

/** Plays one note into `to`: when, how high in Hz, for how many seconds, how loud. */
type Voice = (c: BaseAudioContext, to: AudioNode, at: number, hz: number, secs: number, loud: number) => void;
/**
 * One instrument and what it plays, over and over. The song is as long as its longest part. In `notes` a note is `F#4`, several at once are
 * `C4+E4+G4`, `x` is a hit of a drum and `.` a rest. `:3` behind it makes it three times as long. `|` is for the eye.
 */
export interface Part { voice: keyof typeof VOICES; loud: number; notes: string; /** How many sixteenths a note without a number lasts, 2 by itself. */ by?: number; /** How much of it goes to the echo, 0 to 1. */ echo?: number }
export interface Song { /** Beats in a minute, four to a bar. */ bpm: number; parts: readonly Part[]; /** How much later every other eighth comes, 0 to 0.5 of an eighth. */ swing?: number; /** Half tones up. */ up?: number }

const BAR = 16, TONES: Record<string, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
/** How many Hz `F#4` is. */
export function pitch(name: string): number {
  const m = /^([A-G])([#b]?)([1-7])$/.exec(name);
  if (!m) throw new Error(`No note: ${name}`);
  return 440 * 2 ** ((TONES[m[1]] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0) + 12 * (+m[3] - 4) - 9) / 12);
}
/** What begins at each sixteenth: how high, 0 for a drum, and for how many sixteenths. */
export function read(notes: string, by = 2): [hz: number[], steps: number][][] {
  const out: [number[], number][][] = [];
  for (const word of notes.split(/[\s|]+/).filter(Boolean)) {
    const [what, n = '1'] = word.split(':'), steps = +n * by, at = out.length;
    if (!(steps >= 1) || steps % 1) throw new Error(`No length: ${word}`);
    for (let i = 0; i < steps; i++) out.push([]);
    if (what !== '.') out[at].push([what === 'x' ? [0] : what.split('+').map(pitch), steps]);
  }
  if (!out.length || out.length % BAR) throw new Error(`Not whole bars: ${notes.slice(0, 60)}`);
  return out;
}

const airs = new WeakMap<BaseAudioContext, AudioBuffer>();
function air(c: BaseAudioContext): AudioBuffer {
  let b = airs.get(c);
  if (!b) { b = c.createBuffer(1, c.sampleRate / 2, c.sampleRate); const d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; airs.set(c, b); }
  return b;
}
/** Shut until its note begins: a note can begin a sample before its loudness does, and that one sample would click. */
const shut = (c: BaseAudioContext): GainNode => { const g = c.createGain(); g.gain.value = 0; return g; };
function tone(c: BaseAudioContext, to: AudioNode, wave: OscillatorType, hz: number, at: number, secs: number, loud: number, soft = 0.006, hold = 0): void {
  const o = c.createOscillator(), g = shut(c), end = at + Math.max(secs, soft + 0.03);
  o.type = wave; o.frequency.value = hz;
  g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(loud, at + soft);
  if (hold) g.gain.setValueAtTime(loud, Math.max(at + soft, at + secs * hold));
  g.gain.exponentialRampToValueAtTime(0.0005, end);
  o.connect(g).connect(to); o.start(at); o.stop(end + 0.01);
}
function rush(c: BaseAudioContext, to: AudioNode, kind: BiquadFilterType, hz: number, at: number, secs: number, loud: number): void {
  const s = c.createBufferSource(), f = c.createBiquadFilter(), g = shut(c);
  s.buffer = air(c); f.type = kind; f.frequency.value = hz;
  g.gain.setValueAtTime(loud, at); g.gain.exponentialRampToValueAtTime(0.0005, at + secs);
  s.connect(f).connect(g).connect(to); s.start(at, Math.random() * 0.2); s.stop(at + secs + 0.01);
}
const VOICES = {
  /** A round bass that is plucked. */
  bass: (c, to, at, hz, secs, loud) => { tone(c, to, 'triangle', hz, at, secs * 1.05, loud, 0.008, 0.5); tone(c, to, 'sine', hz * 2, at, secs * 0.5, loud * 0.25); },
  /** The tune. */
  bell: (c, to, at, hz, secs, loud) => { tone(c, to, 'sine', hz, at, secs + 0.5, loud, 0.006); tone(c, to, 'sine', hz * 2, at, secs * 0.6 + 0.1, loud * 0.28, 0.004); },
  /** Chords, soft. */
  keys: (c, to, at, hz, secs, loud) => { tone(c, to, 'triangle', hz, at, secs * 1.15, loud, 0.012, 0.2); tone(c, to, 'sine', hz * 2, at, secs * 0.4, loud * 0.2, 0.008); },
  /** Drums. */
  kick: (c, to, at, _, _secs, loud) => { const o = c.createOscillator(), g = shut(c); o.frequency.setValueAtTime(150, at); o.frequency.exponentialRampToValueAtTime(44, at + 0.11); g.gain.setValueAtTime(loud, at); g.gain.exponentialRampToValueAtTime(0.0005, at + 0.24); o.connect(g).connect(to); o.start(at); o.stop(at + 0.25); },
  hat: (c, to, at, _, _secs, loud) => rush(c, to, 'highpass', 7500, at, 0.045, loud),
  brush: (c, to, at, _, _secs, loud) => rush(c, to, 'highpass', 4500, at, 0.16, loud),
} satisfies Record<string, Voice>;

/** What the echo of a song hangs on, for as long as the song is heard. */
const echoes = new WeakMap<AudioNode, AudioNode>();
function echo(out: GainNode, secs: number): AudioNode {
  let d = echoes.get(out);
  if (!d) {
    const c = out.context, late = c.createDelay(1), back = c.createGain(), f = c.createBiquadFilter();
    late.delayTime.value = Math.min(1, secs); back.gain.value = 0.34; f.type = 'lowpass'; f.frequency.value = 2200;
    late.connect(f).connect(back).connect(late); f.connect(out);
    echoes.set(out, (d = late));
  }
  return d;
}
/** A song as the engine plays it, a sixteenth at a time. `steps` is how long it is until it begins again. */
export function song({ bpm, parts, swing = 0, up = 0 }: Song): Tune & { steps: number } {
  const secs = 15 / bpm, lines = parts.map((p) => ({ ...p, at: read(p.notes, p.by) })), steps = Math.max(...lines.map((l) => l.at.length)), shift = 2 ** (up / 12);
  return {
    secs, steps,
    beat(n, at, out) {
      const c = out.context, when = at + (n % 4 > 1 ? swing * secs * 2 : 0);
      // Each round of the song begins all parts anew.
      for (const l of lines) for (const [hz, long] of l.at[(n % steps) % l.at.length]) for (const f of hz) {
        const play: Voice = VOICES[l.voice];
        play(c, out, when, f * shift, long * secs, l.loud);
        if (l.echo) play(c, echo(out, secs * 3), when, f * shift, long * secs, l.loud * l.echo);
      }
    },
  };
}

/** A chord is a bar: two notes of the bass, and what the keys play. */
export type Chord = readonly [low: string, other: string, keys: string];
/**
 * The way all games sound: something slow with soft keys, a bell now and then and a brush (Grant 2027-01-01: of four ways to sound the one to
 * keep). `verse` and `bridge` are eight chords each, by name, with the tune of the bell above them. First the verse comes without the bell,
 * then with it, then the bridge and the verse again. `steady` is for when more goes on: the drums keep the beat, nothing gets harsh.
 */
export function slow<C extends string>({ bpm, chords, verse, bridge, steady = false, up }: { bpm: number; chords: Record<C, Chord>; verse: [chords: NoInfer<C>[], tune: string]; bridge: [chords: NoInfer<C>[], tune: string]; steady?: boolean; up?: number }): Song {
  const all = [...verse[0], ...verse[0], ...bridge[0], ...verse[0]].map((c) => chords[c]), rest = '.:8 | '.repeat(verse[0].length);
  return { bpm, up, swing: 0.28, parts: [
    { voice: 'bass', loud: 0.22, notes: all.map(([low, other]) => (steady ? `${low}:2 ${low}:2 ${other}:2 ${low}:2` : `${low}:3 ${low} ${other}:4`)).join(' | ') },
    { voice: 'keys', loud: 0.05, echo: 0.2, notes: all.map(([, , keys], i) => (i % 2 ? `. ${keys}:3 . ${keys}:3` : `${keys}:5 ${keys}:3`)).join(' | ') },
    { voice: 'bell', loud: 0.085, echo: 0.4, notes: `${rest}${verse[1]} | ${bridge[1]} | ${verse[1]}` },
    { voice: 'kick', loud: 0.18, notes: steady ? 'x:2 . x x:2 . x' : 'x:4 . x x:2' }, { voice: 'brush', loud: steady ? 0.06 : 0.05, notes: '.:2 x:2 .:2 x x' }, { voice: 'hat', loud: 0.018, notes: 'x x x x x x x x' },
  ] };
}

/** What is heard of a chord above its bass, in half tones. */
const KINDS: Record<string, readonly number[]> = { maj7: [4, 7, 11], maj9: [4, 7, 11, 14], 6: [4, 7, 9, 14], m7: [0, 3, 7, 10], m6: [0, 3, 7, 9], 9: [4, 7, 10, 14], '7b9': [4, 7, 10, 13], sus: [0, 5, 7, 10], m7b5: [0, 3, 6, 10], dim7: [0, 3, 6, 9] };
const NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'], note = (n: number): string => `${NAMES[n % 12]}${Math.floor(n / 12) - 1}`;
/** `Dm7`, `G9`, `Bbmaj7`: the keys stay between F3 and E4, so that one chord goes smoothly into the next. */
export function chord(name: string): Chord {
  const m = /^([A-G])([#b]?)(.+)$/.exec(name), kind = m && KINDS[m[3]];
  if (!m || !kind) throw new Error(`No chord: ${name}`);
  const root = (TONES[m[1]] + (m[2] === '#' ? 1 : m[2] === 'b' ? 11 : 0)) % 12, low = 38 + ((root + 10) % 12), fifth = kind.includes(6) ? 6 : 7;
  return [note(low), note(low + fifth - 12 >= 38 ? low + fifth - 12 : low + fifth), [...new Set(kind.map((k) => 53 + ((root + k + 7) % 12)))].sort((a, b) => a - b).map(note).join('+')];
}
/** The same as `slow`, written in one line for eight bars: `Dm7 E5:3 C5 A4:4 | G9 …`, each bar with its chord and what the bell plays above it. */
export function ballad(bpm: number, verse: string, bridge: string, more: { steady?: boolean; up?: number } = {}): Song {
  const chords: Record<string, Chord> = {};
  const half = (text: string): [string[], string] => {
    const bars = text.split('|').map((b) => b.trim().split(/\s+/));
    for (const [c] of bars) chords[c] ??= chord(c);
    return [bars.map(([c]) => c), bars.map(([, ...tune]) => tune.join(' ')).join(' | ')];
  };
  return slow({ bpm, chords, verse: half(verse), bridge: half(bridge), ...more });
}

/** How long a bit of music is heard after somebody set how loud it is, in milliseconds. */
const TASTE = 2500;
export class GameMusic<N extends string = string> extends Music<N> {
  private first: N;
  private until = 0;
  private ears = new AbortController();
  private pages: { off: Element[]; rest: Element[]; game: Element | null } | null = null;
  constructor(songs: Record<N, Song>, private sound: { muted: boolean }, volume = 0.5) {
    super(Object.fromEntries(Object.entries<Song>(songs).map(([k, s]) => [k, song(s)])) as unknown as Record<N, Tune>, volume);
    this.first = Object.keys(songs)[0] as N;
    // A browser lets sound begin from a press alone, and Safari only when the finger leaves.
    for (const e of ['pointerup', 'touchend', 'keydown', 'click']) document.addEventListener(e, () => { if (this.now && !this.muted) this.wake(); }, { capture: true, passive: true, signal: this.ears.signal });
  }
  /** Says in every picture what is to be heard, or null for nothing, and whether the round is paused. */
  scene(name: N | null, paused = false): void {
    const taste = performance.now() < this.until;
    if (taste) { name ??= this.now ?? this.first; paused = false; }
    this.muted = this.sound.muted;
    if (name === null) { if (this.now !== null) this.stop(0.8); } else if (name !== this.now) { this.play(name, this.now === null ? 0.3 : 1); if (!this.muted) this.wake(); }
    this.hold(paused && name !== null);
  }
  /** The same for a game whose pages have the usual ids: nothing on the title and at the end, a rest on the page of the pause and while one looks something up. */
  page(name: N): void {
    const of = (...ids: string[]) => ids.map((id) => document.getElementById(id)).filter((e) => !!e), seen = (e: Element) => !e.closest('[hidden]');
    const p = (this.pages ??= { off: of('title', 'load', 'cast', 'maps', 'outfit', 'done'), rest: of(document.getElementById('paused') ? 'paused' : 'pause', 'rules', 'look'), game: document.getElementById('game') });
    if (p.off.some(seen)) return this.scene(null);
    const rest = p.rest.some(seen);
    this.scene(rest ? this.now : p.game && !seen(p.game) ? null : name, rest);
  }
  /** For a game that goes and leaves its page as it was. */
  override close(): void { this.ears.abort(); super.close(); }
  /** Lets a bit of it be heard although the round is paused or has not begun. */
  taste(): void { this.until = performance.now() + TASTE; this.wake(); }
}

/** The music of this page, for the page of settings. */
let here: GameMusic | null = null;
declare global { interface Window { gameMusic?: GameMusic } }
export const musicHere = (): GameMusic | null => here;
/** Make it once, before `gameSettings`. The first song is the one that is heard when its loudness is set. */
export function gameMusic<N extends string>(songs: Record<N, Song>, sound: { muted: boolean }, volume?: number): GameMusic<N> {
  const m = new GameMusic<N>(songs, sound, volume);
  // On the window for the tests.
  here = window.gameMusic = m as unknown as GameMusic;
  return m;
}
