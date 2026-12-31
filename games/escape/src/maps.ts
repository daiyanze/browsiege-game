// The other maps of the escape. Each is a pile of sections, from the foot of the page to its top, and every section meets the
// next one in the six columns in the middle. Rows inside a section count from its own top. Whatever two maps share is here once.
import { CELL, GameMap, PAGE, at, prop, type MapId, type Plan, type Prop, type Rect, type Ring, type Say, type Stage } from './map';

type Pickup = Plan['pickups'][number];
interface Section {
  h: number;
  rooms: Rect[]; gaps?: Rect[]; holes?: Rect[]; props?: Prop[]; pickups?: Pickup[];
  /** Zombies that stand about here before the next hold. */
  lurk?: [number, number][];
  /** `crash` follows from what lies above. */
  stage?: Omit<Stage, 'crash'>;
  pad?: Ring;
  floor?: [number, number, number, number][]; arrows?: [number, number, number][];
}
const NECK = (r: number, h: number) => at(12, r, 6, h);
const ring = (r: number): Ring => ({ x: 15 * CELL, y: r * CELL, r: 165 });

// ---- on the way ----------------------------------------------------------------
/** A square with a torn strip in front of it. */
const plaza: Section = {
  h: 17, rooms: [NECK(0, 2), at(3, 2, 24, 11), at(11, 13, 8, 4)], holes: [at(11, 14, 8, 1)],
  props: [prop('image', 6, 4, 4, 3), prop('ad', 13, 5, 5, 2, '恭喜中奖'), prop('image', 20, 4, 4, 3), prop('button', 4, 9, 3, 1, '联系我们'), prop('search', 12, 9, 6, 1, '搜索本站'), prop('cart', 23, 9, 2, 2)],
  pickups: [['gun', 4, 3], ['gun', 25, 3], ['freeze', 11, 3]], lurk: [[9, 8], [21, 8]], arrows: [[15, 16, 0], [15, 1.2, 0]],
};
/** Round two corners, with a jump in the narrow part. */
const bend: Section = {
  h: 19, rooms: [NECK(0, 3), at(12, 2, 14, 5), at(20, 5, 6, 9), at(12, 12, 14, 5), NECK(16, 3)], holes: [at(20, 9, 6, 1)],
  props: [prop('ad', 16, 4, 3, 1, '限时'), prop('text', 13, 13, 2, 1, '导航'), prop('stair', 20, 7, 6, 1, '回到顶部'), prop('text', 17, 14, 2, 1, 'alt=""')],
  pickups: [['gun', 24, 13], ['wall', 24, 3]], lurk: [[23, 6], [14, 5]], arrows: [[15, 17.5, 0], [18.5, 15.2, 1], [23, 11.3, 0], [15.6, 3, -1]],
};
/** Lanes between comments; the left way out leads over a step and the right one over a hole. */
const lanes: Section = {
  h: 22, rooms: [NECK(0, 2), at(5, 2, 20, 3), at(6, 5, 4, 2), at(20, 5, 4, 2), at(3, 7, 24, 12), NECK(19, 3)], holes: [at(20, 5, 4, 2)],
  props: [prop('stair', 6, 5, 4, 1), prop('comment', 5, 16, 6, 2, '我第一个！'), prop('comment', 19, 16, 6, 2, '说得对'), prop('comment', 9, 12, 5, 2, '来得真早'), prop('video', 16, 11, 5, 3), prop('image', 3, 10, 3, 3), prop('ad', 24, 11, 3, 2, '广告'), prop('comment', 13, 8, 5, 1, '有人吗？')],
  pickups: [['gun', 7, 14], ['gun', 22, 14], ['wall', 11, 9], ['freeze', 26, 8]], lurk: [[8, 14], [22, 9], [15, 10]], arrows: [[15, 20.5, 0], [8, 7.6, 0], [22, 7.8, 0]],
};
/** Pipes: narrow, winding and full of holes. */
const pipes: Section = {
  h: 31, rooms: [NECK(0, 3), at(12, 2, 14, 4), at(22, 5, 4, 12), at(4, 14, 22, 4), at(4, 17, 4, 10), at(4, 24, 14, 4), NECK(27, 4)],
  holes: [at(22, 9, 4, 2), at(18, 14, 1, 4), at(11, 14, 1, 4), at(4, 20, 4, 1)],
  props: [prop('text', 8, 24, 2, 1, '跳过'), prop('box', 22, 12, 1, 1), prop('button', 17, 2, 2, 1, '取消')],
  pickups: [['gun', 5, 26], ['nade', 14, 17], ['freeze', 24, 15]], lurk: [[6, 22], [9, 16], [15, 16], [24, 7]], arrows: [[11, 26, -1], [6, 22.6, 0], [9.4, 16, 1], [24, 12.2, 0], [20.5, 4, -1]],
};

