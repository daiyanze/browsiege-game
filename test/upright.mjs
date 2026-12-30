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
