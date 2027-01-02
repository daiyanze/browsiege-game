// What runs in the frame of a .js mod for the hall, with nothing of the page in it. It says what the mod brings, and calls its
// tools when the page asks. lobby/build.mjs puts all of this into lobby.js as a text.
import { enter } from '../../shared/engine/mods';
import { HALL } from './mods';

const door = enter<null>();
if (door) {
  const [mod] = door.load(HALL);
  // Functions cannot be sent, and nothing else of a mod may be one.
  door.say({ has: mod ? JSON.parse(JSON.stringify(mod)) : null });
  door.onTell = (asks) => {
    const { n, tool, hall } = asks as { n: number; tool: string; hall: never };
    const t = mod?.tools && Object.hasOwn(mod.tools, tool) ? mod.tools[tool] : null;
    const did = t && door.run(mod, `tools.${tool}.run`, () => JSON.parse(JSON.stringify(t.run(hall) ?? null)));
    door.say({ n, did: did ?? null });
  };
}
