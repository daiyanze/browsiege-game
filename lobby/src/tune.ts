// How the player has set things in the lobby, for a game that knows nothing of it. This runs before everything else in
// the frame: how loud it is, whether the device shakes, and which keys walk. The lobby's settings write the values.
// A game with settings of its own (shared/content/settings.ts) reads the same and says so in `ownTune`: then this leaves how loud it is and the shaking alone.
// One with a page of controls (shared/content/guide.ts) reads the keys itself and says so in `ownKeys`: then these are left alone.
export {};
interface Tuned { games?: unknown; buzz?: unknown; keys?: Record<string, unknown> }
declare global { interface Window { lobbyTuned?: Tuned; ownTune?: boolean; ownKeys?: boolean } }

let set: Tuned = window.lobbyTuned ?? {};
if (!window.lobbyTuned) try { set = JSON.parse(localStorage.getItem('lobby') ?? '{}') ?? {}; } catch { /* As it comes. */ }

// ---- how loud ---------------------------------------------------------------------------------------
const loud = typeof set.games === 'number' && set.games >= 0 && set.games < 10 ? set.games / 10 : 1;
if (loud < 1 && typeof AudioNode !== 'undefined') {
  // Everything that goes to the loudspeaker goes through one knob first.
  const join = AudioNode.prototype.connect as (this: AudioNode, to: AudioNode | AudioParam, ...rest: number[]) => AudioNode | void, knobs = new WeakMap<BaseAudioContext, GainNode>();
  AudioNode.prototype.connect = function (this: AudioNode, to: AudioNode | AudioParam, ...rest: number[]) {
    if (window.ownTune || !(to instanceof AudioDestinationNode)) return join.call(this, to, ...rest);
    let knob = knobs.get(to.context);
    // How loud one hears it, which is not the same as how strong it is.
    if (!knob) { knob = to.context.createGain(); knob.gain.value = loud * loud; join.call(knob, to); knobs.set(to.context, knob); }
    join.call(this, knob, ...rest);
    return to;
  } as typeof AudioNode.prototype.connect;
}
if (set.buzz === false && 'vibrate' in navigator) { const shake = navigator.vibrate.bind(navigator); Object.defineProperty(navigator, 'vibrate', { configurable: true, value: (how: VibratePattern) => !!window.ownTune && shake(how) }); }

// ---- the keys that walk ------------------------------------------------------------------------------
// Every game walks with W A S D. Whoever has set other keys gets theirs, and what these did is where W A S D was.
const swap: Record<string, string> = {};
for (const [does, code] of Object.entries({ up: 'KeyW', left: 'KeyA', down: 'KeyS', right: 'KeyD' })) {
  const own = set.keys?.[does];
  if (typeof own === 'string' && own !== code) swap[own] = code;
}
{ // What they took goes to the places they left.
  const left = Object.keys(swap).filter((k) => !Object.values(swap).includes(k)), free = Object.values(swap).filter((k) => !(k in swap));
  free.forEach((k, i) => { swap[k] = left[i]; });
}
if (Object.keys(swap).length) {
  const ours = new WeakSet<Event>();
  const letter = (code: string): string => (code === 'Space' ? ' ' : code.startsWith('Key') ? code.slice(3).toLowerCase() : code.startsWith('Digit') ? code.slice(5) : code);
  for (const type of ['keydown', 'keyup'] as const) addEventListener(type, (e) => {
    const to = swap[e.code];
    if (!to || window.ownKeys || ours.has(e) || e.ctrlKey || e.metaKey || e.altKey || (e.target instanceof HTMLElement && e.target.matches('input, textarea, select'))) return;
    e.stopImmediatePropagation();
    const other = new KeyboardEvent(type, { code: to, key: letter(to), repeat: e.repeat, shiftKey: e.shiftKey, bubbles: true, cancelable: true, composed: true });
    ours.add(other);
    if (!(e.target ?? document).dispatchEvent(other)) e.preventDefault();
  }, true);
}
