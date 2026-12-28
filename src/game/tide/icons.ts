// Pictures of the items in the shop, 16 by 16 pixels each before the outline.
import { BoostDef } from '../mod/api';
import { Rect, rectPic } from './arms';
import { Pic, pixelPic } from './art';
import { BoostId } from './data';

const DARK = '#3b4358';
const GREY = '#8a93a6';
const SILVER = '#c9d2e6';
const WHITE = '#ffffff';
const PAPER = '#eef2ff';
const SHADE = '#aab3c5';
const CYAN = '#3df5ff';
const BLUE = '#3f7be0';
const SKY = '#8fb0ff';
const RED = '#d43c2c';
const PINK = '#ff9a9a';
const HEART = '#ff4d4d';
const GREEN = '#5dbb6a';
const MINT = '#b2f0a8';
const PINE = '#3a8a4c';
const YELLOW = '#ffe14d';
const ORANGE = '#ff9a3d';
const GOLD = '#ffb03d';
const VIOLET = '#5b3fd6';
const LILAC = '#8f7bff';

/** A slanted line of single pixels, two wide. */
const slope = (color: string, x: number, y: number, n: number, dx: 1 | -1, w = 2): Rect[] => Array.from({ length: n }, (_, i): Rect => [color, x + i * dx, y + i, w, 1]);
const heart = (x: number, y: number, color = HEART): Rect[] => [[color, x, y, 2, 2], [color, x + 3, y, 2, 2], [color, x, y + 1, 5, 2], [color, x + 1, y + 3, 3, 1], [color, x + 2, y + 4, 1, 1]];
const plus = (x: number, y: number, color: string): Rect[] => [[color, x + 1, y, 2, 4], [color, x, y + 1, 4, 2]];
/** A key of a keyboard. */
const cap = (top: string, side: string): Rect[] => [[side, 1, 2, 14, 13], [top, 2, 2, 12, 10], [WHITE, 2, 2, 12, 1]];
const page = (color: string, bar: string): Rect[] => [[color, 1, 2, 14, 12], [bar, 1, 2, 14, 3], [WHITE, 11, 3, 1, 1], [WHITE, 13, 3, 1, 1]];

