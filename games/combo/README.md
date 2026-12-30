# 组合键（合作打首领，独立小游戏）

捡三个键帽合成一个技能，和三个电脑队友一关一关守住弹窗，每 5 关打一个首领。玩法参考魔兽地图“元素魔法之战”，题材、技能、美术和地图是自己的。一局可选 10、20、30 关（`RUNS`），六个首领，10 张地图加左右、上下翻转共 30 种，五种键帽、35 个技能、10 个角色，五种语言（外文名 Key Combo）。

- `bun build.mjs --combo` 只生成 `dist/combo/`（`index.html` 和 `combo.js`），直接打开就能玩。
- `games/combo/src/data.ts` 是全部数值，`sim.ts` 是规则，`bots.ts` 是电脑队友，`render.ts`、`sound.ts`、`words.ts`、`main.ts` 是画面、声音、文字、操作。角色图借用撤离 404 的 `shared/assets/team.png`，小怪图和弹窗潮共用 `shared/content/popups.ts`。
- 主循环、按键、摇杆、声音、存档、镜头、粒子和飘字都用 `shared/engine/`。闪电、冰锥和技能图标是这款游戏自己的，留在 `render.ts`。改完用 `bun tools/same/run.mjs combo <旧构建> <新构建>` 对照。
- 技能名按 过热 H、卡死 F、刷新 R、电流 E、防火墙 W 的顺序写，例如 `HHF`。两个一样的决定做什么，第三个决定附带效果；三个都不一样是紫色的混合技能。加一种键帽要补 `KEYS`、`COMBOS`、`SKILLS`、`sim.ts` 的 `cast()` 或 `castNew()`、`bots.ts` 的 `PLANS` 和 `useful()`、`render.ts` 的 `COLOR` 和 `glyph()`、`words.ts`。
- 规则和画面分开，为联机准备，做法和撤离 404 一样：所有人只通过 `Input` 行动，状态能存成文本再读回，`new Sim(seed, [0, 2])` 表示 0 号和 2 号由真人控制。
- 电脑队友比真人弱（`BOT`），反应慢一点，会把玩家附近的键帽让出来。
- 合成表里的动图不是录好的文件，是 `demo.ts` 用真的规则和画面现场演的小场景，改了技能会自动跟着变。每个技能的场景在 `SCENES`，没写的用默认的一群小怪。只有看得见的在播放；系统设了减少动态效果时只显示一张静止画面。
- 地图在 `maps.ts` 的 `LEVELS`：墙（挡人、小怪、子弹和普通攻击，不挡技能，首领会撞碎）、慢速区、传送带、定时烧起来的陷阱，`mapOf` 决定第几关用哪张。第 5、10 张是首领关，中间要空。小怪和电脑队友用同一个文件里的 `Ways` 绕路。加地图只要加一条数据和 `words.ts` 里的名字。墙之间至少留 50 的宽度，不然大横幅过不去。`new Sim` 不给关卡就是没有障碍的空页面，合成表的动图用它。
- 每关来多少怪是 `data.ts` 的 `waveOf()`，越往后越硬、越疼是 `tough()`、`fierce()`、`swarm()`；首领的血量和招式顺序在 `BOSSES`，招式数值在 `BOSS`，画法在 `render.ts`。每关开始时存一次进度（`main.ts` 的 `SAVED`），倒下后从那里重来；改了 `State` 的结构要换这个名字。
- 调难度：`bun games/combo/tools/balance.mjs [局数] [good|bots|idle] [关数] [难度]`，分别是一个反应快的玩家、全是电脑队友、玩家站着不动。总难度是 `sim.ts` 的 `HARD`。`bun games/combo/tools/skills.mjs` 列出每个技能平均每秒的伤害（对首领、对一群小怪）和回血，用来找过强或过弱的技能；控制、护盾类技能在这张表里是 0，不代表没用。
- 测试：`bun games/combo/test.mjs`，加 `rules`、`keys`、`touch` 或 `words` 只跑一部分。`words` 在五种语言、五种屏幕上查漏译和放不下的字。
- 文字都在 `words.ts`，按 `<html lang>` 选；游戏名只写在 `NAME` 一处。技能名会出现在小按钮上，一个词尽量不超过 10 个字母。手机和小窗口上，中文以外的语言不显示队友名字。`<html data-hall="games.html">` 写了列表页地址时，菜单、暂停和结束页有“返回列表”。
- 更新官网：`bun build.mjs --combo` 后把 `dist/combo/combo.js` 复制过去；`games/combo/page.html` 有改动时同步官网的页面模板。卡片录像用 `bun games/combo/tools/film.mjs <文件夹>` 重录，需要 ffmpeg；规则或数值一改，里面的种子和时间点要重新挑。

