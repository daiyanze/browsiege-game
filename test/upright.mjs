import { build } from 'esbuild';

/** What is wrong with a card table on an upright phone: the others are plates with their faces above it, the cloth is nearly as wide as the screen, and every card lies on it, seen from above and at a slant. Nothing on other screens. */
export const uprightWrong = async (page, id) => {
  const { width, height } = page.viewportSize();
  if (width > 700 || width > height) return [];
  return page.evaluate(async (id) => {
    // Cards that still come in are not where they will lie.
    const settled = async () => { for (let i = 0, all; i < 20 && (all = document.getAnimations()).length; i++) await Promise.all(all.map((a) => a.finished.catch(() => {}))); };
    const bad = [], { scene, look, dress } = window[id], tilt = look.tilt, box = (e) => e.getBoundingClientRect(), root = document.getElementById('table'), over = document.getElementById('over');
    for (const lean of [!tilt, tilt]) {
      dress({ tilt: lean }); for (let i = 0; i < 20; i++) scene.tick(0.05);
      await settled();
      const off = scene.off(); if (off > 2) bad.push(`a card is ${off.toFixed()} off the cloth, ${lean ? 'at a slant' : 'from above'}`);
    }
    const t = box(root), d = over.width / t.width;
    const felt = box(document.getElementById('felt')), seats = [...root.querySelectorAll('.seat')];
    if (felt.width < innerWidth * 0.95) bad.push('the cloth is narrow');
    for (const s of seats) {
      const f = box(s.querySelector('.body')), w = box(s.querySelector('.who')), dots = over.getContext('2d').getImageData((f.x - t.x) * d, (f.y - t.y) * d, f.width * d, f.height * d).data;
      if (f.left < w.left || f.right > w.right || f.top < w.top || f.bottom > w.bottom || w.bottom > felt.top + 1) bad.push(`the face of ${s.id} is not on a plate above the table`);
      for (const e of s.querySelectorAll('.who b, .who .count, .who .side, .who .coins, .who small, .who .like, .who .sum')) if (box(e).right > w.right - 1 || box(e).left < w.left + 1 || box(e).bottom > w.bottom + 1) bad.push(`“${e.textContent}” does not fit the plate of ${s.id}`);
      if (dots.filter((v, i) => i % 4 === 3 && v > 200).length < dots.length / 4 * 0.9) bad.push(`${s.id} has no face`);
    }
    return bad;
  }, id);
};
/** Everything a game may write over its buttons, with the longest name of an animal where one is told. */
export const SAID = {
  partners: (T, n) => [T.waiting(n), T.nothing, T.wrong, T.small, T.yourTurn, T.yourLead, ...Object.values(T.asks).map((a) => (typeof a === 'function' ? a('10') : a))],
  maximize: (T, n) => [T.waiting(n), T.nothing, T.wrong, T.small, T.yourTurn, T.yourLead, T.opens, T.pressed, T.count(5), ...Object.values(T.kinds)],
  admin: (T, n) => [T.waiting(n), T.nothing, T.wrong, T.small, T.yourTurn, T.askBid, T.mate(n)],
  mahjong: (T, n) => { const long = [0, 13, 22, 27, 31, 32, 33].map((k) => T.tile(k)).sort((a, b) => b.length - a.length)[0]; return [T.waiting(n), `${T.pickSwap(3)}. ${T.swapWay(n)}`, T.waitSwap, `${T.got}. ${T.pickVoid}`, T.waitVoid, T.yourTurn, ...T.suits.map(T.clear), T.take(n, long), T.rob(n, T.tile(13)), T.out, T.cannot, T.hintDrop(long), ...Object.values(T.hintDo)]; },
  hearts: (T, n) => [T.waiting(n), T.waitPass, T.ready, T.more(3), T.closed, T.yourLead, T.cannot, T.takes(n, false, 26), T.takes(n, false, 0), ...Object.values(T.why), ...T.suits.flatMap((s) => [T.follow(s), T.any(s), T.noLikes(s)].flatMap((a) => [`${a}, ${T.taking(n, false)}`, `${a}, ${T.taking(n, true)}`]))],
};
const wordsOf = async (id) => import('data:text/javascript;base64,' + Buffer.from((await build({ stdin: { contents: `export { WORDS } from './games/${id}/src/words'; export { CAST } from './shared/content/cast';`, resolveDir: '.', loader: 'ts' }, bundle: true, format: 'esm', write: false })).outputFiles[0].contents).toString('base64'));
/** What is wrong with the room for these sentences on phones, tablets and computers: whichever comes, or none, the table stays as long as it is and the sentence is seen whole. */
export const steadyWrong = async (page, id, lang, sizes = [[320, 568], [360, 720], [390, 780], [430, 860], [801, 600], [820, 1180], [1024, 768], [1280, 760]]) => {
  const { WORDS, CAST } = await wordsOf(id), T = WORDS[lang.slice(0, 2)], was = page.viewportSize(), bad = [], n = CAST.map((h) => T.name(h)).sort((a, b) => b.length - a.length)[0];
  for (const [width, height] of sizes) {
    await page.setViewportSize({ width, height });
    bad.push(...await page.evaluate(({ id, all, long, width }) => {
      const say = document.getElementById('say'), table = document.getElementById('table'), acts = document.getElementById('acts'), was = say.textContent, tall = () => table.getBoundingClientRect().height, out = [];
      say.textContent = ''; const none = tall();
      for (const t of all) { say.classList.toggle('long', long.includes(t)); say.textContent = t; const r = document.createRange(); r.selectNodeContents(say); const w = r.getBoundingClientRect(), s = say.getBoundingClientRect(); if (Math.abs(tall() - none) > 0.5) out.push(`${width}: “${t}” makes the table ${(tall() - none).toFixed()} longer`); if (w.height > s.height + 5 || w.right > innerWidth || w.left < 0) out.push(`${width}: “${t}” is ${Math.round(w.height)} high, the room ${Math.round(s.height)}`); }
      // “Maximize” always shows its buttons. In the others they come and go.
      say.textContent = ''; const kept = [...acts.childNodes]; if (id !== 'maximize') acts.replaceChildren(); if (Math.abs(tall() - none) > 0.5) out.push(`${width}: the table is ${(tall() - none).toFixed()} longer without buttons`); acts.replaceChildren(...kept);
      say.classList.remove('long'); say.textContent = was; return out;
    }, { id, all: SAID[id](T, n), long: Object.values(T.asks ?? {}).map((a) => (typeof a === 'function' ? a('10') : a)), width }));
  }
  await page.setViewportSize(was); return bad;
};
