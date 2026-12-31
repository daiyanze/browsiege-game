# 撤离 404（丧尸撤离，独立小游戏）

十二个人一起跑，途中守几个点，最后离开；地图有五张，三张短、两张长，开局前自己选。被抓到就变成丧尸去追队友。全员变丧尸且没人到终点就失败。目前是单人加电脑队友，文字有中英法德葡五种，都在 `games/escape/src/words.ts`，按 `<html lang>` 选。

- `bun build.mjs --escape` 只生成 `dist/escape/`（`index.html` 和 `escape.js`），直接打开就能玩。
- `games/escape/src/map.ts` 是地图的规则（格子、门、一次读一张）和第一张图的守点数值，`maps.ts` 是另外四张和它们的拼法，`map-words.ts` 是地图的五种语言文字，`map-art.ts` 是选图界面的小图，`sim.ts` 是规则，`bots.ts` 是电脑玩家，`render.ts`、`art.ts`、`sound.ts` 是画面和声音，`main.ts` 是页面和操作。
- 开局先选角色，一共 36 个，队友从剩下的里随机选，不重复。`heroes.ts` 是名单和数值（走路、枪伤、绝活间隔、触发距离），`gifts.ts` 是绝活，`gift-art.ts` 是绝活的画面，`shared/content/words.ts` 是五种语言的名字和说明。绝活都自动触发，变成丧尸后失效；电脑队友的间隔是玩家的 `LAG` 倍。
- 加新角色：在 `heroes.ts` 末尾加一行，补 `gifts.ts` 和 `shared/content/words.ts`，重跑 `sheet.py`。选角色界面按 36 个排（电脑 12×3，手机 6×6），再多要滚动。
- 选图：选角色页的 `#map`（键盘 N、手柄上方的键、手指点）打开 `#maps`，存在 `exit404-map`。联机时用房主选的图，走 `Opts.map`。`maps.ts` 的 `LENGTH` 是界面上写的分钟数和长短，改了地图要用 `balance.mjs` 重新量。

  | 代号 | 名字 | 特点 |
  | --- | --- | --- |
  | `page` | 感染网页 | 原来那张，四个守点 |
  | `tabs` | 挑个标签页 | 有几间屋可选（`rooms`），守一会儿门口会封上（`bars`、`BARRED`），丧尸要抓开，人能跳过去 |
  | `power` | 电量 1% | 几乎只守不跑，一开始变异 3 人（`firsts`），最后守住就赢，没有撤离点 |
  | `lift` | 滚动条电梯 | 三段电梯（`ride`）：等人到齐或后面塌了才开，门关上后没进来的人变丧尸 |
  | `jump` | 随机跳转 | 走到一半随机去四条路中的一条（`way`、`WAY_COUNT`） |

