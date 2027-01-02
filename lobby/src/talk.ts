// Everybody of a room writes and talks to each other, in the hall and in the games. Both go through the room itself, see
// `Chat` and `Voice` of syndroo/lan: no server, and nobody outside of the room. The microphone is always shut in the
// beginning, and it is said wherever one is that it is open. This also opens over a game, which goes on meanwhile.
import { CAST, GAMES } from 'virtual:cast';
import { Chat, MicError, Voice } from 'syndroo/lan';
import { canSee, type Company, type Mate } from './company';
import { prefs, save } from './prefs';
import { TINTS } from './hall/hall';
import { WORDS, type Key } from './words';

const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
export const TABS = ['chat', 'voice', 'room'] as const;
type Tab = (typeof TABS)[number];
/** Said with one press. Everybody reads them in their own language. */
const QUICK = ['hi', 'come', 'ready', 'wait', 'again', 'nice', 'help', 'thanks', 'bye'] as const;
/** For how long the last line stays over somebody's head and at the edge of the screen. */
const STAYS = 6000;
interface Asks {
  say(text: string): void; sing(what: 'tick' | 'move' | 'back' | 'here' | 'pick'): void;
  /** The rows with the switches, see settings.ts. */ rows(): HTMLElement[];
  portrait(e: HTMLElement, id: string): void;
  /** Something shows on the page that has to be drawn anew: who is talking, what somebody said. */ shown(): void;
  /** Whether one is looking at the lines right now. */ open(): boolean;
  leave(): void;
  /** Whether one may go from here to where a room chooses a game, see den.ts. */ gathers(): boolean;
}
const put = (text: string, what: Record<string, string | number>): string => text.replace(/\{(\w+)\}/g, (all, k) => String(what[k] ?? all));
/** What is how, with the colon that the language has. */
const is = (what: string, how: string): string => `${what}${{ zh: '：', fr: ' : ' }[prefs.lang as string] ?? ': '}${how}`;

/** As many people on one page. */
const MATES = 8;
export class Talk {
  tab: Tab = 'chat';
  /** How many lines one has not seen. */
  unread = 0;
  private company: Company | null = null;
  private chat: Chat | null = null;
  private voice: Voice | null = null;
  /** Whom one does not want to hear, by number. */
  private deaf = new Set<number>();
  private last = new Map<number, { text: string; until: number }>();
  /** The line after the last one that is shown, or -1 for the newest. */
  private end = -1;
  private first = 0;
  private asking = false;
  /** The team that one talks with in the game that is open, or '' for everybody in the room. */
  private team = '';

  constructor(private asks: Asks) {
    for (const k of TABS) { const b = document.createElement('button'); b.dataset.tab = k; b.onclick = () => { asks.sing('move'); this.go(k); }; $('talkTabs').append(b); }
    for (const q of QUICK) { const b = document.createElement('button'); b.className = 'plate'; b.dataset.q = q; b.onclick = () => this.said(this.chat?.quick(q)); $('phrases').append(b); }
    const line = $<HTMLInputElement>('line'), send = (): void => { const how = this.chat?.say(line.value); if (how === 'ok') line.value = ''; this.said(how); };
    line.maxLength = Chat.LONGEST;
    $('send').onclick = send;
    line.onkeydown = (e) => { if (e.key === 'Enter' && !e.isComposing && line.value.trim()) { e.preventDefault(); e.stopPropagation(); send(); } };
    $('chatOn').onclick = () => { prefs.chat = true; save(); this.set(); this.show(); };
    $('talkMic').onclick = () => void this.mic();
    $('talkLeave').onclick = () => asks.leave();
    $('talkOld').onclick = () => this.leaf(-1); $('talkNew').onclick = () => this.leaf(1);
    new ResizeObserver(() => this.lines()).observe($('lines'));
  }

