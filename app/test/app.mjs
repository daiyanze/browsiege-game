// bun test/app.mjs android|ios [folder for pictures]: the installed app on a running emulator, from the first start to
// updates that must and must not go on. The app has to be built by test/build.sh, which makes the updates too.
import { createServer } from 'node:http';
import { execFileSync, spawn } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';

const GAMES = JSON.parse(readFileSync('games.json', 'utf8'));
const [os, pics = 'dist/out'] = process.argv.slice(2);
const ID = 'io.github.daiyanze.browsiege', PORT = 8123;
mkdirSync(pics, { recursive: true });
const waits = new Map();
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const run = (cmd, ...a) => execFileSync(cmd, a, { maxBuffer: 1 << 26 });
const phone = {
  android: {
    ready: () => {
      // Seconds after its first start an emulator can drop the line once, which also takes `reverse` away. So first ten good answers in a row.
      for (let good = 0, i = 0; good < 10 && i < 90; i++) {
        try { run('timeout', '20', 'adb', 'shell', 'true'); good++; } catch { console.log('the emulator does not answer, waiting'); good = 0; }
        run('sleep', '1');
      }
      run('adb', 'reverse', `tcp:${PORT}`, `tcp:${PORT}`);
      // The emulator draws without a graphics chip. At full size a frame can take seconds, and Android then calls the app stuck.
      run('adb', 'shell', 'wm', 'size', '540x1200'); run('adb', 'shell', 'wm', 'density', '210');
      // A new phone is busy with Google's own apps for minutes, which on two slow processors leaves nothing for this one.
      for (const p of ['gms', 'googlequicksearchbox', 'apps.wellbeing', 'apps.messaging', 'apps.safetyhub', 'as', 'as.oss', 'settings.intelligence', 'inputmethod.latin'])
        try { run('adb', 'shell', 'pm', 'disable-user', '--user', '0', `com.google.android.${p}`); } catch { /* not on this image */ }
      for (let i = 0; i < 40 && parseFloat(run('adb', 'shell', 'cat', '/proc/loadavg')) > 3; i++) run('sleep', '5');
      console.log('load', String(run('adb', 'shell', 'cat', '/proc/loadavg')).trim());
      // And when its home screen is too slow, no window about that may lie over this app and take the back key.
      run('adb', 'shell', 'settings', 'put', 'global', 'hide_error_dialogs', '1');
      // Android explains full screen once, in a window over the app.
      run('adb', 'shell', 'settings', 'put', 'secure', 'immersive_mode_confirmations', 'confirmed');
      // As if somebody had agreed when the microphone was asked for. It fails when the app does not even ask for that.
      run('adb', 'shell', 'pm', 'grant', ID, 'android.permission.RECORD_AUDIO');
    },
    start: () => run('adb', 'shell', 'am', 'start', '-W', '-n', `${ID}/.MainActivity`),
    kill: () => run('adb', 'shell', 'am', 'force-stop', ID),
    away: () => run('adb', 'shell', 'input', 'keyevent', '3'),
    back: async () => { run('adb', 'shell', 'input', 'keyevent', '4'); await sleep(600); },
    wipe: (from, to, y) => {
      const [w, h] = String(run('adb', 'shell', 'wm', 'size')).match(/(\d+)x(\d+)\s*$/).slice(1).map(Number);
      run('adb', 'shell', 'input', 'swipe', ...[from * w, y * h, to * w, y * h, 200].map((n) => String(Math.round(n))));
    },
    tap: async (x, y) => {
      const [w, h] = String(run('adb', 'shell', 'wm', 'size')).match(/(\d+)x(\d+)\s*$/).slice(1).map(Number);
      run('adb', 'shell', 'input', 'tap', String(Math.round(x * w)), String(Math.round(y * h)));
    },
    shot: (n) => writeFileSync(`${pics}/${n}.png`, run('adb', 'exec-out', 'screencap', '-p')),
  },
  ios: {
    ready: () => {},
    start: () => run('xcrun', 'simctl', 'launch', 'booted', ID),
    kill: () => { try { run('xcrun', 'simctl', 'terminate', 'booted', ID); } catch { /* not running */ } },
    away: () => run('xcrun', 'simctl', 'launch', 'booted', 'com.apple.Preferences'),
    back: async () => { await ev('setTimeout(appBack, 50)'); await sleep(600); },
    // Done by test/finger, a UI test that runs next to this one.
    tap: (x, y) => new Promise((ok, no) => {
      spots.push({ x, y });
      tapped = ok;
      finger?.();
      setTimeout(() => no(new Error('no finger tapped')), 180000);
    }),
    shot: (n) => run('xcrun', 'simctl', 'io', 'booted', 'screenshot', `${pics}/${n}.png`),
  },
}[os];

