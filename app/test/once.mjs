// ONCE: what one had before the hall is still there after the new version was installed over it.
import { createServer } from 'node:http';
import { execFileSync } from 'node:child_process';
const run = (...a) => execFileSync('adb', a, { stdio: ['ignore', 'pipe', 'inherit'] }).toString(), sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let page = null, got = null, n = 0;
createServer(async (q, r) => {
  r.setHeader('access-control-allow-origin', '*');
  if (q.method === 'POST') { let b = ''; for await (const c of q) b += c; r.end(); if (q.url.startsWith('/done')) got?.(b); else console.log(b); return; }
  if (q.url === '/poll') { page = r; r.on('close', () => { if (page === r) page = null; }); return; }
  r.writeHead(503).end();
}).listen(8123, '0.0.0.0');
async function ev(js) { for (let i = 0; i < 240 && !page; i++) await sleep(500); if (!page) throw new Error('no page'); const r = page; page = null; const a = new Promise((ok) => { got = ok; }); r.setHeader('content-type', 'application/json'); r.end(JSON.stringify({ id: String(++n), js })); return JSON.parse(await a); }
const start = () => run('shell', 'am', 'start', '-W', '-n', 'io.github.daiyanze.browsiege/.MainActivity');
try {
  run('reverse', 'tcp:8123', 'tcp:8123'); run('install', '/tmp/old.apk'); start(); await sleep(5000);
  console.log('before', JSON.stringify(await ev(`localStorage.setItem('siege_levels', '{"news":117}'); localStorage.setItem('coins', localStorage.getItem('coins') ?? '{"n":4321}'); localStorage.setItem('app-lang', 'fr'); await new Promise((r) => setTimeout(r, 3000)); return [document.querySelectorAll('main a').length, { ...localStorage }]`)));
  await sleep(2500); page = null;
  console.log(run('install', '-r', process.argv[2])); start(); await sleep(6000);
  const after = await ev("return [document.documentElement.lang, !!document.getElementById('menu'), { ...localStorage }]");
  console.log('after', JSON.stringify(after));
  const [lang, hall, kept] = after.ok, ok = lang === 'fr' && hall && kept.siege_levels === '{"news":117}' && !!kept.coins;
  console.log(ok ? 'PASS  what one had is there after the new version' : 'FAIL  what one had is there after the new version');
  run('uninstall', 'io.github.daiyanze.browsiege');
  process.exit(ok ? 0 : 1);
} catch (e) { console.log('FAIL', e); process.exit(1); }
