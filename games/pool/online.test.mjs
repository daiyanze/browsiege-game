export const picks = ['badger', 'fox'];
export const opts = { kind: 'nine', race: 1, level: 0 };
/** Everything lies on the table. Only the dice of the next rack are nobody's business. */
export const secrets = (_, me, v) => (v.s.rng ? ['dice'] : []);
export const ends = true;
export async function play(a, b, check, page) {
  for (const g of [a, b]) await g.waitForFunction(() => pool.match && pool.mode === 'play', null, { timeout: 20000 });
  const lie = (g) => g.evaluate(() => pool.match.s.balls.map((x) => [x.id, x.on, x.x, x.y].join()).join(' '));
  check('pool: the same table on both', await lie(a) === await lie(b));
  check("pool: they see each other's names", await a.evaluate(() => document.querySelector('#p1').textContent.includes('Bo')) && await b.evaluate(() => document.querySelector('#p1').textContent.includes('Ada')));
  let shots = 0;
  const both = new Set();
  for (let n = 0; n < 4; n++) {
    let who = null;
    for (let i = 0; i < 160 && !who; i++) { for (const [k, g] of [a, b].entries()) { if (await g.evaluate(() => { const c = [...document.querySelectorAll('#ask:not([hidden]) button')]; if (c.length) { c[0].click(); return false; } return pool.mine; })) { who = g; both.add(k); } } if (!who) await page.waitForTimeout(100); }
    if (!who) break;
    if (!n) {
      await who.evaluate(() => { pool.aim.side = 0.5; });
      await page.waitForTimeout(400);
      check('pool: the other one sees where somebody aims', await (who === a ? b : a).evaluate(() => Math.abs(pool.aim.side - 0.5) < 0.01));
    }
    const was = await b.evaluate(() => pool.match.s.shots);
    await who.evaluate(() => pool.strike(0.9));
    for (const g of [a, b]) await g.waitForFunction((n) => pool.match.s.shots > n && pool.step !== 'roll' && pool.step !== 'stroke' && pool.step !== 'show', was, { timeout: 60000 });
    shots++;
    if (await lie(a) !== await lie(b)) { check('pool: the balls lie in the same places after a shot', false); return; }
  }
  check('pool: the balls lie in the same places after every shot', shots === 4, `${shots} shots, by ${both.size}`);
}