# 组合键（合作打首领，独立小游戏，小样）

捡三个键帽合成一个技能，和三个电脑队友一关一关守住弹窗，每 5 关打一个首领。玩法参考魔兽地图“元素魔法之战”，题材、技能、美术和地图是自己的。一局可选 10、20、30 关（`RUNS`），六个首领，10 张地图加左右、上下翻转共 30 种，五种键帽、35 个技能、10 个角色，只有中文，没上官网。

- `bun build.mjs --combo` 只生成 `dist/combo/`（`index.html` 和 `combo.js`），直接打开就能玩。
- `games/combo/src/data.ts` 是全部数值，`sim.ts` 是规则，`bots.ts` 是电脑队友，`render.ts`、`sound.ts`、`words.ts`、`main.ts` 是画面、声音、文字、操作。角色图借用撤离 404 的 `shared/assets/team.png`，小怪图和弹窗潮共用 `shared/content/popups.ts`。
- 主循环、按键、摇杆、声音、存档、镜头、粒子和飘字都用 `shared/engine/`。闪电、冰锥和技能图标是这款游戏自己的，留在 `render.ts`。改完用 `bun tools/same/run.mjs combo <旧构建> <新构建>` 对照。
- 技能名按 过热 H、卡死 F、刷新 R、电流 E、防火墙 W 的顺序写，例如 `HHF`。两个一样的决定做什么，第三个决定附带效果；三个都不一样是紫色的混合技能。加一种键帽要补 `KEYS`、`COMBOS`、`SKILLS`、`sim.ts` 的 `cast()` 或 `castNew()`、`bots.ts` 的 `PLANS` 和 `useful()`、`render.ts` 的 `COLOR` 和 `glyph()`、`words.ts`。
- 规则和画面分开，为联机准备，做法和撤离 404 一样：所有人只通过 `Input` 行动，状态能存成文本再读回，`new Sim(seed, [0, 2])` 表示 0 号和 2 号由真人控制。
- 电脑队友比真人弱（`BOT`），反应慢一点，会把玩家附近的键帽让出来。
- 合成表里的动图不是录好的文件，是 `demo.ts` 用真的规则和画面现场演的小场景，改了技能会自动跟着变。每个技能的场景在 `SCENES`，没写的用默认的一群小怪。只有看得见的在播放；系统设了减少动态效果时只显示一张静止画面。
- 地图在 `maps.ts` 的 `LEVELS`：墙（挡人、小怪、子弹和普通攻击，不挡技能，首领会撞碎）、慢速区、传送带、定时烧起来的陷阱，`mapOf` 决定第几关用哪张。第 5、10 张是首领关，中间要空。小怪和电脑队友用同一个文件里的 `Ways` 绕路。加地图只要加一条数据和 `words.ts` 里的名字。墙之间至少留 50 的宽度，不然大横幅过不去。`new Sim` 不给关卡就是没有障碍的空页面，合成表的动图用它。
- 每关来多少怪是 `data.ts` 的 `waveOf()`，越往后越硬、越疼是 `tough()`、`fierce()`、`swarm()`；首领的血量和招式顺序在 `BOSSES`，招式数值在 `BOSS`，画法在 `render.ts`。每关开始时存一次进度（`main.ts` 的 `SAVED`），倒下后从那里重来；改了 `State` 的结构要换这个名字。
- 调难度：`bun games/combo/tools/balance.mjs [局数] [good|bots|idle] [关数] [难度]`，分别是一个反应快的玩家、全是电脑队友、玩家站着不动。总难度是 `sim.ts` 的 `HARD`。`bun games/combo/tools/skills.mjs` 列出每个技能平均每秒的伤害（对首领、对一群小怪）和回血，用来找过强或过弱的技能；控制、护盾类技能在这张表里是 0，不代表没用。
- 测试：`bun games/combo/test.mjs`，加 `rules`、`keys` 或 `touch` 只跑一部分。