// ---- places to hold --------------------------------------------------------------
const hall = (say: Say, time: number, rate = 1.8, word = 1): Section => ({
  h: 18, rooms: [at(6, 2, 18, 12), at(2, 5, 4, 4), at(24, 5, 4, 4), NECK(14, 4)],
  props: [prop('box', 10, 6, 2, 2), prop('box', 18, 6, 2, 2), prop('cookie', 13, 10, 4, 1, 'Cookie'), prop('button', 7, 11, 3, 1, '取消'), prop('button', 20, 11, 3, 1, '重试')],
  pickups: [['wall', 22, 3], ['freeze', 7, 3], ['gun', 15, 7]],
  stage: { kind: 'download', say, zone: at(6, 2, 18, 9), post: at(9, 3, 12, 5), time, gate: NECK(0, 2), vents: [[14, 16, 0], [15, 17, 0], [2, 6, 0.2], [27, 7, 0.4]], rate, cap: 20 },
  floor: [[word, 15, 8.6, 105]],
});
const circle = (say: Say, time: number, rate = 2, word = 2): Section => ({
  h: 19, rooms: [at(5, 2, 20, 14), at(1, 6, 4, 3), at(25, 6, 4, 3), NECK(16, 3)],
  props: [prop('image', 7, 11, 3, 2), prop('image', 20, 11, 3, 2), prop('button', 6, 3, 2, 1, '换一张'), prop('button', 22, 3, 2, 1, '跳过'), prop('box', 10, 9, 2, 1), prop('box', 18, 9, 2, 1), prop('box', 11, 4, 1, 2), prop('box', 18, 4, 1, 2)],
  pickups: [['gun', 6, 9], ['gun', 23, 9], ['wall', 8, 7], ['freeze', 22, 8]],
  stage: { kind: 'captcha', say, ring: ring(7), zone: at(9, 3, 12, 9), post: at(11, 4, 8, 6), time, gate: NECK(0, 2), vents: [[14, 18, 0], [6, 15, 0], [23, 15, 0], [1, 7, 0.3], [28, 7, 0.5]], rate, cap: 22 },
  floor: [[word, 15, 13.8, 90]],
});
const torn = (say: Say, time: number, rate = 2.1): Section => ({
  h: 26, rooms: [at(8, 0, 14, 4), at(4, 14, 22, 10), at(1, 17, 3, 3), at(26, 17, 3, 3), at(11, 24, 8, 2)], gaps: [at(4, 4, 22, 10)], holes: [at(13, 9, 4, 1)],
  props: [prop('chart', 6, 21, 3, 2), prop('chart', 21, 21, 3, 2), prop('button', 13, 21, 4, 1, '图片加载失败'), prop('box', 9, 18, 3, 1), prop('box', 18, 18, 3, 1), prop('box', 9, 17, 3, 1, '', 2), prop('box', 18, 17, 3, 1, '', 2), prop('text', 9, 1, 2, 1, 'alt=""')],
  pickups: [['freeze', 5, 15], ['wall', 24, 15], ['gun', 20, 2]],
  stage: { kind: 'bridge', say, bridge: at(13, 4, 4, 10), zone: at(4, 14, 22, 7), post: at(8, 15, 14, 5), time, gate: null, vents: [[11, 25, 0], [18, 25, 0], [1, 18, 0.35], [28, 18, 0.35]], rate, cap: 24 },
  floor: [[3, 15, 22.7, 80]],
});
/** The cabin. It hangs between two shafts; from the ledges behind them zombies jump across. */
const cabin = (say: Say, time: number, rate: number, inside: Prop[], vents: [number, number, number][]): Section => ({
  h: 14, rooms: [at(7, 2, 16, 10), at(3, 2, 2, 10), at(25, 2, 2, 10), NECK(12, 2)], gaps: [at(5, 2, 2, 10), at(23, 2, 2, 10)],
  props: inside, pickups: [['freeze', 8, 3], ['wall', 21, 3], ['nade', 21, 10]],
  stage: { kind: 'ride', say, zone: at(3, 2, 24, 10), post: at(11, 4, 8, 6), time, gate: NECK(0, 2), vents, rate, cap: 18 },
});
const crates = [prop('box', 9, 5, 2, 1), prop('box', 19, 5, 2, 1), prop('box', 9, 8, 2, 1), prop('box', 19, 8, 2, 1)];
const roof = (say: Say, time: number, rate = 1.3): Section => ({
  h: 21, rooms: [at(4, 0, 22, 15), at(1, 6, 3, 3), at(26, 6, 3, 3), NECK(15, 6)], pad: { x: 15 * CELL, y: 4.5 * CELL, r: 130 },
  props: [prop('box', 12, 8, 1, 1), prop('box', 17, 8, 1, 1), prop('box', 13, 8, 4, 1, '', 2), prop('button', 6, 11, 3, 1, '首页'), prop('button', 21, 11, 3, 1, '关于'), prop('image', 11, 12, 2, 1), prop('image', 17, 12, 2, 1)],
  pickups: [['freeze', 24, 2], ['wall', 5, 2]],
  stage: { kind: 'lift', say, zone: at(4, 0, 22, 13), post: at(12, 2, 6, 6), time, gate: null, vents: [[13, 19, 0], [16, 19, 0], [1, 7, 0.25], [28, 7, 0.45]], rate, cap: 15 },
});
/** Three rooms side by side, a street in front of them and one door out of all of them behind. */
const flats: Section = {
  h: 29, rooms: [at(2, 2, 8, 11), at(11, 2, 8, 11), at(20, 2, 8, 11), at(5, 13, 2, 2), at(13, 13, 4, 2), at(21, 13, 2, 2), at(25, 13, 2, 2), at(2, 15, 26, 14)],
  props: [
    // One narrow door; two boxes to look over a wide one; two doors, and the best gun.
    prop('chart', 2, 3, 2, 2), prop('box', 4, 9, 1, 1), prop('box', 7, 9, 1, 1),
    prop('box', 12, 9, 2, 1), prop('box', 16, 9, 2, 1), prop('search', 13, 4, 4, 1, '搜索'),
    prop('image', 26, 3, 2, 2), prop('box', 23, 8, 2, 1, '', 1),
    prop('ad', 4, 19, 4, 2, '广告'), prop('image', 13, 20, 4, 3), prop('ad', 22, 19, 4, 2, '限时'), prop('button', 9, 24, 3, 1, '登录'), prop('cart', 19, 24, 2, 2),
  ],
  pickups: [['wall', 3, 6], ['freeze', 8, 3], ['nade', 12, 6], ['freeze', 17, 6], ['gun', 21, 3], ['gun', 14, 17], ['gun', 3, 27], ['gun', 26, 27]],
  stage: {
    kind: 'rooms', say: 'rooms', zone: at(2, 2, 26, 11), post: at(12, 4, 6, 5), rooms: [at(3, 3, 6, 6), at(12, 3, 6, 6), at(21, 3, 6, 6)], bars: [at(5, 13, 2, 1), at(13, 13, 4, 1), at(21, 13, 2, 1), at(25, 13, 2, 1)],
    time: 34, gate: at(2, 0, 26, 2), vents: [[3, 26, 0], [26, 26, 0], [15, 27, 0], [2, 17, 0.4], [27, 17, 0.4]], rate: 2.6, cap: 26,
  },
  lurk: [[6, 23], [23, 23]], floor: [[5, 6, 5.5, 60], [5, 15, 6.5, 60], [5, 24, 5.5, 60]], arrows: [[6, 16, 0], [15, 16, 0], [22, 16, 0], [26, 16, 0]],
};
/** Behind the rooms: a passage all along, and a jump. */
const passage: Section = {
  h: 11, rooms: [NECK(0, 6), at(2, 6, 26, 5)], holes: [at(12, 3, 6, 1)], props: [prop('text', 5, 7, 3, 1, '导航'), prop('button', 21, 7, 3, 1, '关于')],
  pickups: [['gun', 3, 7], ['wall', 26, 7]], lurk: [[15, 2]], arrows: [[7, 9, 1], [23, 9, -1], [15, 5.2, 0]],
};
const foot: Section = {
  h: 16, rooms: [at(8, 2, 14, 14)], props: [prop('text', 9, 3, 3, 1, '© 2026'), prop('text', 18, 3, 3, 1, '相关链接'), prop('button', 8, 10, 2, 1, '回到顶部'), prop('cart', 19, 13, 2, 2)],
};