  // ---- the room ----
  /** One is in this room now, or in none. */
  join(company: Company | null): void {
    this.chat?.close(); this.voice?.close();
    this.chat = this.voice = null; this.company = company;
    this.team = ''; this.deaf.clear(); this.last.clear(); this.unread = 0; this.end = -1; $('feed').replaceChildren();
    this.set();
  }
  /** As the settings say. */
  set(): void {
    if (!this.company || !prefs.chat) { this.chat?.close(); this.chat = null; this.unread = 0; }
    else if (!this.chat) {
      this.chat = this.company.chat(Object.fromEntries(QUICK.map((q) => [q, WORDS.en[`q_${q}`]])));
      this.chat.on('line', (l) => this.heard(l.from, this.words(l), l.own));
      for (const id of this.deaf) this.chat.mute(id);
    }
    if (!this.company || !prefs.voice) { this.voice?.close(); this.voice = null; }
    else if (!this.voice) { this.voice = this.company.voice(this.team || 'all'); let was = ''; this.voice.on('change', () => { for (const s of this.voice?.speakers ?? []) if (this.deaf.has(s.id) && !s.muted) this.voice!.adjust(s.id, { muted: true }); const now = JSON.stringify([this.live, this.voice?.talking, this.voice?.speakers.map((s) => [s.id, s.mic, s.talking, s.linked])]); if (now !== was) { was = now; this.asks.shown(); if (this.asks.open() && this.tab === 'room') this.people(); } }); }
    if (this.voice) this.voice.volume = prefs.friends / 5;
    this.asks.shown();
  }
  /** Somebody came or went. Who has a number again is somebody else. */
  mates(): void {
    const here = new Set(this.company?.all.map((m) => m.id));
    for (const id of [...this.deaf]) if (!here.has(id)) this.deaf.delete(id);
    for (const id of [...this.last.keys()]) if (!here.has(id)) this.last.delete(id);
    if (this.asks.open() && this.tab === 'room') this.people();
  }
  /** From now on one hears only this team of a game and is only heard there, or with '' everybody again. */
  hush(team: string): void {
    if (team === this.team) return;
    this.team = team;
    if (this.voice) this.voice.channel = team || 'all';
    if (this.live) this.asks.say(WORDS[prefs.lang][team ? 'micTeam' : 'micOpen']);
    this.asks.shown();
  }
  /** Whether the others can hear this device. */
  get live(): boolean { return !!this.voice?.live; }
  talks(id: number): boolean { return id === this.company?.me ? !!this.voice?.talking : !!this.voice?.speakers.find((s) => s.id === id)?.talking; }
  /** What somebody has just said. */
  over(id: number): string { const l = this.last.get(id); return l && l.until > Date.now() ? l.text : ''; }
  /** Opens or shuts the microphone. */
  async mic(on = !this.live): Promise<void> {
    const t = WORDS[prefs.lang];
    if (!this.company || this.asking) return;
    if (!on) { if (this.live) { this.voice!.shut(); this.asks.sing('back'); this.asks.say(t.micShut); } return this.show(); }
    if (!prefs.voice) { prefs.voice = true; save(); this.set(); }
    this.asking = true;
    try { await this.voice!.open(); if (this.live) { this.asks.sing('here'); this.asks.say(this.team ? t.micTeam : t.micOpen); } }
    catch (e) { this.asks.sing('back'); this.asks.say(t[`mic_${e instanceof MicError ? e.why : 'busy'}`]); }
    this.asking = false;
    this.asks.shown(); this.show();
  }

  // ---- lines ----
  private words(l: { quick: string; text: string }): string { return l.quick ? WORDS[prefs.lang][`q_${l.quick}` as Key] ?? l.text : l.text; }
  private who(id: number): Mate | undefined { return this.company?.all.find((m) => m.id === id); }
  private said(how?: string): void { if (how === 'ok') { this.end = -1; this.lines(); this.asks.sing('tick'); } else if (how === 'soon') { this.asks.sing('back'); this.asks.say(WORDS[prefs.lang].tooFast); } }
  private heard(id: number, text: string, own: boolean): void {
    const seen = this.asks.open() && this.tab === 'chat', m = this.who(id);
    this.last.set(id, { text, until: Date.now() + STAYS });
    setTimeout(() => this.asks.shown(), STAYS + 50);
    if (!own && !seen) { this.unread++; this.asks.sing('here'); }
    if (!own && !seen && m) {
      const d = document.createElement('div'); d.append(this.name(m), text); $('feed').append(d);
      while ($('feed').children.length > 3) $('feed').firstChild!.remove();
      setTimeout(() => d.remove(), STAYS);
    }
    if (seen) this.lines();
    this.asks.shown();
  }
  private name(m: { id: number; tint: number; name: string }): HTMLElement { const b = document.createElement('b'); b.style.color = TINTS[m.tint]; b.textContent = `P${m.id + 1} ${m.name}`; return b; }
  /** As many as fit, the last one at the bottom. */
  private lines(): void {
    const box = $('lines'), all = this.chat?.lines ?? [], to = this.end < 0 ? all.length : Math.min(this.end, all.length);
    box.replaceChildren();
    let i = to;
    while (i > 0) {
      const l = all[i - 1], d = document.createElement('p'), m = this.who(l.from);
      d.append(this.name(m ?? { id: l.from, tint: l.from % TINTS.length, name: l.name }), this.words(l));
      d.classList.toggle('self', l.own);
      box.prepend(d);
      if (box.scrollHeight > box.clientHeight + 1 && i < to) { d.remove(); break; }
      i--;
    }
    this.first = i;
    if (!all.length) { const p = document.createElement('p'); p.className = 'none'; p.textContent = WORDS[prefs.lang].noLines; box.append(p); }
    $<HTMLButtonElement>('talkOld').disabled = i <= 0; $<HTMLButtonElement>('talkNew').disabled = to >= all.length;
    $('talkLeaf').hidden = this.tab !== 'chat' || (i <= 0 && to >= all.length);
  }
  private leaf(by: number): void {
    if (this.tab === 'room') { this.page += by; this.asks.sing('move'); this.people(); return; }
    const n = this.chat?.lines.length ?? 0, now = this.end < 0 ? n : this.end;
    if (by < 0) { if (!this.first) return; this.end = this.first; } else { const to = now + Math.max(1, now - this.first); this.end = to >= n ? -1 : to; }
    this.asks.sing('move'); this.lines();
  }