const ART: Record<BoostId, Rect[]> = {
  // Attack
  damage: [[YELLOW, 1, 13, 14, 2], ...slope(WHITE, 5, 1, 1, 1, 4), [WHITE, 4, 3, 3, 3], [WHITE, 5, 2, 4, 1], [WHITE, 8, 3, 3, 3], [WHITE, 3, 6, 3, 5], [WHITE, 9, 6, 3, 5], [WHITE, 5, 7, 5, 2], [SHADE, 3, 10, 3, 1], [SHADE, 9, 10, 3, 1]],
  haste: [[DARK, 2, 2, 12, 12], [GREY, 2, 2, 12, 1], [SILVER, 0, 4, 2, 1], [SILVER, 0, 7, 2, 1], [SILVER, 0, 10, 2, 1], [SILVER, 14, 4, 2, 1], [SILVER, 14, 7, 2, 1], [SILVER, 14, 10, 2, 1], [YELLOW, 8, 3, 2, 3], [YELLOW, 6, 5, 3, 3], [YELLOW, 5, 7, 6, 1], [YELLOW, 7, 8, 3, 2], [YELLOW, 6, 10, 2, 3]],
  crit: [[VIOLET, 5, 1, 6, 14], [VIOLET, 3, 2, 8, 12], [VIOLET, 1, 5, 6, 6], [YELLOW, 4, 2, 5, 12], [YELLOW, 2, 5, 5, 6], [YELLOW, 7, 1, 3, 2], [YELLOW, 7, 13, 3, 2], [YELLOW, 9, 12, 4, 2], [YELLOW, 9, 2, 3, 1], [DARK, 7, 4, 6, 7], [WHITE, 12, 3, 1, 3], [WHITE, 11, 4, 3, 1], [WHITE, 10, 8, 1, 1]],
  range: [[DARK, 1, 3, 14, 9], [BLUE, 2, 4, 12, 7], [SKY, 2, 4, 12, 1], [GREY, 6, 12, 4, 2], [SILVER, 4, 14, 8, 1], [WHITE, 4, 7, 8, 1], [WHITE, 3, 7, 1, 1], [WHITE, 4, 6, 1, 3], [WHITE, 11, 6, 1, 3], [WHITE, 12, 7, 1, 1]],
  boldLine: [[PAPER, 2, 1, 12, 14], [SHADE, 2, 13, 12, 2], [SHADE, 4, 3, 8, 1], [RED, 3, 5, 10, 3], [PINK, 3, 5, 10, 1], [SHADE, 4, 9, 8, 1], [SHADE, 4, 11, 5, 1]],
  hotKey: [...cap(PAPER, SHADE), [BLUE, 6, 4, 4, 1], [BLUE, 5, 4, 1, 1], [BLUE, 6, 5, 1, 5], [BLUE, 9, 5, 1, 5], [BLUE, 4, 5, 9, 1], [BLUE, 4, 8, 9, 1]],
  multi: [[DARK, 1, 6, 11, 9], [SILVER, 1, 6, 5, 1], [GREY, 1, 7, 11, 1], [BLUE, 3, 3, 11, 9], [SKY, 3, 3, 5, 1], [SILVER, 3, 4, 11, 1], [PAPER, 5, 1, 10, 9], [ORANGE, 5, 1, 5, 2], [SHADE, 7, 5, 6, 1], [SHADE, 7, 7, 4, 1]],
  autoClick: [[PAPER, 4, 3, 8, 12], [SHADE, 4, 13, 8, 2], [ORANGE, 4, 3, 4, 5], [DARK, 8, 3, 1, 5], [SHADE, 4, 8, 8, 1], [CYAN, 1, 2, 2, 1], [CYAN, 2, 0, 1, 1], [CYAN, 13, 2, 2, 1], [CYAN, 13, 0, 1, 1], [CYAN, 6, 0, 1, 2], [CYAN, 9, 0, 1, 2]],
  redDot: [[PAPER, 1, 4, 13, 11], [SHADE, 1, 13, 13, 2], ...slope(SHADE, 2, 6, 5, 1, 1), ...slope(SHADE, 12, 6, 5, -1, 1), [HEART, 9, 0, 6, 7], [HEART, 8, 1, 8, 5], [PINK, 9, 1, 2, 1], [WHITE, 11, 2, 2, 3]],
  forceQuit: [[RED, 2, 2, 12, 12], [PINK, 2, 2, 12, 1], ['#8c1f16', 2, 13, 12, 1], ...slope(WHITE, 4, 4, 7, 1), ...slope(WHITE, 10, 4, 7, -1)],
  adminMode: [[GOLD, 1, 5, 2, 8], [GOLD, 7, 3, 2, 10], [GOLD, 13, 5, 2, 8], [GOLD, 3, 8, 10, 5], [YELLOW, 4, 7, 2, 2], [YELLOW, 10, 7, 2, 2], [RED, 1, 3, 2, 2], [RED, 7, 1, 2, 2], [RED, 13, 3, 2, 2], [YELLOW, 1, 13, 14, 2], [BLUE, 7, 10, 2, 2]],
  // Defence
  maxHp: [...heart(2, 2).map(([c, x, y, w, h]): Rect => [c, x * 2 - 2, y * 2 - 2, w * 2 + 1, h * 2 + 1]), [PINK, 4, 3, 2, 2], ...plus(6, 5, WHITE)],
  armor: [['#c9693f', 1, 3, 14, 12], ['#e8956b', 1, 3, 14, 1], [SILVER, 1, 7, 14, 1], [SILVER, 1, 11, 14, 1], [SILVER, 5, 3, 1, 4], [SILVER, 11, 3, 1, 4], [SILVER, 3, 8, 1, 3], [SILVER, 13, 8, 1, 3], [SILVER, 5, 12, 1, 3], [SILVER, 11, 12, 1, 3], [GOLD, 6, 6, 5, 6], [YELLOW, 7, 5, 3, 8], [ORANGE, 8, 7, 1, 4]],
  dodge: [[DARK, 4, 2, 8, 4], [GREY, 4, 2, 8, 1], [DARK, 1, 6, 14, 2], [VIOLET, 4, 5, 8, 1], [SILVER, 2, 10, 5, 4], [SILVER, 9, 10, 5, 4], [CYAN, 3, 11, 3, 2], [CYAN, 10, 11, 3, 2], [SILVER, 7, 11, 2, 1]],
  calm: [[GREEN, 6, 7, 4, 8], [MINT, 6, 7, 1, 8], [PINE, 1, 11, 3, 4], [GREEN, 11, 3, 4, 12], [MINT, 11, 3, 1, 12], [GREEN, 1, 11, 4, 4], [MINT, 1, 11, 1, 4], [CYAN, 3, 1, 3, 5], [CYAN, 1, 5, 7, 1], [CYAN, 2, 6, 5, 1], [CYAN, 3, 7, 3, 1], [CYAN, 4, 8, 1, 1]],
  passLock: [[SILVER, 4, 1, 8, 2], [SILVER, 3, 2, 2, 6], [SILVER, 11, 2, 2, 6], [GOLD, 2, 7, 12, 8], [YELLOW, 2, 7, 12, 1], [ORANGE, 2, 14, 12, 1], [DARK, 7, 9, 2, 2], [DARK, 7, 11, 2, 2]],
  twoFactor: [[BLUE, 3, 1, 10, 14], [SKY, 3, 1, 10, 1], [WHITE, 4, 3, 8, 9], [GREEN, 10, 5, 1, 2], ...slope(GREEN, 9, 7, 3, -1, 1), [GREEN, 6, 8, 1, 1], [GREEN, 5, 7, 1, 1], [WHITE, 7, 13, 2, 1]],
  sandBox: [['#e8c07a', 2, 7, 12, 4], ['#f7dda6', 5, 5, 6, 2], ['#f7dda6', 3, 7, 10, 1], [ORANGE, 0, 10, 16, 5], [GOLD, 0, 10, 16, 1], ['#b5642a', 0, 14, 16, 1], [RED, 11, 1, 1, 6], [HEART, 12, 1, 3, 3]],
  fireWall: [[RED, 1, 9, 14, 6], [PINK, 1, 9, 14, 1], ['#8c1f16', 1, 12, 14, 1], ['#8c1f16', 5, 9, 1, 3], ['#8c1f16', 11, 9, 1, 3], ['#8c1f16', 8, 13, 1, 2], [ORANGE, 3, 4, 10, 5], [ORANGE, 4, 2, 2, 2], [ORANGE, 8, 1, 2, 3], [ORANGE, 11, 3, 1, 1], [YELLOW, 5, 5, 6, 4], [YELLOW, 8, 3, 1, 2], [WHITE, 7, 7, 2, 2]],
  backupDisk: [[VIOLET, 2, 2, 12, 12], [LILAC, 2, 2, 12, 1], [SILVER, 5, 2, 6, 4], [DARK, 8, 3, 2, 2], [WHITE, 4, 8, 8, 6], ...plus(6, 9, GREEN)],
  // Healing
  regen: [[SKY, 3, 1, 9, 2], [BLUE, 1, 3, 3, 8], [BLUE, 2, 2, 3, 3], [BLUE, 3, 11, 3, 3], [BLUE, 5, 13, 7, 2], [BLUE, 11, 10, 3, 4], [SKY, 11, 2, 2, 3], [SKY, 9, 5, 6, 1], [SKY, 10, 6, 4, 1], [SKY, 11, 7, 2, 1], ...heart(5, 6)],
  recycleBin: [[GREEN, 3, 5, 10, 10], [MINT, 3, 5, 1, 10], [PINE, 2, 3, 12, 2], [PINE, 6, 1, 4, 2], ...heart(6, 8)],
  autoFill: [[PAPER, 1, 2, 14, 5], [SHADE, 1, 6, 14, 1], [BLUE, 3, 4, 6, 1], [PAPER, 1, 9, 14, 5], [SHADE, 1, 13, 14, 1], [BLUE, 3, 11, 2, 1], [DARK, 6, 10, 1, 3], ...heart(9, 8)],
  softReload: [...page(DARK, GREY), [MINT, 5, 6, 6, 1], [MINT, 4, 7, 1, 4], [MINT, 5, 11, 5, 1], [MINT, 10, 9, 1, 2], [MINT, 11, 5, 1, 3], [MINT, 9, 7, 3, 1]],
  hardReset: [[GREEN, 4, 2, 2, 2], [GREEN, 10, 2, 2, 2], [GREEN, 2, 4, 3, 8], [GREEN, 11, 4, 3, 8], [GREEN, 3, 11, 4, 2], [GREEN, 9, 11, 4, 2], [GREEN, 5, 13, 6, 2], [MINT, 2, 4, 1, 7], [MINT, 4, 2, 1, 1], [MINT, 7, 0, 2, 8]],
  // Moving
  speed: [[GREY, 7, 6, 2, 9], [SILVER, 7, 6, 1, 9], [DARK, 5, 14, 6, 1], [CYAN, 6, 3, 4, 3], [CYAN, 3, 2, 1, 5], [CYAN, 12, 2, 1, 5], [BLUE, 1, 1, 1, 7], [BLUE, 14, 1, 1, 7]],
  deskLink: [[SKY, 1, 1, 14, 14], [BLUE, 1, 12, 14, 3], [WHITE, 3, 7, 7, 7], [DARK, 5, 8, 4, 1], [DARK, 8, 8, 1, 4], ...slope(DARK, 7, 9, 4, -1, 1), [YELLOW, 11, 3, 2, 2], [WHITE, 3, 3, 2, 1]],
  turboMode: [[HEART, 6, 1, 4, 3], [SILVER, 5, 3, 6, 8], [WHITE, 5, 3, 1, 8], [CYAN, 7, 5, 2, 2], [HEART, 3, 8, 2, 4], [HEART, 11, 8, 2, 4], [GREY, 6, 11, 4, 1], [ORANGE, 5, 12, 6, 2], [YELLOW, 6, 12, 4, 1], [YELLOW, 7, 14, 2, 2]],
  backKey: [...cap(BLUE, '#2f5fb0'), [WHITE, 6, 6, 6, 2], [WHITE, 5, 5, 2, 4], [WHITE, 4, 6, 1, 2], [WHITE, 7, 4, 1, 6]],
  preLoad: [...page(PAPER, BLUE), [DARK, 3, 8, 10, 3], [GREEN, 3, 8, 7, 3], [MINT, 3, 8, 7, 1]],
  // Bytes and risks
  magnet: [[RED, 2, 1, 4, 9], [RED, 10, 1, 4, 9], [RED, 3, 9, 10, 4], [RED, 5, 12, 6, 2], [PINK, 2, 4, 1, 6], [SILVER, 2, 1, 4, 3], [SILVER, 10, 1, 4, 3], [WHITE, 2, 1, 4, 1], [WHITE, 10, 1, 4, 1]],
  saleCode: [[GOLD, 1, 4, 14, 8], ['#ffd98a', 1, 4, 14, 1], [WHITE, 10, 5, 1, 1], [WHITE, 10, 7, 1, 1], [WHITE, 10, 9, 1, 1], [WHITE, 10, 11, 1, 1], [RED, 3, 6, 2, 2], [RED, 7, 9, 2, 2], ...slope(RED, 7, 6, 4, -1, 1)],
  cashBack: [[YELLOW, 4, 4, 8, 8], [YELLOW, 5, 3, 6, 10], [GOLD, 5, 12, 6, 1], [GOLD, 11, 5, 1, 6], [ORANGE, 7, 5, 2, 6], [ORANGE, 6, 6, 4, 1], [ORANGE, 6, 9, 4, 1], [GREEN, 1, 2, 7, 1], [GREEN, 1, 3, 1, 5], [GREEN, 0, 6, 3, 1], [GREEN, 8, 14, 7, 1], [GREEN, 14, 8, 1, 6], [GREEN, 13, 9, 3, 1]],
  thirdParty: [['#c98a4a', 4, 2, 8, 13], ['#c98a4a', 2, 4, 12, 9], ['#e8b674', 4, 2, 6, 1], ['#e8b674', 2, 4, 1, 6], ['#6b3f1d', 5, 5, 2, 2], ['#6b3f1d', 10, 7, 2, 2], ['#6b3f1d', 6, 10, 2, 2], ['#6b3f1d', 11, 11, 1, 1], ['#0b0f1a', 11, 2, 3, 3]],
  forYou: [[LILAC, 1, 1, 14, 14], [VIOLET, 1, 13, 14, 2], [YELLOW, 7, 2, 2, 10], [YELLOW, 3, 5, 10, 3], [YELLOW, 5, 4, 6, 6], [YELLOW, 4, 10, 3, 2], [YELLOW, 9, 10, 3, 2], [WHITE, 7, 4, 1, 3]],
  // The second batch
  zoomIn: [[SILVER, 4, 1, 6, 1], [SILVER, 4, 10, 6, 1], [SILVER, 1, 3, 2, 6], [SILVER, 11, 3, 2, 6], [SILVER, 2, 2, 2, 2], [SILVER, 10, 2, 2, 2], [SILVER, 2, 8, 2, 2], [SILVER, 10, 8, 2, 2], [CYAN, 4, 3, 6, 6], [CYAN, 3, 4, 8, 4], [WHITE, 6, 4, 2, 4], [WHITE, 5, 5, 4, 2], ...slope(ORANGE, 11, 10, 4, 1), [ORANGE, 13, 13, 2, 2]],
  doubleClick: [[WHITE, 5, 5, 2, 9], [WHITE, 7, 6, 1, 7], [WHITE, 8, 7, 1, 5], [WHITE, 9, 8, 1, 4], [WHITE, 10, 9, 1, 3], [WHITE, 11, 10, 2, 1], [WHITE, 8, 12, 2, 3], [CYAN, 1, 4, 2, 5], [CYAN, 3, 2, 2, 2], [CYAN, 5, 1, 4, 1], [YELLOW, 9, 3, 2, 2], [YELLOW, 11, 5, 2, 3]],
  shareBtn: [[PAPER, 1, 6, 9, 9], [SHADE, 1, 13, 9, 2], [GREEN, 5, 5, 2, 6], [GREEN, 6, 4, 5, 2], [GREEN, 10, 1, 2, 8], [GREEN, 12, 2, 1, 6], [GREEN, 13, 3, 1, 4], [GREEN, 14, 4, 1, 2], [MINT, 6, 4, 5, 1]],
  fanCount: [[ORANGE, 2, 2, 4, 4], [ORANGE, 1, 7, 6, 5], [SKY, 10, 2, 4, 4], [SKY, 9, 7, 6, 5], ['#ffd7b0', 6, 4, 4, 4], [HEART, 4, 9, 8, 6], [PINK, 4, 9, 8, 1], [WHITE, 7, 10, 2, 4], [WHITE, 6, 11, 4, 2]],
  lowBattery: [[SILVER, 1, 4, 12, 9], [DARK, 2, 5, 10, 7], [SILVER, 13, 7, 2, 3], [HEART, 3, 6, 3, 5], [PINK, 3, 6, 3, 1], [YELLOW, 9, 5, 1, 2], [YELLOW, 8, 7, 3, 1], [YELLOW, 8, 8, 1, 1], [YELLOW, 8, 9, 1, 2]],
  dockStation: [[DARK, 1, 9, 14, 5], [GREY, 1, 9, 14, 1], [CYAN, 3, 11, 2, 1], [SILVER, 6, 11, 3, 2], [SILVER, 10, 11, 3, 2], [PAPER, 5, 1, 6, 5], [SHADE, 5, 5, 6, 1], [YELLOW, 7, 6, 2, 3], ...plus(6, 1, GREEN)],
  bookMark: [[BLUE, 2, 1, 12, 14], [SKY, 2, 1, 12, 1], [PAPER, 4, 12, 10, 2], [HEART, 6, 1, 4, 9], [HEART, 6, 10, 1, 1], [HEART, 9, 10, 1, 1], [PINK, 6, 1, 1, 9]],
  muteKey: [[SILVER, 1, 6, 3, 4], [SILVER, 4, 5, 1, 6], [SILVER, 5, 4, 1, 8], [SILVER, 6, 2, 2, 12], [WHITE, 6, 2, 1, 12], ...slope(HEART, 9, 5, 6, 1), ...slope(HEART, 14, 5, 6, -1)],
  highPing: [[HEART, 2, 10, 2, 5], [ORANGE, 5, 7, 2, 8], [GREY, 8, 4, 2, 11], [GREY, 11, 1, 2, 14], [VIOLET, 9, 8, 6, 6], [LILAC, 9, 8, 6, 1], [WHITE, 11, 9, 1, 3], [WHITE, 12, 11, 2, 1]],
  cloudSync: [[WHITE, 5, 2, 6, 3], [WHITE, 3, 4, 10, 4], [WHITE, 1, 6, 14, 4], [SKY, 1, 9, 14, 1], ...heart(5, 10), [CYAN, 2, 11, 1, 2], [CYAN, 13, 11, 1, 2]],
  mousePad: [[VIOLET, 1, 4, 14, 11], [LILAC, 1, 4, 14, 1], ['#3f2aa0', 1, 13, 14, 2], [PAPER, 5, 5, 6, 7], [PAPER, 6, 4, 4, 9], [SHADE, 5, 10, 6, 2], [DARK, 8, 5, 1, 3], [CYAN, 7, 1, 2, 3]],
  piggyBank: [[PINK, 2, 5, 11, 7], [PINK, 12, 6, 3, 4], ['#d9707a', 14, 7, 1, 2], [PINK, 9, 3, 2, 2], ['#d9707a', 2, 11, 11, 1], ['#d9707a', 3, 12, 2, 3], ['#d9707a', 10, 12, 2, 3], [DARK, 11, 6, 1, 2], [YELLOW, 5, 1, 4, 3], [GOLD, 5, 4, 4, 1], [PINK, 0, 6, 2, 1]],
  popupSub: [[YELLOW, 7, 1, 2, 2], [YELLOW, 5, 3, 6, 3], [YELLOW, 4, 5, 8, 6], [WHITE, 5, 4, 1, 5], [GOLD, 2, 11, 12, 2], [ORANGE, 7, 13, 2, 2], [HEART, 10, 1, 5, 5], [WHITE, 12, 2, 1, 2], [WHITE, 12, 4, 1, 1]],
};

/** A mod's item without a picture: a closed box. */
const BOX: Rect[] = [['#c98a4a', 1, 4, 14, 11], ['#e8b674', 1, 4, 14, 2], ['#a06a34', 1, 13, 14, 2], [PAPER, 7, 4, 2, 7]];

const cache = new Map<unknown, Pic>();

export function itemPic(id: string, own?: BoostDef): Pic {
  const key = own ? own.picture || BOX : id;
  let pic = cache.get(key);
  if (!pic) {
    pic = own?.picture ? pixelPic(own.picture) : rectPic(16, 16, own ? BOX : ART[id as BoostId], 1);
    cache.set(key, pic);
  }
  return pic;
}
