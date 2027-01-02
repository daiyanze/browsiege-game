// Art packs in the real extension: import, switch while playing, delete, and refuse bad files.
// Needs dist/extension-test/ (bun build.mjs --test) and dist/packs/ (bun games/city/tools/make-packs.mjs).
import { chromium } from '../../../shared/tools/browser.mjs';
import { execFileSync } from 'node:child_process';
import { cpSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { createServer } from 'node:http';
import { crc32, deflateSync } from 'node:zlib';

const tmp = mkdtempSync(join(tmpdir(), 'packs-'));
mkdirSync('dist/out', { recursive: true });
/** A picture as a file, with the colour of each of its points. */
const png = (w, h, color) => {
  const rows = Buffer.concat(Array.from({ length: h }, (_, y) => Buffer.from([0, ...Array.from({ length: w }, (_, x) => color(y * w + x)).flat()])));
  const part = (name, data) => { const b = Buffer.alloc(data.length + 12); b.writeUInt32BE(data.length); b.write(name, 4, 'latin1'); data.copy(b, 8); b.writeUInt32BE(crc32(b.subarray(4, data.length + 8)), data.length + 8); return b; };
  const head = Buffer.alloc(13); head.writeUInt32BE(w); head.writeUInt32BE(h, 4); head.set([8, 6], 8);
  return Buffer.concat([Buffer.from('89504e470d0a1a0a', 'hex'), part('IHDR', head), part('IDAT', deflateSync(rows)), part('IEND', Buffer.alloc(0))]);
};
const url = process.argv[2] || null; // a real page to play on instead of the local one
const server = createServer((req, res) => {
  res.writeHead(200, { 'content-type': 'text/html; charset=utf-8', 'content-security-policy': "default-src 'none'; style-src 'unsafe-inline'" });
  res.end(readFileSync('games/city/test/fixtures/article.html'));
}).listen(0);
await new Promise((r) => server.once('listening', r));
const ext = resolve('dist/extension-test');
const proxy = url && (process.env.HTTPS_PROXY || process.env.https_proxy);
const ctx = await chromium.launchPersistentContext(join(tmp, 'profile'), {
  headless: false,
  args: ['--headless=new', `--disable-extensions-except=${ext}`, `--load-extension=${ext}`, ...(proxy ? [`--proxy-server=${proxy}`] : [])],
  viewport: { width: 1360, height: 820 },
});
let failures = 0;
const check = (name, ok, extra = '') => {
  if (!ok) failures++;
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${extra ? '  ' + extra : ''}`);
};
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// Makes a broken copy of a good pack.
let n = 0;
function variant(change, { wrap = false } = {}) {
  const top = join(tmp, 'v' + n++);
  const dir = wrap ? join(top, 'folder') : top;
  mkdirSync(top, { recursive: true });
  cpSync('games/city/packs/my-pack', dir, { recursive: true });
  const edit = (f) => {
    const j = JSON.parse(readFileSync(join(dir, 'pack.json'), 'utf8'));
    f(j);
    writeFileSync(join(dir, 'pack.json'), JSON.stringify(j));
  };
  change(dir, edit);
  const zip = join(tmp, `v${n}.zip`);
  execFileSync('zip', ['-q', '-r', zip, '.'], { cwd: top });
  return zip;
}

try {
  const sw = ctx.serviceWorkers()[0] || (await ctx.waitForEvent('serviceworker', { timeout: 10000 }));
  const id = new URL(sw.url()).host;
  const store = () => sw.evaluate(() => chrome.storage.local.get(null));
  const page = await ctx.newPage();
  await page.goto(url || `http://localhost:${server.address().port}/`, { waitUntil: 'domcontentloaded' });
  await sleep(url ? 3000 : 200);
  await sw.evaluate(() => chrome.storage.local.set({ pt_profile: { v: 1, money: 777, seenHelp: true } }));
  const click = async () => {
    await page.bringToFront();
    await sw.evaluate(async () => {
      const [tab] = await chrome.tabs.query({ active: true, lastFocusedWindow: true });
      chrome.action.onClicked.dispatch(tab);
    });
  };
  await click();
  await page.waitForSelector('canvas[data-browsiege]', { state: 'attached', timeout: 15000 });
  await sleep(url ? 2500 : 900);
  // Counts how many pixels on screen have exactly this colour.
  const count = async (hex) => {
    const shot = (await page.screenshot({ caret: 'initial' })).toString('base64');
    return page.evaluate(
      ([s, want]) =>
        new Promise((done) => {
          const bin = atob(s);
          const bytes = Uint8Array.from(bin, (c) => c.charCodeAt(0));
          createImageBitmap(new Blob([bytes])).then((b) => {
            const c = new OffscreenCanvas(b.width, b.height).getContext('2d');
            c.drawImage(b, 0, 0);
            const d = c.getImageData(0, 0, b.width, b.height).data;
            let k = 0;
            for (let i = 0; i < d.length; i += 4) if (((d[i] << 16) | (d[i + 1] << 8) | d[i + 2]) === want) k++;
            done(k);
          });
        }),
      [shot, parseInt(hex, 16)],
    );
  };
  const before = await count('ff4f9a');

  await sw.evaluate(() => chrome.storage.local.set({ pt_lang: 'zh' }));
  const opt = await ctx.newPage();
  const errors = [];
  opt.on('pageerror', (e) => errors.push(String(e)));
  await opt.goto(`chrome-extension://${id}/options.html`);
  const add = async (...files) => {
    await opt.evaluate(() => (document.getElementById('packStatus').textContent = ''));
    await opt.setInputFiles('#packFile', files);
    await opt.waitForFunction(() => { const t = document.getElementById('packStatus').textContent; return t && !t.includes('正在检查'); });
    await sleep(100);
    return opt.textContent('#packStatus');
  };
  const active = () => opt.locator('.pack.on b').textContent();

  check('starts with the built-in look', (await active()) === '炸毛');
  let msg = await add('dist/packs/badger-cyber.zip');
  check('a single pack is imported and put on', msg.includes('已导入“赛博朋克”') && (await active()) === '赛博朋克', msg);
  await page.bringToFront();
  await sleep(400);
  const after = await count('ff4f9a');
  check('the open game changes at once', after > before + 20, `${before} -> ${after} pink pixels`);
  await page.keyboard.press('Escape');
  await sleep(100);
  await page.keyboard.press('KeyC');
  await sleep(100);
  await page.keyboard.press('ArrowRight');
  await sleep(200);
  await page.keyboard.press('KeyE');
  await sleep(200);
  const hero = await count('ff4f9a');
  check('a hero goes over the outfit and is kept', (await store()).pt_hero === 'croc' && hero < after - 20, `${hero} pink pixels`);
  msg = await add('dist/packs/badger-cyber.zip');
  await page.bringToFront();
  await sleep(400);
  const again = await count('ff4f9a');
  check('an outfit put on later takes its place', !(await store()).pt_hero && again > hero + 20, `${again} pink pixels`);
  await page.screenshot({ path: `dist/out/40-cyber${url ? '-real' : ''}.png`, caret: 'initial' });

  if (!url) {
    const got = await add(...readdirSync('dist/packs').map((f) => 'dist/packs/' + f));
    check('several at once: all installed, none switched on', (await opt.locator('.pack').count()) === 6 && (await active()) === '赛博朋克', got);
    await opt.screenshot({ path: 'dist/out/41-packs.png' });

    // The stored frames are the pictures, pixel for pixel.
    const s = await store();
    for (const name of ['badger-crime', 'badger-cyber', 'badger-knight', 'badger-odyssey', 'my-pack']) {
      const art = s['pt_pack:' + name].player;
      const src = `data:image/png;base64,${readFileSync(`games/city/packs/${name}/player/right-hit.png`).toString('base64')}`;
      const wrong = await page.evaluate(async ([a, b64]) => {
        const bytes = Uint8Array.from(atob(b64.split(',')[1]), (c) => c.charCodeAt(0));
        const b = await createImageBitmap(new Blob([bytes]));
        const c = new OffscreenCanvas(b.width, b.height).getContext('2d');
        c.drawImage(b, 0, 0);
        const d = c.getImageData(0, 0, b.width, b.height).data;
        const A = 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
        let bad = 0;
        a.frames[a.dirs.right.attack].forEach((row, y) => [...row].forEach((ch, x) => {
          const i = (y * b.width + x) * 4;
          const is = d[i + 3] < 128 ? null : '#' + [d[i], d[i + 1], d[i + 2]].map((v) => v.toString(16).padStart(2, '0')).join('');
          if (is !== (ch === '.' ? null : a.palette[A.indexOf(ch)])) bad++;
        }));
        return bad;
      }, [art, src]);
      check(`${name} is stored exactly`, wrong === 0, wrong ? `${wrong} pixels differ` : '');
    }

    const huge = () => { const b = Buffer.from(readFileSync('games/city/packs/my-pack/player/up-0.png')); b.writeUInt32BE(30000, 16); b.writeUInt32BE(30000, 20); return b; };
    writeFileSync(join(tmp, 'text.zip'), 'this is not a zip file, just a line of text');
    writeFileSync(join(tmp, 'cut.zip'), readFileSync('dist/packs/my-pack.zip').subarray(0, 9000));
    const small = join(tmp, 'small.png');
    writeFileSync(small, png(20, 20, () => [1, 2, 3, 255]));
    writeFileSync(join(tmp, 'many.png'), png(58, 68, (i) => (i < 3000 ? [i % 256, i >> 8, 9, 255] : [0, 0, 0, 0])));
    const bad = [
      ['not a zip', join(tmp, 'text.zip'), /不是完整的 zip/],
      ['cut off zip', join(tmp, 'cut.zip'), /不是完整的 zip/],
      ['a script inside', variant((d) => writeFileSync(join(d, 'run.js'), 'alert(1)')), /不该出现的文件：run\.js/],
      ['a web page inside', variant((d) => writeFileSync(join(d, 'player/x.html'), '<script>')), /不该出现的文件/],
      ['an SVG inside', variant((d) => writeFileSync(join(d, 'player/x.svg'), '<svg/>')), /不该出现的文件/],
      ['text named .png', variant((d) => writeFileSync(join(d, 'player/up-0.png'), 'x'.repeat(200))), /不是 PNG/],
      ['a 30000 px picture', variant((d) => writeFileSync(join(d, 'player/up-0.png'), huge())), /每边最多 128/],
      ['a zip bomb', variant((d) => writeFileSync(join(d, 'player/up-0.png'), Buffer.alloc(300e6))), /太大/],
      ['mixed sizes', variant((d) => cpSync(small, join(d, 'player/up-0.png'))), /尺寸要相同/],
      ['too many colours', variant((d) => cpSync(join(tmp, 'many.png'), join(d, 'player/up-0.png'))), /颜色太多/],
      ['a missing picture', variant((d, e) => e((j) => (j.player.up.idle = 'player/none.png'))), /找不到图片/],
      ['a figure that is too big', variant((d, e) => e((j) => (j.player.scale = 4))), /角色太大/],
      ['broken JSON', variant((d) => writeFileSync(join(d, 'pack.json'), '{"format":1,')), /格式有错/],
      ['a bad id', variant((d, e) => e((j) => (j.id = '../x'))), /id 只能用/],
      ['a newer format', variant((d, e) => e((j) => (j.format = 2))), /更新插件/],
      ['no pack.json', variant((d) => rmSync(join(d, 'pack.json'))), /没有 pack\.json/],
    ];
    const kept = JSON.stringify(Object.keys(await store()).sort());
    for (const [name, file, want] of bad) {
      msg = await add(file);
      check(`refuses ${name}`, want.test(msg), msg.slice(0, 110));
    }
    check('refused files leave nothing behind', JSON.stringify(Object.keys(await store()).sort()) === kept);

    // Markup in names is shown as text. A folder inside the zip and Finder's extra files are fine.
    msg = await add(variant((d, e) => {
      e((j) => { j.id = 'odd'; j.name = '<img src=x onerror=1>'; });
      writeFileSync(join(d, '.DS_Store'), 'x');
      mkdirSync(join(d, '../__MACOSX'));
      writeFileSync(join(d, '../__MACOSX/._pack.json'), 'x');
    }, { wrap: true }));
    check('accepts a zipped folder made on a Mac', (await active()) === '<img src=x onerror=1>' && (await opt.locator('.pack img').count()) === 0, msg);

    await opt.click('.pack.on .drop');
    await sleep(200);
    // Our own packs are translated; packs by others keep their name.
    await opt.selectOption('#lang', 'de');
    await opt.waitForFunction(() => document.querySelector('.pack b')?.textContent === 'Honigdachs');
    const de = await opt.locator('.pack b').allTextContents();
    check('pack names follow the language', de.includes('Mittelalter') && de.includes('我的美术包'), de.join());
    msg = await add(join(tmp, 'text.zip'));
    check('import errors follow the language', /keine vollständige Zip/.test(msg), msg);
    await opt.selectOption('#lang', 'zh');
    await opt.waitForFunction(() => document.querySelector('.pack b')?.textContent === '炸毛');
    check('deleting the current pack goes back to the built-in look', (await active()) === '炸毛' && (await opt.locator('.pack').count()) === 6);
    await opt.locator('.pack', { hasText: '中世纪' }).locator('.pick').click();
    await sleep(200);
    await page.bringToFront();
    await click(); // stop
    await sleep(400);
    await click(); // start again
    await page.waitForSelector('canvas[data-browsiege]', { state: 'attached' });
    await sleep(900);
    check('the look is kept for the next game', (await count('eef2f8')) > 10);
    check('money is untouched', (await store()).pt_profile.money === 777, String((await store()).pt_profile.money));

    // The pause menu leads to the options page.
    await page.keyboard.press('Escape');
    await sleep(200);
    await page.screenshot({ path: 'dist/out/42-menu.png', caret: 'initial' });
    const pages = ctx.pages().length;
    await page.keyboard.press('KeyO');
    await sleep(800);
    check('O in the pause menu opens the options page', (await sw.evaluate(async () => (await chrome.tabs.query({ active: true, lastFocusedWindow: true }))[0].url || '')).includes('options.html'), `${pages} -> ${ctx.pages().length} tabs`);
  }
  check('no script errors on the options page', !errors.length, errors.join(' | '));
} finally {
  await ctx.close();
  server.close();
}
console.log(failures ? `${failures} check(s) failed` : 'all checks passed');
process.exit(failures ? 1 : 0);
