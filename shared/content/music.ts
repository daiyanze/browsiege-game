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
export interface Song { /** Beats in a minute. */ bpm: number; /** How many beats a bar has, 4 by itself. */ beats?: number; parts: readonly Part[]; /** How much later every other eighth comes, 0 to 0.5 of an eighth. */ swing?: number; /** Half tones up. */ up?: number }

const TONES: Record<string, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
/** How many Hz `F#4` is. */
export function pitch(name: string): number {
  const m = /^([A-G])([#b]?)([1-7])$/.exec(name);
  if (!m) throw new Error(`No note: ${name}`);
  return 440 * 2 ** ((TONES[m[1]] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0) + 12 * (+m[3] - 4) - 9) / 12);
}
/** What begins at each sixteenth: how high, 0 for a drum, and for how many sixteenths. */
export function read(notes: string, by = 2, bar = 16): [hz: number[], steps: number][][] {
  const out: [number[], number][][] = [];
  for (const word of notes.split(/[\s|]+/).filter(Boolean)) {
    const [what, n = '1'] = word.split(':'), steps = +n * by, at = out.length;
    if (!(steps >= 1) || steps % 1) throw new Error(`No length: ${word}`);
    for (let i = 0; i < steps; i++) out.push([]);
    if (what !== '.') out[at].push([what === 'x' ? [0] : what.split('+').map(pitch), steps]);
  }
  if (!out.length || out.length % bar) throw new Error(`Not whole bars: ${notes.slice(0, 60)}`);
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
/** A note of something that is plucked or struck, made once for each height and then only played again. Half as fine as the sound card is enough for these, and takes half as long. */
const HALF = 24000;
const struck = new WeakMap<BaseAudioContext, Map<string, AudioBuffer>>();
function strike(c: BaseAudioContext, to: AudioNode, name: string, hz: number, at: number, secs: number, loud: number, ring: number, make: (d: Float32Array, rate: number) => void): void {
  let all = struck.get(c);
  if (!all) struck.set(c, (all = new Map()));
  const key = `${name} ${hz.toFixed(1)}`;
  let b = all.get(key);
  if (!b) { b = c.createBuffer(1, Math.ceil(HALF * ring), HALF); make(b.getChannelData(0), HALF); all.set(key, b); }
  const s = c.createBufferSource(), g = shut(c), end = at + Math.min(ring, secs + 0.35);
  s.buffer = b; g.gain.setValueAtTime(loud, at); g.gain.setValueAtTime(loud, Math.max(at, end - 0.3)); g.gain.linearRampToValueAtTime(0, end);
  s.connect(g).connect(to); s.start(at); s.stop(end + 0.01);
}
/** A string: a bit of noise that goes round and gets duller. `bright` and `keep` are 0 to 1. */
const string = (hz: number, bright: number, keep: number) => (d: Float32Array, rate: number): void => {
  const long = rate / hz - 0.5, n = Math.floor(long), part = long - n, line = new Float32Array(n + 1);
  let seed = 7, last = 0, top = 0;
  for (let i = 0; i <= n; i++) { seed = (seed * 16807) % 2147483647; last += (seed / 1073741823 - 1 - last) * bright; line[i] = last; }
  for (let i = 0, at = 0, was = 0; i < d.length; i++) {
    const next = (at + 1) % (n + 1), x = line[next] * (1 - part) + line[at] * part;
    d[i] = line[at]; line[at] = (x + was) * 0.5 * keep; was = x; at = next; top = Math.max(top, Math.abs(d[i]));
  }
  for (let i = 0; i < d.length; i++) d[i] *= Math.min(1, i / 60) / top;
};
/** Something that rings: how high each part of it is, how loud, and after how many seconds little of it is left. */
const ringing = (hz: number, parts: readonly (readonly [times: number, loud: number, secs: number])[]) => (d: Float32Array, rate: number): void => {
  for (const [times, loud, secs] of parts) {
    const w = (2 * Math.PI * hz * times) / rate, less = Math.exp(-3 / rate / secs), turn = 2 * Math.cos(w) * less, back = less * less;
    if (w > 2.4) continue;
    // Each value from the two before it: a sine for each would hold up the picture.
    for (let i = 0, a = 0, b = -Math.sin(w) / less * loud; i < d.length; i++) { const now = a; d[i] += now; a = turn * a - back * b; b = now; }
  }
  for (let i = 0, n = rate * 0.004; i < n; i++) d[i] *= i / n;
};
const waves = new WeakMap<BaseAudioContext, Map<readonly number[], PeriodicWave>>();
/** Something that is blown or drawn: what it is made of, how soon it is there, and how much it trembles. */
function blow(c: BaseAudioContext, to: AudioNode, parts: readonly number[], hz: number, at: number, secs: number, loud: number, soft: number, tremble = 0): void {
  let all = waves.get(c);
  if (!all) waves.set(c, (all = new Map()));
  let w = all.get(parts);
  if (!w) all.set(parts, (w = c.createPeriodicWave(new Float32Array([0, ...parts]), new Float32Array(parts.length + 1))));
  const o = c.createOscillator(), g = shut(c), end = at + Math.max(secs, soft + 0.05);
  o.setPeriodicWave(w); o.frequency.value = hz;
  g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(loud, at + soft); g.gain.setValueAtTime(loud, Math.max(at + soft, end - 0.06)); g.gain.linearRampToValueAtTime(0, end + 0.06);
  if (tremble && secs > 0.3) { const v = c.createOscillator(), how = c.createGain(); v.frequency.value = 5; how.gain.setValueAtTime(0, at + 0.2); how.gain.linearRampToValueAtTime(hz * tremble, at + 0.5); v.connect(how).connect(o.frequency); v.start(at); v.stop(end + 0.07); }
  o.connect(g).connect(to); o.start(at); o.stop(end + 0.07);
}
const FLUTE = [1, 0.22, 0.07, 0.02], REED = [1, 0.06, 0.42, 0.05, 0.16, 0.02, 0.06], ORGAN = [0.8, 0.7, 0.35, 0.3, 0, 0.12], BOW = [1, 0.5, 0.28, 0.16, 0.08, 0.04], BRASS = [0.6, 0.75, 0.55, 0.4, 0.22, 0.12, 0.06], BELLOWS = [0.8, 0.5, 0.5, 0.22, 0.25, 0.1, 0.08], HUM = [1, 0.34, 0.06, 0.05];
const VOICES = {
  /** A round bass that is plucked. */
  bass: (c, to, at, hz, secs, loud) => { tone(c, to, 'triangle', hz, at, secs * 1.05, loud, 0.008, 0.5); tone(c, to, 'sine', hz * 2, at, secs * 0.5, loud * 0.25); },
  /** The tune. */
  bell: (c, to, at, hz, secs, loud) => { tone(c, to, 'sine', hz, at, secs + 0.5, loud, 0.006); tone(c, to, 'sine', hz * 2, at, secs * 0.6 + 0.1, loud * 0.28, 0.004); },
  /** Chords, soft. */
  keys: (c, to, at, hz, secs, loud) => { tone(c, to, 'triangle', hz, at, secs * 1.15, loud, 0.012, 0.2); tone(c, to, 'sine', hz * 2, at, secs * 0.4, loud * 0.2, 0.008); },
  /** A guitar with soft strings. */
  guitar: (c, to, at, hz, secs, loud) => strike(c, to, 'guitar', hz, at, secs, loud, 1.6, string(hz, 0.28, 0.995)),
  /** Strings that ring for long, bright. */
  zither: (c, to, at, hz, secs, loud) => strike(c, to, 'zither', hz, at, secs + 1, loud, 2.6, string(hz, 0.7, 0.9985)),
  /** A piano with felt on its hammers. */
  piano: (c, to, at, hz, secs, loud) => strike(c, to, 'piano', hz, at, secs, loud, 2.4, ringing(hz, [[1, 0.7, 2.4], [2.002, 0.26, 1.4], [3.006, 0.12, 0.8], [4.014, 0.06, 0.45], [5.03, 0.03, 0.25]])),
  vibes: (c, to, at, hz, secs, loud) => strike(c, to, 'vibes', hz, at, secs + 0.6, loud, 2.4, ringing(hz, [[0.996, 0.45, 2.6], [1.004, 0.45, 2.6], [4, 0.12, 0.5]])),
  /** A box with a comb. */
  box: (c, to, at, hz, secs, loud) => strike(c, to, 'box', hz, at, secs + 0.8, loud, 1.8, ringing(hz, [[1, 0.7, 1.6], [3.01, 0.16, 0.5], [5.4, 0.1, 0.18]])),
  flute: (c, to, at, hz, secs, loud) => { blow(c, to, FLUTE, hz, at, secs * 0.95, loud, 0.05, 0.006); rush(c, to, 'bandpass', hz * 2, at, 0.07, loud * 0.25); },
  reed: (c, to, at, hz, secs, loud) => blow(c, to, REED, hz, at, secs * 0.9, loud, 0.035, 0.004),
  organ: (c, to, at, hz, secs, loud) => blow(c, to, ORGAN, hz, at, secs * 0.85, loud, 0.02),
  /** Many bows, far away. */
  bows: (c, to, at, hz, secs, loud) => { blow(c, to, BOW, hz * 0.998, at, secs, loud * 0.5, Math.min(0.5, secs * 0.4)); blow(c, to, BOW, hz * 1.003, at, secs, loud * 0.5, Math.min(0.5, secs * 0.4)); },
  /** One bow near by: a violin, or low a cello. */
  fiddle: (c, to, at, hz, secs, loud) => blow(c, to, BOW, hz, at, secs, loud, 0.07, 0.009),
  /** Strings that are plucked with a finger, short and dull. */
  pizz: (c, to, at, hz, secs, loud) => strike(c, to, 'pizz', hz, at, secs, loud, 0.5, string(hz, 0.18, 0.965)),
  /** Short and bright. */
  banjo: (c, to, at, hz, secs, loud) => strike(c, to, 'banjo', hz, at, secs, loud, 0.7, string(hz, 0.8, 0.98)),
  whistle: (c, to, at, hz, secs, loud) => blow(c, to, [1, 0.03], hz, at, secs * 0.95, loud, 0.04, 0.011),
  /** A trumpet with something in front of it. */
  horn: (c, to, at, hz, secs, loud) => blow(c, to, BRASS, hz, at, secs * 0.88, loud, 0.03, 0.006),
  accordion: (c, to, at, hz, secs, loud) => { blow(c, to, BELLOWS, hz * 0.9975, at, secs * 0.92, loud * 0.5, 0.03); blow(c, to, BELLOWS, hz * 1.0035, at, secs * 0.92, loud * 0.5, 0.03); },
  /** People who hum. */
  hum: (c, to, at, hz, secs, loud) => { blow(c, to, HUM, hz * 0.997, at, secs, loud * 0.5, 0.12, 0.006); blow(c, to, HUM, hz * 1.003, at, secs, loud * 0.5, 0.15, 0.004); },
  /** Drums. */
  tom: (c, to, at, _, _secs, loud) => strike(c, to, 'tom', 105, at, 0.4, loud, 0.5, ringing(105, [[1, 0.8, 0.4], [1.59, 0.35, 0.16], [2.3, 0.15, 0.07]])),
  hand: (c, to, at, _, _secs, loud) => strike(c, to, 'hand', 290, at, 0.2, loud, 0.3, ringing(290, [[1, 0.7, 0.14], [1.7, 0.4, 0.06], [4.1, 0.15, 0.02]])),
  shaker: (c, to, at, _, _secs, loud) => rush(c, to, 'bandpass', 6200, at, 0.07, loud),
  rim: (c, to, at, _, _secs, loud) => { tone(c, to, 'triangle', 820, at, 0.05, loud, 0.002); rush(c, to, 'bandpass', 2400, at, 0.035, loud * 0.6); },
  snare: (c, to, at, _, _secs, loud) => { tone(c, to, 'sine', 185, at, 0.1, loud * 0.7, 0.003); rush(c, to, 'bandpass', 2600, at, 0.14, loud); },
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
export function song({ bpm, beats = 4, parts, swing = 0, up = 0 }: Song): Tune & { steps: number } {
  const secs = 15 / bpm, lines = parts.map((p) => ({ ...p, at: read(p.notes, p.by, beats * 4) })), steps = Math.max(...lines.map((l) => l.at.length)), shift = 2 ** (up / 12);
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
 * Something slow with soft keys, a bell now and then and a brush. `verse` and `bridge` are eight chords each, by name, with the tune of the
 * bell above them. First the verse comes without the bell, then with it, then the bridge and the verse again. `steady` is for when more goes on.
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

/** The whole of a song in a few lines: what each instrument does in a bar, and the chords with the tune above them. */
export interface Band {
  bpm: number; beats?: number; swing?: number; up?: number; /** How loud all of it is, 1 by itself. */ loud?: number;
  /** In which order the verses come, `aABA`: a small letter is the same verse without its tune. */
  form: string;
  /** Eight bars or so each, `Dm7 E5:3 C5 A4:4 | G9 …`: a chord, and the tune above it. */
  verses: Record<string, string>;
  /** Who plays the tune, for all verses or for each. */
  lead: Lead | Record<string, Lead>;
  /**
   * What the others do in a bar, or in several that take turns. `R` is the lowest note of the chord, `V` its fifth, `T` its third, `S` its sixth and
   * `r` the eighth, all in the bass, `L` leads to the chord that comes next; `K` is the chord, `1` to `4` are its notes alone, and `R+V` are two at once; `x` and `.` as ever.
   */
  band: readonly (Omit<Part, 'notes'> & { play: string | readonly string[]; /** Eighths up or down. */ oct?: number; /** In which verses alone. */ only?: string })[];
}
type Lead = Omit<Part, 'notes'> & { oct?: number };
export function band({ bpm, beats, swing, up, loud = 1, form, verses, lead, band: others }: Band): Song {
  const bars = [...form].flatMap((v) => verses[v.toUpperCase()].split('|').map((b) => { const [name, ...tune] = b.trim().split(/\s+/); return { v: v.toUpperCase(), sung: v !== v.toLowerCase(), name, tune: tune.join(' ') }; }));
  const rest = `.:${(beats ?? 4) * 2}`, moved = (notes: string, oct = 0): string => (oct ? notes.replace(/([A-G][#b]?)(\d)/g, (_, n, o) => n + (+o + oct)) : notes);
  const leads = 'voice' in lead ? { '': lead as Lead } : (lead as Record<string, Lead>);
  const parts: Part[] = [
    ...Object.entries(leads).map(([v, { oct, ...how }]) => ({ ...how, notes: bars.map((b) => (b.sung && (!v || v === b.v) ? moved(b.tune, oct) : rest)).join(' | ') })),
    ...others.map(({ play, oct, only, ...how }) => ({ ...how, notes: bars.map((b, i) => {
      if (only && !only.includes(b.v)) return `.:${(beats ?? 4) * 4 / (how.by ?? 2)}`;
      const [, , keys] = chord(b.name), low = bass(b.name), next = bass(bars[(i + 1) % bars.length].name), each = keys.split('+'), now = typeof play === 'string' ? play : play[i % play.length];
      const of: Record<string, string> = { R: note(low.root), V: note(low.root + low.fifth), T: note(low.root + low.third), r: note(low.root + low.eighth), S: note(low.root + (low.eighth < 0 ? -3 : 9)), L: note(next.root > low.root ? next.root - 1 : next.root + 1), K: keys };
      return moved(now.split(/\s+/).map((w) => { const [what, n] = w.split(':'), is = what.split('+').map((x) => of[x] ?? (/^[1-4]$/.test(x) ? each[(+x - 1) % each.length] : x)).join('+'); return n ? `${is}:${n}` : is; }).join(' '), oct);
    }).join(' | ') })),
  ];
  return { bpm, beats, swing, up, parts: parts.map((p) => ({ ...p, loud: p.loud * loud })) };
}

/** What is heard of a chord above its bass, in half tones. */
const KINDS: Record<string, readonly number[]> = { maj7: [4, 7, 11], maj9: [4, 7, 11, 14], 6: [4, 7, 9, 14], m7: [0, 3, 7, 10], m6: [0, 3, 7, 9], 9: [4, 7, 10, 14], '7b9': [4, 7, 10, 13], sus: [0, 5, 7, 10], m7b5: [0, 3, 6, 10], dim7: [0, 3, 6, 9], M: [0, 4, 7], m: [0, 3, 7], 5: [0, 7, 14], 7: [4, 7, 10], m9: [3, 7, 10, 14] };
const NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'], note = (n: number): string => `${NAMES[n % 12]}${Math.floor(n / 12) - 1}`;
/** `Dm7`, `G9`, `Bbmaj7`: the keys stay between F3 and E4, so that one chord goes smoothly into the next. */
function parted(name: string): { root: number; kind: readonly number[] } {
  const m = /^([A-G])([#b]?)(.+)$/.exec(name), kind = m && KINDS[m[3]];
  if (!m || !kind) throw new Error(`No chord: ${name}`);
  return { root: (TONES[m[1]] + (m[2] === '#' ? 1 : m[2] === 'b' ? 11 : 0)) % 12, kind };
}
/** The notes a bass has for it, the lowest between E2 and D#3; from a high one the others lie below. */
const bass = (name: string) => { const { root, kind } = parted(name); const low = 40 + ((root + 8) % 12), down = low > 45 ? -12 : 0; return { root: low, third: kind.includes(3) ? 3 : kind.includes(4) ? 4 : 7, fifth: (kind.includes(6) ? 6 : 7) + down, eighth: down || 12 }; };
export function chord(name: string): Chord {
  const { root, kind } = parted(name), low = 38 + ((root + 10) % 12), fifth = kind.includes(6) ? 6 : 7;
  return [note(low), note(low + fifth - 12 >= 38 ? low + fifth - 12 : low + fifth), [...new Set(kind.map((k) => 53 + ((root + k + 7) % 12)))].sort((a, b) => a - b).map(note).join('+')];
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
