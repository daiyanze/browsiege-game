// The halls that somebody has arranged: six of them, which one is theirs, and the page on which one goes from one to another,
// hands one over as a seed and takes one from somebody else. Every hall is kept as its seed, so there is only one way to read them.
import { GAMES } from 'virtual:cast';
import { keep, kept } from '../../shared/engine';
import OWN from './hall/layout.json';
import type { Layout } from './hall/plan';
import { readLayout, readSeed, renew, type Got, type No } from './hall/seed';
import { maker, type MakerKey } from './maker-words';
import { prefs, tidyName } from './prefs';

const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
const SLOTS = 6;
interface Slot { name: string; seed: string }
/** `mine` is the hall that is open, which stays as it was while one arranges the slot that it came from (`of`). `at` is the one that was arranged last. */
interface Kept { slots: (Slot | null)[]; mine: string; of: number; at: number }
const TABS = ['keeps', 'send', 'take'] as const;
type Tab = (typeof TABS)[number];

export interface Asks {
  say(text: string): void; sing(what: 'move' | 'pick' | 'back' | 'tick' | 'win'): void;
  /** Whether a gamepad is in somebody's hands: it cannot write. */ padded(): boolean;
  /** A small picture of a hall. */ paint(c: HTMLCanvasElement, l: Layout, w: number, h: number): void;
  /** The seed of a layout, without changing the hall there is. */ seed(l: Layout): string;
  /** Goes there to arrange it. With `wear` it opens as soon as everybody gets everywhere. */ arrange(slot: number, wear?: boolean): void;
  /** Another hall is the one that is open. */ worn(): void;
}
/** The hall for all. */
export const USUAL = OWN as Layout;
const index = (v: unknown, or: number): number => (Number.isInteger(v) && (v as number) >= 0 && (v as number) < SLOTS ? (v as number) : or);

export class Keeps {
  private have: Kept;
  private tab: Tab = 'keeps';
  /** What is chosen: 0 is the hall for all, and then the slots. */
  private sel = 1;
  /** The one that is arranged right now, or -1. */
  editing = -1;
  private tiles: HTMLButtonElement[];
  private got: Got | null = null;
  private sure = -1;
  constructor(private asks: Asks) {
    const was = kept('halls'), slots = Array.isArray(was.slots) ? was.slots : [];
    this.have = {
      slots: Array.from({ length: SLOTS }, (_, i) => { const s = slots[i] as Partial<Slot> | null | undefined; return s && typeof s.seed === 'string' && typeof readSeed(s.seed) !== 'string' ? { name: tidyName(s.name).trim() || maker('slot', { n: i + 1 }), seed: renew(s.seed) } : null; }),
      mine: typeof was.mine === 'string' && typeof readSeed(was.mine) !== 'string' ? renew(was.mine) : '', of: index(was.of, -1), at: index(was.at, 0),
    };
    for (const t of TABS) { const b = document.createElement('button'); b.onclick = () => this.open(t); $('keepTabs').append(b); }
    this.tiles = Array.from({ length: SLOTS + 1 }, (_, i) => {
      const b = document.createElement('button'), c = document.createElement('canvas'), n = document.createElement('b'), s = document.createElement('small');
      b.append(c, n, s); b.onfocus = () => this.choose(i);
      // A pointer first says which one. Enter and the gamepad go there at once.
      b.onclick = (e) => { this.choose(i); if (!e.detail) this.go(); };
      b.ondblclick = () => this.go();
      $('keepList').append(b); return b;
    });
    $('keepEdit').onclick = () => this.go();
    $('keepUse').onclick = () => this.use();
    $('keepName').onclick = () => this.rename();
    $('keepClear').onclick = () => this.clear();
    const name = $<HTMLInputElement>('keepWrite');
    name.oninput = () => { const s = this.slot(); if (s) { s.name = tidyName(name.value).trim() || s.name; this.save(); this.tiles[this.sel].querySelector('b')!.textContent = s.name; } };
    name.onblur = () => { name.hidden = true; $('keepSaid').hidden = false; this.choose(this.sel); };
    name.onkeydown = (e) => { if (e.key === 'Enter' && !e.isComposing) { // Or the same key would press the tile that it goes to.
      e.preventDefault(); e.stopPropagation(); this.tiles[this.sel].focus(); } };
    $('seedCopy').onclick = () => this.copy();
    $('seedSave').onclick = () => this.file();
    const box = $<HTMLTextAreaElement>('seedIn'), file = $<HTMLInputElement>('seedFile');
    box.oninput = () => { this.read(box.value); if (this.got) box.blur(); };
    $('seedPaste').onclick = async () => { let text = ''; try { text = await navigator.clipboard.readText(); } catch { /* It may not. */ } if (!text) { asks.say(maker('noPaste')); return box.focus(); } box.value = text.slice(0, 200000); this.read(text); };
    $('seedLoad').onclick = () => file.click();
    file.onchange = async () => { const f = file.files?.[0]; file.value = ''; if (!f) return; const text = f.size > 200000 ? '' : await f.text(); box.value = text; this.read(text); };
    $('seedLook').onclick = () => this.put(false);
    $('seedWear').onclick = () => this.put(true);
  }
  private save(): void { keep('halls', this.have); }

