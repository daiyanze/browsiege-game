// The page's side of mods: the list to choose from, and the frame in which the game is played with one.
// The game in the frame is this very script once more, so there is no second build and nothing to fetch.
import { keep, kept } from '../../../shared/engine';
import { ModFileError, ModFrame, modFile, readModFile, type ModFile, type Problem } from '../../../shared/engine/mods';
import SIGNUP from 'mod:signup.json';
import RUSH from 'mod:rush.json';
import STREAK from 'mod:streak.js';
import type { Kind } from './data';
import { T } from './words';

/** What the page gives to the game in the frame. */
export interface Given { team: Kind[]; muted: boolean; best: Record<string, number> }
/** What the game in the frame says. A mod could say it too, so nothing of it is taken on trust. */
export type Said = { do: 'up'; name: string } | { do: 'bad' } | { do: 'leave' } | { do: 'playing'; on: boolean } | { do: 'best'; level: string; n: number };

/** The whole script, which build.mjs puts into a function of this name. */
declare const siegeScript: () => void;

/** `key` is what its results are kept under. */
interface Entry { key: string; file: ModFile; name: string; about: string; own: boolean }
interface Stored { name: string; text: string; title: string }

const SAMPLES: [string, string][] = [['signup.json', SIGNUP], ['rush.json', RUSH], ['streak.js', STREAK]];
/** A file that is kept has to fit next to everything else that the site keeps. */
const MOST = 200_000, MANY = 8;

const $ = <E extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as E;
/** As it stands in the file, before anybody has changed anything. */
const HTML = [...document.querySelectorAll('style, body > #app, body > .panel:not(#mods)')].map((e) => e.outerHTML).join('');

export class ModPage {
  private frame: ModFrame | null = null;
  private now: Entry | null = null;
  /** Whether the game in the frame has started. Until then every problem ends it. */
  private up = false;
  private problems: string[] = [];
  private hush = 0;

  /** `leave` and `back` stop this page's own game and let it go on; `given` is asked for whenever a mod starts. */
  constructor(private o: { leave(): void; back(): void; given(): Omit<Given, 'best'> }) {
    $('modopen').addEventListener('click', () => this.ask());
    const input = $<HTMLInputElement>('modfile');
    input.addEventListener('change', () => { const f = input.files?.[0]; input.value = ''; if (f) void this.open(f); });
    // Whoever holds the game with the button of this page means the one in the frame: the lobby does, for the back key of a phone.
    $('pause').addEventListener('click', () => this.frame?.tell({ do: 'pause' }));
  }
  get playing(): boolean { return !!this.frame; }

  private stored(): Stored[] {
    const all = kept('siege_mods') as unknown;
    return Array.isArray(all) ? all.filter((m) => typeof m?.name === 'string' && typeof m.text === 'string').slice(0, MANY) : [];
  }
  private entries(): Entry[] {
    const own = this.stored().flatMap((m): Entry[] => { try { return [{ key: `own ${m.name}`, file: modFile(m.name, m.text), name: String(m.title || m.name), about: m.title ? m.name : '', own: true }]; } catch { return []; } });
    return [...SAMPLES.map(([name, text]) => ({ key: name, file: modFile(name, text), name: T.samples[name][0], about: T.samples[name][1], own: false })), ...own];
  }
  private results(): Record<string, Record<string, number>> { const all = kept('siege_mod_best') as Record<string, Record<string, number>>; return all && typeof all === 'object' ? all : {}; }

  /** Fills the list. The page shows the panel itself. */
  list(): void {
    $('modlist').replaceChildren(...this.entries().map((e, i) => {
      const row = document.createElement('div'), go = document.createElement('button'), more = document.createElement('button'), name = document.createElement('b'), about = document.createElement('span');
      name.textContent = e.name;
      about.textContent = e.about;
      go.append(name, about);
      go.dataset.mod = e.file.name;
      if (!i) go.dataset.first = '';
      go.addEventListener('click', () => this.play(e));
      more.className = 'more';
      more.textContent = e.own ? '×' : '↓';
      more.title = e.own ? T.modRemove : T.modSave;
      more.setAttribute('aria-label', `${more.title}${T.colon}${e.name}`);
      more.addEventListener('click', () => (e.own ? this.remove(e) : save(e.file)));
      row.append(go, more);
      return row;
    }));
    this.tell();
  }
  private tell(): void {
    const bad = $('modbad');
    bad.hidden = !this.problems.length;
    bad.replaceChildren(...this.problems.slice(0, 6).map((s) => { const li = document.createElement('li'); li.textContent = s; return li; }));
    if (this.problems.length) bad.scrollIntoView({ block: 'nearest' });
  }
  /** Nothing is wrong any more once the player comes here anew. */
  clear(): void { this.problems = []; }

