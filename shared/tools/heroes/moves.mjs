// Six more poses for the side-scrolling games, seen from the right: the second blow, the uppercut,
// the slam, the blow in the air, lying flat, and the hero's own trick. `draw.mjs --moves` draws them.
// To add a hero, give its `side` the poses of MOVES (see `lying` and `tucked` in lib.mjs) and list it in WITH_MOVES.
import { readFileSync } from 'node:fs';
import { inflateSync } from 'node:zlib';
import { G, R } from './lib.mjs';
import { HEROES } from './shapes.mjs';

export const MOVES = ['second', 'up', 'slam', 'air', 'down', 'trick'];
export const WITH_MOVES = ['kangaroo', 'gorilla', 'fox'];

/** Reads one of our own frames: 8 bits a channel, not interlaced. */
function pixels(file) {
  const b = readFileSync(file);
  const [w, h, type] = [b.readUInt32BE(16), b.readUInt32BE(20), b[25]];
  const parts = {};
  for (let i = 8; i < b.length; ) { const n = b.readUInt32BE(i); const k = b.toString('latin1', i + 4, i + 8); (parts[k] ??= []).push(b.subarray(i + 8, i + 8 + n)); i += n + 12; }
  const raw = inflateSync(Buffer.concat(parts.IDAT));
  const n = { 2: 3, 3: 1, 6: 4 }[type];
  if (!n || b[24] !== 8) throw new Error(`${file}: unexpected kind of PNG`);
  const out = Buffer.alloc(w * h * n);
  for (let y = 0; y < h; y++) for (let x = 0; x < w * n; x++) {
    const f = raw[y * (w * n + 1)];
    const a = x >= n ? out[y * w * n + x - n] : 0;
    const u = y ? out[(y - 1) * w * n + x] : 0;
    const c = x >= n && y ? out[(y - 1) * w * n + x - n] : 0;
    const p = a + u - c;
    const near = Math.abs(p - a) <= Math.abs(p - u) && Math.abs(p - a) <= Math.abs(p - c) ? a : Math.abs(p - u) <= Math.abs(p - c) ? u : c;
    out[y * w * n + x] = raw[y * (w * n + 1) + 1 + x] + [0, a, u, (a + u) >> 1, near][f];
  }
  return (x, y) => {
    const i = (y * w + x) * n;
    const [q, k] = type === 3 ? [parts.PLTE[0], out[i] * 3] : [out, i];
    if (type === 3 ? (parts.tRNS?.[0][out[i]] ?? 255) < 128 : type === 6 && out[i + 3] < 128) return null;
    return `#${[q[k], q[k + 1], q[k + 2]].map((v) => v.toString(16).padStart(2, '0')).join('')}`;
  };
}

// The honey badger exists only as pixels. Its body is taken from the frame of its blow, without the
// key, and the key is drawn anew wherever the pose wants it.
const OUTLINE = '#0b0f1a';
const DARK = '#25232d';
/** Its frame is read once and then cut into head, body, tail and, for the games that need no more, all of it. */
const PART = { head: (x, y) => y < 51 && !(y > 47 && x < 20), torso: (x, y) => y >= 49 && y < 61 && x >= 20, tail: (x, y) => y >= 51 && x < 21 };
const at0 = {};
export const badgerBody = (part) => (at0[part] ??= body(false, PART[part]));
function body(shut, part) {
  const at = pixels('shared/assets/player/right-hit.png');
  let s = '';
  for (let y = 0; y < 68; y++) for (let x = 0; x < 58; x++) {
    let c = at(x, y);
    if (part && !part(x, y)) continue;
    if (!c || (y >= 37 && x >= 40) || (y >= 48 && y <= 53 && x >= 36)) continue;
    // The arm and the stick lie across the chest, the outline comes back by itself.
    if (y >= 47 && y <= 53 && x >= 24 && ['#ff8f8a', '#c98f63', '#8a5a35', OUTLINE].includes(c)) { if (x > 34) continue; c = DARK; }
    if (c === OUTLINE) continue;
    if (shut && y >= 42 && y <= 45 && ['#ffb01f', '#17151c'].includes(c)) c = y === 44 ? '#ffb01f' : DARK;
    s += R(x * 10 - 40, y * 10 - 80, 10.2, 10.2, 0, c);
  }
  return s;
}
/** Set while a pose facing left is drawn: the letters are turned round, so that they can be read once all of it is mirrored. */
let back = false;
/** The key on its stick: held at `x`, `y`, turned by `r` from pointing straight up. */
const key = (x, y, r, k = 1) => G(`translate(${x},${y}) rotate(${r})`, R(-7, -130, 14, 160, 4, '#c98f63') + G(`translate(0,${-150 - 20 * k}) scale(${k})`, G('rotate(-90)', R(-60, -80, 120, 160, 12, '#7d7771') + R(-60, -80, 108, 160, 12, '#aaa39c') + R(-50, -70, 88, 140, 6, '#f6f3ee') +
  // DEL, read along the key.
  G(`translate(-6,0) rotate(90)${back ? ' scale(-1,1) translate(4,0)' : ''}`, ['M-52,-24 h16 q14,0 14,14 v20 q0,14 -14,14 h-16Z', 'M8,-24 h-24 v48 h24 M-16,0 h20', 'M22,-24 v48 h26'].map((d) => `<path d="${d}" fill="none" stroke="#e5484d" stroke-width="11"/>`).join('')))));
export const badgerKey = key;
/** Draws something with the letters of the key turned round, or not. */
export const turnLetters = (on, draw) => { back = on; const s = draw(); back = false; return s; };
const hand = (x, y) => R(x - 20, y - 15, 40, 30, 10, '#403c4c');
const BADGER = {
  second: () => G('translate(-20,0) rotate(6,220,560)', body() + key(330, 420, 48) + hand(330, 420)),
  up: () => G('translate(-10,0) rotate(-9,220,560)', body() + key(330, 360, 14, 1.1) + hand(330, 360)),
  slam: () => G('translate(-40,0) rotate(12,220,560)', body() + key(330, 440, 96, 1.15) + hand(330, 440)),
  air: () => G('translate(-20,-40) rotate(-14,240,420)', body() + key(330, 420, 128) + hand(330, 420)),
  down: () => G('translate(250,430) rotate(-90) translate(-210,-400)', body(true)) ,
  trick: () => G('translate(-60,0) rotate(8,220,560)', body() + key(320, 420, 78, 1.45) + hand(320, 420)),
};

/** Everybody else is mirrored by the games, but the badger's key has letters on it and gets its own left side. */
function badger(m) {
  const right = BADGER[m]();
  back = true;
  const left = G('translate(500,0) scale(-1,1)', BADGER[m]());
  back = false;
  return [['badger', `right-${m}`, right], ['badger', `left-${m}`, left]];
}

export function moves() {
  return [...MOVES.flatMap(badger), ...WITH_MOVES.flatMap((id) => MOVES.map((m) => [id, `right-${m}`, HEROES[id].side({ step: 0, move: m })]))].map(([id, name, drawn]) => {
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="580" height="680" viewBox="-40 -80 580 680">${drawn}</svg>`;
    return { id, name, svg, marks: [], colors: [...new Set(svg.match(/#[0-9a-f]{6}\b/g))] };
  });
}
