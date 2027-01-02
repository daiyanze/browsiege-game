// Maps that are one place to hold out in: nobody has to get anywhere, everybody looks for a good spot, bars its doors and is still human
// when the time is up. Rows count from the upper wall here; on the map there is solid rock above it.
import { at, prop, type MapId, type Plan, type Prop, type Rect, type Say } from './map';

const TOP = 5;
type Cells = [number, number];
interface Arena {
  /** Walls inside, walls to shoot through, doors to bar, and wide gaps with the firm ground in them. */
  walls: Rect[]; slits: Rect[]; doors: Rect[]; gaps?: Rect[]; isles?: Rect[];
  props: Prop[]; pickups: [Plan['pickups'][number][0], number, number][];
  start: Rect;
  /** Where teammates like to stand; the middle of each has to be somewhere to stand. */
  spots: Rect[];
  /** Zombies come from `vents` all the time and from `late` ones in the last minute, which are where people like to stand. */
  vents: Cells[]; late: Cells[];
  rate: number; /** How thick the popups come, as a share of the usual. */ tide?: number; word: number; looks: Plan['looks'];
}
const MINS = 4;
function arena(id: MapId & Say, a: Arena): Plan {
  const dn = <T extends Rect>(q: T): T => ({ ...q, r: q.r + TOP });
  const whole = dn(at(1, 1, 28, 24));
  return {
    id, rows: 36, start: dn(a.start), startGate: null, rooms: [whole], walls: a.walls.map(dn), gaps: (a.gaps ?? []).map(dn), isles: (a.isles ?? []).map(dn), holes: [],
    props: [...a.props, ...a.slits.map((q) => prop('slit', q.c, q.r, q.w, q.h))].map(dn),
    stages: [{
      kind: 'stand', say: id, zone: whole, post: dn(a.start), time: MINS * 60, gate: null, crash: 36, rooms: a.spots.map(dn), bars: a.doors.map(dn), rate: a.rate, cap: 26,
      vents: [...a.vents.map(([c, r]): [number, number, number] => [c, r + TOP, 0]), ...a.late.map(([c, r]): [number, number, number] => [c, r + TOP, 1 - 1 / MINS])],
    }],
    pickups: a.pickups.map(([k, c, r]) => [k, c, r + TOP]), lurkers: [[]], pad: null, exit: 'full', firsts: 3, tide: a.tide ?? 0.6, more: 1.5, looks: a.looks,
    floor: [[a.word, 15, TOP + 13, 120]], arrows: [],
  };
}
const box = (c: number, r: number, w: number, h: number, up = 1): Prop => prop('box', c, r, w, h, '', up);

