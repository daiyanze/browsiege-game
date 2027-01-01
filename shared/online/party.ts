// Before and between the rounds of people at one table: who is there, who is ready, and the one word that begins a round on every
// device. The page of a game keeps its own first screen; where alone it would begin, it calls `ready`, and `begin` comes back.
import { picture } from '../engine';
import type { Deal, Together } from './deal';
import { Live, type LiveGame } from './live';
import { SERVER, Table, lineHere, type Line } from './table';
import { Turns, type TurnGame } from './turns';
import { Moves, type MoveGame } from './moves';
import { Race, type RaceGame } from './race';
import { words } from './words';

interface Card { ready: boolean; /** The round one plays at the moment, or 0. */ round: number; pick: unknown; versus: boolean }
const LOOK = `.party{position:fixed;inset:0;z-index:900;display:grid;place-items:center;padding:max(10px,env(safe-area-inset-top)) max(12px,env(safe-area-inset-right)) max(10px,env(safe-area-inset-bottom)) max(12px,env(safe-area-inset-left));background:rgba(18,14,26,.78);color:#fff;font:500 17px/1.4 system-ui,"PingFang SC","Microsoft YaHei",sans-serif;box-sizing:border-box}
.party[hidden]{display:none}.party *{box-sizing:border-box}
.party>div{display:flex;flex-direction:column;gap:10px;width:min(460px,100%);max-height:100%;padding:18px;border:3px solid #ffd257;border-radius:16px;background:#2a2138}
.party h2{margin:0;font-size:22px;line-height:1.2;color:#ffd257;text-align:center}
.party ul{display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:6px;margin:0;padding:0;list-style:none;overflow:auto;min-height:44px}
.party li{display:flex;align-items:center;gap:8px;min-height:40px;padding:4px 10px;border-radius:10px;background:#3a2f4c}
.party li b{flex:none;padding:1px 7px;border-radius:7px;background:var(--c);color:#17121f;font-size:14px}
.party li span{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.party li i{flex:none;font-style:normal;font-size:14px;color:#cfc4e2}.party li.ready i{color:#8df0a5}
.party p{margin:0;font-size:15px;text-align:center;color:#e6dff2}
.party nav{display:flex;flex-wrap:wrap;gap:8px}
.party button{flex:1 1 130px;min-height:46px;padding:6px 12px;border:3px solid transparent;border-radius:12px;background:#51436a;color:#fff;font:700 17px/1.2 inherit;font-family:inherit;cursor:pointer}
.party button.go{flex:1 0 100%;order:-1;background:#ffd257;color:#221a2e}.party button:disabled{opacity:.45;cursor:default}
.party button:focus-visible,.party button:focus{outline:none;border-color:#fff}
.party-say{position:fixed;z-index:901;left:50%;top:max(54px,calc(env(safe-area-inset-top) + 50px));transform:translateX(-50%);width:max-content;max-width:86vw;padding:7px 14px;border-radius:10px;background:rgba(24,18,34,.9);color:#fff;font:600 15px/1.35 system-ui,sans-serif;text-align:center;pointer-events:none}
@media(max-height:430px){.party>div{gap:6px;padding:10px 14px}.party h2{font-size:18px}.party p{font-size:14px}}`;
const el = (tag: string, cls = '', text = ''): HTMLElement => { const e = document.createElement(tag); if (cls) e.className = cls; if (text) e.textContent = text; return e; };

export interface Host<P, O> {
  /** What everybody plays: how many, and what may be picked. */
  game: Together<P, O>;
  /** A round begins. The page shows it and plays it. */
  begin(deal: Deal<P, O>): void;
  /** Back to the first screen, to pick something else, or because the round broke off. */
  back(): void;
  /** People may also play against each other here. Whoever leads chooses, and the round has it as `versus` in its `opts`. */
  sides?: boolean;
  /** It is played for cookies, which are for nothing here. The panel says so. */
  free?: boolean;
  lang?: () => string;
}

