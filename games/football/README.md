# 进网（11 对 11 足球）

转播视角的足球，名字暂定。你带蓝队，电脑带红队，一场上下半场，默认各 3 分钟。目前 22 个角色、四种阵型、三档难度、五种语言，电脑用键盘、手机用触屏。

- 和朋友分两队对打时，每个人在准备面板上自己选队，见根目录 README“多人联机”。
- `bun build.mjs --football` 只生成 `dist/football/`（`index.html` 和 `football.js`），直接打开就能玩。
- `games/football/src/data.ts` 是全部数值：场地、球、阵型、每个角色擅长什么。`sim.ts` 是规则，`brain.ts` 是不归人操作的球员和守门员，`render.ts`、`sound.ts`、`words.ts`、`main.ts` 是画面、声音、文字、页面和操作。
- 文字：全在 `words.ts`，按 `<html lang>` 选，外文名只写在开头的 `TITLE` 一处。官网的页面由官网仓库从 `games/football/page.html` 生成，加上 `<html data-hall="games.html">` 就会出现“全部游戏”的链接。
- 坐标：x 向右，y 向镜头，z 向上。一个单位约等于真球场的半米。半场结束两队换边，“往前”一律用 `sim.up()` 和 `sim.px()` 换算，别直接比 x。
- 规则和画面分开：`sim.step(input)` 每次走 1/60 秒，随机只来自种子，状态 `s` 是纯数据，同种子同操作结果完全一样。电脑和玩家用同一套踢球、抢断的函数。
- 画面只看 `Shot`（一步的样子），所以进球回放就是把最近几秒的 `Shot` 用半速、近一点的镜头再画一遍。镜头投影和球的物理是引擎的 `GroundView`、`stepBall`。
- 敌我：蓝队一律蓝、红队一律红，守门员青色和橙色。`render.ts` 的 `dress()` 在载入时给肚子染上球衣色，再描同色的边。本身是蓝色的角色排在蓝队，偏红的排在红队，换人时留意这点。场地和广告牌不要用纯蓝纯红。
- 动作图：站、走用 `shared/assets/heroes/`；抬脚、踢、铲在 `games/football/assets/`，由 `bun games/football/tools/draw.mjs` 生成。在别的游戏里拿着东西的动物，这里都空着手，站和走也在这个文件夹里另画了一份，拿掉什么写在脚本的 `LEFT_AT_HOME`。蜜獾在这里不拿锤子，它的图全在 `games/football/assets/badger/`，由 `python3 games/football/tools/badger.py` 生成。摔倒、扑救、庆祝用旋转和跳动得到。
- 只借鉴玩法：队名、角色、广告牌、声音都是自己的，不放真实的球队、球员、联赛和球场。
- 调平衡：`bun games/football/tools/matches.mjs [场数] [蓝队水平] [红队水平] [半场秒数] [阵型] [player]`，全由电脑踢，不代表真人；加 `player` 时蓝队由一个反应慢半拍的假玩家按键。三档难度在 `main.ts` 的 `LEVELS`。
- 手机竖着拿时先提示转成横屏，也可以选择竖着踢。
- 官网卡片的录像：`bun games/football/tools/film.mjs <文件夹> [语言]`，录固定种子里的一个进球和回放。改了规则或数值，那一步可能不再进球，脚本会报错，要重新找种子。
- 测试：`bun games/football/test.mjs`，加 `rules`、`keys`、`touch` 或 `words` 只跑一部分。`words` 在五种语言、四种屏幕上查有没有放不下的字。
- 还没有：换人、伤病、天气、花式过人、解说和联赛。

## Mod

标题页点“Mod”，可以玩样例，也可以打开自己的 `.js` 或 `.json` 文件。怎么写、怎么接见根目录 README 的“每款游戏都能加 Mod”。

- 样例在 `games/football/mods/`：`giant.json`（巨门狂轰：球门又宽又高，射门更重，球更弹，裁判几乎不吹犯规），`golden.js`（越晚越值钱：下半场进球算两个；进球后，丢球的一方体力回满）。
- 能改的数值：球门大小、球的弹性和摩擦、射门和铲球、犯规和红黄牌、每个角色。每一项的范围写在 `src/mods.ts` 的 `KIND`，超出范围的文件会被退回，并说明哪里不对。
- 能写的规则：用 `Football.mod({ … })` 交出去，函数放在 `on` 里，有 `start`、`second`、`goal`、`save`、`miss`、`tackle`、`foul`、`offside`、`half`。每个函数第一个参数是 `game`，能读什么、能做什么写在同一个文件的 `RULES`。
- 测试：`bun build.mjs --football && bun test/mods.mjs football`。
