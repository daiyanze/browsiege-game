// The page's side of mods: a button on the title, the list to choose from, and the frame in which the game is played with one. All of
// it is made here, so the page of a game needs nothing for it. The game in the frame is this very script once more: there is no second
// build and nothing to fetch. While the list or the frame is open the game of the page stands still, and keys and gamepad are for the list.
import { Menu, Pad, keep, kept, picture } from '../engine';
import { ModFileError, ModFrame, modFile, readModFile, textIn, type ModFile, type Problem, type Texts } from '../engine/mods';
import { HTML, door, held, say, type Given, type Said } from './frame';
import { words } from './words';

/** The whole script, which build.mjs puts into a function of this name. */
declare const gameScript: () => void;

/** A file of games/<id>/mods/, with what it says of itself. */
export interface Sample { file: string; text: string; name: Texts; about: Texts }
export interface PageOptions {
  /** The game's folder. */
  id: string;
  /** `import samples from 'mods:<id>'`. */
  samples: Sample[];
  /** What `modOf` found: in the frame there is no list, and the button leaves the mod. */
  mod?: { name: Texts; about?: Texts };
  /** With others at a table there are no mods: they do not have them. */
  party?: unknown;
  loop: { start(): void; stop(): void };
  /** Under which names the game keeps something. Only these are kept for a mod too. */
  keys: string[];
  /** What the game with a mod begins with, by those names, such as who one plays. Never results. */
  set?(): Record<string, object | string>;
  sound?: { muted: boolean };
  mute?(): void;
  /** Which element is the title, if it is not `#title`. */
  title?: string;
  /** Puts the button into the title. Left out, it goes before the way to the hall. */
  put?(button: HTMLButtonElement): void;
  /** Where the title says what the game is. With a mod it says what the mod is; without such a line there is one more under the name. */
  intro?: string;
  /** False for a game that cannot be paused, so that nobody around the page tries to. */
  pauses?: boolean;
  /** Answers what the game in the frame asks for with `need`: it can load nothing itself. */
  need?(what: string): Promise<unknown>;
}

const WAYS: Record<string, [number, number]> = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1], KeyA: [-1, 0], KeyD: [1, 0], KeyW: [0, -1], KeyS: [0, 1] };
/** `key` is what its results are kept under. */
interface Entry { key: string; file: ModFile; name: string; about: string; own: boolean }
interface Stored { name: string; text: string; title: string }
/** A file that is kept has to fit next to everything else that the site keeps. */
const MOST = 200_000, MANY = 8, MOST_KEPT = 60_000;
const LOOK = `#mods,#modbox{position:fixed;inset:0;color:#fff;font:500 16px/1.4 system-ui,"PingFang SC","Microsoft YaHei",sans-serif;box-sizing:border-box;text-align:left;text-shadow:none;letter-spacing:0}
#mods{z-index:3000;display:flex;overflow:auto;overscroll-behavior:contain;padding:max(12px,env(safe-area-inset-top)) max(14px,env(safe-area-inset-right)) max(12px,env(safe-area-inset-bottom)) max(14px,env(safe-area-inset-left));background:#17121ff2;touch-action:pan-y}
#modbox{z-index:3001;background:#17121f;padding:env(safe-area-inset-top) env(safe-area-inset-right) env(safe-area-inset-bottom) env(safe-area-inset-left)}
#mods[hidden],#modbox[hidden],#mods [hidden],#modbox [hidden]{display:none}#mods *{box-sizing:border-box}#modframe{height:100%}
#mods>div{display:flex;flex-direction:column;gap:12px;width:min(640px,100%);margin:auto}
#mods h2{margin:0;font-size:28px;line-height:1.2;font-weight:900;color:#ffd257;text-align:center}#mods p{margin:0;color:#e6dff2;text-align:center}
#modlist{display:grid;gap:10px}#modlist>div{display:grid;grid-template-columns:minmax(0,1fr) 52px;gap:8px}
#mods button{min-width:0;min-height:48px;margin:0;padding:8px 14px;border:3px solid transparent;border-radius:12px;background:#51436a;color:#fff;font:700 17px/1.25 inherit;font-family:inherit;box-shadow:none;text-transform:none;cursor:pointer;touch-action:pan-y}
#mods button:hover{background:#65547f}#mods button:focus{outline:none;border-color:#fff}
#mods [data-mod]{display:grid;gap:2px;min-height:62px;text-align:left;overflow-wrap:anywhere}#mods [data-mod] b{font-size:17px}#mods [data-mod] span{font-size:14px;font-weight:500;line-height:1.35;color:#e6dff2}
#mods .more{padding:0;font-size:22px}#mods nav{display:flex;flex-wrap:wrap;gap:10px}#mods nav button{flex:1 1 150px}#mods #modopen{background:#ffd257;color:#221a2e}
#modbad{margin:0;padding:10px 14px;list-style:none;border-radius:12px;background:#7a0f3b;font-size:14px;font-weight:600;overflow-wrap:anywhere;-webkit-user-select:text;user-select:text}
#modoops{position:absolute;left:50%;transform:translateX(-50%);top:calc(50px + env(safe-area-inset-top));margin:0;padding:8px 14px;max-width:min(560px,94%);border-radius:10px;background:#7a0f3b;font-size:14px;font-weight:600;overflow-wrap:anywhere;pointer-events:none}`;
const make = <K extends keyof HTMLElementTagNameMap>(tag: K, id = '', ...inside: (Node | string)[]): HTMLElementTagNameMap[K] => { const e = document.createElement(tag); if (id) e.id = id; e.append(...inside); return e; };

