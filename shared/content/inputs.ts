// What a game with keys, a gamepad and thumbs needs for its page of controls, without being written anew: it gives the
// `Keys` and `Pad` it had, but what they listen to is one `Controls`, in which players choose other buttons. The game
// says what each action is called, and its hints ask `named` what the buttons are called now.
import { unfolded } from './fit';
import { Controls, Keys, Shell, type Bound, type Device, type Guide, type GuideRow, type Pad, type PadButton, type Screen } from '../engine';
import { gameGuide, keyNames, lang } from './guide';
import { SETTING_WORDS, lobby, type gameSettings } from './settings';

/** The same in Chinese, English, French, German and Portuguese. */
export type Five = readonly [zh: string, en: string, fr: string, de: string, pt: string];
const ORDER = ['zh', 'en', 'fr', 'de', 'pt'];
export const inFive = (w: Five | string): string => (typeof w === 'string' ? w : w[ORDER.indexOf(lang())]!);

/** What many games say on this page. */
export const SAY = {
  move: ['走', 'move', 'se déplacer', 'laufen', 'andar'], jump: ['跳', 'jump', 'sauter', 'springen', 'pular'], pause: ['暂停', 'pause', 'pause', 'Pause', 'pausar'], mute: ['静音', 'mute', 'couper le son', 'Ton aus', 'sem som'],
  aim: ['瞄准', 'aim', 'viser', 'zielen', 'mirar'], shoot: ['开火', 'shoot', 'tirer', 'schießen', 'atirar'], choose: ['选', 'choose', 'choisir', 'auswählen', 'escolher'], agree: ['确定', 'confirm', 'valider', 'bestätigen', 'confirmar'], back: ['返回', 'go back', 'retour', 'zurück', 'voltar'],
  mouse: ['鼠标', 'Mouse', 'Souris', 'Maus', 'Mouse'], click: ['左键', 'Left click', 'Clic gauche', 'Linksklick', 'Clique esquerdo'], other: ['右键', 'Right click', 'Clic droit', 'Rechtsklick', 'Clique direito'], wheel: ['滚轮', 'Wheel', 'Molette', 'Mausrad', 'Roda'], arrows: ['方向键', 'Arrow keys', 'Flèches', 'Pfeiltasten', 'Setas'],
  left: ['左手拇指', 'Left thumb', 'Pouce gauche', 'Linker Daumen', 'Polegar esquerdo'], right: ['右手拇指', 'Right thumb', 'Pouce droit', 'Rechter Daumen', 'Polegar direito'], enter: ['回车', 'Enter', 'Entrée', 'Eingabe', 'Enter'], space: ['空格', 'Space', 'Espace', 'Leertaste', 'Espaço'], escape: ['Esc', 'Esc', 'Échap', 'Esc', 'Esc'], hint: ['提示', 'hint', 'aide', 'Tipp', 'dica'], cards: ['选牌', 'choose a card', 'choisir une carte', 'Karte wählen', 'escolher uma carta'],
  tap: ['点一下', 'Tap', 'Toucher', 'Tippen', 'Toque'], drag: ['拖动', 'Drag', 'Glisser', 'Ziehen', 'Arraste'], hold: ['按住', 'Hold', 'Maintenir', 'Halten', 'Segure'],
} as const satisfies Record<string, Five>;

/**
 * One line: the actions, with a space between them and `move` for all four ways, and what they do. The last part is for what is not a button of the game,
 * on one device: it stands in front of the others, and null leaves the line out there. A line with actions is left out on a device on which the game has no button for them.
 */
export type Line = readonly [acts: string, what: Five | string, says?: Partial<Record<Device, Five | string | null>>];

/** Codes of the keys that hints call by a word. */
const WORDY: Record<string, string> = {
  空格: 'Space', Space: 'Space', Espace: 'Space', Leertaste: 'Space', Espaço: 'Space', Shift: 'ShiftLeft', Maj: 'ShiftLeft', Umschalt: 'ShiftLeft', 回车: 'Enter', Enter: 'Enter', Entrée: 'Enter', Eingabe: 'Enter', Tab: 'Tab',
  Esc: 'Escape', Échap: 'Escape', '←': 'ArrowLeft', '→': 'ArrowRight', '↑': 'ArrowUp', '↓': 'ArrowDown',
};

