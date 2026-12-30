// The blows of the thirty who came later to "End Task". Their bodies are those of the side views in shapes.mjs,
// taken apart into tail, body and head, so that they stay the same animals; arms and legs end where a pose says.
// fight.mjs explains the poses. What is new here:
//   w        the tool in both hands: x, y, turned by r from pointing up
//   pr       what it throws, in its hand: x, y, turned, larger
//   wag      how far the tail turns; open: the mouth is open; ball: only what is left when it curls up
//   sx, sy   makes it wider and higher from the ground
// Which pictures are drawn is what the moves in games/fighter/src/kits.ts ask for.
import { E, G, K, P, R, RED, S, W } from './lib.mjs';
import { common, limb, steps, svg } from './fight.mjs';
import { HEROES } from './shapes.mjs';

// ---- taking a drawing apart ------------------------------------------------------------------------------------
function split(s) {
  const out = [];
  for (let i = s.indexOf('<'); i >= 0; i = s.indexOf('<', i)) {
    let depth = 0, j = i;
    do { const k = s.indexOf('<', j), e = s.indexOf('>', k); if (s[k + 1] === '/') depth--; else if (s[e - 1] !== '/') depth++; j = e + 1; } while (depth);
    out.push(s.slice(i, j)); i = j;
  }
  return out;
}
/** Groups that only move all of it are opened. */
const OPEN = /^<g transform="(|translate\(0,-?\d+\)|translate\(250,560\) scale\([\d.]+\) translate\(-250,-560\)|rotate\(0,[\d,]+\))">/;
const flat = (s) => split(s).flatMap((e) => { const m = e.match(OPEN); return m ? flat(e.slice(m[0].length, -4)) : [e]; });
const parts = (id, act) => flat(HEROES[id].side({ step: 0, act }));
/** '0-3,7' */
const list = (t) => String(t).split(',').filter(Boolean).flatMap((r) => { const [a, b = a] = r.split('-').map(Number); return Array.from({ length: b - a + 1 }, (_, i) => a + i); });
const inside = (g) => g.slice(g.indexOf('>') + 1, -4);

// ---- hands, feet and wings -----------------------------------------------------------------------------------------
const paw = (c, claw = W) => (far, dark) => E(8, 4, 44, 21, far ? dark : c) + (claw ? R(18, 5, 11, 13, 3, claw) + R(35, 5, 10, 13, 3, claw) : '');
const hoof = () => () => R(-32, -20, 66, 40, 9, K);
const claws = (c) => (far, dark) => S('M-26,16 L4,4 L34,16 M4,4 L4,18', far ? dark : c, 15);
const hand = (c, r = 29) => (far, dark) => E(0, 0, r, r * 0.92, far ? dark : c);
/** A wing instead of an arm: feathers hang from it. */
const feathers = (c, tip = c) => (a, b, far, dark) => { const [x, y] = [b[0] - a[0], b[1] - a[1]], d = Math.hypot(x, y) || 1, n = [-y / d, x / d], q = (u, v) => `${(a[0] + x * u + n[0] * v).toFixed(1)},${(a[1] + y * u + n[1] * v).toFixed(1)}`; return P(`M${q(-0.1, -26)} Q${q(0.6, -52)} ${q(1.12, -12)} L${q(1.02, 26)} L${q(0.86, 24)} L${q(0.8, 58)} L${q(0.6, 46)} L${q(0.5, 76)} L${q(0.3, 54)} Q${q(0, 60)} ${q(-0.1, -26)}Z`, far ? dark : c) + (tip === c || far ? '' : P(`M${q(0.86, -32)} Q${q(1, -26)} ${q(1.12, -12)} L${q(1.02, 26)} L${q(0.86, 24)}Z`, tip)); };
/** The skin of a bat. */
const skin = (c, edge) => (a, b, far, dark) => { const [x, y] = [b[0] - a[0], b[1] - a[1]], d = Math.hypot(x, y) || 1; let n = [-y / d, x / d]; if (n[1] < -0.2) n = [-n[0], -n[1]]; const q = (u, v) => `${(a[0] + x * u + n[0] * v).toFixed(1)},${(a[1] + y * u + n[1] * v).toFixed(1)}`; return P(`M${q(0, -16)} Q${q(0.6, -60)} ${q(1.1, 0)} L${q(1.06, 118)} Q${q(0.86, 74)} ${q(0.72, 138)} Q${q(0.52, 84)} ${q(0.34, 120)} Q${q(0.2, 70)} ${q(-0.1, 60)}Z`, far ? dark : c) + S(`M${q(0, -10)} Q${q(0.6, -52)} ${q(1.1, 0)} M${q(0.62, -36)} L${q(0.72, 120)}`, edge, 11); };

// ---- who they are --------------------------------------------------------------------------------------------------
const rad = Math.PI / 180;
/** How a tool lies in the hand: moved, then turned with it. */
const tool = (drawn, dx, dy, turn = 0, k = 1) => (x, y, r) => G(`translate(${x},${y}) rotate(${r})`, G(`translate(${dx},${dy}) rotate(${turn}) scale(${k})`, drawn));
const last = (id, n, act = false) => inside(parts(id, act)[n]);
const D = { hip: [244, 500], neck: [250, 390], shoulder: [262, 440], farShoulder: [296, 438], middle: [250, 390], feet: [208, 292], thick: 46, wrist: 38, size: 0.84, flat: 40 };

const coin = E(0, 0, 74, 74, '#b87c00') + E(0, 0, 58, 58, '#ffc91f') + S('M0,-34 V34', '#b87c00', 19);
const drop = (c, l) => P('M-10,-70 Q70,10 44,50 Q0,92 -48,48 Q-72,4 -10,-70Z', c) + E(-18, 26, 13, 18, l);
const puddle = (c, l) => P('M-150,40 Q-140,-6 -80,0 Q-60,-34 0,-24 Q60,-40 84,0 Q150,-4 150,40Z', c) + E(-40, 6, 40, 8, l) + E(60, 14, 22, 6, l);
const heart = (k = 1) => G(`scale(${2.2 * k})`, P('M0,34 Q-46,4 -36,-20 Q-24,-42 0,-18 Q24,-42 36,-20 Q46,4 0,34Z', '#ff3b5c') + E(-16, -14, 7, 6, '#ffb3c0'));
const waves = (c, l) => S('M-50,-60 Q0,0 -50,60', c, 26) + S('M-2,-90 Q66,0 -2,90', c, 28) + S('M48,-116 Q128,0 48,116', l, 28);
const web = S('M0,-100 V100 M-96,-40 L96,40 M-96,40 L96,-40', '#fffaf2', 12) + S('M0,-84 L80,-34 L80,34 L0,84 L-80,34 L-80,-34Z M0,-46 L44,-18 L44,18 L0,46 L-44,18 L-44,-18Z', '#d8d2ec', 11);
const log = R(-90, -50, 170, 100, 40, '#8a5a2b') + E(70, 0, 34, 50, '#dda26b') + E(70, 0, 20, 31, '#b9783f') + E(70, 0, 8, 12, '#dda26b') + S('M-60,-20 H10 M-44,18 H-4', '#5f331b', 10);
const orange = E(0, 0, 66, 62, '#ffb52e') + E(-20, -20, 18, 12, '#ffe2a0') + P('M0,-56 q30,-32 62,-8 q-26,30 -62,8Z', '#4f9a3c');
const note = R(-92, -58, 184, 116, 24, '#2b2440') + P('M-50,40 h60 l-54,58Z', '#2b2440') + S('M-36,-24 L-62,0 L-36,24 M36,-24 L62,0 L36,24 M12,-30 L-12,30', '#6fe08a', 15);
const say = R(-92, -58, 184, 116, 24, '#6a4df5') + P('M-50,44 h50 l-60,48Z', '#6a4df5') + S('M-56,-20 H50 M26,-42 L52,-20 L26,2 M56,22 H-50 M-26,2 L-52,22 L-26,44', W, 15);
const feather = (c) => P('M-110,0 Q-40,-50 80,-34 Q120,0 80,34 Q-40,50 -110,0Z', c) + E(64, 0, 28, 24, W) + E(68, 0, 15, 14, '#1b3a8f') + S('M-104,0 H30', '#fff0c8', 9);
const spike = P('M-70,-22 L90,0 L-70,22Z', '#0b7d78') + P('M-70,-22 L-30,-16 L-30,16 L-70,22Z', '#ff9a3d');
const trash = P('M-60,-30 L-20,-64 L30,-50 L66,-10 L44,50 L-10,62 L-58,36Z', '#eef0f6') + S('M-30,-24 L4,-4 L-10,30 M22,-30 L30,10', '#aab3c5', 11);
const wave = P('M-150,110 Q-150,-60 -10,-100 Q110,-110 130,-10 Q80,-50 40,-10 Q20,60 120,110Z', '#4fb8f5') + P('M-10,-100 Q110,-110 130,-10 Q80,-50 40,-10 Q24,-60 -30,-84Z', '#e9f4fb') + S('M-96,90 Q-90,-10 -20,-50', '#a9dcfb', 14);
const wall = Array.from({ length: 5 }, (_, r) => [0, 1].map((i) => R(-76 + i * 78 - (r % 2) * 30, -130 + r * 52, 72, 46, 5, r % 2 ? '#e2603a' : '#c94c2a')).join('')).join('');
const bolt = P('M10,-110 L-60,14 L-6,14 L-30,110 L66,-24 L10,-24Z', '#ffe14a') + P('M4,-70 L-36,2 L16,2Z', '#fffaf2');
const chick = E(-14, 26, 70, 44, '#ffd21f') + E(22, -26, 44, 42, '#ffd21f') + P('M56,-34 L104,-22 L56,-8Z', '#ff7a1f') + E(34, -36, 9, 11, '#17151c') + P('M-50,14 Q-10,-6 10,20 Q-10,52 -46,40Z', '#e09c00');
const seed = P('M-60,0 Q-20,-40 60,0 Q-20,40 -60,0Z', '#5a2f16') + S('M-30,0 H34', '#ffd9a0', 9);
const tab = (c) => R(-72, -56, 144, 112, 12, c) + R(-60, -26, 120, 70, 6, W) + S('M-38,-4 H30 M-38,18 H4', '#c7cce3', 11);
const lens = `<circle cx="0" cy="0" r="86" fill="#fff3c0"/><circle cx="0" cy="0" r="86" fill="none" stroke="#ffb01f" stroke-width="22"/>` + S('M-34,-34 L-10,-10 M34,-34 L10,-10 M0,46 V14', '#ffb01f', 12);
const honey = drop('#ffb01f', '#ffe9a0'), ink = drop('#3a2350', '#7a5a9a');