  // ---- the page ----
  by(way: number): void { this.asks.sing('move'); this.go(TABS[(TABS.indexOf(this.tab) + way + TABS.length) % TABS.length]); }
  go(tab: Tab): void { this.tab = tab; this.end = -1; this.show(); if (tab === 'chat') $('line').blur(); document.querySelector<HTMLElement>(`#talkTabs [data-tab=${tab}]`)?.focus({ preventScroll: true }); }
  /** Everything anew, in the language there is now. */
  show(): void {
    const t = WORDS[prefs.lang], on = !!this.chat, live = this.live;
    for (const b of Array.from($('talkTabs').children) as HTMLElement[]) { const k = b.dataset.tab as Tab; b.textContent = t[k]; b.setAttribute('aria-pressed', String(k === this.tab)); }
    for (const b of Array.from($('phrases').children) as HTMLElement[]) b.textContent = t[`q_${b.dataset.q as (typeof QUICK)[number]}`];
    const line = $<HTMLInputElement>('line'); line.placeholder = t.write; line.setAttribute('aria-label', t.write);
    $('say').hidden = this.tab !== 'chat' || !on; $('chatNo').hidden = this.tab !== 'chat' || on; $('tune').hidden = this.tab !== 'voice'; $('mates').hidden = this.tab !== 'room';
    $('talkLeave').hidden = this.tab !== 'room'; $('talkDen').hidden = this.tab !== 'room' || !this.asks.gathers();
    $('talkMic').lastElementChild!.textContent = is(t.mic, live ? t.on : t.off); $('talkMic').setAttribute('aria-pressed', String(live));
    $('talkLeaf').hidden = true;
    if (!this.asks.open()) return;
    if (this.tab === 'chat') { this.unread = 0; $('feed').replaceChildren(); this.lines(); this.asks.shown(); }
    if (this.tab === 'voice') {
      const at = document.activeElement?.closest<HTMLElement>('#tune .pick')?.dataset.set, side = at ? Array.from(document.activeElement!.parentElement!.children).indexOf(document.activeElement!) : 0;
      $('tuneRows').replaceChildren(...this.asks.rows()); $('tuneMore').textContent = put(t.inGames, { key: '`' });
      if (at) ($('tuneRows').querySelector(`[data-set=${at}]`)?.children[side] as HTMLElement | undefined)?.focus({ preventScroll: true });
    }
    if (this.tab === 'room') this.people();
  }
  /** Everybody, and a press for each of the others to hear nothing of them any more. */
  private page = 0;
  private people(): void {
    const t = WORDS[prefs.lang], c = this.company, at = (document.activeElement as HTMLElement | null)?.dataset.mate;
    if (!c) return;
    $('mateCode').textContent = c.code; $('mateLine').textContent = c.served || !canSee ? t.sameNet : c.locked ? t.lockOn : t.lockOff;
    const pages = Math.max(1, Math.ceil(c.all.length / MATES)), old = $<HTMLButtonElement>('talkOld'), next = $<HTMLButtonElement>('talkNew');
    this.page = Math.max(0, Math.min(this.page, pages - 1));
    $('matePage').textContent = pages > 1 ? `${this.page + 1} / ${pages}` : '';
    $('talkLeaf').hidden = pages < 2; old.disabled = !this.page; next.disabled = this.page >= pages - 1;
    const list = $('mateList'), rows = c.all.slice(this.page * MATES, (this.page + 1) * MATES);
    // Who only starts or stops talking keeps the button there is: a press on one that is made anew meanwhile is lost.
    const same = JSON.stringify([prefs.lang, c.me, this.live, rows.map((m) => [m.id, m.name, m.hero, m.tint, m.in, this.deaf.has(m.id), !!this.voice?.speakers.find((s) => s.id === m.id)?.mic])]);
    if (list.dataset.same === same && list.children.length === rows.length) { rows.forEach((m, i) => list.children[i].classList.toggle('talks', this.talks(m.id))); return; }
    list.dataset.same = same;
    list.replaceChildren(...rows.map((m) => {
      const own = m.id === c.me, e = document.createElement(own ? 'div' : 'button'), who = document.createElement('i'), text = document.createElement('span'), what = document.createElement('small'), g = GAMES.find((o) => o.id === m.in), v = own ? { mic: this.live } : this.voice?.speakers.find((s) => s.id === m.id), deaf = this.deaf.has(m.id);
      who.className = 'who'; this.asks.portrait(who, Object.hasOwn(CAST, m.hero) ? m.hero : 'badger');
      what.textContent = [own ? t.you : '', deaf ? t.hushed : '', v?.mic && !deaf ? is(t.mic, t.on) : '', g ? put(t.playing, { game: g.name[prefs.lang] }) : ''].filter(Boolean).join(' · ');
      text.append(this.name(m), what); e.append(who, text);
      e.style.setProperty('--c', TINTS[m.tint]); e.classList.toggle('talks', this.talks(m.id)); e.classList.toggle('deaf', deaf);
      if (!own) { e.dataset.mate = String(m.id); e.setAttribute('aria-label', put(deaf ? t.unhush : t.hush, { name: m.name })); e.title = e.getAttribute('aria-label')!; e.onclick = () => { this.quiet(m.id, !deaf); this.people(); }; }
      return e;
    }));
    if (at) document.querySelector<HTMLElement>(`#mateList [data-mate="${at}"]`)?.focus({ preventScroll: true });
  }
  private quiet(id: number, on: boolean): void {
    if (on) { this.deaf.add(id); this.last.delete(id); } else this.deaf.delete(id);
    this.chat?.mute(id, on); this.voice?.adjust(id, { muted: on });
    this.asks.sing('pick'); this.asks.shown();
  }
}