type GameSettings = ReturnType<typeof gameSettings>;
/** The screens around a game, for the engine's `Shell`, which then shows them, pauses, goes back and leads from button to button. */
export interface Around<S extends string> {
  screens: Record<S, HTMLElement> & Record<Exclude<Screen, 'play'>, HTMLElement>;
  during?: S[];
  /** False while others play on, so that nothing stops by itself. */
  alone?: () => boolean;
  /** As for `Shell`: with each screen, before the focus goes into it. */
  change?: (now: S | Screen, was: S | Screen) => void;
  /** Going back on the title or a screen of the game's own, when nothing lies in front. */
  back?: () => void;
  /** What Escape does in the middle of a round instead of the pause, such as putting away what is in hand. False when there was nothing. */
  escape?: () => boolean;
  /** The button for the menu where it does not pause, on a gamepad: it often begins as well. */
  begin?: () => void;
}
export type Shelled<K extends string, B extends string, S extends string> = Hands<K, B> & { shell: Shell<S, any>; /** Instead of `controls.read` and `Menu`: once for every picture. */ look(dt: number): void };

const ALL: PadButton[] = ['south', 'east', 'west', 'north', 'l1', 'r1', 'l2', 'r2', 'view', 'menu', 'l3', 'r3', 'up', 'down', 'left', 'right'];

export interface Hands<K extends string, B extends string> {
  controls: Controls<any>;
  /** As before, but on the keys of the player. */
  keys: Keys<K>;
  pad: Pad<B>;
  guide: Guide;
  /** With `settings`: what opens them, for `guideButtons`. */
  settings?: GameSettings;
  /** What lies in front of the game now: the page of controls, the settings or the panel of friends. The first one for a `Menu`. */
  readonly front: HTMLElement | null;
  /** Closes that. False when there was nothing. */
  close(): boolean;
  /** More that can lie in front, and what goes back where nothing does, for `gameMenu`. */
  readonly more: { sheets: { readonly front: HTMLElement | null; close(): void }[]; back?: () => boolean; view?: () => boolean; had: boolean };
  /** Forgets what the player has chosen here and begins with `first`, when that is another set now. */
  begin(): void;
  /** What a hint calls a key or button by its usual name, such as `J`, `Space` or `south`, is the one that does the same now. */
  key(usual: string): string;
  button(usual: string): string;
  /** The buttons that an action has on the gamepad now, for a game that reads several gamepads by itself. */
  buttons(act: string): PadButton[];
  /** Puts these names into a text such as "[J] or {west}". */
  named(text: string): string;
  /** Puts them into a list such as "W A S D", "Shift" or "Right button X", in which each key is a word of its own. */
  spelled(text: string): string;
  /** The same for a whole sentence such as "H hint, P passes", in which every single capital letter is a key. */
  hinted(text: string): string;
  /** Writes them into every element with `data-cap` or `data-key`, instead of `pad.caps()`. */
  caps(root?: ParentNode): void;
}

/**
 * Lines from a list that the title has too, each with its key and what it does. `acts` are the actions of each, in the same order: '' where none belongs to it and the list says what
 * it is, and null to leave it out. What stands beside the keys, such as a button of the mouse, is kept.
 */