/** What of the side view is what, and what the limbs look like. */
const WHO = {
  croc: { size: 0.86, flat: -10, tail: '0-1', torso: '4-6', head: '7-21', wide: '7-8', leg: '#1f7f36', arm: '#1f7f36', dark: '#17662a', foot: paw('#1f7f36'), hand: hand('#1f7f36'), tool: tool(last('croc', 23), 0, -40), neck: [200, 390] },
  raccoon: { flat: 10, tail: '0,3', torso: '4-5', head: '6-14', leg: '#565f78', arm: '#565f78', dark: '#3f475c', foot: paw('#565f78'), hand: hand('#565f78'), prop: trash },
  goat: { tail: '2', torso: '3', head: '6-17', leg: '#cdb189', arm: '#cdb189', dark: '#b0936a', foot: hoof(), hand: hoof(), neck: [240, 390] },
  puffer: { size: 0.8, tail: '2', torso: '3-36', wide: '3-36', head: '', leg: '#ff9a3d', arm: '#ff9a3d', dark: '#d9701a', foot: paw('#ff9a3d', null), hand: () => '', hip: [250, 470], middle: [250, 306], thick: 30, limbs: () => '', prop: spike, flat: 90 },
  octopus: { size: 0.86, torso: '8-19', head: '', leg: '#f0527a', arm: '#c22f5b', dark: '#a02048', foot: hand('#f0527a', 24), hand: hand('#ffb0c0', 24), hip: [226, 412], shoulder: [180, 390], farShoulder: [340, 390], middle: [250, 270], feet: [180, 330], thick: 46, wrist: 42, prop: ink, more: true, flat: 60 },
  bat: { tail: '', torso: '5-6', head: '7-19', leg: '#4a2a86', arm: '#4a2a86', dark: '#38206a', foot: paw('#4a2a86'), hand: () => '', limbs: skin('#4a2a86', '#7146b8'), hip: [240, 480], feet: [214, 280], thick: 20, floor: 486, neck: [250, 370], shoulder: [220, 390], farShoulder: [280, 390], prop: waves('#22e0d0', '#c9fff8') },
  flamingo: { tail: '2', torso: '3,5-6', head: '4,7-13', leg: '#d93079', arm: '#ffa6cb', dark: '#b02462', foot: claws('#d93079'), hand: () => '', limbs: feathers('#ffa6cb'), hip: [220, 400], neck: [306, 316], shoulder: [190, 330], farShoulder: [240, 330], thick: 19, feet: [214, 250], middle: [250, 300], prop: heart(), flat: 40 },
  snail: { torso: '3-5', head: '1-2,6-11', wide: '1-2,6-12', leg: '#ffd36b', arm: '#ffd36b', dark: '#e09a2b', foot: () => '', hand: () => '', limbs: () => '', nolegs: true, hip: [200, 540], neck: [390, 440], middle: [184, 330], prop: puddle('#a5dc3c', '#e6ffb0'), ball: '5', flat: 60 },
  beaver: { size: 0.86, flat: 6, tail: '0', torso: '3', head: '4-12', leg: '#5f331b', arm: '#5f331b', dark: '#432312', foot: paw('#5f331b'), hand: hand('#5f331b'), tool: tool(last('beaver', 13), 0, -110, -90, 0.86), prop: log },
  opossum: { flat: 4, tail: '0', torso: '4-5', head: '6-14', leg: '#aaa3c4', arm: '#aaa3c4', dark: '#7e7699', foot: paw('#ff9fb0', null), hand: hand('#ff9fb0', 27), tool: tool(last('opossum', 1) + S('M0,-34 V4 M0,28 V29', W, 20), 0, -190), thick: 34, wrist: 32 },
  capybara: { torso: '2', head: '3-14', leg: '#8c552a', arm: '#8c552a', dark: '#6e4120', foot: paw('#8c552a', null), hand: hand('#8c552a', 27), hip: [220, 510], prop: orange, feet: [180, 290] },
  hamster: { torso: '2-4', head: '5-17', leg: '#ff8f8a', arm: '#ffad33', dark: '#e08412', foot: paw('#ff8f8a', null), hand: hand('#ff8f8a', 27), thick: 32, wrist: 32, prop: seed },
  sloth: { size: 0.82, torso: '7-8', head: '5-6,10-17', leg: '#66763f', arm: '#8ea05f', dark: '#5a6a36', foot: paw('#66763f'), hand: (far) => E(0, 0, 31, 28, '#66763f') + S('M20,-14 h32 M24,4 h34 M20,20 h30', far ? '#d8d2c4' : W, 11), thick: 46, wrist: 46, prop: bolt },
  rooster: { size: 0.86, tail: '0', torso: '3,12-15', head: '4-10', leg: '#ffb01f', arm: '#d8cbbd', dark: '#b3a596', foot: claws('#ffb01f'), hand: () => '', limbs: feathers('#d8cbbd', '#fff6ea'), hip: [240, 490], neck: [262, 350], shoulder: [220, 400], farShoulder: [280, 400], thick: 17, prop: waves('#ffb01f', '#fff3c0'), flat: 30 },
  elephant: { size: 0.82, tail: '0', torso: '9', head: '10,16-18', leg: '#6690c8', arm: '#93b7e6', dark: '#5079b0', foot: (far) => R(-46, -30, 96, 50, 20, far ? '#5079b0' : '#6690c8') + R(8, 2, 18, 17, 5, W) + R(30, 2, 16, 17, 5, W), hand: (far) => R(-38, -34, 78, 70, 26, far ? '#5079b0' : '#6690c8'), thick: 88, wrist: 66, hip: [220, 470], shoulder: [230, 420], farShoulder: [310, 410], feet: [186, 304], neck: [270, 350], trunk: true, prop: drop('#6fd3ff', '#e9f4fb'), flat: 70 },
  chameleon: { size: 0.86, flat: 0, tail: '0-1', torso: '6-9', head: '10-16', wide: '10-16', leg: '#7f9c0d', arm: '#7f9c0d', dark: '#667f08', foot: paw('#7f9c0d', null), hand: hand('#7f9c0d', 27), hip: [240, 470], neck: [270, 330], thick: 40, wrist: 34, shoulder: [262, 420] },
  crab: { torso: '0-1,8-19', head: '', leg: '#b8240f', arm: '#b8240f', dark: '#8f1808', foot: () => '', nolegs: true, hand: (far) => G('rotate(90) scale(.92)', inside(parts('crab', false)[4]) + R(-46, -30, 92, 80, 14, '#39415c')), hip: [250, 460], shoulder: [130, 390], farShoulder: [370, 390], middle: [250, 400], thick: 40, wrist: 42, feet: [200, 300], still: { nh: [40, 200, -30, -100], fh: [470, 210, 30, -80] }, flat: 90 },
  shark: { size: 0.86, tail: '7', torso: '8-18', wide: '5-15', head: '', leg: '#1d4c7a', arm: '#1d4c7a', dark: '#153a5e', foot: paw('#1d4c7a', null), hand: () => '', limbs: (a, b, far, dark) => { const [x, y] = [b[0] - a[0], b[1] - a[1]], d = Math.hypot(x, y) || 1, n = [-y / d, x / d], q = (u, v) => `${(a[0] + x * u + n[0] * v).toFixed(1)},${(a[1] + y * u + n[1] * v).toFixed(1)}`; return P(`M${q(0, -34)} Q${q(0.7, -40)} ${q(1.1, 0)} Q${q(0.6, 30)} ${q(0, 40)}Z`, far ? dark : '#1d4c7a'); }, hip: [240, 500], shoulder: [230, 390], farShoulder: [330, 390], middle: [250, 300], thick: 34, prop: wave, flat: 80 },
  bee: { size: 0.88, tail: '2', torso: '0-1', head: '3-12', wide: '2-13', leg: '#25232d', arm: '#25232d', dark: '#25232d', foot: hand('#25232d', 17), hand: hand('#25232d', 17), hip: [240, 400], neck: [260, 290], shoulder: [280, 330], farShoulder: [310, 330], thick: 17, wrist: 19, floor: 500, feet: [214, 262], middle: [250, 300], prop: honey, pivot: [250, 330] },
  panda: { size: 0.86, torso: '2-3', head: '4-13', wide: '4-16', leg: '#33313f', arm: '#33313f', dark: '#25232d', foot: paw('#33313f'), hand: hand('#5a566e'), tool: tool(last('panda', 14), 0, -70, -90, 0.8) },
  turtle: { size: 0.82, tail: '', torso: '0,3-4', head: '5', wide: '5', leg: '#55782a', arm: '#55782a', dark: '#40601c', foot: paw('#55782a', null), hand: hand('#55782a', 32), hip: [220, 500], neck: [310, 400], shoulder: [280, 450], farShoulder: [330, 440], feet: [170, 300], prop: wall, ball: '3', middle: [240, 330], flat: 60 },
  frog: { size: 0.82, torso: '3-4', head: '5-15', wide: '5-16', leg: '#1b3fae', arm: '#1b3fae', dark: '#142f86', foot: (far) => R(-50, -16, 126, 34, 16, far ? '#d98f0c' : '#ffb01f'), hand: hand('#ffb01f'), tool: tool(last('frog', 16), 0, -50, -90, 0.95), thick: 54 },
  owl: { torso: '6-7', head: '8-13', leg: '#ffb01f', arm: '#5f3c2d', dark: '#472b1f', foot: claws('#ffb01f'), hand: () => '', limbs: feathers('#5f3c2d'), tool: tool(last('owl', 14), 0, -150, 180, 0.9), hip: [240, 490], neck: [250, 360], shoulder: [220, 390], farShoulder: [290, 390], thick: 20, prop: lens },
  peacock: { size: 0.74, tail: '0', torso: '3-4', head: '5-10', wide: '5-11', leg: '#e8952a', arm: '#125a92', dark: '#0d4570', foot: claws('#e8952a'), hand: () => '', limbs: feathers('#125a92'), hip: [246, 480], neck: [262, 320], shoulder: [230, 380], farShoulder: [280, 380], thick: 17, prop: feather('#ff5a5a'), pivot: [240, 420], flat: 40 },
  spider: { torso: '0-12', head: '', wide: '0-2,6-15', leg: '#2f2650', arm: '#2f2650', dark: '#221b3c', foot: () => '', nolegs: true, hand: hand('#ff4fa0', 15), hip: [250, 440], shoulder: [344, 410], farShoulder: [366, 350], middle: [250, 340], thick: 28, wrist: 28, prop: web, still: { nh: [440, 420, -90], fh: [480, 330, -90] }, flat: 90 },
  duck: { torso: '1-2', head: '4-9', wide: '4-10', leg: '#e09c00', arm: '#e09c00', dark: '#b87f00', foot: () => '', nolegs: true, hand: () => '', limbs: feathers('#e09c00'), hip: [230, 540], neck: [270, 350], shoulder: [170, 440], farShoulder: [320, 430], prop: note, flat: 24 },
  llama: { tail: '1', torso: '6-7', head: '8-16', wide: '8-18', leg: '#b98d72', arm: '#b98d72', dark: '#94694f', foot: hoof(), hand: hoof(), thick: 50, hip: [210, 480], neck: [280, 390], shoulder: [280, 440], farShoulder: [320, 436], middle: [250, 360], prop: say },
  pig: { tail: '0', torso: '5-6', head: '7-18', wide: '7-20', leg: '#dd6284', arm: '#dd6284', dark: '#b84a6a', foot: hoof(), hand: hand('#dd6284', 32), tool: tool(last('pig', 19), 0, -90, -90, 0.95), hip: [220, 470], feet: [186, 304], thick: 62, prop: coin },
  lion: { size: 0.8, tail: '0', torso: '5-6', head: '1-2,7-18', wide: '1-2,7-18', leg: '#d07f1c', arm: '#ffc65c', dark: '#a8620f', foot: paw('#d07f1c'), hand: (far) => E(0, 0, 34, 31, far ? '#a8620f' : '#d07f1c') + (far ? '' : S('M18,-14 h22 M22,2 h22 M18,16 h20', W, 8)), wrist: 42 },
};
const FANS = ['#ff5a5a', '#ff9a2f', '#ffd23f', '#6cc94a', '#28c3a2', '#7a6bff', '#ff6fb5'];

