// bun lobby/tools/seed.mjs BH2-…: makes the hall in a seed the one for all, in lobby/src/hall/layout.json. What is as plan.ts has it
// anyway is left out, so that what somebody adds to bays.json later still finds its place. `--show` only prints it.
import { writeFileSync } from 'node:fs';
import { ATRIUM, BASE, DECOR, PILLARS, PLACES, VACANT, arrange } from '../src/hall/plan.ts';
import { readLayout, readSeed } from '../src/hall/seed.ts';

const [text = '', show] = process.argv.slice(2).sort((a, b) => +a.startsWith('--') - +b.startsWith('--')), got = readSeed(text), layout = typeof got === 'string' ? readLayout(text) : got.layout;
if (!layout) { console.error(`no hall in it: ${got}`); process.exit(1); }
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b), round = (n) => Math.round(n * 10) / 10;
if (same(layout.house, BASE)) delete layout.house;
if (layout.house) arrange({ house: layout.house }); else arrange({});
for (const p of [...PLACES, ...VACANT]) if (layout.move?.[p.id] && same(layout.move[p.id].map((n) => n ?? 0), [round(p.x), round(p.z), p.turn])) delete layout.move[p.id];
if (same(layout.move?.fountain, [round(ATRIUM.x), round(ATRIUM.z)])) delete layout.move.fountain;
if (same(layout.decor, DECOR.map((p) => [p.kind, round(p.x), round(p.z), p.turn, p.k]))) delete layout.decor;
if (same(layout.pillars, PILLARS.map((p) => [round(p.x), round(p.z)]))) delete layout.pillars;
for (const k of ['carpet', 'light']) if (!layout[k]) delete layout[k];
for (const k of ['gone', 'more']) if (layout[k] && !layout[k].length) delete layout[k];
const out = `${JSON.stringify(layout)}\n`;
if (show) console.log(out); else { writeFileSync('lobby/src/hall/layout.json', out); console.log('lobby/src/hall/layout.json'); }