export function told(list: readonly (readonly [name: string, does: string])[], acts: readonly (string | null)[], on: Device): Line[] {
  return list.flatMap(([name, does], n): Line[] => {
    const act = acts[n], beside = name.split(' ').filter((w) => !WORDY[w] && !/^[A-Z\d]+$/.test(w)).join(' ').replace(/^(或|(or|ou|oder) )|^.*\{.*$/, '');
    return act === null || act === undefined ? [] : [[act, does, { keys: null, pad: null, touch: null, [on]: act ? beside || undefined : name }]];
  });
}

/** Where no key of its own does it, Escape still does. */
const pauses = (own: boolean, what: Five | string = SAY.pause): Line => ['pause', what, own ? {} : { keys: SAY.escape }], MUTE: Line = ['mute', SAY.mute];
function rowsOf(controls: Controls<any>, lines: readonly Line[], device: Device): GuideRow[] {
  return lines.flatMap(([names, what, says]): GuideRow[] => {
    const said = says?.[device], all = names ? names.split(' ') : [];
    if (said === null) return [];
    const mine = device === 'touch' ? all : all.filter((a) => (a === 'move' ? device === 'pad' || controls.keys('left').length : device === 'keys' ? controls.keys(a).length : controls.cap(a, 'pad')));
    return !mine.length && said === undefined ? [] : [{ what: inFive(what), acts: mine, ...(said === undefined ? {} : { says: inFive(said) }) }];
  });
}

/**
 * The same for a game that makes its own `Shell`, for `gameMenu`. Give that `names: keyNames()` and `save`, and `front: () => io.front` and `back: () => { if (!io.close()) io.more.back?.(); }`.
 * `mute` is for its command: the button of the gamepad that does it opens the settings where a page is open.
 */
export function shellHands(shell: Shell<any, any>, lines: () => readonly Line[], o: { settings: GameSettings; party?: { sheet: HTMLElement | null; back(): boolean } | null; when?: () => boolean }): Pick<Hands<any, any>, 'guide' | 'caps' | 'controls' | 'pad' | 'settings' | 'front' | 'close' | 'more'> & { shell: Shell<any, any>; settings: GameSettings; mute(): void; begins: true } {
  const { controls } = shell, { settings, party } = o, more: Hands<any, any>['more'] = { sheets: [], had: false }, own = () => more.sheets.find((x) => x.front);
  let reading = false;
  const look = controls.read.bind(controls);
  controls.read = () => { reading = true; try { look(); } finally { reading = false; } };
  const guide = gameGuide(shell, { rows: (device) => rowsOf(controls, [...lines(), pauses(true), ...(controls.keys('mute').length ? [MUTE] : [])], device), when: () => !settings.front && !party?.sheet && !own() && o.when?.() !== false && !(reading && shell.playing) });
  const io = {
    begins: true as const, shell, controls, pad: controls.pad as Pad<any>, guide, settings, more, caps: (root?: ParentNode) => controls.caps(root),
    get front() { return guide.front ?? settings.front ?? party?.sheet ?? own()?.front ?? null; },
    close() { if (guide.close()) return true; if (settings.front) { settings.close(); return true; } const top = own(); if (top) { top.close(); return true; } return !!party?.back(); },
    mute() { if (!reading || !more.view?.()) settings.muted = !settings.muted; },
  };
  addEventListener('keydown', () => { more.had = !!io.front; }, true);
  return io;
}

type Common<K extends string, B extends string> = Omit<Parameters<typeof plain<K, B>>[0], 'on' | 'pause' | 'stop' | 'around'>;
/** With `around` the engine's `Shell` has the screens, and `look` is called for every picture. Without, the game has its own and calls `controls.read()` instead of `pad.read()`. */
export function hands<K extends string = never, B extends string = never, S extends string = never>(o: Common<K, B> & { around: Around<S> }): Shelled<K, B, S>;
export function hands<K extends string = never, B extends string = never>(o: Parameters<typeof plain<K, B>>[0]): Hands<K, B>;
export function hands(o: any): any { return plain<any, any>(o.around ? { on: () => false, pause: () => {}, ...o } : o); }

/** Before the game listens for keys itself, or a key that the player chooses here does something there as well. */
function plain<K extends string, B extends string>(o: {
  /** The name of the game. The choices are kept under it with `-keys` behind. */
  id: string;
  keys?: Record<string, K>;
  pad?: Partial<Record<PadButton, B>>;
  /** Whether keys and the gamepad play the game now, like for `Keys` and `Pad`. */
  on: () => boolean;
  padOn?: () => boolean;
  used?: () => void;
  /** As for `Pad`, and also when the player has chosen another button: hints are written anew here. */
  change?: (lost: boolean) => void;
  /** P, Escape and the button for the menu. `pad` is true for the last one, which often begins as well. */
  pause: (pad: boolean, e?: KeyboardEvent) => void;
  mute?: () => void;
  /** Other keys than P for it, none where P does something else. */
  pauseKeys?: string[];
  /** What the button for the menu does, in a game that cannot be paused. */
  menu?: Five | string;
  /** Whether one is in the middle of a round, where the upper button of the gamepad is the game's own, if that is more than `on`. */
  round?: () => boolean;
  /** More commands, which are not read in the steps. */
  runs?: Record<string, Omit<Bound, 'run'> & { run: (pad: boolean) => void }>;
  /** Other keys to begin with, by what they do, for a game with a choice of whole sets. `begin` asks again. */
  first?: () => Record<string, string>;
  lines: () => readonly Line[];
  when?: () => boolean;
  /** Stops a round that is played alone, and gives what goes on with it. */
  stop?: () => (() => void) | void;
  /** The game's `gameSettings`, for which the page is made here. Then `mute` is theirs. */
  settings?: GameSettings;
  /** Whether the game shakes the phone or the gamepad, with `controls.rumble`. */
  shakes?: boolean;
  /** The friends at this table. Their panel lies in front of the game, and nothing else opens over it. */
  party?: { sheet: HTMLElement | null; back(): boolean } | null;
  around?: Around<string>;
}): Hands<K, B> & { shell?: Shell<string, any>; look(dt: number): void } {
  const more: Hands<K, B>['more'] = { sheets: [], had: false };
  addEventListener('keydown', () => { more.had = ready && !!front(); }, true);
  const { settings, party, around } = o, mute = o.mute ?? (settings && (() => { settings.muted = !settings.muted; }));
  let shell: Shell<string, any> | undefined;
  const on = (): boolean => (shell ? shell.playing : o.on());
  const map = o.keys ?? ({} as Record<string, K>), usual = o.pad ?? {}, acts: Record<string, Bound> = {};
  // Whether a command comes from the gamepad: those are run while it is read.
  let reading = false, ready = false;
  const act = (a: string): Bound => (acts[a] ??= { keys: [], pad: [] });
  for (const [code, a] of Object.entries(map)) act(a).keys!.push(code);
  for (const [b, a] of Object.entries(usual) as [PadButton, string][]) act(a).pad!.push(b);
  // Whoever has no ways of their own has none.
  for (const w of ['up', 'down', 'left', 'right']) act(w);
  acts.pause = { keys: o.pauseKeys ?? ['KeyP'], pad: ['menu'], run: () => { if (front()) { if (reading) guide.close(); } else o.pause(reading); } };
  if (mute) acts.mute = { keys: ['KeyM'], pad: ['view'], run: () => { if (!reading || !more.view?.()) mute(); } };
  for (const [a, b] of Object.entries(o.runs ?? {})) acts[a] = { keys: b.keys, pad: b.pad, run: () => { if (!guide.front && !settings?.front) b.run(reading); } };
  const before = structuredClone(Object.fromEntries(Object.entries(acts).map(([a, { keys = [], pad = [] }]) => [a, { keys, pad }])));

  const live = {} as Record<string, K>;
  const refill = (): void => { for (const c of Object.keys(live)) delete live[c]; for (const a of new Set(Object.values(map))) for (const c of controls.keys(a)) live[c] = a; };
  const kept = { save: `${o.id}-keys`, names: keyNames() }, change = (lost: boolean): void => { if (!ready) return; refill(); caps(); o.change?.(lost); };
  if (around) {
    const { pause, ...rest } = acts;
    // Before the `Shell` hears of it.
    if (around.escape) addEventListener('keydown', (e) => { if (e.code === 'Escape' && !e.repeat && !e.ctrlKey && !e.metaKey && !e.altKey && shell!.playing && around.escape!()) e.stopImmediatePropagation(); }, true);
    shell = new Shell<string, any>(around.screens, { ...rest, pause: { keys: pause!.keys, pad: pause!.pad } }, {
      ...kept, during: around.during, alone: around.alone, front: () => (ready ? front() : null), change: around.change,
      back: () => { if (!close() && !unfolded() && !more.back?.()) around.back?.(); }, hints: () => change(false),
    });
    // Until the game has its pictures and words and shows it.
    around.screens.title.hidden = true;
  }
  const controls: Controls<any> = shell?.controls ?? new Controls<any>(acts, { on: () => o.on() && (!pad?.active || o.padOn?.() !== false), ...kept, change });
  const pad = controls.pad as Pad<B>;
  refill();
  const keys = new Keys<K>(live, on, o.used);
  const look = controls.read.bind(controls);
  controls.read = () => { reading = true; try { look(); } finally { reading = false; } };

  const key = (word: string): string => {
    const code = WORDY[word] ?? (/^\d$/.test(word) ? `Digit${word}` : /^[A-Z]$/.test(word) ? `Key${word}` : ''), a = Object.keys(before).find((n) => before[n]!.keys.includes(code));
    return !code ? word : !a || controls.keys(a).includes(code) ? controls.name(code) : controls.cap(a, 'keys') || controls.name(code);
  };
  const button = (word: string): string => {
    const a = Object.keys(before).find((n) => before[n]!.pad.includes(word as PadButton)), was = pad.cap(word as PadButton), now = a ? controls.cap(a, 'pad') : '';
    return !now || before[a!]!.pad.some((b) => pad.cap(b) === now) ? was : now;
  };
  const buttons = (act: string): PadButton[] => { const was = before[act]?.pad ?? [], now = controls.cap(act, 'pad'); return !was.length || was.some((b) => pad.cap(b) === now) ? was : ALL.filter((b) => pad.cap(b) === now); };
  const named = (text: string): string => text.replace(/\[(.+?)\]/g, (_, k: string) => key(k)).replace(/\{(\w+)\}/g, (all, b: string) => button(b) || all);
  const spelled = (text: string): string => text.split(' ').map(key).join(' ');
  const hinted = (text: string): string => named(text.replace(/(?<![\p{L}\p{N}’'[])([A-Z]|\d)(?![\p{L}\p{N}’'\]-])/gu, '[$1]'));
  const caps = (root: ParentNode = document): void => {
    const write = (el: HTMLElement, s: string): void => { if (el.textContent !== s) el.textContent = s; };
    for (const el of root.querySelectorAll<HTMLElement>('[data-cap]')) write(el, button(el.dataset.cap!));
    // Only these: elsewhere some games note in `data-key` what they have drawn.
    for (const el of root.querySelectorAll<HTMLElement>('kbd[data-key]')) write(el, key(el.dataset.key!));
  };

  // In a round the upper button of the gamepad belongs to the game, also while a page of the game's own has the gamepad.
  const guide = gameGuide(shell ?? controls, { rows: (device) => rowsOf(controls, [...o.lines(), ...(o.menu ? [['pause', o.menu, { keys: null, touch: null }] as Line] : [pauses(!!controls.keys('pause').length)]), ...(acts.mute && !o.lines().some(([a]) => a === 'mute') ? [MUTE] : [])], device), when: () => !(reading && (o.round ?? on)()) && !settings?.front && !party?.sheet && !more.sheets.some((x) => x.front) && o.when?.() !== false, stop: o.stop, first: o.first });
  const front = (): HTMLElement | null => guide.front ?? settings?.front ?? party?.sheet ?? more.sheets.find((x) => x.front)?.front ?? null;
  const close = (): boolean => { if (guide.close()) return true; if (settings?.front) { settings.close(); return true; } const own = more.sheets.find((x) => x.front); if (own) { own.close(); return true; } return !!party?.back(); };
  const begin = (): void => { controls.reset(); controls.suggest({ ...o.first?.(), ...lobby().keys }); };
  // The way out of everything, which nobody can give away.
  if (!shell) addEventListener('keydown', (e) => { if (e.code === 'Escape' && !e.repeat && !e.ctrlKey && !e.metaKey && !e.altKey && !close()) o.pause(false, e); });
  if (settings) {
    settings.page(controls, {}, o.shakes);
    // The keys of the lobby came with them, and a set of the game's own goes under these.
    if (o.first) { const ask = (): void => controls.suggest({ ...o.first!(), ...lobby().keys }); ask(); addEventListener('storage', (e) => { if (e.key === 'lobby') ask(); }); }
  }
  // Only now: what the game does on a change uses what it gets from here.
  ready = true;
  refill();
  const see = (dt: number): void => {
    if (!shell) return controls.read();
    const waits = !['play', 'paused', ...(around!.during ?? [])].includes(shell.now) && !front();
    shell.read(dt);
    if (waits && buttons('pause').some((b) => pad.pressed(b))) around!.begin?.();
  };
  return { shell, look: see, settings, more, get front() { return front(); }, close, controls, keys, pad, guide, begin, key, button, buttons, named, spelled, hinted, caps };
}

