# Browsiege

一个 Chrome 插件游戏。点一下工具栏图标，当前网页就变成一座斜俯视角的像素城市：你操控主角在页面上走动、开车、接任务，页面上的元素就是城市里的东西，可以互动，也可以拆。

## 安装（开发版）

1. 打开 `chrome://extensions`，打开右上角的“开发者模式”。
2. 点“加载已解压的扩展程序”，选择 `dist` 文件夹。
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

## 网页版“弹窗潮”

不装插件，一个网页就能玩，只有“弹窗潮”，没有城市。手机竖屏，一根拇指拖动走位；电脑用宽屏关卡，W A S D 走位，Esc 暂停，卡片能按数字键也能点。

- `bun build.mjs --web` 生成 `dist-web/`，放到任何静态服务器都能打开。入口是 `src/game/web.ts`，页面在 `web/`。
- 关卡是 `web/levels/sale-touch.html`（竖屏，自己留出顶部信息栏 `--bar`）和 `sale-keys.html`（宽屏，`<html data-keys>`），文字在同目录的 `sale.json`，五种语言。
- `web/index.html` 按设备选关卡，把它放进至少 520×860（竖屏）或 1100×680（宽屏）的窗口再缩小显示。手机单独打开时改用 meta viewport 让整页变宽，窗口不缩放（避免 iPhone 上缩放窗口里的触摸出错）；套在别的页面里时才缩放。网址加 `#debug` 会显示收到的触摸和报错。
- 手指只读 touch 事件，鼠标读 pointer 事件，见引擎的 `src/input.ts` 里的 `attachTouch`。iPhone 不会把触摸送进只有 window 监听的 iframe，所以 `document.body` 上必须留一个 touchstart 监听；脚本造的触摸测不出这个问题，要用官网仓库的 `ios-check`（真 Safari、系统级点击）。
- 页面的 `<html data-hall="games.html">` 写了列表页地址，游戏里就有“返回列表”。官网用的是 `dist-web/game.js`，复制到官网仓库的 `site/play/tide.js`。
- 代码里 `solo` 表示在我们自己的网页上，`touch` 表示用拇指玩。插件里两个都是关的。
- 触屏的怪物数量和首领血量在 `src/game/tide/data.ts` 的 `MIN_ROOM_TOUCH`、`BOSS_TOUCH_HP`。
- 测试：`bun test/touch.mjs`（手机）和 `bun test/mods.mjs`（电脑和 Mod），先跑上面的构建。

## Mod

三个样例和写法在 [`mods/`](mods/README.md)。`web/arcade.html` 是试玩页。

- `src/game/mod/api.ts`：Mod 能写什么、能做什么。改了会让旧 Mod 失效的地方，要把 `API_VERSION` 加一。
- `src/game/mod/check.ts`：检查，不依赖网页，构建成 `dist-web/check-mod.mjs` 后 Node 里也能用。
- `src/game/tide/rules.ts`：一局用的数值，`data.ts` 加上 Mod 的改动。`data.ts` 本身不会被改。
- `src/game/mod/bridge.ts`：Mod 和游戏之间唯一的门。
- `src/web/arcade.ts`：把游戏、关卡和 Mod 写进一个 `sandbox="allow-scripts"` 的框，用 CSP 关掉所有加载。成绩由外面的页面记，Mod 按“编号@版本”分开。`play()` 会给所在页面加上 `frame-src 'none'`，防止 Mod 把框换成别的网页，所以那个页面不能再嵌别的框。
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
- 第 11 波起的普通怪（`foes-late.ts`，图在 `art-late.ts`）：自动更新读满进度条就给周围的怪升级；正在加载沿红线猛冲；在线客服发追人的消息；付费墙正面几乎打不动；无痕窗口平时看不见也打不到。
- 特殊怪（`specials.ts`，图在 `art-special.ts`）：19 个加第 15、20、25、30 波的大怪。每波放哪个写在 `WAVES`，招数的数值在 `BIG`。`SPECIAL_AT` 是它们在一波里登场的时间。
- 第二批怪（37 种）：普通怪在 `foes-new.ts`，特殊怪、精英和首领在 `specials-new.ts`，图在 `art-new.ts`，数值是 `data.ts` 的 `NewSmall`、`NewSpecial`、`MAIL` 到 `DRAIN` 那几张表和 `ODD`。`TWINS` 写谁和谁二选一，`CROWDS` 是没有特殊怪的五波换成哪群怪。新的普通怪直接混在 `WAVES` 里。
- 每波用新的还是旧的由 `rules.ts` 的 `swapped()` 按这一局的种子算，同一个种子永远一样，下一波的提示也跟着换。Mod 自己写的波次不换。
- 全屏广告的“几秒后可跳过”走完之前打不动，只能躲；可以跳过时盾就开了。半血以后倒计时会突然多 3 秒。
- 角色：开局先选一个，再选武器。蜜獾只靠武器，是其他角色的基准；鳄鱼自动咬住身边最近的一个，咬掉回血；狐狸甩出钓鱼邮件，把最远的敌人钩到面前（倒计时弹窗不钩，太重的只受伤）；袋鼠不时复制出分身替玩家打；浣熊每捡 5 个字节扔一袋会炸的垃圾；山羊一直走就会冲撞；河豚定时射刺，挨打时马上射一大圈；企鹅扔出在敌人之间弹的关闭按钮；章鱼能带六把武器，开局两把；蝙蝠飞过图片和按钮（它在上面时，敌人和子弹也能过去），用声波伤敌回血；火烈鸟站得越久射得越快；蜗牛留下让敌人变慢掉血的黏液；河狸立滚动条当坝，挡住敌人和子弹；负鼠挨打就装死，起来把周围震呆；水豚的加载圈转满就推开敌人、回一点血；仓鼠攒满一嘴 Cookie 再一口气吐完；树懒用网线抽打一大片并让它们慢很久；公鸡打鸣定住周围的敌人；大象把敌人和字节吸过来再喷飞（倒计时弹窗不吸）；变色龙隔几秒隐身，敌人只会去它最后出现的地方；螃蟹同时剪左右两边，横着走更快；鲨鱼朝前方的敌人冲一段，途中不受伤；蜜蜂会飞，带着小蜂；大猩猩用回车键砸地；熊猫轮流切换浅色（武器打得快）和深色（武器打得疼）；兔子刷新武器，挨打退回几秒前的位置和生命；乌龟隔几秒竖起一圈挡子弹、烫敌人的防火墙；青蛙踩着敌人的头连跳再跳回原地（倒计时弹窗不踩），途中不受伤；猫头鹰标出生命最多的敌人，它受到的伤害都变高；孔雀射一扇穿透的羽毛；蜘蛛在敌人堆里拉网；贪吃蛇的身子会伤人，吃字节变长，每波重新开始；小黄鸭放诱饵，敌人都追它，然后炸开；羊驼每次随机出四招之一，不会连着重复；小猪手上字节越多打得越疼；狮子钉住最近的几个再咬。太重的敌人不会被定住、吸走或挡住。差别和数值在 `data.ts` 的 `HEROES` 和它下面的几张表，做法在 `heroes.ts`、`heroes-more.ts` 和 `heroes-last.ts`，画面在 `assets/heroes/`（见 `assets/README.md`）。美术包只换蜜獾的样子。
- 第二批 36 个角色：做法在 `heroes-new.ts`（类 `NewActs`），招数的画面在 `heroes-new-art.ts`，图由 `tools/heroes/` 的 `fourth.mjs`、`fifth.mjs`、`sixth.mjs` 生成。每个的绝活见 `src/i18n/zh.ts` 的 `tide.heroes`。蝴蝶会换三个样子（`grub`、`pupa` 是前两个），鸭嘴兽每波借一个别人的绝活（`role`）。一共 72 个，选角色界面电脑分两页，手机分四页，按 Q 换页。
- 开放世界里也能换成任意角色：Esc 菜单按 C（`src/game/wardrobe.ts`），只换样子，没有绝活，存在 `pt_hero`，盖在美术包上面；在设置页换美术包会取消它。从城市进弹窗潮时默认就是这个角色。
- 武器：键锤、手枪、拦截盾（也挡子弹）可以开局选，火箭筒、霰弹、飞镖在商店买。开局两个武器位，在商店买扩展坞（`dockStation`，出现概率是 `SLOT_OFFER`）加到六个，买下后那一格换成一把新武器；每把最高五级。每把都有自己的图（`src/game/tide/arms.ts`），浮在主角身边，瞄准时转向，开火时后坐或挥动；商店和武器栏用同一张图。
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
- 数值都在 `src/game/tide/data.ts`。最好成绩按网站存在 `pt_tide`。

## 语言

游戏、设置页和插件简介有中文、英语、法语、德语和巴西葡萄牙语。默认跟随浏览器语言，浏览器用的不是这五种时显示英语。可以在 Esc 菜单按 L 或在设置页切换，正在玩的页面马上换过去，任务进度不变。

- 文字都在 `src/i18n/`，每种语言一个文件。`zh.ts` 是范本，少写一条或多写一条，`bunx tsc --noEmit` 会报错。
- `{name}` 是运行时填进去的内容，`{n|page|pages}` 按数量选单复数，`{move}` 是移动键。
- 任务文案的变体、机器人名字、波次提示和横幅文字按位置取用，每种语言的条数必须一样，这样同一个网址在各种语言里是同一组任务。
- 法语键盘上移动键印的是 Z Q S D，位置和 W A S D 相同。https 页面会读实际键盘布局，其他页面按语言猜。
- 选择存在 `pt_lang`，没有这一项就是跟随浏览器。名称和 Chrome 自己显示的简介由 `build.mjs` 写进 `_locales`。
- 改完跑 `bun test/i18n.mjs`，它会比对各语言的条目，并在每种语言里走一遍所有界面，检查有没有漏译、截断和重叠。
- 加一种语言：复制 `en.ts` 翻译，再加到 `lang.ts`、`game.ts`、`options.ts`、`system.ts`、`llm.ts` 和 `build.mjs` 的列表里。

## 美术包

设置页的“外观”可以导入美术包（zip），给主角换样子。装好的包可以随时切换，正在玩的页面会马上换上。

- 四套现成的包和一个空白模板在 `packs/`，运行 `bun make-packs.mjs` 打包到 `dist-packs/`。格式和图片要求写在 `packs/my-pack/README.txt`。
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

```bash
bun install
bun build.mjs            # 生成 dist/
bun build.mjs --test     # 另外生成 dist-test/（预先授予所有站点权限，供自动化测试用）
bun test/make-fixtures.mjs
bun test/run.mjs         # 可加 article、tilt、chapter、heavy 只跑一部分
                          # 玩法测试：本地测试页上的移动、破坏、载具、任务、还原
bun test/tide.mjs         # 弹窗潮：进入、打一局、商店、复原、退出
bun test/tide-foes.mjs    # 弹窗潮每波二选一的怪，两边各跑一遍，手动走时钟
bun test/tide-new.mjs     # 第二批角色的绝活和第二批怪物的规矩，手动走时钟
bun test/tide-full.mjs    # 弹窗潮后半段：每种敌人、首领、新武器、无尽模式，手动走时钟
bun test/heroes.mjs       # 弹窗潮的角色：选择、外观、各自的绝活
bun test/i18n.mjs         # 语言：条目比对，五种语言的界面检查
bun test/legion.mjs       # 全员上线：规则、鼠标、手机、手柄，要先用 --legion 构建
bun test/engine.mjs       # 引擎只从 src/engine 引入，搬完的游戏互不引用。引擎自己的检查在它的仓库里
bun test/ext.mjs         # 插件流程测试：点击启动、存档、跨页续玩、设置页
bun make-packs.mjs && bun test/packs.mjs   # 美术包：导入、切换、删除、拒绝坏文件。后面加网址可在真实网页上试
```

源码结构：
- `assets/` 主角和图标素材。换素材不用改代码，替换文件后重新构建即可，说明见 `assets/README.md`

