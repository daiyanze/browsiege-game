// The first page of the package for browsers and of the program for the computer: all the games of games.json.
import { Menu, Pad } from '../../shared/engine';
import GAMES from '../games.json';
import { LANGS, Lang, chooseLang, pickLang } from './lang';

declare const APP: { version: string };

const WORDS: Record<Lang, { lang: string; hall: string; friends: string }> = {
  zh: { lang: '语言', hall: '游戏大厅', friends: '同一个 Wi-Fi 的朋友，用房间码一起玩' },
  en: { lang: 'Language', hall: 'Game Hall', friends: 'Play with friends on the same Wi-Fi' },
  fr: { lang: 'Langue', hall: 'Salle de jeux', friends: 'Jouez entre amis sur le même Wi-Fi' },
  de: { lang: 'Sprache', hall: 'Spielhalle', friends: 'Mit Freunden im selben WLAN spielen' },
  pt: { lang: 'Idioma', hall: 'Salão de jogos', friends: 'Jogue com amigos no mesmo Wi-Fi' },
};

const root = document.documentElement;
const code = () => root.lang.slice(0, 2) as Lang;
document.getElementById('note')!.textContent = APP.version;
/** Only in the program for the computer: a page in a browser cannot find another device. */
const hall = document.getElementById('hall')!;
hall.hidden = !('lobbyWires' in window);
function say(): void {
  const t = WORDS[code()];
  for (const g of GAMES) { const e = document.getElementById(g.id)!; e.querySelector('b')!.textContent = g.name[code()]; e.querySelector('span')!.textContent = g.line[code()]; }
  hall.querySelector('b')!.textContent = t.hall; hall.querySelector('span')!.textContent = t.friends;
  pick.setAttribute('aria-label', t.lang);
}
const pick = document.querySelector('select')!;
for (const [k, [, name]] of Object.entries(LANGS)) pick.add(new Option(name, k));
const use = () => { pick.value = code(); say(); };
pick.onchange = () => { chooseLang(pick.value as Lang); root.lang = LANGS[pick.value as Lang][0]; say(); };
use();

root.classList.add('up');

// The list is longer than the screen. Whoever comes back from a game finds that game in the middle of it, also
// when the page is still changing its size.
for (const { id } of [{ id: 'hall' }, ...GAMES]) document.getElementById(id)!.addEventListener('click', () => sessionStorage.setItem('played', id));
const there = (): void => document.getElementById(sessionStorage.getItem('played') ?? '')?.scrollIntoView({ block: 'center' });
there();
addEventListener('resize', there);
setTimeout(() => removeEventListener('resize', there), 3000);

const pad = new Pad({}, () => true), menu = new Menu(pad, () => (root.classList.contains('up') ? document.body : null));
let last = performance.now();
const step = (now: number): void => { pad.read(); menu.read(Math.min(0.1, (now - last) / 1000)); last = now; requestAnimationFrame(step); };
requestAnimationFrame(step);
