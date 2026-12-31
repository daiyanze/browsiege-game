// Looks at a mod, and lets the players that think play it. Says what is wrong with it, or how hard it is.
// bun games/siege/tools/mod.mjs <file> [level, by its id]
// It runs the mod's code right here, without the frame that the game puts around it: only for mods that you know.
import { build } from 'esbuild';
import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

const res = await build({ stdin: { contents: "export * from './games/siege/src/mods';export * from './games/siege/src/sim';export * from './games/siege/src/bots';export * from './games/siege/src/data'", resolveDir: '.', loader: 'ts' }, bundle: true, format: 'iife', globalName: 'siege', write: false });
/** A fresh copy of the game for every mod, for its numbers get overwritten. */
export const fresh = new Function(`${res.outputFiles[0].text};return siege`);

/** How it goes: `faults` if it is wrong, else a line for every level and style. */
export function look(file, only) {
  const { SIEGE, apply, ModRules, Sim, Bot, STYLES, HZ, LEVELS } = fresh();
  const text = readFileSync(file, 'utf8'), found = [];
  if (file.endsWith('.json')) found.push(JSON.parse(text)); else new Function('Siege', text)({ mod: (m) => found.push(m) });
  if (found.length !== 1) return { faults: [{ at: '', text: 'Siege.mod() has to be called once' }], rounds: [] };
  const [mod] = found, faults = SIEGE.check(mod);
  if (faults.length) return { faults, rounds: [] };
  const names = new Proxy({}, { get: (o, k) => (o[k] ??= ['', '']) });
  apply(mod, { animals: names, foes: {}, levels: {}, tips: {} }, 'en');
  const rounds = [], own = Object.keys(mod.levels ?? {});
  for (const map of LEVELS.filter((l) => (only ? l.id === only : own.length ? own.includes(l.id) : true))) for (const [style, how] of Object.entries(STYLES)) {
    const sim = new Sim(map), bot = new Bot(how), rules = new ModRules(mod, (at, fn) => fn(), () => {}, 'en');
    while (sim.s.phase === 'build' || sim.s.phase === 'wave') {
      if (sim.s.phase === 'build' || sim.s.tick % 90 === 0) while (!bot.act(sim));
      if (sim.s.phase === 'build') { sim.events = []; sim.call(); rules.heard(sim); }
      sim.step();
      rules.heard(sim);
      if (sim.s.tick > 3600 * HZ) break;
    }
    rounds.push({ level: map.id, style, won: sim.s.phase === 'won', wave: sim.s.wave, of: map.waves.length, lives: sim.s.lives, secs: Math.round(sim.s.tick / HZ) });
  }
  return { faults, rounds };
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  if (!process.argv[2]) { console.log('bun games/siege/tools/mod.mjs <file> [level]'); process.exit(2); }
  const { faults, rounds } = look(process.argv[2], process.argv[3]);
  for (const f of faults) console.log(`${f.at || 'the mod'} ${f.text}`);
  for (const r of rounds) console.log(`${r.level.padEnd(9)} ${r.style.padEnd(5)} ${r.won ? 'won ' : 'lost'} wave ${r.wave}/${r.of}, lives ${r.lives}, ${r.secs} s`);
  process.exit(faults.length ? 1 : 0);
}
