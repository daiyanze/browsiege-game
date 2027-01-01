// Which key and which button of the gamepad does what, and the page on which players change them. The game asks for
// what is done, never for a key. Menus keep their own keys, and so do O, which opens the page, H and Escape.
// The engine has such a page too, but that one is part of the document and keeps the choice in its storage, and
// here both belong to somebody else.
import type { Input, PadButton } from '../../../shared/engine';
import { T, keyName, setKeys } from '../i18n/game';

const KEYS = {
  up: 'KeyW', down: 'KeyS', left: 'KeyA', right: 'KeyD', run: 'ShiftLeft', use: 'KeyE', car: 'KeyF', brake: 'Space',
  swap: 'KeyQ', one: 'Digit1', two: 'Digit2', three: 'Digit3', news: 'KeyT', mute: 'KeyM', perf: 'KeyP',
};
const PAD = { use: 'south', car: 'north', brake: 'east', swap: 'r1', back: 'l1', news: 'up' } satisfies Record<string, PadButton>;
export type KeyAct = keyof typeof KEYS;
export type PadAct = keyof typeof PAD;
export type Act = KeyAct | PadAct;

/** These do the same as well, for as long as nothing else is on them. */
const ALSO: Partial<Record<KeyAct, string>> = { up: 'ArrowUp', down: 'ArrowDown', left: 'ArrowLeft', right: 'ArrowRight' };
const TIDE: readonly KeyAct[] = ['up', 'down', 'left', 'right', 'mute'];
/** They open and leave pages, or belong to the browser. */
const FIXED = /^(KeyO|KeyH|Escape|Tab|CapsLock|ContextMenu|Unidentified|F\d+|(Meta|Control|Alt).*)?$/;
/** Free to choose. The triggers shoot and drive, and the cross has other uses in menus. */
const FREE: readonly PadButton[] = ['south', 'east', 'west', 'north', 'l1', 'r1', 'l3', 'r3', 'up', 'down', 'left', 'right'];

export interface KeySet {
  keys: Record<string, string>;
  pad: Record<string, string>;
}

/** What is known of a saved choice. It can come from a frame with a stranger's mod, so nothing in it is taken as it is. */
export function readKeys(v: unknown): KeySet | null {
  const all = v as Partial<KeySet> | null | undefined;
  const pick = (from: unknown, usual: object, ok: (s: string) => boolean) => Object.fromEntries(Object.keys(usual).flatMap((act) => {
    const code = (from as Record<string, unknown> | undefined)?.[act];
    return typeof code === 'string' && ok(code) ? [[act, code]] : [];
  }));
  if (!all || typeof all !== 'object') return null;
  return { keys: pick(all.keys, KEYS, (c) => /^[A-Z][A-Za-z0-9]{1,19}$/.test(c) && !FIXED.test(c)), pad: pick(all.pad, PAD, (b) => (FREE as string[]).includes(b)) };
}

export class Binds {
  keys: Record<KeyAct, string> = { ...KEYS };
  pad: Record<PadAct, PadButton> = { ...PAD };
  private first: Record<KeyAct, string> = { ...KEYS };
  private save: (now: KeySet | null) => void = () => {};
  /** Hints are written anew. */
  changed = () => {};

  constructor(private input: Input) {}

  /** `first` are other keys to begin with. `save` gets null when everything is as it was. */
  start(saved: KeySet | null, save: (now: KeySet | null) => void, first: Record<string, string> = {}): void {
    this.save = save;
    for (const act in first) if (act in KEYS && !FIXED.test(first[act])) this.swap(this.first, act as KeyAct, first[act]);
    this.keys = this.fit(this.first, saved?.keys);
    this.pad = this.fit(this.pad, saved?.pad);
    setKeys(this.keys);
  }
  /** Two things on one key would leave one of them without any. */
  private fit<M extends Record<string, string>>(usual: M, own: Record<string, string> = {}): M {
    const all = { ...usual, ...own } as M;
    return new Set(Object.values(all)).size === Object.keys(all).length ? all : { ...usual };
  }
  /** Whatever had the key gets the old one. */
  private swap<A extends string, C extends string>(all: Record<A, C>, act: A, code: C): void {
    for (const a in all) if (all[a] === code) all[a] = all[act];
    all[act] = code;
  }