const RIGS = {};
for (const [id, who] of Object.entries(WHO)) {
  const shut = parts(id, false), wide = parts(id, true), r = { ...D, ...who };
  const take = (all, t) => list(t ?? '').map((i) => all[i] ?? '').join('');
  const rest = { tail: take(shut, r.tail), torso: take(shut, r.torso), head: take(shut, r.head) };
  // Where the open mouth belongs to: the head, or the body of those who are all head.
  const open = who.wide ? (r.head ? { head: take(wide, r.wide) } : { torso: take(wide, r.wide) }) : id === 'hamster' || id === 'raccoon' ? {} : r.head ? { head: take(wide, r.head) } : {};
  if (['goat', 'rooster', 'flamingo', 'capybara'].includes(id)) delete open.head;
  if (id === 'rooster') open.head = take(wide, '4-11');
  RIGS[id] = { ...r, id, ...rest, ...Object.fromEntries(Object.entries(open).map(([k, v]) => [`${k}Open`, v])), ball: who.ball ? take(shut, who.ball) : '' };
}

const about = ([x, y], deg, [cx, cy]) => { const [c, s] = [Math.cos(deg * rad), Math.sin(deg * rad)]; return [cx + (x - cx) * c - (y - cy) * s, cy + (x - cx) * s + (y - cy) * c]; };
const at = (q, s) => G(`translate(${q[0]},${q[1]}) rotate(${q[3] ?? 0})`, s);
/** The trunk of the elephant, along a path of its own. */
const trunk = (path) => S(path, '#6690c8', 82) + S(path, '#93b7e6', 60);
function put(r, p) {
  const [dx, dy] = p.at ?? [0, 0], low = r.floor ?? 540;
  const on = (q) => { const [x, y] = about(q, p.b ?? 0, r.hip); return [x + dx, y + dy]; };
  const body = (s) => G(`translate(${dx},${dy}) rotate(${p.b ?? 0},${r.hip})`, s);
  if (p.ball && r.ball) { const s = G(`translate(${dx},${dy}) rotate(${p.whole ?? 0},${r.middle})`, r.ball); return G(`translate(250,560) scale(${r.size}) translate(-250,-560)`, s); }
  const foot = (q, far) => (r.nolegs ? '' : limb(on(far ? [r.hip[0] + 34, r.hip[1]] : r.hip), q, p.knee ?? -24, far ? r.dark : r.leg, r.thick) + G(`translate(${q[0]},${q[1]}) rotate(${q[2] ?? 0})`, r.foot(far, r.dark)));
  const arm = (q, far) => { if (!q) return ''; const from = on(far ? r.farShoulder : r.shoulder); return (r.limbs ? r.limbs(from, q, far, r.dark) : limb(from, q, q[2] ?? 26, far ? r.dark : r.arm, r.wrist)) + (r.limbs ? '' : at(q, r.hand(far, r.dark))); };
  let { nh, fh } = p, held = '';
  if (p.w && r.tool) {
    const [x, y, t] = p.w; nh = [x, y, 22]; fh = p.fh ?? [x + Math.sin(t * rad) * 34, y - Math.cos(t * rad) * 34, 16]; held = r.tool(x, y, t);
  } else if (p.w) { const [x, y, t] = p.w; nh = [x + Math.sin(t * rad) * 60, y - Math.cos(t * rad) * 60, 22]; fh ??= [x + 30, y + 40, 20]; } else if (r.still && !nh) ({ nh, fh } = r.still);
  const nf = p.nf ?? [r.feet[0] + dx * 0.4, low], ff = p.ff ?? [r.feet[1] + dx * 0.4, low];
  // Those who fly pull their feet up with them.
  const lift = (q) => (r.floor && q[1] > r.floor ? [q[0], r.floor, q[2]] : q);
  const more = r.more ? [[nf, -70, 30], [ff, 70, -30]].map(([q, x, b]) => limb(on([r.hip[0] + 40 + x * 0.6, r.hip[1] - 14]), [q[0] + x, Math.min(540, q[1])], b, '#c22f5b', 40)).join('') : '';
  const pivot = r.pivot ?? [r.hip[0] - 40, r.hip[1] - 10];
  const s = (p.back ?? '') + arm(fh, true) + body(G(`rotate(${p.wag ?? 0},${pivot})`, p.fan ? '' : r.tail) + (p.fan ? FANS.map((c, i) => G(`translate(240,400) rotate(${(i - 3) * p.fan + (p.wag ?? 0)}) scale(${p.fanK ?? 1})`, P('M-22,0 Q-76,-230 -58,-318 Q-44,-376 0,-378 Q44,-376 58,-318 Q76,-230 22,0Z', c) + E(0, -314, 34, 40, W) + E(0, -308, 21, 26, '#1b3a8f'))).join('') : '')) + more +
    foot(lift(ff), true) + foot(lift(nf), false) +
    body((p.open && r.torsoOpen) || r.torso) + body(G(`rotate(${p.h ?? 0},${r.neck})`, ((p.open && r.headOpen) || r.head) + (r.trunk ? trunk(p.trunk ?? 'M390,270 Q400,420 440,400 Q476,380 460,300') : ''))) +
    held + arm(nh, false) + (p.pr && r.prop ? G(`translate(${p.pr[0]},${p.pr[1]}) rotate(${p.pr[2] ?? 0}) scale(${p.pr[3] ?? 0.8})`, r.prop) : '') + (p.front ?? '');
  const all = p.whole ? G(`translate(${p.shift ?? '0,0'}) rotate(${p.whole},${r.middle})`, s) : s;
  return G(`translate(250,560) scale(${r.size * (p.low ? 1.06 : 1) * (p.sx ?? 1)},${r.size * (p.low ?? 1) * (p.sy ?? 1)}) translate(-250,-560)`, p.flip ? G('translate(480,0) scale(-1,1)', all) : all);
}