  // ---- what there is ----
  /** The hall that is open, or null if it is the one for all. */
  get mine(): string { return this.have.mine; }
  layout(seed: string): Layout { const got = seed ? readSeed(seed) : null; return got && typeof got !== 'string' ? got.layout : USUAL; }
  /** Which one to go on with. */
  get last(): number { return this.have.at; }
  of(slot: number): Layout { return this.layout(this.have.slots[slot]?.seed ?? ''); }
  name(slot: number): string { return this.have.slots[slot]?.name ?? maker('slot', { n: slot + 1 }); }
  /** One begins to arrange this one. */
  begin(slot: number): void { this.editing = this.have.at = slot; this.sel = slot + 1; this.save(); }
  /** Whether what is in this slot is the hall that is open. */
  isOpen(slot: number): boolean { return !!this.have.mine && this.have.slots[slot]?.seed === this.have.mine; }
  /** Every change goes here at once. What nobody has touched yet takes no slot. */
  changed(seed: string): void {
    if (this.editing < 0) return;
    const s = this.have.slots[this.editing]; if (s) s.seed = seed; else this.have.slots[this.editing] = { name: maker(`name${this.editing}` as MakerKey), seed };
    this.save();
  }
  /** Opens the doors of what is in this slot, or of the hall for all. */
  wear(slot: number): void { this.have.mine = slot < 0 ? '' : this.have.slots[slot]?.seed ?? ''; this.have.of = this.have.mine ? slot : -1; this.save(); }
  has(slot: number): boolean { return !!this.have.slots[slot]; }
  /** Whether the hall that is open came from this slot. */
  came(slot: number): boolean { return this.have.of === slot && !!this.have.mine; }

  // ---- the page ----
  private slot(): Slot | null { return this.have.slots[this.sel - 1] ?? null; }
  open(tab: Tab = this.tab): void {
    this.tab = tab; this.sure = -1; if (this.editing >= 0) this.sel = this.editing + 1; this.show();
    (tab === 'keeps' ? this.tiles[this.sel] : tab === 'send' ? $('seedCopy') : $(this.got ? 'seedWear' : 'seedPaste')).focus({ preventScroll: true });
  }
  by(n: number): void { this.asks.sing('move'); this.open(TABS[(TABS.indexOf(this.tab) + n + TABS.length) % TABS.length]); }
  show(): void {
    TABS.forEach((t, i) => { const b = $('keepTabs').children[i]; b.textContent = maker(`tab_${t}`); b.setAttribute('aria-pressed', String(t === this.tab)); });
    for (const t of TABS) $(`keep_${t}`).hidden = t !== this.tab;
    for (const e of document.querySelectorAll<HTMLElement>('#keeps [data-on]')) e.hidden = e.dataset.on !== this.tab;
    if (this.tab === 'keeps') {
      this.tiles.forEach((b, i) => {
        const s = this.have.slots[i - 1], c = b.querySelector('canvas')!, on = i ? this.came(i - 1) : !this.have.mine;
        b.classList.toggle('empty', i > 0 && !s); b.classList.toggle('on', on);
        b.querySelector('b')!.textContent = i ? s?.name ?? maker('slot', { n: i }) : maker('house');
        b.querySelector('small')!.textContent = on ? maker('inUse') : i && i - 1 === this.editing ? maker('editing') : i && !s ? maker('empty') : '';
        if (!i || s) this.asks.paint(c, this.layout(s?.seed ?? ''), 220, 136); else c.width = c.width;
      });
      this.choose(this.sel);
    }
    if (this.tab === 'send') {
      const seed = this.sent(); $<HTMLTextAreaElement>('seedOut').value = seed; $('sendLine').textContent = maker('sendLine', { n: seed.length }); $('sendName').textContent = this.slot()?.name ?? maker('house');
      this.asks.paint($<HTMLCanvasElement>('sendPic'), this.layout(this.slot()?.seed ?? ''), 460, 285);
    }
    if (this.tab === 'take') this.tell();
  }
  private sent(): string { return this.slot()?.seed ?? this.asks.seed(USUAL); }
  private choose(i: number): void {
    if (i !== this.sel) this.sure = -1;
    this.sel = i; const s = this.slot();
    this.tiles.forEach((b, n) => b.classList.toggle('under', n === i));
    $('keepSaid').textContent = i ? s?.name ?? maker('slot', { n: i }) : maker('house');
    $('keepEdit').hidden = !i; $('keepUse').hidden = i > 0 && !s; $('keepName').hidden = $('keepClear').hidden = !s;
  }
  private go(): void { if (!this.sel) return this.use(); this.asks.sing('pick'); this.asks.arrange(this.sel - 1); }
  private use(): void {
    if (this.sel && !this.slot()) return;
    // Whether everybody gets everywhere is only known once it stands.
    if (this.sel) { this.asks.sing('pick'); return this.asks.arrange(this.sel - 1, true); }
    this.wear(-1); this.asks.sing('win'); this.asks.say(maker('used', { name: maker('house') })); this.asks.worn(); this.show();
  }
  private rename(): void {
    const s = this.slot(); if (!s) return;
    // A gamepad has no letters. It goes through some names.
    if (this.asks.padded()) { const all = Array.from({ length: SLOTS }, (_, i) => maker(`name${i}` as MakerKey)); s.name = all[(all.indexOf(s.name) + 1) % all.length]; this.save(); this.show(); return; }
    const e = $<HTMLInputElement>('keepWrite'); e.value = s.name; e.hidden = false; $('keepSaid').hidden = true; e.focus(); e.select();
  }
  private clear(): void {
    const s = this.slot(), i = this.sel - 1; if (!s) return;
    if (this.sure !== i) { this.sure = i; return this.asks.say(maker('sure', { name: s.name })); }
    this.sure = -1; this.have.slots[i] = null; if (this.have.of === i) this.have.of = -1; this.save(); this.asks.sing('back');
    // The one that is being arranged begins anew.
    if (i === this.editing) return this.asks.arrange(i);
    this.show(); this.tiles[this.sel].focus({ preventScroll: true });
  }