/** A button that is already down when a gamepad is first seen here, was for the page that opened the frame: until it is let go nothing gets clicked by it. */
function letGo(): void {
  let held = true;
  const down = () => { const all = [...(navigator.getGamepads?.() ?? [])].filter((p) => p); return all.length ? all.some((p) => p!.buttons.some((b) => b.pressed)) : null; };
  const look = () => { if (down() === false) held = false; else requestAnimationFrame(look); };
  look();
  addEventListener('click', (e) => { if (held && !e.isTrusted && down()) { e.preventDefault(); e.stopImmediatePropagation(); } }, true);
}

/** For `put`: next to the button that starts, on the same line, so that a title which just fits stays as tall as it was. `more` is style for the two together. */
export const beside = (start: string, more = '') => (b: HTMLButtonElement): void => {
  const go = document.querySelector<HTMLElement>(start)!, both = make('div');
  both.style.cssText = `display:flex;gap:10px;align-items:stretch;flex:1 0 auto;min-width:0;max-width:100%;grid-column:1/-1;${more}`;
  go.replaceWith(both);
  both.append(go, b);
  // Above the shadow that some put around the first one.
  Object.assign(b.style, { flex: 'none', width: 'auto', minHeight: '42px', margin: '0', position: 'relative', zIndex: '1' });
  Object.assign(go.style, { flex: '1 1 auto', width: 'auto', minWidth: '96px', margin: '0', paddingInline: '10px', whiteSpace: 'nowrap' });
};

/** The button for the title. In the frame it leaves the mod, and where there are no mods it is never seen. */
export function mods(o: PageOptions): ModPage | null {
  const button = make('button', 'modgo');
  button.type = 'button';
  button.className = 'plain';
  const title = document.querySelector<HTMLElement>(o.title ?? '#title')!, hall = title.querySelector<HTMLElement>('.hall');
  if (o.put) o.put(button); else if (hall) hall.before(button); else title.append(button);
  const label = () => { const t = words(); button.textContent = door ? t.leave : t.mods; };
  label();
  // Some games change their language while they are open.
  new MutationObserver(label).observe(document.documentElement, { attributes: true, attributeFilter: ['lang'] });
  if (door) {
    button.addEventListener('click', () => say({ do: 'leave' }));
    const lang = document.documentElement.lang, line = title.querySelector<HTMLElement>(o.intro ?? '[data-t=intro], [data-t=lead], .lead');
    if (o.mod) {
      const about = line ?? make('p'), head = title.querySelector('h1, h2');
      if (!line) if (head) head.after(about); else button.before(about);
      // No longer a text of the game, which writes its own again whenever the language changes.
      delete about.dataset.t;
      about.textContent = `${textIn(o.mod.name, lang)}${o.mod.about ? `${words().colon}${textIn(o.mod.about, lang)}` : ''}`;
    }
    letGo();
    // What is set in the lobby to save power.
    Object.assign(picture, door.data.picture);
    if (door.data.muted && o.sound && !o.sound.muted) { if (o.mute) o.mute(); else o.sound.muted = true; }
    return null;
  }
  button.hidden = !!o.party || typeof gameScript === 'undefined';
  if (button.hidden) return null;
  const page = new ModPage(o, button);
  button.addEventListener('click', () => page.open());
  return page;
}