/** Out in the open, with a good place in every corner: two rooms with one door, a pile three boxes high, and ground behind a gap. */
export const desk = (): Plan => arena('desk', {
  walls: [at(7, 1, 1, 4), at(7, 8, 1, 2), at(1, 9, 7, 1), at(1, 16, 8, 1), at(8, 16, 1, 3), at(8, 22, 1, 3)],
  slits: [at(4, 9, 2, 1), at(7, 2, 1, 2), at(4, 16, 2, 1), at(8, 23, 1, 1)],
  doors: [at(7, 5, 1, 3), at(8, 19, 1, 3)],
  gaps: [at(20, 16, 9, 2), at(20, 18, 2, 7)], isles: [at(20, 20, 2, 2), at(24, 16, 2, 2)],
  props: [
    box(21, 4, 3, 2), box(24, 4, 5, 2), box(24, 2, 2, 2, 2), box(26, 2, 3, 2, 3),
    box(12, 6, 3, 1), box(15, 11, 3, 2), box(11, 17, 3, 1), box(4, 12, 2, 1), box(3, 22, 2, 2), box(24, 20, 3, 2), box(14, 21, 2, 1), box(22, 9, 2, 1), box(2, 5, 1, 2),
    prop('ad', 26, 8, 3, 2, '广告'), prop('image', 26, 13, 3, 2), prop('comment', 16, 4, 3, 1, '有人吗？'), prop('chart', 14, 15, 3, 1),
  ],
  pickups: [['gun', 11, 3], ['gun', 24, 7], ['gun', 11, 20], ['gun', 17, 23], ['gun', 18, 8], ['freeze', 3, 2], ['wall', 2, 18], ['nade', 23, 23], ['freeze', 28, 11], ['wall', 20, 2]],
  start: at(9, 6, 12, 9), spots: [at(2, 2, 5, 6), at(24, 2, 5, 2), at(3, 17, 5, 4), at(22, 22, 6, 3), at(26, 10, 3, 3)],
  vents: [[14, 2], [2, 14], [23, 13], [15, 23], [10, 13], [19, 14]], late: [[5, 2], [6, 23], [23, 19], [22, 7]],
  rate: 1.7, word: 17, looks: [0, 99, 99],
});
/** Rooms along two aisles. Nearly every room has two or three doors, and all of them can be barred. */
export const rack = (): Plan => arena('rack', {
  walls: [
    at(1, 8, 3, 1), at(7, 8, 6, 1), at(16, 8, 6, 1), at(25, 8, 4, 1), at(10, 1, 1, 2), at(10, 5, 1, 3), at(19, 1, 1, 3), at(19, 6, 1, 2),
    at(1, 17, 4, 1), at(8, 17, 5, 1), at(16, 17, 7, 1), at(26, 17, 3, 1), at(10, 18, 1, 2), at(10, 22, 1, 3), at(19, 18, 1, 3), at(19, 23, 1, 2),
    at(9, 11, 4, 1), at(16, 11, 5, 1), at(9, 14, 4, 1), at(16, 14, 5, 1), at(9, 12, 1, 2), at(20, 12, 1, 2),
  ],
  slits: [at(8, 8, 2, 1), at(17, 8, 2, 1), at(20, 8, 2, 1), at(2, 17, 2, 1), at(11, 17, 2, 1), at(20, 17, 2, 1), at(10, 11, 2, 1), at(17, 11, 2, 1), at(10, 14, 2, 1), at(17, 14, 2, 1)],
  doors: [at(4, 8, 3, 1), at(13, 8, 3, 1), at(22, 8, 3, 1), at(10, 3, 1, 2), at(19, 4, 1, 2), at(5, 17, 3, 1), at(13, 17, 3, 1), at(23, 17, 3, 1), at(10, 20, 1, 2), at(19, 21, 1, 2), at(13, 11, 3, 1), at(13, 14, 3, 1)],
  props: [
    box(1, 3, 2, 2), box(1, 1, 2, 2, 2), box(7, 2, 2, 1), box(12, 2, 4, 1), box(22, 2, 3, 1), box(26, 5, 2, 1), box(2, 22, 3, 2), box(13, 22, 4, 1), box(23, 22, 3, 2), box(26, 22, 3, 2, 2),
    box(3, 12, 3, 1), box(24, 12, 3, 1),
  ],
  pickups: [['gun', 7, 5], ['gun', 17, 5], ['gun', 27, 2], ['gun', 2, 19], ['gun', 17, 20], ['gun', 27, 19], ['freeze', 11, 12], ['wall', 18, 13], ['nade', 12, 5], ['freeze', 21, 23], ['wall', 8, 23]],
  start: at(1, 9, 28, 8), spots: [at(3, 2, 6, 5), at(12, 3, 6, 4), at(21, 3, 6, 4), at(11, 12, 8, 2), at(3, 18, 6, 4), at(12, 18, 6, 4), at(20, 18, 7, 3)],
  vents: [[1, 10], [28, 10], [1, 15], [28, 15], [14, 9], [14, 16]], late: [[8, 6], [12, 7], [27, 6], [8, 19], [12, 23], [21, 20]],
  rate: 1.7, word: 18, looks: [0, 0, 99],
});
/** All of it is about jumping: what is worth standing on takes two or three jumps in a row, and zombies can jump as well. */
export const shelf = (): Plan => arena('shelf', {
  walls: [], slits: [at(13, 22, 1, 3), at(16, 22, 1, 3)], doors: [],
  gaps: [at(1, 11, 5, 4), at(24, 11, 5, 4)], isles: [at(2, 12, 2, 2), at(26, 12, 2, 2)],
  props: [
    box(4, 4, 2, 2), box(6, 4, 4, 2, 2), box(10, 4, 2, 2), box(18, 4, 2, 2), box(20, 4, 4, 2, 2), box(24, 4, 2, 2),
    box(10, 10, 10, 1), box(10, 11, 2, 4), box(18, 11, 2, 4), box(10, 15, 10, 1), box(12, 11, 6, 1, 2), box(12, 12, 2, 2, 2), box(16, 12, 2, 2, 2), box(12, 14, 6, 1, 2), box(14, 12, 2, 2, 3),
    box(4, 20, 2, 2), box(6, 20, 3, 2, 2), box(9, 20, 2, 2), box(19, 20, 2, 2), box(21, 20, 3, 2, 2), box(24, 20, 2, 2),
    box(14, 7, 2, 1), box(14, 18, 2, 1), prop('image', 7, 8, 2, 1), prop('image', 21, 8, 2, 1),
  ],
  pickups: [['gun', 8, 2], ['gun', 21, 2], ['gun', 3, 9], ['gun', 26, 17], ['gun', 12, 18], ['gun', 7, 23], ['freeze', 3, 13], ['wall', 26, 13], ['nade', 15, 23], ['freeze', 22, 23], ['wall', 17, 8]],
  start: at(2, 6, 26, 4), spots: [at(6, 4, 4, 2), at(20, 4, 4, 2), at(14, 12, 2, 2), at(21, 20, 3, 2), at(6, 20, 3, 2), at(2, 12, 2, 2), at(14, 22, 2, 3)],
  vents: [[14, 2], [2, 8], [27, 8], [2, 18], [27, 18], [11, 23], [18, 23]], late: [[10, 7], [19, 7], [14, 24], [8, 18], [22, 18]],
  rate: 1.7, tide: 0.4, word: 19, looks: [99, 99, 99],
});