// ---- poses that suit most of them --------------------------------------------------------------------------------------
const LIB = {
  jab0: { b: -6, at: [-14, 0], h: 4, nh: [300, 440, 40], fh: [360, 420, 40] },
  jab1: { b: 12, at: [34, 0], h: -8, nh: [570, 390, 0], fh: [330, 440, 40], nf: [176, 540], ff: [350, 540] },
  cross1: { b: 20, at: [56, 0], h: -12, nh: [320, 450, 40], fh: [620, 360, 0], nf: [170, 540, 12], ff: [370, 540] },
  palm0: { b: -14, at: [-24, 0], h: 8, nh: [220, 400, 40], fh: [280, 380, 40], nf: [180, 540], ff: [280, 540] },
  palm1: { b: 18, at: [50, 0], h: -10, open: true, nh: [560, 440, 10], fh: [580, 350, 0], nf: [170, 540, 10], ff: [370, 540] },
  swat0: { b: -10, at: [-10, 0], h: -4, nh: [190, 230, -40], fh: [350, 440, 30], nf: [186, 540], ff: [300, 540] },
  swat1: { b: 20, at: [44, 0], h: -10, nh: [560, 490, -36], fh: [220, 440, 30], nf: [170, 540], ff: [360, 540] },
  butt0: { b: -24, at: [-36, 0], h: -14, nh: [130, 440, 30], fh: [230, 470, 30], nf: [176, 540], ff: [290, 540] },
  butt1: { b: 42, at: [100, 10], h: -16, nh: [110, 340, -30], fh: [180, 290, -30], nf: [160, 540, 10], ff: [360, 540] },
  toe0: { b: -6, at: [-16, 0], h: 4, nh: [280, 430, 40], fh: [330, 410, 40], nf: [310, 480, -20], ff: [240, 540], knee: -60 },
  toe1: { b: -20, at: [0, 0], h: 14, nh: [180, 420, -20], fh: [330, 380, 30], nf: [580, 470, -30], ff: [240, 540], knee: 0 },
  kick0: { b: -14, at: [-30, 10], h: 8, nh: [200, 440, 30], fh: [330, 420, 40], nf: [330, 460, -30], ff: [240, 540], knee: -60 },
  kick1: { b: -44, at: [0, -10], h: 34, open: true, nh: [120, 430, -30], fh: [280, 330, 30], nf: [620, 330, -62], ff: [230, 540], knee: 0 },
  over0: { b: -22, at: [0, -40], h: -6, open: true, nh: [220, 130, -30], fh: [310, 120, 30], nf: [200, 536, 10], ff: [310, 524] },
  over1: { b: 36, at: [64, 14], h: -22, nh: [570, 510, -30], fh: [600, 440, -30], nf: [150, 540], ff: [350, 540] },
  lunge0: { b: -20, at: [-50, 6], h: 8, nh: [100, 420, 30], fh: [330, 410, 40], nf: [140, 540], ff: [270, 540] },
  lunge1: { b: 26, at: [100, 10], h: -16, open: true, nh: [690, 390, 0], fh: [170, 420, -30], nf: [120, 540, 16], ff: [430, 540] },
  spin1: { b: 4, at: [20, 0], h: -6, open: true, nh: [580, 410, 0], fh: [-40, 400, 0], nf: [200, 540], ff: [310, 540] },
  spin2: { b: 4, at: [20, 0], h: -6, open: true, flip: true, nh: [580, 380, 0], fh: [-40, 420, 0], nf: [210, 540], ff: [300, 540] },
  tail0: { b: 16, at: [10, 10], h: -12, flip: true, wag: 20, nh: [350, 460, 30], fh: [390, 440, 30], nf: [200, 540], ff: [300, 540] },
  tail1: { b: 28, at: [-30, 16], h: -20, flip: true, wag: -34, open: true, nh: [350, 470, 30], fh: [390, 450, 30], nf: [230, 540], ff: [320, 540] },
  side0: { b: -14, at: [-50, 6], h: 8, nh: [280, 440, 60], fh: [330, 420, 60], nf: [130, 540], ff: [260, 540] },
  side1: { b: 26, at: [130, 0], h: 6, nh: [340, 480, 60], fh: [430, 450, 60], nf: [180, 540, 30], ff: [440, 520, -14] },
  upper0: { low: 0.76, b: 24, at: [10, 30], h: -14, nh: [340, 520, 40], fh: [380, 420, 40] },
  upper1: { b: -18, at: [40, -50], h: -18, open: true, nh: [450, 60, -40, -80], fh: [340, 430, 40], nf: [210, 540, 60], ff: [300, 480, 20] },
  // low down
  cjab: { low: 0.74, b: 16, at: [30, 0], h: -8, nh: [550, 440, 0], fh: [330, 470, 30], ff: [330, 540] },
  cbite: { low: 0.7, b: 34, at: [90, 10], h: -20, open: true, nh: [170, 420, -20], fh: [230, 400, -20], nf: [170, 540], ff: [360, 540] },
  csweep: { low: 0.66, b: -30, at: [-10, 0], h: 24, nh: [120, 500, -20], fh: [280, 400, 30], nf: [620, 540, -4], ff: [270, 540], knee: 0 },
  carm: { low: 0.7, b: 34, at: [60, 10], h: -20, nh: [640, 530, -20], fh: [380, 520, 20], nf: [150, 540], ff: [350, 540] },
  ctail: { low: 0.68, b: 14, at: [-30, 10], h: -8, flip: true, wag: -40, nh: [340, 500, 30], fh: [390, 480, 30], nf: [220, 540], ff: [330, 540] },
  cslide: { b: -58, at: [30, 24], h: 48, nh: [110, 430, 30], fh: [230, 380, 30], nf: [590, 540, 0], ff: [440, 500, 30], knee: -20 },
  // in the air
  akick: { b: -16, at: [10, -90], h: 10, nh: [180, 380, 30], fh: [360, 330, 40], nf: [550, 460, -20], ff: [270, 490, 30], knee: -10 },
  adrop: { b: -50, at: [0, -110], h: 40, open: true, nh: [140, 280, -30], fh: [290, 260, 30], nf: [570, 510, -10], ff: [530, 450, -14], knee: 0 },
  aclaw: { b: 16, at: [10, -90], h: -8, nh: [560, 430, -30], fh: [190, 280, -30], nf: [170, 500, 40], ff: [250, 520, 20] },
  aslam: { b: 34, at: [20, -90], h: -16, open: true, nh: [520, 520, -20], fh: [560, 460, -20], nf: [130, 460, 50], ff: [210, 500, 40] },
  ahead: { b: 58, at: [40, -110], h: -20, open: true, nh: [170, 280, -20], fh: [240, 240, -20], nf: [70, 420, 70], ff: [90, 470, 70] },
  aflop: { b: 84, at: [30, -110], h: -56, open: true, nh: [560, 300, 20], fh: [500, 500, 20], nf: [30, 380, 80], ff: [40, 440, 80] },
  atail: { b: 24, at: [-20, -80], h: -16, flip: true, wag: -50, nh: [350, 400, 30], fh: [390, 380, 30], nf: [270, 480, 30], ff: [330, 450, 20] },
  // moves of their own
  dash: { b: 50, at: [90, 0], h: -30, open: true, nh: [130, 330, -30], fh: [190, 280, -30], nf: [80, 520, 50], ff: [330, 540, -10] },
  fly: { b: 66, at: [60, -70], h: -40, open: true, nh: [640, 400, 0], fh: [660, 330, 0], nf: [10, 380, 80], ff: [30, 440, 80] },
  curl: { b: 70, at: [20, -40], h: 26, nh: [350, 460, 40], fh: [390, 420, 40], nf: [320, 480, -40], ff: [360, 450, -40] },
  rise1: { b: -14, at: [30, -70], h: -14, open: true, nh: [430, 60, -30], fh: [470, 170, 20], nf: [210, 540, 40], ff: [290, 520, 30] },
  rise2: { b: -10, at: [30, -70], h: -14, open: true, flip: true, nh: [430, 80, -30], fh: [470, 190, 20], nf: [210, 540, 40], ff: [290, 520, 30] },
  flip: { b: -64, at: [10, -80], h: 34, open: true, nh: [130, 360, -30], fh: [250, 280, 30], nf: [490, 180, -100], ff: [440, 360, -50], knee: 0 },
  stomp: { b: -4, at: [0, -130], h: 12, nh: [130, 270, -40], fh: [420, 270, 40], nf: [230, 540, 6], ff: [310, 540, 6], knee: 0 },
  cast0: { b: -26, at: [-40, 0], h: 8, nh: [110, 340, -40], fh: [350, 430, 30], nf: [150, 540], ff: [300, 540], pr: [100, 300, -20] },
  cast1: { b: 26, at: [70, 0], h: -18, open: true, nh: [580, 370, 10], fh: [230, 400, -30], nf: [150, 540, 10], ff: [390, 540] },
  low1: { low: 0.8, b: 30, at: [50, 10], h: -14, nh: [540, 520, 10], fh: [300, 440, 30], nf: [150, 540], ff: [370, 540] },
  hail0: { b: -20, at: [-10, 0], h: -20, nh: [180, 150, -40], fh: [360, 130, 40], open: true, nf: [190, 540], ff: [310, 540] },
  roar0: { b: -22, at: [-20, 0], h: -10, nh: [180, 400, 30], fh: [330, 400, 40], nf: [180, 540], ff: [310, 540] },
  roar1: { b: 20, at: [40, 0], h: -20, open: true, nh: [100, 400, -40], fh: [190, 360, -40], nf: [160, 540], ff: [370, 540] },
  pound0: { b: -14, at: [0, -60], h: -8, open: true, nh: [200, 120, -30], fh: [380, 110, 30], nf: [200, 500, 20], ff: [300, 480, 10] },
  pound1: { low: 0.8, b: 40, at: [30, 20], h: -26, open: true, nh: [500, 540, -20], fh: [560, 530, -20], nf: [160, 540], ff: [320, 540] },
  hug: { b: 14, at: [40, 0], h: -8, open: true, nh: [540, 430, 40], fh: [550, 340, 20], nf: [170, 540], ff: [350, 540] },
  heave: { b: -12, at: [10, -10], h: -14, open: true, nh: [220, 110, -30], fh: [370, 100, 30], nf: [180, 540], ff: [330, 540] },
  sit: { low: 0.86, b: -6, at: [0, 10], h: 6, nh: [330, 500, 40], fh: [380, 480, 40], nf: [330, 540, -20], ff: [400, 540, -20], knee: -80 },
  guard: { b: -8, at: [-16, 0], h: 6, nh: [340, 340, 50], fh: [380, 320, 40] },
  // with something in both hands
  wpoke0: { b: -10, at: [-20, 0], h: 4, w: [200, 460, 78], nf: [170, 540], ff: [282, 540] },
  wpoke1: { b: 16, at: [50, 0], h: -8, w: [410, 440, 90], nf: [150, 540], ff: [350, 540] },
  wcut0: { b: -12, at: [-10, 0], h: -4, w: [220, 340, -50], nf: [180, 540], ff: [300, 540] },
  wcut1: { b: 20, at: [44, 0], h: -10, w: [420, 460, 108], nf: [160, 540], ff: [360, 540] },
  wup0: { low: 0.86, b: 22, at: [20, 10], h: -4, w: [320, 510, 130], nf: [170, 540], ff: [330, 540] },
  wup1: { b: -16, at: [40, -20], h: -14, open: true, w: [390, 330, 22], nf: [210, 540], ff: [330, 540] },
  wover0: { b: -26, at: [0, -40], h: -10, open: true, w: [230, 290, -46], nf: [190, 530, 20], ff: [290, 520, 10] },
  wover1: { b: 36, at: [70, 10], h: -20, w: [440, 480, 102], nf: [140, 540], ff: [350, 540] },
  wcjab: { low: 0.74, b: 18, at: [40, 0], h: -8, w: [390, 480, 92], nf: [160, 540], ff: [330, 540] },
  wsweep: { low: 0.7, b: 32, at: [60, 0], h: -14, w: [420, 530, 98], nf: [140, 540], ff: [350, 540] },
  wair: { b: 24, at: [20, -60], h: -8, w: [380, 430, 112], nf: [170, 500, 40], ff: [250, 520, 30] },
  wdown: { b: 54, at: [0, -170], h: -10, open: true, w: [370, 390, 156], nf: [120, 320, 80], ff: [170, 290, 70] },
  wrise: { b: -8, at: [20, -60], h: -16, open: true, w: [320, 300, 4], nf: [220, 530, 50], ff: [270, 510, 50] },
  wrise2: { b: -8, at: [20, -60], h: -16, open: true, flip: true, w: [320, 300, 30], nf: [220, 530, 50], ff: [270, 510, 50] },
  wspin1: { b: 6, at: [20, 0], h: -4, open: true, w: [380, 450, 90], nf: [190, 540], ff: [310, 540] },
  wspin2: { b: 6, at: [20, 0], h: -4, open: true, flip: true, w: [380, 450, 84], nf: [200, 540], ff: [290, 540] },
  wdash: { b: 40, at: [90, 0], h: -26, open: true, w: [430, 420, 90], nf: [70, 520, 40], ff: [350, 540] },
};
const armed = (x, y, r) => ({ w: [x, y, r] });
const BARE = { ...common(), ...LIB }, ARMED = { ...common(armed, false), ...LIB };

// ---- and what is only theirs -------------------------------------------------------------------------------------------------
const TR = { out: 'M390,280 Q470,330 620,330 Q680,330 740,320', low: 'M390,290 Q450,440 600,470 Q680,480 730,470', up: 'M390,270 Q500,240 520,100 Q524,30 500,-30', back: 'M390,270 Q470,190 400,100 Q350,50 280,70', hold: 'M390,280 Q470,340 560,300 Q620,250 580,200 Q530,170 510,220' };
const spray = (x, y) => P(`M${x},${y - 20} L${x + 60},${y - 50} L${x + 46},${y - 8} L${x + 90},${y + 4} L${x + 46},${y + 18} L${x + 60},${y + 56} L${x},${y + 26}Z`, '#a9dcfb');
const board = G('translate(40,0)', R(-20, 556, 540, 50, 24, '#ff7a3d') + R(0, 562, 500, 26, 12, W) + P('M-110,606 Q-100,520 0,500 Q-20,560 40,606Z', '#6fd3ff'));
const cable = (path) => S(path, '#1c6fd6', 26) + S(path, '#4fa8ff', 13);
const plug = (x, y, r) => G(`translate(${x},${y}) rotate(${r})`, R(-34, -44, 70, 84, 10, '#dbe7f2') + S('M36,-20 h34 M36,18 h34', '#e8a100', 14));
const flames = (k = 1, x = 0) => G(`translate(${x},560) scale(${k})`, P('M-160,0 Q-170,-90 -110,-140 Q-108,-90 -70,-80 Q-60,-170 14,-210 Q18,-140 66,-104 Q92,-124 94,-160 Q170,-90 154,0Z', '#ff8a1f') + P('M-90,0 Q-100,-50 -56,-70 Q-34,-50 -16,-60 Q-8,-110 28,-130 Q36,-76 78,-54 Q92,-24 80,0Z', '#ffd23f'));
const wheel = '<circle cx="250" cy="330" r="236" fill="none" stroke="#5a566e" stroke-width="30"/><circle cx="250" cy="330" r="236" fill="none" stroke="#bfe6ff" stroke-width="13"/>' + S('M250,106 V130 M250,530 V554 M26,330 H50 M450,330 H474 M92,172 L108,188 M392,472 L408,488', '#bfe6ff', 13);

