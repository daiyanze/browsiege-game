// The menus of the climb, which are made of the parts of `dicranum/game` and not of shared/content/menu.ts: what test/menus.mjs,
// test/settings.mjs, test/guide.mjs and test/choice.mjs ask of the other games, asked of these. Each option with keys and with a gamepad, a key
// of its own for what is used often, what is set and chosen is kept, the keys can be changed, and every screen fits in five languages.
// `bun build.mjs --climb`, then `bun games/climb/menu.test.mjs`; SHOTS=dir keeps pictures.
import { chromium } from '/opt/node22/lib/node_modules/playwright/index.mjs';
import { build } from 'esbuild';
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { plug } from '../../test/gamepad.mjs';

const SIZES = [[1280, 720], [960, 600], [390, 740], [375, 553], [320, 568], [844, 390], [667, 325], [568, 320]];
const SAYS = { 'zh-CN': ['设置', '操作'], en: ['Settings', 'Controls'], fr: ['Réglages', 'Commandes'], de: ['Einstellungen', 'Steuerung'], 'pt-BR': ['Configurações', 'Controles'] };
const KEYS = { up: 'ArrowUp', down: 'ArrowDown', left: 'ArrowLeft', right: 'ArrowRight' }, LETTERS = new Set(readFileSync('shared/assets/fonts/menu.txt', 'utf8'));
const dir = 'dist/climb', file = `${dir}/menu-test.html`, url = pathToFileURL(file).href, html = readFileSync(`${dir}/index.html`, 'utf8'), wrong = [], shots = process.env.SHOTS;
if (shots) mkdirSync(shots, { recursive: true });
let failures = 0;
const check = (name, ok, extra = '') => { if (!ok) failures++; console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${ok || extra === '' ? '' : `  ${extra}`}`); };
const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader'] });
writeFileSync(file, html.replace('<html lang="zh-CN"', '<html lang="zh-CN" data-hall="about:blank"'));

const ready = (page) => page.waitForFunction(() => document.querySelector('#start')?.checkVisibility());
async function open(options = {}, { pad = false, where = url, before } = {}) {
  const page = await (await browser.newContext({ viewport: { width: 1000, height: 640 }, ...options })).newPage();
  page.setDefaultTimeout(10000);
  page.on('pageerror', (e) => wrong.push(e.message));
  await page.addInitScript(() => { Element.prototype.requestFullscreen = undefined; }); // a full screen cannot be given another size
  const p = pad ? await plug(page, 'xbox') : null;
  if (before) await before(page);
  await page.goto(where); await ready(page);
  return [page, p];
}
/** Which screen is in front, which of its pages, where one is, and what is chosen on it. */
const now = (page) => page.evaluate(() => {
  const panel = [...document.querySelectorAll('#menus .gm')].filter((e) => e.checkVisibility()).at(-1), root = panel?.parentElement.id, tabs = [...(panel?.querySelectorAll('[role=tab]') ?? [])], n = tabs.findIndex((t) => t.ariaSelected === 'true');
  const at = document.activeElement, id = (e) => (e.dataset.stop ??= String(globalThis.stops = (globalThis.stops ?? 0) + 1)), stop = at?.closest('[data-line]') ?? at;
  return {
    front: !panel ? climb.mode : root === 'sheet' ? ['settings', 'rules', 'guide'][n] : root, page: root === 'title' ? ['hero', 'race'][n] : undefined,
    at: panel?.contains(at) ? id(stop) : null, title: panel?.querySelector('h2').textContent,
    picked: panel ? [...panel.querySelectorAll('[role=radio][aria-checked=true],[role=switch],output')].map((e) => e.ariaLabel || e.ariaChecked === 'true' && e.textContent || e.ariaValueNow || e.ariaChecked).join() : '',
    armed: !!panel?.querySelector('[data-armed],[aria-describedby*=sure]') || [...(panel?.querySelectorAll('#anew') ?? [])].some((e) => e.textContent.includes('再按一次')),
  };
});
/** What on the screen in front nobody comes to with the arrows or the cross, from where one is at first. */
async function missed(page, press) {
  if (!(await now(page)).at) await press('down');
  const first = (await now(page)).at, seen = new Set([first]), todo = [first];
  while (todo.length) {
    const from = todo.shift();
    for (const way of ['down', 'right', 'up', 'left']) {
      const line = await page.evaluate((id) => { const e = document.querySelector(`[data-stop="${id}"]`), line = e?.hasAttribute('data-line'); (line ? e.querySelector('[tabindex="0"]') : e)?.focus(); return !!line; }, from);
      if (line && (way === 'left' || way === 'right')) continue;
      await press(way);
      const { at } = await now(page);
      if (at && !seen.has(at)) { seen.add(at); todo.push(at); }
    }
  }
  return page.evaluate((seen) => [...document.querySelectorAll('#menus .gm')].filter((p) => p.checkVisibility()).slice(-1).flatMap((p) => [...p.querySelectorAll('button,a,[data-line]')]
    .filter((e) => e.checkVisibility({ visibilityProperty: true }) && !e.disabled && !e.closest('.gm-tabs') && !(e.closest('[data-line]') && !e.hasAttribute('data-line')) && !e.matches('[data-kind=next]') && !seen.includes(e.dataset.stop)).map((e) => (e.textContent || e.ariaLabel).trim().slice(0, 20))), [...seen]);
}
const line = (page, n) => page.locator(`#sheet [data-gm-hot=line${n}]`);
const tuned = (page) => page.evaluate(() => { const { settings, sounds } = tunedOf(); return { sound: settings.sound, music: settings.music, muted: settings.muted, level: +sounds[0].level.toFixed(4) }; function tunedOf() { return window.tuned; } });
const pause = async (page) => { await page.click('#start'); await page.waitForFunction(() => climb.mode === 'play'); await page.keyboard.press('Escape'); await page.waitForSelector('#pause'); };

try {
  // ---- each option with each hand ----
  for (const kind of ['keys', 'pad']) {
    const [page, pad] = await open({}, { pad: kind === 'pad' });
    const press = async (b) => { if (pad) await pad.press(b); else { await page.keyboard.press(KEYS[b] ?? b); } }, hit = async (key, button) => { await press(pad ? button : key); await page.waitForTimeout(pad ? 0 : 30); };
    const is = async (what, want) => { const s = await now(page); check(`${kind}: ${what}`, Object.entries(want).every(([k, v]) => s[k] === v), JSON.stringify(s)); };
    if (pad) await pad.press('down');
    for (const at of ['hero', 'race']) {
      const left = await missed(page, press);
      check(`${kind}: everything on "${at}" can be reached`, !left.length, left.join(', '));
      const lines = await page.locator('#title [data-line]').count();
      for (let n = 1; n <= lines; n++) { const was = (await now(page)).picked; await hit(`${n}`, ['west', 'l2', 'r2'][n - 1]); check(`${kind}: line ${n} of "${at}" has a key`, (await now(page)).picked !== was, was); }
      if (at === 'hero') { await hit('e', 'r1'); await is('the next page', { front: 'title', page: 'race' }); }
    }
    { // To the sides on a line.
      await page.evaluate(() => document.querySelector('#racers output').focus()); const many = () => page.evaluate(() => +document.querySelector('#racers output').ariaValueNow), was = await many(), way = was > 2 ? -1 : 1;
      await press(way < 0 ? 'left' : 'right'); check(`${kind}: to the sides one racer fewer or more`, await many() === was + way, `${was} ${await many()}`);
    }
    await hit('e', 'r1'); await is('after the last page the first', { page: 'hero' }); await hit('q', 'l1'); await is('and back', { page: 'race' }); await hit('e', 'r1');
    await page.evaluate(() => document.querySelector('#heroes [aria-checked=true]').focus());
    await press('right'); check(`${kind}: going to a hero is choosing it`, await page.evaluate(() => document.activeElement.ariaChecked === 'true' && document.querySelector('.gm-view b').textContent === document.activeElement.ariaLabel));
    await hit('Enter', 'south'); await is('yes leads to the next page', { front: 'title', page: 'race' });
    await hit('q', 'l1');
    const marks = await page.evaluate(() => [...document.querySelectorAll('#title kbd')].filter((e) => e.checkVisibility()).map((e) => e.textContent));
    check(`${kind}: each key is named once`, marks.length > 4 && new Set(marks).size === marks.length && !marks.includes(''), marks.join(' '));
    // Settings, rules, controls.
    await hit('u', 'view'); await is('settings', { front: 'settings' });
    { const left = await missed(page, press); check(`${kind}: all settings can be reached`, !left.length, left.join(', ')); }
    await page.evaluate(() => document.querySelector('#sheet [role=switch]').focus());
    await hit('Enter', 'south'); const on = (await tuned(page)).muted; await hit('Enter', 'south'); check(`${kind}: yes mutes, and once more lets it be heard`, on && !(await tuned(page)).muted);
    for (const [n, what] of [[1, 'sound'], [2, 'music']]) { await page.evaluate((n) => document.querySelector(`#sheet [data-gm-hot=line${n}] output`).focus(), n); await press('left'); check(`${kind}: to the left the ${what} is softer`, (await tuned(page))[what] === 0.9, JSON.stringify(await tuned(page))); }
    await hit('3', 'r2'); check(`${kind}: a key of its own mutes`, (await tuned(page)).muted); await hit('3', 'r2');
    await hit('e', 'r1'); await is('then the rules', { front: 'rules' });
    await hit('e', 'r1'); await is('then the controls', { front: 'guide' });
    { const left = await missed(page, press); check(`${kind}: every key of the controls can be reached`, !left.length, left.join(', ')); }
    await hit('Escape', 'east'); await is('and back to the title', { front: 'title' });
    if (pad) { await press('view'); await press('view'); await is('the button that opened the settings closes them', { front: 'title' }); await press('north'); await is('the controls have a button', { front: 'guide' }); await press('north'); await page.waitForTimeout(60); await is('which closes them too', { front: 'title' }); }
    else { await press('i'); await is('the rules have a key', { front: 'rules' }); await press('Escape'); await press('o'); await is('the controls too', { front: 'guide' }); await press('o'); await page.waitForTimeout(30); await is('which closes them too', { front: 'title' }); }
    // A race.
    await hit('f', 'menu'); await page.waitForTimeout(300); await is('one key begins', { front: 'play' });
    await hit('Escape', 'menu'); await is('and pauses', { front: 'pause' });
    { const left = await missed(page, press); check(`${kind}: everything on the pause can be reached`, !left.length, left.join(', ')); }
    await page.evaluate(() => { globalThis.was = climb.sim; }); const same = () => page.evaluate(() => climb.sim === was);
    await hit('r', 'west'); await is('once asks', { front: 'pause', armed: true });
    await hit('r', 'west'); await is('twice begins anew', { front: 'play' }); check(`${kind}: and it is another race`, !(await same()));
    await hit('Escape', 'menu'); await hit('Escape', 'menu'); await is('the same button goes on', { front: 'play' });
    // A gamepad has no button for them there: it is one of the game.
    if (!pad) { await press('o'); await is('the controls in the middle of a race stop it', { front: 'guide' }); check(`${kind}: really`, await page.evaluate(() => climb.mode) === 'paused');
    await press('Escape'); await is('and closing them goes on', { front: 'play' }); }
    await hit('Escape', 'menu'); await hit('u', 'view'); await is('settings from the pause', { front: 'settings' });
    await hit('Escape', 'east'); await is('and back to the pause', { front: 'pause' }); await hit('Escape', 'east'); await is('and on', { front: 'play' });
    if (!pad) { await press('p'); await is('P pauses', { front: 'pause' }); await press('p'); await is('and goes on', { front: 'play' }); await press('m'); check('keys: M mutes in a race', (await tuned(page)).muted); await press('m'); }
    // The end.
    const end = async () => { await page.evaluate(() => { const { sim } = climb; while (sim.s.phase !== 'race') sim.step(); sim.stop(); }); await page.waitForFunction(() => climb.mode === 'done'); };
    await end(); await press(pad ? 'south' : 'Space'); await is('whoever is still jumping begins nothing at the end', { front: 'done' });
    await page.waitForFunction(() => !document.querySelector('#done').inert); await page.waitForTimeout(50);
    check(`${kind}: then one is on "again"`, await page.evaluate(() => document.activeElement.id) === 'again', await page.evaluate(() => document.activeElement.outerHTML.slice(0, 80)));
    { const left = await missed(page, press); check(`${kind}: everything at the end can be reached`, !left.length, left.join(', ')); }
    await page.evaluate(() => { globalThis.was = climb.sim.set.seed; }); await hit('r', 'west'); await is('the same tower again', { front: 'play' }); check(`${kind}: it is the same`, await page.evaluate(() => climb.sim.set.seed === was));
    await hit('Escape', 'menu'); await hit('t', 'l2'); await is('another race', { front: 'title' });
    if (pad) await pad.hold('east').catch(() => {}); else await press('Escape');
    check(`${kind}: and back to the list of games`, await page.waitForURL('about:blank', { timeout: 3000 }).then(() => true, () => false));
    await page.context().close();
  }

  // ---- a mouse right after a finger or a gamepad: the names of the keys must not push the button away from under it ----
  for (const [kind, what, tab] of [['touch', '[data-kind=more]', 1], ['touch', '#floors [role=radio]:first-child', 2], ['pad', '[data-gm-hot=guide]', 1]]) {
    const [page, pad] = await open({ hasTouch: kind === 'touch' }, { pad: kind === 'pad' });
    await page.click(`#title [role=tab]:nth-child(${tab})`);
    if (pad) await pad.press('down'); else await page.touchscreen.tap(500, 4);
    await page.waitForTimeout(80);
    const [x, y] = await page.evaluate((s) => { const e = document.querySelector(`#title ${s}`), r = e.getBoundingClientRect(); e.addEventListener('click', () => { window.hit = true; }, true); return [r.left + 5, r.top + r.height / 2]; }, what);
    await page.mouse.move(x, y); await page.mouse.down(); await page.waitForTimeout(40); await page.mouse.up();
    const hit = await page.evaluate(() => !!window.hit);
    if (await page.locator('#sheet').count()) await page.keyboard.press('Escape');
    await page.mouse.move(500, 3); await page.waitForTimeout(40);
    check(`mouse after ${kind}: ${what} is hit, and the keys are named afterwards`, hit && await page.evaluate(() => document.querySelector('#title .gm').dataset.device === 'keys' && document.querySelector('#start kbd').checkVisibility()), String(hit));
    await page.context().close();
  }

  // ---- what is set and chosen ----
  {
    const [page] = await open(), full = (await tuned(page)).level;
    await pause(page); await page.click('#pause [data-gm-hot=settings]');
    for (let i = 0; i < 5; i++) await line(page, 1).locator('button').first().click();
    let s = await tuned(page); check('half as loud', s.sound === 0.5 && s.level > 0 && s.level < full && /50%/.test(await line(page, 1).textContent()), JSON.stringify(s));
    const bar = await line(page, 2).locator('output').boundingBox(); await page.mouse.move(bar.x + bar.width - 2, bar.y + 9); await page.mouse.down(); await page.mouse.move(bar.x + bar.width * 0.3, bar.y + 9, { steps: 4 }); await page.mouse.up();
    check('the bar can be pulled', (await tuned(page)).music === 0.3, JSON.stringify(await tuned(page)));
    await line(page, 3).locator('button').click(); check('muted', (await tuned(page)).muted && (await tuned(page)).level === 0);
    await page.keyboard.press('KeyM'); await page.waitForTimeout(60); check('M is the same switch, also while it is open', !(await tuned(page)).muted && await line(page, 3).locator('button').getAttribute('aria-checked') === 'false'); await page.keyboard.press('KeyM');
    await page.reload(); await ready(page); s = await tuned(page); check('all is kept', s.muted && s.sound === 0.5 && s.music === 0.3, JSON.stringify(s));
    await page.click('#title [data-gm-hot=settings]'); await page.click('#sheet .gm-bar button:nth-child(2)'); s = await tuned(page);
    check('one button brings back how it was', !s.muted && s.sound === 1 && s.music === 1 && s.level === full && /100%/.test(await line(page, 1).textContent()), JSON.stringify(s));
    await page.click('#sheet [data-gm-hot=back]');
    // Chosen with the mouse, and still chosen the next time.
    await page.click('#heroes button:nth-child(5)'); await page.click('#levels [role=radio]:nth-child(3)'); await page.click('#title [role=tab]:nth-child(2)'); await page.click('#floors [role=radio]:nth-child(2)'); await page.click('#limit [role=radio]:nth-child(2)'); await page.click('#racers button:first-child');
    const chosen = () => page.evaluate(() => { const t = (n) => document.querySelector(`#title [role=tab]:nth-child(${n})`).click(), on = (s) => [...document.querySelectorAll(`${s} [role=radio]`)].findIndex((e) => e.ariaChecked === 'true') + 1; t(1); const a = [on('#heroes'), on('#levels')]; t(2); return [...a, on('#floors'), on('#limit'), +document.querySelector('#racers output').ariaValueNow].join(); });
    const was = await chosen(); await page.reload(); await ready(page); check('what was chosen is chosen the next time', was === '5,3,2,2,23' && await chosen() === was, `${was} ${await chosen()}`);
    await page.evaluate(() => localStorage.setItem('climb', JSON.stringify({ ...JSON.parse(localStorage.getItem('climb')), hero: 'gone', level: 99, floors: 7, racers: 999, limit: 'x' })));
    await page.reload(); await ready(page); check('what is not there is not chosen', /^1,2,3,[12],\d+$/.test(await chosen()), await chosen());
    await page.context().close();
  }
  {
    // On top of it comes how loud the games are set in the lobby.
    const { outputFiles: [tune] } = await build({ entryPoints: ['lobby/src/tune.ts'], bundle: true, format: 'iife', write: false });
    const own = file.replace('.html', '-lobby.html'); writeFileSync(own, html.replace('<html lang="zh-CN"', '<html lang="zh-CN" data-hall="lobby:"').replace('<meta charset="utf-8">', () => `<meta charset="utf-8"><script>${tune.text}</script>`));
    const [plain] = await open(), full = (await tuned(plain)).level; await plain.context().close();
    const [page] = await open({}, { where: pathToFileURL(own).href, before: (page) => page.addInitScript(() => localStorage.setItem('lobby', JSON.stringify({ games: 5, buzz: true }))) }), s = await tuned(page);
    check('in the lobby its volume comes on top', s.sound === 1 && s.level > 0 && s.level < full, JSON.stringify({ ...s, full }));
    rmSync(own); await page.context().close();
  }

  // ---- keys that are changed ----
  {
    const [page, pad] = await open({}, { pad: true, before: (page) => page.addInitScript(() => { const g = globalThis.gamepad; globalThis.gamepad = null; globalThis.plugIn = () => { globalThis.gamepad = g; }; }) });
    const rows = () => page.evaluate(() => [...document.querySelectorAll('#sheet .gm-keys button')].map((b) => b.querySelector('kbd').textContent));
    await page.keyboard.press('KeyO'); const before = await rows();
    check('no key twice and every one with a name', before.length >= 8 && new Set(before).size === before.length && !before.some((k) => !k || k === '–'), before.join());
    await page.click('#sheet .gm-keys button:nth-of-type(5)'); check('it asks for a key', /按新的键/.test(await page.textContent('#sheet .gm-keys button:nth-of-type(5)')));
    await page.keyboard.press('F9'); check('another key is chosen', (await rows())[4] === 'F9', (await rows()).join());
    // Keys that the menus hear as well are only taken, and do nothing else.
    await page.click('#sheet .gm-keys button:nth-of-type(1)'); await page.keyboard.press('KeyE'); check('a key of the menus can be taken without turning the page', (await rows())[0] === 'E' && (await now(page)).front === 'guide', JSON.stringify([await rows(), await now(page)]));
    await page.click('#sheet .gm-keys button:nth-of-type(1)'); await page.keyboard.press('Escape'); check('Escape only leaves it as it is', (await now(page)).front === 'guide' && (await rows())[0] === 'E', JSON.stringify([await rows(), await now(page)]));
    await page.click('#sheet .gm-keys button:nth-of-type(8)'); await page.keyboard.press('KeyH'); await page.keyboard.press('Escape');
    check('the key of the controls is named on the title when it is another one', await page.textContent('#title [data-gm-hot=guide] kbd') === 'H', await page.textContent('#title [data-gm-hot=guide] kbd'));
    await page.reload(); await ready(page); await page.keyboard.press('KeyH'); check('and it stays', (await rows())[4] === 'F9' && (await rows())[7] === 'H', (await rows()).join());
    await page.click('#sheet .gm-bar button:nth-child(2)'); check('one button brings the old ones back', (await rows()).join() === before.join(), (await rows()).join());
    await page.evaluate(() => plugIn()); await pad.press('down'); const names = await rows();
    check('a gamepad has names of its own there', names.length >= 3 && names.join() !== before.join() && !names.some((k) => !k || k === '–'), names.join());
    await page.context().close();
  }

  // ---- with a finger, held both ways ----
  for (const [width, height] of [[390, 844], [740, 360]]) {
    const [page] = await open({ viewport: { width, height }, hasTouch: true, isMobile: true }), as = `${width}x${height}`;
    await page.tap('#title [data-kind=more]'); await page.tap('#sheet [data-gm-hot=line1] button:first-child'); check(`${as}: a finger turns it down`, (await tuned(page)).sound === 0.9);
    await page.tap('#sheet [role=tab]:nth-child(3)'); const s = await page.evaluate(() => { const b = document.querySelector('#sheet .gm-body'); return { asks: b.querySelectorAll('button').length, rows: b.querySelectorAll('.gm-fixed').length, wide: b.scrollWidth > b.clientWidth + 1 }; });
    check(`${as}: the controls are those of a finger, and fit in width`, !s.asks && s.rows >= 2 && !s.wide, JSON.stringify(s));
    await page.tap('#sheet [data-gm-hot=back]'); check(`${as}: and closes`, (await now(page)).front === 'title');
    await page.tap('#start'); await page.waitForFunction(() => climb.mode === 'play'); await page.tap('#hold'); await page.waitForSelector('#pause');
    await page.tap('#anew'); check(`${as}: one tap asks`, (await now(page)).armed); await page.tap('#anew'); check(`${as}: two begin anew`, (await now(page)).front === 'play');
    await page.context().close();
  }

  // ---- every screen in every language: nothing sticks out, lies over its neighbour, is too small, or is written in a letter that is not there ----
  await Promise.all(Object.entries(SAYS).map(async ([lang, [settings, guide]]) => {
    const own = file.replace('.html', `-${lang}.html`), bad = [], letters = new Set(), titles = [];
    writeFileSync(own, readFileSync(file, 'utf8').replace('<html lang="zh-CN"', `<html lang="${lang}"`));
    for (const touch of [false, true]) {
      const sizes = SIZES.filter(([w]) => (w >= 900) !== touch), [page] = await open({ viewport: { width: sizes[0][0], height: sizes[0][1] }, hasTouch: touch, isMobile: touch }, { where: pathToFileURL(own).href });
      if (touch) { await page.touchscreen.tap(3, 3); await page.waitForTimeout(50); }
      const look = async (what) => {
        for (const [width, height] of sizes) {
          await page.setViewportSize({ width, height }); await page.waitForTimeout(60);
          if (shots) await page.screenshot({ path: `${shots}/${lang}-${width}x${height}-${what.replace(' ', '-')}.png` });
          const r = await page.evaluate(({ what, touch, lang }) => {
            const panel = [...document.querySelectorAll('#menus .gm')].filter((e) => e.checkVisibility()).at(-1), box = (e) => e.getBoundingClientRect(), out = [], name = (e) => (e.textContent || e.ariaLabel || e.id).trim().slice(0, 18);
            for (const e of [...panel.querySelectorAll('button,a,h2,b,small,output,[data-line],[role=tab]')].filter((e) => e.checkVisibility({ visibilityProperty: true }))) {
              // What scrolls is brought there first. All else has to be in sight by itself.
              if (e.closest('.gm-body') && !what.startsWith('title')) e.scrollIntoView({ block: 'nearest' });
              const r = box(e);
              if (r.left < -1 || r.right > innerWidth + 1) out.push(`${name(e)} beside the screen`);
              else if ((r.top < -1 || r.bottom > innerHeight + 1) && !e.closest('.gm-side')) out.push(`${name(e)} below the screen`);
              else if (e.scrollWidth > e.clientWidth + 2 && e.clientWidth && !e.matches('h2')) out.push(`${name(e)} cut`);
              if (touch && e.matches('button,a') && (r.height < 40 || r.width < 38)) out.push(`${name(e)} too small ${Math.round(r.width)}x${Math.round(r.height)}`);
              if (e.matches('button,a') && !e.disabled) { const at = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); if (!e.contains(at)) out.push(`${name(e)} is covered by ${at?.className || at?.id}`); }
            }
            if (touch && [...panel.querySelectorAll('kbd')].some((e) => e.checkVisibility() && !e.closest('.gm-fixed,.gm-told'))) out.push('names a key');
            for (const row of panel.querySelectorAll('.gm-tabs,.gm-tabs [role=tablist],.gm-bar,.gm-top,.gm-opts')) { const all = [...row.children].filter((e) => e.checkVisibility() && e.clientWidth > 2).map((e) => [box(e), e]).sort((a, b) => a[0].left - b[0].left); all.forEach(([r, e], n) => { const next = all[n + 1]; if (next && r.right > next[0].left + 2 && r.bottom > next[0].top + 2 && next[0].bottom > r.top + 2) out.push(`${name(e)} over ${name(next[1])}`); }); }
            // The first page needs no scrolling.
            if (what.startsWith('title')) { const p = panel.querySelector('.gm-body'); if (p.scrollHeight > p.clientHeight + 2) out.push(`scrolls by ${p.scrollHeight - p.clientHeight}`); }
            if (lang !== 'zh-CN' && /[\u3000-\u9fff]/.test(panel.innerText)) out.push('Chinese');
            if (/undefined|\{|\[object/.test(panel.innerText)) out.push('not a word');
            return { out, title: panel.querySelector('h2').textContent, poster: [...panel.querySelectorAll('*')].filter((e) => e.checkVisibility() && /^"?Poster/.test(getComputedStyle(e).fontFamily)).map((e) => [...e.childNodes].filter((n) => n.nodeType === 3).map((n) => n.data).join('')).join('') };
          }, { what, touch, lang });
          bad.push(...r.out.map((x) => `${width}x${height} ${what}: ${x}`)); titles.push(r.title);
          for (const c of r.poster) if (c > '\u2e80' && !LETTERS.has(c)) letters.add(c);
        }
      };
      const click = (s) => page.evaluate((s) => document.querySelector(s).click(), s);
      await look('title hero'); await click('#title [role=tab]:nth-child(2)'); await look('title race');
      await click('#title [data-kind=more]'); await look('settings'); await click('#sheet [role=tab]:nth-child(2)'); await look('rules'); await click('#sheet [role=tab]:nth-child(3)'); await look('guide');
      await click('#sheet [data-gm-hot=back]'); await click('#start'); await page.waitForFunction(() => climb.mode === 'play'); if (touch) await click('#hold'); else await page.keyboard.press('Escape'); await page.waitForSelector('#pause'); await look('pause');
      await click('#pause #anew'); await look('pause sure');
      await click('#on'); await page.evaluate(() => { const { sim } = climb; for (let i = 0; i < 1e5 && sim.s.phase !== 'over'; i++) sim.step(); }); await page.waitForFunction(() => climb.mode === 'done' && !document.querySelector('#done').inert); await look('done');
      await page.context().close();
    }
    rmSync(own);
    check(`${lang}: every screen has its place on ${SIZES.length} sizes`, !bad.length, `${bad.length}: ${[...new Set(bad)].slice(0, 30).join(' | ')}`);
    check(`${lang}: settings and controls are called so`, titles.includes(settings) && titles.includes(guide), [...new Set(titles)].join());
    check(`${lang}: the letters of the menus are in menu.txt`, !letters.size, [...letters].join(''));
  }));
  check('nothing went wrong', !wrong.length, [...new Set(wrong)].join(' | '));
} finally { rmSync(file, { force: true }); await browser.close(); }
console.log(failures ? `${failures} failed` : 'all passed');
process.exit(failures ? 1 : 0);