/** Puts sections on top of each other. The first one listed is the lowest. */
function pile(id: MapId, up: Section[], more: Partial<Plan>): Plan {
  let r = 4;
  const all = [...up].reverse().map((s) => { const y = r; r += s.h; return { s, y }; });
  const rows = Math.ceil((r + 1) / 12) * 12;
  const mv = (y: number) => (q: Rect): Rect => ({ ...q, r: q.r + y });
  const spot = (y: number) => ([c, q]: [number, number]): [number, number] => [c, q + y];
  const lift = (y: number, q: Ring): Ring => ({ ...q, y: q.y + y * CELL });
  const stages: Stage[] = [], lurkers: [number, number][][] = [];
  let wait: [number, number][] = [];
  for (let n = all.length - 1; n >= 0; n--) {
    const { s, y } = all[n];
    wait.push(...(s.lurk ?? []).map(spot(y)));
    if (!s.stage) continue;
    const g = s.stage, over = all[n - 1]?.s;
    stages.push({
      ...g, zone: mv(y)(g.zone), post: mv(y)(g.post), gate: g.gate && mv(y)(g.gate), vents: g.vents.map(([c, q, f]) => [c, q + y, f]),
      // It chases them half way through what comes next, or stops at the door of a cabin.
      crash: s.pad ? y + 17 : y - 1 - (over && !over.stage ? Math.floor(over.h / 2) : 0),
      ...(g.ring && { ring: lift(y, g.ring) }), ...(g.bridge && { bridge: mv(y)(g.bridge) }), ...(g.rooms && { rooms: g.rooms.map(mv(y)), bars: g.bars!.map(mv(y)) }),
    });
    lurkers.push(wait);
    wait = [];
  }
  const low = all[all.length - 1].y, top = all[0];
  return {
    id, rows, start: at(9, low + 6, 12, 7), startGate: at(12, low, 6, 2),
    rooms: all.flatMap(({ s, y }) => s.rooms.map(mv(y))), gaps: all.flatMap(({ s, y }) => (s.gaps ?? []).map(mv(y))), holes: all.flatMap(({ s, y }) => (s.holes ?? []).map(mv(y))),
    props: all.flatMap(({ s, y }) => (s.props ?? []).map((q) => ({ ...q, r: q.r + y }))), stages, lurkers,
    pickups: all.flatMap(({ s, y }) => (s.pickups ?? []).map(([k, c, q]): Pickup => [k, c, q + y])),
    pad: top.s.pad ? lift(top.y, top.s.pad) : null, exit: 'tab', looks: [0.3, 0.55, 0.78].map((v) => Math.round(rows * v)) as [number, number, number],
    floor: [...all.flatMap(({ s, y }) => (s.floor ?? []).map(([w, c, q, z]): [number, number, number, number] => [w, c, q + y, z])), [0, 15, low + 12.6, 100]],
    arrows: all.flatMap(({ s, y }) => (s.arrows ?? []).map(([c, q, a]): [number, number, number] => [c, q + y, a])),
    ...more,
  };
}