export class ModPage {
  private frame: ModFrame | null = null;
  private now: Entry | null = null;
  /** Whether the game in the frame has started. Until then every problem ends it. */
  private up = false;
  private problems: string[] = [];
  private hush = 0;
  private asked = 0;
  private pad = new Pad({}, () => false);
  private title = make('h2');
  private intro = make('p');
  private bad = make('ul', 'modbad');
  private rows = make('div', 'modlist');
  private choose = make('button', 'modopen');
  private leave = make('button', 'modback');
  private input = make('input', 'modfile');
  private oops = make('p', 'modoops');
  private holder = make('div', 'modframe');
  readonly list = make('section', 'mods', make('div', '', this.title, this.intro, this.bad, this.rows, make('nav', '', this.choose, this.leave), this.input));
  private box = make('div', 'modbox', this.holder, this.oops);
  private menu = new Menu(this.pad, () => (this.list.hidden || this.frame ? null : this.list), () => this.close());

  constructor(private o: PageOptions, private button: HTMLButtonElement) {
    const look = make('style', '', LOOK);
    this.list.setAttribute('role', 'dialog');
    this.bad.setAttribute('role', 'alert'); this.oops.setAttribute('role', 'alert');
    this.input.type = 'file'; this.input.accept = '.js,.json,text/javascript,application/json';
    this.list.hidden = this.box.hidden = this.bad.hidden = this.oops.hidden = this.input.hidden = true;
    document.head.append(look);
    document.body.append(this.list, this.box);
    this.choose.addEventListener('click', () => this.ask());
    this.leave.addEventListener('click', () => this.close());
    this.input.addEventListener('change', () => { const f = this.input.files?.[0]; this.input.value = ''; if (f) void this.bring(f); });
    // Nothing that is touched, turned or typed here is for the game below.
    for (const type of ['pointerdown', 'pointerup', 'pointermove', 'touchstart', 'touchmove', 'touchend', 'mousedown', 'mouseup', 'wheel', 'contextmenu', 'click', 'dblclick', 'keydown', 'keyup']) for (const e of [this.list, this.box]) e.addEventListener(type, (ev) => ev.stopPropagation());
    addEventListener('keydown', (e) => this.key(e), true);
    // Whoever holds the game with the button of this page means the one in the frame: the lobby does, for the back key of a phone.
    addEventListener('click', (e) => { const b = held(); if (this.frame && b && e.target instanceof Node && b.contains(e.target)) { e.stopImmediatePropagation(); this.frame.tell({ do: 'pause' }); } }, true);
  }
  get playing(): boolean { return !!this.frame; }

  private key(e: KeyboardEvent): void {
    if (this.frame) { e.stopImmediatePropagation(); if (!e.isTrusted && e.code === 'KeyP') this.frame.tell({ do: 'pause' }); return; }
    if (this.list.hidden) return;
    e.stopImmediatePropagation();
    if (e.code === 'Escape') { e.preventDefault(); this.close(); }
    const way = WAYS[e.code];
    if (way && !e.ctrlKey && !e.metaKey && !e.altKey) { e.preventDefault(); this.menu.move(way); }
  }

