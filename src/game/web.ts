// Entry point for our own level pages: no extension, no city, only the popup tide, played with
// a thumb. The page it runs on is the arena. It leaves room for the controls with var(--deck).
import { Game } from './game';
import { loadProfile } from './store';
import { activeArt } from '../pack';
import { pickLang } from '../i18n/lang';
import { setLang } from '../i18n/game';

const g = globalThis as unknown as { __browsiege?: Game | null };

// The game speaks the language of the page around it.
void Promise.all([loadProfile(), activeArt(), setLang(pickLang(document.documentElement.lang.slice(0, 2)))]).then(([profile, art]) => {
  g.__browsiege = new Game(profile, art, () => (g.__browsiege = null), true);
  g.__browsiege.begin();
});