export class Party<P, O> {
  readonly table: Table;
  /** The round that is on, or null. */
  get deal(): Deal<P, O> | null { return this.on; }
  // Whoever saves power has fewer pictures alone, but never when others would see it.
  set deal(d: Deal<P, O> | null) { this.on = d; picture.together = !this.alone; }
  private on: Deal<P, O> | null = null;
  /** Nobody else plays this round, so it may stand still. */
  get alone(): boolean { return !this.deal || this.deal.who.length < 2; }
  /** The panel while it is open, for the `Menu` of a gamepad. */
  sheet: HTMLElement | null = null;
  private box = el('section', 'party');
  private line = el('div', 'party-say');
  private cards = new Map<number, Card>();
  private card: Card = { ready: false, round: 0, pick: null, versus: false };
  private opts: O | null = null;
  private last = 0;
  private known = new Map<number, string>();
  private lead: number;
  private clock = 0;
  private live: Live<any, any> | null = null;
  private turns: Turns<any, any, any> | null = null;
  private moves: Moves<any, any> | null = null;
  private race: Race | null = null;

  /** Null when this page is played alone. */
  static here<P, O>(host: Host<P, O>): Party<P, O> | null { const line = lineHere(); return line ? new Party(line, host) : null; }
  constructor(line: Line, private host: Host<P, O>) {
    this.table = new Table(line);
    this.lead = this.table.lead;
    const look = el('style');
    look.textContent = LOOK;
    document.head.append(look);
    this.box.hidden = this.line.hidden = true;
    this.box.setAttribute('role', 'dialog');
    this.line.setAttribute('role', 'status');
    document.body.append(this.box, this.line);
    document.body.dataset.together = '';
    // For the tests.
    (window as unknown as { __party: unknown }).__party = this;
    this.table.hear('party', (from, m) => this.heard(from, m));
    this.table.watch(() => this.changed());
    for (const p of this.table.people) this.known.set(p.id, p.name);
    this.tell();
    setInterval(() => this.look(), 500);
    // Whatever is typed is for the panel while it is open, not for the page below.
    addEventListener('keydown', (e) => {
      if (!this.sheet) return;
      e.stopImmediatePropagation();
      if (e.code === 'Escape') { e.preventDefault(); this.back(); }
      const to = { ArrowLeft: -1, ArrowUp: -1, ArrowRight: 1, ArrowDown: 1 }[e.code];
      if (to) { e.preventDefault(); const all = [...this.box.querySelectorAll('button')].filter((b) => !b.disabled); all[(all.indexOf(document.activeElement as HTMLButtonElement) + to + all.length) % all.length]?.focus(); }
    }, true);
  }
  /** The word for oneself, for a game that has none. */
  get you(): string { return this.w.is.you; }
  private get w() { return words(this.host.lang?.()); }
  nameOf(id: number): string { return `P${id + 1} ${this.deal?.who.find((w) => w.id === id)?.name ?? this.known.get(id) ?? ''}`.trim(); }

