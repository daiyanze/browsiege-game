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
let emu = null;
async function boot() {
  if (emu) { emu.kill('SIGKILL'); try { execSync('pkill -9 qemu-system'); } catch { /* gone */ } await sleep(2000); }
  const o = openSync(`${OUT}/emulator.txt`, 'a');
  emu = spawn(EMU, ['-port', '5554', '-avd', 'test', '-no-window', '-gpu', 'swiftshader_indirect', '-no-snapshot', '-noaudio', '-no-boot-anim', '-wipe-data'], { stdio: ['ignore', o, o] });
  const end = Date.now() + 240000;
  while (adb('shell', 'getprop', 'sys.boot_completed') !== '1') { if (Date.now() > end) throw new Error('no boot'); await sleep(2000); }
  adb('install', '-r', APK); adb('reverse', `tcp:${PORT}`, `tcp:${PORT}`);
  adb('shell', 'wm size 540x1200; wm density 210; settings put global hide_error_dialogs 1; settings put secure immersive_mode_confirmations confirmed');
  for (const p of ['gms', 'googlequicksearchbox', 'apps.wellbeing', 'apps.messaging', 'apps.safetyhub', 'as', 'as.oss', 'settings.intelligence', 'inputmethod.latin']) adb('shell', 'pm', 'disable-user', '--user', '0', `com.google.android.${p}`);
  for (let i = 0; i < 16 && parseFloat(adb('shell', 'cat', '/proc/loadavg')) > 3; i++) await sleep(5000);
}
const SOFT = 'const G = HTMLCanvasElement.prototype.getContext; HTMLCanvasElement.prototype.getContext = function (k, o) { return G.call(this, k, k === "2d" ? { ...o, willReadFrequently: true } : o); };';
const P2 = 'const P = CanvasRenderingContext2D.prototype;';
const WAYS = {
  'as it is': '',
  'canvases painted without the graphics chip': SOFT,
  'nothing drawn in 3D': 'for (const k of ["drawElements", "drawArrays", "drawElementsInstanced", "drawArraysInstanced"]) WebGL2RenderingContext.prototype[k] = () => {};',
  'no blurred shadow': `${P2} Object.defineProperty(P, "shadowBlur", { set() {} });`,
  'no soft patches': `${P2} const R = P.createRadialGradient; P.createRadialGradient = function (...a) { return a[5] < 300 ? "#0000" : R.apply(this, a); };`,
  'no mipmaps': 'WebGL2RenderingContext.prototype.generateMipmap = () => {};',
};
let good = false;
for (const [name, js] of Object.entries(WAYS)) {
  try {
    if (!good) await boot();
    good = false;
    adb('shell', 'am', 'force-stop', ID); page = null; await sleep(500);
    adb('shell', 'am', 'start', '-W', '-n', `${ID}/.MainActivity`);
    await until("document.documentElement.dataset.looked && document.getElementById('pool')");
    await ev("setTimeout(() => document.getElementById('pool').click(), 50)"); await sleep(1500);
    await until("location.pathname.endsWith('/pool.html') && document.querySelector('button#start:enabled')");
    const t = Date.now();
    const ms = await ev(`${js}\nconst t = performance.now(); document.getElementById('start').click(); return Math.round(performance.now() - t);`, 40000);
    let last = 0;
    for (let i = 0; i < 8; i++) { await ev('await new Promise(requestAnimationFrame); return 1', 40000); last = Date.now() - t; await sleep(700); }
    const fps = await ev('let k = 0; const t = performance.now(); while (performance.now() - t < 2000) { await new Promise(requestAnimationFrame); k++; } return k / 2;', 40000);
    console.log(`RUNS   ${name}: start took ${ms} ms, ${fps} frames a second, last answer after ${last} ms`);
    good = true;
  } catch (e) {
    console.log(`HANGS  ${name}: ${e.message}; adb ${adb('shell', 'echo', 'ok') || 'gone'}`);
    try {
      const pid = execSync('pgrep -f qemu-system | head -1').toString().trim();
      console.log(execSync(`top -H -b -n 1 -p ${pid} | sed -n 7,16p`).toString());
      if (name === 'as it is') console.log(execSync(`sudo timeout 60 gdb -p ${pid} -batch -ex 'thread apply all bt 14' 2>/dev/null | grep -vE '^\\[New|warning' | tail -400`, { maxBuffer: 1 << 26 }).toString());
    } catch (x) { console.log('  no look inside:', x.message.slice(0, 200)); }
  }
}
try { execSync('pkill -9 qemu-system'); } catch { /* gone */ }
process.exit(0);
