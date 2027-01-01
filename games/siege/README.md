# 守住首页（塔防，独立小游戏）

用动物和网页积木摆迷宫，让弹窗绕远路，再用袋鼠和狐狸把它们送进 404 坑。九关：商品页、评论区、结算页、搜索页（首页在中间，左右夹击）、相册（八张大图）、直播页（三面入口）、下载站（满地坑）、后台（长走廊堵缺口）、排行榜（三个入口、三次首领），每关 10 到 16 波。五种语言，外文名 Hold the Homepage、Défendez l’accueil、Rettet die Startseite、Defenda a página inicial。官网地址是 `siege.html`。

- `bun build.mjs --siege` 只生成 `dist/siege/`（`index.html` 和 `siege.js`），直接打开就能玩。
- `games/siege/src/data.ts` 是全部数值，关卡在 `LEVELS`：大小、入口、坑、固定墙、积木、波次。加一关就加一条，选关页自动出现；第四关起地图用 `draw()` 里的字母画，入口可以在任意一边，`words.ts` 每种语言的 `levels` 补名字和介绍、`tips` 里补一句提示。通知总从离首页远的那一侧飞来。`sim.ts` 是规则，不碰画面，状态是纯数据，没有随机。`draw.ts`、`sound.ts`、`words.ts`、`main.ts` 是画面、声音、文字、操作。敌人的图和弹窗潮共用 `shared/content/popups.ts`。
- 主循环、快捷键、声音、存档、震动和特效的计时用 `shared/engine/`。从工具条拖守卫、挪积木、上下看地图和特效的画法是这款游戏自己的。改完用 `bun tools/same/run.mjs siege <旧构建> <新构建>` 对照。
- 地图按横屏写。竖屏时 `draw.ts` 的 `flip` 把两个方向对调，规则不变；格子太小时地图比屏幕长，拖空地上下看。
- 规则要点：弹窗走最短路，每次放东西都重算，会把任何一个入口堵死的位置放不下；重量乘剩余血量比例不超过动物的力气才推得动；掉坑给一半字节；开波后积木和动物不能挪。
- 守卫共 36 只，每局带 6 只（`TEAM`），在首页或打完后点“换守卫”挑，存在 localStorage 的 `siege_team`。数值在 `data.ts` 的 `ANIMALS`，打法在 `sim.ts` 的 `useful()`，画面颜色在 `draw.ts` 的 `TINT`，说明在 `words.ts`。加一只：`KINDS` 末尾加 id，补这四处，再重新生成动物图。
- 动物图 `games/siege/assets/animals.png` 由 `python3 games/siege/tools/sheet.py <带 shared/assets/heroes 的分支>` 生成，一行一只，顺序和 `KINDS` 一样。手机画布有面积上限，所以放大图是用到哪只才做哪只。
- 单只强弱：`bun games/siege/tools/kinds.mjs [哪几只] [哪几关]`，看以它为主的队伍能赢下多耐打的敌人，满分 24，现在大致在 11 到 21。
- 调难度：`bun games/siege/tools/balance.mjs [第几关] [乱摆局数] [敌人血量倍数]`，跑 `bots.ts` 里四种会思考的玩家、只用一种动物的玩家和乱摆的玩家。目标是每关至少两种打法能赢，乱摆几乎守不住；第三关只有以摆迷宫为主的打法稳定能赢，其余各关都有两种以上。每关的总难度是 `hard`。
- 测试：`bun games/siege/test.mjs`，加 `rules`、`mouse`、`touch`、`mods` 或 `words` 只跑一部分。`words` 在电脑和两种手机大小上打开五种语言，查有没有放不下或没翻译的字，截图在 `dist/out/`。
- 文字都在 `words.ts`，按 `<html lang>` 选；页面里的 `data-t`、`data-label` 写的是它的键。手机上中文以外的语言，工具条和挑守卫页只显示图和价钱，名字在点开后显示。
- 更新官网：`bun build.mjs --siege` 后把 `dist/siege/siege.js` 复制到官网仓库的 `site/play/`；`games/siege/page.html` 有改动时同步 `templates/siege.html`（只有 `<head>`、`data-hall` 和脚本地址不同）；画面变了就 `bun games/siege/tools/film.mjs <官网仓库>/site/play` 重录卡片，需要 ffmpeg。
- 选关页放不下时，引擎的 `Fit` 给它加上 `data-tight`，九关变成三行小卡片，只留地图、名字和波数。加关卡或按钮后跑 `bun games/siege/test.mjs touch`，它会查横竖几种屏幕是不是都不用滚动。