const OWN = {
  croc: {
    snap0: { b: -16, at: [-30, 10], h: -20, open: true, nh: [160, 440, 30], fh: [330, 440, 30], nf: [170, 540], ff: [290, 540] },
    snap1: { b: 20, at: [130, 0], h: -6, nh: [230, 470, 30], fh: [330, 470, 30], nf: [150, 540, 20], ff: [400, 540] },
    roll1: { b: 84, at: [90, -50], h: -10, open: true, nh: [180, 480, 0], fh: [200, 440, 0], nf: [30, 460, 84], ff: [50, 500, 84], wag: 10 }, roll2: { b: 84, at: [90, -20], h: -10, whole: 180, shift: '150,90', nh: [180, 480, 0], fh: [200, 440, 0], nf: [30, 460, 84], ff: [50, 500, 84] },
    scrub: { b: 22, at: [70, 0], h: -8, open: true, w: [460, 400, 96], nf: [150, 540], ff: [370, 540] },
  },
  raccoon: {
    dump0: { b: -20, at: [-10, 0], h: -10, nh: [200, 160, -30], fh: [340, 140, 30], open: true, pr: [270, 80, 0, 1.3] },
    dive1: { b: 70, at: [90, -10], h: -40, nh: [640, 500, 0], fh: [650, 440, 0], nf: [30, 470, 80], ff: [50, 520, 80] },
  },
  goat: {
    ram0: { b: 20, at: [-50, 10], h: 44, nh: [330, 540, 20], fh: [390, 540, 20], nf: [120, 540], ff: [220, 520, 30] },
    ram1: { b: 40, at: [120, 0], h: 46, nh: [450, 500, 40], fh: [530, 520, 40], nf: [80, 530, 40], ff: [260, 540, 20] },
    toss1: { b: -26, at: [60, -50], h: -46, nh: [360, 440, 40], fh: [430, 410, 40], nf: [210, 540, 30], ff: [320, 520, 10] },
    hind1: { b: 64, at: [-40, 0], h: -20, flip: true, nh: [330, 540, 0], fh: [390, 540, 0], nf: [-120, 330, 110], ff: [-90, 400, 100], knee: 0 },
  },
  puffer: Object.assign({}, ...[
    { jab0: { b: -10, at: [-20, 0], sx: 0.94, sy: 1.04 }, jab1: { b: 14, at: [70, 0], sx: 1.08, sy: 0.94 }, slap1: { b: -30, at: [50, -20], sx: 1.04 }, big0: { sx: 0.84, sy: 0.84, at: [-10, 0] }, big1: { open: true, sx: 1.16, sy: 1.16, at: [30, -10] }, roll1: { whole: 60, at: [40, -10], open: true }, roll2: { whole: 180, at: [40, -10], open: true }, roll3: { whole: 300, at: [40, -10], open: true }, low1: { low: 0.7, at: [70, 0], b: 10, open: true, sx: 1.1 }, sweep: { low: 0.6, at: [40, 0], sx: 1.3, open: true }, afall: { b: 60, at: [10, -80], open: true, sx: 1.05 }, spit0: { b: -20, at: [-30, 0], sx: 1.08, sy: 0.96 }, spit1: { b: 12, at: [40, 0], sx: 0.92, sy: 1.02 }, huge: { open: true, sx: 1.34, sy: 1.34, at: [0, -6] }, hug: { at: [70, 0], b: 6, sx: 1.05 } },
    { hurt: { b: -26, at: [-40, 0], sx: 0.94 }, gut: { b: 30, at: [-50, 0], sx: 0.9, sy: 0.92 }, thrown: { whole: -70, open: true, at: [20, -30] }, flat: { whole: -160, shift: '0,60', sy: 0.86, sx: 1.06 }, win: { at: [0, -40], open: true, sx: 1.08, sy: 1.08 }, block: { b: -14, at: [-20, 0], sx: 1.06, open: true }, low: { low: 0.68, b: -8, sx: 1.1, open: true } },
  ]),
  octopus: {
    many1: { b: 10, at: [40, 0], nh: [580, 300, 40], fh: [600, 420, -40], open: true, front: S('M330,400 Q470,520 610,500', '#c22f5b', 40) + E(610, 500, 24, 22, '#ffb0c0') }, many2: { b: 16, at: [50, 0], nh: [610, 400, -40], fh: [560, 230, 60], front: S('M330,400 Q440,400 590,480', '#c22f5b', 40) + E(590, 480, 24, 22, '#ffb0c0') },
    drill1: { at: [10, -50], nh: [560, 330, 60], fh: [-70, 330, -60], nf: [60, 520], ff: [450, 520] }, drill2: { at: [10, -50], flip: true, nh: [560, 380, -60], fh: [-70, 380, 60], nf: [100, 540], ff: [410, 540] },
    tabs1: { b: 14, at: [50, 0], nh: [600, 330, 20], fh: [170, 240, -30], front: G('translate(640,300) rotate(12) scale(.7)', tab('#18b88f')) }, tabs2: { b: 14, at: [50, 0], fh: [620, 420, 20], nh: [120, 260, -40], front: G('translate(660,410) rotate(-10) scale(.7)', tab('#7a5cff')) },
  },
  bat: {
    stand0: { at: [0, -10], nh: [60, 250, -30], fh: [420, 260, 30] }, stand1: { at: [0, -26], b: 6, nh: [70, 390, 20], fh: [430, 390, -20] }, stand2: { at: [0, -4], b: 6, nh: [70, 170, -30], fh: [420, 170, 30] },
    drill1: { b: 88, at: [60, -80], h: -30, open: true, nh: [260, 210, 20], fh: [230, 520, 20], nf: [40, 380, 90], ff: [40, 420, 90] }, loop1: { b: -30, at: [30, -70], h: -10, open: true, nh: [470, 60, -20], fh: [560, 150, 20], nf: [200, 520], ff: [260, 520] }, loop2: { b: -30, at: [30, -70], flip: true, open: true, nh: [470, 60, -20], fh: [560, 150, 20] },
    bite: { b: 20, at: [80, 0], h: 10, open: true, nh: [560, 420, 30], fh: [560, 260, 30] },
  },
  flamingo: {
    peck0: { b: -14, at: [-30, 0], h: -40, nh: [80, 330, -20], fh: [130, 300, -20] }, peck1: { b: 20, at: [40, 0], h: 44, nh: [70, 260, -20], fh: [130, 240, -20], nf: [200, 540], ff: [330, 540] }, dip1: { b: 34, at: [40, 30], h: 74, nh: [60, 260, -20], fh: [120, 220, -20], nf: [190, 540], ff: [330, 540] },
    leg0: { b: -10, at: [-10, 0], h: 10, nf: [300, 420, -30], ff: [230, 540], knee: -80, nh: [90, 300, -20], fh: [330, 330, 20] }, leg1: { b: -34, at: [0, 0], h: 40, nf: [660, 300, -60], ff: [220, 540], knee: 0, nh: [60, 400, -20], fh: [300, 250, 20] }, leg2: { b: -20, at: [0, 0], h: 20, nf: [640, 470, -20], ff: [220, 540], knee: 0, nh: [70, 330, -20], fh: [320, 280, 20] },
    wheel1: { b: -80, at: [40, -40], h: 50, nf: [520, 60, -110], ff: [610, 300, -60], knee: 0, nh: [60, 460, -20], fh: [180, 260, 20] }, wheel2: { b: 60, at: [40, -60], h: 10, nf: [60, 130, 110], ff: [-60, 330, 80], knee: 0, nh: [420, 520, -20], fh: [440, 260, 20] },
    csweep: { low: 0.7, b: -16, h: 20, nf: [660, 540, 0], ff: [220, 540], knee: 0, nh: [70, 380, -20], fh: [320, 330, 20] },
  },
  snail: Object.assign({}, ...[
    { jab0: { b: -8, at: [-30, 0], h: -20 }, jab1: { b: 8, at: [60, 0], h: 26, open: true }, bump1: { b: 4, at: [80, 0], sx: 1.08, h: 10, open: true }, over0: { b: -26, at: [-20, 0], h: -20 }, over1: { b: 14, at: [70, 0], h: 30, open: true }, shell1: { ball: true, whole: 40, at: [40, 50] }, shell2: { ball: true, whole: 160, at: [40, 50] }, shell3: { ball: true, whole: 280, at: [40, 50] }, low1: { low: 0.66, b: 4, at: [90, 0], h: 20, open: true }, sweep: { low: 0.6, at: [90, 0], sx: 1.24, h: 14 }, afall: { b: 50, at: [0, -90], h: -10, open: true }, akick: { b: 20, at: [10, -80], h: 10, open: true }, ooze0: { b: -14, at: [-30, 0], h: 10 }, ooze1: { b: 6, at: [40, 0], h: 24, open: true, sx: 1.06 }, rear: { b: -40, at: [40, -20], h: -10, open: true }, hug: { b: 6, at: [80, 0], h: 16, open: true } },
    { hurt: { b: -18, at: [-40, 0], h: -24, open: true }, gut: { b: 10, at: [-50, 0], h: 40, open: true, sx: 0.92 }, thrown: { b: -10, h: -20, whole: -60, open: true, at: [20, -20] }, flat: { whole: -164, shift: '40,20', h: 10 }, win: { b: -12, at: [0, -10], h: -20, open: true }, block: { ball: true, at: [20, 50], whole: -10 }, low: { ball: true, at: [20, 60], whole: 10 }, crouch: { low: 0.72, h: 14, at: [-10, 0] }, jump: { b: -10, at: [0, -50], h: -8 }, stand0: {}, stand1: { sx: 1.05, sy: 0.97, h: 4 }, stand2: { sx: 0.95, sy: 1.02, h: -4 } },
  ]),
  beaver: {
    tailup: { b: 40, at: [-20, -30], h: -30, flip: true, wag: -74, open: true, nh: [340, 500, 20], fh: [390, 480, 20], nf: [220, 540], ff: [320, 540] },
    logs1: { low: 0.8, b: 30, at: [50, 10], h: -14, nh: [540, 510, 10], fh: [500, 460, 30], nf: [150, 540], ff: [370, 540] }, logs0: { b: -16, at: [-20, 0], nh: [180, 400, 30], fh: [330, 400, 20], pr: [250, 460, 0, 1] },
    saw1: { b: 30, at: [90, 0], h: -20, open: true, w: [430, 430, 86], nf: [90, 530, 30], ff: [370, 540] }, saw2: { b: 26, at: [90, 6], h: -14, open: true, w: [440, 450, 96], nf: [90, 530, 30], ff: [370, 540] },
  },
  opossum: {
    dead: { whole: -90, shift: '10,4', nh: [210, 300, -30], fh: [370, 300, 30], nf: [220, 480, 20], ff: [300, 470, 10], open: true }, boo: { b: -8, at: [40, -60], h: -20, open: true, nh: [560, 220, -30], fh: [580, 400, 30], nf: [180, 540, 20], ff: [340, 540, 20] },
    flag1: { b: 8, at: [40, -20], h: -14, open: true, w: [350, 300, 40], nf: [200, 540], ff: [320, 540] }, flag2: { b: 14, at: [50, 0], h: -14, open: true, w: [400, 400, 84], nf: [190, 540], ff: [340, 540] },
  },
  capybara: {
    head0: { b: -10, at: [-20, 0], h: -10, nh: [250, 460, 40], fh: [330, 450, 40] }, head1: { b: 20, at: [80, 0], h: 6, nh: [240, 470, 40], fh: [350, 470, 40], nf: [170, 540], ff: [340, 540] },
    bath: { low: 0.8, at: [0, 10], h: 0, nh: [170, 500, 30], fh: [360, 480, 30], front: P('M40,560 Q60,480 130,500 Q190,450 260,490 Q340,450 390,500 Q450,490 470,560Z', '#a5e4ff') }, spout: { at: [0, -60], h: -10, nh: [130, 420, -30], fh: [400, 400, 30], front: P('M130,600 Q160,480 120,400 Q190,470 220,420 Q250,480 300,410 Q320,480 390,400 Q350,500 380,600Z', '#6fd3ff') + S('M190,580 Q210,520 190,470 M300,580 Q290,520 310,480', W, 14), nf: [200, 540, 30], ff: [290, 530, 20] },
    load1: { at: [10, 0], h: -6, nh: [160, 410, -30], fh: [380, 390, 30], back: G('translate(250,300)', Array.from({ length: 10 }, (_, i) => G(`rotate(${i * 36})`, R(-20, -330, 40, 90, 20, i < 5 ? '#1fb6ff' : '#a5e4ff'))).join('')) }, load2: { at: [10, 0], h: 6, nh: [160, 390, -30], fh: [380, 410, 30], back: G('translate(250,300)', Array.from({ length: 10 }, (_, i) => G(`rotate(${i * 36 + 18})`, R(-20, -330, 40, 90, 20, i % 10 > 4 ? '#1fb6ff' : '#a5e4ff'))).join('')) },
  },
  hamster: {
    run1: { b: 20, at: [0, -30], h: -10, nh: [370, 430, 20], fh: [230, 470, 20], nf: [180, 500, 20], ff: [340, 500], front: wheel }, run2: { b: 20, at: [0, -30], h: -10, nh: [260, 470, 20], fh: [390, 440, 20], nf: [320, 510, 0], ff: [190, 490, 30], front: G('rotate(22,250,330)', wheel) },
    puff: { b: 6, at: [20, -20], h: -10, sx: 1.4, sy: 1.34, open: true, nh: [150, 390, -20], fh: [390, 380, 20] }, chew0: { b: -14, at: [-20, 0], h: -14, nh: [330, 400, 40], fh: [370, 390, 40] }, chew1: { b: 12, at: [40, 0], h: -4, nh: [250, 460, 40], fh: [320, 450, 40] },
  },
  sloth: {
    whip0: { b: -24, at: [-20, -10], h: 4, nh: [130, 250, -30], fh: [340, 430, 30], back: cable('M130,250 Q-20,180 -60,340 Q-60,460 40,480') + plug(60, 480, 0), nf: [170, 540], ff: [310, 540] },
    whip1: { b: 24, at: [60, 0], h: -14, nh: [500, 390, 0], fh: [220, 430, -30], front: cable('M500,390 Q600,330 660,400 Q700,430 730,400') + plug(760, 396, -8), nf: [150, 540], ff: [380, 540] },
    whiplow: { low: 0.74, b: 30, at: [60, 0], h: -14, nh: [500, 500, 0], fh: [220, 470, -30], front: cable('M500,500 Q600,460 680,530 Q710,540 720,540') + plug(750, 530, 0), nf: [150, 540], ff: [380, 540] },
    slow1: { b: 20, at: [60, 0], h: 4, nh: [560, 330, 40], fh: [580, 250, 40], nf: [150, 540], ff: [370, 540] },
    storm: { b: -10, at: [0, -10], h: -16, open: true, nh: [160, 110, -30], fh: [400, 90, 30], front: cable('M160,110 Q280,-60 400,90'), nf: [180, 540], ff: [330, 540] },
  },
  rooster: {
    peck0: { b: -20, at: [-30, 0], h: -20, nh: [80, 350, -20], fh: [140, 330, -20] }, peck1: { b: 36, at: [80, 0], h: 4, open: true, nh: [60, 300, -20], fh: [130, 250, -20], nf: [170, 540], ff: [340, 540] }, peckdown: { low: 0.8, b: 60, at: [80, 20], h: 20, open: true, nh: [70, 260, -20], fh: [140, 210, -20], nf: [170, 540], ff: [340, 540] },
    crow0: { b: -26, at: [-20, 0], h: -10, nh: [90, 380, -20], fh: [150, 350, -20] }, crow1: { b: 4, at: [30, -10], h: -26, open: true, nh: [60, 200, -20], fh: [420, 190, 20] },
    bell1: { b: 8, at: [20, -10], h: -20, open: true, nh: [50, 200, -20], fh: [440, 190, 20], front: S('M110,540 Q60,470 110,400 M470,540 Q530,470 480,400', '#ffb01f', 18) }, bell2: { b: -8, at: [0, -10], h: -20, open: true, nh: [60, 330, -20], fh: [430, 330, 20], front: S('M80,560 Q10,470 80,380 M500,560 Q580,470 510,380', '#ffd23f', 18) },
  },
  elephant: {
    trunk0: { b: -10, at: [-20, 0], h: -10, trunk: TR.back }, trunk1: { b: 12, at: [40, 0], h: -4, open: true, trunk: TR.out, nf: [170, 540], ff: [350, 540] }, trunklow: { low: 0.8, b: 18, at: [40, 0], trunk: TR.low, nf: [170, 540], ff: [350, 540] }, trunkup: { b: -14, at: [30, -10], h: -10, open: true, trunk: TR.up }, trunkhold: { b: 8, at: [40, 0], trunk: TR.hold, open: true, nf: [170, 540], ff: [350, 540] },
    hose1: { b: 6, at: [30, 0], open: true, trunk: TR.out, front: spray(700, 300) }, hose2: { b: 8, at: [30, 0], open: true, trunk: TR.out, front: spray(712, 312) },
    stamp0: { b: -26, at: [0, -20], h: 6, trunk: TR.up, nh: [400, 300, 40], fh: [460, 270, 40], nf: [200, 540], ff: [310, 540] }, stamp1: { b: 20, at: [40, 10], h: -10, open: true, trunk: TR.back, nh: [420, 540, 20], fh: [500, 540, 20], nf: [180, 540], ff: [310, 540] },
    airtrunk: { b: 20, at: [10, -90], trunk: TR.low, nf: [150, 490, 40], ff: [260, 510, 20], nh: [360, 440, 40], fh: [420, 410, 40] },
  },
  chameleon: {
    lick0: { b: -16, at: [-30, 0], h: -10, nh: [330, 440, 40], fh: [380, 420, 40] }, lick1: { b: 10, at: [40, 0], h: -2, open: true, nh: [330, 470, 40], fh: [390, 450, 40], front: S('M470,330 Q610,300 740,340', '#ff5f86', 32) + E(752, 344, 42, 40, '#ff5f86'), nf: [180, 540], ff: [340, 540] }, licklow: { low: 0.72, b: 20, at: [40, 0], open: true, nh: [330, 500, 40], fh: [390, 490, 40], front: S('M470,420 Q600,480 680,520', '#ff5f86', 32) + E(690, 526, 40, 34, '#ff5f86') }, lickup: { b: -20, at: [20, 0], h: -30, open: true, nh: [250, 460, 40], fh: [350, 440, 40], front: S('M430,220 Q520,90 560,-40', '#ff5f86', 32) + E(562, -56, 40, 38, '#ff5f86') },
    spring: { b: -10, at: [20, -90], h: -10, open: true, wag: 40, nh: [440, 130, -30], fh: [480, 220, 20], nf: [220, 520, 40], ff: [300, 510, 30] },
  },
  crab: Object.assign({}, ...[
    { stand0: {}, stand1: { at: [0, -8], b: 3, nh: [30, 220, -30, -100], fh: [480, 200, 30, -80] }, stand2: { at: [0, -4], b: -3, nh: [50, 190, -30, -100], fh: [460, 230, 30, -80] } },
    { snip0: { b: -8, at: [-20, 0], nh: [20, 330, -20, -40], fh: [440, 260, 30, -60] }, snip1: { b: 6, at: [40, 0], nh: [560, 340, 10], fh: [500, 180, 30, -70] }, snip2: { b: 8, at: [50, 0], fh: [650, 360, 10], nh: [60, 220, -30, -90] }, crush0: { b: -16, at: [0, -20], nh: [140, 90, -30, -70], fh: [440, 70, 30, -80] }, crush1: { b: 20, at: [60, 0], nh: [560, 450, -40, 40], fh: [640, 420, -30, 40] }, low1: { low: 0.76, at: [40, 0], nh: [590, 440, 10, 6], fh: [440, 250, 30, -60] }, sweep: { low: 0.7, at: [60, 0], nh: [650, 510, 10, 10], fh: [440, 330, 30, -40] }, airsnip: { b: 14, at: [10, -80], nh: [560, 420, 10, 30], fh: [480, 190, 30, -60] }, airdrop: { b: 20, at: [10, -80], nh: [430, 570, -20, 80], fh: [540, 540, 20, 70] } },
    { scuttle1: { b: 6, at: [60, 0], nh: [570, 300, 20, -10], fh: [610, 440, 20, 10], sx: 1.05 }, scuttle2: { b: -4, at: [60, -8], nh: [590, 430, 20, 10], fh: [570, 300, 20, -10], sx: 1.05 }, clip1: { b: -10, at: [30, -60], nh: [380, 40, -30, -90], fh: [530, 90, 30, -70] }, clip2: { b: 4, at: [30, -60], nh: [460, 60, -30, -60], fh: [440, 60, 30, -110] }, pinch: { at: [50, 0], b: 6, nh: [570, 420, 20], fh: [580, 280, 20] }, hoist: { b: -10, at: [10, 0], nh: [180, 60, -30, -90], fh: [380, 50, 30, -90] } },
    { crouch: { low: 0.76 }, block: { b: -6, at: [-20, 0], nh: [360, 340, 60, -80], fh: [470, 320, 60, -90] }, low: { low: 0.74, b: -6, at: [-16, 0], nh: [360, 340, 60, -80], fh: [470, 320, 60, -90] }, hurt: { b: -20, at: [-40, 0], nh: [-40, 330, 30, -160], fh: [420, 220, 30, -60] }, gut: { b: 20, at: [-50, 0], nh: [240, 520, 30, 60], fh: [460, 500, 30, 40] }, thrown: { whole: -60, nh: [60, 220, -30, -100], fh: [470, 230, 30, -60] }, flat: { whole: -176, shift: '0,20', nh: [40, 280, -30, -100], fh: [470, 280, 30, -80] }, jump: { at: [0, -50], b: 4, nh: [60, 250, -30, -80], fh: [470, 240, 30, -60] }, win: { at: [0, -20], b: -4, nh: [60, 90, -30, -90], fh: [450, 80, 30, -90] } },
  ]),
  shark: {
    surf0: { b: -10, at: [-20, -40], nh: [90, 370, 0], fh: [390, 330, 0], front: board, nf: [200, 540], ff: [300, 540] }, surf1: { b: 12, at: [40, -46], open: true, nh: [80, 320, 0], fh: [440, 470, 0], front: board, nf: [200, 540], ff: [310, 540] },
    bite0: { b: -18, at: [-30, 0], open: true, nh: [120, 460, 0], fh: [380, 420, 0] }, bite1: { b: 26, at: [110, 0], nh: [120, 330, 0], fh: [380, 480, 0], nf: [160, 540], ff: [370, 540] }, bitelow: { low: 0.7, b: 40, at: [110, 10], open: true, nh: [150, 360, 0], fh: [400, 520, 0], nf: [150, 540], ff: [360, 540] },
    leap1: { b: -40, at: [40, -80], open: true, nh: [100, 460, 0], fh: [350, 440, 0], nf: [150, 540, 60], ff: [220, 540, 60], back: P('M20,600 Q60,470 110,520 Q160,430 230,520 Q300,480 330,600Z', '#6fd3ff') }, leap2: { b: 60, at: [60, -90], open: true, nh: [120, 230, 0], fh: [430, 480, 0], nf: [40, 400, 80], ff: [60, 460, 80] },
  },
  bee: {
    stand0: { nh: [350, 400, 20], fh: [390, 380, 20] }, stand1: { at: [0, -16], b: 4, nh: [350, 390, 20], fh: [390, 370, 20], wag: 6 }, stand2: { at: [0, 4], b: 4, nh: [350, 410, 20], fh: [390, 390, 20], wag: -4 },
    sting0: { b: -14, at: [-30, -30], h: 6, wag: 20, nh: [330, 330, 30], fh: [370, 310, 30] }, sting1: { b: -30, at: [40, -20], h: 26, wag: -74, open: true, nh: [250, 340, -20], fh: [340, 280, 20], nf: [330, 460], ff: [370, 440] }, stinglow: { low: 0.76, b: -20, at: [30, 0], h: 20, wag: -60, nh: [250, 380, -20], fh: [340, 340, 20], nf: [330, 500], ff: [370, 490] },
    dart: { b: -58, at: [40, -40], h: 44, wag: -62, open: true, nh: [200, 300, -20], fh: [290, 260, 20], nf: [420, 420], ff: [440, 390] }, drop1: { b: 4, at: [0, -90], wag: -20, h: 6, open: true, nh: [200, 330, -20], fh: [370, 320, 20], nf: [220, 460], ff: [270, 460] }, corkscrew1: { b: 0, at: [20, -70], h: -10, wag: -30, open: true, nh: [400, 230, -20], fh: [420, 300, 20] }, corkscrew2: { b: 0, at: [20, -70], h: -10, wag: -30, open: true, flip: true, nh: [400, 230, -20], fh: [420, 300, 20] },
    dance1: { b: -16, at: [10, -20], h: -10, open: true, nh: [160, 200, -20], fh: [420, 190, 20] },
  },
  panda: {
    belly: { b: -30, at: [130, 0], h: 10, open: true, nh: [130, 330, -30], fh: [280, 280, -30], nf: [180, 540, 20], ff: [420, 520, -20] },
    roll1: { b: 80, at: [10, -120], h: 30, nh: [330, 540, 20], fh: [370, 520, 20], nf: [330, 470, -40], ff: [370, 440, -40] }, roll2: { b: 80, at: [10, 0], h: 30, whole: 180, shift: '10,90', nh: [330, 540, 20], fh: [370, 520, 20], nf: [330, 470, -40], ff: [370, 440, -40] },
    dark1: { b: 10, at: [30, 0], h: -14, open: true, w: [400, 330, 60] },
  },
  turtle: {
    shell1: { ball: true, at: [20, 30], whole: 90 }, shell2: { ball: true, at: [20, 30], whole: 180 }, shell3: { ball: true, at: [20, 30], whole: 270 },
    poke0: { b: 0, at: [-20, 0], h: 10, nh: [320, 480, 40], fh: [370, 460, 40] }, poke1: { b: 8, at: [90, 0], h: 14, open: true, nh: [360, 500, 40], fh: [420, 480, 40], nf: [190, 540], ff: [370, 540] },
    burn1: { b: -10, at: [30, -60], h: -20, open: true, nh: [450, 170, -20], fh: [490, 280, 20], back: flames(1.2, 250), nf: [190, 540, 20], ff: [300, 530, 20] }, burn2: { b: 0, at: [30, -60], h: -20, open: true, nh: [450, 170, -20], fh: [490, 280, 20], back: G('translate(500,0) scale(-1,1)', flames(1.35, 250)), nf: [190, 540, 20], ff: [300, 530, 20] },
    blaze1: { ball: true, at: [20, 30], whole: 60 },
    wall1: { b: 10, at: [30, 0], h: -10, open: true, nh: [530, 420, 10], fh: [540, 330, 10] },
  },
  frog: {
    leap: { b: 10, at: [40, -100], h: -16, open: true, nh: [520, 330, 0], fh: [500, 260, 0], nf: [20, 520, 30], ff: [70, 540, 30], knee: 60 }, squash: { b: 0, at: [0, -120], h: 4, open: true, nh: [130, 260, -40], fh: [420, 250, 40], nf: [180, 540, 0], ff: [320, 540, 0], knee: -60 },
    legs: { b: -40, at: [0, -70], h: 34, open: true, nh: [120, 380, -30], fh: [280, 300, 30], nf: [560, 200, -80], ff: [600, 300, -60], knee: 0 },
  },
  owl: {
    glide: { b: 56, at: [60, -80], h: -40, nh: [160, 180, -20], fh: [240, 130, 20], nf: [420, 520, -20], ff: [470, 500, -20], open: true }, wing1: { b: 10, at: [40, 0], h: -6, nh: [580, 380, 0], fh: [130, 260, -20] }, wing0: { b: -10, at: [-20, 0], h: 4, nh: [70, 260, -20], fh: [370, 300, 20] },
    twist1: { b: 0, at: [20, -60], h: -6, open: true, nh: [570, 280, 0], fh: [-60, 290, 0] }, twist2: { b: 0, at: [20, -60], h: -6, open: true, flip: true, nh: [570, 320, 0], fh: [-60, 260, 0] },
    peck1: { b: 30, at: [70, 0], h: 8, open: true, nh: [70, 330, -20], fh: [140, 280, -20], nf: [170, 540], ff: [340, 540] },
    look1: { b: 14, at: [40, 0], h: -4, open: true, w: [420, 350, 60] },
  },
  peacock: {
    show0: { at: [-10, 0], h: 6, fan: 6, fanK: 0.8, nh: [130, 400, 20], fh: [340, 390, 20] }, show1: { at: [10, 0], h: -8, open: true, fan: 34, fanK: 1.24, nh: [70, 330, -20], fh: [420, 320, 20] }, show2: { at: [10, 0], h: -8, open: true, fan: 34, fanK: 1.3, wag: 17, nh: [70, 300, -20], fh: [420, 290, 20] },
    fan0: { b: -14, at: [-20, 0], h: 4, fan: 8, fanK: 0.9, wag: -30, nh: [100, 300, -20], fh: [350, 380, 20] }, fan1: { b: 14, at: [40, 0], h: -8, open: true, fan: 12, fanK: 1.12, wag: 84, nh: [560, 380, 0], fh: [120, 330, -20] }, fanlow: { low: 0.72, b: 14, at: [30, 0], fan: 10, fanK: 1.12, wag: 100, nh: [500, 460, 0], fh: [120, 400, -20] },
    peck1: { b: 34, at: [80, 0], h: 4, open: true, nh: [90, 340, -20], fh: [150, 300, -20], nf: [170, 540], ff: [340, 540] }, peck0: { b: -18, at: [-30, 0], h: -14, nh: [90, 380, -20], fh: [150, 350, -20] },
  },
  spider: Object.assign({}, ...[
    { stand0: {}, stand1: { at: [0, -10], nh: [430, 440, -90], fh: [480, 350, -90] }, stand2: { at: [0, -2], nh: [450, 400, -90], fh: [470, 310, -90] } },
    { stab0: { b: -8, at: [-20, 0], nh: [400, 170, -90], fh: [470, 220, -90] }, stab1: { b: 6, at: [40, 0], nh: [620, 400, -90], fh: [500, 220, -90], open: true }, stab2: { b: 8, at: [50, 0], fh: [660, 350, -90], nh: [420, 220, -90] }, both1: { b: 20, at: [80, 0], nh: [620, 480, -120], fh: [680, 420, -120], open: true }, low1: { low: 0.7, at: [40, 0], nh: [620, 480, -80], fh: [500, 320, -90] }, sweep: { low: 0.66, at: [60, 0], nh: [680, 540, -60], fh: [600, 480, -80] }, airstab: { b: 20, at: [10, -80], nh: [560, 480, -90], fh: [600, 390, -90], open: true }, airdrop: { b: 10, at: [0, -90], nh: [380, 570, -60], fh: [470, 560, -60], open: true } },
    { thread0: { b: -14, at: [-20, 0], nh: [360, 200, -60], fh: [420, 210, -60], pr: [400, 150, 0, 0.6] }, thread1: { b: 10, at: [40, 0], nh: [600, 330, -40], fh: [600, 420, -40], open: true }, climb1: { b: -10, at: [30, -60], nh: [380, 20, -40], fh: [460, 40, -40], back: S('M420,20 V-240', W, 11), open: true }, climb2: { b: 10, at: [30, -60], nh: [400, 40, -40], fh: [440, 0, -40], flip: true, back: S('M420,20 V-240', W, 11) }, pounce: { b: 14, at: [60, -50], nh: [620, 300, -90], fh: [640, 420, -90], open: true }, grab: { b: 8, at: [50, 0], nh: [580, 430, -90], fh: [580, 270, -90], open: true }, hoist: { b: -16, at: [10, 0], nh: [330, 60, -70], fh: [430, 60, -70] } },
    { crouch: { low: 0.72 }, block: { b: -8, at: [-20, 0], nh: [420, 230, -50], fh: [450, 440, 50] }, low: { low: 0.7, b: -6, nh: [420, 230, -50], fh: [450, 440, 50] }, hurt: { b: -22, at: [-40, 0], nh: [120, 130, 60], fh: [380, 130, -60], open: true }, gut: { b: 20, at: [-50, 0], nh: [330, 500, -60], fh: [420, 480, -60], open: true }, thrown: { whole: -60, nh: [430, 200, -90], fh: [480, 330, -90], open: true }, flat: { whole: -176, shift: '0,60', nh: [330, 180, -60], fh: [400, 200, -60] }, jump: { at: [0, -50], nh: [430, 430, -90], fh: [480, 350, -90] }, win: { at: [0, -20], nh: [90, 100, 90], fh: [420, 90, -90], open: true } },
  ]),
  duck: {
    dip: { b: 46, at: [10, -80], h: 34, open: true, nh: [70, 300, 0], fh: [330, 330, 0] },
    stand0: { nh: [250, 490, 0], fh: [390, 470, 0] }, stand1: { b: -4, nh: [240, 480, 0], fh: [390, 460, 0] }, stand2: { b: 4, nh: [260, 500, 0], fh: [390, 480, 0] },
    peck0: { b: -14, at: [-20, 0], h: -10, nh: [60, 370, 0], fh: [350, 460, 0] }, peck1: { b: 8, at: [60, 0], h: 24, open: true, nh: [60, 360, 0], fh: [400, 460, 0] }, flap0: { b: -8, at: [-10, 0], h: -4, nh: [60, 260, 0], fh: [360, 270, 0] }, flap1: { b: 8, at: [40, 0], h: -4, open: true, nh: [470, 420, 0], fh: [560, 380, 0] },
    skid1: { b: 6, at: [60, 0], h: 40, open: true, sx: 1.05, nh: [30, 330, 0], fh: [330, 400, 0], back: P('M-60,600 Q-40,520 40,540 Q20,570 70,600Z', '#6fd3ff') }, low1: { low: 0.7, at: [70, 0], h: 26, open: true, nh: [60, 420, 0], fh: [400, 480, 0] },
    geyser1: { b: -10, at: [10, -80], h: -12, open: true, nh: [70, 260, 0], fh: [420, 250, 0], back: P('M110,640 Q150,520 110,430 Q180,490 220,440 Q260,500 310,430 Q330,500 390,430 Q350,530 380,640Z', '#6fd3ff') }, geyser2: { b: 6, at: [10, -80], h: -12, open: true, nh: [70, 400, 0], fh: [430, 390, 0], back: P('M100,640 Q170,540 90,460 Q180,500 240,430 Q280,500 330,450 Q330,520 410,460 Q360,540 390,640Z', '#4fb8f5') },
    dunk: { b: 30, at: [10, 60], h: 60, nh: [60, 420, 0], fh: [330, 480, 0], front: P('M-20,570 Q30,470 120,520 Q200,460 280,520 Q380,470 470,570Z', '#6fd3ff') }, belly1: { b: 30, at: [20, -90], h: -20, open: true, nh: [60, 230, 0], fh: [420, 330, 0] }, hug: { b: 4, at: [50, 0], open: true, nh: [500, 440, 0], fh: [560, 360, 0] },
  },
  llama: {
    spit0: { b: -12, at: [-30, 0], h: -20, nh: [330, 500, 30], fh: [380, 490, 30] }, spit1: { b: 10, at: [40, 0], h: 16, open: true, nh: [340, 510, 30], fh: [400, 500, 30], nf: [180, 540], ff: [350, 540] },
    neck0: { b: -14, at: [-30, 0], h: -34, nh: [330, 500, 30], fh: [380, 490, 30] }, neck1: { b: 16, at: [60, 0], h: 40, nh: [340, 520, 30], fh: [400, 510, 30], nf: [170, 540], ff: [360, 540] },
    rear1: { b: -34, at: [40, -40], h: 10, open: true, nh: [520, 170, 40], fh: [560, 270, 40], nf: [210, 540, 20], ff: [310, 530] }, stamp1: { b: 20, at: [60, 0], h: -10, open: true, nh: [480, 540, 20], fh: [550, 540, 20], nf: [180, 540], ff: [330, 540] },
    hind1: { b: 50, at: [-30, 0], h: -40, flip: true, nh: [340, 540, 0], fh: [400, 540, 0], nf: [-130, 330, 110], ff: [-100, 410, 100], knee: 0 },
  },
  pig: {
    swipe: { b: 34, at: [100, 0], h: -20, open: true, w: [470, 420, 92], nf: [90, 520, 40], ff: [370, 540] }, flick1: { b: -16, at: [40, -30], h: -16, open: true, nh: [460, 110, -30], fh: [350, 420, 30], front: G('translate(490,30) scale(.9)', coin), nf: [200, 540], ff: [320, 530] },
    bank: { b: 80, at: [40, -120], h: -40, open: true, nh: [560, 300, 20], fh: [500, 480, 20], nf: [30, 400, 80], ff: [40, 450, 80] },
  },
  lion: {
    pounce: { b: 50, at: [80, -60], h: -40, open: true, nh: [600, 400, 0], fh: [620, 320, 0], nf: [40, 440, 70], ff: [80, 490, 60] }, claw1: { b: -12, at: [50, -40], h: -14, open: true, nh: [500, 90, -30, -70], fh: [340, 420, 30], nf: [210, 540, 40], ff: [310, 500, 20] },
    rip1: { b: 20, at: [60, 0], h: -16, open: true, nh: [600, 460, -30, 30], fh: [300, 280, -30], nf: [160, 540], ff: [380, 540] }, rip2: { b: 20, at: [70, 0], h: -16, open: true, fh: [620, 420, -30, 20], nh: [280, 260, -40, -60], nf: [160, 540], ff: [380, 540] },
  },
};
/** Standing, for those whose arms or legs hang in another way. */
const STILL = { goat: 1, capybara: 1, llama: 1, pig: 1 };
const steady = (id) => {
  const r = RIGS[id], [n, f] = r.feet, low = r.floor ?? 540;
  const hands = r.tool && !['owl'].includes(id) ? { w: id === 'opossum' ? [330, 490, 60] : id === 'beaver' ? [280, 480, 70] : [310, 470, 40] } : STILL[id] ? { nh: [330, 480, 30], fh: [380, 460, 30] } : r.limbs ? { nh: [150, 440, 10], fh: [360, 420, -10] } : { nh: [330, 440, 34], fh: [385, 420, 34] };
  const s = steps({ b: 2, ...hands }, n, f);
  for (const p of Object.values(s)) for (const q of ['nf', 'ff']) p[q] = [p[q][0], Math.min(low, p[q][1]), p[q][2] ?? 0];
  return s;
};