/** Names every button of the page with `data-settings-open`, in the language of the page, and lets it open the settings. In one with a picture the name goes into its `span`. */
export function settingButtons(settings: GameSettings): void {
  const all = document.querySelectorAll<HTMLElement>('[data-settings-open]'), say = (): void => all.forEach((e) => { (e.querySelector('span') ?? e).textContent = SETTING_WORDS[lang()].title; });
  say(); new MutationObserver(say).observe(document.documentElement, { attributeFilter: ['lang'] });
  for (const e of all) e.addEventListener('click', () => settings.open());
}

/**
 * Puts the buttons for the page where they are in every game: in the upper right corner of the title, where they take nothing from what has to fit, and on the pause page at
 * the end of the row in which `resume` is. Where its name would lie on something, such as a long
 * title on a small phone, it is a question mark. `where` is for a title with something else in that corner.
 */
export function guideButtons({ guide, caps, settings }: Pick<Hands<any, any>, 'guide' | 'caps' | 'settings'>, resume: string, title = '#title', where?: (b: HTMLButtonElement) => void): [title: HTMLButtonElement, pause: HTMLButtonElement] {
  const make = (): HTMLButtonElement => { const b = document.createElement('button'); b.type = 'button'; b.className = 'plain'; b.dataset.guideOpen = ''; return b; }, first = make();
  Object.assign(first.style, { position: 'absolute', zIndex: '3', top: 'calc(8px + env(safe-area-inset-top,0px))', right: 'calc(8px + env(safe-area-inset-right,0px))', width: 'auto', minHeight: '42px', margin: '0', padding: '4px 12px', fontSize: '15px', lineHeight: '1.2' });
  const page = document.querySelector<HTMLElement>(title)!;
  page.append(first);
  where?.(first);
  const settle = (): void => {
    if (!first.offsetParent) return;
    first.removeAttribute('data-short');
    const r = first.getBoundingClientRect(), range = document.createRange(), walk = document.createTreeWalker(page, NodeFilter.SHOW_TEXT);
    const under = (all: Iterable<DOMRect>): boolean => [...all].some((q) => q.width && q.left < r.right + 4 && q.right > r.left - 4 && q.top < r.bottom && q.bottom > r.top);
    let lies = [...page.querySelectorAll('button,a,img')].some((e) => e !== first && under(e.getClientRects()));
    for (let n; !lies && (n = walk.nextNode()); ) if (n.textContent!.trim() && !first.contains(n)) { range.selectNodeContents(n); lies = under(range.getClientRects()); }
    if (lies) first.dataset.short = '';
  };
  // At once, and again when the page has found its size.
  const later = (): void => { settle(); requestAnimationFrame(settle); };
  new MutationObserver(later).observe(page, { attributes: true, childList: true });
  new MutationObserver(later).observe(page, { attributes: true, subtree: true, attributeFilter: ['hidden'] });
  new MutationObserver(later).observe(first, { childList: true, characterData: true, subtree: true });
  addEventListener('resize', later);
  void document.fonts?.ready.then(later);
  // On the pause page it is one of several in a row. Where that is too much for the page or the row it is a question mark, too.
  const second = make(), row = document.querySelector<HTMLElement>(resume)!.parentElement!, pause = row.closest<HTMLElement>('.panel,.page,section') ?? row;
  // The settings are opened there too, and wherever the page of the game has a button for them.
  if (settings) {
    const b = make(); delete b.dataset.guideOpen; b.dataset.settingsOpen = ''; row.append(b);
    settingButtons(settings);
  }
  row.append(second);
  const shorten = (): void => { if (!second.offsetParent) return; second.removeAttribute('data-short'); if (pause.scrollHeight > pause.clientHeight + 1 || [...second.parentElement!.children].some((e) => e.scrollWidth > e.clientWidth + 1)) second.dataset.short = ''; };
  const soon = (): void => { shorten(); requestAnimationFrame(shorten); };
  new MutationObserver(soon).observe(pause, { attributes: true });
  addEventListener('resize', soon);
  guide.show();
  caps();
  return [first, second];
}
