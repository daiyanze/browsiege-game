// Options page: language, AI narrator settings, cross-site travel permission and save data.
import { setupPacks, showPacks } from './packui';
import { HTML_LANG, LANGS, LANG_NAMES, Lang, pickLang, saveLang, savedLang, watchLang } from '../../games/city/i18n/lang';
import { O, say, setLang } from '../../games/city/i18n/options';

const SETTINGS_KEY = 'pt_settings';
const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;

const langSel = $<HTMLSelectElement>('lang');
const llm = $<HTMLInputElement>('llm');
const apiKey = $<HTMLInputElement>('apiKey');
const model = $<HTMLSelectElement>('model');
const statusEl = $('status');
const perm = $('perm');

/** Fills the page. An element with data-t shows that text of O.page; [E] in it becomes a key cap. */
function translate(): void {
  const page: Record<string, string> = O.page;
  for (const e of document.querySelectorAll<HTMLElement>('[data-t]')) {
    const parts = say(page[e.dataset.t!]).split(/\[([^\]]+)\]/);
    e.replaceChildren(
      ...parts.map((p, i) => {
        if (i % 2 === 0) return p;
        const cap = document.createElement('kbd');
        cap.textContent = p;
        return cap;
      }),
    );
  }
  $('packs').setAttribute('aria-label', O.page.looksGroup);
  $<HTMLAnchorElement>('morePacks').href = O.packsUrl;
}

async function useLang(l: Lang): Promise<void> {
  await setLang(l);
  document.documentElement.lang = HTML_LANG[l];
  langSel.value = (await savedLang()) || '';
  for (const id of ['status', 'packStatus', 'resetStatus']) $(id).textContent = '';
  translate();
  await showPerm();
  await showPacks();
}

langSel.append(...LANGS.map((l) => new Option(LANG_NAMES[l], l)));
langSel.addEventListener('change', () => void saveLang((langSel.value || null) as Lang | null));


async function load(): Promise<void> {
  const got = await chrome.storage.local.get(SETTINGS_KEY);
  const s = (got[SETTINGS_KEY] || {}) as { llm?: string; apiKey?: string; model?: string };
  llm.checked = s.llm === 'claude';
  apiKey.value = s.apiKey || '';
  model.value = s.model || 'claude-opus-5-6';
}

async function save(): Promise<void> {
  await chrome.storage.local.set({
    [SETTINGS_KEY]: { llm: llm.checked ? 'claude' : 'off', apiKey: apiKey.value.trim(), model: model.value },
  });
}

async function showPerm(): Promise<void> {
  const has = await chrome.permissions.contains({ origins: ['https://*/*', 'http://*/*'] });
  perm.textContent = has ? O.permYes : O.permNo;
  $('grant').style.display = has ? 'none' : '';
  $('revoke').style.display = has ? '' : 'none';
}

$('save').addEventListener('click', async () => {
  await save();
  statusEl.textContent = O.saved;
});

$('test').addEventListener('click', async () => {
  await save();
  statusEl.textContent = O.testing;
  const res = await chrome.runtime.sendMessage({ t: 'narrate-test', lang: pickLang(await savedLang()) });
  if (res && res.ok) statusEl.textContent = say(O.testOk, { text: res.data.city_intro || '' });
  else statusEl.textContent = say(O.testFail, { text: O.errors[res?.error] || res?.error || O.errors.unknown });
});

$('grant').addEventListener('click', async () => {
  await chrome.permissions.request({ origins: ['https://*/*', 'http://*/*'] });
  await showPerm();
});

$('revoke').addEventListener('click', async () => {
  await chrome.permissions.remove({ origins: ['https://*/*', 'http://*/*'] });
  await showPerm();
});

$('reset').addEventListener('click', async () => {
  await chrome.storage.local.remove(['pt_profile', 'pt_narrative']);
  $('resetStatus').textContent = O.resetDone;
});

void load();
setupPacks();
watchLang((l) => void useLang(l));
void savedLang().then((l) => useLang(pickLang(l)));
