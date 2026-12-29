// Only in builds that test themselves (APP_TEST): asks test/app.mjs what to do and answers.
declare const APP: { test: string };
void (async () => {
  for (;;) {
    try {
      const { id, js } = await (await fetch(`${APP.test}/poll`, { cache: 'no-store' })).json();
      if (!id) continue;
      let out: unknown;
      try { out = { ok: await (0, eval)(`(async()=>{${js}})()`) }; } catch (e) { out = { failed: String((e as Error).stack || e) }; }
      await fetch(`${APP.test}/done?${id}`, { method: 'POST', body: JSON.stringify(out) });
    } catch { await new Promise((r) => setTimeout(r, 300)); }
  }
})();
addEventListener('error', (e) => void fetch(`${APP.test}/error`, { method: 'POST', body: `${location.pathname} ${e.message}` }).catch(() => {}));
