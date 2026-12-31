// The first page: all the games of games.json.
import { Menu, Pad } from '../../shared/engine';
import { Capacitor } from '@capacitor/core';
import GAMES from '../games.json';
import { LANGS, Lang, chooseLang, pickLang } from './lang';
import { restore, startSaving } from './saves';
import { VERSION, change, look, started } from './update';

const WORDS: Record<Lang, { lang: string; ready: string; hall: string; friends: string }> = {
  zh: { lang: '语言', ready: '新版本已下好，下次打开时换上', hall: '游戏大厅', friends: '同一个 Wi-Fi 的朋友，用房间码一起玩' },
  en: { lang: 'Language', ready: 'New version downloaded, ready at the next start', hall: 'Game Hall', friends: 'Play with friends on the same Wi-Fi' },
  fr: { lang: 'Langue', ready: 'Nouvelle version prête au prochain démarrage', hall: 'Salle de jeux', friends: 'Jouez entre amis sur le même Wi-Fi' },
  de: { lang: 'Sprache', ready: 'Neue Version geladen, bereit beim nächsten Start', hall: 'Spielhalle', friends: 'Mit Freunden im selben WLAN spielen' },
  pt: { lang: 'Idioma', ready: 'Nova versão pronta na próxima abertura', hall: 'Salão de jogos', friends: 'Jogue com amigos no mesmo Wi-Fi' },
};

const root = document.documentElement;
root.dataset.version = VERSION;
const code = () => root.lang.slice(0, 2) as Lang;
const note = document.getElementById('note')!;
/** Only where a device can find another one: in the app and in the program for the computer. */
const hall = document.getElementById('hall')!;
hall.hidden = !('lobbyWires' in window || Capacitor.isPluginAvailable('Lan'));
let waiting = false;
function say(): void {
  const t = WORDS[code()];
  for (const g of GAMES) { const e = document.getElementById(g.id)!; e.querySelector('b')!.textContent = g.name[code()]; e.querySelector('span')!.textContent = g.line[code()]; }
  hall.querySelector('b')!.textContent = t.hall; hall.querySelector('span')!.textContent = t.friends;
  pick.setAttribute('aria-label', t.lang);
  note.textContent = waiting ? t.ready : VERSION;
}
const pick = document.querySelector('select')!;
for (const [k, [, name]] of Object.entries(LANGS)) pick.add(new Option(name, k));
const use = () => { pick.value = code(); say(); };
pick.onchange = () => { chooseLang(pick.value as Lang); root.lang = LANGS[pick.value as Lang][0]; say(); };
use();

void (async () => {
  await restore().catch(() => {});
  root.lang = pickLang();
  use();
  await started();
  await change().catch(() => {});
  root.classList.add('up');
  void startSaving();
  // No network, or nothing there: the version at hand is fine.
  waiting = await look().catch((e) => { console.info('no update:', e); return false; });
  say();
  root.dataset.looked = String(waiting);
})();

// The list is longer than the screen. Whoever comes back from a game finds that game in the middle of it, also
// when the phone is still turning back.
for (const { id } of [{ id: 'hall' }, ...GAMES]) document.getElementById(id)!.addEventListener('click', () => sessionStorage.setItem('played', id));
const there = (): void => document.getElementById(sessionStorage.getItem('played') ?? '')?.scrollIntoView({ block: 'center' });
there();
addEventListener('resize', there);
setTimeout(() => removeEventListener('resize', there), 3000);

const pad = new Pad({}, () => true), menu = new Menu(pad, () => (root.classList.contains('up') ? document.body : null));
let last = performance.now();
const step = (now: number): void => { pad.read(); menu.read(Math.min(0.1, (now - last) / 1000)); last = now; requestAnimationFrame(step); };
requestAnimationFrame(step);