  open(): void {
    this.o.loop.stop();
    this.problems = [];
    this.list.hidden = false;
    this.fill();
    // What is down now was for the button that led here.
    this.pad.read();
    this.look();
    (this.rows.querySelector('button') ?? this.choose).focus({ preventScroll: true });
  }
  private look(): void {
    cancelAnimationFrame(this.asked);
    let was = 0;
    const run = (t: number) => { this.asked = requestAnimationFrame(run); this.pad.read(); this.menu.read(was ? Math.min(0.1, (t - was) / 1000) : 0); was = t; };
    this.asked = requestAnimationFrame(run);
  }
  close(): void {
    this.list.hidden = true;
    cancelAnimationFrame(this.asked);
    // The button of a gamepad that led out must not lead in again.
    const wait = () => { if (!this.list.hidden) return; if ([...(navigator.getGamepads?.() ?? [])].some((p) => p?.buttons.some((b) => b.pressed))) { this.asked = requestAnimationFrame(wait); return; } this.o.loop.start(); };
    wait();
    this.button.focus({ preventScroll: true });
  }

  private get at(): string { return `${this.o.id}_mods`; }
  private stored(): Stored[] {
    const all = kept(this.at).files as unknown;
    return Array.isArray(all) ? all.filter((m) => typeof m?.name === 'string' && typeof m.text === 'string').slice(0, MANY) : [];
  }
  private store(files: Stored[]): void { keep(this.at, { files }); }
  private results(): Record<string, Record<string, string>> { return kept(`${this.at}_kept`) as Record<string, Record<string, string>>; }
  private entries(): Entry[] {
    const lang = document.documentElement.lang;
    const own = this.stored().flatMap((m): Entry[] => { try { return [{ key: `own ${m.name}`, file: modFile(m.name, m.text), name: String(m.title || m.name), about: m.title ? m.name : '', own: true }]; } catch { return []; } });
    return [...this.o.samples.map((s) => ({ key: s.file, file: modFile(s.file, s.text), name: textIn(s.name, lang), about: textIn(s.about, lang), own: false })), ...own];
  }

  private fill(): void {
    const t = words();
    this.title.textContent = t.mods; this.intro.textContent = t.intro; this.choose.textContent = t.open; this.leave.textContent = t.back;
    this.list.setAttribute('aria-label', t.mods);
    this.rows.replaceChildren(...this.entries().map((e) => {
      const go = make('button', '', make('b', '', e.name), make('span', '', e.about)), more = make('button', '', e.own ? '×' : '↓');
      go.dataset.mod = e.file.name;
      go.addEventListener('click', () => this.play(e));
      more.className = 'more';
      more.title = e.own ? t.remove : t.save;
      more.setAttribute('aria-label', `${more.title}${t.colon}${e.name}`);
      more.addEventListener('click', () => (e.own ? this.remove(e) : save(e.file)));
      return make('div', '', go, more);
    }));
    this.tell();
  }
  private tell(): void {
    this.bad.hidden = !this.problems.length;
    this.bad.replaceChildren(...this.problems.slice(0, 6).map((s) => make('li', '', s)));
    if (this.problems.length) this.bad.scrollIntoView({ block: 'nearest' });
  }

  private ask(): void {
    // A browser opens the choice of files only for a hand on the page, and it cannot be used with a gamepad anyway.
    if (navigator.userActivation && !navigator.userActivation.isActive) { this.problems = [words().hand]; return this.tell(); }
    this.input.click();
  }
  private async bring(f: File): Promise<void> {
    this.problems = [];
    try {
      const file = await readModFile(f, MOST);
      this.store([{ name: file.name, text: file.text, title: '' }, ...this.stored().filter((m) => m.name !== file.name)].slice(0, MANY));
      this.fill();
      const e = this.entries().find((e) => e.own && e.file.name === file.name);
      if (e) this.play(e);
    } catch (e) {
      this.problems = [e instanceof ModFileError ? words().file[e.why] : String(e)];
      this.tell();
    }
  }
  private remove(e: Entry): void {
    this.store(this.stored().filter((m) => m.name !== e.file.name));
    const all = this.results();
    delete all[e.key];
    keep(`${this.at}_kept`, all);
    this.fill();
    this.choose.focus();
  }

