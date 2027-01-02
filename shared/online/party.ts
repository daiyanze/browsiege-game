// Before and between the rounds of people at one table: who is there, who is ready, and the one word that begins a round on every
// device. The page of a game keeps its own first screen; where alone it would begin, it calls `ready`, and `begin` comes back.
import { picture } from '../engine';
import type { Deal, Together } from './deal';
import { Live, type LiveGame } from './live';
import type { Teams } from '../engine/lan';
import { sidesAt } from './sides';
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
.party .split{width:min(760px,100%)}
.party .teams{display:grid;grid-template-columns:1fr 1fr;gap:8px;min-height:0;overflow:auto}
.party section{display:flex;flex-direction:column;gap:6px;min-width:0;padding:6px;border:3px solid #51436a;border-radius:14px}.party section.yours{border-color:#ffd257}
.party section>button{flex:none;display:flex;flex-wrap:wrap;justify-content:center;align-items:baseline;gap:0 10px;min-height:44px}.party section.yours>button{opacity:1;background:none}
.party .leaf{display:flex;align-items:center;justify-content:center;gap:12px}.party .leaf b{min-width:4em;text-align:center;font-size:16px}.party .leaf button{flex:none;width:64px;min-height:44px;padding:0}
.party small{font-size:14px;font-weight:500}
.party section ul{grid-template-columns:repeat(auto-fill,minmax(min(128px,100%),1fr));overflow:visible}
.party .split button,.party section li{font-size:15px}.party section li{min-width:0;min-height:44px;padding:0 8px}.party section li.self{outline:2px solid #ffd257;outline-offset:-2px}
.party li:has(button){padding:0}.party li button{flex:1;display:flex;align-items:center;gap:8px;min-width:0;min-height:44px;padding:0 6px;background:none;font-weight:500;text-align:left}.party li button:disabled{opacity:1}.party li button:disabled u{visibility:hidden}
.party li button[aria-pressed=true]{outline:3px solid #fff;outline-offset:-3px;border-radius:10px}.party li u{flex:none;text-decoration:none;color:#ffd257}
@media(max-width:480px){.party .teams{grid-template-columns:1fr}}
@media(max-height:700px) and (max-width:480px),(max-height:430px){.party .split{gap:7px;padding:10px 12px}.party .split h2{display:none}.party .split p{font-size:14px;line-height:1.25}}
@media(max-height:620px) and (min-width:400px){.party .crowd .teams{grid-template-columns:1fr 1fr}}
@media(max-width:480px),(max-height:620px){.party .crowd section ul{grid-template-columns:repeat(auto-fill,minmax(112px,1fr))}.party .crowd nav button{flex:1 1 84px;min-height:44px;padding:2px 6px;font-size:14px}.party .crowd nav .go{flex:1 0 100%}}
@media(max-height:620px){.party .leaf b{min-width:3em}.party .leaf button{min-height:44px;width:54px}}
@media(max-height:430px){.party .split{gap:5px;padding:7px 12px}.party .split nav{gap:6px}.party .split nav button{flex:1 1 96px;padding:2px 6px;font-size:14px}.party .split .go{order:0}.party>div{gap:6px;padding:10px 14px}.party h2{font-size:18px}.party p{font-size:14px}}`;
const el = (tag: string, cls = '', text = ''): HTMLElement => { const e = document.createElement(tag); if (cls) e.className = cls; if (text) e.textContent = text; return e; };

/** More than the eight that fit into the panel at once. */
const many = (people: number): boolean => people > 8;

export interface Host<P, O> {
  /** What everybody plays: how many, and what may be picked. */
  game: Together<P, O>;
  /** A round begins. The page shows it and plays it. */
  begin(deal: Deal<P, O>): void;
  /** Back to the first screen, to pick something else, or because the round broke off. */
  back(): void;
  /**
   * People may also play against each other here. Whoever leads chooses, and the round has it as `versus` in its `opts`.
   * With how many fit into a team everybody picks their own, and the game gets them in `start`. 0 when there are no teams with
   * what has been picked.
   */
  sides?: boolean | ((opts: O, people: number) => number);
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
  /** Who is on which side, where people pick that themselves. */
  private teams: Teams | null = null;
  /** Whom the one who leads has pressed while the other team is full. The next one over there changes places with them. */
  private chosen = -1;
  /** Which page of the list is shown, when there are too many for one. */
  private page = 0;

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
    if (typeof host.sides === 'function') { this.teams = sidesAt(this.table, host.game.seats[1]); this.teams.on('change', () => { this.fit(); this.draw(); }); }
    this.tell();
    setInterval(() => this.look(), 500);
    // Another window has room for more of them, or for less.
    addEventListener('resize', () => { if (many(this.table.people.length)) this.draw(); });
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
    this.fit();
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
  /** Teams are as big as whoever leads has set. */
  private fit(): void {
    const { sides } = this.host, { teams } = this;
    if (!teams || typeof sides !== 'function' || !this.opts || !this.table.leads) return;
    const size = sides(this.opts, this.table.people.length);
    // More than one side can take, which only a server lets in: then there have to be two.
    const two = many(this.table.people.length) && this.table.people.length > size && teams.together;
    if (teams.size[0] !== size || two) teams.set({ size, ...(two && { together: false }) });
  }
  /** There are teams to pick from, with what has been picked. */
  private get split(): boolean { return !!this.teams && !this.teams.together && this.teams.size[0] > 0; }
  private get versus(): boolean { return this.teams ? this.split : this.card.versus; }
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
    const team = (id: number) => (this.teams && this.versus ? { team: this.teams.of(id) === 1 ? 1 : 0 } : {});
    const who = this.able.map((p) => ({ id: p.id, name: p.name, color: p.color, pick: this.host.game.pick(p.id === this.table.me ? this.card.pick : this.cards.get(p.id)!.pick), ...team(p.id) }));
    if (!this.table.leads || !this.card.ready || who.length < this.host.game.seats[0]) return;
    const deal: Deal<P, O> = { round: this.last + 1, seed: Math.floor(Math.random() * 2 ** 31), lead: this.table.me, who, opts: this.host.sides ? { ...this.opts!, versus: this.versus } : this.opts! };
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
    this.deal = { round: d.round, seed: d.seed, lead: Number(d.lead), who: d.who.slice(0, game.seats[1]).map((w: any) => ({ id: Number(w.id), name: String(w.name ?? '').slice(0, 16), color: /^#[0-9a-f]{3,8}$/i.test(w.color) ? w.color : '#ffd257', pick: game.pick(w.pick), ...(w.team === 0 || w.team === 1 ? { team: w.team } : {}) })), opts: game.opts(d.opts) };
    // What one side says is not for the other one.
    const own = this.deal.who.find((w) => w.id === this.table.me)?.team;
    this.table.hush(own === undefined || this.alone ? '' : `${d.round}:${own}`);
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
    if (this.deal && this.teams) this.table.hush('');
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
    this.fit();
    if (this.live && this.live.lead !== this.lead) { this.lead = this.live.lead; if (!this.live.over) this.say(this.lead === this.table.me ? this.w.youLead : this.w.leads(this.nameOf(this.lead))); }
    this.draw();
  }
  private soon = 0;
  /** Where many come at once it is drawn once for all of them. */
  private draw(): void {
    if (!this.sheet) return;
    if (!many(this.table.people.length)) return this.paint();
    this.soon ||= window.setTimeout(() => { this.soon = 0; this.paint(); }, 60);
  }
  /** `each` is how many of a list are on one page. It is tried with less until everything is in sight. */
  private paint(each = 8): void {
    if (!this.sheet) return;
    const w = this.w, { people, me, lead, leads } = this.table, [least, most] = this.host.game.seats, name = (id: number) => this.nameOf(id);
    const all = people.filter((p) => !p.away), able = this.able.length, busy = people.some((p) => p.id !== me && this.cards.get(p.id)?.round), nav = el('nav'), { teams } = this;
    const split = this.split && people.length > 1, other = (id: number) => 1 - teams!.of(id), waits = (id: number) => split && teams!.waits(id) >= 0;
    if (this.chosen >= 0 && !(split && leads && teams!.of(this.chosen) >= 0 && teams!.full(other(this.chosen)))) this.chosen = -1;
    const first = this.chosen, over = split ? people.filter((p) => p.id !== me && teams!.waits(p.id) === teams!.mine) : [];
    const button = (key: string, text: string, press: () => void, off = false): HTMLButtonElement => { const b = el('button', key, text) as HTMLButtonElement; b.type = 'button'; b.dataset.key = key; b.onclick = press; b.disabled = off; return b; };
    const row = (p: (typeof people)[number]): HTMLElement => {
      const c = p.id === me ? this.card : this.cards.get(p.id), e = el('li', c?.ready ? 'ready' : ''), n = el('b', '', `P${p.id + 1}`), how = p.away ? 'away' : c?.round ? 'playing' : c?.ready ? 'ready' : 'choosing';
      n.style.setProperty('--c', p.color);
      const is = el('i', '', split ? waits(p.id) && how === 'ready' ? '✋' : { away: '☾', playing: '▶', ready: '✓', choosing: '…' }[how] : w.is[how]), who = el('span', '', p.id === me ? `${p.name} (${w.is.you})` : p.name);
      if (!split) { e.append(n, who, is); return e; }
      is.title = waits(p.id) ? w.wants : w.is[how]; is.setAttribute('role', 'img'); is.setAttribute('aria-label', is.title);
      e.classList.toggle('self', p.id === me);
      const to = other(p.id), full = to < 2 && teams!.full(to), trade = first >= 0 && teams!.of(first) === to;
      // Oneself goes over with the button of the team, but is also one to change places with.
      if (!leads || to > 1 || (p.id === me && !full)) { e.append(n, who, is); return e; }
      const b = button(`m${p.id}`, '', () => {
        if (trade) { this.chosen = -1; teams!.swap(first, p.id); } else if (full) { this.chosen = first === p.id ? -1 : p.id; this.draw(); } else teams!.move(p.id, to);
      });
      if (full) b.setAttribute('aria-pressed', String(first === p.id));
      b.title = trade ? w.swap(people.find((q) => q.id === first)?.name ?? '', p.name) : full ? w.pick(p.name) : w.move(p.name, to + 1); b.setAttribute('aria-label', `${b.title} (${is.title})`);
      b.append(n, who, is, el('u', '', '⇄'));
      e.append(b);
      return e;
    };
    // With several pages one finds oneself on the first one.
    const crowd = many(people.length), longest = split ? Math.max(...teams!.all.map((ids) => ids.length)) : people.length, pages = crowd ? Math.max(1, Math.ceil(longest / each)) : 1;
    this.page = Math.max(0, Math.min(this.page, pages - 1));
    const part = (of: (typeof people)[number][]) => (crowd ? [...of.filter((p) => p.id === me), ...of.filter((p) => p.id !== me)].slice(this.page * each, (this.page + 1) * each) : of).map(row);
    let list: HTMLElement;
    if (split) {
      list = el('div', 'teams');
      list.append(...teams!.all.map((ids, team) => {
        const e = el('section', team === teams!.mine ? 'yours' : ''), ul = el('ul'), full = teams!.full(team), own = team === teams!.mine;
        const queued = teams!.waits(me) === team, join = button(`t${team}`, '', () => { teams!.want(queued ? teams!.mine : team); }, own);
        join.append(el('span', '', w.team(team + 1)), el('small', '', `${ids.length}/${teams!.size[team]} ${own ? w.yours : queued ? w.queued : over.length ? w.trade(over[0].name) : full ? w.queue : w.join}`));
        ul.append(...part(people.filter((p) => ids.includes(p.id))));
        e.append(join, ul);
        return e;
      }));
    } else { list = el('ul'); list.append(...part([...people])); }
    const text = busy ? w.playing : people.length > most ? w.full(most) : able < least ? w.need(least) : people.length < 2 ? w.alone  : first >= 0 ? w.pick(people.find((p) => p.id === first)?.name ?? '') : over.length ? w.asks(over[0].name) : leads ? (split ? w.moves : w.first) : `${split ? `${w.picks} ` : ''}${w.rules(name(lead))}`;
    const had = this.box.contains(document.activeElement) && ((document.activeElement as HTMLElement).dataset.key ?? '');
    const back = button('back', w.change, () => this.back()), go = button('go', !leads ? w.waitFor(name(lead)) : able < Math.min(all.length, most) ? w.without(able, Math.min(all.length, most)) : w.go, () => this.start(), !leads || able < least || busy);
    nav.append(back, go);
    if (split && leads) nav.prepend(button('even', w.even, () => { teams!.even(); }), button('mix', w.shuffle, () => { teams!.shuffle(); }));
    if (this.host.sides && (!teams || teams.size[0] > 0)) {
      const versus = teams ? !teams.together : (leads ? this.card : this.cards.get(lead))?.versus ?? false;
      nav.prepend(button('side', `${versus ? w.against : w.with_}${leads ? ' ⇄' : ''}`, () => {
        if (teams) { teams.set({ together: versus }); return; }
        this.card = { ...this.card, versus: !this.card.versus }; this.tell(); this.draw();
      }, !leads || people.length < 2 || (!!teams && crowd && people.length > teams.size[0])));
    }
    const in_ = el('div', `${split ? 'split' : ''}${crowd ? ' crowd' : ''}`.trim());
    in_.append(el('h2', '', w.title), list, el('p', '', text));
    if (this.host.free) in_.append(el('p', '', w.free));
    if (pages > 1) {
      const leaf = el('div', 'leaf'), turn = (key: string, text: string, by: number) => { const b = button(key, text, () => { this.page += by; this.paint(); }, by < 0 ? !this.page : this.page >= pages - 1); b.setAttribute('aria-label', `${this.page + 1 + by} / ${pages}`); return b; };
      leaf.append(turn('less', '◀', -1), el('b', '', `${this.page + 1} / ${pages}`), turn('more', '▶', 1));
      in_.append(leaf);
    }
    in_.append(nav);
    this.box.setAttribute('aria-label', w.title);
    this.box.replaceChildren(in_);
    if (crowd && each > 1 && (list.scrollHeight > list.clientHeight + 1 || in_.scrollHeight > in_.clientHeight + 1 || this.box.scrollHeight > this.box.clientHeight + 1)) {
      // Whoever was on this page stays near.
      const at = this.page * each, less = each > 4 ? each - 2 : each - 1;
      this.page = Math.floor(at / less);
      return this.paint(less);
    }
    if (had === false) return;
    // Whoever has gone over is on the button of the other team, which is the one to press next.
    const now = [had, had === 't0' ? 't1' : had === 't1' ? 't0' : had === 'less' ? 'more' : had === 'more' ? 'less' : '', 'go', 'back'].map((k) => k && this.box.querySelector<HTMLButtonElement>(`[data-key="${k}"]:not(:disabled)`)).find(Boolean);
    if (now) now.focus({ preventScroll: true });
  }
}