// ---- the snake is made of squares, so it has poses of its own: where its body runs, and where the head is ----------------
const SNAKE = {
  stand0: ['30,512 200,512 330,512 240,430 150,420', [264, 260, 0]], stand1: ['20,512 190,506 320,512 250,430 160,420', [280, 250, 3]], stand2: ['44,512 200,512 330,506 240,424 150,420', [256, 266, -3]],
  jump: ['60,540 140,480 240,470 220,400 200,330', [300, 190, -8]], crouch: ['10,520 160,520 330,520 250,470 160,470', [280, 380, 0]], block: ['20,520 120,520 240,520 330,470 330,380', [180, 330, -12]], low: ['10,520 160,520 330,520 330,450 300,430', [190, 400, -8]],
  hurt: ['40,512 180,512 280,500 200,420 130,340', [110, 220, -34], 1], gut: ['0,512 120,500 200,440 260,400 300,420', [330, 440, 40], 1], thrown: ['520,470 440,400 340,400 250,360 200,300', [120, 240, -60], 1], flat: ['480,524 400,524 310,524 220,520 160,500', [60, 460, -90]], win: ['30,512 200,512 330,512 260,400 240,300', [270, 130, -10], 1],
  bite0: ['40,512 180,512 300,512 220,440 120,400', [130, 270, -10], 1], bite1: ['20,512 150,512 270,490 380,440 460,400', [560, 340, 6], 1], nip1: ['20,512 160,512 290,500 350,420 380,380', [480, 280, 8]],
  tail0: ['330,330 240,420 120,512 260,512 330,470', [250, 300, 10]], tail1: ['700,470 570,500 420,512 280,512 160,470', [150, 330, -4]], taillow: ['730,530 600,530 450,530 300,530 180,500', [150, 400, 0]],
  over0: ['20,512 160,512 260,470 240,360 200,240', [180, 90, -30], 1], over1: ['20,512 170,500 300,420 420,400 520,430', [590, 470, 34], 1], low1: ['0,524 130,524 260,524 380,510 460,490', [550, 450, 4], 1],
  air1: ['60,470 160,430 270,390 380,390 450,400', [540, 400, 20], 1], air2: ['230,180 250,260 300,320 370,370 420,390', [470, 440, 60], 1],
  rush1: ['-120,500 20,520 160,480 300,500 420,460', [540, 420, 0], 1], rush2: ['-120,520 20,490 160,520 300,470 420,480', [540, 420, 0], 1],
  coil: ['120,530 250,530 370,530 370,470 130,470', [260, 400, 0]], spring1: ['240,560 260,470 240,380 270,280 260,190', [300, 60, -16], 1], spring2: ['260,560 230,470 270,380 230,280 270,190', [300, 60, -8], 1],
  ring1: ['250,70 480,170 520,370 300,530 60,440', [60, 230, -20], 1], ring2: ['60,440 60,200 250,70 480,170 520,370', [330, 480, 100], 1], hug: ['20,512 150,512 270,480 400,470 500,480', [540, 330, 4], 1], lift: ['20,512 170,512 280,470 300,340 280,230', [320, 110, -20], 1],
};
const snakeHead = (open) => { const all = parts('snake', open); return inside(all[all.length - 1]); };
function snake([path, [hx, hy, r], open]) {
  const pts = path.split(' ').map((q) => q.split(',').map(Number)), tip = [hx, hy], all = [...pts, tip];
  const seg = [];
  // Squares at even distances along the line.
  const len = all.slice(1).map((q, i) => Math.hypot(q[0] - all[i][0], q[1] - all[i][1])), sum = len.reduce((a, b) => a + b, 0), n = Math.max(5, Math.round(sum / 88));
  for (let i = 0; i < n; i++) { let d = (sum * i) / n, k = 0; while (k < len.length - 1 && d > len[k]) d -= len[k++]; const u = d / (len[k] || 1), s = i ? 84 : 58; seg.push(G(`translate(${all[k][0] + (all[k + 1][0] - all[k][0]) * u},${all[k][1] + (all[k + 1][1] - all[k][1]) * u})`, R(-s / 2 - 7, -s / 2 - 7, s + 14, s + 14, 12, '#a8500c') + R(-s / 2, -s / 2, s, s, 6, i % 2 ? '#f08a1f' : '#ffcf2f'))); }
  return G('translate(250,560) scale(.84) translate(-250,-560)', seg.join('') + G(`translate(${hx},${hy}) rotate(${r}) scale(.86) translate(-250,-233)`, snakeHead(!!open)));
}

