# Browsiege

> 仓库公开，素材不免费。角色、头像、图标、物品、地图和声音保留所有权利，没有书面同意不能拿去用，见 [LICENSE](LICENSE)。
>
> The repository is public, the assets are not free: all rights reserved, see [LICENSE](LICENSE).

一个 Chrome 插件游戏。点一下工具栏图标，当前网页就变成一座斜俯视角的像素城市：你操控主角在页面上走动、开车、接任务，页面上的元素就是城市里的东西，可以互动，也可以拆。

## 安装（开发版）

1. 打开 `chrome://extensions`，打开右上角的“开发者模式”。
2. 点“加载已解压的扩展程序”，选择 `dist/extension` 文件夹。
3. 把 Browsiege 固定到工具栏。打开任意普通网页，点图标开始，再点一次退出并还原页面。

## 操作

| 按键 | 作用 |
| --- | --- |
| W A S D | 移动（车里是油门、倒车、转向） |
| Shift | 奔跑 |
| 鼠标 | 瞄准，左键攻击 |
| 1 2 3 / 滚轮 / Q | 切换武器：DEL 键锤、手枪、火箭筒 |
| F | 上车、下车 |
| 空格 | 手刹 |
| E | 互动：进入链接、用售货机、撬金库 |
| T | 查看任务私信 |
| Esc | 暂停菜单，可以换角色、换语言、换外观、退出并还原页面 |
| H / M / P | 帮助 / 静音 / 性能面板 |
| O | 操作：上面除了瞄准、Esc 和 H 都能换成别的键 |

## 网页版“弹窗潮”

不装插件，一个网页就能玩，只有“弹窗潮”，没有城市。手机竖屏，一根拇指拖动走位；电脑用宽屏关卡，W A S D 走位，Esc 暂停，卡片能按数字键也能点。

- `bun build.mjs --web` 生成 `dist/arcade/`，放到任何静态服务器都能打开。入口是 `games/city/src/web.ts`，页面在 `games/city/web/`。
- 关卡是 `games/city/web/levels/sale-touch.html`（竖屏，自己留出顶部信息栏 `--bar`）和 `sale-keys.html`（宽屏，`<html data-keys>`），文字在同目录的 `sale.json`，五种语言。
- `games/city/web/index.html` 按设备选关卡，把它放进至少 520×860（竖屏）或 1100×680（宽屏）的窗口再缩小显示。手机单独打开时改用 meta viewport 让整页变宽，窗口不缩放（避免 iPhone 上缩放窗口里的触摸出错）；套在别的页面里时才缩放。网址加 `#debug` 会显示收到的触摸和报错。
- 手指只读 touch 事件，鼠标读 pointer 事件，见引擎的 `src/input.ts` 里的 `attachTouch`。iPhone 不会把触摸送进只有 window 监听的 iframe，所以 `document.body` 上必须留一个 touchstart 监听；脚本造的触摸测不出这个问题，要用官网仓库的 `ios-check`（真 Safari、系统级点击）。
- 页面的 `<html data-hall="games.html">` 写了列表页地址，游戏里就有“返回列表”。官网用的是 `dist/arcade/game.js`，复制到官网仓库的 `site/play/tide.js`。
- 代码里 `solo` 表示在我们自己的网页上，`touch` 表示用拇指玩。插件里两个都是关的。
- 触屏的怪物数量和首领血量在 `games/city/src/tide/data.ts` 的 `MIN_ROOM_TOUCH`、`BOSS_TOUCH_HP`。
- 测试：`bun games/city/test/touch.mjs`（手机）、`bun games/city/test/kit.mjs`（大厅带来的东西）和 `bun games/city/test/mods.mjs`（电脑和 Mod），先跑上面的构建。

## Mod

三个样例和写法在 [`games/city/mods/`](games/city/mods/README.md)。`games/city/web/arcade.html` 是试玩页。

- `games/city/src/mod/api.ts`：Mod 能写什么、能做什么。改了会让旧 Mod 失效的地方，要把 `API_VERSION` 加一。
- `games/city/src/mod/check.ts`：检查，不依赖网页，构建成 `dist/arcade/check-mod.mjs` 后 Node 里也能用。
- `games/city/src/tide/rules.ts`：一局用的数值，`data.ts` 加上 Mod 的改动。`data.ts` 本身不会被改。
- `games/city/src/mod/bridge.ts`：Mod 和游戏之间唯一的门。
- `games/city/arcade/arcade.ts`：把游戏、关卡和 Mod 写进一个 `sandbox="allow-scripts"` 的框，用 CSP 关掉所有加载。成绩由外面的页面记，Mod 按“编号@版本”分开。`play()` 会给所在页面加上 `frame-src 'none'`，防止 Mod 把框换成别的网页，所以那个页面不能再嵌别的框。
- 插件目前不加载 Mod。

## 网页怎么变成城市

| 页面元素 | 城市里的东西 |
| --- | --- |
| 图片、视频、画布、内嵌框架 | 大楼，可以拆，会掉流量 |
| h1 到 h3 标题 | 地标和街区名，也是竞速检查点。平铺在地上，可以走过去，也可以打掉 |
| 卡片（有边框、阴影或底色的盒子） | 矮台子，可以走上去 |
| 按钮 | 售货机，卖弹药、火箭、补丁 |
| 输入框 | 金库，按住 E 可以撬开 |
| 链接 | 高速入口，通往别的页面。指向本页的链接是地铁 |
| 广告位 | 广告帮的地盘，有打手看守，拆掉有赏金 |
| 正文文字 | 地面。子弹落点、爆炸和车轮会把字打飞 |
| 元素之间的空白 | 街道 |

版主和管理员是警察。拆东西、伤害访客、撬金库会提高封禁等级，等级越高来的人越多。甩开视线几秒后等级会下降。

## 斜俯视角

- 网页本身不倾斜、不变形，它就是地面，文字照常清晰。
- 图片、按钮、输入框的下沿会长出一截墙，元素本身是屋顶。人站到楼后面会被挡住一部分，墙和楼的碰撞范围跟画面一致。
- 墙的高度由元素下方的空白决定，不会盖住文字或别的元素。贴得很紧的地方墙就很矮。
- 只有文字或小图标的按钮、标题、普通链接是平的，不挡路。
- 上面压着标题、卡片或多个控件的大图算背景，不算楼。
- 准星指到人、车、屋顶或墙时，会自动换算成它们脚下的位置，所以瞄准看到的东西就能打中。

## 任务

每个页面按 URL 生成一章，最多三个任务，从这五种里按页面内容挑选：快递、拆迁、竞速、劫案、清理机器人。同一个 URL 永远生成同样的任务。三个任务都完成后本章通关，游戏会标出一个通往下一章的链接。流量、弹药、章节进度跨页保留。

在设置页可以打开“AI 剧情”：填入自己的 Claude API 密钥后，任务私信和城市播报会改由 Claude 按页面主题撰写，玩法和报酬不变。默认关闭。

## 弹窗潮

Esc 菜单按 B 进入。锁定当前一屏，弹窗分波涌来，武器自动开火，只管用 W A S D 走位。撑到倒计时结束就算守住一波，捡字节，在两波之间的商店买武器和物品。一局 30 波，每波从两个别处没有的特殊怪里随机来一个。第 5、10、15、20、25、30 波的大怪也是二选一：抽奖转盘或盲盒、全屏广告或订阅陷阱、无限下滑或重新规划路线、安装向导或数据中心、垃圾邮件或僵尸网络、弹窗之王或勒索软件。第 11 波起每波一个主题。打赢后可以领奖回城，也可以继续无尽模式。

