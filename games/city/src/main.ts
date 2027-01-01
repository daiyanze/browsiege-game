// Entry point injected into the page when the toolbar button is clicked.
// Clicking again while a game is running ends it and restores the page.
import { Game } from './game';
import { loadKeys, loadProfile, openPurse, saveKeys } from './store';
import { activeArt, savedHero } from './pack';
import { pickLang, savedLang } from '../i18n/lang';
import { setLang } from '../i18n/game';

interface Slot {
  exit(): void;
  debug(): unknown;
}

const g = globalThis as unknown as { __browsiege?: Slot | null };

if (g.__browsiege) {
  g.__browsiege.exit();
} else if (document.body && window.top === window) {
  let cancelled = false;
  g.__browsiege = {
    exit() {
      cancelled = true;
      g.__browsiege = null;
    },
    debug: () => null,
  };
  Promise.all([loadProfile(), activeArt(), savedHero(), savedLang().then((l) => setLang(pickLang(l))), openPurse(), loadKeys()]).then(([profile, art, hero, , shut, keys]) => {
    if (cancelled) return shut();
    const game = new Game(profile, art, () => {
      g.__browsiege = null;
    }, null, shut);
    game.wearHero(hero);
    game.binds.start(keys, saveKeys);
    g.__browsiege = game;
    game.begin();
  });
}
