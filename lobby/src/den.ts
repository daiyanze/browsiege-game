// A room without the hall around it: who is there, what each of them would like to play, and the one press that takes
// everybody into the same game. One gets here from the title, and back here when the game is over. What is played is
// worked out on every device from the same list of people, see `choice`, so nobody has to be asked.
import { CAST, GAMES } from 'virtual:cast';
import { canSee, type Company, type Mate } from './company';
import { TINTS } from './hall/hall';
import { prefs } from './prefs';
import { WORDS } from './words';

const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
/** As many on one page. A server has room for more. */
const SEATS = 8;
const put = (text: string, what: Record<string, string | number>): string => text.replace(/\{(\w+)\}/g, (all, k) => String(what[k] ?? all));
const titleOf = (id: string): string => GAMES.find((g) => g.id === id)?.name[prefs.lang] ?? '';

type Voter = Pick<Mate, 'id' | 'in' | 'away' | 'den' | 'wish'>;
export interface Choice { /** What comes next, or ''. */ game: string; /** How many want that. */ votes: number; /** Who says when, or -1 if everybody plays already. */ lead: number; /** How many are in that game already. */ on: number }
/**
 * What most of those who wait would like; if as many want something else, what the one who leads wants, and then whoever
 * came first. As long as they want nothing it is what the others play, so that one can go in too. Whoever has the room
 * leads, or the next one while they are in a game or look away. `host` is their number, -1 for a server.
 */
export function choice(all: readonly Voter[], host: number): Choice {
  const here = all.filter((m) => m.den).sort((a, b) => a.id - b.id), free = here.filter((m) => !m.in), awake = free.filter((m) => !m.away), may = awake.length ? awake : free;
  const lead = may.find((m) => m.id === host) ?? may[0];
  const most = (wants: string[], first = ''): [string, number] => {
    const n = (id: string) => wants.filter((w) => w === id).length, top = Math.max(0, ...wants.map(n));
    return [n(first) === top && first ? first : wants.find((w) => n(w) === top) ?? '', top];
  };
  let [game, votes] = most(free.map((m) => m.wish).filter(Boolean), lead?.wish);
  if (!game) { [game] = most(here.map((m) => m.in).filter(Boolean)); votes = 0; }
  return { game, votes, lead: lead?.id ?? -1, on: game ? here.filter((m) => m.in === game).length : 0 };
}

interface Asks {
  company(): Company | null;
  portrait(e: HTMLElement, id: string): void;
  art(id: string): string;
  /** What somebody has just said, or ''. */ over(id: number): string;
  talks(id: number): boolean;
  /** One would like this one too. */ wish(id: string): void;
  /** The list of all games, to choose from. */ browse(): void;
  /** Goes into this game, and takes the others along if one leads. */ play(id: string, all: boolean): void;
  dress(): void;
  say(text: string): void;
}

export class Den {
  /** They stay, so that a press is not lost when somebody says something meanwhile. */
  private cards: HTMLButtonElement[];
  private page = 0;
  private now: Choice = { game: '', votes: 0, lead: -1, on: 0 };
  constructor(private asks: Asks) {
    this.cards = Array.from({ length: SEATS }, () => {
      const e = document.createElement('button'), who = document.createElement('i'), text = document.createElement('span'), img = new Image();
      who.className = 'who'; img.alt = ''; img.draggable = false;
      text.append(document.createElement('b'), document.createElement('small')); e.append(who, text, img);
      e.onclick = () => this.pressed(Number(e.dataset.mate));
      $('denList').append(e);
      return e;
    });
    for (const b of this.turns) b.onclick = () => this.by(Number(b.dataset.by));
    $('denPick').onclick = () => asks.browse();
    $('denGo').onclick = () => this.go();
  }
  private get turns(): HTMLButtonElement[] { return [...$('denLeaf').querySelectorAll('button')]; }
  /** To another page of people. False when there is none. */
  by(way: number): boolean {
    const to = this.page + way;
    if (to < 0 || to * SEATS >= (this.asks.company()?.all.length ?? 0)) return false;
    this.page = to;
    this.show();
    // Whatever had the focus may be nobody now, or the button at the end.
    if ((document.activeElement as HTMLButtonElement | null)?.disabled) $('denGo').focus({ preventScroll: true });
    return true;
  }
  private mate(id: number): Mate | undefined { return this.asks.company()?.all.find((m) => m.id === id); }
  private called(m?: Mate): string { return m ? `P${m.id + 1} ${m.name}` : ''; }
  /** On oneself: who one is. On somebody else: the same game as they. */
  private pressed(id: number): void {
    if (id === this.asks.company()?.me) return this.asks.dress();
    const m = this.mate(id), game = m?.in || m?.wish;
    if (game) this.asks.wish(game);
  }
  private go(): void {
    const { game, lead, on } = this.now, leads = lead === this.asks.company()?.me;
    if (!game) return this.asks.browse();
    if (on || leads) return this.asks.play(game, leads);
    this.asks.say(put(WORDS[prefs.lang].denWait, { name: this.called(this.mate(lead)) }));
  }