- 加新地图：在 `map.ts` 的 `MAP_IDS` 加代号，在 `maps.ts` 用现成的段拼出来并写 `LENGTH`，在 `map-words.ts` 写五种语言，在 `tools/auto/games.mjs` 加名字。`test.mjs maps` 会自动检查每张图：东西都放在空地上，门关着过不去、开了过得去，电脑能打完。
- 跳跃：`map.ts` 里 `up` 大于 0 的东西（按钮、纸箱、台阶等，画面上有亮边和黄箭头）能跳上去，一次跳一级，`up: 2` 要从一级上去；`HOLES` 是只能跳过去的缺口，最宽 2 格。掉进缺口的人当场变成丧尸（`turned` 事件的 `how` 是 `pit`），1.3 秒后从原处爬上来；已经是丧尸的队员掉下去也会爬上来，弹窗丧尸掉下去就没了。鲨鱼和青蛙的绝活会等跳完再触发，负鼠在空中装死仍会落到对面，免得绝活把人送进缺口。丧尸要在箱子下停一会儿（`CLIMB`）才跳得上来，挨枪会重新计时，上来之前抓不到人。寻路 `Field` 知道哪里要跳，`ahead()` 判断往前走该不该跳，电脑和手机的自动跳都用它。电脑按空格跳，道具和猛扑是 E 或右键。
- 武器：`guns.ts` 的 `GUNS` 是 21 把武器的数值，`mag` 为 0 的不用换弹，`near` 表示贴身才打得到、队友不去捡也不买。步枪、霰弹枪、冲锋枪是原有的；10 把来自弹窗潮，图和它共用 `shared/content/arms.ts`；8 把和报错手雷来自“拆包”，图在 `arms.ts`。会飞、会爬、会埋的东西是 `s.bolts`，在 `bolts()` 里走。每局把 10 把不同的武器随机放到 `map.ts` 的 10 个位置，起点没有。
- 字节和商店：`shop.ts` 是价格、掉落和准备时间（`PREP` 20 秒，全是电脑时 2 秒）。丧尸倒地掉字节，只有真人玩家能捡，走近会自己飞过来。准备时起点的门（`START_GATE`）关着，买东西走 `Input.buy`，`Input.ready` 提前开门；同一格换买会全额退回。字节就是所有游戏共用的字节币（`shared/content/coins.ts`），开门时才扣，所以准备时退出不亏。队友开局有随机的零钱（`PURSE`），买得起就买。文字在 `shop-words.ts`。圆形金币只留给字节币。
- 主循环、按键、双手触屏、声音、存档、镜头和 3D 层用 `shared/engine/`。改完用 `bun tools/same/run.mjs escape <旧构建> <新构建> 900` 对照，五段分别是俯视、背后、第一人称和手机上的前两种。
- 3D 视角：`deep.ts` 用引擎的 3D 层画同一局游戏，不碰规则。选角色页的 `#views` 选俯视、3D 背后或 3D 第一人称，存在 `exit404-view`，浏览器开不了 WebGL 就退回俯视。角色和弹窗是朝着镜头的纸片，墙、箱子和枪是立体的；挡在镜头和玩家之间的人变半透明；地面走近了才画；画得慢时自动降低清晰度；名字、准星和提示画在上层的 `#over`。特效的计时在 `render.ts` 的 `age()`，两种画面共用。电脑用鼠标转视角（先锁定鼠标，锁不了就靠移动和屏幕两侧），手机左半边走、右半边看、轻点跳。
- 规则和画面分开，为以后联机准备：所有人（包括电脑）只通过 `Input` 行动，`sim.step(inputs)` 每次走 1/60 秒，整个状态能存成文本再读回。联机时由房主运行 `Sim`，其他人发送 `Input`，接收状态和 `events`。`new Sim(seed, [0, 3])` 表示 0 号和 3 号由真人控制，第三个参数 `{ 0: 'croc' }` 指定谁用哪个角色。
- 调难度：`bun games/escape/tools/balance.mjs [局数] [地图] [角色] [TIDE]` 让电脑自己打很多局并给出结果。`sim.ts` 的 `TIDE` 是总的怪物密度，每张图再乘自己的 `tide`。
- 队员图 `shared/assets/team.png` 由 `python3 games/escape/tools/sheet.py` 生成，蜜獾来自 `shared/assets/player`（去掉锤子），其余来自弹窗潮的 `shared/assets/heroes/`。
- 更新官网：把 `dist/escape/escape.js` 复制成官网的 `site/play/escape.js`；改了 `games/escape/page.html` 的结构或样式，官网的 `templates/escape.html` 要一起改；画面大改后用 `bun games/escape/tools/film.mjs <目录>` 重录卡片录像。
- 测试：`bun games/escape/test.mjs`，加 `rules`、`guns`、`shop`（字节和商店）、`keys`、`touch`、`maps`（地图和选图）或 `deep`（3D）只跑一部分。

## Mod

标题页点“Mod”，可以玩样例，也可以打开自己的 `.js` 或 `.json` 文件。怎么写、怎么接见根目录 README 的“每款游戏都能加 Mod”。

- 样例在 `games/escape/mods/`：`flood.json`（弹窗洪水：弹窗又多又脆，每把枪的弹匣都很大，掉的字节也更多），`supply.js`（开门有奖：每守完一段，得一把更强的枪和 150 字节，追的人先冻住 4 秒）。
- 能改的数值：两边的速度和血量、倒计时、潮水、枪、角色、弹窗怪、关卡、商店价格。每一项的范围写在 `src/mods.ts` 的 `KIND`，超出范围的文件会被退回，并说明哪里不对。
- 能写的规则：用 `Exit404.mod({ … })` 交出去，函数放在 `on` 里，有 `start`、`second`、`go`、`pop`、`turned`、`floor`、`hold`、`open`、`board`。每个函数第一个参数是 `game`，能读什么、能做什么写在同一个文件的 `RULES`。
- 测试：`bun build.mjs --escape && bun test/mods.mjs escape`。
