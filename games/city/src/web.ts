// Entry point for pages of our own: no extension, no city, only the popup tide. The page it runs
// on is the arena. There are two ways to run it:
//   * A level page loads it like any script. <html data-keys> says that the level is wide and
//     played with keys. Without it the level is upright, played with a thumb, and leaves room
//     for the panels at the top with var(--bar). <html data-hall> names the page to go back to,
//     or is `lobby:` inside of the lobby, which then only closes the game.
//   * arcade.ts puts it into a sandboxed frame, with a FrameConfig and maybe with a mod.
import '../../../shared/content/saving';
import { Game, OwnPage } from './game';
import { keysHere, loadProfile, saveKeysHere, saveTideHere } from './store';
import { activeArt } from './pack';
import { readKeys } from './keys';
import { lobby } from '../../../shared/content/settings';
import { pickLang } from '../i18n/lang';
import { lang, setLang } from '../i18n/game';
import { rallyHere } from './rally';
import { ModDef } from './mod/api';
import { checkMod } from './mod/check';
import { wordsOf } from './mod/bridge';
import { makeRules } from './tide/rules';
import { purseIn, purseOf } from '../../../shared/content/coins';
import { FrameConfig, FromFrame, ToFrame } from '../arcade/messages';

const g = globalThis as unknown as { __browsiege?: Game | null; browsiegeFrame?: FrameConfig };

function levelPage(): OwnPage {
  const { hall, keys } = document.documentElement.dataset;
  return {
    touch: keys === undefined,
    rules: makeRules(),
    toHall: hall ? () => (hall === 'lobby:' ? window.parent.postMessage({ lobby: 'back' }, '*') : window.top!.location.assign(new URL(hall, location.href))) : null,
    save: (run) => saveTideHere(location.pathname.split('/').pop() || 'index', run),
    modFailed: () => {},
    rally: (hush, news) => rallyHere(() => lang, hush, news),
  };
}

const tell = (m: FromFrame): void => window.parent.postMessage(m, '*');

/** Runs or reads the mod and returns what it defines. Throws with a readable reason. */
function loadMod(mod: NonNullable<FrameConfig['mod']>): ModDef {
  const found: unknown[] = [];
  if (!mod.script) {
    try {
      found.push(JSON.parse(mod.text));
    } catch (err) {
      throw new Error(`not valid JSON: ${(err as Error).message}`);
    }
  } else {
    Object.defineProperty(globalThis, 'Browsiege', { value: Object.freeze({ mod: (def: unknown) => void found.push(def) }) });
    let broken = '';
    const listen = (e: ErrorEvent) => {
      broken ||= `${e.message} (line ${e.lineno})`;
      e.preventDefault();
    };
    window.addEventListener('error', listen);
    const s = document.createElement('script');
    s.textContent = mod.text;
    document.head.appendChild(s);
    s.remove();
    window.removeEventListener('error', listen);
    if (broken) throw new Error(broken);
  }
  if (found.length !== 1) throw new Error(found.length ? 'Browsiege.mod() was called more than once' : 'Browsiege.mod() was not called');
  const wrong = checkMod(found[0]);
  if (wrong.length) throw new Error(wrong.slice(0, 8).join('\n'));
  return found[0] as ModDef;
}

function framed(f: FrameConfig, mod: ModDef | null): OwnPage {
  let best = 0;
  const rules = makeRules(mod ? [mod] : []);
  if (f.fresh) rules.fresh = Object.keys(rules.own.boosts);
  // The frame has no storage. The page around it keeps the coins.
  purseIn(purseOf(f.coins), () => {});
  window.addEventListener('message', (e: MessageEvent<ToFrame>) => {
    if (e.source === window.parent && typeof e.data?.browsiegeBest === 'number') best = Math.max(best, e.data.browsiegeBest);
  });
  return {
    touch: f.touch,
    rules,
    toHall: f.hall ? () => tell({ browsiege: 'hall' }) : null,
    save: (run) => {
      const before = best;
      best = Math.max(best, run.waves);
      tell({ browsiege: 'result', ...run });
      return before;
    },
    earn: (n) => tell({ browsiege: 'coins', n }),
    modFailed: (text) => tell({ browsiege: 'error', text, fatal: false }),
  };
}

async function start(): Promise<void> {
  const f = g.browsiegeFrame;
  let mod: ModDef | null = null;
  if (f?.mod) {
    try {
      mod = loadMod(f.mod);
    } catch (err) {
      return tell({ browsiege: 'error', text: err instanceof Error ? err.message : String(err), fatal: true });
    }
  }
  const [profile, art] = await Promise.all([loadProfile(), activeArt(), setLang(f?.lang || pickLang(document.documentElement.lang.slice(0, 2)))]);
  const game: Game = new Game(profile, art, () => (g.__browsiege = null), f ? framed(f, mod) : levelPage());
  if (f) game.binds.start(readKeys(f.keys), (keys) => tell({ browsiege: 'keys', keys }));
  else {
    // The lobby need not put other keys in the place of W A S D here.
    window.ownKeys = true;
    game.binds.start(keysHere(), saveKeysHere, lobby().keys);
  }
  // Mods get the game through their own small door only.
  if (!f || f.debug) g.__browsiege = game;
  game.begin();
  if (f) tell({ browsiege: 'ready', id: mod?.id ?? null, version: mod?.version ?? '', name: mod ? wordsOf(mod.name) : '' });
}

void start();