/** What flies, each around the middle of the picture. */
const FLIES = { raccoon: { shot: trash }, puffer: { shot: spike }, octopus: { shot: ink, shot2: tab('#7a5cff') }, bat: { shot: G('scale(1.1)', waves('#22e0d0', '#c9fff8')) }, flamingo: { shot: heart() }, snail: { shot: puddle('#a5dc3c', '#e6ffb0') }, beaver: { shot: log }, capybara: { shot: orange }, hamster: { shot: seed }, sloth: { shot: G('scale(1.6)', bolt) }, rooster: { shot: waves('#ffb01f', '#fff3c0') }, elephant: { shot: drop('#6fd3ff', '#e9f4fb') }, shark: { shot: G('scale(1.7)', wave) }, bee: { shot: honey, shot2: G('scale(.42) translate(-250,-300)', parts('bee', true).join('')) }, turtle: { shot: G('scale(1.25)', wall) }, owl: { shot: lens }, peacock: { shot: feather('#ff5a5a'), shot2: feather('#28c3a2'), shot3: feather('#7a6bff') }, spider: { shot: web, shot2: G('scale(1.5,.5)', web) }, duck: { shot: note, shot2: chick }, llama: { shot: drop('#8fe3ff', '#e9f4fb'), shot2: say }, pig: { shot: coin }, opossum: {}, crab: {} };

