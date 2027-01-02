// A gamepad made of numbers, for tests: what a page sees when a real one is plugged in.
export const KINDS = {
  xbox: 'Xbox Wireless Controller (STANDARD GAMEPAD Vendor: 045e Product: 0b13)',
  playstation: 'DualSense Wireless Controller (STANDARD GAMEPAD Vendor: 054c Product: 0ce6)',
  switch: 'Pro Controller (STANDARD GAMEPAD Vendor: 057e Product: 2009)',
};
const ORDER = ['south', 'east', 'west', 'north', 'l1', 'r1', 'l2', 'r2', 'view', 'menu', 'l3', 'r3', 'up', 'down', 'left', 'right'];

/** Call before the page is opened. */
export async function plug(page, kind = 'xbox') {
  await page.addInitScript((id) => {
    globalThis.gamepad = { id, index: 0, connected: true, mapping: 'standard', axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false, value: 0 })) };
    navigator.getGamepads = () => [globalThis.gamepad];
  }, KINDS[kind]);
  return padIn(page);
}
/** The same for a frame inside of that page, which has a gamepad of its own. */
export function padIn(page) {
  // So many pictures, and the time they take at 60 a second. A faster screen, or two that come at once after a hitch, can otherwise be
  // over before the game has taken a step, and the press with it.
  const frames = (n = 2) => page.evaluate((n) => new Promise((f) => { const end = performance.now() + (n * 1000) / 60; const go = () => (n-- > 0 || performance.now() < end ? requestAnimationFrame(go) : f()); go(); }), n);
  const pad = {
    frames,
    async hold(name, on = true, n = 2) { await page.evaluate(([i, on]) => { gamepad.buttons[i] = { pressed: on, value: +on }; }, [ORDER.indexOf(name), on]); await frames(n); },
    async press(...names) { for (const b of names) { await pad.hold(b, true); await pad.hold(b, false); } },
    async stick(x, y, right = false, n = 2) { await page.evaluate(([x, y, at]) => { gamepad.axes[at] = x; gamepad.axes[at + 1] = y; }, [x, y, right ? 2 : 0]); await frames(n); },
    focus: () => page.evaluate(() => { const e = document.activeElement; return e.id || e.dataset.kind || e.dataset.v || e.textContent.trim(); }),
    async unplug() { await page.evaluate(() => { globalThis.gamepad = null; }); await frames(); },
  };
  return pad;
}
