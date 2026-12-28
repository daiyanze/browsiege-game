// The first page: the three games.
import { LANGS, Lang, chooseLang, pickLang } from './lang';
import { restore, startSaving } from './saves';
import { VERSION, change, look, started } from './update';

const WORDS: Record<Lang, Record<string, string>> = {
  zh: { tide: '弹窗潮', tideSub: '边躲边打，守住三十波', escape: '撤离 404', escapeSub: '和队友往顶部逃，别被抓到', siege: '守住首页', siegeSub: '摆迷宫，把弹窗推进坑里', lang: '语言', ready: '新版本已下好，下次打开时换上' },
  en: { tide: 'Popup Tide', tideSub: 'Dodge, shoot, hold out for thirty waves', escape: 'Exit 404', escapeSub: 'Run for the top with your team', siege: 'Hold the Homepage', siegeSub: 'Build a maze, shove popups into the pit', lang: 'Language', ready: 'New version downloaded, ready at the next start' },
  fr: { tide: 'Marée de pop-ups', tideSub: 'Esquivez, tirez, tenez trente vagues', escape: 'Exit 404', escapeSub: 'Fuyez vers le haut avec votre équipe', siege: 'Défendez l’accueil', siegeSub: 'Un labyrinthe, et les pop-ups au trou', lang: 'Langue', ready: 'Nouvelle version prête au prochain démarrage' },
  de: { tide: 'Pop-up-Flut', tideSub: 'Ausweichen, schießen, dreißig Wellen halten', escape: 'Exit 404', escapeSub: 'Flieh mit deinem Team nach oben', siege: 'Rettet die Startseite', siegeSub: 'Bau ein Labyrinth, schubs Pop-ups ins Loch', lang: 'Sprache', ready: 'Neue Version geladen, bereit beim nächsten Start' },
  pt: { tide: 'Maré de pop-ups', tideSub: 'Desvie, atire e aguente trinta ondas', escape: 'Exit 404', escapeSub: 'Fuja para o topo com sua equipe', siege: 'Defenda a página inicial', siegeSub: 'Monte um labirinto e jogue pop-ups no buraco', lang: 'Idioma', ready: 'Nova versão pronta na próxima abertura' },
};

const root = document.documentElement;
root.dataset.version = VERSION;
const code = () => root.lang.slice(0, 2) as Lang;
const note = document.getElementById('note')!;
let waiting = false;
function say(): void {
  const t = WORDS[code()];
  for (const e of Array.from(document.querySelectorAll<HTMLElement>('[data-t]'))) e.textContent = t[e.dataset.t!];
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