/** One picture, or nothing if nobody has said how it looks. */
function picture(id, name) {
  if (FLIES[id]?.[name]) return G('translate(330,190)', FLIES[id][name]);
  if (id === 'snake') return SNAKE[name] && snake(SNAKE[name]);
  const r = RIGS[id], p = OWN[id]?.[name] ?? steady(id)[name] ?? (r.tool && id !== 'owl' ? ARMED : BARE)[name];
  if (!p) return null;
  return put(r, name === 'flat' && !OWN[id]?.flat ? { ...p, shift: `10,${r.flat}` } : p);
}
/** `pics` are the names of the pictures each needs. */
export function ring(pics, old) {
  const only = process.env.POSE?.split(','), jobs = [];
  for (const [id, names] of Object.entries(pics)) if (!old.includes(id)) for (const name of names) {
    if (only && !only.includes(name)) continue;
    const drawn = picture(id, name);
    if (!drawn) throw new Error(`nobody has drawn ${id} ${name}`);
    const s = svg(drawn);
    jobs.push({ id, name: `fight-${name}`, svg: s, marks: [], colors: [...new Set(s.match(/#[0-9a-f]{6}\b/g))] });
  }
  return jobs;
}
/** For looking at everything that could be drawn, whether it is used or not. */
export const NAMES = Object.keys({ ...common(), ...LIB, stand0: 1, stand1: 1, stand2: 1 });