- `src/content/` 几款游戏共用的内容：角色名单 `cast.ts`、弹窗怪的图 `popups.ts`。只能引用引擎
- `src/engine/` 只转交引擎。引擎在单独的仓库 [syndroo](https://github.com/daiyanze/syndroo)，用法见它的 README，这里用哪一版写在 `package.json`
- `src/game/world.ts` 城市怎么看待网页：哪种元素是哪种建筑、多耐打、多高
- `src/game/game.ts` 模拟主循环：主角、人物、车辆、武器、通缉。城市和弹窗潮是同一个程序：主循环、操作、声音、存档、粒子、网页地图和墙都用引擎，规则按上一帧的时长走，不是固定步长
- `src/game/audio.ts` 声音表，`src/game/bits.ts` 碎屑、烟、闪光和飞字的画法，两种玩法共用
- `src/game/missions.ts` 任务生成和推进。改完用 `bun tools/same/run.mjs game <旧构建> <新构建>` 对照，`touch`、`keys` 用 `dist-web`，`inside`、`city` 用 `dist-test`
- `src/game/tide/` 弹窗潮：`tide.ts` 规则，`data.ts` 数值，`art.ts` 敌人画面，`ui.ts` 面板和商店。它通过 `TideHost` 借用网页、主角和特效，通过 `ModeLayer` 把画面交给渲染器
- `src/game/render.ts`、`facade.ts`、`sprites.ts`、`hud.ts` 画面、墙面装饰、人车和界面；`src/game/generated/` 是构建时由素材生成的，不要手改
- `src/background.ts` 后台脚本：启动、跨页续玩、AI 剧情；`src/llm.ts` Claude 调用
- `src/options.ts`、`static/options.html` 设置页
- `src/pack.ts` 美术包的格式、检查和存取，`src/packzip.ts` 读 zip，`src/packui.ts` 设置页的“外观”
- `tools/skins/` 生成四套换装像素图的脚本

### 引擎

所有游戏都建在自研引擎上，它在单独的仓库 [syndroo](https://github.com/daiyanze/syndroo)。`bun install` 会按 `package.json` 里写的版本把它装好，需要能访问那个仓库。

- 游戏只从 `src/engine`、`src/engine/solid` 引入，不直接写包名。游戏之间不互相引用，几款共用的角色名单和怪物图放在 `src/content/`。
- 要改引擎，先在它的仓库里改好、推送，再换 `package.json` 里的版本。边改边试用 `bun link ../syndroo`。
- 完整的例子：`src/brawl/main.ts`、`src/combo/main.ts`，鼠标和手指拖放的 `src/siege/main.ts`，3D 的 `src/unpack/view.ts` 和 `src/escape/deep.ts`，把网页变成地图的 `src/game/world.ts` 和 `src/game/facade.ts`。

### 手机、手柄、键盘

**每款游戏都要能只用手机触屏、只用手柄、只用键盘（可以加鼠标）从开局玩到结束，菜单和商店也算。** 新游戏从第一版就这样做，加新功能时三种操作一起加（Grant 2026-12-29 定）。

- 提示跟着玩家手上的东西换：手机上不出现键名和“点鼠标”，手柄显示自己的键名，五种语言都写。
- 手机：横屏竖屏都不能有按钮重叠、出界或小于 42 像素；两个拇指的操作用引擎的 `Thumbs`；页面避开刘海（`viewport-fit=cover` 和 `safe-area-inset`）。触摸要在 `document.body` 上监听，只监听 window 时 iPhone 在框架里收不到。
- 手柄：见下一节。
- 键盘：靠光标摆放的游戏，方向键移动格子、回车放下或拿起（“守住首页”“全员上线”是样例）。射击和瞄准可以用鼠标。
- 每款的测试都要有触屏、手柄和键盘三部分。真手机和真手柄这里测不了，合并时写明。
- 新游戏照这个页面约定做，手机 App 靠它们控制游戏：开局后 `body` 带 `playing`，`#pause` 点一下就暂停，暂停页和结束页是 `#paused`、`#done`，返回列表的地址在 `<html data-hall>`。
- 例外只有开放世界：它是电脑版 Chrome 的插件，没有手机版。

### 手柄

Xbox、PlayStation 和 Switch Pro 手柄能玩“弹窗潮”、开放世界、“撤离 404”“守住首页”“打下线”“组合键”“滚到底”“全部关闭”“进网”“弹窗篮球”“拆包”“占线”“全员上线”“回到顶部”“封锁端口”“谁是队友”“空标签页”“全选”“群发”和“结束任务”，菜单和商店也能用。按一下手柄，屏幕上的按键提示就换成它的键名，动键盘、鼠标或手指就换回来，拔掉手柄会暂停。

- 读手柄、键名和菜单选择用引擎的 `Pad`、`Menu`、`Nudges`，说明见引擎文档的操作一页。每款游戏只定哪个键做什么：城市和弹窗潮在 `src/game/hand.ts`，其余在各自的 `main.ts`。
- 城市和弹窗潮原来只认键盘和鼠标，所以 `hand.ts` 把手柄的按键换成键盘的键，选卡片时把光标放到选中的那张上，走路、开车和瞄准才直接读摇杆。
- 文字里的键写成 `{south}`、`{r2}` 这样，显示时换成手柄上印的字，五种语言都有。按位置起名，因为各家印的字不一样。“滚到底”“全部关闭”“进网”“拆包”“占线”的提示只写一遍，键盘的键放在 `[ ]` 里，`words.ts` 的 `forPad` 把它换成手柄的键，加新提示时照这样写。
- “拆包”用摇杆瞄准时，准星扫过敌人会转得慢一点；斜俯视时会对准摇杆方向上的敌人。轻推左摇杆走路没有脚步声。
- “占线”也这样瞄准。按下左摇杆开始跑，松开摇杆就停。上键点一下上车下车，按住是修车或拆图钉；L1、R1 换武器，在车里换座位。开地面的车时，没在瞄准的话视角会慢慢转到车后面。
- “谁是队友”没有光标，摇杆在手牌里移动，拿牌、提示、出牌、不要各一个键，按钮上写着是哪个；菜单键进顶上那一排。
- 测试：`bun test/pad.mjs`，加 `city` 或游戏名（`siege`、`escape`、`brawl`、`combo`、`run`、`closeall`、`hoops`、`football`、`unpack`、`busyline`、`partners`）只跑一部分，要先用 `--test` 和各游戏自己的参数构建。“全员上线”“回到顶部”“封锁端口”“空标签页”“全选”“群发”“结束任务”的手柄在 `test/legion.mjs`、`test/climb.mjs`、`test/blockade.mjs`、`test/patience.mjs`、`test/poker.mjs`、`test/bubbles.mjs`、`test/fighter.mjs` 里测。手柄是假的，真手柄没测过。

### 搬一款旧游戏

1. 留一份旧版的构建。
2. 只换外围，不动规则和数值。
3. 在 `tools/same/<游戏>.mjs` 写几段操作，跑 `bun tools/same/run.mjs <游戏> <旧构建> <新构建>`。两版用同样的时钟、随机数和操作，逐步比状态，每 15 帧逐像素比画面，再比声音、存档、页面文字和每帧用时（最多慢 5%）。页面上还有别的画布要比，写进 `also`。显卡画的画面也能比；换了画法、只求看起来一样的，用 `near` 写允许差多少，并写明差在哪里。只看对错不量用时，前面加 `TIMES=0`，几段可以同时跑。

## 打包

一个命令打出网页、电脑和安卓的安装包，放在 `dist-package/`：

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
- 电脑程序在 `desktop/`，用 Electron，里面就是网页版那些文件，不联网也能玩，F11 全屏。页面由 `bun build.mjs --site` 生成到 `dist-site/`，和手机 App 同一套首页和外壳，只是“弹窗潮”在电脑上用宽屏关卡。
- 测试：`bun test/desktop.mjs`（先 `bun run package linux`），在 Linux 上打开真的程序，把每款游戏点开一遍。
- 这里只打包，不发布。发布见下一节。

## 发布

版本号变了的改动合并到 main，就会自动发布（`.github/workflows/release.yml`，逻辑都在 `tools/release.mjs`）。版本号没变就什么也不发。

1. 在 PR 里把 `package.json`、`static/manifest.json` 和 `app/app.json` 的版本号改成同一个新号。
2. 写 `releases/<版本号>.md`，这就是发布页上的更新说明。那一页是公开的，不要提还没公开的游戏。
3. PR 上会先构建一遍，在安卓模拟器里测，不发布。文件放在那次运行的 Artifacts 里，可以先装到手机上试。缺说明或版本号对不上会报错。
4. 合并后，这个仓库的提交打上 `v<版本号>` 标签，插件 zip、安卓 APK 和校验值放到公开仓库 [daiyanze/browsiege](https://github.com/daiyanze/browsiege/releases) 的发布页。官网上的下载按钮不会跟着变。

中途失败时，发布页还是别人看不到的草稿，修好后在 Actions 里重跑就行。每次约 13 分钟 Linux 机器。

要用到两个 Secret：`RELEASE_TOKEN` 是只管 daiyanze/browsiege 的细粒度令牌，权限是 Contents 读写；`ANDROID_SIGNING` 是 APK 的正式签名，见 `app/README.md`。

## 已知限制

- 页面用内部容器滚动（而不是整个窗口滚动）时，城市只有一屏大。
- 固定在屏幕上的栏（顶栏、Cookie 横幅）目前不算城市的一部分。
- `chrome://`、Chrome 应用商店等页面浏览器不允许插件运行。
- 跨站时默认需要再点一次图标，在设置页授权所有网站后可自动继续。

## 撤离 404（丧尸撤离，独立小游戏）

十二个人从网页底部跑到顶部，途中守四个点，被抓到就变成丧尸去追队友。全员变丧尸且没人到终点就失败。目前是单人加电脑队友，文字有中英法德葡五种，都在 `src/escape/words.ts`，按 `<html lang>` 选。

- `bun build.mjs --escape` 只生成 `dist-escape/`（`index.html` 和 `escape.js`），直接打开就能玩。
- `src/escape/map.ts` 是地图和四个守点的数值，`sim.ts` 是规则，`bots.ts` 是电脑玩家，`render.ts`、`art.ts`、`sound.ts` 是画面和声音，`main.ts` 是页面和操作。
- 开局先选角色，一共 36 个，队友从剩下的里随机选，不重复。`heroes.ts` 是名单和数值（走路、枪伤、绝活间隔、触发距离），`gifts.ts` 是绝活，`gift-art.ts` 是绝活的画面，`src/content/words.ts` 是五种语言的名字和说明。绝活都自动触发，变成丧尸后失效；电脑队友的间隔是玩家的 `LAG` 倍。
- 加新角色：在 `heroes.ts` 末尾加一行，补 `gifts.ts` 和 `src/content/words.ts`，重跑 `sheet.py`。选角色界面按 36 个排（电脑 12×3，手机 6×6），再多要滚动。
- 跳跃：`map.ts` 里 `up` 大于 0 的东西（按钮、纸箱、台阶等，画面上有亮边和黄箭头）能跳上去，一次跳一级，`up: 2` 要从一级上去；`HOLES` 是只能跳过去的缺口，最宽 2 格。掉进缺口的人 1.3 秒后从原处爬上来，弹窗丧尸掉下去就没了。丧尸要在箱子下停一会儿（`CLIMB`）才跳得上来，挨枪会重新计时，上来之前抓不到人。寻路 `Field` 知道哪里要跳，`ahead()` 判断往前走该不该跳，电脑和手机的自动跳都用它。电脑按空格跳，道具和猛扑是 E 或右键。
- 武器：`guns.ts` 的 `GUNS` 是 21 把武器的数值，`mag` 为 0 的不用换弹，`near` 表示贴身才打得到、队友不去捡也不买。步枪、霰弹枪、冲锋枪是原有的；10 把来自弹窗潮，图和它共用 `src/content/arms.ts`；8 把和报错手雷来自“拆包”，图在 `arms.ts`。会飞、会爬、会埋的东西是 `s.bolts`，在 `bolts()` 里走。每局把 10 把不同的武器随机放到 `map.ts` 的 10 个位置，起点没有。
- 字节和商店：`shop.ts` 是价格、掉落和准备时间（`PREP` 20 秒，全是电脑时 2 秒）。丧尸倒地掉字节，只有真人玩家能捡，走近会自己飞过来。准备时起点的门（`START_GATE`）关着，买东西走 `Input.buy`，`Input.ready` 提前开门；同一格换买会全额退回。字节存在 `exit404-bytes`，开门时才扣，所以准备时退出不亏。队友开局有随机的零钱（`PURSE`），买得起就买。文字在 `shop-words.ts`。黄色方块只留给字节。
- 主循环、按键、双手触屏、声音、存档、镜头和 3D 层用 `src/engine/`。改完用 `bun tools/same/run.mjs escape <旧构建> <新构建> 900` 对照，五段分别是俯视、背后、第一人称和手机上的前两种。
- 3D 视角：`deep.ts` 用引擎的 3D 层画同一局游戏，不碰规则。选角色页的 `#views` 选俯视、3D 背后或 3D 第一人称，存在 `exit404-view`，浏览器开不了 WebGL 就退回俯视。角色和弹窗是朝着镜头的纸片，墙、箱子和枪是立体的；挡在镜头和玩家之间的人变半透明；地面走近了才画；画得慢时自动降低清晰度；名字、准星和提示画在上层的 `#over`。特效的计时在 `render.ts` 的 `age()`，两种画面共用。电脑用鼠标转视角（先锁定鼠标，锁不了就靠移动和屏幕两侧），手机左半边走、右半边看、轻点跳。
- 规则和画面分开，为以后联机准备：所有人（包括电脑）只通过 `Input` 行动，`sim.step(inputs)` 每次走 1/60 秒，整个状态能存成文本再读回。联机时由房主运行 `Sim`，其他人发送 `Input`，接收状态和 `events`。`new Sim(seed, [0, 3])` 表示 0 号和 3 号由真人控制，第三个参数 `{ 0: 'croc' }` 指定谁用哪个角色。
- 调难度：`bun tools/escape/balance.mjs [局数] [角色] [TIDE]` 让电脑自己打很多局并给出结果。`sim.ts` 的 `TIDE` 是总的怪物密度。
- 队员图 `assets/escape/team.png` 由 `python3 tools/escape/sheet.py` 生成，蜜獾来自 `assets/player`（去掉锤子），其余来自弹窗潮的 `assets/heroes/`。
- 更新官网：把 `dist-escape/escape.js` 复制成官网的 `site/play/escape.js`；改了 `web/escape.html` 的结构或样式，官网的 `templates/escape.html` 要一起改；画面大改后用 `bun tools/escape/film.mjs <目录>` 重录卡片录像。
- 测试：`bun test/escape.mjs`，加 `rules`、`guns`、`shop`（字节和商店）、`keys`、`touch` 或 `deep`（3D）只跑一部分。

## 拆包（回合制射击，外文名 Zip Bomb）

每队 5、10 或 16 人，一边把压缩包炸弹放到 A 点或 B 点，一边守住或拆掉它，每回合用赚来的钱买武器。同一套规则有两种视角：第一人称 3D 和斜俯视，按 V 随时切换。五种语言，五张地图，开局前选。键盘鼠标、手柄和手机都能玩。

- `bun build.mjs --unpack` 只生成 `dist-unpack/`（`index.html` 和 `unpack.js`），直接打开就能玩。
- `src/unpack/data.ts` 是全部数值，`maps.ts` 是全部地图，`map.ts` 载入其中一张并管挡路和视线，`sim.ts` 是规则，`bots.ts` 是电脑玩家。这四个不碰画面。所有人只通过 `Input` 行动，`sim.step(inputs)` 每次走 1/60 秒，状态是能存成文本的纯数据，联机时由房主运行。
- 加地图：在 `maps.ts` 的 `MAPS` 里加一项，按格子写房间、掩体、出生区、A 点和 B 点、配色和地上的字，再写电脑要知道的：进攻路线 `lanes`、守点和看哪里 `hold`、放好炸弹后站哪里 `keep`、算作进了哪个点的范围 `zone`。菜单、小地图和两种视角会自动带上它。`banner` 是人看不过去的高横幅，其余掩体可以跳上去。布局必须自己设计，不能照描别的游戏的地图。`bun test/unpack.mjs rules` 会查每张图是否连通、出生点能否互相看见、守点看不看得到要看的地方。防守方跑去守点的路上如果会被进攻方远远看见，进攻方就会明显偏强，先用横幅挡住，再调 `calm`。
- 手机上左手走，右手在第一人称里拖动转视角，准星停在敌人身上会自动开火（暂停页能关），在斜俯视里拖动瞄准开枪、松手扔投掷物。按钮只在用得上时出现，见 `main.ts` 的 `press`、`thumbed` 和 `buttons`；文字里的 `[E]` 这类键由 `words.ts` 的 `forTouch` 换成按钮上的字。
- 用的是自研引擎：主循环、按键、存档、有方位的声音（`Stereo`）和 3D 层（`src/engine/solid`），见引擎的 README。
- `view.ts` 用引擎的 3D 层画两种视角，同一个世界只换镜头：第一人称是透视镜头加手上的武器，斜俯视是平行镜头，墙画矮一些，看不见的地方压暗，敌人在视线外不显示。`paint.ts` 画墙面、地面和角色的队伍描边，武器由 `src/content/arms.ts` 和 `arsenal.ts` 的像素图逐格加厚成立体。`sound.ts` 是声音表，`main.ts` 是页面和操作。
- 和旧画法对照：`bun tools/same/run.mjs unpack <旧构建> <新构建> 880`，三段分别是第一人称、斜俯视和 32 人。
- 武器都是浏览器里的东西，名字、外形和数值是自己的，不用别的游戏的：22 把枪、锤子、手雷、闪光、烟雾、护甲、头盔、解压工具、夜间模式，外加弹窗潮的置顶图钉。`data.ts` 的 `ALL` 每行写价钱、伤害、弹匣、哪一方能买，行尾注明它的用处；名字在 `words.ts`；弹窗潮没有的武器图在 `arsenal.ts`，按像素格写矩形。加一把枪就改这三处。
- 手雷、闪光和烟雾按 `FLY` 飞行和反弹；自己扔的手雷和闪光会伤到自己，不会伤到队友。烟雾挡住电脑的视线、小地图和敌人头顶的标志，由 `sim.smoked()` 判断。
- 斜俯视时鼠标只给方向，上下由程序对准那个方向上的敌人；所有人最远看 13 格，免得被屏幕外的人打中。
- 阴影只算一次，因为会动的东西不投影，人物脚下是一个圆影。画面慢于每秒 48 帧时自动降低清晰度。
- 调难度：`bun tools/unpack/balance.mjs [局数] [我方] [对方] [看多远] [每队人数] [地图]`，难度是 easy、normal、hard。电脑的反应、误差在 `data.ts` 的 `SKILLS`。
- 测帧率：`bun tools/unpack/fps.mjs [秒数] [宽] [高] [每队人数] [地图]`。没有显卡的机器上只看 `work`，也就是每帧自己的计算时间。玩的时候左上角也显示帧率，暂停后有两种视角各自的平均值。
- 文字全部在 `src/unpack/words.ts`，按 `<html lang>` 选中英法德葡，认不出的语言用英文。外文名只在 `NAME` 写一次。`T` 和 `SHELF` 是当前语言的武器名和货架名，“占线”也直接读它们；`ALL` 是五种语言的全部文字。角色名用 `src/content/words.ts` 的。武器说明里的弹匣数和秒数从 `data.ts` 取，不手写。
- 放上官网时在 `<html>` 上加 `data-hall="games.html"`，开始、暂停和结束页就会有返回列表的链接，同时不再显示帧率。
- 官网卡片的短片：先 `bun build.mjs --unpack`，再 `bun tools/unpack/film.mjs <文件夹> [语言]`，每种语言出一个 8 秒的 mp4 和一张 webp。镜头写在 `SHOTS`，种子相同对局就相同；规则或电脑玩家改过之后要重新挑镜头。
- 战绩页是 `main.ts` 的 `board()`：按住 Tab、手柄的 View 键，或手机上按住顶部的比分时显示，松开就收起，游戏不暂停。两队各按击倒数排，写着谁已倒下；带炸弹的只标自己这边的。手柄静音改在暂停页里。
- 测试：`bun test/unpack.mjs`，加 `rules`、`eyes`、`above`、`touch` 或 `words` 只跑一部分，`touch` 用两个手指玩一遍，`words` 逐页查五种语言有没有漏字和溢出。

## 守住首页（塔防，独立小游戏）

用动物和网页积木摆迷宫，让弹窗绕远路，再用袋鼠和狐狸把它们送进 404 坑。九关：商品页、评论区、结算页、搜索页（首页在中间，左右夹击）、相册（八张大图）、直播页（三面入口）、下载站（满地坑）、后台（长走廊堵缺口）、排行榜（三个入口、三次首领），每关 10 到 16 波。五种语言，外文名 Hold the Homepage、Défendez l’accueil、Rettet die Startseite、Defenda a página inicial。官网地址是 `siege.html`。

- `bun build.mjs --siege` 只生成 `dist-siege/`（`index.html` 和 `siege.js`），直接打开就能玩。
- `src/siege/data.ts` 是全部数值，关卡在 `LEVELS`：大小、入口、坑、固定墙、积木、波次。加一关就加一条，选关页自动出现；第四关起地图用 `draw()` 里的字母画，入口可以在任意一边，`words.ts` 每种语言的 `levels` 补名字和介绍、`tips` 里补一句提示。通知总从离首页远的那一侧飞来。`sim.ts` 是规则，不碰画面，状态是纯数据，没有随机。`draw.ts`、`sound.ts`、`words.ts`、`main.ts` 是画面、声音、文字、操作。敌人的图和弹窗潮共用 `src/content/popups.ts`。
- 主循环、快捷键、声音、存档、震动和特效的计时用 `src/engine/`。从工具条拖守卫、挪积木、上下看地图和特效的画法是这款游戏自己的。改完用 `bun tools/same/run.mjs siege <旧构建> <新构建>` 对照。
- 地图按横屏写。竖屏时 `draw.ts` 的 `flip` 把两个方向对调，规则不变；格子太小时地图比屏幕长，拖空地上下看。
- 规则要点：弹窗走最短路，每次放东西都重算，会把任何一个入口堵死的位置放不下；重量乘剩余血量比例不超过动物的力气才推得动；掉坑给一半字节；开波后积木和动物不能挪。
- 守卫共 36 只，每局带 6 只（`TEAM`），在首页或打完后点“换守卫”挑，存在 localStorage 的 `siege_team`。数值在 `data.ts` 的 `ANIMALS`，打法在 `sim.ts` 的 `useful()`，画面颜色在 `draw.ts` 的 `TINT`，说明在 `words.ts`。加一只：`KINDS` 末尾加 id，补这四处，再重新生成动物图。
- 动物图 `assets/siege/animals.png` 由 `python3 tools/siege/sheet.py <带 assets/heroes 的分支>` 生成，一行一只，顺序和 `KINDS` 一样。手机画布有面积上限，所以放大图是用到哪只才做哪只。
- 单只强弱：`bun tools/siege/kinds.mjs [哪几只] [哪几关]`，看以它为主的队伍能赢下多耐打的敌人，满分 24，现在大致在 11 到 21。
- 调难度：`bun tools/siege/balance.mjs [第几关] [乱摆局数] [敌人血量倍数]`，跑 `bots.ts` 里四种会思考的玩家、只用一种动物的玩家和乱摆的玩家。目标是每关至少两种打法能赢，乱摆几乎守不住；第三关只有以摆迷宫为主的打法稳定能赢，其余各关都有两种以上。每关的总难度是 `hard`。
- 测试：`bun test/siege.mjs`，加 `rules`、`mouse`、`touch` 或 `words` 只跑一部分。`words` 在电脑和两种手机大小上打开五种语言，查有没有放不下或没翻译的字，截图在 `test/out/`。
- 文字都在 `words.ts`，按 `<html lang>` 选；页面里的 `data-t`、`data-label` 写的是它的键。手机上中文以外的语言，工具条和挑守卫页只显示图和价钱，名字在点开后显示。
- 更新官网：`bun build.mjs --siege` 后把 `dist-siege/siege.js` 复制到官网仓库的 `site/play/`；`web/siege.html` 有改动时同步 `templates/siege.html`（只有 `<head>`、`data-hall` 和脚本地址不同）；画面变了就 `bun tools/siege/film.mjs <官网仓库>/site/play` 重录卡片，需要 ffmpeg。

## 全部关闭（横版过关，独立小游戏）

带两个电脑队友，在一张网页上从左打到右，关掉所有弹窗和首领“强制重启”。名字是暂用的，没查过重名和商标。

```
bun build.mjs --closeall          # 写到 dist-closeall/，直接用浏览器打开 index.html
bun test/closeall.mjs             # 规则、键盘、手机触屏、五种语言；加 rules、keys、touch 或 words 只跑一部分
bun tools/closeall/balance.mjs 6 0.6 1   # 电脑代打：每个角色几局、玩家水平 0 到 1、难度 0 到 2
```

- `src/closeall/data.ts` 是角色、怪物、首领、难度的数字，和每一段出什么怪（`STRETCHES`）。
- 每个角色的招式互不相同：`kits.ts` 写时间、范围、伤害（`chain` 地面一套，`lift` 挑空，`air` 空中，`dive` 砸下，`rush` 跑打，`OWN` 是钻地、抱摔这类特殊的），`looks.ts` 写每招用哪几张图和什么光。加角色两边都要写，不要共用别人的招。
- 连招靠 `sim.ts` 的 `swing()`：打中以后下一招马上能接（`open`），没打中要等收招；定格时按的键不会过期。普通招能接绝活，绝活能接别的绝活。每次浮空里，砸地弹起、撞边弹回各一次，挑空第二次变低，受击越多落得越快，所以没有无限连，`test/closeall.mjs rules` 会查。
- `sim.ts` 是规则，`foes.ts` 是怪物和首领，`bots.ts` 是队友。坐标是 x 左右、y 远近（越大越靠近镜头）、z 离地高度。状态是纯数据，存下来再读，结果完全一样。角色只通过 `Input` 行动，以后接联机不用改规则。
- `moves.ts` 认搓招（下前、下上、下下）和判断打没打到。`render.ts` 画场景和角色，`foe-art.ts` 画怪物，不依赖规则，别的游戏也能用。
- 主循环、按键、触屏、声音、存档、特效、角色图、镜头的震动和平滑都用 `src/engine/`。引擎还没有的留在游戏里：`pad.ts`（提前按、连按两下跑、方向记录）、`ground.ts`（有纵深的距离、互相推开、影子）、`view.ts`（锁住一段的镜头）。
- 被打、倒地这些图用 `bun tools/heroes/draw.mjs /tmp/o --moves` 画，每个角色六张，“滚到底”也用。出招的图更大（104×88），姿势写在 `tools/heroes/fight.mjs`，用 `HERO=fox bun tools/heroes/draw.mjs /tmp/o --fight` 画，`/tmp/o/fight.png` 是总览。加角色时先画这两种，再在 `data.ts`、`kits.ts`、`looks.ts`、`words.ts` 各加一条。
- 文字都在 `words.ts`，按 `<html lang>` 选；页面里的 `data-t`、`data-label`、`data-lines` 写的是它的键，方括号里的是按键。游戏名只写在最上面的 `NAME`。按键按位置认，所以法语说明写的是法语键盘上的字母（Z Q S D、A）。
- 官网页面从 `web/closeall.html` 生成：`<html data-hall="games.html">` 时出现“全部游戏”链接。卡片录像用 `bun tools/closeall/film.mjs <文件夹>` 重录，需要 ffmpeg。
- 画面是夜里的深色网页。`night.ts` 画背景：天空、远处的窗口、发光的卡片和地面倒影，发光和模糊只画一次存成图片（Safari 的画布不能模糊），下一段的图在这一段打的时候每帧备一张。`light.ts` 画弧光、火花、裂纹和集中线。队友的光效调淡，出招提示画在光效上面。连续两秒低于每秒 42 帧就不画远处窗口和倒影。系统设了减少动态效果时不震动、不推近，闪白很淡。
- 还没做：只有一关、4 个角色，没有联机。真手机、Safari 和真人难度没测，译文没请母语者校对。

## 结束任务（三人组队对打，小样）

选三只动物组队，一对一打，输的下场换下一只，赢的留场并回一点血，对面三只都倒下就赢。外文名 End Task，名字是暂用的：Steam 上没有同名游戏，商标和应用商店没查。没上官网。角色、招式、数值、电量和界面都是自己的，加东西时也要自己设计，不照搬别的格斗游戏的招式名、造型和数字。

```
bun build.mjs --fighter             # 写到 dist-fighter/，直接用浏览器打开 index.html
bun test/fighter.mjs                # 加 rules、keys、touch、pad 或 words 只跑一部分
bun tools/fighter/balance.mjs 60 1 1 --moves   # 电脑互打：每对几局、左右两边的难度 0 到 2；--moves 列出每招占多少伤害
```

- 三种玩法：打电脑（三档难度）、同一台电脑上两人对打、练习。手机上不出现两人对打。
- 36 只都能选，名单和名字来自 `src/content/`。打电脑时对面是其余 33 只里随机的三只。选人页的键盘方向键（或 WASD）、手柄十字键都能走到每一只，点下面的队伍格子可以把人换下来。
- `data.ts` 是角色和全局的数字，`blows.ts` 是招式的写法和各类招式的常用数字，`kits.ts`（最早六只）和 `kits-more.ts`（后来三十只）是每只动物的招式、图和光，`sim.ts` 是规则，`bots.ts` 是电脑，`pad.ts` 认提前按、连按两下和搓招。每秒 60 步，状态是纯数据，存下来再读结果一样，角色只通过 `Input` 行动，以后接联机不用改规则。
- 每只的图是单独一个文件 `heroes/<id>.js`，选中或上场时才加载，换了对手就放掉（`render.ts` 的 `summon`、`dismiss`）。用脚本文件不用图片，是为了直接双击打开也能玩。图和 `fighter.js` 放在同一个文件夹里，页面可以在别处。更新官网时要把 `heroes/` 一起带上。官网卡片的录像用 `bun tools/fighter/film.mjs <文件夹>` 录。
- 招式可以带：减速 `slow`、回血 `heal`、偷电量 `steal`、空中能放 `sky`、从人身边穿过 `soft`、躲起来 `hide`，飞行物可以从天而降 `rain`、落地等人踩 `lies`。电脑喜欢怎么打是从招式算出来的（`bots.ts` 的 `TASTE`），新角色不用另写。
- 招式分轻、重、绝活、大招四级，打中或被挡以后只能接更高的一级。连招有上限（`MOST`），到了就打不中，`test/fighter.mjs rules` 会用乱按来查有没有无限连。
- 电量每队一条，0 到 100%：25% 强化绝活或防守时滚出来，50% 大招，100% 终结招（每只一场一次）。最后一只上场时至少有 50%。
- 在窗口边挨两下重的，窗口会破，两只一起掉进下一个标签页，回到场地中间（`burst`、`through`）。现在四个标签页只换颜色。
- 两人对打的按键在 `hands.ts`：键盘左右各一半，接一个手柄归玩家 2，接两个一人一个。引擎的 `Pad` 只认最后用的那个手柄，所以对打时自己读。
- `words.ts` 里讲操作的句子只写一遍，`<l>`、`<t>` 这类记号按玩家手上的东西换成键、手柄键或屏幕按钮的名字，`%f %u %d %s` 换成招式名。
- 出招图：最早六只在 `tools/heroes/fight.mjs`（和“全部关闭”共用），后来三十只在 `tools/heroes/ring.mjs`，那里把 `shapes.mjs` 的侧面图拆成头、身子、尾巴、四肢再摆姿势。`HERO=owl bun tools/heroes/draw.mjs --fight` 重画一只，招式里用到却没画的图会报错。加角色：先画，再在 `data.ts`、`kits-more.ts`、`words-more.ts` 和 `render.ts` 的 `HUE` 各加一条。
- 调强弱：先跑 `balance.mjs`，再改 `data.ts` 里的血量 `hp` 和出手轻重 `hit`。普通难度互打，每对 24 局，36 只的平均胜率都在 46% 到 54%；困难难度差得多一些，每对 10 局时是 36% 到 65%。
- 还没做：另外 3 张场地、闯关和首领、联机、音乐。真手机、Safari、真手柄和真人难度没测，译文没请母语者校对。

## 组合键（合作打首领，独立小游戏）

捡三个键帽合成一个技能，和三个电脑队友一关一关守住弹窗，每 5 关打一个首领。玩法参考魔兽地图“元素魔法之战”，题材、技能、美术和地图是自己的。一局可选 10、20、30 关（`RUNS`），六个首领，10 张地图加左右、上下翻转共 30 种，五种键帽、35 个技能、10 个角色，五种语言（外文名 Key Combo）。

- `bun build.mjs --combo` 只生成 `dist-combo/`（`index.html` 和 `combo.js`），直接打开就能玩。
- `src/combo/data.ts` 是全部数值，`sim.ts` 是规则，`bots.ts` 是电脑队友，`render.ts`、`sound.ts`、`words.ts`、`main.ts` 是画面、声音、文字、操作。角色图借用撤离 404 的 `assets/escape/team.png`，小怪图和弹窗潮共用 `src/content/popups.ts`。
- 主循环、按键、摇杆、声音、存档、镜头、粒子和飘字都用 `src/engine/`。闪电、冰锥和技能图标是这款游戏自己的，留在 `render.ts`。改完用 `bun tools/same/run.mjs combo <旧构建> <新构建>` 对照。
- 技能名按 过热 H、卡死 F、刷新 R、电流 E、防火墙 W 的顺序写，例如 `HHF`。两个一样的决定做什么，第三个决定附带效果；三个都不一样是紫色的混合技能。加一种键帽要补 `KEYS`、`COMBOS`、`SKILLS`、`sim.ts` 的 `cast()` 或 `castNew()`、`bots.ts` 的 `PLANS` 和 `useful()`、`render.ts` 的 `COLOR` 和 `glyph()`、`words.ts`。
- 规则和画面分开，为联机准备，做法和撤离 404 一样：所有人只通过 `Input` 行动，状态能存成文本再读回，`new Sim(seed, [0, 2])` 表示 0 号和 2 号由真人控制。
- 电脑队友比真人弱（`BOT`），反应慢一点，会把玩家附近的键帽让出来。
- 合成表里的动图不是录好的文件，是 `demo.ts` 用真的规则和画面现场演的小场景，改了技能会自动跟着变。每个技能的场景在 `SCENES`，没写的用默认的一群小怪。只有看得见的在播放；系统设了减少动态效果时只显示一张静止画面。
- 地图在 `maps.ts` 的 `LEVELS`：墙（挡人、小怪、子弹和普通攻击，不挡技能，首领会撞碎）、慢速区、传送带、定时烧起来的陷阱，`mapOf` 决定第几关用哪张。第 5、10 张是首领关，中间要空。小怪和电脑队友用同一个文件里的 `Ways` 绕路。加地图只要加一条数据和 `words.ts` 里的名字。墙之间至少留 50 的宽度，不然大横幅过不去。`new Sim` 不给关卡就是没有障碍的空页面，合成表的动图用它。
- 每关来多少怪是 `data.ts` 的 `waveOf()`，越往后越硬、越疼是 `tough()`、`fierce()`、`swarm()`；首领的血量和招式顺序在 `BOSSES`，招式数值在 `BOSS`，画法在 `render.ts`。每关开始时存一次进度（`main.ts` 的 `SAVED`），倒下后从那里重来；改了 `State` 的结构要换这个名字。
- 调难度：`bun tools/combo/balance.mjs [局数] [good|bots|idle] [关数] [难度]`，分别是一个反应快的玩家、全是电脑队友、玩家站着不动。总难度是 `sim.ts` 的 `HARD`。`bun tools/combo/skills.mjs` 列出每个技能平均每秒的伤害（对首领、对一群小怪）和回血，用来找过强或过弱的技能；控制、护盾类技能在这张表里是 0，不代表没用。
- 测试：`bun test/combo.mjs`，加 `rules`、`keys`、`touch` 或 `words` 只跑一部分。`words` 在五种语言、五种屏幕上查漏译和放不下的字。
- 文字都在 `words.ts`，按 `<html lang>` 选；游戏名只写在 `NAME` 一处。技能名会出现在小按钮上，一个词尽量不超过 10 个字母。手机和小窗口上，中文以外的语言不显示队友名字。`<html data-hall="games.html">` 写了列表页地址时，菜单、暂停和结束页有“返回列表”。
- 更新官网：`bun build.mjs --combo` 后把 `dist-combo/combo.js` 复制过去；`web/combo.html` 有改动时同步官网的页面模板。卡片录像用 `bun tools/combo/film.mjs <文件夹>` 重录，需要 ffmpeg；规则或数值一改，里面的种子和时间点要重新挑。

## 打下线（6 对 6 横版混战）

把对手打飞出窗口的平台格斗，名字暂定。每队 6 个角色、共用 20 条命，4 分钟；你操作一个，其余 11 个是电脑。目前 12 个角色、一张地图、五种语言，电脑用键盘、手机用触屏。中文以外都叫 Knocked Offline。

- `bun build.mjs --brawl` 只生成 `dist-brawl/`（`index.html` 和 `brawl.js`），直接打开就能玩。
- `src/brawl/data.ts` 是全部数值：平台、体型、普通攻击、绝活、回场。`sim.ts` 是规则，`bots.ts` 是电脑玩家，`render.ts`、`sound.ts`、`words.ts`、`main.ts` 是画面、声音、文字、页面和操作。
- 规则和画面分开，为以后联机准备：所有人（包括电脑）只通过 `Input` 行动，`sim.step(inputs)` 每次走 1/60 秒，随机只来自种子，状态 `s` 是纯数据，存成文本再用 `Sim.from` 读回后结果完全一样。
- 角色只用现有的四张侧面图（站立、两步走路、攻击），其他姿势在 `render.ts` 的 `fighter()` 里用压扁、拉长、旋转得到。
- 一次离地最多跳两次，落地才恢复；空中挨打或放绝活都不会多给一次。
- 只借鉴“打飞出界”的玩法，画面用网页自己的东西：盾是会裂开的窗口，晕眩是转圈的加载，出界是一串关掉的窗口。别改回圆形气泡盾、头顶绕星星、出界光柱。
- 普通攻击全员共用一套，按轻、中、重三档体型调快慢、伤害和推力。每个角色有一个绝活，回场分飞、钩、冲三类。
- 加角色：`data.ts` 的 `HEROES`、`STATS`、`TRICKS`，`sim.ts` 的 `trick()`，`bots.ts` 的 `WORTH`，`words.ts` 每种语言的 `heroes`；有新道具画面时再加 `render.ts` 的 `tool()`。现在一局正好用满 12 个角色。
- 调平衡：`bun tools/brawl/balance.mjs [局数] [蓝队水平] [橙队水平] [你的水平，-1 是站着不动]`，全由电脑打，不代表真人。三档难度在 `main.ts` 的 `LEVELS`。
- 主循环、按键、触屏、声音、存档、镜头、粒子和角色图都用 `src/engine/`。改引擎后用 `tools/same/` 对照新旧两版，做法见引擎的 README。
- 手机：摇杆和四个按键是引擎的 `Thumbs`，推多远算什么在 `main.ts` 的 `readThumbs()`。`render.ts` 的 `phone` 打开后镜头拉近、跟着玩家走，百分比画在头顶，屏幕外的对手用边上的小箭头表示；竖屏底部留 `THUMBS` 像素给手指。掉到擂台外且两次跳都用完后，“跳”变成“回场”；在擂台上方按第三下没有反应。碰屏幕切到触屏，按键盘切回来。
- 测试：`bun test/brawl.mjs`，加 `rules`、`keys`、`touch` 或 `words` 只跑一部分。`touch` 用真的多指触摸模拟四种手机。`words` 把五种语言在六种屏幕上各走一遍，查漏译、溢出和“返回列表”，截图在 `test/out/brawl-*.jpg`。
- 文字都在 `words.ts`，五种语言，按 `<html lang>` 选，游戏名只写在开头的 `NAME`。网页里用 `data-t` 引用。方括号里的是按键，W、A、S、D 会按玩家的键盘换成实际印的字母（法语键盘是 Z、Q、S、D）。圆按钮上的字太长会自动缩小。
- 官网：`<html data-hall="games.html">` 时，开始、暂停、结束三处出现“全部游戏”，标题也由官网自己写。官网卡片的录像用 `bun tools/brawl/film.mjs <文件夹> [语言]` 重录，镜头在它的 `SHOTS`。
- 触摸监听装在 `document.body` 上，不要改回 `window`：iPhone 的 Safari 不把触摸送进只有 `window` 监听的 iframe。

## 滚到底（横版射击过关）

边跑边开火的横版过关，名字暂定。一关“键盘平原”加首领“卡纸打印机”，4 个角色，单人，中英法德葡五种语言，电脑用键盘、手机横屏用触屏。

- `bun build.mjs --run` 只生成 `dist-run/`（`index.html` 和 `run.js`），直接打开就能玩。
- `src/run/data.ts` 是全部数值，`level.ts` 是第一关：地面、道具、敌人、要清完才放行的两段、首领的位置。`sim.ts` 是规则，`bot.ts` 是代打，`art.ts` 是用矢量画的敌人、枪、车和背景，`render.ts`、`sound.ts`、`words.ts`、`main.ts` 是画面、声音、文字、页面和操作。
- 规则只读 `Input`，每步 1/60 秒，随机只来自种子，状态 `s` 是纯数据，能用 `Sim.from` 接着跑。画面宽度算在规则里（镜头不后退、战斗时锁住），由页面传给 `s.view`。
- 平台和弹丸在 `platforms.ts`、`shots.ts`（`moveBody`、`stepPlatforms`、`stepShots`、`sweep`），不依赖这款游戏的其他代码。有第二款游戏要用时再搬进引擎。
- 角色有 9 张不拿武器的侧面图，在 `assets/run/`，由 `tools/run/draw.mjs` 画；近身用原有的 `right-hit`。枪和手臂在 `render.ts` 的 `gun()` 里按瞄准方向画上去。
- 约定：敌人的子弹和危险都是红色，自己的是青色。敌人的子弹打在头的高度，蹲下能躲；同时瞄准的敌人数由 `LEVELS` 的 `aims` 限制。碰到敌人不掉血，挨打才掉。
- 只借鉴“边跑边打、救人、开车”的玩法：不用军队和战争题材、坦克外形、长胡子俘虏、字母武器箱，也不用别的游戏的武器名。
- 调难度：`bun tools/run/balance.mjs [局数]`，全由电脑打，不代表真人。加第三个参数 `v` 会列出每局在哪里受伤。
- 测试：`bun test/shooter.mjs`，加 `rules`、`keys`、`touch` 或 `words` 只跑一部分。
- 文字全在 `words.ts`，按 `<html lang>` 选。名字只写在那里的 `NAME`。按键写成 `[A]`，页面会换成键盘上真正印的字（法语键盘是 Q D Z S）。`<html data-hall="games.html">` 时菜单和结束页会出现“全部游戏”。
- 官网卡片的录像：`bun tools/run/film.mjs <目录> [语言]`，每种语言 8 秒加一张封面，要先 `--run`，要有 ffmpeg。

## 进网（11 对 11 足球）

转播视角的足球，名字暂定。你带蓝队，电脑带红队，一场上下半场，默认各 3 分钟。目前 22 个角色、四种阵型、三档难度、五种语言，电脑用键盘、手机用触屏。

- `bun build.mjs --football` 只生成 `dist-football/`（`index.html` 和 `football.js`），直接打开就能玩。
- `src/football/data.ts` 是全部数值：场地、球、阵型、每个角色擅长什么。`sim.ts` 是规则，`brain.ts` 是不归人操作的球员和守门员，`render.ts`、`sound.ts`、`words.ts`、`main.ts` 是画面、声音、文字、页面和操作。
- 文字：全在 `words.ts`，按 `<html lang>` 选，外文名只写在开头的 `TITLE` 一处。官网的页面由官网仓库从 `web/football.html` 生成，加上 `<html data-hall="games.html">` 就会出现“全部游戏”的链接。
- 坐标：x 向右，y 向镜头，z 向上。一个单位约等于真球场的半米。半场结束两队换边，“往前”一律用 `sim.up()` 和 `sim.px()` 换算，别直接比 x。
- 规则和画面分开：`sim.step(input)` 每次走 1/60 秒，随机只来自种子，状态 `s` 是纯数据，同种子同操作结果完全一样。电脑和玩家用同一套踢球、抢断的函数。
- 画面只看 `Shot`（一步的样子），所以进球回放就是把最近几秒的 `Shot` 用半速、近一点的镜头再画一遍。镜头投影和球的物理是引擎的 `GroundView`、`stepBall`。
- 敌我：蓝队一律蓝、红队一律红，守门员青色和橙色。`render.ts` 的 `dress()` 在载入时给肚子染上球衣色，再描同色的边。本身是蓝色的角色排在蓝队，偏红的排在红队，换人时留意这点。场地和广告牌不要用纯蓝纯红。
- 动作图：站、走用 `assets/heroes/`；抬脚、踢、铲在 `assets/football/`，由 `bun tools/football/draw.mjs` 生成。在别的游戏里拿着东西的动物，这里都空着手，站和走也在这个文件夹里另画了一份，拿掉什么写在脚本的 `LEFT_AT_HOME`。蜜獾在这里不拿锤子，它的图全在 `assets/football/badger/`，由 `python3 tools/football/badger.py` 生成。摔倒、扑救、庆祝用旋转和跳动得到。
- 只借鉴玩法：队名、角色、广告牌、声音都是自己的，不放真实的球队、球员、联赛和球场。
- 调平衡：`bun tools/football/matches.mjs [场数] [蓝队水平] [红队水平] [半场秒数] [阵型] [player]`，全由电脑踢，不代表真人；加 `player` 时蓝队由一个反应慢半拍的假玩家按键。三档难度在 `main.ts` 的 `LEVELS`。
- 手机竖着拿时先提示转成横屏，也可以选择竖着踢。
- 官网卡片的录像：`bun tools/football/film.mjs <文件夹> [语言]`，录固定种子里的一个进球和回放。改了规则或数值，那一步可能不再进球，脚本会报错，要重新找种子。
- 测试：`bun test/football.mjs`，加 `rules`、`keys`、`touch` 或 `words` 只跑一部分。`words` 在五种语言、四种屏幕上查有没有放不下的字。
- 还没有：换人、伤病、天气、花式过人、解说、联赛和联机。

## 占线（32 对 32 占点射击）

两队在一张大地图上抢五个点。占得多的一方让对面的流量一直掉，每次重生也扣 1，流量先到 0 的输。枪和投掷物来自“拆包”，没有钱，上场前自选。有五个兵种、六种载具、山坡和水、能走进去也能炸塌的楼。没有联机。

- `bun build.mjs --busyline` 只生成 `dist-busyline/`（`index.html` 和 `busyline.js`），直接打开就能玩。
- `src/busyline/data.ts` 是这个游戏自己的数值：兵种（`JOB`、`FITS`、`SHELF`）、载具（`CAR`、`GARAGE`、`DRIVE`）和载具上的武器。枪的数值直接读 `src/unpack/data.ts`。`sim.ts` 是规则，`cars.ts` 是载具，`bots.ts` 是电脑队员，`drivers.ts` 是他们怎么开车和飞。这些和 `world.ts` 都不碰画面，所有人只通过 `Input` 行动，状态是能存成文本的纯数据。
- `world.ts` 按种子生成地图，每局不同，一半由另一半转半圈得到。地面是两格一个的网，路、点和起点会压平。楼是一格一格的墙、窗、门、楼板和楼梯，最多 5 层。每面墙有自己的耐久（`chip`、`blast`、`ram`），某层剩下的墙少于 `CARRIES` 时，从那层起整栋塌下来，留下能走上去的瓦砾。人在哪一层靠 `floor`、`solid` 和 `cast` 判断，都带高度。
- 载具：座位数就是最大承载，数字键换座位。`Seat.open` 的座位能被打中也能用自己的枪。直升机和飞机上下来自动开伞。没人用的载具一段时间后回到起点。开局能选没有战斗载具（`Sim` 的 `vehicles`），那时只剩基地车和卡车；`words.ts` 里夹在两个 `~` 之间的字只在有战斗载具时才说。
- 每个兵种一件专属物品，一个键用（`items.ts`，数值在 `ITEM`）：肾上腺素、心脏复苏机、弹药箱、掩体、侦察镜。倒下后 `DOWN.secs` 秒内能被医疗兵救起，不扣流量；被载具爆炸炸倒的救不了。掩体是 `world.ts` 里的一件 `cover`，能修也能炸掉。
- 携带量：主武器备弹一个弹匣（机枪半个），手枪没有备弹，投掷物只有突击兵上场时带一个，火箭一发加一发备用（`spareOf`、`CARRY`）。补给只在起点、弹药箱旁和通信基站旁，每 `RULES.supply` 秒给一样，占着的点不给。
- 基地车、通信基站和卡车也是 `cars.ts` 里的车，每局都有，数值在 `HAUL`。基地车每队一辆，只有工程兵能在自己的点旁按住键展开，展开后 `kind` 变成 `station`，不能变回，毁了也不再有。卡车只有支援兵能开和装卸，在起点装、在基站卸。车和基站共用的长按在 `chore` 和 `toil`。`Bots.crew` 派电脑工程兵和支援兵去开。
- 小地图：有基站时显示队友看见的和刚开过枪的敌人，没有时只显示狙击兵侦察到的（`marked`，10 秒，全队可见，头上标记隔着墙也亮）。没被侦察到的敌人，头上标记只在 `MARK.far` 格内出现，又小又淡。
- 从高处落下时降落伞自动打开，跳跃键松开它；没有伞落地按高度扣血（`FALL`）。
- 开枪、投掷和伤害的规则现在和 `src/unpack/sim.ts` 各写了一份，以后要抽成共用的一份。
- `view.ts` 用引擎的 `src/engine/solid` 画，不直接用 three.js。同类东西一次画完，64 人一帧大多 30 到 60 次绘制，最多见过 108 次。`scenery.ts` 画地面和楼，分块重建，哪块被炸了只重建哪块；`models.ts` 用方块拼载具；`pics.ts` 是载具和新武器的图标。斜俯视时地面高度按 `LOW` 压扁，只露出玩家所在的那一层。
- 电脑队员四人一队选点，每队每隔一阵集中打一个点（`aims`），其余看距离和人数（`order`）。玩家的三个队友跟着玩家走。全部路线在开局时算好。
- 调平衡：`bun tools/busyline.mjs [局数] [每队人数] [short|middle|long] [above|eyes] [walk]`（`walk` 是没有战斗载具），让电脑自己打完整局，输出胜负、时长、每把枪的击倒数和每步耗时。`FROM=10` 从第 10 局的种子开始，可以同时跑几批。
- 测试：`bun test/busyline.mjs`，加 `rules` 或 `page` 只跑一部分。`page` 要先构建。
- 手机：左拇指走（推到底跑），右拇指在第一人称里转动、在斜俯视里指方向并开枪，投掷物拉远后松手扔出。`main.ts` 的 `readThumbs` 把手指变成 `Input`，`onTarget` 对准敌人时自动开火（暂停里可关），`turnView` 在敌人附近放慢转动。默认 16 对 16、清晰度 80%，地面图和阴影图更小。样式在 `web/busyline.html` 的 phones 一段，横竖屏都有。
- 文字全在 `src/busyline/words.ts`，五种语言，按 `<html lang>` 选；名字只写在 `NAME`。`<html data-hall="games.html">` 时出现“返回列表”，帧率不再显示，网址加 `#fps` 才有。
- 官网卡片录像：`bun tools/busyline/film.mjs <文件夹> [语言]`，自动找玩家打得最热闹的四秒，两种视角各一段。
- 帧率显示在左上角，暂停和结束时有两种视角各自的平均值。没有显卡的机器上只看“计算”一项。

## 守住首页（塔防，独立小游戏）

用动物和网页积木摆迷宫，让弹窗绕远路，再用袋鼠和狐狸把它们送进 404 坑。九关：商品页、评论区、结算页、搜索页（首页在中间，左右夹击）、相册（八张大图）、直播页（三面入口）、下载站（满地坑）、后台（长走廊堵缺口）、排行榜（三个入口、三次首领），每关 10 到 16 波。五种语言，外文名 Hold the Homepage、Défendez l’accueil、Rettet die Startseite、Defenda a página inicial。官网地址是 `siege.html`。

- `bun build.mjs --siege` 只生成 `dist-siege/`（`index.html` 和 `siege.js`），直接打开就能玩。
- `src/siege/data.ts` 是全部数值，关卡在 `LEVELS`：大小、入口、坑、固定墙、积木、波次。加一关就加一条，选关页自动出现；第四关起地图用 `draw()` 里的字母画，入口可以在任意一边，`words.ts` 每种语言的 `levels` 补名字和介绍、`tips` 里补一句提示。通知总从离首页远的那一侧飞来。`sim.ts` 是规则，不碰画面，状态是纯数据，没有随机。`draw.ts`、`sound.ts`、`words.ts`、`main.ts` 是画面、声音、文字、操作。敌人的图和弹窗潮共用 `src/content/popups.ts`。
- 主循环、快捷键、声音、存档、震动和特效的计时用 `src/engine/`。从工具条拖守卫、挪积木、上下看地图和特效的画法是这款游戏自己的。改完用 `bun tools/same/run.mjs siege <旧构建> <新构建>` 对照。
- 地图按横屏写。竖屏时 `draw.ts` 的 `flip` 把两个方向对调，规则不变；格子太小时地图比屏幕长，拖空地上下看。
- 规则要点：弹窗走最短路，每次放东西都重算，会把任何一个入口堵死的位置放不下；重量乘剩余血量比例不超过动物的力气才推得动；掉坑给一半字节；开波后积木和动物不能挪。
- 守卫共 36 只，每局带 6 只（`TEAM`），在首页或打完后点“换守卫”挑，存在 localStorage 的 `siege_team`。数值在 `data.ts` 的 `ANIMALS`，打法在 `sim.ts` 的 `useful()`，画面颜色在 `draw.ts` 的 `TINT`，说明在 `words.ts`。加一只：`KINDS` 末尾加 id，补这四处，再重新生成动物图。
- 动物图 `assets/siege/animals.png` 由 `python3 tools/siege/sheet.py <带 assets/heroes 的分支>` 生成，一行一只，顺序和 `KINDS` 一样。手机画布有面积上限，所以放大图是用到哪只才做哪只。
- 单只强弱：`bun tools/siege/kinds.mjs [哪几只] [哪几关]`，看以它为主的队伍能赢下多耐打的敌人，满分 24，现在大致在 11 到 21。
- 调难度：`bun tools/siege/balance.mjs [第几关] [乱摆局数] [敌人血量倍数]`，跑 `bots.ts` 里四种会思考的玩家、只用一种动物的玩家和乱摆的玩家。目标是每关至少两种打法能赢，乱摆几乎守不住；第三关只有以摆迷宫为主的打法稳定能赢，其余各关都有两种以上。每关的总难度是 `hard`。
- 测试：`bun test/siege.mjs`，加 `rules`、`mouse`、`touch` 或 `words` 只跑一部分。`words` 在电脑和两种手机大小上打开五种语言，查有没有放不下或没翻译的字，截图在 `test/out/`。
- 文字都在 `words.ts`，按 `<html lang>` 选；页面里的 `data-t`、`data-label` 写的是它的键。手机上中文以外的语言，工具条和挑守卫页只显示图和价钱，名字在点开后显示。
- 更新官网：`bun build.mjs --siege` 后把 `dist-siege/siege.js` 复制到官网仓库的 `site/play/`；`web/siege.html` 有改动时同步 `templates/siege.html`（只有 `<head>`、`data-hall` 和脚本地址不同）；画面变了就 `bun tools/siege/film.mjs <官网仓库>/site/play` 重录卡片，需要 ffmpeg。

## 组合键（合作打首领，独立小游戏，小样）

捡三个键帽合成一个技能，和三个电脑队友一关一关守住弹窗，每 5 关打一个首领。玩法参考魔兽地图“元素魔法之战”，题材、技能、美术和地图是自己的。一局可选 10、20、30 关（`RUNS`），六个首领，10 张地图加左右、上下翻转共 30 种，五种键帽、35 个技能、10 个角色，只有中文，没上官网。

- `bun build.mjs --combo` 只生成 `dist-combo/`（`index.html` 和 `combo.js`），直接打开就能玩。
- `src/combo/data.ts` 是全部数值，`sim.ts` 是规则，`bots.ts` 是电脑队友，`render.ts`、`sound.ts`、`words.ts`、`main.ts` 是画面、声音、文字、操作。角色图借用撤离 404 的 `assets/escape/team.png`，小怪图和弹窗潮共用 `src/content/popups.ts`。
- 主循环、按键、摇杆、声音、存档、镜头、粒子和飘字都用 `src/engine/`。闪电、冰锥和技能图标是这款游戏自己的，留在 `render.ts`。改完用 `bun tools/same/run.mjs combo <旧构建> <新构建>` 对照。
- 技能名按 过热 H、卡死 F、刷新 R、电流 E、防火墙 W 的顺序写，例如 `HHF`。两个一样的决定做什么，第三个决定附带效果；三个都不一样是紫色的混合技能。加一种键帽要补 `KEYS`、`COMBOS`、`SKILLS`、`sim.ts` 的 `cast()` 或 `castNew()`、`bots.ts` 的 `PLANS` 和 `useful()`、`render.ts` 的 `COLOR` 和 `glyph()`、`words.ts`。
- 规则和画面分开，为联机准备，做法和撤离 404 一样：所有人只通过 `Input` 行动，状态能存成文本再读回，`new Sim(seed, [0, 2])` 表示 0 号和 2 号由真人控制。
- 电脑队友比真人弱（`BOT`），反应慢一点，会把玩家附近的键帽让出来。
- 合成表里的动图不是录好的文件，是 `demo.ts` 用真的规则和画面现场演的小场景，改了技能会自动跟着变。每个技能的场景在 `SCENES`，没写的用默认的一群小怪。只有看得见的在播放；系统设了减少动态效果时只显示一张静止画面。
- 地图在 `maps.ts` 的 `LEVELS`：墙（挡人、小怪、子弹和普通攻击，不挡技能，首领会撞碎）、慢速区、传送带、定时烧起来的陷阱，`mapOf` 决定第几关用哪张。第 5、10 张是首领关，中间要空。小怪和电脑队友用同一个文件里的 `Ways` 绕路。加地图只要加一条数据和 `words.ts` 里的名字。墙之间至少留 50 的宽度，不然大横幅过不去。`new Sim` 不给关卡就是没有障碍的空页面，合成表的动图用它。
- 每关来多少怪是 `data.ts` 的 `waveOf()`，越往后越硬、越疼是 `tough()`、`fierce()`、`swarm()`；首领的血量和招式顺序在 `BOSSES`，招式数值在 `BOSS`，画法在 `render.ts`。每关开始时存一次进度（`main.ts` 的 `SAVED`），倒下后从那里重来；改了 `State` 的结构要换这个名字。
- 调难度：`bun tools/combo/balance.mjs [局数] [good|bots|idle] [关数] [难度]`，分别是一个反应快的玩家、全是电脑队友、玩家站着不动。总难度是 `sim.ts` 的 `HARD`。`bun tools/combo/skills.mjs` 列出每个技能平均每秒的伤害（对首领、对一群小怪）和回血，用来找过强或过弱的技能；控制、护盾类技能在这张表里是 0，不代表没用。
- 测试：`bun test/combo.mjs`，加 `rules`、`keys` 或 `touch` 只跑一部分。

## 打下线（6 对 6 横版混战，小样）

把对手打飞出窗口的平台格斗，名字暂定。每队 6 个角色、共用 20 条命，4 分钟；你操作一个，其余 11 个是电脑。目前 12 个角色、一张地图，只有中文，电脑用键盘、手机用触屏，没有上官网。

- `bun build.mjs --brawl` 只生成 `dist-brawl/`（`index.html` 和 `brawl.js`），直接打开就能玩。
- `src/brawl/data.ts` 是全部数值：平台、体型、普通攻击、绝活、回场。`sim.ts` 是规则，`bots.ts` 是电脑玩家，`render.ts`、`sound.ts`、`words.ts`、`main.ts` 是画面、声音、文字、页面和操作。
- 规则和画面分开，为以后联机准备：所有人（包括电脑）只通过 `Input` 行动，`sim.step(inputs)` 每次走 1/60 秒，随机只来自种子，状态 `s` 是纯数据，存成文本再用 `Sim.from` 读回后结果完全一样。
- 角色只用现有的四张侧面图（站立、两步走路、攻击），其他姿势在 `render.ts` 的 `fighter()` 里用压扁、拉长、旋转得到。
- 一次离地最多跳两次，落地才恢复；空中挨打或放绝活都不会多给一次。
- 只借鉴“打飞出界”的玩法，画面用网页自己的东西：盾是会裂开的窗口，晕眩是转圈的加载，出界是一串关掉的窗口。别改回圆形气泡盾、头顶绕星星、出界光柱。
- 普通攻击全员共用一套，按轻、中、重三档体型调快慢、伤害和推力。每个角色有一个绝活，回场分飞、钩、冲三类。
- 加角色：`data.ts` 的 `HEROES`、`STATS`、`TRICKS`，`sim.ts` 的 `trick()`，`bots.ts` 的 `WORTH`，`words.ts` 的 `HERO`；有新道具画面时再加 `render.ts` 的 `tool()`。现在一局正好用满 12 个角色。
- 调平衡：`bun tools/brawl/balance.mjs [局数] [蓝队水平] [橙队水平] [你的水平，-1 是站着不动]`，全由电脑打，不代表真人。三档难度在 `main.ts` 的 `LEVELS`。
- 主循环、按键、触屏、声音、存档、镜头、粒子和角色图都用 `src/engine/`。改引擎后用 `tools/same/` 对照新旧两版，做法见引擎的 README。
- 手机：摇杆和四个按键是引擎的 `Thumbs`，推多远算什么在 `main.ts` 的 `readThumbs()`。`render.ts` 的 `phone` 打开后镜头拉近、跟着玩家走，百分比画在头顶，屏幕外的对手用边上的小箭头表示；竖屏底部留 `THUMBS` 像素给手指。掉到擂台外且两次跳都用完后，“跳”变成“回场”；在擂台上方按第三下没有反应。碰屏幕切到触屏，按键盘切回来。
- 测试：`bun test/brawl.mjs`，加 `rules`、`keys` 或 `touch` 只跑一部分。`touch` 用真的多指触摸模拟四种手机。

## 弹窗篮球（半场 3 对 3）

街头篮球，名字暂定。你操作一名球员，两名队友和三名对手由电脑打；5 分钟一局，20 秒进攻时限，平局加时 1 分钟。目前 10 个角色（五个位置各两个）、一块球场，五种语言，电脑用键盘、手机用触屏。外文名是 Popup Hoops，只写在 `words.ts` 的 `NAME`。

- `bun build.mjs --hoops` 只生成 `dist-hoops/`（`index.html` 和 `hoops.js`），直接打开就能玩。
- `src/hoops/data.ts` 是全部数值：球场、角色能力、各位置能做什么、动作快慢。`sim.ts` 是规则，`bots.ts` 是电脑玩家，`render.ts`、`sound.ts`、`words.ts`、`main.ts` 是画面、声音、文字、页面和操作。
- 规则和画面分开：所有人（包括电脑）只通过 `Input` 行动，随机只来自种子，存成文本再用 `Sim.from` 读回后结果一样。
- 命中看能力、距离和干扰，没有松手时机条。出手时先定进不进；不中的球会先预演落点，保证不会自己弹进去，所以显示的命中率是真的（测试里有对照）。
- 换球权后要先把球带出三分线才能投；收球后不能再运；没有犯规。
- 身体图是空手的，在 `assets/hoops/`，用 `bun tools/hoops/draw.mjs` 生成；手臂和球由 `render.ts` 的 `player()` 画，所以一套身体能做所有动作。
- 只借鉴街头篮球的玩法，人物、动作名、球场和声音都用自己的。
- 蓝队是自己人，红队是对手，球场不要用这两种颜色。
- 调平衡：`bun tools/hoops/balance.mjs [局数] [蓝队水平] [红队水平] [角色]`，全由电脑打，不代表真人。三档难度在 `main.ts` 的 `LEVELS`。
- 文字全在 `words.ts`，按 `<html lang>` 选；加文字要五种语言一起补，类型检查会查漏。`<html data-hall="games.html">` 写了列表页地址，菜单、暂停和结束页就有“返回列表”。
- 官网卡片的录像：`bun tools/hoops/film.mjs <文件夹> [语言]`，先要 `--hoops` 构建。
- 测试：`bun test/hoops.mjs`，加 `rules`、`keys`、`touch` 或 `words` 只跑一部分，后三个先要 `--hoops` 构建。

## 谁是队友（四人扑克）

玩法是延边红十：拿到两张红色 10 的人是一队，牌打出来之前谁也不知道。你对三个电脑，三档难度，五种语言。官网用 `<html data-hall>` 写“返回列表”去的地址。规则和出处见方案文档。

- `bun build.mjs --partners` 只生成 `dist-partners/`（`index.html` 和 `partners.js`），直接打开就能玩。
- `src/partners/rules.ts` 是规则，`bots.ts` 是电脑，`words.ts` 是五种语言的文字和规则页，`main.ts` 是牌桌、操作和节奏。牌用网页元素画，J、Q、K 是我们的动物。随机数、声音、存档和主循环用 `src/engine/`。
- 牌桌照“全选”做，两款共用 `src/content/table.ts`（桌子、木框、椅子、坐姿、手臂、“牌桌样式”页，文字在 `table-words.ts`）和 `src/content/hands.ts`（每种动物的手），改它们两款都会变，两款的测试都要跑。
- `src/partners/scene.ts` 是这一桌自己的：你在下面，左、右、对面各坐一只动物，手里的牌背张数就是剩下的张数；出牌伸一只手，炮、轰、双红十、叉、勾两只手一起，不要就敲一下桌子。位置只由 `web/partners.html` 的 CSS 定，左右两位的左右位置按桌边算。竖屏时桌子要够窄，两边才坐得下。
- 还没定死的规则在 `HOUSE`：龙和双龙最少多长、每人几分，`shuffles` 是洗几次牌再挑最平常的一副（1 是完全随机，约一半的手牌有三张一样的；现在是 5，约三分之一）。
- 叉和勾是单张之后的两个阶段 `fork`、`hook`，只问拿着同样牌的那一个人。
- 双黑十管住双红十之后，这一轮马上结束，谁都不能再管，由出双黑十的人接着出（他出完了就轮到下一个有牌的人）。
- 每个座位只能拿到 `view()` 给的内容，电脑也一样，所以不会偷看。以后联机也只发这个，不能把整个状态 `s` 发给别人。
- 本来能亮、能揪、能叉却没做的人，不能让别人看出来：`isPublic()` 为假的不显示，也不占时间。
- 难的电脑按看到的牌随机猜 16 种发法，把每种打到底再选；普通只看自己的牌要几轮出完。
- 调平衡：`bun tools/partners/balance.mjs [局数] [水平] [水平]`，每副牌换座位打两次。
- 官网卡片的录像：`bun tools/partners/film.mjs <文件夹> [语言]`，先要 `--partners` 构建。
- 测试：`bun test/partners.mjs`，加 `rules` 或 `page` 只跑一部分。

## 全选（德州扑克）

六人桌的无限注德州扑克，外文名 Select All。你对五个打法不同的电脑，每人 2000 Cookie，打到一个人全赢走，盲注每 8 手涨一次。三档难度，五种语言。Cookie 只在一局里用，不充值、不能兑换、不留到下一局，别加这类功能，会影响分级。

- `bun build.mjs --poker` 只生成 `dist-poker/`（`index.html` 和 `poker.js`），直接打开就能玩。
- `src/poker/hand.ts` 认牌型，`rules.ts` 是规则（边池、退回没人跟的注、短全下不重开加注、单挑时庄家下小盲），`bots.ts` 是电脑，`words.ts` 是五种语言的文字和规则页，`main.ts` 是牌桌、操作和节奏。人数、筹码和盲注表在 `HOUSE`。
- 每个座位只能拿到 `view()` 给的内容，电脑也一样，测试会换掉别人的牌和牌堆，看它的决定变不变。以后联机也只发这个。
- 每次开局从其余 35 只动物里随机来五只，五种打法也随机分，一只一种（Grant 2026-12-30 要求随机）。暂停后看规则能看到谁是哪种打法。
- 电脑的五种打法在 `STYLES`，三档水平在 `SKILLS`。翻牌前查 `chart.ts`（由 `bun tools/poker/chart.mjs` 算出来），翻牌后按对手的下注猜牌，随机发完再算哪种下注划算。
- 调平衡：`bun tools/poker/balance.mjs [局数] [水平] [打法列表]`，打法可以写成 `reader:2` 单独定水平。
- `scene.ts` 画牌桌、动物、手和 Cookie（桌子、坐姿和手臂的画法和“谁是队友”共用，在 `src/content/table.ts`），分两层画布：桌子和动物在牌下面，手在牌上面。东西放哪儿全由 CSS 定，它只量网页元素的位置（`#felt` 是桌子的范围、圆角和木框宽，`.body` 是动物，`.spot` 是下注的地方；`--y` 是两侧座位的身体落在桌子高度的百分之几，左右位置由 `seatAround()` 按桌子当时的轮廓算，整个身体和椅子都在木框外面，不穿模；只有对面那位画在桌子后面；两侧的动物用侧面图、椅子也画侧面，都冲着桌子，右边的把图翻过来，牌子上的字按 `LETTERS` 里的位置再翻回来），改排版只改 `web/poker.html`。俯视和斜俯视是同一张桌子换角度，不用 three.js。
- `src/content/hands.ts` 是 36 种动物的手，用字母拼的像素图，加新角色要补一条。手臂从身体两侧（侧坐时从胸口，位置按侧面图量）、脸的下面长出来，每只手都要连着身体；手最多伸到身前一小段（`REACH`），再远的让牌和 Cookie 自己滑过去；我的手臂不能盖住自己的底牌，底牌也不能动（Grant 2026-12-30）。
- 动作由 `main.ts` 的 `perform()` 按新发生的事来排：下注、全下、过牌、弃牌、看牌、翻公共牌（坐庄的来翻）、亮牌、收底池。一次跳过好几步时直接摆成最后的样子；系统设了减少动画时也一样。
- 全下和白白弃牌要按两次；键盘的 A 和手柄的上键按住才全下。一局中途关掉网页，下次能接着打。
- 官网卡片的录像：`bun tools/poker/film.mjs <文件夹> [语言]`，八秒，画面里有文字，每种语言录一份，先要 `--poker` 构建。官网用 `<html data-hall>` 写“返回列表”去的地址，这时语言跟着网页走，不显示语言按钮。
- 测试：`bun test/poker.mjs`，加 `rules`、`bots`、`page`、`keys`、`pad`、`touch` 或 `words` 只跑一部分，几份能同时跑；`words` 用五种语言在八种屏幕上找放不下和叠在一起的东西，后面加语言只跑一种。真手机、Safari 和真手柄没测过。

## 空标签页（接龙合集）

一个页面里的几种单人接龙，牌面和“谁是队友”共用 `src/content/cards.ts`。五种语言都写在 `words.ts`，外文名 Blank Tabs，译文没请母语者校对。已有十一种：经典（翻一张、翻三张）、蜘蛛（一、二、四种花色）、空当（4、3、2 个空位）、三峰、金字塔（牌堆三遍、一遍），以及只有一档的高尔夫、育空、蝎子、坎菲尔德、四十大盗、同花空当。

- `bun build.mjs --patience` 只生成 `dist-patience/`（`index.html` 和 `patience.js`），直接打开就能玩。
- `src/patience/kit.ts` 是所有玩法共用的牌、牌堆、走法和 `Rules` 接口；`games/` 里一个文件一种玩法，只写规则和求解要用的估分。牌桌、拖动、提示、撤回、键盘、手柄和存档都在 `main.ts`，照 `Rules` 办事，不认识具体玩法（只有蜘蛛牌堆的叠法例外）。
- 加一种玩法：在 `games/` 写一个 `Rules`，加在 `games/index.ts` 的最后（每日一局按排在第几算，插到中间会换掉别的玩法当天的牌），在 `words.ts` 每种语言的 `games` 写名字、难度和规则（开头的 `lead` 写着一共几种，也要改），跑牌池，再跑测试。首页的小图是按 `table()` 和第 1 局自动画的。
- 牌池 `pool.ts` 记着每个局号在每档难度下有没有解出来，没解出来的不发。改了某种玩法的 `deal()`、规则或求解器，要重跑它：`bun tools/patience/pool.mjs <玩法> <局数> [上限] [只算哪一档]`。现在用的是 klondike 1000 15000、pyramid 1000 20000、pyramid 8000 20000 1（只翻一遍的一档，能赢的只有四十分之一，所以局号要多）、spider 1000、peaks 2000、freecell 5000、golf 2000 60000、yukon 1000 15000、scorpion 4000 20000、canfield 1000 15000、forty 1600 20000、baker 3000 30000。上限不能大过该玩法的 `cap`，不然发出来的局页面自己解不开。
- `solve.ts` 是求解器，分小份在主循环里跑，不用 Worker，所以放进受限的网页框里也能用。`can === false` 是搜完了所有走法，肯定赢不了；`null` 是到了上限，不知道，这时不提醒。蜘蛛太长，按 `beam` 每一步只留最好的 60 个局面，所以它几乎说不出“肯定赢不了”。玩法可以写 `lost()`，一眼看出已经输了的局面就不再往下搜，只能写绝对确定的：蝎子靠它（几张牌互相等着对方先走）才搜得动，十副里约有一副能赢。
- 规则上的取舍：高尔夫的 A 和 K 不相连；蝎子排好的四条留在列里，不收走；坎菲尔德一次翻三张、不限次数，排好的一串能只搬一部分，书签里的第一张不能拿回来；四十大盗一次只搬一张，牌堆只有一遍。
- 提示走的是求解器找到的那条路（`plan`），照着走不会来回绕。
- 官网卡片的录像：`bun tools/patience/film.mjs <文件夹> [语言]`，八秒，经典、三峰、蜘蛛各一段。官网用 `<html data-hall>` 写“返回列表”去的地址，这时语言跟着网页走，不显示语言按钮。
- 存档每种玩法各记一局：局号和走过的每一步，打开时重走一遍；规则变了、对不上的会被丢掉。
- 测试：`bun test/patience.mjs`，加 `rules`、`mouse`、`win`、`words`、`keys`、`pad` 或 `touch` 只跑一部分；`words` 用五种语言在四种屏幕上找放不下的字，后面加语言、`win` 后面加玩法、`touch` 后面加设备名可以只跑一份，几份能同时跑；`win` 照提示把每种玩法的每档难度玩到赢。真手机、Safari 和真手柄没测过。

## 回到顶部（24 人往上爬竞速）

从网页最底下跳上去、爬上去，比谁最先到顶，名字暂定。2 到 24 人，除玩家外都是电脑；能选 10、20、30、50 层，四档电脑难度，以及“第一个人到顶后其他人还剩 10 秒”开或关。36 个角色只换样子。五种语言都写在 `words.ts`，外文名 Back to Top 只写在那里的 `NAME`；键盘、手柄和手机触屏都能玩。

- `bun build.mjs --climb` 只生成 `dist-climb/`（`index.html` 和 `climb.js`），直接打开就能玩。
- `src/climb/data.ts` 是全部数值和手工做的楼层 `PLANS`；`tower.ts` 按种子把楼层拼成塔，并算出从每块平台能去哪里；`sim.ts` 是规则；`bots.ts` 是电脑；`render.ts`、`sound.ts`、`words.ts`、`main.ts` 是画面、声音、文字、页面和操作。
- 规则和“打下线”一样分开写：所有人只通过 `Input` 行动，每步 1/60 秒，随机只来自种子，同一个种子得到同一局。
- 加楼层：在 `PLANS` 加一条，`h` 为 300 的平台是下一层的落脚处，绳子的上端必须正好在一块平台上。加完跑 `bun test/climb.mjs floors`，它把每一层和其他每一层两两叠起来（含左右镜像、最窄的高层），确认不用往下走就能上去。
- 第 11 层起才有会动的平台和“展开”弹簧，第 16 层起才有掉落的弹窗。每 5 层一整层实地。
- 一次离地最多跳两次，落地或抓住绳子才恢复。两跳最高约 265，够不到 300 高的一整层。
- 电脑和玩家跑跳完全一样，难度只改 `skill`：反应快慢、跳歪的次数、认不认得近路。调难度看 `LEVELS`，再跑 `bun tools/climb/balance.mjs [局数] [层数] [难度 0-3] [替身水平 0-1] [人数]`，全由电脑跑，不代表真人。改完更新 `main.ts` 的 `PACE`，设置界面用它估计时间。
- 官网卡片的录像：`bun tools/climb/film.mjs <文件夹>`，八秒，每种语言一份。官网用 `<html data-hall>` 写“返回列表”去的地址。
- 测试：`bun test/climb.mjs`，加 `rules`、`floors` 或 `page` 只跑一部分。真手机、Safari 和真手柄没测过。

## 群发（放气泡，最多 8 人）

放下消息气泡，三个点亮完（2.5 秒）就向四个方向发出去，炸开箱子，打中的人变成“未响应”。5 秒内队友碰一下能救活，对手碰一下或时间到就出局。名字暂定，外文名 Send to All 只写在 `words.ts`。

- `bun build.mjs --bubbles` 只生成 `dist-bubbles/`（`index.html` 和 `bubbles.js`），直接打开就能玩。
- 两种玩法：“清场”让对面全部出局，先赢两局，2 分半后网页从外圈往里关；“搬附件”从对面的文件夹取附件搬回自己的，先到五个赢，出局 5 秒后回来。清场能 4 对 4、2 对 2 或各打各的。
- `src/bubbles/data.ts` 是全部数值、道具概率、开局技能和四张地图；`sim.ts` 是规则；`bots.ts` 是电脑；`render.ts`、`sound.ts`、`words.ts`、`main.ts` 是画面、声音、文字、页面和操作。
- 规则和“打下线”一样分开写：所有人只通过 `Input` 行动，每步 1/60 秒，随机只来自种子，状态是纯数据，`Sim.from` 能从存下的状态接着算，以后联机从这里接。
- 36 个角色只换样子。开局技能（`SKILLS`，12 个）由玩家在开打前选，和角色无关。选“不带”时大家都没有；选了一个，电脑也各随机带一个。多一条、传更远、网速、转发是一直有效；刷新、免打扰、撤回、后退、弹窗、无痕、私信、跳转用道具键放，冷却时间在 `COOL`。手里有捡到的道具时先用道具。“各打各的”没人能救，刷新等于多一条命，所以不能选。
- 加技能：`data.ts` 的 `Trick`、`SKILLS`、`COOL`，`sim.ts` 的 `trick()`，`bots.ts` 的 `rescue()`（救急）和 `strike()`（进攻），`render.ts` 的 `icon()`，`words.ts` 五种语言，再跑下面的平衡脚本。目标是各技能每局胜率接近 50%（各打各的接近 12.5%）。
- 地图在 `PLANS` 里只画左半边和中间一列，右半边自动镜像，符号见上面的注释。每个起点要有拐角能躲第一个气泡，测试会查。
- 最后几个人同时出局时，这局给打出局人数多的一方，一样多才算平。
- 竖着拿手机时镜头跟着人左右移动，其余情况看全图。出局后可以快进到这局结束。
- 调难度看 `bots.ts` 的 `SKILL`，再跑 `bun tools/bubbles/balance.mjs [场数] [clear|haul] [four|two|solo] [难度 0-2] [替身难度] [地图] [技能]`，会列出每个技能的胜率，全由电脑跑，不代表真人。
- 官网卡片的录像：`bun tools/bubbles/film.mjs <文件夹>`，八秒，每种语言一份。
- 测试：`bun test/bubbles.mjs`，加 `rules`、`page` 或 `sizes` 只跑一部分，三部分可以同时跑。真手机、Safari 和真手柄没测过，外文没请母语者校对。

## 清空回收站（台球）

美式 9 球、中式八球（Heyball）和斯诺克，俯视和 3D 随时切换。能和电脑打，也能两个人用同一台设备打。

- `bun build.mjs --pool` 只生成 `dist-pool/`（`index.html` 和 `pool.js`），直接打开就能玩。
- `src/pool/data.ts` 是球桌尺寸、物理常数和难度；`table.ts` 算库边和袋口；`physics.ts` 是球怎么滚、怎么碰；`rules.ts` 是三种规则；`bots.ts` 是电脑；`view.ts`、`sound.ts`、`words.ts`、`main.ts` 是画面、声音、文字、页面和操作。
- 物理用米、秒、弧度，每秒 400 步，步内按准确的相碰时刻算。x 沿球桌长边，负的一头是开球那头；y 向 x 的右手边。画面里 10 个单位是 1 米。同样的球形和同样的一杆，结果总是一样。
- 规则只有一份状态 `State`，是纯数据。页面和电脑都只调用 `shoot`、`choose`、`place`、`call`，以后做联机也从这里接。
- 两种视角是同一个镜头，只是站的地方不同。滚动的球用引擎的 `Balls`。
- 和规则书不同的地方：中式八球在没分组时一杆打进两组球，仍算没分组；没有球进袋也没有球碰库算犯规（规则书写了“必须”，但没列进犯规表）；不做跳球。
- 弹性和阻力照公开的测量值定（https://drdavepoolinfo.com/?p=2349 ）：库边恢复系数 0.8，袋口橡胶 0.5，滚动阻力 0.0105。球速照 https://drdavepoolinfo.com/?p=2486 ：力度条一半约 4 英里每小时，拉满约 15。
- 碰撞声是真实录音，来源和授权见 `assets/pool/README.md`。台呢是代码画的斜纹羊毛布，见 `view.ts` 的 `weave`。
- 调电脑难度看 `LEVELS`，再跑 `bun tools/pool/balance.mjs [nine|eight|snooker|snooker6] [局数] [难度 0-2] [难度 0-2]`，电脑互打，不代表真人。
- 五种语言，文字在 `words.ts`，按页面的 `lang` 选；带名字的句子里，名字传 `null` 就是“你”。外文名 Empty Trash。没做：练习、回放、联机。
- 官网卡片的录像：`bun tools/pool/film.mjs <文件夹>`，八秒，每种语言一份。官网用 `<html data-hall>` 写“返回列表”去的地址。
- 测试：`bun test/pool.mjs`，加 `rules`、`mouse`、`camera`、`games`、`touch`、`pad` 或 `sizes` 只跑一部分，几部分可以同时跑。`sizes` 用五种语言在十种屏幕尺寸上检查，改界面或文字后要跑。真手机、Safari 和真手柄没测过。
- 手机和平板：竖屏、横屏都能玩。触屏时点一下“爬”就抓住并自己往上爬，按“跳”松手；旁边有东西可爬时“爬”变蓝。触摸监听必须装在 `document.body` 上，只装在 `window` 上时 iPhone 不会把触摸送进 iframe。改界面或文字后跑 `page`，它用五种语言在八种屏幕尺寸上检查按钮有没有出屏或被挡住。

## 封锁端口（海战，小样）

驱逐舰、巡洋舰、战列舰、航母在网页变成的群岛之间对打，名字暂定。第三人称从斜上方看，指着海面瞄准；第一人称站在舰桥上或坐在长机里。开局前、暂停时、对局中（V、按下右摇杆、“视角”按钮）都能换，选择会记住。两种模式：歼灭战（5、9、12 对）和以少胜多（1 对 4、3 对 9、4 对 16，敌人一开始全在场）；三张海图，三档电脑。手机、手柄、键盘都能从开局玩到结束，五种语言。

- `bun build.mjs --blockade` 只生成 `dist-blockade/`（`index.html` 和 `blockade.js`），直接打开就能玩。
- `src/blockade/data.ts` 是全部数值；`chart.ts` 是海图和给电脑找航线的格子；`sim.ts` 是规则；`bots.ts` 是电脑舰长；`models.ts`、`paint.ts`、`view.ts` 是船、贴图和画面；`sound.ts`、`words.ts`、`main.ts` 是声音、文字、页面和操作。
- 所有船只通过 `Order` 行动，每步 1/30 秒，随机只来自种子，同一个种子得到同一局。玩家的船编号是 0。
- 第三人称的镜头永远朝北，俯角 `SLANT` 不变，不能转（Grant 2026-12-29 定的）。画面跟着自己的船或飞机，并朝指着的地方偏一点，这样看得到射程边上；`ZOOMS` 是四档远近。每种船的高度在 `main.ts` 的 `HIGH`。
- 瞄准就是指着海面上一点：`view.under` 把屏幕上的点换成海面坐标。敌舰前面的黄菱形是炮弹会碰上它的地方，指到旁边就自动对准，锁定以后炮口一直跟着；圆圈是散布，外圈几段是各座炮塔的装弹。白虚线是射程，黄虚线是被发现的距离。
- 第一人称（Grant 2026-12-30 要的）：站的位置在 `view.aboard`（往前看低一点，看得到炮和船头；往后看升到舰桥顶）和 `view.aloft`，转头在 `main.ts` 的 `turn`。两种视角共用 `aim`，瞄准的海面位置都从 `pointed` 取，所以规则和命中一样。放大的样子是一个浏览器窗口的四个角加百分比，不要改成刻度尺式的瞄准镜。浏览器不让锁定鼠标时，把鼠标移到窗口边上也能一直转。
- 船尾的白浪和烟囱口的烟各有一块跟着船走的底，后面的慢慢浮现，不要让新的一块突然出现，那样会闪。
- 船按 `BIG` 放大（`models.ts` 里仍按原尺寸造），长度 36 为 1 公里，海图半边长 `EDGE`，`chart.ts`、`bots.ts` 里的坐标按 600 写，再乘 `MAP`。
- 布局、技能名和数值要自己设计，不要照着别的海战游戏摆：小地图在左上，战况在右上，弹药和技能在右下排成两列，船的状态和车钟在下面中间。
- 穿甲弹看厚度和角度：斜着弹开，打得太透只有过穿，从侧面打进中段才是击中核心。高爆弹打甲板以上，打不穿厚甲，但会起火。
- 航母在 `air.ts`：三种纸飞机中队（火箭机打小船，鱼雷机和轰炸机打大船），每次出动最多 9 架，3 架一批进攻。和船一样只听 `Order` 里的 `fly`。进攻先按一次开始，飞得越直瞄准圈越小，再按一次投下；鱼雷入水后要游一段才生效。防空炮自动打，持续掉血加会炸开的高炮，转弯能躲开后者。战斗机守一个圈，见到敌机就换掉一架。飞机能看见近处的船，也会自己飞越小岛。
- 9 对 9、12 对 12 每队有一艘航母，5 对 5 只有玩家选了航母才有。以少胜多里我方航母的加成在 `AID`。
- 以少胜多靠 `FEWS` 给我方的装弹、血量和回血平衡；调难度看 `LEVELS`。`bun tools/blockade/balance.mjs [局数] [duel|few] [大小] [海图|all] [难度] [舰种]` 全由电脑跑，不代表真人；环境变量 `FEW='{"load":0.3}'` 可以试别的数值。看两队是否公平至少跑 24 局。
- 炮声从真实录音剪出来，大口径的是放慢再补低音，炮弹飞过的声音是合成的；来源和授权在 `assets/blockade/README.md`，剪法在 `tools/blockade/sounds.py`。`sound.ts` 的 `across` 让声音随距离变轻、变闷、晚到；5 公里外换成远处的滚雷声。
- 玩家自己开炮、挨打、打中和警报一定会响；别的舰、水柱、高射炮走 `main.ts` 的 `room`，每种隔一段时间才响一次，加起来一秒最多三声。加新声音时也要过它。
- 战斗里海面用引擎的 `sea.calm`（第三人称 1，第一人称 0.85）：没有反光和细波，镜头快速移动时不会闪。量闪烁要用两倍清晰度，一倍时看不出来。
- 旗帜和船体涂漆在 `dress.ts`：旗上是动物角色，底色是队伍颜色；涂漆是代码画的，每个动物一种，不用鲜红和鲜蓝，免得分不清敌我。电脑的船穿自己动物的样子。
- 烟囱的烟留在原地只往上升，所以烟带指向船来的方向，越快越长越平，停船时直着往上；全速时烟更黑。敌舰没被发现时烟也不显示。
- 三种操作都汇到 `main.ts` 的 `want` 和 `trigger`、`arm`、`ring` 几个函数，键盘直接调，手机和手柄在 `hands()` 里调，加功能时三处一起接。提示在 `words.ts` 里写成 `Said`：[键盘, 手柄, 手机]，五种语言都要填。
- 键盘鼠标：鼠标指哪打哪，左键开炮，右键或 X 锁定，滚轮或 Z 换远近，W、S 车钟，A、D 转舵，飞机跟着鼠标飞。
- 手机：左拇指往哪推船或飞机就往哪开，右边空白处拖动瞄准，点一下敌舰是锁定，点一下海面是指过去，“快”“慢”换车钟档位（飞行时按住加减速），点小地图设航线。画面按 0.8 倍清晰度画。
- 手柄：左摇杆往哪推船或飞机就往哪开，右摇杆瞄准，R2 开炮（按住连发）、起飞、进攻和投下，R1 或下键锁定，L2 换远近，十字键上下是车钟（飞行时是快慢），左右换弹药或中队，左键损管，上键和右键是两个技能（飞行时右键召回），视图键开海图，L1 看战绩，菜单键暂停。
- 测试：`bun test/blockade.mjs`，加 `rules`、`page`、`bridge`（第一人称）、`touch`、`pad` 或 `words` 只跑一部分，六部分可以同时跑。真电脑上的帧率、Safari、真手机、真手柄没测过，译文没请母语者校对。

## 全员上线（1 对 1 到 4 对 4 守线，小样）

名字暂定。开局选 1v1 到 4v4，每人守一条路，其余的人由电脑补。通道从上往下，弹窗从上面来，主机在下面。摆动物拦住三十波弹窗，漏掉的去打自己的主机；用带宽雇弹窗塞给对面同一条路，每波收入永久增加；先让对面主机关机的一队赢。玩法参考魔兽地图 Legion TD，题材、数值、美术和文字是自己的，那张图的脚本没有拆。3 套阵容共 18 只动物，也可以选“随机”：六个价位各抽一只。动物每次移动半格、各占一整格。多数能升到 2 级，每套有一只低级和一只中级能到 3 级（戴皇冠）。河狸、大象、蝙蝠、袋鼠、狮子带光环，四格内的队友都受益。第 10、20、30 波是首领；三档难度。五种语言，文字在 `words.ts`，按页面的 `lang` 选。

- `bun build.mjs --legion` 只生成 `dist-legion/`（`index.html` 和 `legion.js`），直接打开就能玩。
- `src/legion/data.ts` 是全部数值：场地、攻防克制表 `TABLE`、动物 `ANIMALS`、波次 `WAVE`、可雇的弹窗 `HIRES`、经济、主机。`sim.ts` 是规则，`bots.ts` 是电脑玩家，`draw.ts`、`sound.ts`、`words.ts`、`main.ts` 是画面、声音、文字、页面和操作。
- 规则和画面分开，为以后联机准备：所有人（包括电脑）只通过 `order()` 行动，`step()` 每次走 1/30 秒，随机只来自种子，状态是纯数据。
- 动物的血和伤害都由身价算出：`stat(身价, 肉不肉, 强弱, …)`。调强弱只改“强弱”那一格。改完数值 1v1 和 4v4 都要跑：1v1 没有队友补短处，偏差最明显。加一套阵容：`SQUADS`、`KINDS`、`SQUAD`、`ANIMALS`、`words.ts`，再跑 `python3 tools/legion/sheet.py` 重新生成动物图（名单要和 `KINDS` 同一顺序）。
- 每波该有多强的阵容是 `aim()`，弹窗强度是它乘 `EASE`；页面上的“建议”是 `aim` 的八成。
- “提前开打”不是跳过，是把剩下的摆阵时间快进：电脑也照样摆完、带宽照样涨，谁都不吃亏。
- “困难”的电脑每波多拿 20% 收入（`HANDICAP`），选难度时写明了。只靠更聪明的摆法拉不开和“普通”的差距。
- 规则里通道是横的（x 朝主机），`draw.ts` 的 `at()` 画成竖的。人数只在 `Sim` 的 `f`（`Field`）里换算成路和主机；人少时主机按 `SHARE` 变弱。手机的列表分三页，横屏的列表放在右边一栏（`fit()`）。
- 单只强弱：`bun tools/legion/kinds.mjs [身价]`，100 是刚好值它的价。整局：`bun tools/legion/balance.mjs [局数] [蓝队难度] [橙队难度] [蓝队全用哪套阵容，可写 drawn] [rich|rush|wall]`，前面加 `SIZE=1` 到 `4` 换人数，全由电脑打，不代表真人。
- 官网卡片的录像：`bun tools/legion/film.mjs <文件夹> [语言]`，改了规则或数值要重录。画面里没有文字，五种语言可以共用。西文比中文长，改文字后在 360×640 和 1280×720 看一眼按钮放不放得下。
- 测试：`bun test/legion.mjs`，加 `rules`、`mouse`、`words`、`touch` 或 `pad` 只跑一部分。
