// How a test gets about in the menus that are the same in every game (shared/content/menu.ts): the way a player goes, with the buttons
// that are there. `page` may be a frame too.
const press = (page, what) => page.evaluate((what) => { const at = [...document.querySelectorAll(what)].find((e) => e.checkVisibility()); if (!at) throw new Error(`no ${what} on this page`); at.click(); }, what);
/** With a finger the title has one button for all of these, and then the tabs. */
const opens = (which) => (page) => page.evaluate((which) => {
  const seen = (q) => [...document.querySelectorAll(q)].find((e) => e.checkVisibility()), at = seen(`[data-opens=${which}]`);
  if (at) return at.click();
  seen('.mn-more').click(); seen(`.mn-sheet [data-tab=${which}]`).click();
}, which);
/** Opens the rules, the settings or the list of controls from the title or the pause. */
export const rules = opens('rules');
export const settings = opens('settings');
export const controls = opens('guide');
/** Closes the page of rules, settings or controls that is open. */
export const shut = (page) => press(page, '.mn-rules .mn-foot button,#settings [data-do=close],[data-guide] [data-guide-foot]>:last-child');
/** Turns to the page of the title, or opens the settings, where this can be seen. */
export const to = (page, what) => page.evaluate((what) => {
  const e = document.querySelector(what), tab = e.closest('#title [data-page][hidden]');
  if (tab) document.querySelector(`#title [data-tab="${tab.dataset.page}"]`).click();
  else if (e.closest('#settings[hidden]')) [...document.querySelectorAll('[data-opens=settings],.mn-more')].find((b) => b.checkVisibility()).click();
  e.scrollIntoView({ block: 'nearest' });
}, what);
/** The same, and presses it. */
export const pick = async (page, what) => { await to(page, what); await page.click(what); };
/** What is too wide on the page that is open, or cut off on a button of it. */
export const wide = (page) => page.evaluate(() => [...document.querySelectorAll('.mn-panel,.mn-sheet')].filter((e) => e.checkVisibility()).flatMap((e) => [e, ...e.querySelectorAll('button,a,.end b,.end i')]).filter((b) => b.checkVisibility() && b.clientWidth && b.scrollWidth > b.clientWidth + 1).map((b) => `${b.id || b.textContent.trim().slice(0, 20)} ${b.scrollWidth}/${b.clientWidth}`).slice(0, 3).join(', '));
