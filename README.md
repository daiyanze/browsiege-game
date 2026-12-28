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
| Esc | 暂停菜单，可以换语言、换外观、退出并还原页面 |
| H / M / P | 帮助 / 静音 / 性能面板 |

## 网页版“弹窗潮”

不装插件，一个网页就能玩，只有“弹窗潮”，没有城市。手机竖屏，一根拇指拖动走位；电脑用宽屏关卡，W A S D 走位，Esc 暂停，卡片能按数字键也能点。

- `node build.mjs --web` 生成 `dist-web/`，放到任何静态服务器都能打开。入口是 `src/game/web.ts`，页面在 `web/`。
- 关卡是 `web/levels/sale-touch.html`（竖屏，自己留出顶部信息栏 `--bar`）和 `sale-keys.html`（宽屏，`<html data-keys>`），文字在同目录的 `sale.json`，五种语言。
- `web/index.html` 按设备选关卡，把它放进至少 520×860（竖屏）或 1100×680（宽屏）的窗口再缩小显示。手机单独打开时改用 meta viewport 让整页变宽，窗口不缩放（避免 iPhone 上缩放窗口里的触摸出错）；套在别的页面里时才缩放。网址加 `#debug` 会显示收到的触摸和报错。
- 手指只读 touch 事件，鼠标读 pointer 事件，见 `src/game/input.ts` 的 `attachTouch`。
- 页面的 `<html data-hall="games.html">` 写了列表页地址，游戏里就有“返回列表”。官网用的是 `dist-web/game.js`，复制到官网仓库的 `site/play/tide.js`。
- 代码里 `solo` 表示在我们自己的网页上，`touch` 表示用拇指玩。插件里两个都是关的。
- 触屏的怪物数量和首领血量在 `src/game/tide/data.ts` 的 `MIN_ROOM_TOUCH`、`BOSS_TOUCH_HP`。
- 测试：`node test/touch.mjs`（手机）和 `node test/mods.mjs`（电脑和 Mod），先跑上面的构建。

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

每个页面按 URL 生成一章，最多三个任务，从这五种里按页面内容挑选：快递、拆迁、竞速、劫案、清理水军。同一个 URL 永远生成同样的任务。三个任务都完成后本章通关，游戏会标出一个通往下一章的链接。流量、弹药、章节进度跨页保留。

在设置页可以打开“AI 剧情”：填入自己的 Claude API 密钥后，任务私信和城市播报会改由 Claude 按页面主题撰写，玩法和报酬不变。默认关闭。

## 弹窗潮

Esc 菜单按 B 进入。锁定当前一屏，弹窗分波涌来，武器自动开火，只管用 W A S D 走位。撑到倒计时结束就算守住一波，捡字节，在两波之间的商店买武器和物品。一局 10 波，第 5 波有精英“抽奖转盘”，第 10 波是首领“全屏广告”。打赢后可以领奖回城，也可以继续无尽模式。

- 敌人：小弹窗直追；横幅沿红色通道冲刺；推送通知飞过掩体；倒计时贴近后 3 秒爆炸，也炸别的弹窗；Cookie 横幅打碎后分成三块；自动播放视频远远地放一圈子弹；验证码在地上铺减速的格子。
- 首领的“几秒后可跳过”走完之前打不动，只能躲；可以跳过时盾就开了。半血以后倒计时会突然多 3 秒。
- 武器：键锤、手枪、拦截盾（也挡子弹）可以开局选，火箭筒、霰弹、飞镖在商店买。最多带四把，每把三级。每把都有自己的图（`src/game/tide/arms.ts`），浮在主角身边，瞄准时转向，开火时后坐或挥动；商店和武器栏用同一张图。
- 武器：12 把，各有画法。`data.ts` 的 `WEAPONS` 写伤害和间隔，`MELEE` 列出算近战的，打法在 `tide.ts` 的 `fire`。等级颜色是 `LEVEL_COLORS`，同时用小格数表示。`RAISE_ODDS` 决定商店多常给出手上武器的升级。
- 物品：48 件，代码里叫 boost。`data.ts` 的 `BOOSTS` 写价格、上限、稀有度和加多少属性（`gives`），`ITEM` 写有自己规则的物品的数值，`STAT_RANGE` 写属性上限，`tierOdds` 写各稀有度的出现几率。图在 `icons.ts`。编号带大写字母的是新物品，Mod 的编号只能小写，所以不会撞名。商店按 T 看属性和已买物品。
- 敌方子弹一律是红色，会被掩体挡住，也会慢慢磨坏掩体。
- 无尽模式从第 11 波起按 `waveSpec` 生成，每 5 波一个转盘，每 10 波一个首领。奖励只补发新赚的部分。
- 图片等挡路的元素是掩体，双方都能打坏。广告位会冒弹窗，走近后武器会去拆它，拆掉就封住。按钮打碎后掉补丁。
- 弹窗潮有自己的生命和货币，不影响城市里的任务、弹药和生命。打坏的东西在下一局或回到城市时全部复原。局末按赚到的字节，每 10 字节换 1 流量，最多 100。
- 数值都在 `src/game/tide/data.ts`。最好成绩按网站存在 `pt_tide`。

