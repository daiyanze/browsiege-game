const KIT = { job: 'assault', main: 'loadBeam', pistol: 'pistol', toss: 'errorNade', gear: 'armor' };
export const picks = [0, 3, 7];
export const opts = { level: 'normal', length: 'short', size: 8, vehicles: true, versus: true };
export const press = (r) => ({ mx: r() * 2 - 1, mz: r() * 2 - 1, yaw: r() * 6 - 3, pitch: r() * 0.6 - 0.3, fire: r() < 0.4, jump: r() < 0.2, duck: r() < 0.2, use: r() < 0.2, zoom: r() < 0.2, enter: r() < 0.1, item: r() < 0.1, slot: r() < 0.2 ? 1 + Math.floor(r() * 4) : undefined, back: { at: -1, kit: KIT } });
export const steps = 3000;
/** The computer's players begin to think afresh when another device leads, so only the rules have to go on exactly, told the same by everybody. */
export const pair = (a, b, inputs, plain) => { const all = a.think(inputs); a.sim.step(all); b.sim.step(plain(all)); };
export const start = async (g) => { await g.waitForFunction(() => window.busyline?.view, null, { timeout: 60000 }); await g.evaluate(() => { document.querySelector('#set-size [data-v="8"]').click(); document.querySelector('#looks [data-look=above]').click(); }); };
/** With friends the page of controls stops nobody: the round goes on for both, and whoever reads stands still. */
export async function play(a, b, check, page) {
  await (await b.frameElement()).focus();
  for (const k of ['ArrowRight', 'KeyD']) await page.keyboard.down(k); await page.waitForTimeout(3000); for (const k of ['ArrowRight', 'KeyD']) await page.keyboard.up(k);
  const at = () => Promise.all([a, b].map((g) => g.evaluate(() => busyline.sim.s.tick)));
  await page.keyboard.press('KeyO'); const open = await b.evaluate(() => !!busyline.guide.front), was = await at(); await page.waitForTimeout(1500); const now = await at();
  check('busyline: the page of controls stops the round for nobody', open && now.every((t, i) => t > was[i] + 10), `${open} ${was} ${now}`);
  await page.keyboard.press('KeyO'); check('busyline: and one plays on after it', await b.evaluate(() => !busyline.guide.front && busyline.state === 'play'), await b.evaluate(() => busyline.state)); await page.waitForTimeout(500);
}
export const same = () => { const s = busyline.sim.s; return [s.people.map((p) => p.hero), s.people.map((p) => [Math.round(p.x * 10), Math.round(p.z * 10)]), Math.round(s.tick / 30)]; };
export const near = (a, b) => a[0].join() === b[0].join() && Math.abs(a[2] - b[2]) < 3 && a[1].every((p, i) => Math.hypot(p[0] - b[1][i][0], p[1] - b[1][i][1]) < 120);
