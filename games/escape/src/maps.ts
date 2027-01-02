// The other maps of the escape. Each is a pile of sections, from the foot of the page to its top, and every section meets the
// next one in the six columns in the middle. Rows inside a section count from its own top. Whatever two maps share is here once.
import { desk, rack, shelf } from './arenas';
import { CELL, GameMap, PAGE, at, prop, type MapId, type Plan, type Prop, type Rect, type Ring, type Say, type Stage, type Tram } from './map';

type Pickup = Plan['pickups'][number];
interface Section {
  h: number;
  rooms: Rect[]; gaps?: Rect[]; isles?: Rect[]; holes?: Rect[]; trams?: Tram[]; props?: Prop[]; pickups?: Pickup[];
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

// ---- streets, stations and roofs ----------------------------------------------------
/** The same from left to right. */
const mirror = (s: Section): Section => {
  const f = <T extends Rect>(q: T): T => ({ ...q, c: 30 - q.c - q.w }), g = s.stage;
  return {
    ...s, rooms: s.rooms.map(f), gaps: s.gaps?.map(f), isles: s.isles?.map(f), holes: s.holes?.map(f), props: s.props?.map(f), trams: s.trams?.map((q) => ({ ...q, dir: -q.dir as 1 | -1 })),
    pickups: s.pickups?.map(([k, c, r]): Pickup => [k, 29 - c, r]), lurk: s.lurk?.map(([c, r]): [number, number] => [29 - c, r]), floor: s.floor?.map(([w, c, r, z]): [number, number, number, number] => [w, 30 - c, r, z]), arrows: s.arrows?.map(([c, r, a]): [number, number, number] => [30 - c, r, -a]),
    stage: g && { ...g, zone: f(g.zone), post: f(g.post), gate: g.gate && f(g.gate), rooms: g.rooms?.map(f), bars: g.bars?.map(f), bridge: g.bridge && f(g.bridge), vents: g.vents.map(([c, r, v]): [number, number, number] => [29 - c, r, v]) },
  };
};
/** Two pairs of rails across the way, with something on them every few seconds. */
const street = (look: Tram['look'], quick = 0): Section => ({
  h: 17, rooms: [NECK(0, 2), at(3, 2, 24, 3), at(0, 5, 30, 2), at(3, 7, 24, 3), at(0, 10, 30, 2), at(3, 12, 24, 3), NECK(15, 2)],
  trams: [{ r: 5, h: 2, every: 6.5 - quick, at: 0, dir: 1, look }, { r: 10, h: 2, every: 7.7 - quick, at: 3.4, dir: -1, look }],
  props: [prop('ad', 6, 3, 4, 2, '限时'), prop('image', 20, 3, 4, 2), prop('comment', 9, 8, 5, 1, '快跑'), prop('search', 17, 8, 5, 1, '搜索'), prop('cart', 5, 13, 2, 2), prop('chart', 22, 13, 3, 2)],
  pickups: [['gun', 4, 8], ['gun', 25, 8], ['freeze', 14, 3]], lurk: [[8, 7], [22, 9]], arrows: [[15, 13.4, 0], [15, 3.6, 0]],
});
/** Stepping stones over nothing: a short way with long jumps on the left, a longer one with short jumps on the right. */
const stones: Section = {
  h: 21, rooms: [NECK(0, 2), at(7, 2, 16, 2), at(7, 16, 16, 3), NECK(19, 2)], gaps: [at(6, 4, 18, 12)],
  isles: [at(12, 13, 3, 2), at(10, 9, 4, 2), at(8, 6, 4, 1), at(17, 13, 3, 2), at(19, 11, 3, 1), at(20, 9, 3, 1), at(17, 7, 4, 1), at(16, 5, 3, 1)],
  pickups: [['gun', 11, 10], ['wall', 20, 7]], lurk: [[9, 3], [20, 3]], arrows: [[13.5, 17.4, 0], [18.5, 17.4, 0]],
};
/** Up on crates, across gaps from one to the next, and down again. */
const crossing: Section = {
  h: 22, rooms: [NECK(0, 2), at(8, 2, 14, 2), at(8, 15, 14, 5), NECK(20, 2)], gaps: [at(6, 4, 18, 11)],
  props: [prop('stair', 8, 17, 14, 1), prop('stair', 8, 15, 14, 2, '', 2), prop('box', 10, 12, 4, 2, '', 2), prop('box', 17, 12, 3, 2, '', 2), prop('box', 12, 8, 6, 2, '', 2), prop('box', 8, 4, 14, 2, '', 2)],
  pickups: [['gun', 20, 3], ['freeze', 9, 3]], lurk: [[15, 3], [10, 18]], arrows: [[15, 19, 0]],
};
/** A pile of parcels right across, a jump off its top, and another one behind. */
const heap: Section = {
  h: 19, rooms: [NECK(0, 2), at(6, 2, 18, 15), NECK(17, 2)], holes: [at(6, 9, 18, 1), at(6, 4, 18, 1)],
  props: [prop('box', 6, 13, 18, 1), prop('box', 6, 10, 18, 3, '', 2), prop('stair', 6, 6, 9, 1, '回到顶部'), prop('stair', 15, 6, 9, 1), prop('stair', 6, 5, 18, 1, '', 2)],
  pickups: [['gun', 7, 7], ['gun', 22, 7], ['nade', 15, 8]], lurk: [[10, 7], [20, 3]], arrows: [[15, 15.4, 0]],
};
/** Two ways: over the stones, or round the long corner through a street. */
const fork: Section = {
  h: 24, rooms: [NECK(0, 2), at(4, 2, 22, 3), at(4, 5, 4, 14), at(4, 19, 22, 3), NECK(22, 2), at(8, 11, 4, 3)], gaps: [at(16, 5, 8, 14)],
  isles: [at(18, 16, 4, 2), at(20, 13, 4, 1), at(17, 11, 4, 1), at(19, 8, 4, 1), at(17, 6, 4, 1)], holes: [at(4, 15, 4, 1)],
  props: [prop('stair', 4, 9, 4, 1), prop('comment', 11, 20, 5, 1, '看过了')],
  pickups: [['gun', 10, 12], ['nade', 20, 8], ['freeze', 5, 3]], lurk: [[6, 7], [6, 12], [12, 3]], arrows: [[6, 17.6, 0], [20, 20, 0]],
};
/** Switches: one in each side room and one in the hall. */
const switches = (say: Say, time: number, rate = 1.5): Section => ({
  h: 22, rooms: [at(9, 2, 12, 16), at(2, 5, 6, 8), at(22, 5, 6, 8), at(8, 8, 1, 3), at(21, 8, 1, 3), NECK(18, 4)], holes: [at(6, 5, 1, 8)],
  props: [prop('box', 11, 11, 2, 1), prop('box', 17, 11, 2, 1), prop('image', 13, 14, 4, 2), prop('stair', 22, 5, 1, 8), prop('cookie', 2, 12, 3, 1, 'Cookie')],
  pickups: [['wall', 10, 4], ['freeze', 19, 4], ['gun', 3, 6], ['gun', 26, 12]],
  stage: { kind: 'plates', say, zone: at(2, 2, 26, 12), post: at(12, 4, 6, 6), rooms: [at(2, 7, 3, 3), at(13, 6, 4, 3), at(24, 7, 3, 3)], time, gate: NECK(0, 2), vents: [[13, 21, 0], [16, 21, 0], [9, 17, 0], [20, 17, 0.3]], rate, cap: 18 },
  floor: [[14, 15, 12.8, 60]],
});
/** The same with two of them out on ledges, to be reached over stones and over crates. */
const fuses = (say: Say, time: number, rate = 1.5): Section => ({
  h: 23, rooms: [at(10, 2, 10, 17), at(2, 4, 4, 5), at(24, 4, 4, 5), NECK(19, 4)], gaps: [at(6, 3, 4, 7), at(20, 3, 4, 7)], isles: [at(7, 6, 2, 2)],
  props: [prop('box', 21, 6, 2, 2), prop('box', 24, 6, 1, 2), prop('box', 11, 9, 2, 1), prop('box', 17, 9, 2, 1), prop('box', 18, 6, 2, 2)],
  pickups: [['wall', 11, 3], ['freeze', 18, 3], ['gun', 3, 5], ['gun', 26, 5], ['nade', 14, 12]],
  stage: { kind: 'plates', say, zone: at(2, 2, 26, 12), post: at(12, 4, 6, 6), rooms: [at(2, 5, 3, 3), at(25, 5, 3, 3)], time, gate: NECK(0, 2), vents: [[13, 22, 0], [16, 22, 0], [10, 18, 0], [19, 18, 0.3]], rate, cap: 18 },
  floor: [[14, 15, 14.8, 60]],
});
/** Only whoever stands up on something counts here. */
const mast = (say: Say, time: number, rate = 1.6): Section => ({
  h: 20, rooms: [at(5, 2, 20, 14), at(2, 7, 3, 3), at(25, 7, 3, 3), NECK(16, 4)],
  props: [prop('box', 8, 5, 3, 2), prop('box', 19, 5, 3, 2), prop('box', 12, 8, 6, 1), prop('box', 12, 7, 6, 1, '', 2), prop('box', 8, 11, 2, 2), prop('box', 20, 11, 2, 2), prop('button', 14, 3, 2, 1, '换一张'), prop('text', 13, 13, 4, 1, '导航')],
  pickups: [['wall', 6, 3], ['freeze', 23, 3], ['gun', 6, 14], ['gun', 23, 14]],
  stage: { kind: 'perch', say, zone: at(5, 2, 20, 12), post: at(8, 4, 14, 9), time, gate: NECK(0, 2), vents: [[14, 18, 0], [15, 19, 0], [2, 8, 0.25], [27, 8, 0.45]], rate, cap: 20 },
  floor: [[13, 15, 11, 80]],
});
/** Where one waits for the tram or the train: rails run past in front of the door. */
const station = (say: Say, time: number, rate = 1.6, word = 10): Section => ({
  h: 21, rooms: [at(5, 2, 20, 15), at(2, 6, 3, 3), at(25, 6, 3, 3), NECK(17, 4)],
  props: [prop('seat', 8, 5, 4, 1), prop('seat', 18, 5, 4, 1), prop('seat', 8, 10, 4, 1), prop('seat', 18, 10, 4, 1), prop('box', 13, 8, 4, 1), prop('ad', 6, 13, 3, 2, '广告'), prop('chart', 21, 13, 3, 2)],
  pickups: [['wall', 7, 3], ['freeze', 22, 3], ['gun', 14, 13]],
  stage: { kind: 'download', say, zone: at(5, 2, 20, 11), post: at(9, 3, 12, 6), time, gate: NECK(0, 2), vents: [[14, 19, 0], [15, 20, 0], [2, 7, 0.25], [27, 7, 0.45]], rate, cap: 20 },
  floor: [[word, 15, 11.6, 80]],
});
/** Inside: rows of seats, and somebody else's train on either side. */
const coach = (say: Say, look: 'metro' | 'tram', time: number, rate: number, rest = false): Section => ({
  h: 20, rooms: [at(8, 2, 14, 16), at(3, 2, 3, 16), at(24, 2, 3, 16), NECK(18, 2)], gaps: [at(6, 2, 2, 16), at(22, 2, 2, 16)],
  props: [[8, 4], [18, 4], [8, 8], [18, 8], [8, 12], [18, 12]].map(([c, r]) => prop('seat', c + (c > 9 ? 1 : 0), r, 3, 1)).concat(look === 'metro' ? [prop('box', 13, 10, 4, 1)] : [prop('box', 13, 6, 4, 1), prop('box', 13, 13, 4, 1)]),
  pickups: [['freeze', 9, 3], ['wall', 20, 3], ['nade', 20, 16], ['gun', 9, 16]],
  stage: { kind: 'ride', say, look, rest, zone: at(3, 2, 24, 16), post: at(11, 5, 8, 8), time, gate: NECK(0, 2), vents: [[4, 16, 0], [25, 16, 0], [4, 3, 0.35], [25, 3, 0.55]], rate, cap: 18 },
});
/** The roof that the helicopter comes to. */
const helipad = (time: number, rate = 1.2): Section => ({
  h: 25, rooms: [at(4, 0, 22, 17), at(1, 6, 3, 3), at(26, 6, 3, 3), at(9, 17, 12, 4), NECK(20, 5)], pad: { x: 15 * CELL, y: 5 * CELL, r: 140 },
  props: [prop('box', 8, 9, 3, 1), prop('box', 19, 9, 3, 1), prop('box', 12, 10, 6, 1), prop('box', 12, 11, 6, 1, '', 2), prop('stair', 9, 18, 12, 1, '回到顶部'), prop('button', 5, 13, 3, 1, '首页'), prop('button', 22, 13, 3, 1, '关于')],
  pickups: [['freeze', 24, 2], ['wall', 5, 2], ['gun', 24, 12]],
  stage: { kind: 'lift', say: 'heli', zone: at(4, 0, 22, 15), post: at(11, 2, 8, 7), time, gate: null, vents: [[13, 23, 0], [16, 23, 0], [1, 7, 0.25], [28, 7, 0.45]], rate, cap: 15 },
  floor: [[15, 15, 14.6, 60]],
});
const resting = (s: Section): Section => ({ ...s, stage: { ...s.stage!, rest: true } });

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
      ...(g.ring && { ring: lift(y, g.ring) }), ...(g.bridge && { bridge: mv(y)(g.bridge) }), ...(g.rooms && { rooms: g.rooms.map(mv(y)) }), ...(g.bars && { bars: g.bars.map(mv(y)) }),
    });
    lurkers.push(wait);
    wait = [];
  }
  const low = all[all.length - 1].y, top = all[0];
  return {
    id, rows, start: at(9, low + 6, 12, 7), startGate: at(12, low, 6, 2),
    rooms: all.flatMap(({ s, y }) => s.rooms.map(mv(y))), gaps: all.flatMap(({ s, y }) => (s.gaps ?? []).map(mv(y))), holes: all.flatMap(({ s, y }) => (s.holes ?? []).map(mv(y))),
    isles: all.flatMap(({ s, y }) => (s.isles ?? []).map(mv(y))), trams: all.flatMap(({ s, y }) => (s.trams ?? []).map((q) => ({ ...q, r: q.r + y }))),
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
], { tide: 1, more: 1.14 });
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
const power = (): Plan => pile('power', [foot, yard, den, core], { firsts: 3, exit: 'full', tide: 0.45, more: 2 });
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
  return pile('jump', [foot, lanes, hall('download', 34, 1.4), plaza, circle('captcha', 34, 1.5), bend, torn('bridge', 38, 1.5), hall('redirect', 32, 1.5, 7), ...end], { way, tide: 0.9, more: 1.2, ...more });
};

