// What "占线" says. Only Chinese for now. The names of the weapons are those of the unpacking.
import { T } from '../unpack/words';
import type { Gear, GunId } from './data';

export const gun = (g: GunId): [name: string, about: string] => MINE[g] ?? T[g];
/** What does something else here than there. */
const MINE: Partial<Record<GunId, [string, string]>> = {
  errorNade: ['报错手雷', '扔出去 1.6 秒后爆炸，带 2 个'],
  whitePage: ['白屏闪光', '看到的敌人眼前一片白，带 2 个'],
  mosaic: ['马赛克烟雾', '挡住视线 16 秒，带 2 个'],
  pinMine: ['置顶图钉', '丢在地上，敌人踩上就炸，带 3 个'],
};
export const GEARS: Record<Gear, [name: string, about: string, sign: string]> = {
  armor: ['护甲', '身体少受三成伤害', '🛡'],
  helmet: ['护甲加头盔', '头和身体都少受三成，走得慢一点', '⛑'],
  night: ['夜间模式', '白屏减半，按 N 看穿烟雾', '🌙'],
  tool: ['解压工具', '看得见敌人的图钉，踩不响，按住 E 拆掉', '🔧'],
};