- 敌人：小弹窗直追；横幅沿红色通道冲刺；推送通知飞过掩体；倒计时贴近后 3 秒爆炸，也炸别的弹窗；Cookie 横幅打碎后分成三块；自动播放视频远远地放一圈子弹；验证码在地上铺减速的格子。
- 第 11 波起的普通怪（`foes-late.ts`，图在 `shared/content/latefoes.ts`）：自动更新读满进度条就给周围的怪升级；正在加载沿红线猛冲；在线客服发追人的消息；付费墙正面几乎打不动；无痕窗口平时看不见也打不到。
- 特殊怪（`specials.ts`，图在 `shared/content/bigfoes.ts`）：19 个加第 15、20、25、30 波的大怪。每波放哪个写在 `WAVES`，招数的数值在 `BIG`。`SPECIAL_AT` 是它们在一波里登场的时间。
- 第二批怪（37 种）：普通怪在 `foes-new.ts`，特殊怪、精英和首领在 `specials-new.ts`，图在 `shared/content/foes.ts`，数值是 `data.ts` 的 `NewSmall`、`NewSpecial`、`MAIL` 到 `DRAIN` 那几张表和 `ODD`。`TWINS` 写谁和谁二选一，`CROWDS` 是没有特殊怪的五波换成哪群怪。新的普通怪直接混在 `WAVES` 里。
- 每波用新的还是旧的由 `rules.ts` 的 `swapped()` 按这一局的种子算，同一个种子永远一样，下一波的提示也跟着换。Mod 自己写的波次不换。
- 全屏广告的“几秒后可跳过”走完之前打不动，只能躲；可以跳过时盾就开了。半血以后倒计时会突然多 3 秒。
- 角色：开局先选一个，再选武器。蜜獾只靠武器，是其他角色的基准；鳄鱼自动咬住身边最近的一个，咬掉回血；狐狸甩出钓鱼邮件，把最远的敌人钩到面前（倒计时弹窗不钩，太重的只受伤）；袋鼠不时复制出分身替玩家打；浣熊每捡 5 个字节扔一袋会炸的垃圾；山羊一直走就会冲撞；河豚定时射刺，挨打时马上射一大圈；企鹅扔出在敌人之间弹的关闭按钮；章鱼能带六把武器，开局两把；蝙蝠飞过图片和按钮（它在上面时，敌人和子弹也能过去），用声波伤敌回血；火烈鸟站得越久射得越快；犰狳滴下让敌人变慢掉血的胶水；河狸立滚动条当坝，挡住敌人和子弹；负鼠挨打就装死，起来把周围震呆；水豚的加载圈转满就推开敌人、回一点血；仓鼠攒满一嘴 Cookie 再一口气吐完；树懒用网线抽打一大片并让它们慢很久；公鸡打鸣定住周围的敌人；大象把敌人和字节吸过来再喷飞（倒计时弹窗不吸）；变色龙隔几秒隐身，敌人只会去它最后出现的地方；螃蟹同时剪左右两边，横着走更快；鲨鱼朝前方的敌人冲一段，途中不受伤；松鼠会滑翔，带着小松鼠；大猩猩用回车键砸地；熊猫轮流切换浅色（武器打得快）和深色（武器打得疼）；兔子刷新武器，挨打退回几秒前的位置和生命；乌龟隔几秒竖起一圈挡子弹、烫敌人的防火墙；青蛙踩着敌人的头连跳再跳回原地（倒计时弹窗不踩），途中不受伤；猫头鹰标出生命最多的敌人，它受到的伤害都变高；孔雀射一扇穿透的羽毛；水獭朝敌人堆里撒渔网；狐猴的方块尾巴会伤人，吃字节变长，每波重新开始；小黄鸭放诱饵，敌人都追它，然后炸开；羊驼每次随机出四招之一，不会连着重复；小猪手上字节越多打得越疼；狮子钉住最近的几个再咬。太重的敌人不会被定住、吸走或挡住。差别和数值在 `data.ts` 的 `HEROES` 和它下面的几张表，做法在 `heroes.ts`、`heroes-more.ts` 和 `heroes-last.ts`，画面在 `shared/assets/heroes/`（见 `shared/assets/README.md`）。美术包只换蜜獾的样子。
- 第二批 36 个角色：做法在 `heroes-new.ts`（类 `NewActs`），招数的画面在 `heroes-new-art.ts`，图由 `shared/tools/heroes/` 的 `fourth.mjs`、`fifth.mjs`、`sixth.mjs` 和 `limbs.mjs` 生成。每个的绝活见 `games/city/i18n/zh.ts` 的 `tide.heroes`。小飞龙会换三个样子（`egg`、`hatchling` 是前两个），鸭嘴兽每波借一个别人的绝活（`role`）。一共 72 个，选角色界面电脑分两页，手机分四页，按 Q 换页。
- 角色里没有昆虫、蜘蛛、蜗牛和蛇：松鼠、水獭、小飞龙、小熊猫、臭鼬、犰狳、狐猴接替了原来的蜜蜂、蜘蛛、蝴蝶、螳螂、蝎子、蜗牛、贪吃蛇，绝活和数值没变，图在 `limbs.mjs`。旧存档里的名字由 `shared/content/renamed.ts` 换成新的（`saving.ts` 带着它，每款都有），以后再给角色改代号也写在那里。怪物可以是虫子。
- 开放世界里也能换成任意角色：Esc 菜单按 C（`games/city/src/wardrobe.ts`），只换样子，没有绝活，存在 `pt_hero`，盖在美术包上面；在设置页换美术包会取消它。从城市进弹窗潮时默认就是这个角色。
- 武器：键锤、手枪、拦截盾（也挡子弹）可以开局选，火箭筒、霰弹、飞镖在商店买。开局两个武器位，在商店买扩展坞（`dockStation`，出现概率是 `SLOT_OFFER`）加到六个，买下后那一格换成一把新武器；每把最高五级。每把都有自己的图（`games/city/src/tide/arms.ts`），浮在主角身边，瞄准时转向，开火时后坐或挥动；商店和武器栏用同一张图。
- 武器：12 把，各有画法。`data.ts` 的 `WEAPONS` 写伤害和间隔，`MELEE` 列出算近战的，打法在 `tide.ts` 的 `fire`。等级颜色是 `LEVEL_COLORS`，同时用小格数表示。`RAISE_ODDS` 决定商店多常给出手上武器的升级。
- 物品：48 件，代码里叫 boost。`data.ts` 的 `BOOSTS` 写价格、上限、稀有度和加多少属性（`gives`），`ITEM` 写有自己规则的物品的数值，`STAT_RANGE` 写属性上限，`tierOdds` 写各稀有度的出现几率。图在 `icons.ts`。编号带大写字母的是新物品，Mod 的编号只能小写，所以不会撞名。商店按 T 看属性和已买物品。
- 敌方子弹一律是红色，会被掩体挡住，也会慢慢磨坏掩体。
- 前 10 波敌人生命按一次加二次项增长，第 11 到 30 波每波乘 `LATE_HP`，无尽模式每波乘 `ENDLESS_HP`。
- 同屏敌人上限 `MAX_FOES`：前 10 波 60 个，到第 30 波升到 120 个（手机 90 个）。没有显卡加速的 4 核云端机器上，1360×820 画面 300 个还有约 100 帧，500 个约 70 帧；两倍像素的 1700×950 画面 200 个约 76 帧，300 个约 58 帧。处理器降到四分之一来模拟手机时，200 个的计算和绘制指令约 7 毫秒，但没有显卡，帧率不能代表真手机。
- 无尽模式从第 31 波起按 `waveSpec` 生成，每 5 波一个精英、每 10 波一个首领，各自轮着来，其余的波随机来一个特殊怪。
- 怪物、物品和文字不要用只有某一个国家才有的东西，各国玩家都要看得懂。
- 奖励只补发新赚的部分。
- 图片等挡路的元素是掩体，双方都能打坏。广告位会冒弹窗，走近后武器会去拆它，拆掉就封住。按钮打碎后掉补丁。
- 弹窗潮有自己的生命和货币，不影响城市里的任务、弹药和生命。打坏的东西在下一局或回到城市时全部复原。局末按赚到的字节，每 10 字节换 1 流量，最多 300。
- 数值都在 `games/city/src/tide/data.ts`。最好成绩按网站存在 `pt_tide`。

## 语言

游戏、设置页和插件简介有中文、英语、法语、德语和巴西葡萄牙语。默认跟随浏览器语言，浏览器用的不是这五种时显示英语。可以在 Esc 菜单按 L 或在设置页切换，正在玩的页面马上换过去，任务进度不变。

- 文字都在 `games/city/i18n/`，每种语言一个文件。`zh.ts` 是范本，少写一条或多写一条，`bunx tsc --noEmit` 会报错。
- `{name}` 是运行时填进去的内容，`{n|page|pages}` 按数量选单复数，`{move}` 是移动键。
- 任务文案的变体、机器人名字、波次提示和横幅文字按位置取用，每种语言的条数必须一样，这样同一个网址在各种语言里是同一组任务。
- 法语键盘上移动键印的是 Z Q S D，位置和 W A S D 相同。https 页面会读实际键盘布局，其他页面按语言猜。
- 选择存在 `pt_lang`，没有这一项就是跟随浏览器。名称和 Chrome 自己显示的简介由 `build.mjs` 写进 `_locales`。
- 改完跑 `bun games/city/test/i18n.mjs`，它会比对各语言的条目，并在每种语言里走一遍所有界面，检查有没有漏译、截断和重叠。
- 加一种语言：复制 `en.ts` 翻译，再加到 `lang.ts`、`game.ts`、`options.ts`、`system.ts`、`llm.ts` 和 `build.mjs` 的列表里。

## 美术包

设置页的“外观”可以导入美术包（zip），给主角换样子。装好的包可以随时切换，正在玩的页面会马上换上。

- 四套现成的包和一个空白模板在 `games/city/packs/`，运行 `bun games/city/tools/make-packs.mjs` 打包到 `dist/packs/`。格式和图片要求写在 `games/city/packs/my-pack/README.txt`。
- 包里只能有 `pack.json`、PNG 和说明文字，出现别的文件就拒绝导入。PNG 解码后存成带调色板的文本，和内置素材同一种格式，不保留原文件，也不受网页的内容策略影响。
- 包只能改样子。碰撞半径、速度和伤害都用游戏自己的数值。
- 每个包存在 `pt_pack:<id>`，当前使用的 id 存在 `pt_pack_active`，和存档分开。

## 性能设计

- 所有人物、车辆、子弹、粒子画在一张覆盖视口的 Canvas 上，不往页面里加节点。
- 页面扫描只读不写，分片执行（每帧几毫秒），方块总数有上限。
- 用空间网格做碰撞，每帧只处理视口附近的方块和人物。
- 破坏不触发重排：元素用 `visibility` 隐藏，文字用 CSS Custom Highlight API 隐藏（完全不改 DOM），受击动画用 Web Animations API。
- 点击图标后才注入脚本，平时对网页零开销。
- 游戏期间键盘鼠标事件在捕获阶段被拦截，不会真的点到页面上的按钮或提交表单。

实测（无头 Chrome，1360×820）：约 1.9 万个元素的页面，扫描总耗时约 90 毫秒并分摊到多帧，游戏中每帧自身耗时约 1 毫秒，稳定 60 帧。

## 开发

