// What the drawings of the heroes have in common: shapes, eyes, feet and teeth.
export const W = '#fffaf2', K = '#25232d', PINK = '#ff8f8a', RED = '#b3172f';
let uid = 0;
export const P = (d, f, x = '') => `<path d="${d}" fill="${f}" ${x}/>`;
export const S = (d, c, w) => `<path d="${d}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;
export const E = (x, y, rx, ry, f) => `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="${f}"/>`;
export const R = (x, y, w, h, r, f) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${f}"/>`;
export const G = (t, s) => `<g transform="${t}">${s}</g>`;
export const MIR = (s) => s + G('translate(500,0) scale(-1,1)', s);

export function eye(x, y, r, side, { iris, skin, lid = 0.3, slant = 0.45, dx = -side * 4 }) {
  const id = 'e' + ++uid;
  const t = y - r * 1.1 + lid * r * 2.1;
  const k = slant * r;
  const inner = x - side * r * 1.3;
  const outer = x + side * r * 1.3;
  return `<clipPath id="${id}"><ellipse cx="${x}" cy="${y}" rx="${r}" ry="${r * 1.06}"/></clipPath><g clip-path="url(#${id})">` +
    E(x, y, r + 1, r * 1.1, W) + E(x + dx, y + 3, r * 0.8, r * 0.88, iris) + E(x + dx * 1.3, y + 5, r * 0.45, r * 0.55, '#17151c') +
    P(`M${inner},${y - r * 1.7} L${outer},${y - r * 1.7} L${outer},${t - k} L${inner},${t + k}Z`, skin) + '</g>';
}
export const eyes = (l, r, y, rad, o) => eye(l, y, rad, -1, o) + eye(r, y, rad, 1, o);
export const foot = (x, c, up, claw = W) => G(`translate(${x},${up ? 522 : 540})`, E(0, 0, 44, 22, c) + (claw ? R(-28, 6, 12, 14, 3, claw) + R(-6, 8, 12, 14, 3, claw) + R(16, 6, 12, 14, 3, claw) : ''));
export const feet = (c, p, claw, l = 192, r = 308) => foot(l, c, p.step === 1, claw) + foot(r, c, p.step === 2, claw);
export const teeth = (x0, x1, y, h, n) => Array.from({ length: n }, (_, i) => {
  const w = (x1 - x0) / n;
  return P(`M${x0 + i * w},${y} h${w} L${x0 + (i + 0.5) * w},${y + h}Z`, W);
}).join('');
/** The upper body rises a little with every step. */
export const bob = (p, s) => G(`translate(0,${p.step ? -10 : 0})`, s);
/** Which way something hanging swings with a step. */
export const sway = (p, n) => (p.step === 1 ? n : p.step === 2 ? -n : 0);
/** Makes the whole figure smaller without lifting it off the ground. */
export const size = (k, s) => G(`translate(250,560) scale(${k}) translate(-250,-560)`, s);

/** A ragged outline, for whoever has fur that stands up. */
export function fuzz(cx, cy, rx, ry, n, d, f) {
  const at = (a, k) => `${(cx + Math.cos(a) * (rx + k)).toFixed(1)},${(cy + Math.sin(a) * (ry + k)).toFixed(1)}`;
  const st = (2 * Math.PI) / n;
  let s = '';
  for (let i = 0; i < n; i++) s += `${i ? 'L' : 'M'}${at(i * st, 0)} L${at((i + 0.6) * st, d)} `;
  return P(s + 'Z', f);
}

/** For the moves of moves.mjs: flat on the back, for `down`. */
export const lying = (p, s) => (p.move === 'down' ? G(`translate(236,396) scale(.88) rotate(-90) translate(-250,-310)`, s) : p.move === 'air' ? G('translate(0,-20) rotate(-8,250,400)', s) : p.move === 'slam' ? G('translate(-14,0) rotate(9,220,560)', s) : p.move === 'up' ? G('rotate(-6,230,560)', s) : p.move === 'trick' || p.move === 'second' ? G('translate(-24,0) rotate(5,220,560)', s) : s);
/** And with the feet pulled up, for `air`. */
export const tucked = (p, s) => (p.move === 'air' ? G('translate(-20,-34)', s) : s);
/** Arms and whatever they carry. The basketball game leaves them out: there the arms move on their own. */
export const held = (p, s) => (p.bare ? '' : s);
