// The prize wheel, close up. What is won is settled the moment one presses, by goods.ts; this only turns the wheel to
// where it stops, and shows it.
import { FIELDS, INSTEAD, ODDS, ROUNDS, stuff, turn, wearOf, type Won } from './goods';
import { nameOf, say } from './goods-words';
import { cookie, coin, cup, wheel } from './hall/art';
import { prefs } from './prefs';
import { icon } from './wear/dress';
import { WORDS } from './words';

const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
interface Asks {
  sing(what: 'tick' | 'win' | 'back', loud?: number): void;
  /** The wheel stands: it can be told to others. */ won(w: Won): void;
  /** A picture of oneself with that on. */ wearing(id: string): HTMLCanvasElement;
  putOn(id: string): void;
}
/** What was won, in words. */
export const called = (kind: string, n: number, id = ''): string => (kind === 'coins' || kind === 'cookies' || kind === 'jackpot' ? say(kind, { n }) : kind === 'drink' ? (id ? WORDS[prefs.lang][`drink_${id.slice(5) as '1'}`] : say('drink')) : kind === 'tool' ? (id ? `${nameOf(id)} ×${n}` : say('tool')) : id ? nameOf(id) : say('wear'));

export class Luck {
  private angle = 0;
  private going = 0;
  private won: Won | null = null;
  private round: HTMLCanvasElement | null = null;
  constructor(private asks: Asks) {
    $('spin').onclick = () => this.spin();
    $('wearIt').onclick = () => { if (this.won?.id) asks.putOn(this.won.id); this.won = null; this.show(); $('spin').focus({ preventScroll: true }); };
    new ResizeObserver(() => { this.round = null; this.paint(); }).observe($('wheelBox'));
  }
  get turning(): boolean { return !!this.going; }
  open(): void { this.won = null; this.show(); this.paint(); $('spin').focus({ preventScroll: true }); }
  private paint(): void {
    const c = $<HTMLCanvasElement>('luckWheel'), box = $('wheelBox'), s = Math.floor(Math.min(box.clientWidth, box.clientHeight)), k = Math.min(2, devicePixelRatio || 1);
    if (s < 40) return;
    if (!this.round) { c.width = c.height = Math.round(s * k); c.style.width = c.style.height = `${s}px`; this.round = wheel(Math.round(s * k * 0.95)); }
    const g = c.getContext('2d')!, w = c.width;
    g.clearRect(0, 0, w, w);
    g.save(); g.translate(w / 2, w * 0.52); g.rotate(this.angle); g.drawImage(this.round, -this.round.width / 2, -this.round.width / 2); g.restore();
    // The hand, which gives a little at every peg.
    const lean = this.going ? Math.sin((this.angle * 24) % (Math.PI * 2)) * 0.22 : 0;
    g.save(); g.translate(w / 2, w * 0.035); g.rotate(lean);
    g.fillStyle = '#ffe9c7'; g.strokeStyle = '#2b1626'; g.lineWidth = w * 0.012; g.lineJoin = 'round';
    g.beginPath(); g.moveTo(-w * 0.04, -w * 0.022); g.lineTo(w * 0.04, -w * 0.022); g.lineTo(0, w * 0.085); g.closePath(); g.fill(); g.stroke(); g.restore();
  }
  private spin(): void {
    if (this.going) return;
    const won = turn();
    if (!won) { this.asks.sing('back'); $('luckSay').textContent = say('none', { n: ROUNDS - stuff().part }); return; }
    this.won = null;
    const full = Math.PI * 2, from = this.angle % full, to = -won.at * full + full * (prefs.calm ? 1 : 6), secs = prefs.calm ? 0.5 : 4.6, start = performance.now();
    let peg = Math.floor((from * 24) / full);
    const step = (): void => {
      const t = Math.min(1, (performance.now() - start) / 1000 / secs), k = 1 - (1 - t) ** 3.2;
      this.angle = from + (to - from) * k;
      const now = Math.floor((this.angle * 24) / full);
      if (now !== peg) { peg = now; this.asks.sing('tick', 0.5 + k * 0.7); }
      if (t < 1) { this.going = requestAnimationFrame(step); this.paint(); return; }
      this.going = 0; this.won = won;
      this.paint(); this.asks.sing('win'); this.show(); this.asks.won(won);
    };
    this.going = requestAnimationFrame(step);
    this.show();
  }
  show(): void {
    const s = stuff(), w = this.won, spin = $('spin');
    $('luckName').textContent = WORDS[prefs.lang].wheel; $('tickets').textContent = say('tickets', { n: s.tickets });
    spin.lastElementChild!.textContent = this.going ? say('spinning') : w ? say('again') : say('spin');
    spin.classList.toggle('off', !!this.going || !s.tickets);
    $('luckSay').textContent = s.tickets || w || this.going ? say('next', { r: ROUNDS, n: ROUNDS - s.part }) : say('none', { n: ROUNDS - s.part });
    $('odds').hidden = !!w; $('prize').hidden = !w;
    $('oddsName').textContent = say('odds');
    $('oddsList').replaceChildren(...FIELDS.map((f) => { const li = document.createElement('li'), a = document.createElement('span'), b = document.createElement('b'); li.style.setProperty('--c', f.paint); a.textContent = called(f.kind, f.n); b.textContent = `${f.share}%`; li.append(a, b); return li; }));
    $('oddsMore').textContent = say('tiers', { a: ODDS[0], b: ODDS[1], c: ODDS[2] });
    $('wearIt').hidden = !w?.id || !wearOf(w.id) || s.on[wearOf(w.id)!.slot] === w.id; $('wearIt').lastElementChild!.textContent = say('putOn');
    if (!w) return;
    const thing = w.id && wearOf(w.id), pic = thing ? this.asks.wearing(thing.id) : w.kind === 'coins' || (w.kind !== 'cookies' && w.instead) ? coin() : w.kind === 'cookies' ? cookie() : w.kind === 'drink' ? cup(Number(w.id!.slice(5))) : icon(w.id!);
    pic.classList.toggle('pix', pic.width < 90);
    $('prizePic').replaceChildren(pic);
    $('prizePic').style.background = FIELDS[w.field].paint;
    $('prizeName').textContent = thing ? nameOf(thing.id) : called(w.instead ? 'coins' : w.kind, w.n, w.id);
    $('prizeLine').textContent = w.instead ? say('instead', { n: w.kind === 'jackpot' ? w.n : INSTEAD }) : thing ? `${w.kind === 'jackpot' ? `+ ${say('coins', { n: w.n })}. ` : ''}${say(`tier${thing.tier}`)}. ${say('inMirror')}` : say(w.kind === 'tool' ? 'inHand' : w.kind === 'drink' ? 'atBar' : 'inPurse');
  }
}