  private codes(act: KeyAct): string[] {
    const own = this.keys[act], also = own.startsWith('Shift') ? (own === 'ShiftLeft' ? 'ShiftRight' : 'ShiftLeft') : ALSO[act];
    return also && !Object.values(this.keys).includes(also) ? [own, also] : [own];
  }
  down(act: KeyAct): boolean { return this.input.down(...this.codes(act)); }
  hit(act: KeyAct): boolean { return this.input.hit(...this.codes(act)); }
  /** In menus the keys to walk with do what the arrows do. */
  arrow(code: string): string {
    return Object.entries(ALSO).find(([act]) => this.keys[act as KeyAct] === code)?.[1] ?? code;
  }

  /** Returns false for what cannot be chosen. */
  key(act: KeyAct, code: string): boolean {
    if (FIXED.test(code)) return false;
    this.swap(this.keys, act, code);
    return this.done();
  }
  button(act: PadAct, b: PadButton): boolean {
    if (!FREE.includes(b)) return false;
    this.swap(this.pad, act, b);
    return this.done();
  }
  reset(): void {
    this.keys = { ...this.first };
    this.pad = { ...PAD };
    this.done();
  }
  private done(): true {
    const same = (a: Record<string, string>, b: Record<string, string>) => Object.keys(a).every((k) => a[k] === b[k]);
    this.save(same(this.keys, this.first) && same(this.pad, PAD) ? null : { keys: { ...this.keys }, pad: { ...this.pad } });
    setKeys(this.keys);
    this.changed();
    return true;
  }
}

export const KEYS_CSS = `
.dialog:has(.keys){width:min(500px,94vw);z-index:2;background:#0b0f1a}
.dialog:has(.keys.low){width:min(700px,94vw)}
.keys{display:grid;gap:6px;margin-top:10px;grid-template-columns:1fr 1fr}
.keys.low{grid-template-columns:1fr 1fr 1fr}
.keys div{display:flex;align-items:center;justify-content:space-between;gap:10px;min-height:32px;padding:2px 8px;border:2px solid #2c3550;background:#141a29;color:#c4ccdf}
.keys div.on{border-color:#ffe14d;background:#26304c;color:#fff}
.keys div.all{grid-column:1/-1;justify-content:center}
.dialog .keys kbd{margin:0;white-space:nowrap}
.dialog .keys .wait kbd{background:#ffe14d;color:#0b0f1a}
`;

/** Everything that can be changed, two in a row, or three in a low window, and a last one that brings back how it was. */
export class KeyGrid {
  readonly el = document.createElement('div');
  readonly acts: readonly Act[];
  private readonly row = window.innerHeight < 640 && window.innerWidth > 760 ? 3 : 2;

  /** `button` writes the name of one on the gamepad, or is null while there is none in use. */
  constructor(binds: Binds, tide: boolean, private button: ((b: PadButton) => string) | null, readonly on: number, wait: boolean) {
    this.acts = button ? (Object.keys(PAD) as PadAct[]) : tide ? TIDE : (Object.keys(KEYS) as KeyAct[]);
    this.el.className = this.row > 2 ? 'keys low' : 'keys';
    this.acts.forEach((act, i) => {
      const cell = this.cell(T.keys[act], i, wait);
      cell.appendChild(document.createElement('kbd')).textContent = wait && i === on ? '…' : this.button ? this.button(binds.pad[act as PadAct]) : keyName(binds.keys[act as KeyAct]);
    });
    this.cell(T.keys.reset, this.acts.length, false).classList.add('all');
  }
  private cell(text: string, i: number, wait: boolean): HTMLElement {
    const e = this.el.appendChild(document.createElement('div'));
    e.append(text);
    e.classList.toggle('on', i === this.on);
    e.classList.toggle('wait', wait && i === this.on);
    return e;
  }

  /** Where an arrow leads from here. */
  to(x: number, y: number): number {
    const n = this.acts.length, i = this.on, by = y * this.row;
    if (x) return (i + x + n + 1) % (n + 1);
    if (i === n) return y < 0 ? n - 1 : 0;
    return i + by < 0 ? n : Math.min(n, i + by);
  }
  at(x: number, y: number): number {
    return [...this.el.children].findIndex((e) => {
      const r = e.getBoundingClientRect();
      return x >= r.left && x < r.right && y >= r.top && y < r.bottom;
    });
  }
}