  private play(e: Entry): void {
    if (this.frame) return;
    cancelAnimationFrame(this.asked);
    this.problems = [];
    this.now = e;
    this.up = false;
    this.box.hidden = false;
    const all = this.results(), had = Object.hasOwn(all, e.key) ? all[e.key] : {}, set = this.o.set?.() ?? {}, store: Record<string, string> = {};
    for (const k of this.o.keys) {
      const first = set[k];
      // Some games keep plain text.
      if (typeof first === 'string') { store[k] = had[k] ?? first; continue; }
      let was: unknown;
      try { was = JSON.parse(had[k] ?? 'null'); } catch { /* Broken: starts over. */ }
      if (Array.isArray(first) || Array.isArray(was)) store[k] = JSON.stringify(was ?? first);
      // In the language of the page, whatever it was the last time.
      else if (!first && (was === null || typeof was !== 'object')) { if (had[k] !== undefined) store[k] = had[k]; }
      else store[k] = JSON.stringify({ ...first, ...(was as object), ...(first && 'lang' in first ? { lang: (first as { lang: string }).lang } : {}) });
    }
    const data: Given = { store, muted: !!this.o.sound?.muted, picture: { fps: picture.fps, sharp: picture.sharp } };
    this.frame = new ModFrame(this.holder, { script: `(${gameScript})()`, html: HTML, mods: [e.file], data, title: e.name, onSay: (m) => this.said(m as Said), onProblem: (p) => this.wrong(p) });
  }
  private stop(): void {
    this.frame?.stop();
    this.frame = null;
    this.now = null;
    clearTimeout(this.hush);
    this.oops.hidden = this.box.hidden = true;
    document.body.classList.remove('playing');
    this.fill();
    this.pad.read();
    this.look();
    this.choose.focus({ preventScroll: true });
    // Now that it can be seen, what went wrong comes into view.
    this.tell();
  }
  private wrong(p: Problem): void {
    const t = words(), text = p.why === 'stuck' ? t.stuck : p.why === 'left' ? t.left : `${p.mod || this.now?.file.name || ''}${p.line ? ` ${t.line(p.line)}` : ''}${t.colon}${[p.at, p.text].filter(Boolean).join(' ')}`;
    this.problems.push(text);
    // One that is left out is told of by the game itself, after all that is wrong with it.
    if (p.why === 'stuck' || p.why === 'left' || (!this.up && p.why === 'game')) return this.stop();
    if (!this.up) return;
    this.oops.textContent = text;
    this.oops.hidden = false;
    clearTimeout(this.hush);
    this.hush = window.setTimeout(() => { this.oops.hidden = true; }, 9000);
  }
  private said(m: Said): void {
    const e = this.now;
    if (!e || !m || typeof m !== 'object') return;
    if (m.do === 'bad' || m.do === 'leave') this.stop();
    else if (m.do === 'playing') document.body.classList.toggle('playing', m.on === true && this.o.pauses !== false);
    else if (m.do === 'up') {
      this.up = true;
      if (e.own && typeof m.name === 'string') this.store(this.stored().map((s) => (s.name === e.file.name ? { ...s, title: m.name.slice(0, 40) } : s)));
    } else if (m.do === 'keep' && typeof m.text === 'string' && this.o.keys.includes(m.key)) {
      const all = this.results(), mine = { ...(Object.hasOwn(all, e.key) ? all[e.key] : {}), [m.key]: m.text };
      if (JSON.stringify(mine).length < MOST_KEPT) keep(`${this.at}_kept`, { ...all, [e.key]: mine });
    } else if (m.do === 'need' && typeof m.what === 'string' && this.o.need) {
      const { frame } = this;
      this.o.need(m.what).then((got) => { if (this.frame === frame) frame?.tell({ do: 'got', what: m.what, got }); }, () => { /* Asked again later. */ });
    }
  }
}

/** To begin one's own mod with. */
function save(file: ModFile): void {
  const a = make('a');
  a.href = URL.createObjectURL(new Blob([file.text], { type: file.script ? 'text/javascript' : 'application/json' }));
  a.download = file.name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 10000);
}