  // ---- seeds ----
  private copy(): void {
    const e = $<HTMLTextAreaElement>('seedOut'), done = () => { this.asks.sing('tick'); this.asks.say(maker('copied')); };
    e.focus(); e.select(); let ok = false; try { ok = document.execCommand('copy'); } catch { /* Then the other way. */ }
    if (ok) { e.blur(); $('seedCopy').focus({ preventScroll: true }); return done(); }
    void navigator.clipboard?.writeText(e.value).then(done, () => this.asks.say(maker('byHand')));
  }
  private file(): void {
    const a = document.createElement('a'), url = URL.createObjectURL(new Blob([this.sent()], { type: 'text/plain' }));
    a.href = url; a.download = `browsiege-hall-${this.sel}.txt`; a.click(); setTimeout(() => URL.revokeObjectURL(url), 5000);
  }
  private why: No = 'none';
  private read(text: string): void {
    const old = readSeed(text), l = old === 'none' && text.includes('{') ? readLayout(text) : null, got = l ? { layout: l, added: [], lost: 0 } : old;
    this.got = typeof got === 'string' ? null : got; if (typeof got === 'string') this.why = got;
    this.tell(); this.asks.sing(this.got ? 'tick' : 'back'); if (this.got) $('seedWear').focus({ preventScroll: true });
  }
  private empty(): number { return this.have.slots.findIndex((s, i) => !s && i !== this.editing); }
  private tell(): void {
    const g = this.got, to = this.empty(), box = $<HTMLTextAreaElement>('seedIn'), lines: [string, string][] = [];
    box.placeholder = maker('takeLine');
    if (g) {
      const l = this.layout(this.asks.seed(g.layout)), name = (id: string) => GAMES.find((o) => o.id === id)?.name[prefs.lang] ?? id;
      lines.push(['ok', maker('whole')], ['ok', maker('counts', { a: Object.keys(l.move ?? {}).length - 1 + (l.more?.length ?? 0), b: (l.decor?.length ?? 0) + (l.pillars?.length ?? 0) })]);
      const own = (g.layout.made?.length ?? 0) + +!!g.layout.weave + +!!g.layout.glow; if (own) lines.push(['ok', maker('carries', { n: own })]);
      if (g.added.length) lines.push(['warn', maker('added', { names: g.added.map(name).join(', ') })]);
      if (g.lost) lines.push(['warn', maker('lost', { n: g.lost })]);
      lines.push(to < 0 ? ['warn', maker('noRoom')] : ['', maker('goes', { name: maker(`name${to}` as MakerKey) })]);
    } else if (box.value.trim()) lines.push(['warn', maker(`no_${this.why}`)]);
    $('takeSaid').replaceChildren(...lines.map(([c, text]) => { const p = document.createElement('p'); p.className = c; p.textContent = text; return p; }));
    const pic = $<HTMLCanvasElement>('takePic'); pic.hidden = !g; if (g) this.asks.paint(pic, g.layout, 460, 285);
    for (const id of ['seedLook', 'seedWear']) $<HTMLButtonElement>(id).disabled = !g || to < 0;
  }
  /** It goes into an empty slot, and from there on it is like any other. */
  private put(wear: boolean): void {
    const to = this.empty(); if (!this.got || to < 0) return;
    this.have.slots[to] = { name: maker(`name${to}` as MakerKey), seed: this.asks.seed(this.got.layout) }; this.save();
    this.got = null; $<HTMLTextAreaElement>('seedIn').value = ''; this.asks.sing('pick'); this.asks.arrange(to, wear);
  }
}