## Mod

标题页点“Mod”，可以玩三个样例，也可以打开自己的 `.js` 或 `.json` 文件。打开过的留在列表里（最多 8 个，每个不超过 200 KB）。做法用引擎的 `syndroo/mods`，这款游戏只说明开放什么。

写一个 Mod 最快的办法：在列表里点样例旁边的 ↓ 存下来，改完再打开。三个样例在 `games/siege/mods/`：`signup.json` 加一关，`rush.json` 改数值，`streak.js` 写规则。

```json
{
  "api": 1, "id": "my-page", "version": "1.0.0", "name": "我的网页",
  "lives": 15,
  "animals": { "badger": { "cost": 40, "dmg": [20, 35, 60] } },
  "foes": { "popup": { "hp": 45, "speed": 0.9 } },
  "levels": {
    "my-page": {
      "name": "我的网页",
      "map": [">.........", "...c..o...", "...c......", "......ii..", ".........H"],
      "waves": [[{ "foe": "popup", "n": 10, "gap": 1 }], [{ "foe": "timer", "n": 8, "gap": 0.7, "wait": 2 }]]
    }
  }
}
```

- 文字可以只写一种，也可以写成 `{ "zh": "…", "en": "…" }`。
- `lives`：首页的生命，1 到 99，每一关都用它。
- `animals`、`foes`：编号和各个数字的意思见 `src/data.ts`，三个一组的是一、二、三级。没写的保持原样，还能用 `name`、`does` 改名字和说明。
- `levels`：最多 6 关，排在原来的九关前面。`map` 用字母画：`>` 入口（1 到 4 个，要在边上），`H` 首页，`o` 坑，`#` 挪不动的墙，`i` 图片，`c` 卡片，`b` 按钮。相同的字母挨在一起算一块，要分成两块就把其中一块写成大写。宽 8 到 26 格，高 5 到 14 格。`waves` 里 `n` 是几个，`gap` 是隔几秒一个，`wait` 是等几秒开始。还可以写 `about`、`tips`（每波一句提示）、`money`（开局字节，默认 300）和 `hard`（敌人血量的倍数，默认 1）。
- 规则写在 `.js` 里，用 `Siege.mod({ … })` 交出去，函数放在 `on` 里：`wave(game, n)` 开波，`clear(game, n)` 守住一波，`second(game)` 开波后每秒一次，`died(game, foe, fell)` 打掉一个，`leak(game, foe)` 漏掉一个。
- `game` 有 `wave`、`bytes`、`lives`、`foes`（场上几个），和 `give(字节)`、`heal(生命)`、`send(敌人, 几个)`、`hit(伤害)`、`say(一句话)`。`send` 只在开波后有用，`heal` 填负数也不会扣掉最后一点。
- 写错时，列表上方会说哪个文件、哪一行、哪一项不对（这部分是英文）。
- `bun games/siege/tools/mod.mjs <文件> [哪一关]` 检查一个 Mod，再让四种会思考的玩家打一遍，看难不难。它直接运行里面的代码，不隔离，只用在自己信得过的文件上。

给改这部分的人：

- 开了 Mod 以后，整个游戏和 Mod 一起在一个隔离的框里再跑一份，框里跑的就是 `siege.js` 自己（`build.mjs` 把它包进一个有名字的函数，页面取它的源码）。所以数值直接改，不影响外面的游戏。`src/mods.ts` 是开放什么和怎么改，列表和框在 `shared/mods/page.ts`，所有游戏共用。
- Mod 的成绩由外面的页面另外存在 `siege_mods_kept`，不进记分牌，不发字节币，因为 Mod 能把关卡改得很容易。和朋友联机时，排第一的人能选一个 `.json` 的 Mod 大家一起玩，加的关卡也能一起玩，见仓库 README“和朋友一起玩 Mod”。
- 改了开放的内容，旧的 Mod 不能用了，就把 `src/mods.ts` 里的 `api` 加一。