// ---- over a game ----
/** All frames of a game that are ours to look into: some have their field in one more. */
export function within(w: Window | null | undefined, out: Window[] = []): Window[] {
  if (!w) return out;
  try { void w.document.body; out.push(w); for (let i = 0; i < w.frames.length; i++) within(w.frames[i], out); } catch { /* It is not. */ }
  return out;
}
/**
 * The game sees a gamepad with nothing pressed, so that it does not go wild while one chooses words with it. Returns what
 * ends that, once everything is let go: the button that has closed the page must not do something in the game.
 */
export function idlePads(w: Window): () => void {
  const nav = w.navigator, own = Object.getOwnPropertyDescriptor(nav, 'getGamepads'), real = nav.getGamepads?.bind(nav);
  if (!real) return () => {};
  const none = (p: Gamepad | null) => p && ({ id: p.id, index: p.index, connected: p.connected, timestamp: p.timestamp, mapping: p.mapping, axes: p.axes.map(() => 0), buttons: p.buttons.map(() => ({ pressed: false, touched: false, value: 0 })) } as unknown as Gamepad);
  const quiet = () => Array.from(real(), none);
  Object.defineProperty(nav, 'getGamepads', { configurable: true, writable: true, value: quiet });
  return () => {
    const end = setInterval(() => {
      let held = false;
      try { held = Array.from(real()).some((p) => p?.buttons.some((b) => b.pressed)); } catch { /* The game is gone. */ }
      if (held) return;
      clearInterval(end);
      if (nav.getGamepads !== quiet) return;
      if (own) Object.defineProperty(nav, 'getGamepads', own); else delete (nav as { getGamepads?: unknown }).getGamepads;
    }, 40);
  };
}