const tabs = (): Plan => pile('tabs', [foot, plaza, flats, passage, hall('stairs', 16, 1.7, 5), roof('roof', 24)], {});
const lift = (): Plan => pile('lift', [
  foot, plaza, hall('call', 34, 1.4, 6), cabin('ride', 28, 1.1, crates, [[3, 4, 0], [26, 8, 0], [3, 9, 0.3], [26, 3, 0.5]]),
  bend, circle('hall', 36, 1.5), cabin('ride', 30, 1.2, [prop('box', 13, 6, 4, 2), prop('box', 14, 6, 2, 2, '', 2)], [[3, 3, 0], [3, 10, 0], [26, 3, 0.35], [26, 10, 0.35]]),
  lanes, torn('shaft', 38, 1.5), hall('call', 32, 1.5, 6), cabin('ride', 32, 1.3, crates.slice(0, 2), [[3, 6, 0], [26, 6, 0], [3, 10, 0.4], [26, 10, 0.4]]),
  bend, roof('lift', 34),
], { tide: 1 });
/** Nothing but holding: three lit places, each smaller than the one before. The light goes out behind the team. */
const yard: Section = {
  h: 20, rooms: [at(3, 2, 24, 16), at(1, 8, 2, 3), at(27, 8, 2, 3), NECK(18, 2)],
  props: [prop('box', 9, 8, 3, 1), prop('box', 18, 8, 3, 1), prop('box', 9, 7, 3, 1, '', 2), prop('box', 18, 7, 3, 1, '', 2), prop('image', 5, 12, 4, 2), prop('image', 21, 12, 4, 2), prop('comment', 12, 14, 6, 1, '有人吗？'), prop('button', 4, 4, 3, 1, '登录'), prop('button', 23, 4, 3, 1, '关于')],
  pickups: [['gun', 5, 6], ['gun', 24, 6], ['freeze', 12, 3], ['wall', 17, 3], ['nade', 15, 12]],
  stage: { kind: 'download', say: 'lamp', zone: at(3, 2, 24, 15), post: at(10, 3, 10, 6), time: 42, gate: NECK(0, 2), vents: [[4, 17, 0], [25, 17, 0], [1, 9, 0.25], [28, 9, 0.25]], rate: 1.7, cap: 22 },
  floor: [[8, 15, 10.6, 100]],
};
const den: Section = {
  h: 17, rooms: [at(5, 2, 20, 11), at(2, 4, 3, 3), at(25, 4, 3, 3), at(9, 13, 12, 4)],
  props: [prop('box', 9, 7, 3, 1), prop('box', 18, 7, 3, 1), prop('box', 13, 5, 4, 1), prop('chart', 6, 10, 3, 2), prop('chart', 21, 10, 3, 2), prop('search', 12, 11, 6, 1, '搜索')],
  pickups: [['freeze', 6, 3], ['wall', 23, 3], ['gun', 7, 8], ['gun', 22, 8]],
  stage: { kind: 'download', say: 'lamp', zone: at(5, 2, 20, 10), post: at(11, 3, 8, 4), time: 42, gate: NECK(0, 2), vents: [[10, 15, 0], [19, 15, 0], [2, 5, 0.3], [27, 5, 0.3]], rate: 1.8, cap: 22 },
  floor: [[8, 15, 9.2, 90]],
};
const core: Section = {
  h: 20, rooms: [at(8, 1, 14, 9), at(5, 3, 3, 2), at(22, 3, 3, 2), at(9, 10, 2, 2), at(19, 10, 2, 2), at(4, 12, 22, 6), NECK(18, 2)],
  props: [prop('box', 11, 5, 2, 1), prop('box', 17, 5, 2, 1), prop('box', 13, 4, 4, 1, '', 2), prop('ad', 13, 14, 4, 2, '限时')],
  pickups: [['wall', 9, 2], ['freeze', 20, 2], ['nade', 15, 8], ['gun', 5, 13], ['gun', 24, 13]],
  stage: { kind: 'download', say: 'charge', zone: at(8, 1, 14, 8), post: at(11, 2, 8, 6), time: 50, gate: null, bars: [at(9, 10, 2, 1), at(19, 10, 2, 1)], vents: [[5, 16, 0], [24, 16, 0], [5, 4, 0.55], [24, 4, 0.55]], rate: 1.9, cap: 22 },
  floor: [[9, 15, 7.3, 80]], arrows: [[10, 12.6, 0], [20, 12.6, 0]],
};
const power = (): Plan => pile('power', [foot, yard, den, core], { firsts: 3, exit: 'full', tide: 0.45 });
/** How the page goes on after the redirect, a different one in every round. */
const WAYS: [Section[], Partial<Plan>][] = [
  [[plaza, circle('captcha', 32, 1.6), bend, roof('lift', 32)], { exit: 'tab' }],
  [[pipes, hall('platform', 34, 1.6, 10), cabin('train', 42, 1.3, crates, [[3, 4, 0], [26, 8, 0], [3, 9, 0.3], [26, 3, 0.5]])], { exit: 'train' }],
  [[plaza, circle('filea', 24, 1.6, 11), circle('fileb', 24, 1.7, 11), bend, roof('zip', 24)], { exit: 'zip' }],
  [[pipes, hall('pipes', 34, 1.6, 12), lanes, roof('bin', 32)], { exit: 'bin' }],
];
export const WAY_COUNT = WAYS.length;
const jump = (way: number): Plan => {
  const [end, more] = WAYS[way];
  return pile('jump', [foot, lanes, hall('download', 34, 1.4), plaza, circle('captcha', 34, 1.5), bend, torn('bridge', 38, 1.5), hall('redirect', 32, 1.5, 7), ...end], { way, tide: 0.9, ...more });
};

const made = new Map<string, GameMap>();
/** One map for all rounds on it. Made when it is first needed. */
export function mapOf(id: MapId, way = 0): GameMap {
  const key = id === 'jump' ? `${id}${way}` : id;
  let m = made.get(key);
  if (!m) made.set(key, (m = new GameMap(id === 'tabs' ? tabs() : id === 'power' ? power() : id === 'lift' ? lift() : id === 'jump' ? jump(way) : PAGE)));
  return m;
}
/** Those that take a good deal longer, and about how many minutes each takes. */
export const LENGTH: Record<MapId, { long: boolean; mins: number }> = { page: { long: false, mins: 3 }, tabs: { long: false, mins: 2 }, power: { long: false, mins: 3 }, lift: { long: true, mins: 6 }, jump: { long: true, mins: 5 } };
