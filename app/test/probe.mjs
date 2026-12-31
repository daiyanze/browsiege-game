import { execFileSync } from 'node:child_process';
const [apk, which] = process.argv.slice(2), ID = 'io.github.daiyanze.browsiege';
const adb = (...a) => execFileSync('adb', a, { maxBuffer: 1 << 26 }), sh = (...a) => { try { return String(adb('shell', ...a)).trim(); } catch (e) { return `! ${e.message}`; } };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
adb('install', '-r', apk);
sh('wm', 'size', '540x1200'); sh('wm', 'density', '240');
for (const p of ['gms', 'googlequicksearchbox', 'apps.wellbeing', 'apps.messaging', 'as', 'settings.intelligence', 'inputmethod.latin']) sh('pm', 'disable-user', '--user', '0', `com.google.android.${p}`);
sh('settings', 'put', 'global', 'hide_error_dialogs', '1'); sh('settings', 'put', 'secure', 'immersive_mode_confirmations', 'confirmed');
sh('settings', 'put', 'system', 'accelerometer_rotation', '0'); sh('settings', 'put', 'system', 'user_rotation', '1');
for (let i = 0; i < 25 && parseFloat(sh('cat', '/proc/loadavg')) > 3; i++) await sleep(4000);
console.log(which, 'webview', sh('dumpsys', 'package', 'com.google.android.webview').match(/versionName=\S+/)?.[0]);
let ws, n = 0; const jobs = new Map();
async function join() {
  for (let i = 0; i < 40; i++) {
    try {
      const pid = sh('pidof', ID); adb('forward', 'tcp:9333', `localabstract:webview_devtools_remote_${pid}`);
      const t = (await (await fetch('http://127.0.0.1:9333/json')).json()).find((x) => x.type === 'page');
      ws = new WebSocket(t.webSocketDebuggerUrl); await new Promise((ok, no) => { ws.onopen = ok; ws.onerror = no; });
      ws.onmessage = (m) => { const d = JSON.parse(m.data); jobs.get(d.id)?.(d.result); };
      if (await ev("document.documentElement.classList.contains('up')")) return;
      ws.close();
    } catch (e) { if (i === 39) throw e; }
    await sleep(1500);
  }
}
const ev = async (js) => { const id = ++n; const r = await Promise.race([new Promise((ok) => { jobs.set(id, ok); ws.send(JSON.stringify({ id, method: 'Runtime.evaluate', params: { expression: js, returnByValue: true, awaitPromise: true } })); }), sleep(20000)]); return r?.result?.value; };
const start = async () => { sh('wm', 'user-rotation', 'lock', '1'); sh('am', 'force-stop', ID); await sleep(700); sh('am', 'start', '-W', '-n', `${ID}/.MainActivity`); await join(); };
const SEE = `(() => { const see = (w) => { const d = w.document.body.appendChild(w.document.createElement('div')); d.style.cssText = 'position:fixed;padding:env(safe-area-inset-top,0px) env(safe-area-inset-right,0px) env(safe-area-inset-bottom,0px) env(safe-area-inset-left,0px)'; const p = w.getComputedStyle(d), o = [w.innerWidth, w.innerHeight, 'env', p.paddingTop, p.paddingRight, p.paddingBottom, p.paddingLeft]; d.remove(); const t = w.document.body.appendChild(w.document.createElement('div')); t.style.cssText = 'position:fixed;font:100px/1 sans-serif;width:max-content'; t.textContent = 'Hg'; o.push('text', t.offsetHeight); t.remove(); return o.join(' '); }; const f = document.querySelector('#stage iframe'); return see(window) + (f ? ' | frame ' + see(f.contentWindow) : ''); })()`;
const shot = (name) => { const b = execFileSync('sh', ['-c', 'adb exec-out screencap -p | convert - -resize 900x -quality 60 jpg:- | base64 -w0'], { maxBuffer: 1 << 26 }); console.log(`PIC ${which}-${name} ${b}`); };
const go = async (g, press) => { await ev(`location.hash = '${g}'`); await sleep(6000); if (press) { await ev("document.querySelector('#stage iframe').contentDocument.getElementById('start')?.click()"); await sleep(5000); } };
const say = async (name) => { sh('wm', 'user-rotation', 'lock', '1'); await sleep(2500); console.log('SEE', which, name, await ev(SEE)); shot(name); };
try {
  await start(); await go('partners', true); await say('1-plain');
  sh('input', 'swipe', '600', '1', '600', '300', '200'); await sleep(7000); await say('2-swiped');
  console.log(sh('cmd', 'overlay', 'enable', 'com.android.internal.display.cutout.emulation.tall')); await sleep(4000);
  await start(); await go('partners', true); await say('3-hole');
  sh('settings', 'put', 'system', 'font_scale', '1.3'); await sleep(3000);
  for (const g of ['partners', 'siege', 'hoops']) { await start(); await go(g, true); await say(`4-large-${g}`); }
} catch (e) { console.log('STOP', e.stack); shot('stop'); }
process.exit(0);