// ---- the long ones ---------------------------------------------------------------------
const well = [[3, 4, 0], [26, 8, 0], [3, 9, 0.3], [26, 3, 0.5]] as [number, number, number][];
const offline = (): Plan => pile('offline', [
  foot, street('tram'), switches('switches', 20, 1.4), stones, mast('signal', 36, 1.4), mirror(street('tram', 0.6)), hall('stop', 32, 1.5, 16), coach('tram', 'tram', 40, 1.2, true),
  crossing, torn('bridge', 40, 1.5), heap, circle('captcha', 36, 1.5), mirror(stones), fuses('fuses', 20, 1.4), lanes, helipad(46),
], { exit: 'heli', tries: 1, tide: 1.2, chase: 13 });
/** Three chapters, each of which ends on a train. */
const metro = (): Plan => pile('metro', [
  foot, plaza, switches('switches', 22, 1.3), street('metro'), hall('download', 40, 1.4), stones, circle('captcha', 40, 1.4), heap, mast('perch', 40, 1.4), bend, station('platform', 40, 1.4), coach('metro', 'metro', 44, 1.1, true),
  fork, fuses('fuses', 22, 1.4), mirror(street('metro', 0.8)), torn('bridge', 42, 1.5), crossing, hall('pipes', 40, 1.5, 12), pipes, mast('signal', 42, 1.5), mirror(bend), station('platform', 40, 1.5), coach('metro', 'metro', 46, 1.2, true),
  mirror(stones), switches('switches', 24, 1.5), lanes, circle('captcha', 42, 1.6), mirror(fork), torn('bridge', 42, 1.6), street('metro', 1.2), mirror(fuses('fuses', 24, 1.5)), heap, station('platform', 42, 1.6), coach('train', 'metro', 52, 1.3),
], { exit: 'train', tries: 2, tide: 0.84, chase: 16 });
/** Four chapters: through the town by tram, under it, up the tower in lifts, and over its roofs to the helicopter. */
const cloud = (): Plan => pile('cloud', [
  foot, street('tram'), hall('download', 40, 1.3), stones, switches('switches', 22, 1.3), plaza, mast('signal', 40, 1.4), mirror(street('tram', 0.8)), torn('bridge', 42, 1.4), bend, station('stop', 40, 1.4, 16), coach('tram', 'tram', 44, 1.1, true),
  pipes, circle('captcha', 40, 1.4), street('metro', 0.6), fuses('fuses', 22, 1.4), heap, hall('pipes', 40, 1.5, 12), mirror(fork), torn('bridge', 42, 1.5), mirror(stones), station('platform', 40, 1.5), coach('metro', 'metro', 46, 1.2, true),
  lanes, hall('call', 40, 1.5, 6), cabin('ride', 32, 1.2, crates, well), crossing, mirror(switches('switches', 24, 1.5)), bend, circle('hall', 40, 1.5), cabin('ride', 32, 1.3, crates.slice(0, 2), well), stones, mast('perch', 42, 1.5), hall('call', 38, 1.5, 6), resting(cabin('ride', 36, 1.3, [prop('box', 13, 6, 4, 2), prop('box', 14, 6, 2, 2, '', 2)], well)),
  fork, mast('signal', 42, 1.6), mirror(crossing), mirror(fuses('fuses', 24, 1.6)), heap, torn('bridge', 42, 1.6), mirror(stones), circle('captcha', 42, 1.6), crossing, switches('switches', 26, 1.6), bend, helipad(54, 1.3),
], { exit: 'heli', tries: 2, tide: 0.74, chase: 16 });

const made = new Map<string, GameMap>();
/** One map for all rounds on it. Made when it is first needed. */
export function mapOf(id: MapId, way = 0): GameMap {
  const key = id === 'jump' ? `${id}${way}` : id;
  let m = made.get(key);
  if (!m) made.set(key, (m = new GameMap(id === 'page' ? PAGE : id === 'jump' ? jump(way) : { tabs, power, lift, offline, metro, cloud, desk, rack, shelf }[id]())));
  return m;
}
/** Those that take a good deal longer, and about how many minutes each takes. */
export const LENGTH: Record<MapId, { long: boolean; mins: number }> = { page: { long: false, mins: 3 }, tabs: { long: false, mins: 2 }, power: { long: false, mins: 3 }, desk: { long: false, mins: 4 }, rack: { long: false, mins: 4 }, shelf: { long: false, mins: 4 }, lift: { long: true, mins: 6 }, jump: { long: true, mins: 5 }, offline: { long: true, mins: 7 }, metro: { long: true, mins: 15 }, cloud: { long: true, mins: 20 } };
