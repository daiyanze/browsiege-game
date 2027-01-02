// The browser for everything that runs outside of a page: tests, pictures, films and the computer playing by itself. On any computer:
// the one that belongs to Playwright if it is there (`bun run test` gets it), else the Chrome or Edge that is installed.
// CHROME=/path/to/chrome names another one. Use it as Playwright's own: `import { chromium, devices } from '../../shared/tools/browser.mjs'`.
import { chromium as real } from 'playwright-core';
import { existsSync } from 'node:fs';

export { _electron, devices } from 'playwright-core';

/** Where the computers in the cloud have theirs. The first is without windows, and is what Playwright itself takes for that. */
const CLOUD = ['/opt/pw-browsers/chromium_headless_shell', '/opt/pw-browsers/chromium'];
/** A Mac or a PC has a graphics card. Without it a page in 3D takes seconds for a picture, so it is used there: with the whole browser, as
 *  the one without windows draws without it, and without the flags by which a test asks for drawing by software. SOFT=1 draws as in the cloud, and so does `launch({ soft: true })`, for a test that compares pictures dot by dot. */
export const CARD = process.platform !== 'linux' && !process.env.SOFT;
const SOFT = /^--(use-gl|use-angle)=(angle|swiftshader)|^--enable-unsafe-swiftshader$/;

/** Without this some computers with Linux make letters up to 6 % wider than a phone or a Mac does, and a word that fits there is cut off here. */
const EVEN = process.platform === 'linux' ? ['--font-render-hinting=none'] : [];

/** The whole browser, as a phone, makes a page in a sandboxed frame two or three times too small (130x221 for 390x664), unless the frame is drawn together with the page around it.
 *  `launch({ apart: true })` leaves the frame by itself, for a test in which it hangs. */
const ONE = ['--disable-site-isolation-trials'];

/** What to try, one after the other. `whole` is a browser that can have windows and extensions; installed Chrome takes no extensions any more. */
const ways = (whole, card) => process.env.CHROME ? [{ executablePath: process.env.CHROME }]
  : [card && !whole ? { channel: 'chromium' } : {}, ...CLOUD.slice(whole ? 1 : 0).filter(existsSync).map((executablePath) => ({ executablePath })), { channel: 'chrome' }, { channel: 'msedge' }];

async function first({ soft, apart, ...options }, open) {
  const card = CARD && !soft, given = { ...options, args: [...(options.args ?? []).filter((a) => !card || !SOFT.test(a)), ...EVEN, ...(card && !apart ? ONE : [])] };
  let why;
  // Only one that is not there is passed over. One that is there and does not start is worth knowing of.
  for (const way of ways(options.headless === false, card)) try { return await open({ ...way, ...given }); } catch (e) { why = e; if (!/executable doesn't exist|is not found at/i.test(e.message)) throw e; }
  throw new Error('no browser: run `bunx playwright-core install chromium`, install Google Chrome, or give the path of one with CHROME=', { cause: why });
}

/** Pictures for a file take up to a quarter of the time of a test, so `bun run test` goes without, with NO_PICTURES=1. What a test looks at
 *  itself is still taken. And GitHub's computers are slow and have no graphics card, so there a page is waited for six times as long, and for its pictures. */
async function plain(browser) {
  const slow = process.env.CI ? 6 : 1;
  // A test that names no language means this one, and not that of whoever's computer it is.
  for (const open of ['newContext', 'newPage']) { const own = browser[open].bind(browser); browser[open] = async (o) => { const made = await own({ locale: 'en-US', ...o }); if (slow > 1) { const all = made.context?.() ?? made; all.setDefaultTimeout(30000 * slow); if (made !== all) latest = made; all.on('page', (p) => (latest = p)); } return made; }; }
  if (!process.env.NO_PICTURES && slow === 1) return browser;
  const page = await browser.newPage(), all = Object.getPrototypeOf(page), frame = Object.getPrototypeOf(page.mainFrame()), { screenshot, setDefaultTimeout } = all;
  await page.close();
  if (all.plain) return browser;
  all.plain = true;
  if (process.env.NO_PICTURES) all.screenshot = function (o) { return o?.path ? Promise.resolve(Buffer.alloc(0)) : screenshot.call(this, o); };
  all.setDefaultTimeout = function (ms) { return setDefaultTimeout.call(this, ms * slow); };
  // "A moment later" means that the page has drawn what was done to it, and there a moment can be less than one picture.
  // Up to 50 ms it is the beat of a row of taps, which has to stay as it is.
  if (slow > 1) { const wait = all.waitForTimeout; all.waitForTimeout = async function (ms) { await wait.call(this, ms); if (ms > 50) await Promise.race([this.evaluate((long) => new Promise((f) => { let n = long ? 3 : 1; const on = () => (n-- ? requestAnimationFrame(on) : f()); on(); }), ms >= 100).catch(() => {}), new Promise((f) => setTimeout(f, 5000))]); }; }
  // The page asks its frame, so that both are in here.
  if (slow > 1) for (const [name, at] of [['waitForFunction', 2], ['waitForSelector', 1]]) {
    const wait = frame[name];
    frame[name] = function (...a) { if (a[at]?.timeout) a[at] = { ...a[at], timeout: a[at].timeout * slow }; return wait.apply(this, a); };
  }
  return browser;
}

/** The page opened last, where a moment is counted in pictures. */
let latest = null;
/** As `page.waitForTimeout`, for a test that waits in places where it has no page at hand. */
export const sleep = (ms) => (latest && !latest.isClosed() ? latest.waitForTimeout(ms).catch(() => {}) : new Promise((r) => setTimeout(r, ms)));

export const chromium = {
  launch: async (options = {}) => plain(await first(options, (o) => real.launch(o))),
  launchPersistentContext: (dir, options = {}) => first(options, (o) => real.launchPersistentContext(dir, o)),
};
/** Whether there is one that can do everything, so that nobody has to get it. */
export const ready = () => !!process.env.CHROME || [real.executablePath(), CLOUD[1]].some((f) => existsSync(f));
