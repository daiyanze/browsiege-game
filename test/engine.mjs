// The engine imports nothing from outside, no game imports from another, and the parts of the engine
// that need no page do what they say.
import { build } from 'esbuild';
import { readFileSync, readdirSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';

let failures = 0;
const check = (name, ok, extra = '') => { if (!ok) failures++; console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${extra === '' ? '' : `  ${extra}`}`); };
const files = (dir) => readdirSync(dir, { recursive: true }).filter((f) => f.endsWith('.ts')).map((f) => join(dir, f));
/** Every file outside of `dir`, engine aside, that something in `dir` imports. */
function outside(dir) {
  const out = [];
  for (const f of files(dir)) for (const [, m] of readFileSync(f, 'utf8').matchAll(/(?:from|import)\s*\(?\s*'(\.[^']*)'/g)) {
    const to = relative('.', join(dirname(f), m));
    if (!`${to}/`.startsWith(`${dir}/`) && (dir === 'src/engine' || !/^src\/(engine(\/index)?|content\/\w+)$/.test(to))) out.push(`${f}: ${m}`);
  }
  return out;
}
/** Games that stand on the engine alone. Each game that moves is added here and never taken out again. */
for (const dir of ['src/engine', 'src/samples/hop', 'src/brawl', 'src/combo', 'src/siege', 'src/closeall', 'src/content']) { const o = outside(dir); check(`${dir} stands on its own`, !o.length, o.join(' | ')); }

// Just enough of a page for the parts that ask for one.
let frames = [];
const store = new Map();
Object.assign(globalThis, {
  requestAnimationFrame: (f) => frames.push(f), cancelAnimationFrame: () => { frames = []; },
  matchMedia: () => ({ matches: false }),
  localStorage: { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => { if (k === 'full') throw new Error('full'); store.set(k, v); } },
});
const page = new EventTarget();
globalThis.addEventListener = page.addEventListener.bind(page);
const res = await build({ entryPoints: ['src/engine/index.ts'], bundle: true, format: 'esm', write: false });
globalThis.window = globalThis;
globalThis.innerWidth = globalThis.innerHeight = 100;
const { Loop, Keys, onPress, Bits, Camera, keep, keepText, kept, keptText } = await import('data:text/javascript;base64,' + Buffer.from(res.outputFiles[0].contents).toString('base64'));
{
  let n = 0;
  const loop = new Loop((dt) => loop.steps(dt, () => n++));
  const at = (t) => { const f = frames; frames = []; for (const g of f) g(t); };
  loop.start(); at(1000); at(1100);
  check('a tenth of a second is six steps', n === 5 || n === 6, String(n));
  at(9000);
  check('a page that was away does not leap', n <= 12, String(n));
  const had = n; loop.rest(); at(20000);
  check('nor after a pause', n === had);
  check('the rest lies between two steps', loop.between >= 0 && loop.between < 1);
}
{
  let on = true;
  const keys = new Keys({ KeyA: 'left', KeyD: 'right', ArrowRight: 'right' }, () => on);
  const press = (type, code) => page.dispatchEvent(Object.assign(new Event(type, { cancelable: true }), { code }));
  press('keydown', 'KeyA'); press('keyup', 'KeyA');
  check('a press between two steps counts once', keys.down('left') && (keys.flush(), !keys.down('left')));
  press('keydown', 'KeyA'); press('keydown', 'KeyD');
  check('the later of two sides counts', keys.axis('left', 'right') === 1);
  press('keyup', 'KeyD'); keys.flush();
  check('a held key is not pressed again', keys.down('left') && !keys.hit('left') && (press('keydown', 'ArrowRight'), press('keyup', 'ArrowRight'), keys.hit('right')) && (keys.flush(), !keys.hit('right')));
  check('and then the other again', keys.axis('left', 'right') === -1);
  keys.clear(); on = false; press('keydown', 'KeyD');
  check('no keys while the game is off', !keys.down('right'));
}
{
  let n = 0;
  onPress(() => n++);
  const press = (more) => page.dispatchEvent(Object.assign(new Event('keydown'), { code: 'KeyP', ...more }));
  press({}); press({ repeat: true }); press({ ctrlKey: true });
  check('a command runs once for each press, and not with the browser\'s own keys', n === 1);
}
{
  const bits = new Bits('#000');
  const seen = [];
  bits.act(0.2, (g, k) => seen.push(+k.toFixed(2)), 0.08);
  for (let i = 0; i < 8; i++) bits.draw({ save() {}, restore() {} }, 0.05);
  check('a drawing begins after its wait and ends in time', seen.join() === '0.1,0.35,0.6,0.85', seen.join());
}
{
  store.set('bad', '{'); store.set('odd', '7'); keep('full', { b: 2 }); keep('fine', { a: 1 });
  check('what is kept, broken or refused does no harm', kept('fine').a === 1 && [kept('bad'), kept('odd'), kept('none')].every((v) => !Object.keys(v).length));
  check('what the browser refuses is remembered until the page closes', kept('full').b === 2 && keptText('none') === '' && (keepText('full', 'abc'), keptText('full') === 'abc'));
}
{
  const cam = new Camera(1000, 500); cam.scale = 2;
  cam.x = 5000; cam.y = -9; cam.frame(400, 800);
  check('the camera stays in the world', cam.x === 800 && cam.y === 250 && cam.ox === -1200);
  cam.shake(10); cam.shake(3); const strong = Math.abs(cam.off(1)[0]) > 8; cam.settle(1);
  check('a shake fades', strong && cam.off(1)[0] === 0);
}
console.log(failures ? `${failures} failed` : 'all passed');
process.exit(failures ? 1 : 0);