安装、构建、测试都用 [bun](https://bun.sh)，不用 npm，版本写在 `package.json` 的 `packageManager`。锁文件是 `bun.lock`，`app/` 和 `desktop/` 各有自己的一份。

### 一条命令跑测试

```bash
bun install
bun run test                # 全部
bun run test brawl poker    # 只跑这几款：自己的测试，加上跨游戏测试里和它们有关的；lobby、app、shared 也可以写
bun run test --changed      # 只跑和 main 比可能受影响的，平时用这个
bun run test --failed       # 只重跑上次没过的
```

- 不用先构建，要用的它自己会构建。第一次会下载测试用的浏览器，只下载一次；下载不成就用电脑上的 Chrome，那样跑不了插件和美术包的测试。`CHROME=<路径>` 可以指定浏览器。
- 画面重的一项算 3 个核，等待多的算 1 个，有显卡时各算一半，加起来不超过电脑的核数，所以核越多越快。边用电脑边跑时加 `--cores=4`。没过的最后单独重跑一次（GitHub 上最多两次），还是没过才算没过；写着“重跑才过”的多半是机器太忙。
- Mac 和 Windows 上用显卡画，云端没有显卡，只能用处理器画。两边结果不同时，加 `SOFT=1` 照云端的方式再跑一次。
- 每项的输出在 `dist/out/tests/`。默认不存画面，要看就加 `--pictures`，存在 `dist/out/`。`--list` 只列出会跑什么，`--only=fit` 只跑名字里有这个的。
- 要写 `bun run test`。少了 `run` 是 bun 自带的另一个命令，不认识这些测试。
- 每个 PR 在 GitHub 上自动跑 `--changed`，分给最多 15 台机器（`.github/workflows/test.yml`），和发布无关。仓库转成私有后它会停，免得用光发布要用的额度。
- 没放进来的：真手机（`app/test/app.mjs`）、装好的电脑程序（`test/desktop.mjs`）、真实网站（`games/city/test/real.mjs`）。
- 写新测试：浏览器从 `shared/tools/browser.mjs` 引入，不写死路径；新游戏的 `test.mjs` 会自动加进来，新的跨游戏测试在 `tools/test.mjs` 里加一行。少写固定的等待，改成等到那件事发生。

### 单独跑一个测试

```bash
bun build.mjs            # 生成 dist/extension/
bun build.mjs --test     # 另外生成 dist/extension-test/（预先授予所有站点权限，供自动化测试用）
bun games/city/test/make-fixtures.mjs
bun games/city/test/city.mjs         # 可加 article、tilt、chapter、heavy 只跑一部分
                          # 玩法测试：本地测试页上的移动、破坏、载具、任务、还原
bun games/city/test/tide.mjs         # 弹窗潮：进入、打一局、商店、复原、退出
bun games/city/test/tide-foes.mjs    # 弹窗潮每波二选一的怪，两边各跑一遍，手动走时钟
bun games/city/test/tide-new.mjs     # 第二批角色的绝活和第二批怪物的规矩，手动走时钟
bun games/city/test/tide-full.mjs    # 弹窗潮后半段：每种敌人、首领、新武器、无尽模式，手动走时钟
bun games/city/test/heroes.mjs       # 弹窗潮的角色：选择、外观、各自的绝活
bun games/city/test/i18n.mjs         # 语言：条目比对，五种语言的界面检查
bun lobby/test.mjs        # 游戏大厅，要先用 --lobby 构建
bun lobby/seed.test.mjs   # 大厅的种子，不用先构建
bun lobby/maker.test.mjs  # 自己摆大厅，要先用 --lobby --edit 构建
bun lobby/own.test.mjs    # 开游戏厅（主线），要先用 --lobby --edit 构建
bun run auto               # 电脑自动对打，看各款平不平衡，见下面“电脑自动对打”
bun test/pay.mjs brawl    # 打一局给多少字节币，要先构建那款；不写代号跑全部，先跑 bun build.mjs --all
bun build.mjs --brawl && bun games/brawl/test.mjs   # 其他每款都这样：先构建，再测试
bun test/mods.mjs brawl   # Mod：样例、坏文件、键盘手柄手机，要先构建那款；不写代号跑全部
bun test/friends-mods.mjs siege  # 三个人用同一个 Mod 联机
bun test/sideways.mjs     # 手机横屏：每款的开始页、选人页、对局和暂停都放得下，先构建
bun test/fit.mjs          # 开始界面不用滚动：每款、五种语言、八种窗口，约四分钟，收起的部分用触屏、键盘、手柄都能打开，先构建
bun test/choice.mjs       # 选角色、难度这类按钮：每组只选中一个，再打开还在，存档里有不认识的值也不出错，先构建；可以只写几款的代号
bun test/scores.mjs       # 记分牌的记录，不用先构建
bun test/coins.mjs        # 字节币钱包，不用先构建
bun test/goods.mjs        # 大厅的中奖转盘、装扮和道具：几率、奖券、买卖，不用先构建
bun test/in-step.mjs      # 牌桌的声音不早于画面，只重画一部分和全部重画一样，要先构建七款牌
bun test/music.mjs slide  # 局内背景音乐：曲子的长度和响度，什么时候响、停、静音，要先构建那款；不写代号跑全部，`out <文件夹>` 另存成 .wav
bun test/engine.mjs       # 谁能引用谁，每款游戏的文件齐不齐。引擎自己的检查在它的仓库里
bun games/city/test/ext.mjs         # 插件流程测试：点击启动、存档、跨页续玩、设置页
bun games/city/tools/make-packs.mjs && bun games/city/test/packs.mjs   # 美术包：导入、切换、删除、拒绝坏文件。后面加网址可在真实网页上试
```

### 目录

一款游戏一个文件夹，改一款游戏只动它自己的文件夹。

```
games/<代号>/
  README.md     说明
  page.html     页面
  build.mjs     怎么构建，总的 build.mjs 会自己找到它
  test.mjs      测试
  src/          代码
  assets/       只有它用的素材
  mods/         Mod 样例
  tools/        平衡脚本、宣传片、画图
games/city/     开放世界和弹窗潮（同一个程序），带语言、Mod、美术包和试玩页
shared/         两款以上要用的：转交引擎、名单和文字、角色的图、画角色的脚本
lobby/          游戏大厅，从这里打开每一款，见 lobby/README.md
extension/      Chrome 插件的外壳：后台脚本、设置页、图标
app/ desktop/   手机 App 和电脑程序
test/ tools/    跨游戏的测试，打包、发布、自动对打、新旧对照
dist/           全部构建结果，一款一个文件夹
```

- 谁能引用谁：游戏只引用自己和 `shared/`，`shared/` 不引用任何游戏，`lobby/` 只引用 `shared/`，`extension/` 只引用 `games/city/` 和 `shared/`。`bun test/engine.mjs` 会检查每一款。“占线”借用“撤离 404”和“拆包”的五个文件是以前留下的，名单在那个测试里，只减不增。
- 加一款游戏：照上面建一个文件夹，`src/main.ts` 是入口，`build.mjs` 导出一个函数，把结果写到 `dist/<代号>/`。不用改总的 `build.mjs` 和 `.gitignore`。Mod 从第一版就接上，见“每款游戏都能加 Mod”。要进 `bun run auto` 就在 `tools/auto/games.mjs` 加一条，大厅和 App 的游戏是同一批：在 `app/games.json`、`lobby/games.json` 和 `lobby/src/hall/bays.json` 各加一条，再在下面的表里加一行。
- 命令都在仓库根目录跑，代码里的路径也从根目录算起。

传统的棋牌和球类用通行的原名（Grant 2027-01-01 定），自己想的和参考别家作品的用自己的名字。代号和存档键不跟着改。

| 游戏 | 文件夹 | 是什么 |
| --- | --- | --- |
| 开放世界、弹窗潮 | `games/city/` | 插件里的城市和弹幕，说明在本文件上面几节 |
| 拔网线 | [`games/plug/`](games/plug/README.md) | 5 对 5 三路推进，小样 |
| 打下线 | [`games/brawl/`](games/brawl/README.md) | 6 对 6 横版混战 |
| 封锁端口 | [`games/blockade/`](games/blockade/README.md) | 海战，四种舰（小样） |
| 群发 | [`games/bubbles/`](games/bubbles/README.md) | 放气泡，最多 8 人 |
| 占线 | [`games/busyline/`](games/busyline/README.md) | 32 对 32 占点射击 |
| 回到顶部 | [`games/climb/`](games/climb/README.md) | 24 人往上爬竞速 |
| 全部关闭 | [`games/closeall/`](games/closeall/README.md) | 横版过关 |
| 组合键 | [`games/combo/`](games/combo/README.md) | 合作打首领 |
| 撤离 404 | [`games/escape/`](games/escape/README.md) | 丧尸撤离 |
| 结束任务 | [`games/fighter/`](games/fighter/README.md) | 三人组队对打 |
| 进网 | [`games/football/`](games/football/README.md) | 11 对 11 足球 |
| 清除历史记录 | [`games/history/`](games/history/README.md) | 恐龙岛生存 |
| 弹窗篮球 | [`games/hoops/`](games/hoops/README.md) | 2 对 2 到 4 对 4，半场、全场和杯赛 |
| 全员上线 | [`games/legion/`](games/legion/README.md) | 1 对 1 到 4 对 4 守线 |
| 红心大战 | [`games/hearts/`](games/hearts/README.md) | 四人扑克，红心大战 |
| 中国象棋 | [`games/xiangqi/`](games/xiangqi/README.md) | 中国象棋，对电脑、两人同屏或联机 |
| 麻将 | [`games/mahjong/`](games/mahjong/README.md) | 麻将，国标和四川两种打法 |
| 红十 | [`games/partners/`](games/partners/README.md) | 四人扑克 |
| 大老二 | [`games/maximize/`](games/maximize/README.md) | 四人扑克，2 最大，抢先出完 |
| 斗地主 | [`games/admin/`](games/admin/README.md) | 三人扑克，一个打两个 |
| 纸牌接龙 | [`games/patience/`](games/patience/README.md) | 接龙合集 |
| 国际象棋 | [`games/chess/`](games/chess/README.md) | 国际象棋 |
| 老虎机 | [`games/slots/`](games/slots/README.md) | 四人比 Cookie 的老虎机 |
| 德州扑克 | [`games/poker/`](games/poker/README.md) | 德州扑克 |
| 21 点 | [`games/blackjack/`](games/blackjack/README.md) | 21 点淘汰赛 |
| 台球 | [`games/pool/`](games/pool/README.md) | 台球 |
| 五子棋 | [`games/gomoku/`](games/gomoku/README.md) | 五子棋，自由和黑棋禁手 |
| 弹珠台 | [`games/pinball/`](games/pinball/README.md) | 弹珠台，十张结构不同的台 |
| 清理缓存 | [`games/cache/`](games/cache/README.md) | 换位三消：闯关、对战、限时、慢慢玩，最多 4 人 |
| 滚到底 | [`games/run/`](games/run/README.md) | 横版射击过关 |
| 关闭重复标签页 | [`games/pairs/`](games/pairs/README.md) | 连连看，60 关 |
| 滑动验证 | [`games/slide/`](games/slide/README.md) | 选道射击，左右躲避和升级 |
| 守住首页 | [`games/siege/`](games/siege/README.md) | 塔防 |
| 拆包 | [`games/unpack/`](games/unpack/README.md) | 回合制射击，外文名 Zip Bomb |
| 加载更多 | [`games/patch/`](games/patch/README.md) | 回合制英雄策略，探图、建城、六角格打仗 |

共用部分和开放世界的源码：
- `shared/assets/` 角色的图。换素材不用改代码，替换文件后重新构建即可，说明见 `shared/assets/README.md`
- `shared/board/` 两人棋类共用的页面、对局、联机和电脑思考的地方，每款只写规则和画法，见 `shared/board/README.md`
- `shared/mods/` 每款游戏的 Mod 列表、隔离框和规则怎么接进去，见“每款游戏都能加 Mod”
- `shared/content/` 几款游戏共用的内容：角色名单 `cast.ts`、弹窗怪的图 `popups.ts`、大厅的地毯 `carpet.ts`。只能引用引擎
  - 卡牌游戏的背景都是大厅的地毯：在 `main.ts` 画东西之前调用一次 `layCarpet()`，牌桌四周、顶栏、按钮栏和各个页面（`.page`）就会变成半透明，透出地毯，不用自己写背景色。图案和颜色只改 `carpet.ts`。测试用 `test/carpet.mjs` 的 `carpetSeen()`
  - 牌桌在手机竖屏下，别人不画坐着的样子，头像和概要排成一行放在桌子上方，桌布占满宽度，自己这边不变（Grant 2026-12-30 定，新的牌桌也照做）。样式在 `plates.css`：页面在自己的样式后面引入，用 `media` 写明哪种屏幕用，`--seats` 是几个人，五个人的下注桌给 `#table` 加 `five`。`seats.ts`、`betting.ts`、`table.ts` 看到 `--plates` 就只画脸。四人桌和三人桌是宽 800 以内的竖屏，“德州扑克”“21 点”是 700 以内，其他屏幕照旧。测试用 `test/upright.mjs` 的 `uprightWrong()`，俯视和倾斜都查每张牌在不在桌布上。按钮上方的提示一直留着两行的位置（“红十”的外文是三行），提示变长变短桌子都不动；会写在那里的话列在 `test/upright.mjs` 的 `SAID`，加了新的话要补进去，由 `steadyWrong()` 检查放不放得下
  - 牌桌的声音用 `table-sound.ts` 的 `TableSound`，不直接用引擎的 `Synth`：它等画面出来才响。慢的手机上，出一张牌的画面要晚约十分之一秒，声音先响就像卡住了。`seats.ts`、`betting.ts` 每帧只重画在动的那几个人，`Hand` 的牌一局只做一次；页面改完内容最后才调用 `scene.show()`，不然浏览器要排两遍版。测试是 `bun test/in-step.mjs [代号]`，要先构建那几款
- `shared/engine/` 只转交引擎。引擎在单独的仓库 [syndroo](https://github.com/daiyanze/syndroo)，用法见它的 README，这里用哪一版写在 `package.json`
- `games/city/src/world.ts` 城市怎么看待网页：哪种元素是哪种建筑、多耐打、多高
- `games/city/src/game.ts` 模拟主循环：主角、人物、车辆、武器、通缉。城市和弹窗潮是同一个程序：主循环、操作、声音、存档、粒子、网页地图和墙都用引擎，规则按上一帧的时长走，不是固定步长
- `games/city/src/audio.ts` 声音表，`games/city/src/bits.ts` 碎屑、烟、闪光和飞字的画法，两种玩法共用
- `games/city/src/missions.ts` 任务生成和推进。改完用 `bun tools/same/run.mjs game <旧构建> <新构建>` 对照，`touch`、`keys` 用 `dist/arcade`，`inside`、`city` 用 `dist/extension-test`
- `games/city/src/tide/` 弹窗潮：`tide.ts` 规则，`data.ts` 数值，`art.ts` 敌人画面，`ui.ts` 面板和商店。它通过 `TideHost` 借用网页、主角和特效，通过 `ModeLayer` 把画面交给渲染器
- `games/city/src/render.ts`、`facade.ts`、`sprites.ts`、`hud.ts` 画面、墙面装饰、人车和界面；`games/city/src/generated/` 是构建时由素材生成的，不要手改
- `extension/src/background.ts` 后台脚本：启动、跨页续玩、AI 剧情；`extension/src/llm.ts` Claude 调用
- `extension/src/options.ts`、`extension/static/options.html` 设置页
- `games/city/src/pack.ts` 美术包的格式、检查和存取，`extension/src/packzip.ts` 读 zip，`extension/src/packui.ts` 设置页的“外观”
- `games/city/tools/skins/` 生成四套换装像素图的脚本

### 引擎

所有游戏都建在自研引擎上，它在单独的仓库 [syndroo](https://github.com/daiyanze/syndroo)。`bun install` 会按 `package.json` 里写的版本把它装好，需要能访问那个仓库。

- 游戏只从 `shared/engine`、`shared/engine/solid` 引入，不直接写包名。游戏之间不互相引用，几款共用的角色名单和怪物图放在 `shared/content/`。
- 标题、暂停、结束画面的切换，切走和手柄断开时自动暂停，键盘、触屏和手柄的操作，都用引擎的 `Shell`，别再各写一遍。“群发”和“滑动验证”直接用它；自己读键盘和手柄的动作游戏，给 `hands` 写上 `around` 就有了（见“手机、手柄、键盘”），`games/run`是样例。
- 选角色、难度、地图这类“多选一”的按钮，用引擎的 `Choice`：标出选中的、锁住还不能选的、旧存档里已经没有的值不会选上，自己不用再写 `aria-pressed`。按钮上的值在 `data-value`。“滑动验证”（两组）和 `cache`（五组，有锁着的关卡）是样例。其余游戏也都接上了，只有 `siege`（一次选几个）、`patience`（每种接龙各记一份难度）、`patch`（每次重画整页）和 `escape`（手柄移到哪个就选中哪个）还是自己写。用 `let` 的地方直接读 `.value`，已经有一个设置对象的在 `change` 里写回去（见 `games/pool`）；能选什么要看别的一组时用 `may`，那一组变了再 `show()`（见 `games/bubbles`）。图要等载入才有的，`draw` 先还空字，载入后再 `show()`（见 `games/slots`）。选了就存，不要等开局。改完跑 `bun test/choice.mjs <代号>`。一次选几个的不归它管。
- **开始界面不滚动**：手机横竖、平板、小窗口，五种语言都要一眼看全（Grant 2026-12-31 定）。在 `main.ts` 里调用一次 `fitted('面板的 id', { 部分的 id: 是什么 })`（`shared/content/fit.ts`，用的是引擎的 `Fit`）：放不下时先给面板加 `data-tight`，用这款自己的 CSS 省地方；还不够就从页面上最后一个部分起收成按钮，点开是单独一页，按钮上写着现在选的是什么。部分的名字已有五种语言，新的种类加在那个文件里。手柄的返回键要先调用 `fit.close()`，Esc 不用管。改了开始界面跑 `bun test/fit.mjs <代号>`。“占线”是样例；`#heroes` 排的角色在触屏上自动够 42 像素，牌桌都把它收成“角色”按钮；只靠 `data-tight` 就够的样例是“纸牌接龙”。
- 让玩家加 Mod 用 `shared/engine/mods`，每款游戏只说明开放什么。“守住首页”是样例，见它的 README。开放世界和弹窗潮还是自己原来的那套。
- 要改引擎，先在它的仓库里改好、推送，再换 `package.json` 里的版本。边改边试用 `bun link ../syndroo`。
- 完整的例子：`games/brawl/src/main.ts`、`games/combo/src/main.ts`，鼠标和手指拖放的 `games/siege/src/main.ts`，3D 的 `games/unpack/src/view.ts` 和 `games/escape/src/deep.ts`，把网页变成地图的 `games/city/src/world.ts` 和 `games/city/src/facade.ts`。

### 省电

大厅“设置 → 省电”里有三项，手机和平板上默认打开第一和第三项，清晰度不降，电脑上都默认不开，玩家改过的一直保留（Grant 2027-01-01 定）：单机最多 60 帧、游戏画面少画一些像素（每边 1.5 倍，不是 2 倍）、切到别的窗口、或者 30 秒没人碰时大厅每秒只画约 10 次（和朋友在一起时，只看切走）。前两项由 `shared/content/saving.ts` 交给引擎的 `picture`，所有游戏一起生效，和朋友一局时不限帧。第三项看的是网页有没有焦点：关掉有焦点的框，焦点会跟着没了，所以大厅关游戏时要自己拿回来（`lobby/src/main.ts` 的 `remove`）。新游戏要做的：

- `src/main.ts` 第一个引入 `import '../../../shared/content/saving';`，主循环用引擎的 `Loop`。
- 画布大小用 `fillWindow`、`Stage` 或 `picture.scale()`，不要自己读 `devicePixelRatio`。`bun test/engine.mjs` 会查这两条。
- 暂停和标题后面没有东西在动时，用 `loop.due(...)` 决定要不要重画。
- 标题、暂停和结束画面 30 秒没人碰，引擎会降到每秒 12 帧，一碰就恢复，电脑和手机都一样。用 `Shell` 或 `hands` 的自动有；自己切页面、标题后面又有画面在动的，每帧写一行 `picture.calm = 现在是不是只在等玩家`，例子是“加载更多”（patch）。画面里的动画要按 `dt` 走，按帧数走会变慢。
- 手机画不动时，2D 画面会自动降清晰度，顺畅了再升回来（引擎的 `autoSharp`，在 `shared/content/saving.ts` 里打开）。它靠 `resize` 事件换画布大小，所以画布要在 `resize` 里重新定大小，这时窗口大小没变，不要重置局面，也不要暂停。
- 底色会被不透明的大图盖住时，用 `shared/content/paint.ts` 的 `around` 只涂露出来的部分；大部分是空的图，用 `used` 量出有内容的那一块，只画那一块。

### 局内背景音乐

每款游戏都有自己的一首，写在 `games/<代号>/src/music.ts`，由 `shared/content/music.ts` 现场合成，不用下载任何文件。**曲子必须自己写，不能照着别人的歌写。新游戏从第一版就写一首。**

- **每款游戏的音乐要一听就不同**（Grant 2027-01-01）：节奏、拍子、主奏乐器、伴奏和快慢都换，只换旋律、沿用别款的伴奏不算。动手前先看别款 `music.ts` 第一行写的曲风，别重样。音色都要柔和，不用刺耳的电子乐、木琴和进行曲。
- 写一首：`band({ bpm, form, verses, lead, band })`。`verses` 每小节先写和弦再写旋律，例如 `Dm7 E5:3 C5 A4:4`：一小节八个八分音符，`:3` 是三个那么长，`.` 是休止；三拍、五拍写 `beats`。`lead` 是谁奏旋律，`band` 是每样乐器在一小节里做什么，字母的意思写在 `Band` 的注释里。和弦的种类在 `KINDS`，乐器在 `VOICES`。长的音不要比和弦里的音高半个音，会刺耳。
- 接上：主循环最前面写 `music.page('game')`，它看 `#title`、`#done`、`#paused` 这些页面开没开，自己决定响、停、歇。页面代号不一样的用 `music.scene(曲名或 null, 是否暂停)`。一款里要换曲子也用它，换的时候会淡入淡出。棋类只要把 `song` 交给 `boardPage`。
- 音量在设置页的“音乐”一行，`gameSettings` 自己会找到这一页的音乐，所以 `gameMusic` 要先建。静音也由设置页管。
- 检查：`bun test/music.mjs`，开局按的不是 `#start` 就在它的 `GAMES` 里写一条。它也会拦住和别款用同一套乐器、同样拍子的曲子。

### 手机、手柄、键盘

**每款游戏都要能只用手机触屏、只用手柄、只用键盘（可以加鼠标）从开局玩到结束，菜单和商店也算。** 新游戏从第一版就这样做，加新功能时三种操作一起加（Grant 2026-12-29 定）。

- 菜单用统一的那一套，见下一节。
- 提示跟着玩家手上的东西换：手机上不出现键名和“点鼠标”，手柄显示自己的键名，五种语言都写。
- 手机：横屏竖屏都不能有按钮重叠、出界或小于 42 像素；两个拇指的操作用引擎的 `Thumbs`；页面避开刘海（`viewport-fit=cover` 和 `safe-area-inset`）。触摸要在 `document.body` 上监听，只监听 window 时 iPhone 在框架里收不到。
- 手机横过来（高 360 左右）：要选的、要点的都在一屏里，不用往下滑，只有长说明和长列表可以滑。改了页面跑 `bun test/sideways.mjs <代号>`，先构建那款；不写代号查全部，`WIDE=640 HIGH=320` 换尺寸，`PICS=<文件夹>` 留截图。
- 手柄：见下一节。
- 键盘：靠光标摆放的游戏，方向键移动格子、回车放下或拿起（“守住首页”“全员上线”是样例）。射击和瞄准可以用鼠标。
- 每款的测试都要有触屏、手柄和键盘三部分。真手机和真手柄这里测不了，合并时写明。
- 新游戏照这个页面约定做，手机 App 靠它们控制游戏：开局后 `body` 带 `playing`，`#pause` 点一下就暂停，暂停页和结束页是 `#paused`、`#done`，返回列表的地址在 `<html data-hall>`。
- 例外只有开放世界：它是电脑版 Chrome 的插件，没有手机版。

- 设置页（音量、静音、震动、改键，五种语言）用 `shared/content/settings.ts`，不要每款各写。在大厅里打开时，大厅设好的音量会乘上去，走路的键会带进来，玩家在这款游戏里改过的键优先。“滑动验证”是样例。用 `hands` 的写 `settings: gameSettings(...)`，暂停页会自己多出“设置”按钮，别处要放就写一个带 `data-settings-open` 的按钮；换键留在“操作”页，语言跟着网页走，所以这两样不在设置页里。没有 `around` 的牌类也这样写，只是 `Menu` 第一个看 `io.front`、返回先叫 `io.close()`；顶上有一条按钮的牌桌，把 `data-settings-open` 写在那条里，再叫 `settingButtons`。设置页里的类名都以 `set-` 开头，免得各款自己的样式漏进来。`page.html` 要引入 `shared/content/settings.css`，`build.mjs` 要用 `pageOf` 写出页面，不然样式不会进去。检查：`bun test/settings.mjs [代号]`，先构建那款，`SHOTS=<文件夹>` 留截图。
- “操作”页（每个键做什么，点一下就能换）每款都要有，打开的方式也一样：键盘随时按 O，手柄在开始页和暂停页按 Y（△），触屏点按钮，所以 O 不要拿去做别的。按钮在开始页右上角和暂停页那一排的最后，放不下时自己变成“?”。联机时打开它不能让整局停下。
  - 开放世界和弹窗潮用自己的一页（`games/city/src/keys.ts`），因为它们开在别人的网页上，不能往那里加元素或存东西。插件里存在 `chrome.storage`，自己的网页上存在 `pt_keys`。玩法代码只问动作（`binds.down('use')`），不写键名；提示里写 `{use}`、`{move}`。手柄上，弹窗潮只用摇杆，没有可换的。
  - 自己读键盘和手柄的游戏用 `shared/content/inputs.ts` 的 `hands`：写出每个键是什么动作、菜单键做什么、`runs` 里按一下就做的事，它给回 `keys`、`pad` 和 `guide`，每一帧叫 `controls.read()` 代替 `pad.read()`。写上 `around`（标题、暂停、结束是哪几块，什么时候只有自己一个人玩）后，它连引擎的 `Shell` 一起建好，给回 `shell`，每一帧改叫 `look(dt)`；自动暂停、Esc、菜单键和焦点都不用自己写，现在在哪一页看 `shell.now`。用引擎 `Shell` 的用同一个文件里的 `shellGuide`。
  - 页面上写什么放在各款的 `src/guide.ts`，一行是“哪些动作、做什么”，五种语言；只有某种设备才有的写在第三格，那种设备不显示就写 null。常用的词在 `SAY`。
  - 最后叫一次 `guideButtons(io, '#继续按钮')`。提示里的键名用 `io.named`、`io.spelled`、`io.hinted` 换成玩家现在的键，不要写死。用 `Menu` 时第一个要看的是 `guide.front`，自己另外听键盘的地方也先看它。
  - 检查：`bun test/guide.mjs [代号]`，先构建那款；`SHOTS=<文件夹>` 留截图。它看按钮有没有压住别的东西、换键、五种语言和三种设备。

### 统一的菜单

所有游戏的菜单用同一套（Grant 2027-01-02 定）：开始、设置、规则、操作、暂停、结束。36 款都已经换好，新游戏直接用。大厅有自己的一套页面，但键的意思一样，见下面最后一条。

- 样子在 `shared/content/menu.css`，行为在 `shared/content/menu.ts`。在 `main.ts` 里引入两个文件，页面写好字和按钮后调用一次 `gameMenu({ io, pages, rules, sum, … })`。页面的 `<body>` 加 `class="mn"`。没有引擎 `Shell` 的牌桌用 `open`、`stop` 说哪一页开着、怎么停；暂停页不叫 `#pause`、`#paused` 的用 `paused` 说。
- 开始页分成几个 `data-page`，每个是一个页签，一页只放一类：角色、地图、对局……一页放不下就再分一页，不要滚动。最上面是 `.mn-top`，最下面一条由 `gameMenu` 自己排。换页时要挪东西的写在 `turned` 里。
- `data-follow`：一格一格选的（角色、地图），光标走到哪个就选中哪个。`data-line`：一行选项，整行只停一次，左右改它。每页前三行自己有快捷键，所以一页最多三行。`data-setting`：不常改的放在页面任何地方，会自己搬进设置页。
- 除了“开始”还有别的开法（接着上次的、练习桌）写 `data-also`，暂停页和结束页的按钮写 `data-do-hot`，值都是 `HOT` 里的名字。不能反悔的加 `data-mn-sure`，第一下只问一句。
- 标记都叫 `data-mn-…`。引擎 0.8.0 起自己认 `data-hot`、`data-hint`、`data-sure`，用了那几个名字一次会按两下。
- 按键只写在 `HOT` 里，所有游戏一样：

| 做什么 | 键盘 | 手柄（Xbox） |
| --- | --- | --- |
| 开始、再来一局 | F | 菜单键 |
| 下一页、确定 | 回车 | A |
| 返回 | Esc | B |
| 换页签 | Q、E | LB、RB |
| 第一、二、三行 | 1、2、3 | X、LT、RT |
| 设置 | U | View |
| 规则、操作、Mod | I、O、Y | 操作是 Y，另外两个在设置旁边的页签 |
| 重新开始（按两次）、换一场 | R、T | X、LT |
| 接着上次的、练习桌或每日一局 | C、G | RT、LT |
| 翻面看牌桌、认输 | V、G | RT、RB |
| 往下看长的说明 | Page Up、Page Down | 右摇杆 |

- 这些键只在菜单开着时有用，开局后 View 之类仍是那款游戏自己的。
- 颜色、圆角、间距都是 `menu.css` 开头的变量，游戏要换颜色就只改变量。游戏自己的补充样式用 id 写（`.mn #heroes`），因为 `menu.css` 排在后面，同样轻重的会被它盖掉。
- 标题字是得意黑（OFL），只裁了用到的字。出现新字时 `bun test/menus.mjs` 会说缺哪个，加进 `shared/assets/fonts/menu.txt`，再按 `make.py` 开头写的重新裁。
- 检查：`bun test/menus.mjs [代号]`，先构建那款，并在它的 `PAGES` 里写一条。它用键盘和手柄走到每个选项、按每个快捷键，再看五种语言在六种窗口里有没有缺字、溢出、重叠和滚动。`bun test/fit.mjs [代号]` 再看八种手机、平板和电脑窗口里开始页要不要滚动。别的测试要从开始页进一局，用 `test/menu-way.mjs`。
- 大厅的键写在 `lobby/src/main.ts` 的 `DEEDS`：F 进大厅，T 多人，O 开游戏厅，L 全部游戏，U 设置，B 兑换，1、2、3 是设置里的前三行。按钮里有地方的写 `<i class="cap" data-do="…">`；字会整个换掉的按钮写 `data-deed="…"`，键名自己会加上。检查是 `bun lobby/test.mjs keys`，它会说哪一页有两个一样的键。

### 手柄

Xbox、PlayStation 和 Switch Pro 手柄能玩“弹窗潮”、开放世界、“撤离 404”“守住首页”“打下线”“组合键”“滚到底”“全部关闭”“进网”“弹窗篮球”“拆包”“占线”“全员上线”“回到顶部”“封锁端口”“红十”“纸牌接龙”“德州扑克”“21 点”“群发”“结束任务”“红心大战”“老虎机”“拔网线”“清除历史记录”“滑动验证”和“弹珠台”，菜单和商店也能用。按一下手柄，屏幕上的按键提示就换成它的键名，动键盘、鼠标或手指就换回来，拔掉手柄会暂停。

- 读手柄、键名和菜单选择用引擎的 `Pad`、`Menu`、`Nudges`，说明见引擎文档的操作一页。每款游戏只定哪个键做什么：城市和弹窗潮在 `games/city/src/hand.ts`，其余在各自的 `main.ts`。
- 城市和弹窗潮原来只认键盘和鼠标，所以 `hand.ts` 把手柄的按键换成键盘的键，选卡片时把光标放到选中的那张上，走路、开车和瞄准才直接读摇杆。
- 文字里的键写成 `{south}`、`{r2}` 这样，显示时换成手柄上印的字，五种语言都有。按位置起名，因为各家印的字不一样。“滚到底”“全部关闭”“进网”“拆包”的提示只写一遍，键盘的键放在 `[ ]` 里，`words.ts` 的 `forPad` 把它换成手柄的键，加新提示时照这样写。
- “拆包”用摇杆瞄准时，准星扫过敌人会转得慢一点；斜俯视时会对准摇杆方向上的敌人。轻推左摇杆走路没有脚步声。
- “占线”也这样瞄准。按下左摇杆开始跑，松开摇杆就停。上键点一下上车下车，按住是修车或拆图钉；L1、R1 换武器，在车里换座位。开地面的车时，没在瞄准的话视角会慢慢转到车后面。
- “红十”没有光标，摇杆在手牌里移动，拿牌、提示、出牌、不要各一个键，按钮上写着是哪个；菜单键进顶上那一排。
- 测试：`bun test/pad.mjs`，加 `city` 或游戏名（`siege`、`escape`、`brawl`、`combo`、`run`、`closeall`、`hoops`、`football`、`unpack`、`busyline`、`partners`）只跑一部分，要先用 `--test` 和各游戏自己的参数构建。“全员上线”“回到顶部”“封锁端口”“纸牌接龙”“德州扑克”“21 点”“群发”“结束任务”“红心大战”“大老二”“斗地主”“老虎机”“拔网线”“清除历史记录”“滑动验证”“弹珠台”“中国象棋”“清理缓存”的手柄在 `games/slide/test.mjs`、`games/pinball/test.mjs`、`games/legion/test.mjs`、`games/climb/test.mjs`、`games/blockade/test.mjs`、`games/patience/test.mjs`、`games/poker/test.mjs`、`games/blackjack/test.mjs`、`games/bubbles/test.mjs`、`games/fighter/test.mjs`、`games/hearts/test.mjs`、`games/maximize/test.mjs`、`games/admin/test.mjs`、`games/slots/test.mjs`、`games/plug/test.mjs`、`games/history/test.mjs`、`games/xiangqi/test.mjs`、`games/cache/test.mjs` 里测。手柄是假的，真手柄没测过。

### 多人联机

**每款游戏都要能和朋友一起玩**，新游戏从第一版就做（Grant 2026-12-31 定）。只限同一个局域网；网页版只有单机，联机只在电脑版和手机版里（同日定）。没有中心服务，有两种开法。同一个 Wi-Fi 里的人在多人页的列表里点一下就能进，也可以输入房间码。房主可以上锁，锁了仍在列表里，但要输入房间码才能进（Grant 2027-01-02 要的）：

- **开房间**：一位玩家的设备当主机，他自己也在玩。主机走了由引擎自动换一位。
- **开服务器**（只有电脑版能开）：电脑在后台算规则，自己不占座位，开的人可以不玩。关掉游戏窗口也不断，托盘图标里能重新打开或停止；停止、退出程序或电脑睡眠，房间就没了，不会换别人接着当。

一层管一件事，上面的不知道下面怎么做：

| 哪里 | 管什么 |
|---|---|
| `games/<代号>/src/online.ts` | 这款游戏怎么一起玩：几个人、能选什么、怎么开局和走一步。不碰页面 |
| `shared/online/` | 准备面板（`Party`）和五种走法，不认识任何一款游戏 |
| `lobby/src/tables.ts`、`company.ts` | 房间里打开同一款游戏的人坐一桌，把话送到 |
| `shared/online/room.ts` | 房间叫什么、最多几人、第几版。联机消息变了就把 `version` 加一 |
| `shared/online/keeper.ts`、`house.ts` | 开服务器时在后台算规则、发牌、管座位。规则就用各款的 `online.ts`，用的是引擎的 `syndroo/server` |
| `shared/online/walks.ts` | 服务器把每个人的样子和位置合成一份发给大厅里的人，人多也不会每人发给每人 |
| `lobby/src/server.ts`、`desktop/house.js` | 服务器自己的进程，和电脑版里开、关它的地方 |
| `shared/online/wires.ts` | 房间码就是主机在局域网里的地址，不用广播也不用服务 |
| `shared/online/near.ts`、`lobby/src/near.ts` | 附近房间的列表：前一个把引擎的 `Beacon`、`Nearby` 接到外壳上，后一个是界面 |
| `desktop/near.js`、`Near.java`、`Near.swift` | 用 Bonjour 服务 `_browsiege._tcp` 报出自己的房间、找别人的，三个平台各一份，做的事一样。每次内容变了就换一个服务名，因为旧安卓收不到同名服务的变化 |
| `desktop/wires.js`、`Lan.java`、`Lan.swift` | 网页做不到的普通连线，三个平台各一份，做的事一样 |

走法选最简单又合适的一种：

- `live`：动作类。带头的那台算规则，别人的动作发给它，状态发回来；带头的走了由下一位接着算，走掉的人由电脑代打。规则每秒不是走 60 步的，在 `online.ts` 里写 `hz`，服务器没有画面，只能靠它知道。数字不用细到三位小数的，写 `grain`（例如 `{ x: 0.01 }`），服务器发给大家的局面会更小，占线就是这样。
- `turns`：牌桌。只有带头的那台有整副牌，每人只收到自己看得到的 `view()`，绝不能把整个状态发出去。
- `moves`：规则完全确定的回合游戏。每台都算整局，只传每一步，对不上就重发整个状态。
- `race`：各玩各的同一道题，只传进度。先完成的赢；`most` 是都倒下后走得最远的赢。

给游戏接联机：

1. 写 `src/online.ts`。别人发来的东西一律用 `shared/online/check.ts` 查过再用。它也会在没有网页的服务器里运行，所以它和它引用的文件加载时不能碰 `document`、`window`。
2. 页面里 `Party.here({ game, begin, back, lang })`。返回 `null` 就是单机，一切照旧；有值时“开始”按钮改叫 `party.ready(我选的, 选项)`，大家都准备好后 `begin` 会带着同一个种子被叫到。
3. 手柄的 `Menu` 要认 `party.sheet`，返回键先叫 `party.back()`。暂停不能停住别人。
4. 写 `games/<代号>/online.test.mjs`，跑 `bun test/online.mjs <代号>`（规则，不开页面，也查由服务器来算；占线还查 64 人一局）和 `bun test/two.mjs <代号>`（两个真页面，加 `--touch` 或 `--pad` 换操作）。

人数：玩家自己开的房间最多 8 人，因为每台设备要和其他每台直连；电脑开的服务器最多 64 人（`room.ts` 的 `SERVED`）。一局能坐几人看各款 `online.ts` 的 `seats`，现在只有占线到 64，别的还是 8，多出来的人等下一局。要放到 8 人以上的游戏，规则得让人人有位置，面板（`party.ts`）会自己分页，没有服务器时人数到不了那么多。

文字聊天和语音是大厅做的（`lobby/src/talk.ts`），每款游戏自动就有，游戏里不用写。`` ` `` 键和手柄两个摇杆一起按归它用，游戏别占；聊天开着时游戏还在跑。

分两队对打的游戏，`Party.here` 写 `sides: true` 时按进来的顺序轮流分。写成 `sides: (选项, 人数) => 每队几人`，每个人就能在面板上自己选队（没有队伍的玩法返回 0），满了可以排队，对面有人也想换就两人对换；最先到的人还能移人、让两个人对换、随机、平均，对打时语音只给队友听；`start` 的第四个参数是每个人选的队，交给 `seats.ts` 的 `sit()`。名单由引擎的 `Teams` 管（`shared/online/sides.ts`）。九款分两队的游戏都接了。面板的测试是 `bun test/teams.mjs`；规则那边在 `online.test.mjs` 写 `sides`，双人测试会自己换一次队。

其他测试：`bun test/wires.mjs` 查房间码和连线，`bun test/near.mjs` 查真的能互相看到房间，`bun lobby/test.mjs near` 是房间列表的界面，`bun lobby/test.mjs den` 从标题菜单进房间、一起选一款、一起开始，`bun lobby/test.mjs together` 从大厅开房间一直玩到同一局，换房主也查；`bun lobby/test.mjs server` 是电脑开服务器、大家进去玩，手机、手柄、键盘都查；`bun lobby/test.mjs crowd` 是服务器坐满 64 人：位置、名单分页、分队、一起开一局占线（先 `bun build.mjs --busyline` 再 `--lobby`）；`xvfb-run -a bun test/desktop.mjs server` 在打好的电脑版里查关掉窗口后服务器还在；`bun lobby/test.mjs together app` 是电脑和手机 App 进同一个房间。插件里的开放世界没有联机。

### 电脑自动对打

**每款游戏都要能让电脑自己打很多局，用来看平衡不平衡、规则合不合理，而且在自己的电脑上一条命令就能跑。** 新游戏从第一版就这样做（Grant 2026-12-30 定）。

```bash
bun install                     # 第一次要装
bun run auto                    # 全部游戏，快速跑，4 核约 10 分钟
bun run auto poker brawl        # 只跑这几款
bun run auto --long             # 仔细跑，局数多几倍，还给每个角色单独算，4 核要一个多小时
bun run auto --list             # 游戏的编号
```

跑完自动打开报告 `dist/out/auto/index.html`，同样的内容也打在终端里，数字存在旁边的 `result.json`。想边跑边用电脑，加 `--cores=2`。弹窗潮和开放世界要在网页里跑，用电脑上装好的 Chrome 或 Edge，不弹窗口；都没有时用 `CHROME=<路径>` 指定一个 Chromium。

- 报告里四种结果：“正常”；“看不准”是超出范围但可能只是运气，加 `--long` 再跑；“偏了”是确实超出范围，值得看，不一定是错；“坏了”是有局打不完、网页报错或脚本没跑成，只有这种会让命令以 1 结束。
- 种子是固定的，代码没变，结果就不变。所以改数值前后各跑一次就能比。
- 全由电脑玩，不代表真人。范围是按电脑的水平定的，写得比较宽，在 `tools/auto/games.mjs` 里改。
- 加一款游戏：写 `games/<代号>/tools/balance.mjs`，种子从 `from` 开始数，最后把总数（不是平均数）交给 `tell()`（`tools/auto/tell.mjs`），再在 `tools/auto/games.mjs` 加一条：跑什么、跑几局、什么算正常。至少查这几样：每局都打得完；一局多长；三档难度一档比一档难；站着不动赢不了；水平相同时两边各赢一半；每个角色、技能、阵容的胜率。
- 弹窗潮的电脑玩家在 `games/city/tools/tide/player.js`，会躲新招才算数：加了要躲的怪，也要教它躲，不然难度会显得偏高。开放世界的在 `games/city/tools/player.js`，只走路不开车。
- 各游戏自己的脚本照旧能单独跑，参数见各款的 README。

### 电脑的重活用 WebAssembly

国际象棋、中国象棋、五子棋、红心大战、大老二、斗地主和红十的电脑要往后算很多步，这部分写在各款的 `src/mind.ts`，由引擎的 `bunx syndroo wasm` 编译成 `src/mind.wasm.ts`。

- 改了 `mind.ts` 要重新编译：`bunx syndroo wasm games/<代号>/src/mind.ts`，两个文件一起提交。忘了的话，各款测试的 `wasm` 部分会不过。
- 仍然写 TypeScript，但只用函数、数字和一块内存，不用对象和数组，写法见引擎文档“重的计算”。同一个文件也直接当 JavaScript 跑，浏览器不支持 WebAssembly 时就用它，做的决定一样。规则改了（包括 Mod 能改的数值），`rules.ts` 和 `mind.ts` 两边都要改。
- 它一次只记一个局面，所以每次问之前要重新告诉它。
- 麻将、德州扑克和 21 点没有换：电脑平均一步 0.3 到 2 毫秒，快了也看不出来。

### 每款游戏都能加 Mod

**所有游戏都要能加 Mod，新游戏从第一版就做**（Grant 2026-12-31 定）。开放世界和弹窗潮有自己的一套，见上面“Mod”一节；其他游戏都用引擎的 `syndroo/mods` 和这里的 `shared/mods/`。

玩家在标题页点“Mod”，选样例或者打开自己的文件。`.json` 只改数值，`.js` 还能写规则。写一个 Mod 最快的办法：在列表里点样例旁边的 ↓ 存下来，改完再打开。

开了 Mod 以后，整个游戏和 Mod 一起在一个隔离的框里再跑一份，所以：
- 数值直接改，不影响外面的游戏。没开 Mod 时，游戏的行为一点都不变。
- 框里没有字节币，成绩另外存在 `<代号>_mods_kept`，不进记分牌。和朋友联机时可以一起玩同一个 Mod，见下面“和朋友一起玩 Mod”。
- 框里不能放秘密：浏览器不能完全禁止里面的东西往外传。

给一款游戏接上，照 `games/brawl/`（实时的）或 `games/hearts/`（回合制的）做：
1. `src/mods.ts`：`KIND` 写明开放哪些数值和范围，`apply()` 把它们写进游戏的表，`RULES` 写明规则在哪几步之后运行、能读什么、能做什么。这个文件不能碰网页，测试直接用它。
   - 一整张表用 `like(表)`，范围按原来的数自动定；跑得太快会穿墙的速度，要自己用 `num(最小, 最大)` 收紧。
   - 不是表里的数（`export const X = 3`）要先改成 `let`，再加一个 `tune()`。
   - 电脑会在脑子里试走的游戏，要用 `real` 排除那些试走的副本，不然规则会多跑。
   - 规则可能传来任何东西：数字先过 `amount(值, 最小, 最大)`，座位和编号先查有没有。
2. `src/mod.ts`：几行，读出这次开的 Mod。`main.ts` 的第一个 `import` 必须是它，这样别的文件读到的已经是改过的数。
3. `main.ts`：循环开始之前调用 `ruled(mod, 类, RULES)` 和 `mods({ id, samples, mod, party, loop, sound, keys, set })`。`keys` 是允许框里保存的名字，`set` 是带进去的选择，例如语言和角色。不能暂停的游戏加 `pauses: false`。按钮、列表和框都是运行时做的，不用改 `page.html`。标题页在小屏幕上刚好放满的，用 `put: beside('#start')` 把按钮放到“开始”旁边，或者放到角落，再跑那款的 `words` 或 `sizes` 测试。
4. `build.mjs`：照样包上 `shared/mods/build.mjs`。
5. `mods/`：至少两个样例，一个 `.json` 改数值，一个 `.js` 写规则，名字和说明写五种语言。
6. 测试：`bun build.mjs --<代号> && bun test/mods.mjs <代号>`。它会打开每个样例玩一会儿，试坏文件和乱来的规则，再用键盘、手柄和手机各走一遍。回合制的游戏要在那个文件的 `ACT` 里写明怎么出一步。
7. 改了开放的内容，旧的 Mod 不能用了，就把 `api` 加一。游戏自己的 README 写一节“Mod”。

#### 和朋友一起玩 Mod

接上 Mod 又给 `mods()` 传了 `party` 的游戏都有，不用另外写代码。测试是 `bun test/friends-mods.mjs <代号>`，三个人用第一个 `.json` 样例玩一局，`all` 是全部（加 `--touch` 是手机，`--lang=de` 换语言，`--served` 是房间在服务器上）。哪款实在不适合，传 `together: false`，联机时就没有 Mod 按钮。

- 桌上排第一的人选，其他人会被问“要一起玩吗”，同意后自动收到同一份，马上进自己的隔离框。不同意的人留在外面，标题页的“Mod”按钮可以改口。选的人能看到在等谁、谁不想用。
- 只能用 `.json`。没有字节币，成绩不留。
- 框里还是原来的联机：同一张桌子，只算已经同意的人。所以中途进来、排第一的人走了，都和平时一样。
- 排第一的人退出 Mod，大家一起结束；别人退出只结束自己的。
- 分了队，语音也只给自己队：框里的 `table.hush()` 由网页转给大厅。
- 一张表开放到多大，游戏就要放得下多大。“占线”的停车位比 Mod 能要的车少，多出来的车没有位置，联机换人带头时整局卡死。
- `shared/mods/friends.ts` 把桌子接到引擎的 `SharedMods`，并把框里说的话经过网页传给别人的框。

### 记分牌

所有游戏共用一份历史和战绩（Grant 2026-12-30 要求），代码在 `shared/content/scores.ts`，测试是 `bun test/scores.mjs`，界面在大厅（`lobby/src/board.ts`）。新游戏从第一版就要记。

- 一局打完时调用一次 `scored({ g, r, u, n, m, s, h })`：游戏编号（同 `lobby/games.json`）、结果 `won`/`lost`/`draw`/`done`（同屏双人这类没有输赢的用 `done`）、成绩的单位和数字、地图或长度（不同的不互相比最好）、用了几秒、角色。只有 `g` 和 `r` 必填。
- 不存文字，只存单位和数字，显示时再按语言拼：`score` [我方, 对方]、`place` [第几, 共几]、`wave`、`level`、`day`、`points`、`time`（秒）、`moves`。要加单位就改 `Unit`，并给大厅的五种语言加 `u_…`。
- 中途退出不记，带 Mod 的局不记。赢了以后还能接着玩的（弹窗潮无尽），再调用时带上第一次返回的编号，那一局改成新数字，不多算一局。
- 存档键 `scores`，留最近 200 局，总数一直累计。沙盒里和别人的网页上写不了，还没有代存。

### 字节币

所有游戏共用一个钱包（Grant 2026-12-30 定），代码在 `shared/content/coins.ts`，文字和图标在 `coin-words.ts`，测试是 `bun test/coins.mjs`。新游戏从第一版就要能赚字节币。

- 给多少：每款在 `games/<代号>/src/coins.ts` 里写两个只看局面的算式，`made(局面)` 是玩家自己做的事到现在一共值多少，`prize(局面)` 是胜利奖励。**这两个算式的单位是十分之一个字节币**，一分钟约 200，也就是 20 个（Grant 2027-01-02 要求所有数目降到十分之一，不然后面显示麻烦）；打倒一个小怪常常不到一个字节币，`Pay` 会攒够一整个再付。商店价格、赌注、余额这些别的数目都是整个的字节币。不带界面，网页和自动对打用同一份。普通难度赢一局约每分钟 20 个，输了约一半以下；简单乘 0.5，困难乘 1.5，比困难还难的一档（红十、中国象棋、国际象棋的“高手”）乘 2，练习和带 Mod 的局不给。只算玩家自己做的，队友做的不算。
- 怎么给：网页用 `shared/content/pay.ts` 的 `Pay`。开局 `begin(难度)`，每一步 `made(总数)`（只付新增的，当场进钱包，中途退出也留着，读旧存档不会重复给），结束时 `prize(数目)`（一局一次，玩家什么都没做就不给），再用 `show(元素)` 在结算页写一行“+N 字节币”。这一行放在已有的元素里面，别新开一个区块，不然小屏幕放不下。
- 看得见的掉落：动作游戏用同一个文件里的 `Drops`，敌人倒下时 `owed += made(...)` 再 `fall(屏幕位置)`，硬币掉出来自己飞向玩家，只是好看，不用去捡。球类和牌类只在结算页写。
- 数字对不对：`balance.mjs` 用 `tools/auto/tell.mjs` 的 `purse()` 把每分钟赚的交给 `bun run auto`，报告里有“赢一局每分钟赚的字节币”，12 到 38 算正常。`purse()` 收的也是十分之一的数。改了数字再跑一次。
- 数目怎么显示：字节币和 Cookie 的数目都用 `coin-words.ts` 的 `short(n)`：不到一千原样写，往上是 `1.23K`、`45.6M`、`7B`，五种语言一样，留三位，多的舍掉；写“还差多少”用 `short(n, true)`，往上进。牌桌上正在押的 Cookie 和兑换时选的数目写全。
- 存档键是 `byte-purse`。2027-01-02 前的钱包在 `byte-coins`，数目是现在的十倍：第一次打开时换算一次（不满一个的进成一个，没打完的牌桌先退回 Cookie），旧键只读不写，所以不会重复换算。
- 打过的局可以反复打的，要防止刷：“纸牌接龙”同一副牌只给一次。
- 局内买升级的“字节”（弹窗潮、守住首页、全员上线）是另一样东西，不进钱包，图标也不同。
- Cookie 也存在钱包里，和字节币 1:1 双向兑换：`cookies()` 看有多少，`toCoins(n)`、`toCookies(n)` 兑换，不够就什么都不变并返回 `false`。大厅的服务台和游戏结束页的“换成字节币”都用它们。
- Cookie 桌（全选、21 点、老虎机）：
  - 开局 `sitDown(游戏, 数目)`，先用手上的 Cookie，不够的部分自动用字节币换，之前用 `topUp(游戏, 数目)` 告诉玩家要换多少。返回 `{ id, put, left }`；返回 `null` 是两样加起来也不够，请玩家坐练习桌（白送 Cookie，不碰钱包）。
  - 每手或每刷结束 `setLeft(游戏, id, 剩余)`。
  - 结束或中途放弃 `leave(游戏, id)`，剩下的 Cookie 收回钱包，返回收回的 `paid` 和超过每日上限的 `over`。重复调用不会重复给。
  - 续玩时把 `id` 和自己的存档放在一起，用 `seatAt(游戏)` 核对，对得上就接着打，不要再调 `sitDown`。没续玩的那局，下次 `sitDown` 会先按最后的剩余退回。
  - 三款合计每天最多净赢 1,000，在离桌时算，兑换时不再限制。
- 字节币不卖、不能换钱、不能换实物、不能看广告领取。它能换成 Cookie 下注，一旦和真钱挂钩就成了真赌博。
- 钱包在 `localStorage`，只能用在自己的网页上。插件跑在别人的网页里，弹窗潮的网页版在沙盒里，要由外面代存：先用 `purseIn(存着的文字, 怎么写回去)` 换掉存放的地方，之后用法一样。插件存在 `chrome.storage` 的 `byte-purse`，和官网的钱包是两个；沙盒把赚到的发给外面的页面（`arcade/messages.ts` 的 `coins`），带 Mod 时外面不收。

### 大厅带来的东西

大厅卖的食品、物品和挂件（`shared/content/kit.ts`）能让一局轻微容易一点。算法在 `shared/boosts/`，是引擎 `syndroo/boosts` 发版前的替身，发版后只改 `index.ts`。

- 规则：能力最多加 10%，运气最多加 15%（按原来的机会算），创可贴、备用电池、骰子一局一次。单样东西让电脑自动对打的胜率变化超过 5 个百分点，就把数值调小。
- 不算的地方：朋友互相比的局、开了 Mod、练习、牌和棋、任何押 Cookie 的。这时也不会用掉。没有一样能多得字节币。
- 接一款游戏：写 `games/<代号>/src/boosts.ts`（它认哪几项），`Sim` 收一份 `Boosts`，用 `times`、`chance`、`use` 算；不带东西时随机数的次序和结果要和以前一模一样，要有测试。页面开局时 `new Along(boosts, { off })`，东西起作用时 `along.used(...)`，`scored({ …, k: true })` 给记分牌做标记，最好成绩分开记。最后把 `boosts` 写进 `lobby/games.json`。
- 联机一起过关：每人带的写进 `pick.kit`，开局的设备用 `packed()` 核对，`opts.kit` 是开局的人说算不算，例子是 `games/escape/src/online.ts`。
- 看平衡：`KIT=granola,battery bun games/slide/tools/balance.mjs`，`KIT=most` 是每项都到上限。不带的先跑一次再比。
- 2027-01-01 的结果：“滑动验证”普通难度、普通水平，不带 70.3%（960 局），能量棒 74.0%，最好的一套三样约 78%。“撤离 404”240 局看不出变化。“弹窗潮”慢手，不带约 10%（224 局），能量棒约 11%，汉堡、创可贴加仙人掌约 11%（各 112 局）；小闹钟在那里会到 17%，所以不接。

### 搬一款旧游戏

1. 留一份旧版的构建。
2. 只换外围，不动规则和数值。
3. 在 `tools/same/<游戏>.mjs` 写几段操作，跑 `bun tools/same/run.mjs <游戏> <旧构建> <新构建>`。两版用同样的时钟、随机数和操作，逐步比状态，每 15 帧逐像素比画面，再比声音、存档、页面文字和每帧用时（最多慢 5%）。页面上还有别的画布要比，写进 `also`。显卡画的画面也能比；换了画法、只求看起来一样的，用 `near` 写允许差多少，并写明差在哪里。只看对错不量用时，前面加 `TIMES=0`，几段可以同时跑。

## 打包

一个命令打出网页、电脑和安卓的安装包，放在 `dist/package/`：

```bash
bun run package                # 全部
bun run package web android    # 只打几种：web、extension、pc（windows 加 mac）、linux、android
```

| 文件 | 是什么 |
| --- | --- |
| `browsiege-<版本>-web.zip` | 网页版，首页加 `app/games.json` 里的全部游戏。解压放到任何静态服务器，本机试玩用 `bunx serve browsiege-web` |
| `browsiege-<版本>-extension.zip` | 浏览器插件 |
| `browsiege-<版本>-windows-setup.exe` | Windows 安装程序（64 位） |
| `browsiege-<版本>-mac-arm64`、`-mac-x64` | 苹果芯片和 Intel 的 Mac 程序。在 Mac 上打包是 `.dmg`，在 Linux 上是 `.zip` |
| `browsiege-<版本>.apk` | 安卓 App |

- 要在 Mac 或 Linux 上跑。依赖它自己装。安卓要先有 Android SDK 和 Java 21，装好 Android Studio 并打开一次就都有了，缺了会先说缺什么。
- 安卓默认用测试签名，装不到正式版上面（要先卸载，进度会丢）。要正式签名就设环境变量 `ANDROID_SIGNING`，格式见 `app/README.md`，可以写在 `.env` 里，它不进仓库。
- 电脑程序没有付费的开发者签名。Windows 第一次打开会拦，点“更多信息”再点“仍要运行”。Mac 第一次打开会拦，到“系统设置 → 隐私与安全性”点“仍要打开”；在 Linux 上打的 Mac 包完全没签名，要先在 Mac 终端运行 `xattr -cr Browsiege.app && codesign --force --deep -s - Browsiege.app`。
- 电脑程序在 `desktop/`，用 Electron，里面就是网页版那些文件，不联网也能玩，F11 全屏。页面由 `bun build.mjs --site` 生成到 `dist/site/`，游戏和手机 App 相同，但首页是列表（手机 App 是大厅），列表最上面一张卡片进大厅，能和同一个 Wi-Fi 的朋友玩，大厅由 `bun build.mjs --lobby --hall` 生成到 `dist/hall/`，“弹窗潮”用宽屏关卡。
- 测试：`bun test/desktop.mjs`（先 `bun run package linux`），在 Linux 上打开真的程序，把每款游戏点开一遍。
- 这里只打包，不发布。发布见下一节。

## 发布

版本号变了的改动合并到 main，就会自动发布（`.github/workflows/release.yml`，逻辑都在 `tools/release.mjs`）。版本号没变就什么也不发。

1. 在 PR 里把 `package.json`、`extension/static/manifest.json` 和 `app/app.json` 的版本号改成同一个新号。
2. 写 `releases/<版本号>.md`，这就是发布页上的更新说明。那一页是公开的，不要提还没公开的游戏。
3. PR 上会先构建一遍，在安卓模拟器里测，不发布。文件放在那次运行的 Artifacts 里，可以先装到手机上试。缺说明或版本号对不上会报错。
4. 合并后，这个仓库的提交打上 `v<版本号>` 标签，插件 zip、安卓 APK 和校验值放到公开仓库 [daiyanze/browsiege](https://github.com/daiyanze/browsiege/releases) 的发布页，这个仓库也有一份[同样的发布页](https://github.com/daiyanze/browsiege-game/releases)，文件逐个相同（从 0.20.0 之后的版本开始）。官网上的下载按钮不会跟着变。

中途失败时，发布页还是别人看不到的草稿，修好后在 Actions 里重跑就行。只有这个仓库的那一份没发成时，重跑只补这一份，不重新构建。之后在 daiyanze/browsiege 改了说明，这边不会跟着改。每次约 13 分钟 Linux 机器。

要用到两个 Secret：`RELEASE_TOKEN` 是只管 daiyanze/browsiege 的细粒度令牌，权限是 Contents 读写；`ANDROID_SIGNING` 是 APK 的正式签名，见 `app/README.md`。

## 已知限制

- 页面用内部容器滚动（而不是整个窗口滚动）时，城市只有一屏大。
- 固定在屏幕上的栏（顶栏、Cookie 横幅）目前不算城市的一部分。
- `chrome://`、Chrome 应用商店等页面浏览器不允许插件运行。
- 跨站时默认需要再点一次图标，在设置页授权所有网站后可自动继续。

