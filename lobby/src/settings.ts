// The settings, on five pages of which each fits on the screen. Every row is made of plain buttons, so that a finger,
// the arrow keys and a gamepad all use it in the same way.
import type { Pad } from '../../shared/engine';
import { DOES, PADDED, PADS, capOf, prefs, reset, save, usable, type Does, type PadDoes, type Padded } from './prefs';
import { FIRST_COINS, coins, cookies, restart } from '../../shared/content/coins';
import { COIN_SVG, short } from '../../shared/content/coin-words';
import { COOKIE_SVG } from './bank';
import { still } from './pages';
import { LANGS, WORDS, type Key, type Lang } from './words';

export const TABS = ['player', 'audio', 'controls', 'video', 'power', 'menus'] as const;
type Tab = (typeof TABS)[number];
export interface Asks {
  /** Something has changed. */ changed(what: keyof typeof prefs | 'all'): void;
  /** The field for the name, the row of colours and the button with the animal. */ name(): HTMLElement; tints(): HTMLElement; beast(): HTMLElement;
  say(text: string): void;
  /** Whether there can be others at all. */ meets: boolean;
  /** The keys of the menus, most of which stand on no button. None for a finger. */ menus(): [what: string, caps: string[]][];
}
const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
const button = (text: string, label = ''): HTMLButtonElement => { const b = document.createElement('button'); b.textContent = text; if (label) b.setAttribute('aria-label', label); return b; };

export class Settings {
  tab: Tab = 'player';
  private asking: { does: Does; pad: boolean } | null = null;
  constructor(private pad: Pad, private asks: Asks) {
    for (const t of TABS) { const b = button(''); b.dataset.tab = t; b.onclick = () => this.open(t); $('tabs').append(b); }
    $('reset').onclick = () => { reset(); asks.changed('all'); this.show(); asks.say(WORDS[prefs.lang].wasReset); };
    // Whatever is pressed next is the new key.
    addEventListener('keydown', (e) => {
      if (!this.asking) return;
      e.preventDefault(); e.stopImmediatePropagation();
      if (e.repeat) return;
      if (e.key === 'Escape') return this.stop();
      if (this.asking.pad) return;
      if (!usable(e.code)) return this.asks.say(WORDS[prefs.lang].keyNot);
      this.take(e.code);
    }, true);
    addEventListener('pointerdown', (e) => { if (this.asking && !(e.target as Element).closest('.ask')) this.stop(); }, true);
  }
  get waits(): boolean { return !!this.asking; }
  private stop(): void { const was = this.asking; this.asking = null; this.show(); if (was) this.spot(was.does, was.pad)?.focus(); }
  private spot(does: string, pad: boolean): HTMLElement | null { return document.querySelector(`#rows [data-does="${does}"][data-pad="${+pad}"]`); }
  /** While a button of the gamepad is asked for. Call it after `pad.read()`. */
  read(): void {
    if (!this.asking?.pad) return;
    if (this.pad.pressed(this.pad.no)) return this.stop();
    const b = PADDED.find((p) => p !== 'yes' && p !== 'no' && this.pad.pressed(p));
    if (b) this.take(b === this.pad.yes ? 'yes' : b);
  }
  /** Whoever had this key before gets the one that is free now. */
  private take(what: string): void {
    const { does, pad } = this.asking!, all = (pad ? prefs.pads : prefs.keys) as Record<string, string>, other = Object.keys(all).find((d) => all[d] === what);
    if (other) all[other] = all[does];
    all[does] = what;
    save(); this.asks.changed(pad ? 'pads' : 'keys');
    this.stop();
  }
  open(tab: Tab, from = TABS.indexOf(tab) - TABS.indexOf(this.tab)): void {
    this.tab = tab; this.asking = null; this.sure = false; this.show();
    if (from && !still()) $('rows').animate({ translate: [`${Math.sign(from) * 60}px`, '0'], opacity: [0, 1] }, { duration: 220, easing: 'ease-out' });
    document.querySelector<HTMLElement>(`#tabs [data-tab=${tab}]`)?.focus({ preventScroll: true });
  }
  turn(by: number): void { const all = TABS.filter((t) => t !== 'menus' || this.asks.menus().length); this.open(all[(all.indexOf(this.tab) + by + all.length) % all.length], by); }
  /** Whether the next press takes all coins and cookies away. */
  private sure = false;
  private points(): HTMLElement {
    const t = WORDS[prefs.lang], have = document.createElement('i'), b = button(this.sure ? t.wipeSure : t.wipePoints);
    have.innerHTML = `${COIN_SVG}<span></span>${COOKIE_SVG}<span></span>`; have.children[1].textContent = short(coins()); have.children[3].textContent = short(cookies());
    b.className = `plate${this.sure ? ' sure' : ''}`; b.id = 'wipe';
    b.onclick = () => { if (this.sure) { restart(); this.asks.changed('all'); this.asks.say(t.wiped.replace('{n}', String(FIRST_COINS))); } this.sure = !this.sure; this.show(); $('wipe').focus({ preventScroll: true }); };
    // Whoever goes elsewhere has not agreed. Only the words change, so that what one goes to keeps the focus.
    b.onblur = () => { setTimeout(() => { const now = document.getElementById('wipe'); if (now && document.activeElement !== now) { this.sure = false; now.textContent = WORDS[prefs.lang].wipePoints; now.classList.remove('sure'); } }); };
    const line = this.line('points', have, b); line.id = 'points'; return line;
  }