  // ---- the panel ----
  /** One has picked and would like to begin. Shows who else is there; `opts` count when this device gives out the round. */
  ready(pick: P, opts: O): void {
    this.opts = opts;
    this.card = { ...this.card, ready: true, round: 0, pick };
    this.tell();
    this.box.hidden = false;
    this.sheet = this.box;
    this.draw();
    this.box.querySelector<HTMLElement>('.go:not(:disabled),button:not(:disabled)')?.focus({ preventScroll: true });
  }
  /** Closes the panel. True when it was open, so that a button for going back has done its work. */
  back(): boolean {
    if (!this.sheet) return false;
    this.shut();
    this.card = { ...this.card, ready: false };
    this.tell();
    this.host.back();
    return true;
  }
  private shut(): void { this.sheet = null; this.box.hidden = true; }
  private tell(to?: number): void { this.table.say('party', { k: 'card', ...this.card, last: this.last }, to); }
  private heard(from: number, m: any): void {
    if (m?.k === 'card') {
      const first = !this.cards.has(from);
      this.cards.set(from, { ready: m.ready === true, round: Number(m.round) || 0, pick: m.pick, versus: m.versus === true });
      const last = Number(m.last) || 0;
      // Somebody who had begun this round and is not in it any more has gone back to the first screen.
      if (this.deal && last >= this.deal.round && m.round !== this.deal.round && !this.table.out.has(from) && this.deal.who.some((w) => w.id === from)) {
        this.table.out.add(from);
        if (this.live && !this.live.over) this.say(this.w.left(this.nameOf(from)));
        this.table.tell();
      }
      this.last = Math.max(this.last, last);
      if (first) this.tell(from);
      this.draw();
    } else if (m?.k === 'deal' && (this.table.served && !this.solo(m.deal) ? from === SERVER : from === this.table.lead)) this.take(m.deal);
    else if (m?.k === 'broke' && from === SERVER && this.deal?.round === m.round) { this.say(this.w.gone); this.done(); this.host.back(); }
  }
  /** Whoever plays: ready, and not more than there are places. */
  private get able() { return this.table.people.filter((p) => (p.id === this.table.me ? this.card.ready : this.cards.get(p.id)?.ready)).slice(0, this.host.game.seats[1]); }
  /** Somebody who plays by themselves may stand still, so not even a server goes on without them. */
  private solo(d: any): boolean { return Array.isArray(d?.who) && d.who.length < 2; }
  /** Gives out a round, or asks the server to. Only the one who leads. */
  private start(): void {
    const who = this.able.map((p) => ({ id: p.id, name: p.name, color: p.color, pick: this.host.game.pick(p.id === this.table.me ? this.card.pick : this.cards.get(p.id)!.pick) }));
    if (!this.table.leads || !this.card.ready || who.length < this.host.game.seats[0]) return;
    const deal: Deal<P, O> = { round: this.last + 1, seed: Math.floor(Math.random() * 2 ** 31), lead: this.table.me, who, opts: this.host.sides ? { ...this.opts!, versus: this.card.versus } : this.opts! };
    if (this.table.served && !this.solo(deal)) return this.table.say('party', { k: 'go', deal }, SERVER);
    this.table.say('party', { k: 'deal', deal });
    this.take(deal);
  }
  /** It came from another device, so nothing in it is taken as it is. */
  private take(d: any): void {
    if (!Number.isSafeInteger(d?.round) || !Number.isSafeInteger(d.seed) || !Array.isArray(d.who) || d.round <= this.last) return;
    this.last = d.round;
    if (!d.who.some((w: any) => w?.id === this.table.me)) return this.draw();
    const { game } = this.host;
    this.deal = { round: d.round, seed: d.seed, lead: Number(d.lead), who: d.who.slice(0, game.seats[1]).map((w: any) => ({ id: Number(w.id), name: String(w.name ?? '').slice(0, 16), color: /^#[0-9a-f]{3,8}$/i.test(w.color) ? w.color : '#ffd257', pick: game.pick(w.pick) })), opts: game.opts(d.opts) };
    this.card = { ...this.card, ready: false, round: d.round };
    this.table.out.clear();
    this.lead = this.deal.lead;
    this.shut();
    this.tell();
    this.host.begin(this.deal);
  }
  /** The round is over, and the page shows how it went. */
  done(): void {
    this.live?.end(); this.turns?.end(); this.moves?.end(); this.race?.end();
    this.live = this.turns = this.moves = this.race = null;
    this.deal = null;
    if (!this.card.round) return;
    this.card = { ...this.card, round: 0, ready: false };
    this.tell();
  }

  // ---- the ways to keep in step ----
  playLive<Sim, I>(game: LiveGame<Sim, I, any, any>, read: () => I, told: (events: any[]) => void): Live<Sim, I> { return (this.live = new Live(this.table, this.deal!, game, read, told)); }
  playTurns<G, A, V>(game: TurnGame<G, A, V, any, any>): Turns<G, A, V> {
    const lead = this.deal!.lead;
    return (this.turns = new Turns(this.table, this.deal!, game, () => { this.say(lead === SERVER ? this.w.gone : this.w.ended(this.nameOf(lead))); this.done(); this.host.back(); }));
  }
  playMoves<G, A>(game: MoveGame<G, A, any, any>): Moves<G, A> { return (this.moves = new Moves(this.table, this.deal!, game)); }
  playRace(told: () => void): Race { return (this.race = new Race(this.table, this.deal!, this.host.game as RaceGame<P, O>, told)); }
  /** Who held out the longest, and who was through first, for the page that shows it. */
  longest(id: number): string { return id === this.table.me ? this.w.youLast : this.w.last1(this.nameOf(id)); }
  first(id: number): string { return id === this.table.me ? this.w.youFirst : this.w.first1(this.nameOf(id)); }
  /** The computer did something for somebody who took too long. `id` is their number in the room. */
  tooLate(id: number): void { this.say(this.w.late(this.nameOf(id))); }

  // ---- what is said on the way ----
  say(text: string, ms = 3500): void { this.line.textContent = text; this.line.hidden = false; clearTimeout(this.clock); this.clock = ms ? window.setTimeout(() => { this.line.hidden = true; }, ms) : 0; }
  private held = false;
  private look(): void {
    const waits = !!this.live?.waiting;
    if (waits) this.say(this.live!.lead === SERVER ? this.w.holdServer : this.w.hold(this.nameOf(this.live!.lead)), 0); else if (this.held) this.line.hidden = true;
    this.held = waits;
  }
  private changed(): void {
    if (this.table.over) {
      const on = !!this.deal || !!this.sheet;
      this.shut();
      if (on) { this.say(this.w.gone); this.done(); this.host.back(); }
      return;
    }
    const now = new Map(this.table.people.map((p) => [p.id, p.name]));
    for (const [id] of this.known) if (!now.has(id)) { this.cards.delete(id); if (this.deal?.who.some((w) => w.id === id) && !this.turns?.ended) this.say(this.race ? this.w.out(this.nameOf(id)) : this.w.left(this.nameOf(id))); }
    for (const [id] of now) if (!this.known.has(id)) this.tell(id);
    this.known = now;
    if (this.live && this.live.lead !== this.lead) { this.lead = this.live.lead; if (!this.live.over) this.say(this.lead === this.table.me ? this.w.youLead : this.w.leads(this.nameOf(this.lead))); }
    this.draw();
  }
  private draw(): void {
    if (!this.sheet) return;
    const w = this.w, { people, me, lead, leads } = this.table, [least, most] = this.host.game.seats, name = (id: number) => this.nameOf(id);
    const list = el('ul'), all = people.filter((p) => !p.away), able = this.able.length, busy = people.some((p) => p.id !== me && this.cards.get(p.id)?.round), nav = el('nav');
    list.append(...people.map((p) => {
      const c = p.id === me ? this.card : this.cards.get(p.id), e = el('li', c?.ready ? 'ready' : ''), n = el('b', '', `P${p.id + 1}`);
      n.style.setProperty('--c', p.color);
      e.append(n, el('span', '', p.id === me ? `${p.name} (${w.is.you})` : p.name), el('i', '', p.away ? w.is.away : c?.round ? w.is.playing : c?.ready ? w.is.ready : w.is.choosing));
      return e;
    }));
    const text = busy ? w.playing : people.length > most ? w.full(most) : able < least ? w.need(least) : people.length < 2 ? w.alone : leads ? w.first : w.rules(name(lead));
    const had = this.box.contains(document.activeElement) && (document.activeElement as HTMLElement).className;
    const back = el('button', 'back', w.change) as HTMLButtonElement, go = el('button', 'go', !leads ? w.waitFor(name(lead)) : able < Math.min(all.length, most) ? w.without(able, Math.min(all.length, most)) : w.go) as HTMLButtonElement;
    back.type = go.type = 'button';
    back.onclick = () => this.back();
    go.onclick = () => this.start();
    go.disabled = !leads || able < least || busy;
    nav.append(back, go);
    if (this.host.sides) {
      const versus = (leads ? this.card : this.cards.get(lead))?.versus ?? false, side = el('button', 'side', `${versus ? w.against : w.with_}${leads ? ' ⇄' : ''}`) as HTMLButtonElement;
      side.type = 'button';
      side.disabled = !leads || people.length < 2;
      side.onclick = () => { this.card = { ...this.card, versus: !this.card.versus }; this.tell(); this.draw(); };
      nav.prepend(side);
    }
    const in_ = el('div');
    in_.append(el('h2', '', w.title), list, el('p', '', text));
    if (this.host.free) in_.append(el('p', '', w.free));
    in_.append(nav);
    this.box.setAttribute('aria-label', w.title);
    this.box.replaceChildren(in_);
    if (had !== false) (had === 'side' && leads ? nav.firstElementChild as HTMLElement : go.disabled ? back : go).focus({ preventScroll: true });
  }
}
