// Names of what can be bought, and of the shelves. Only Chinese for now.
import type { Buy, Shelf } from './data';

export const SHELF: Record<Shelf, string> = { pistols: '手枪', shotguns: '霰弹枪', smgs: '冲锋枪', rifles: '步枪', snipers: '狙击枪', machine: '机枪', gear: '投掷物和装备' };

/** Name, and what it is good for. */
export const T: Record<Buy, [name: string, about: string]> = {
  hammer: ['DEL 键锤', '贴身横扫，背后一锤倒'],
  popGun: ['弹窗手枪', '弹匣大，右键切换三连发'],
  pistol: ['Ping 手枪', '准，右键装消音器'],
  tabGun: ['标签页手枪', '伤害和速度都均衡'],
  capsLock: ['大写锁定', '一发很重，后坐力大'],
  cookieGun: ['Cookie 手枪', '几乎无视护甲'],
  copyPaste: ['复制粘贴双枪', '两把一起打，30 发'],
  spread: ['粘贴霰弹', '贴近一枪一个'],
  massMail: ['群发霰弹', '按住连发的霰弹'],
  noTrace: ['无痕冲锋枪', '自带消音，听不见'],
  spamGun: ['垃圾邮件枪', '射速快，打远了会散'],
  refresher: ['刷新冲锋枪', '便宜又稳'],
  loader: ['下载冲锋枪', '每发更重，射速慢'],
  endless: ['无限滚动', '50 发弹匣，射速最快'],
  lagGun: ['卡顿枪', '爆头必倒，打中会变慢'],
  patcher: ['补丁步枪', '很稳，右键装消音器'],
  magnifier: ['放大镜步枪', '右键放大瞄准'],
  searchBox: ['搜索框步枪', '右键放大瞄准，最准'],
  cursor: ['光标狙击枪', '轻便，拿着跑得快'],
  loadBeam: ['加载条光束', '先读条，一发倒，穿过掩体'],
  crawler: ['爬虫连狙', '连发的狙击枪，很重'],
  firewall: ['防火墙连狙', '连发的狙击枪，30 发'],
  flooder: ['洪水机枪', '100 发不用换弹'],
  errorNade: ['报错手雷', '扔出去 1.6 秒后爆炸'],
  whitePage: ['白屏闪光', '看到的敌人眼前一片白'],
  mosaic: ['马赛克烟雾', '挡住视线 16 秒'],
  pinMine: ['置顶图钉', '丢在地上，敌人踩上就炸'],
  armor: ['护甲', '身体少受三成伤害'],
  helmet: ['护甲加头盔', '头和身体都少受三成'],
  tool: ['解压工具', '拆炸弹的时间减半'],
  night: ['夜间模式', '白屏减半，按 N 看穿烟雾'],
};