  private line(name: Key, ...what: HTMLElement[]): HTMLElement { const d = document.createElement('div'), s = document.createElement('span'); d.className = 'line'; s.textContent = WORDS[prefs.lang][name]; d.append(s, ...what); return d; }
  /** One of several, with a button to either side. */
  private pick<T>(name: Key, all: readonly T[], now: T, say: (v: T) => string | HTMLElement, set: (v: T) => void, round = true): HTMLElement {
    const box = document.createElement('div'), show = document.createElement('span'), t = WORDS[prefs.lang];
    box.className = 'pick'; box.dataset.set = name;
    show.append(say(now)); show.setAttribute('role', 'status');
    const by = (n: number) => () => {
      let i = all.indexOf(now) + n;
      if (i < 0 || i >= all.length) { if (!round) return; i = (i + all.length) % all.length; }
      now = all[i]; set(now); save(); show.replaceChildren(say(now));
    };
    const [a, b] = [button('‹', `${t[name]}: ${t.before}`), button('›', `${t[name]}: ${t.after}`)];
    a.onclick = by(-1); b.onclick = by(1);
    box.append(a, show, b);
    return this.line(name, box);
  }
  private onOff(name: Key, what: 'buzz' | 'chat' | 'voice' | 'shadows' | 'tags' | 'map' | 'fps' | 'calm' | 'doze'): HTMLElement { const t = WORDS[prefs.lang]; return this.pick(name, [false, true], prefs[what], (v) => (v ? t.on : t.off), (v) => { prefs[what] = v; this.asks.changed(what); }); }
  private level(name: Key, what: 'music' | 'sound' | 'games' | 'friends'): HTMLElement {
    const bars = (n: number): HTMLElement => { const d = document.createElement('div'); d.className = 'bars'; d.setAttribute('role', 'img'); d.setAttribute('aria-label', `${n * 10}%`); for (let i = 1; i <= 10; i++) { const b = document.createElement('i'); b.classList.toggle('on', i <= n); d.append(b); } return d; };
    return this.pick(name, Array.from({ length: 11 }, (_, i) => i), prefs[what], bars, (v) => { prefs[what] = v; this.asks.changed(what); }, false);
  }
  /** What one can switch about talking with the others, here and on the page of the chat, which also has the microphone. */
  talk(mic?: { on: boolean; set(on: boolean): void }): HTMLElement[] {
    const t = WORDS[prefs.lang];
    return [this.onOff('voiceChat', 'voice'), ...(mic ? [this.pick('mic', [false, true], mic.on, (v) => (v ? t.on : t.off), (v) => mic.set(v))] : []), this.level('friendsLoud', 'friends'), this.onOff('textChat', 'chat')];
  }
  private keys(does: Does): HTMLElement {
    const box = document.createElement('div'), t = WORDS[prefs.lang], ask = (pad: boolean): boolean => this.asking?.does === does && this.asking.pad === pad;
    box.className = 'keys';
    const one = (pad: boolean, text: string): void => {
      const b = button(ask(pad) ? '…' : text, `${t[`do_${does}`]}: ${text}`);
      b.dataset.does = does; b.dataset.pad = String(+pad);
      b.classList.toggle('pad', pad); b.classList.toggle('ask', ask(pad));
      b.onclick = () => { if (pad && !this.pad.active && !this.plugged()) return this.asks.say(t.noPad); this.asking = { does, pad }; this.show(); this.spot(does, pad)?.focus(); this.asks.say(pad ? t.pressPad : t.pressKey); };
      box.append(b);
    };
    one(false, capOf(prefs.keys[does]));
    if (does in PADS) { const p: Padded = prefs.pads[does as PadDoes]; one(true, this.pad.cap(p)); }
    return this.line(`do_${does}`, box);
  }
  private plugged(): boolean { try { return Array.from(navigator.getGamepads?.() ?? []).some((p) => p); } catch { return false; } }