## 语言

游戏、设置页和插件简介有中文、英语、法语、德语和巴西葡萄牙语。默认跟随浏览器语言，浏览器用的不是这五种时显示英语。可以在 Esc 菜单按 L 或在设置页切换，正在玩的页面马上换过去，任务进度不变。

- 文字都在 `src/i18n/`，每种语言一个文件。`zh.ts` 是范本，少写一条或多写一条，`npx tsc --noEmit` 会报错。
- `{name}` 是运行时填进去的内容，`{n|page|pages}` 按数量选单复数，`{move}` 是移动键。
- 任务文案的变体、机器人名字、波次提示和横幅文字按位置取用，每种语言的条数必须一样，这样同一个网址在各种语言里是同一组任务。
- 法语键盘上移动键印的是 Z Q S D，位置和 W A S D 相同。https 页面会读实际键盘布局，其他页面按语言猜。
- 选择存在 `pt_lang`，没有这一项就是跟随浏览器。名称和 Chrome 自己显示的简介由 `build.mjs` 写进 `_locales`。
- 改完跑 `node test/i18n.mjs`，它会比对各语言的条目，并在每种语言里走一遍所有界面，检查有没有漏译、截断和重叠。
- 加一种语言：复制 `en.ts` 翻译，再加到 `lang.ts`、`game.ts`、`options.ts`、`system.ts`、`llm.ts` 和 `build.mjs` 的列表里。

## 美术包

设置页的“外观”可以导入美术包（zip），给主角换样子。装好的包可以随时切换，正在玩的页面会马上换上。

- 四套现成的包和一个空白模板在 `packs/`，运行 `node make-packs.mjs` 打包到 `dist-packs/`。格式和图片要求写在 `packs/my-pack/README.txt`。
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

```bash
npm install
node build.mjs            # 生成 dist/
node build.mjs --test     # 另外生成 dist-test/（预先授予所有站点权限，供自动化测试用）
node test/make-fixtures.mjs
node test/run.mjs         # 可加 article、tilt、chapter、heavy 只跑一部分
                          # 玩法测试：本地测试页上的移动、破坏、载具、任务、还原
node test/tide.mjs         # 弹窗潮：进入、打一局、商店、复原、退出
node test/tide-full.mjs    # 弹窗潮后半段：每种敌人、首领、新武器、无尽模式，手动走时钟
node test/i18n.mjs         # 语言：条目比对，五种语言的界面检查
node test/ext.mjs         # 插件流程测试：点击启动、存档、跨页续玩、设置页
node make-packs.mjs && node test/packs.mjs   # 美术包：导入、切换、删除、拒绝坏文件。后面加网址可在真实网页上试
```

源码结构：
- `assets/` 主角和图标素材。换素材不用改代码，替换文件后重新构建即可，说明见 `assets/README.md`

