// Every word of the climb. Only Chinese so far: the game is still a try-out.
export const NAME = '回到顶部';
export const T = {
  count: (n: number) => `${n}`, go: '往上爬！',
  rank: (n: number, of: number) => `第 ${n} 名 / ${of}`, short: (n: number, of: number) => `${n} / ${of}`,
  hurry: (name: string, n: number) => `${name}到顶了！还剩 ${n} 秒`, hurryShort: (n: number) => `还剩 ${n} 秒`, mine: (n: number) => `你到顶了！其他人还剩 ${n} 秒`,
  up: (n: number) => `你到顶了，第 ${n} 名`,
  floor: (n: number) => `${n} 层`, start: '起点', top: '顶部', you: '你',
  racers: (n: number) => `${n} 人`, about: (secs: number) => (secs < 60 ? `第一名大约 ${Math.round(secs / 5) * 5} 秒到顶` : `第一名大约 ${Math.round(secs / 30) / 2} 分钟到顶`),
  best: (t: string) => `你的最快：${t}`, none: '还没到过顶',
  limitOn: '第一个人到顶后，其他人还剩 10 秒', limitOff: '一直比到所有人到顶',
  won: '第一个到顶！', placed: (n: number) => `第 ${n} 名`, late: '时间到，没赶上',
  time: (t: string) => `用时 ${t}`, record: '新的最快纪录', reached: (n: number) => `爬到 ${n} 层`, unfinished: (n: number) => `未完成 · ${n} 层`,
  popup: '限时优惠！', expand: '展开',
  tips: ['跳两次才够得着高处的平台', '碰到滚动条、链接串或网线，按住 {up} 往上爬', '踩到别人头上能弹得更高', '灰色的格子站一秒就会碎', '每 5 层有一整层实地，掉不过去', '红色的“展开”能把你弹得很高', '红色条纹亮起，马上有弹窗掉下来'],
};
/** What stands on the cards, the buttons and the pictures. Words any website has. */
export const CARDS = ['相关文章', '热门图片', '评论', '导航栏', '搜索', '收藏夹', '最近更新', '常见问题', '通知', '联系我们', '天气', '购物车'];
export const BUTTONS = ['查看更多', '订阅', '登录', '下载', '分享', '下一页', '同意', '提交', '回复', '播放'];
export const clock = (secs: number): string => `${Math.floor(secs / 60)}:${String(Math.floor(secs % 60)).padStart(2, '0')}`;
export const exact = (secs: number): string => `${Math.floor(secs / 60)}:${(Math.floor(secs * 10) / 10 % 60).toFixed(1).padStart(4, '0')}`;