  /** Everything anew, in the language there is now. */
  show(): void {
    const t = WORDS[prefs.lang], rows = $('rows'), now = document.activeElement as HTMLElement | null, set = now?.closest<HTMLElement>('.pick')?.dataset.set, side = now ? Array.from(now.parentElement?.children ?? []).indexOf(now) : 0;
    for (const b of Array.from($('tabs').children) as HTMLElement[]) { b.textContent = t[`tab_${b.dataset.tab as Tab}`]; }
    const menus = this.asks.menus();
    if (this.tab === 'menus' && !menus.length) this.tab = 'player';
    for (const b of Array.from($('tabs').children) as HTMLElement[]) { b.hidden = b.dataset.tab === 'menus' && !menus.length; b.setAttribute('aria-pressed', String(b.dataset.tab === this.tab)); }
    const full = !!document.documentElement.requestFullscreen;
    rows.dataset.tab = this.tab;
    rows.replaceChildren(...(this.tab === 'player' ? [
      this.pick('lang', Object.keys(LANGS) as Lang[], prefs.lang, (l) => LANGS[l][1], (l) => { prefs.lang = l; this.asks.changed('lang'); }),
      this.line('name', this.asks.name()), this.line('tint', this.asks.tints()), this.line('beast', this.asks.beast()), this.points(),
    ] : this.tab === 'audio' ? [
      this.level('music', 'music'), this.level('sound', 'sound'), this.level('gamesLoud', 'games'), ...('vibrate' in navigator ? [this.onOff('buzz', 'buzz')] : []), ...(this.asks.meets ? this.talk() : []),
    ] : this.tab === 'controls' ? DOES.filter((d) => this.asks.meets || (d !== 'chat' && d !== 'mic')).map((d) => this.keys(d))  : this.tab === 'menus' ? menus.map(([what, caps]) => { const e = this.line('who', ...caps.map((c) => { const k = document.createElement('i'); k.className = 'cap'; k.textContent = c; return k; })); e.firstElementChild!.textContent = what; return e; }) : this.tab === 'power' ? [
      this.pick('most', [0, 60] as const, prefs.most, (v) => t[v ? 'most_60' : 'most_all'], (v) => { prefs.most = v; this.asks.changed('most'); }),
      this.pick('fine', [2, 1.5] as const, prefs.fine, (v) => t[v === 2 ? 'look_high' : 'look_low'], (v) => { prefs.fine = v; this.asks.changed('fine'); }),
      this.onOff('doze', 'doze'),
    ] : [
      ...(full ? [this.pick('screen', [false, true], !!document.fullscreenElement, (v) => (v ? t.on : t.off), (v) => { void (v ? document.documentElement.requestFullscreen() : document.exitFullscreen()).catch(() => { this.asks.say(t.noFull); this.show(); }); })] : []),
      this.pick('look', ['auto', 'high', 'low'] as const, prefs.look, (v) => t[`look_${v}`], (v) => { prefs.look = v; this.asks.changed('look'); }),
      this.onOff('shadows', 'shadows'),
      this.pick('zoom', ['near', 'mid', 'far'] as const, prefs.zoom, (v) => t[`zoom_${v}`], (v) => { prefs.zoom = v; this.asks.changed('zoom'); }),
      this.onOff('tags', 'tags'), this.onOff('map', 'map'), this.onOff('fps', 'fps'), this.onOff('calm', 'calm'),
    ]));
    if (set) (document.querySelector(`#rows [data-set="${set}"]`)?.children[side] as HTMLElement | undefined)?.focus({ preventScroll: true });
  }
}