  show(): void {
    const c = this.asks.company(), t = WORDS[prefs.lang];
    if (!c) return;
    const all = c.all, now = this.now = choice(all, c.lead), g = GAMES.find((o) => o.id === now.game), free = all.filter((m) => m.den && !m.in).length;
    $('denCode').textContent = c.code;
    $('denWho').textContent = c.served || !canSee ? t.sameNet : c.locked ? t.lockOn : t.lockOff;
    const bolt = $('denLock'), says = c.locked ? t.unlock : t.lock; bolt.hidden = !c.locks; bolt.setAttribute('aria-pressed', String(c.locked)); bolt.setAttribute('aria-label', says); bolt.querySelector('span')!.textContent = says;
    const pages = Math.max(1, Math.ceil(all.length / SEATS));
    this.page = Math.min(this.page, pages - 1);
    $('denLeaf').hidden = pages < 2; $('denLeaf').querySelector('b')!.textContent = `${this.page + 1} / ${pages}`;
    this.turns.forEach((b, i) => { b.disabled = i ? this.page >= pages - 1 : !this.page; });
    this.cards.forEach((e, i) => {
      const m = all[this.page * SEATS + i];
      e.classList.toggle('free', !m);
      e.disabled = !m;
      const [who, text, img] = Array.from(e.children) as [HTMLElement, HTMLElement, HTMLImageElement], [name, line] = Array.from(text.children) as HTMLElement[];
      if (!m) { e.removeAttribute('data-mate'); e.removeAttribute('aria-label'); e.title = name.textContent = line.textContent = ''; img.hidden = who.hidden = true; e.classList.remove('talks', 'away'); return; }
      const own = m.id === c.me, game = m.in || (m.den ? m.wish : ''), said = this.asks.over(m.id);
      e.dataset.mate = String(m.id);
      e.style.setProperty('--c', TINTS[m.tint]);
      who.hidden = false; this.asks.portrait(who, Object.hasOwn(CAST, m.hero) ? m.hero : 'badger');
      name.textContent = this.called(m);
      const does = m.in ? put(t.playing, { game: titleOf(m.in) }) : !m.den ? t.denHall : m.wish ? put(t.denWants, { game: titleOf(m.wish) }) : t.denOpen;
      line.textContent = said || [does, m.id === now.lead ? t.denLeads : '', own ? t.you : ''].filter(Boolean).join(' · ');
      line.classList.toggle('said', !!said);
      img.hidden = !game;
      if (game && img.getAttribute('src') !== this.asks.art(game)) img.src = this.asks.art(game);
      e.title = own ? t.change : game ? put(t.denToo, { game: titleOf(game) }) : '';
      e.setAttribute('aria-label', [name.textContent, line.textContent, e.title].filter(Boolean).join('. '));
      e.classList.toggle('talks', this.asks.talks(m.id)); e.classList.toggle('away', m.away);
    });
    const cover = $<HTMLImageElement>('denArt'), haze = $<HTMLImageElement>('denHaze');
    cover.hidden = haze.hidden = !g; $('denNone').hidden = !!g;
    if (g) for (const e of [cover, haze]) if (e.getAttribute('src') !== this.asks.art(g.id)) e.src = this.asks.art(g.id);
    $('denName').textContent = g ? g.name[prefs.lang] : t.denNone;
    const many = !!g && !now.on && free > g.most;
    $('denLine').textContent = !g ? t.denHow : now.on ? put(t.denOn, { n: now.on }) : many ? put(t.denMany, { m: g.most }) : put(t.denVotes, { n: now.votes, m: g.most });
    $('denLine').classList.toggle('many', many);
    const leads = now.lead === c.me, go = $('denGo');
    go.textContent = !g ? t.denPick : now.on ? t.denJoin : leads ? t.play : put(t.denWait, { name: this.called(this.mate(now.lead)) });
    go.classList.toggle('off', !!g && !now.on && !leads);
    $('denPick').hidden = !g;
  }
}