  private ask(): void {
    // A browser opens the choice of files only for a hand on the page, and it cannot be used with a gamepad anyway.
    if (navigator.userActivation && !navigator.userActivation.isActive) { this.problems = [T.modHand]; return this.tell(); }
    $('modfile').click();
  }
  private async open(f: File): Promise<void> {
    this.clear();
    try {
      const file = await readModFile(f, MOST);
      keep('siege_mods', [{ name: file.name, text: file.text, title: '' }, ...this.stored().filter((m) => m.name !== file.name)].slice(0, MANY));
      this.list();
      const e = this.entries().find((e) => e.own && e.file.name === file.name);
      if (e) this.play(e);
    } catch (e) {
      this.problems = [e instanceof ModFileError ? T.modFile[e.why] : String(e)];
      this.tell();
    }
  }
  private remove(e: Entry): void {
    keep('siege_mods', this.stored().filter((m) => m.name !== e.file.name));
    const all = this.results();
    delete all[e.key];
    keep('siege_mod_best', all);
    this.list();
    $('modopen').focus();
  }

  private play(e: Entry): void {
    if (this.frame) return;
    this.o.leave();
    this.clear();
    this.now = e;
    this.up = false;
    $('modbox').hidden = false;
    const data: Given = { ...this.o.given(), best: this.results()[e.key] ?? {} };
    this.frame = new ModFrame($('modframe'), { script: `(${siegeScript})()`, html: HTML, mods: [e.file], data, title: e.name, onSay: (m) => this.said(m as Said), onProblem: (p) => this.wrong(p) });
  }
  private stop(): void {
    this.frame?.stop();
    this.frame = null;
    this.now = null;
    clearTimeout(this.hush);
    $('modoops').hidden = $('modbox').hidden = true;
    document.body.classList.remove('playing');
    this.list();
    this.o.back();
    // Now that it can be seen, what went wrong comes into view.
    this.tell();
  }
  private wrong(p: Problem): void {
    const text = p.why === 'stuck' ? T.modStuck : p.why === 'left' ? T.modLeft : `${p.mod || this.now?.file.name || ''}${p.line ? ` ${T.modLine(p.line)}` : ''}${T.colon}${[p.at, p.text].filter(Boolean).join(' ')}`;
    this.problems.push(text);
    // One that is left out is told of by the game itself, after all that is wrong with it.
    if (p.why === 'stuck' || p.why === 'left' || (!this.up && p.why === 'game')) return this.stop();
    if (!this.up) return;
    const el = $('modoops');
    el.textContent = text;
    el.hidden = false;
    clearTimeout(this.hush);
    this.hush = window.setTimeout(() => { el.hidden = true; }, 9000);
  }
  private said(m: Said): void {
    const e = this.now;
    if (!e || !m || typeof m !== 'object') return;
    if (m.do === 'bad' || m.do === 'leave') this.stop();
    else if (m.do === 'playing') document.body.classList.toggle('playing', m.on === true);
    else if (m.do === 'up') {
      this.up = true;
      if (e.own && typeof m.name === 'string') keep('siege_mods', this.stored().map((s) => (s.name === e.file.name ? { ...s, title: m.name.slice(0, 40) } : s)));
    } else if (m.do === 'best' && typeof m.level === 'string' && /^[a-z][a-z0-9-]{1,31}$/.test(m.level) && Number.isInteger(m.n) && m.n > 0 && m.n < 200) {
      const all = this.results(), mine = Object.hasOwn(all, e.key) ? all[e.key] : {};
      if (Object.keys(mine).length < 40 && !((mine[m.level] ?? 0) >= m.n)) keep('siege_mod_best', { ...all, [e.key]: { ...mine, [m.level]: m.n } });
    }
  }
}

/** To begin one's own mod with. */
function save(file: ModFile): void {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([file.text], { type: file.script ? 'text/javascript' : 'application/json' }));
  a.download = file.name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 10000);
}