- `src/game/world.ts` 页面扫描和空间网格
- `src/game/domfx.ts` 对页面元素的全部改动，以及还原
- `src/game/game.ts` 模拟主循环：主角、人物、车辆、武器、通缉
- `src/game/missions.ts` 任务生成和推进
- `src/game/tide/` 弹窗潮：`tide.ts` 规则，`data.ts` 数值，`art.ts` 敌人画面，`ui.ts` 面板和商店。它通过 `TideHost` 借用网页、主角和特效，通过 `ModeLayer` 把画面交给渲染器
- `src/game/render.ts`、`walls.ts`、`sprites.ts`、`hud.ts` 画面、墙面、人车和界面；`src/game/generated/` 是构建时由素材生成的，不要手改
- `src/background.ts` 后台脚本：启动、跨页续玩、AI 剧情；`src/llm.ts` Claude 调用
- `src/options.ts`、`static/options.html` 设置页
- `src/pack.ts` 美术包的格式、检查和存取，`src/packzip.ts` 读 zip，`src/packui.ts` 设置页的“外观”
- `tools/skins/` 生成四套换装像素图的脚本

## 已知限制

- 页面用内部容器滚动（而不是整个窗口滚动）时，城市只有一屏大。
- 固定在屏幕上的栏（顶栏、Cookie 横幅）目前不算城市的一部分。
- `chrome://`、Chrome 应用商店等页面浏览器不允许插件运行。
- 跨站时默认需要再点一次图标，在设置页授权所有网站后可自动继续。

## 撤离 404（丧尸撤离，独立小游戏）

十二个人从网页底部跑到顶部，途中守四个点，被抓到就变成丧尸去追队友。全员变丧尸且没人到终点就失败。目前是单人加电脑队友，文字有中英法德葡五种，都在 `src/escape/words.ts`，按 `<html lang>` 选。

- `node build.mjs --escape` 只生成 `dist-escape/`（`index.html` 和 `escape.js`），直接打开就能玩。
- `src/escape/map.ts` 是地图和四个守点的数值，`sim.ts` 是规则，`bots.ts` 是电脑玩家，`render.ts`、`art.ts`、`sound.ts` 是画面和声音，`main.ts` 是页面和操作。
- 规则和画面分开，为以后联机准备：所有人（包括电脑）只通过 `Input` 行动，`sim.step(inputs)` 每次走 1/60 秒，整个状态能存成文本再读回。联机时由房主运行 `Sim`，其他人发送 `Input`，接收状态和 `events`。`new Sim(seed, [0, 3])` 表示 0 号和 3 号由真人控制。
- 调难度：`node tools/escape/balance.mjs [局数] [TIDE]` 让电脑自己打很多局并给出结果。`sim.ts` 的 `TIDE` 是总的怪物密度。
- 队员图 `assets/escape/team.png` 由 `python3 tools/escape/sheet.py` 从主角和换装图去掉锤子生成，换主角后要重跑。
- 更新官网：把 `dist-escape/escape.js` 复制成官网的 `site/play/escape.js`；改了 `web/escape.html` 的结构或样式，官网的 `templates/escape.html` 要一起改；画面大改后用 `node tools/escape/film.mjs <目录>` 重录卡片录像。
- 测试：`node test/escape.mjs`，加 `rules`、`keys` 或 `touch` 只跑一部分。

## 守住首页（塔防，独立小游戏，小样）

用动物和网页积木摆迷宫，让弹窗绕远路，再用袋鼠和狐狸把它们送进 404 坑，守住十波。一关，只有中文，还没上官网。

- `node build.mjs --siege` 只生成 `dist-siege/`（`index.html` 和 `siege.js`），直接打开就能玩。
- `src/siege/data.ts` 是全部数值：地图、坑、积木、动物、敌人、波次。`sim.ts` 是规则，不碰画面，状态是纯数据，没有随机。`draw.ts`、`sound.ts`、`words.ts`、`main.ts` 是画面、声音、文字、操作。敌人的图借用 `src/game/tide/art.ts`。
- 规则要点：弹窗走最短路，每次放东西都重算，会把路堵死的位置放不下；重量乘剩余血量比例不超过动物的力气才推得动；掉坑只给一半字节；开波后积木和动物不能挪。
- 动物图 `assets/siege/animals.png` 由 `python3 tools/siege/sheet.py <带 assets/heroes 的分支>` 生成。
- 调难度：`node tools/siege/balance.mjs [乱摆局数] [敌人血量倍数]`，跑 `bots.ts` 里的四种摆法、六种只用一种动物的摆法和乱摆的玩家。目标是乱摆几乎守不住，迷宫、推坑、两者都用这三种摆法都能赢。
- 测试：`node test/siege.mjs`，加 `rules`、`mouse` 或 `touch` 只跑一部分。