const spots = [];
let finger = null, tapped = null, over = false;
let feed = null, fails = 0, n = 0;
const asked = {}, waiting = [], jobs = new Map();
let page = null;
const check = (name, ok, extra = '') => { if (!ok) fails++; console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${extra !== '' ? `  ${extra}` : ''}`); };
createServer(async (q, r) => {
  r.setHeader('access-control-allow-origin', '*');
  const path = q.url.slice(1);
  if (q.method === 'POST') {
    let body = '';
    try { for await (const c of q) body += c; } catch { return; /* the app was closed over it */ }
    r.end();
    // The browser says this when something changes size while it tells of sizes, and tells of the rest in the next picture. Once is nothing; on and on is a page that never rests.
    if (path === 'error' && body.includes('ResizeObserver loop completed')) { const n = waits.get(body) ?? 0; waits.set(body, n + 1); if (n < 5) return; }
    // The broken version is broken on purpose, by exactly this error.
    if (path === 'error') return feed === 'broken' && body.endsWith('Error: 0.1.2') ? undefined : check('no errors on the page', false, body);
    const id = path.split('?')[1];
    jobs.get(id)?.(JSON.parse(body));
    return void jobs.delete(id);
  }
  if (path === 'poll') {
    page = r;
    r.on('close', () => { if (page === r) page = null; });
    return waiting.splice(0).forEach((f) => f());
  }
  if (path === 'finger') {
    const give = () => { finger = null; r.end(JSON.stringify(over ? { stop: true } : spots.shift() || {})); };
    return spots.length || over ? give() : void ((finger = give), setTimeout(() => finger === give && give(), 20000));
  }
  if (path === 'tapped') { r.end(); return tapped?.(); }
  asked[path] = (asked[path] || 0) + 1;
  if (path === 'latest.json') return feed ? r.end(readFileSync(`test/updates/${feed}/latest.json`)) : r.writeHead(503).end();
  const file = `test/updates/${feed}/${path}`;
  existsSync(file) ? r.end(readFileSync(file)) : r.writeHead(404).end();
}).listen(PORT, '0.0.0.0');

/** Runs this on the page that is open, and waits for one if there is none. */
async function ev(js, ms = 30000) {
  const end = Date.now() + ms;
  while (!page) { if (Date.now() > end) throw new Error(`no page answers: ${js}`); await Promise.race([new Promise((r) => waiting.push(r)), sleep(500)]); }
  const id = String(++n), r = page;
  page = null;
  const answer = new Promise((ok, no) => { jobs.set(id, ok); setTimeout(() => no(new Error(`no answer: ${js}`)), Math.max(1000, end - Date.now())); });
  r.setHeader('content-type', 'application/json');
  r.end(JSON.stringify({ id, js }));
  const a = await answer;
  if (a.failed) throw new Error(`${js}\n${a.failed}`);
  return a.ok;
}
async function until(js, ms = 20000) {
  const end = Date.now() + ms;
  // A question may reach a page that is just being left. It only looks, so it can be asked again.
  for (;;) { const v = await ev(`return (${js})`, 4000).catch((e) => { if (Date.now() > end || !/no answer|no page/.test(e.message)) throw e; }); if (v) return v; if (Date.now() > end) throw new Error(`never: ${js}`); await sleep(200); }
}
/** Until the lobby is there, with no game open. */
const home = () => until("document.documentElement.dataset.looked && !document.documentElement.dataset.game ? {...document.documentElement.dataset, lang: document.documentElement.lang, note: document.getElementById('note').textContent} : null", 40000);
async function restart() { phone.kill(); page = null; await sleep(700); phone.start(); return home(); }
const FRAME = "document.querySelector('#stage iframe').contentWindow";
/** Runs this in the game that is open. */
const ins = (js, ms) => ev(`return ${FRAME}.eval(${JSON.stringify(`(async()=>{${js}})()`)})`, ms);
const insUntil = (js, ms) => until(`${FRAME}.eval(${JSON.stringify(js)})`, ms);
const opened = (g) => until(`document.documentElement.dataset.game === '${g}' && document.querySelector('#stage iframe')?.contentWindow.lobbyBack && document.getElementById('wait').hidden`, 40000);
const go = async (g) => { await ev(`location.hash = '${g}'`); await opened(g); };
/** Goes from the title to the hall. */
const hall = async () => { await ev("document.getElementById('enter').click(); document.getElementById('solo').click()"); return until('!!window.__hall', 60000).catch(() => false); };
/** The tide has its field in a frame of its own. */
const TIDE = `${FRAME}.document.querySelector('iframe')?.contentWindow`;
const FPS = 'let k = 0; const t = performance.now(); while (performance.now() - t < 2000) { await new Promise(requestAnimationFrame); k++; } return Math.round(k / 2);';
const HIDDEN = (id) => `document.getElementById('${id}').hidden`;

/** A gamepad that Android has never heard of, made by the system itself, so that its presses take the way of a real one's. */
async function gamepad() {
  const it = spawn('adb', ['shell', 'uinput', '-'], { stdio: ['pipe', 'inherit', 'inherit'] });
  const say = (o) => it.stdin.write(`${JSON.stringify({ id: 1, ...o })}\n`);
  const stick = (code) => ({ code, info: { value: 0, minimum: -32768, maximum: 32767, fuzz: 0, flat: 0, resolution: 0 } });
  const cross = (code) => ({ code, info: { value: 0, minimum: -1, maximum: 1, fuzz: 0, flat: 0, resolution: 0 } });
  // The numbers are Linux's: keys 304 to 318 are the buttons, axes 0 to 5 the sticks, 16 and 17 the cross.
  say({ command: 'register', name: 'Handheld Controller', vid: 0x7777, pid: 0x0001, bus: 'usb',
    configuration: [{ type: 100, data: [1, 3] }, { type: 101, data: [304, 305, 307, 308, 310, 311, 312, 313, 314, 315, 316, 317, 318] }, { type: 103, data: [0, 1, 2, 5, 16, 17] }],
    abs_info: [...[0, 1, 2, 5].map(stick), ...[16, 17].map(cross)] });
  await sleep(2500);
  const set = async (type, code, v, ms) => { say({ command: 'inject', events: [type, code, v, 0, 0, 0] }); await sleep(ms); };
  const press = async (key) => { await set(1, key, 1, 350); await set(1, key, 0, 450); };
  const PAD = 'return JSON.stringify(nativePads.get().map((p) => ({ id: p.id, axes: p.axes, buttons: p.buttons.map((b) => b.value) })))';
  const A = 304, B = 305, START = 315, down = async () => { await set(3, 17, 1, 350); await set(3, 17, 0, 450); };
  const at = () => ev("return [...document.querySelectorAll('.screen')].find((e) => !e.hidden).id");
  await press(A); console.log('the page has', await ev(PAD));
  if ((await at()) === 'title') await press(A);
  check('an unknown gamepad goes in from the title', (await at()) === 'modes', await at());
  await press(A); await until('!!window.__hall', 60000); await sleep(1500);
  check('and into the hall', (await at()) === 'hallway', await at());
  const z = await ev('return __hall.me.z'); await set(3, 1, -32768, 2500); await set(3, 1, 0, 400);
  check('its stick walks there', (await ev('return __hall.me.z')) < z - 0.5, `${z} to ${await ev('return __hall.me.z')}, ${await ev(FPS)} frames a second`);
  await ev("__hall.stand('brawl')"); await until("__hall.here?.id === 'brawl'"); await sleep(600);
  phone.shot('pad-hall');
  await press(A); await opened('brawl'); await sleep(1500);
  await press(A); await sleep(300); await press(A); await sleep(1200);
  const mode = "return document.body.classList.contains('playing') ? 'play' : ['title', 'pause', 'done'].find((i) => !document.getElementById(i).hidden)";
  check('it starts a game', (await ins(mode)) === 'play', await ins(mode));
  await press(START); await sleep(300);
  check('its menu button pauses', (await ins(mode)) === 'pause', await ins(mode));
  await press(B); await sleep(300);
  check('and another goes on', (await ins(mode)) === 'play', await ins(mode));
  await set(3, 0, 32767, 600);
  const seen = JSON.parse(await ev(PAD))[0]; await set(3, 0, 0, 200);
  check('its left stick arrives', seen.axes[0] > 0.9, JSON.stringify(seen));
  phone.shot('pad-brawl');
  await phone.back(); await sleep(600); await phone.back(); await home();
  await go('tide');
  await until(`${TIDE}?.__browsiege?.debug().tide?.phase === 'pick'`);
  await sleep(1000); await press(A); await sleep(300); await press(A); await sleep(900);
  check('it reaches Popup Tide too', await ev(`const g = ${TIDE}.__browsiege; return g.layer.ui.hot.some((h) => h.key === 'Digit2') || g.debug().tide.phase === 'fight'`));
  phone.shot('pad-tide');
  it.stdin.end(); await sleep(1500);
  check('a gamepad that is gone is gone', (await ev(PAD)) === '[]');
  it.kill();
}

try {
  phone.ready();
  let h = await restart();
  check('starts with the version it came with, and without a network answer', h.version === '0.1.0' && h.looked === 'false', JSON.stringify(h));
  await sleep(1500); phone.shot('1-title');

  await go('escape');
  await ins("document.getElementById('start').click()"); await sleep(2500);
  check('Exit 404 runs', await ins(`return document.body.classList.contains('playing') && ${HIDDEN('paused')}`), `${await ev(FPS)} frames a second`);
  phone.shot('2-escape');
  // A slow phone tells the page late that it was away, and the game then pauses once more. Pressing go on before that
  // would leave it paused, and one step back would close it. Where the page is never told, this goes on after a while.
  await ev("window.__seen = 0; document.addEventListener('visibilitychange', () => { if (!document.hidden) window.__seen++; })");
  phone.away(); await sleep(1500); phone.start(); await sleep(1500);
  await until('window.__seen', 8000).catch(() => console.log('the page was not told that it was away'));
  check('leaving the app pauses it', await ins(`return !${HIDDEN('paused')}`));
  await ins("document.getElementById('resume').click()"); await sleep(300);
  check('and it goes on', await ins(`return ${HIDDEN('paused')} && ${HIDDEN('done')}`));
  await phone.back(); await sleep(700);
  check('back pauses it', await ins(`return !${HIDDEN('paused')}`));
  await phone.back();
  check('back again leaves it', !!(await home()));

  await go('siege');
  await sleep(500);
  await ins("document.getElementById('start').click()"); await sleep(800);
  await ins("document.getElementById('go').click()"); await sleep(2000);
  check('Hold the Homepage runs', await ins(`return document.body.classList.contains('playing') && ${HIDDEN('paused')} && ${HIDDEN('done')}`), `${await ev(FPS)} frames a second`);
  phone.shot('3-siege');
  await phone.back(); await sleep(700);
  check('back pauses it', await ins(`return !${HIDDEN('paused')}`));
  await phone.back(); await home();

  // The other games: each starts, runs, lies the way it needs, pauses on a step back, and leaves on the next.
  const OPEN = "['paused', 'pause'].some((id) => { const e = document.getElementById(id); return e && (id === 'paused' || e.tagName === 'SECTION') && !e.hidden && e.getClientRects().length > 0; })";
  for (const g of GAMES.filter((x) => !['tide', 'escape', 'siege'].includes(x.id))) {
    await go(g.id); await sleep(900);
    // With too few coins for a seat, a card game offers its practice table instead.
    const start = "document.querySelector('#start:enabled:not([hidden]), #practice:not([hidden])')";
    await insUntil(`${start}?.getClientRects().length`);
    await ins(`${start}.click()`); await sleep(g.id === 'busyline' || g.id === 'unpack' ? 2500 : 1200);
    const then = { busyline: 'enter' }[g.id];
    if (then) await ins(`document.getElementById('${then}').click()`);
    await sleep(1500);
    const at = await ins(`return { on: ['playing', 'on'].some((c) => document.body.classList.contains(c)) || !${HIDDEN(['partners', 'hearts', 'maximize', 'mahjong'].includes(g.id) ? 'game' : 'stage')}, stopped: ${OPEN}, wide: innerWidth > innerHeight }`, 60000);
    phone.shot(`g-${g.id}`);
    check(`${g.name.en} runs`, at.on && !at.stopped && at.wide === (g.way === 'landscape'), `${await ev(FPS, 60000)} frames a second, ${at.wide ? 'wide' : 'upright'}`);
    await phone.back(); await sleep(700);
    // With partners there is nothing to pause. The first step back warns.
    check('back stops it first', await ins(g.id === 'partners' ? "return !!document.querySelector('[role=status][style*=fixed]')" : `return ${OPEN}`, 60000));
    await phone.back(); await home();
  }
  await sleep(1500);
  check('the lobby is upright again', await ev('return innerWidth < innerHeight'));

  // A finger, all the way: from the title to the list, to a game and into it.
  const poke = async (q) => { await until(`document.querySelector('${q}').getClientRects().length > 0`); await sleep(1200); await phone.tap(...(await ev(`const b = document.querySelector('${q}').getBoundingClientRect(); return [(b.x + b.width / 2) / innerWidth, (b.y + b.height / 2) / innerHeight]`))); };
  h = await restart();
  // The list opens on the page of the game that was played last, so that one is there to be tapped.
  const played = GAMES.at(-1).id;
  let tapped = true, last = '';
  for (const q of ['#all', `#go-${played}`, '#factGo']) if (tapped) { last = q; tapped = await poke(q).then(() => true, () => false); phone.shot(`tap-${q.slice(1)}`); }
  tapped &&= await opened(played).catch(() => false);
  check('real taps open a game from the list', tapped, tapped ? '' : `stuck after ${last}`);
  if (tapped) { await phone.back(); await home(); }

  h = await restart();
  const there = await hall(); await sleep(4000); phone.shot('hall');
  check('the hall is there', there && await ev('return !!window.__hall'), `${await ev(FPS)} frames a second`);
  await ev("__hall.stand('pool')"); await sleep(2500); phone.shot('hall-pool');
  await poke('#play');
  const poolOpen = await opened('pool').catch(() => false);
  check('a real tap opens the game one stands at', poolOpen);
  if (poolOpen) { await phone.back(); await home(); await until('!!window.__hall', 60000); check('and back one is in the hall', await ev("return !document.getElementById('hallway').hidden")); }
  if (phone.wipe) {
    // The gift shop: a wipe slides its pages to the side, and nothing in it goes up or down.
    const TOPS = "[...document.querySelectorAll('#shopList > *')].filter((e) => e.getClientRects().length).map((e) => Math.round(e.getBoundingClientRect().top))", AT = "[...document.querySelectorAll('#shop .dots i')].findIndex((e) => e.className === 'at')";
    // The card at the bottom follows with the next picture, which takes a while here; until then it still says, and opens, the game from before.
    const card = "document.querySelector('#sign b').textContent", before = await ev(`return ${card}`);
    await ev("__hall.stand('gifts')"); await until(`__hall.here?.id === 'gifts' && !document.getElementById('sign').hidden && ${card} !== ${JSON.stringify(before)}`); await ev("document.getElementById('play').click()");
    await until("!document.getElementById('shop').hidden"); await ev("document.querySelector('#aisles > :nth-child(5)').click()"); await sleep(1500);
    await ev(`const was = new Set(${TOPS}), odd = window.odd = []; window.spy = setInterval(() => { for (const y of ${TOPS}) if (!was.has(y)) odd.push(y); }, 10)`);
    phone.wipe(0.8, 0.2, 0.45);
    const turned = await until(`${AT} === 1`, 8000).catch(() => false); await sleep(1000); phone.shot('shop');
    const odd = await ev('clearInterval(spy); return odd');
    check('a wipe turns the page of the gift shop, to the side only', turned && !odd.length, JSON.stringify({ turned, odd: odd.slice(0, 5) }));
    await phone.back(); await until("document.getElementById('shop').hidden");
  }
  await phone.back(); check('back from the hall goes to the title', await ev("return !document.getElementById('title').hidden"));

  // A room opens at this device's own address, and whoever comes to the door with the code is let in.
  await ev("for (const i of ['enter', 'multi', 'host']) document.getElementById(i).click()");
  const code = await until("!document.getElementById('room').hidden && document.querySelector('#room b').textContent || (document.getElementById('partySay').textContent.length > 60 && 'none: ' + document.getElementById('partySay').textContent)", 60000);
  check('the lobby opens a room for others in the network', /^[A-Z2-9]{4}$/.test(code), code);
  phone.shot('5-lobby');
  check('and somebody with its code comes in', await ev(`const w = lobbyWires, [a] = await w.addresses(), { id, mine } = await w.dial([a], 47130);
    return new Promise((yes) => { const stop = w.on((e) => { if (e.id === id) { stop(); w.close(id); yes(mine === a && e.what === 'heard' && JSON.parse(e.line).browsiege === '${code}'); } }); w.send(id, JSON.stringify({ browsiege: '${code}' })); });`));
  if (os === 'android') {
    await ev("document.getElementById('micBtn').click()");
    check('the microphone opens for the others in the room', await until("document.getElementById('micBtn').getAttribute('aria-pressed') === 'true'", 15000).catch(() => false), await ev("return document.getElementById('toast').textContent"));
    await ev("document.getElementById('chatBtn').click(); document.querySelector('[data-q=hi]').click()"); check('and one can write to them', await ev("return document.querySelectorAll('#lines p.self').length === 1")); phone.shot('5-chat');
    await ev("document.getElementById('talkShut').click()");
  }
  check('nobody answers where there is no room', await ev("return lobbyWires.dial([(await lobbyWires.addresses())[0]], 47137).then(() => false, () => true)"));
  h = await restart();

  // Not sooner: the first pictures of a game can hold up the emulator for longer than Android lets a key wait.
  if (os === 'android') await gamepad().catch((e) => { check('the gamepad test got to its end', false, e.stack); phone.shot('pad-stuck'); });
  h = await restart();

  await go('tide');
  const T = `const w = ${TIDE}, g = w.__browsiege, u = g.layer.ui;`;
  await until(`${TIDE}?.__browsiege?.debug().tide?.phase === 'pick'`);
  // Real taps, by the system: whether they reach the game is what matters here.
  const tap = async (key) => phone.tap(...(await ev(`${T} const b = u.hot.find((h) => h.key === '${key}').el.getBoundingClientRect(), o = document.querySelector('#stage iframe').getBoundingClientRect(), i = w.frameElement.getBoundingClientRect(), f = { x: o.x + i.x, y: o.y + i.y }, k = i.width / w.innerWidth;
    return [(f.x + (b.x + b.width / 2) * k) / innerWidth, (f.y + (b.y + b.height / 2) * k) / innerHeight];`)));
  await sleep(1200);
  phone.shot('4-tide-pick');
  await tap('KeyE'); await sleep(900);
  const weapons = await ev(`${T} return u.hot.some((h) => h.key === 'Digit2')`);
  check('a real tap reaches Popup Tide', weapons);
  if (weapons) await tap('Digit2');
  else {
    phone.shot('4-tide-stuck');
    // What does reach the page and the game inside it. The game stops every event, so it has to listen again after this.
    const seen = `window.seen = []; for (const [name, on] of [['page', window], ['game', w]]) for (const t of ['touchstart', 'touchend', 'touchcancel', 'pointerdown', 'pointerup', 'pointercancel', 'click', 'blur'])
      on.addEventListener(t, (e) => { const p = e.changedTouches?.[0] || e; seen.push(name + ' ' + t + ' ' + Math.round(p.clientX) + ',' + Math.round(p.clientY)); }, { capture: true, passive: true });`;
    for (const [name, js] of [['the same again', ''], ['with others listening', T + seen], ['after the game listens anew', `${T} g.input.detach(); ${seen} g.input.attach();`]]) {
      if (js) await ev(js);
      await sleep(1000); await tap('KeyE'); await sleep(900);
      const on = await ev(`${T} return u.hot.some((h) => h.key === 'Digit2')`);
      console.log(`tried ${name}: ${on ? 'it works' : 'still nothing'};`, await ev("return (window.seen || []).splice(0).join(' | ')"));
      if (on) break;
    }
  }
  await sleep(2500);
  check('Popup Tide runs after two real taps', (await ev(`${T} return g.debug().tide.phase`)) === 'fight', `${await ev(FPS)} frames a second, ${await ev(`${T} return innerWidth + ' wide, field ' + w.innerWidth + 'x' + w.innerHeight`)}`);
  phone.shot('4-tide');
  // A phone that is too slow gets a less sharp picture, which comes as a `resize`. That is no reason to stop a fight.
  check('another sharpness does not pause it', !(await ev(`${T} w.dispatchEvent(new w.Event('resize')); return g.debug().dialog`)));
  await phone.back(); await sleep(700);
  check('back pauses it', !!(await ev(`${T} return g.debug().dialog`)));
  await phone.back(); await home();

  await ev(`localStorage.setItem('siege_levels', '{"news":117}'); localStorage.setItem('lobby', JSON.stringify({ ...JSON.parse(localStorage.lobby), lang: 'de' }));`);
  await sleep(2600);
  await ev('localStorage.clear()');
  h = await restart();
  check('results and language come back after the page storage was emptied', h.lang === 'de' && (await ev("return localStorage.getItem('siege_levels')")) === '{"news":117}', h.lang);

  feed = 'good';
  h = await restart();
  check('a new version is fetched, and not put on while playing', h.looked === 'true' && h.version === '0.1.0', h.note);
  phone.shot('5-ready');
  h = await restart();
  check('it is there at the next start', h.version === '0.1.1', h.version);
  check('results are still there', (await ev("return localStorage.getItem('siege_levels')")) === '{"news":117}');
  await go('siege'); await sleep(2000); await phone.back(); await home();

  feed = 'broken';
  h = await restart();
  check('a version that cannot start is fetched like any other', h.looked === 'true');
  phone.kill(); page = null; await sleep(700); phone.start();
  await sleep(4000); phone.shot('6-broken');
  const t0 = Date.now();
  h = await home();
  check('it is taken back by itself', h.version === '0.1.1', `${h.version} after ${Math.round((Date.now() - t0) / 1000 + 4)} s`);
  h = await restart();
  check('and is not fetched again', h.version === '0.1.1' && h.looked === 'false' && asked['0.1.2.bin'] === 1, `asked ${asked['0.1.2.bin']} times`);

  for (const [name, bin] of [['changed', '0.1.3.bin'], ['stranger', '0.1.4.bin']]) {
    feed = name;
    const before = asked['latest.json'];
    h = await restart();
    // A stranger's signature already shows in latest.json, so the update itself may not even be asked for.
    const read = asked['latest.json'] - before, fetched = asked[bin] || 0;
    h = await restart();
    check(`an update that was ${name === 'changed' ? 'changed on the way' : 'signed by someone else'} is refused`, read === 1 && (fetched || name === 'stranger') && h.looked === 'false' && h.version === '0.1.1', `fetched ${fetched}, ${h.version}`);
  }
  feed = 'shell';
  h = await restart();
  check('an update for another shell is left alone', h.looked === 'false' && !asked['0.1.5.bin'], h.version);
  feed = null;
  h = await restart();
  check('starts without the website', h.version === '0.1.1');
  const INSET = "const d = document.body.appendChild(document.createElement('div')); d.style.cssText = 'position:fixed;height:env(safe-area-inset-top,0px)'; const v = d.offsetHeight; d.remove(); return v";
  const early = await ev(INSET); await sleep(2000);
  const late = await ev(INSET);
  check('an updated version stays clear of the notch', os !== 'ios' || late > 20, `${early}, then ${late}`);
  phone.shot('7-end');
} catch (e) { check('the test got to its end', false, e.stack); try { phone.shot('stuck'); } catch { /* no picture then */ } }
over = true; finger?.(); await sleep(500);
console.log(fails ? `${fails} failed` : 'all passed');
process.exit(fails ? 1 : 0);
