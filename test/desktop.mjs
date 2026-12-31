// The program for the computer: opens the real one and goes into every game and back. On Linux, after `bun run package linux` or `bun run package:preview linux`.
// Without a screen: xvfb-run -a bun test/desktop.mjs
import { _electron } from '/opt/node22/lib/node_modules/playwright/index.mjs';
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

let fails = 0;
const check = (name, ok, extra = '') => { if (!ok) fails++; console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${ok || extra === '' ? '' : `  ${extra}`}`); };
const GAMES = JSON.parse(readFileSync('app/games.json', 'utf8')), { version } = JSON.parse(readFileSync('package.json', 'utf8'));
const home = mkdtempSync(join(tmpdir(), 'desktop-'));
const errors = [];
const exe = 'dist/desktop/linux-unpacked/browsiege-desktop', preview = existsSync(`${exe}-preview`);
async function start() {
  const app = await _electron.launch({ executablePath: preview ? `${exe}-preview` : exe, args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'], env: { ...process.env, XDG_CONFIG_HOME: home } });
  const page = await app.firstWindow();
  page.on('pageerror', (e) => errors.push(`${page.url()} ${e.message}`));
  await page.waitForSelector('.up');
  return { app, page };
}
let { app, page } = await start();
const listed = await page.locator('main a[id]').evaluateAll((all) => all.map((a) => a.id));
check('the list has every game', GAMES.every(({ id }) => listed.includes(id)), listed.join());
const shown = await page.textContent('#note');
check('and the version', preview ? shown.startsWith(`${version}-preview.`) : shown === version, shown);
const about = await app.evaluate(({ app: a, BrowserWindow }) => ({ name: a.name, saves: a.getPath('userData'), title: BrowserWindow.getAllWindows()[0].getTitle() }));
check('its name, its window and where it saves', about.name === (preview ? 'Browsiege Preview' : 'Browsiege') && about.saves.endsWith(about.name) && about.title.endsWith('(Preview)') === preview, JSON.stringify(about));
check('the pages cannot reach the computer', await page.evaluate(() => !('require' in globalThis) && !('process' in globalThis)));
for (const { id } of GAMES) {
  await page.click(`#${id}`);
  await page.waitForURL(`**/${id}.html`);
  if (id === 'tide') {
    await page.waitForFunction(() => document.querySelector('iframe').contentWindow.__browsiege?.debug().tide?.phase === 'pick');
    check('tide opens, on the wide level', await page.evaluate(() => document.querySelector('iframe').contentWindow.location.pathname.endsWith('/wide.html')));
  } else {
    const ready = await page.waitForFunction(() => document.querySelector('button#start:enabled,#start [data-look],[data-level],#games button')?.getClientRects().length, null, { timeout: 15000 }).catch(() => null);
    check(`${id} opens`, !!ready);
  }
  await page.evaluate(() => location.assign('index.html'));
  await page.waitForSelector('.up');
}
// What a game saves stays, and nothing makes copies of it that grow.
await page.evaluate(() => localStorage.setItem('probe', 'kept'));
await page.waitForTimeout(4500);
const keys = await page.evaluate(() => Object.keys(localStorage));
check('no copy of the saves next to them', !keys.some((k) => k.startsWith('CapacitorStorage')), keys.join());
await app.close();
({ app, page } = await start());
check('saves are there after the next start', (await page.evaluate(() => localStorage.getItem('probe'))) === 'kept');
await app.close();
rmSync(home, { recursive: true, force: true });
check('no errors', !errors.length, errors.join('\n'));
console.log(fails ? `${fails} failed` : 'all passed');
process.exit(fails ? 1 : 0);
