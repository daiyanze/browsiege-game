// The first page of the package for browsers and of the program for the computer: all the games of games.json.
import { Menu, Pad } from '../../shared/engine';
import GAMES from '../games.json';
import { LANGS, Lang, chooseLang, pickLang } from './lang';

declare const APP: { version: string };

const WORDS: Record<Lang, string> = { zh: '语言', en: 'Language', fr: 'Langue', de: 'Sprache', pt: 'Idioma' };

const root = document.documentElement;
const code = () => root.lang.slice(0, 2) as Lang;
document.getElementById('note')!.textContent = APP.version;
function say(): void {
  for (const g of GAMES) { const e = document.getElementById(g.id)!; e.querySelector('b')!.textContent = g.name[code()]; e.querySelector('span')!.textContent = g.line[code()]; }
  pick.setAttribute('aria-label', WORDS[code()]);
}
const pick = document.querySelector('select')!;
for (const [k, [, name]] of Object.entries(LANGS)) pick.add(new Option(name, k));
const use = () => { pick.value = code(); say(); };
pick.onchange = () => { chooseLang(pick.value as Lang); root.lang = LANGS[pick.value as Lang][0]; say(); };
use();

root.classList.add('up');

// The list is longer than the screen. Whoever comes back from a game finds that game in the middle of it, also
// when the page is still changing its size.
for (const g of GAMES) document.getElementById(g.id)!.addEventListener('click', () => sessionStorage.setItem('played', g.id));
const there = (): void => document.getElementById(sessionStorage.getItem('played') ?? '')?.scrollIntoView({ block: 'center' });
there();
addEventListener('resize', there);
setTimeout(() => removeEventListener('resize', there), 3000);

const pad = new Pad({}, () => true), menu = new Menu(pad, () => (root.classList.contains('up') ? document.body : null));
let last = performance.now();
const step = (now: number): void => { pad.read(); menu.read(Math.min(0.1, (now - last) / 1000)); last = now; requestAnimationFrame(step); };
requestAnimationFrame(step);
