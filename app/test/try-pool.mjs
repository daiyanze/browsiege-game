// For now only: which part of the pool table brings the emulator down. One line for each way of drawing it.
import { createServer } from 'node:http';
import { execFileSync, spawn, execSync } from 'node:child_process';
import { mkdirSync, openSync } from 'node:fs';
const OUT = process.argv[2], APK = process.argv[3], PORT = 8123, ID = 'io.github.daiyanze.browsiege', EMU = `${process.env.ANDROID_HOME}/emulator/emulator`;
mkdirSync(OUT, { recursive: true });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const adb = (...a) => { try { return String(execFileSync('adb', a, { timeout: 60000, stdio: ['ignore', 'pipe', 'pipe'], maxBuffer: 1 << 26 })).trim(); } catch { return null; } };
let page = null, n = 0; const jobs = new Map();
createServer(async (q, r) => {
  r.setHeader('access-control-allow-origin', '*');
  if (q.method === 'POST') { let b = ''; try { for await (const c of q) b += c; } catch { return; } r.end(); if (q.url === '/error') return console.log('  page error', b); const id = q.url.split('?')[1]; jobs.get(id)?.(JSON.parse(b)); return void jobs.delete(id); }
  if (q.url === '/poll') { page = r; r.on('close', () => { if (page === r) page = null; }); return; }
  r.writeHead(503).end();
}).listen(PORT, '0.0.0.0');
async function ev(js, ms = 20000) {
  const end = Date.now() + ms;
  while (!page) { if (Date.now() > end) throw new Error('no page'); await sleep(100); }
  const id = String(++n), r = page; page = null;
  const a = await new Promise((ok, no) => { jobs.set(id, ok); setTimeout(() => no(new Error('no answer')), Math.max(1000, end - Date.now())); r.setHeader('content-type', 'application/json'); r.end(JSON.stringify({ id, js })); });
  if (a.failed) throw new Error(a.failed);
  return a.ok;
}
const until = async (js, ms = 60000) => { const end = Date.now() + ms; for (;;) { try { if (await ev(`return (${js})`, 4000)) return; } catch { /* again */ } if (Date.now() > end) throw new Error(`never: ${js}`); await sleep(200); } };
const MODE = process.argv[4];
let emu = null, saved = false;
const LOG = `${OUT}/emulator.txt`;
const stop = async () => { if (emu) { emu.kill('SIGKILL'); try { execSync('pkill -9 qemu-system'); } catch { /* gone */ } await sleep(1500); } emu = null; };
function start(...more) {
  const o = openSync(LOG, 'w');
  emu = spawn(EMU, ['-port', '5554', '-avd', 'test', '-no-window', '-gpu', MODE, '-noaudio', '-no-boot-anim', ...more], { stdio: ['ignore', o, o] });
  emu.on('exit', (code, signal) => console.log(`  emulator over: ${code} ${signal}, ${Math.round((Date.now() - began) / 1000)} s after the start`));
}
async function booted(ms) { const end = Date.now() + ms; while (adb('shell', 'getprop', 'sys.boot_completed') !== '1') { if (Date.now() > end) return false; await sleep(1000); } return true; }
async function boot() {
  const t = Date.now();
  await stop();
  if (saved) {
    start('-snapshot', 'ready', '-no-snapshot-save');
    if (await booted(60000)) { adb('reverse', `tcp:${PORT}`, `tcp:${PORT}`); return console.log(`  from the snapshot in ${Math.round((Date.now() - t) / 1000)} s`); }
    console.log('  the snapshot does not start'); saved = false; await stop();
  }
  start('-no-snapshot-load', '-wipe-data');
  if (!(await booted(240000))) throw new Error('no boot');
  adb('install', '-r', APK); adb('reverse', `tcp:${PORT}`, `tcp:${PORT}`);
  adb('shell', 'wm size 540x1200; wm density 210; settings put global hide_error_dialogs 1; settings put secure immersive_mode_confirmations confirmed');
  for (const p of ['gms', 'googlequicksearchbox', 'apps.wellbeing', 'apps.messaging', 'apps.safetyhub', 'as', 'as.oss', 'settings.intelligence', 'inputmethod.latin']) adb('shell', 'pm', 'disable-user', '--user', '0', `com.google.android.${p}`);
  for (let i = 0; i < 24 && parseFloat(adb('shell', 'cat', '/proc/loadavg')) > 3; i++) await sleep(5000);
  adb('shell', 'am', 'force-stop', ID); await sleep(1000);
  console.log('  snapshot:', adb('emu', 'avd', 'snapshot', 'save', 'ready')); saved = true;
  console.log(`  started anew in ${Math.round((Date.now() - t) / 1000)} s`);
}
const T = (k) => `globalThis.TRY = '${k}';`;
const WAYS = [1, 2, 3, 4, 5, 6, 7, 8].map((k) => [`${MODE} ${k}`, '']);
const over = Date.now() + 11 * 60000;
let looked = 0;
const look = (when) => {
  try {
    const pid = execSync("ps -eo pid,rss,comm | awk '/qemu/ && $2 > 1000 { print $1 }' | head -1").toString().trim();
    console.log(`  ${when}: process ${pid}`);
    if (!pid) return;
    console.log(execSync(`top -H -b -d 1 -n 2 -p ${pid} | awk '/PID/ { n++ } n == 2' | head -14 | cut -c1-110`).toString());
    if (looked++ < 2) console.log(execSync(`sudo timeout 90 gdb -p ${pid} -batch -ex 'set pagination off' -ex 'thread apply all bt 16' 2>&1 | grep -E '^(Thread|#)' | cut -c1-200 | head -900`, { maxBuffer: 1 << 26 }).toString());
  } catch (x) { console.log('  no look inside:', x.message.slice(0, 300)); }
};
let good = false, began = Date.now();
for (const [name, js] of WAYS) {
  if (Date.now() > over) { console.log('no time for', name); continue; }
  try {
    if (!good) await boot();
    good = false;
    adb('shell', 'am', 'force-stop', ID); page = null; await sleep(500);
    adb('shell', 'am', 'start', '-W', '-n', `${ID}/.MainActivity`);
    await until("document.documentElement.dataset.looked && document.getElementById('pool')");
    await ev("setTimeout(() => document.getElementById('pool').click(), 50)"); await sleep(1500);
    await until("location.pathname.endsWith('/pool.html') && document.querySelector('button#start:enabled')");
    began = Date.now(); const t = began;
    const ms = await ev(`${js}\nconst t = performance.now(); document.getElementById('start').click(); return Math.round(performance.now() - t);`, 40000);
    let last = 0, answered = false;
    const watch = setTimeout(() => { if (!answered) look('silent for 14 s'); }, 14000);
    for (let i = 0; i < 8; i++) { await ev('await new Promise(requestAnimationFrame); return 1', 40000); if (i === 3) { answered = true; clearTimeout(watch); } last = Date.now() - t; await sleep(700); }
    const fps = await ev('let k = 0; const t = performance.now(); while (performance.now() - t < 2000) { await new Promise(requestAnimationFrame); k++; } return k / 2;', 40000);
    console.log(`RUNS   ${name}: start took ${ms} ms, ${fps} frames a second, last answer after ${last} ms`);
    good = true;
  } catch (e) {
    if (e.message === 'no boot') { console.log(execSync(`tail -30 ${LOG} | cut -c1-300`).toString()); break; }
    console.log(`HANGS  ${name}: ${e.message} after ${Math.round((Date.now() - began) / 1000)} s; adb ${adb('shell', 'echo', 'ok') || 'gone'}`);
    await sleep(1000); console.log(execSync(`tail -4 ${LOG} | cut -c1-300`).toString());
  }
}
try { execSync('pkill -9 qemu-system'); } catch { /* gone */ }
process.exit(0);
