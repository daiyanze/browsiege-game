// Names of what can be bought, as in the popup tide. Only Chinese for now.
import type { Buy } from './data';

type Words = Record<Buy, string> & { about: Record<Buy, string> };
export const T: Words = {
  hammer: 'DEL 键锤', pistol: 'Ping 手枪', spread: '粘贴霰弹', lagGun: '卡顿枪', loadBeam: '加载条光束', pinMine: '置顶图钉', armor: '护甲', tool: '解压工具',
  about: {
    hammer: '贴身横扫，打退敌人，背后一锤倒',
    pistol: '射程远，点一下打一发',
    spread: '一次五发，贴近最狠',
    lagGun: '按住连发，打中的人会变慢',
    loadBeam: '先读条再发射，穿过掩体和人，右键开镜',
    pinMine: '丢在地上，敌人踩上就炸',
    armor: '子弹和图钉的伤害少三成',
    tool: '拆炸弹的时间减半',
  },
};
