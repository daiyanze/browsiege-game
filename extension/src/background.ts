// Service worker. It starts the game on the tab the player clicked, carries the game
// across link travel, and hosts the optional AI narrator.
import { LANGS, Lang, pickLang, savedLang } from '../../games/city/i18n/lang';
import { SYSTEM } from '../../games/city/i18n/system';
import { DEFAULT_SETTINGS, Settings, narrate } from './llm';

const SETTINGS_KEY = 'pt_settings';
const CACHE_KEY = 'pt_narrative';
const PENDING_KEY = 'pt_pending';

async function getSettings(): Promise<Settings> {
  const got = await chrome.storage.local.get(SETTINGS_KEY);
  return { ...DEFAULT_SETTINGS, ...(got[SETTINGS_KEY] || {}) };
}

async function inject(tabId: number): Promise<boolean> {
  try {
    await chrome.scripting.executeScript({ target: { tabId }, files: ['game.js'] });
    await chrome.action.setBadgeText({ tabId, text: '' });
    return true;
  } catch {
    return false;
  }
}

async function flag(tabId: number, text: string, why: 'blocked' | 'resume'): Promise<void> {
  try {
    await chrome.action.setBadgeBackgroundColor({ tabId, color: '#ff3d9a' });
    await chrome.action.setBadgeText({ tabId, text });
    await chrome.action.setTitle({ tabId, title: SYSTEM[pickLang(await savedLang())][why] });
  } catch {
    /* the tab is gone */
  }
}

chrome.action.onClicked.addListener(async (tab) => {
  if (tab.id === undefined) return;
  if (!(await inject(tab.id))) await flag(tab.id, '×', 'blocked');
});

// After link travel the new page loads in the same tab. Start the game again there.
// On the same site the earlier click still grants access; on a new site it only works
// if the player allowed all sites in the options, otherwise the badge asks for a click.
chrome.tabs.onUpdated.addListener(async (tabId, info) => {
  if (info.status !== 'complete') return;
  const got = await chrome.storage.session.get(PENDING_KEY);
  const pending = (got[PENDING_KEY] || {}) as Record<string, number>;
  const at = pending[tabId];
  if (!at) return;
  delete pending[tabId];
  await chrome.storage.session.set({ [PENDING_KEY]: pending });
  if (Date.now() - at > 90_000) return;
  if (!(await inject(tabId))) await flag(tabId, '▶', 'resume');
});

chrome.runtime.onMessage.addListener((msg, sender, respond) => {
  if (!msg || typeof msg.t !== 'string') return false;
  const lang: Lang = LANGS.includes(msg.lang) ? msg.lang : 'zh';
  if (msg.t === 'travel') {
    const tabId = sender.tab?.id;
    (async () => {
      if (tabId !== undefined) {
        const got = await chrome.storage.session.get(PENDING_KEY);
        const pending = (got[PENDING_KEY] || {}) as Record<string, number>;
        pending[tabId] = Date.now();
        await chrome.storage.session.set({ [PENDING_KEY]: pending });
      }
      respond({ ok: true });
    })();
    return true;
  }
  if (msg.t === 'options') {
    void chrome.runtime.openOptionsPage();
    respond({ ok: true });
    return false;
  }
  if (msg.t === 'narrate') {
    (async () => {
      const settings = await getSettings();
      if (settings.llm === 'off') return respond({ ok: false, error: 'off' });
      const key = settings.model + '|' + String(msg.key) + (lang === 'zh' ? '' : '|' + lang);
      const got = await chrome.storage.local.get(CACHE_KEY);
      const cache = (got[CACHE_KEY] || {}) as Record<string, { at: number; data: unknown }>;
      if (cache[key]) return respond({ ok: true, data: cache[key].data, cached: true });
      const res = await narrate(settings, lang, msg.payload);
      if (res.ok) {
        cache[key] = { at: Date.now(), data: res.data };
        const keys = Object.keys(cache);
        if (keys.length > 60) {
          keys.sort((a, b) => cache[a].at - cache[b].at);
          for (const k of keys.slice(0, keys.length - 60)) delete cache[k];
        }
        await chrome.storage.local.set({ [CACHE_KEY]: cache });
      }
      respond(res);
    })();
    return true;
  }
  if (msg.t === 'narrate-test') {
    (async () => {
      const settings = await getSettings();
      respond(
        await narrate(settings, lang, {
          host: 'example.com',
          title: 'Test page',
          headings: ['Welcome', 'About us'],
          counts: { building: 3, facility: 2, vault: 1, landmark: 2, ad: 0, portal: 5 },
          chapter: 1,
          missions: [{ id: 'race', type: 'race', vars: { n: '4', city: 'example.com' }, reward: 120 }],
        }),
      );
    })();
    return true;
  }
  return false;
});
