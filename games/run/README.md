# 滚到底（横版射击过关）

边跑边开火的横版过关，名字暂定。一关“键盘平原”加首领“卡纸打印机”，4 个角色，单人，中英法德葡五种语言，电脑用键盘、手机横屏用触屏。

- `bun build.mjs --run` 只生成 `dist/run/`（`index.html` 和 `run.js`），直接打开就能玩。
- `games/run/src/data.ts` 是全部数值，`level.ts` 是第一关：地面、道具、敌人、要清完才放行的两段、首领的位置。`sim.ts` 是规则，`bot.ts` 是代打，`art.ts` 是用矢量画的敌人、枪、车和背景，`render.ts`、`sound.ts`、`words.ts`、`main.ts` 是画面、声音、文字、页面和操作。
- 规则只读 `Input`，每步 1/60 秒，随机只来自种子，状态 `s` 是纯数据，能用 `Sim.from` 接着跑。画面宽度算在规则里（镜头不后退、战斗时锁住），由页面传给 `s.view`。
- 平台和弹丸在 `platforms.ts`、`shots.ts`（`moveBody`、`stepPlatforms`、`stepShots`、`sweep`），不依赖这款游戏的其他代码。有第二款游戏要用时再搬进引擎。
- 角色有 9 张不拿武器的侧面图，在 `games/run/assets/`，由 `games/run/tools/draw.mjs` 画；近身用原有的 `right-hit`。枪和手臂在 `render.ts` 的 `gun()` 里按瞄准方向画上去。
- 约定：敌人的子弹和危险都是红色，自己的是青色。敌人的子弹打在头的高度，蹲下能躲；同时瞄准的敌人数由 `LEVELS` 的 `aims` 限制。碰到敌人不掉血，挨打才掉。
- 只借鉴“边跑边打、救人、开车”的玩法：不用军队和战争题材、坦克外形、长胡子俘虏、字母武器箱，也不用别的游戏的武器名。
- 调难度：`bun games/run/tools/balance.mjs [局数]`，全由电脑打，不代表真人。加第三个参数 `v` 会列出每局在哪里受伤。
- 测试：`bun games/run/test.mjs`，加 `rules`、`keys`、`touch` 或 `words` 只跑一部分。
- 文字全在 `words.ts`，按 `<html lang>` 选。名字只写在那里的 `NAME`。按键写成 `[A]`，页面会换成键盘上真正印的字（法语键盘是 Q D Z S）。`<html data-hall="games.html">` 时菜单和结束页会出现“全部游戏”。
- 官网卡片的录像：`bun games/run/tools/film.mjs <目录> [语言]`，每种语言 8 秒加一张封面，要先 `--run`，要有 ffmpeg。

## Mod

标题页点“Mod”，可以玩样例，也可以打开自己的 `.js` 或 `.json` 文件。怎么写、怎么接见根目录 README 的“每款游戏都能加 Mod”。

- 样例在 `games/run/mods/`：`arsenal.json`（弹药管够：枪更猛，纸杯里全是火箭和激光，敌人也多一倍），`roulette.js`（换枪轮盘：每 12 秒换一把枪，每打掉 10 个送一颗炸弹）。
- 能改的数值：几条命、角色、枪、炸弹、怪、车、首领、每一关。每一项的范围写在 `src/mods.ts` 的 `KIND`，超出范围的文件会被退回，并说明哪里不对。
- 能写的规则：用 `Run.mod({ … })` 交出去，函数放在 `on` 里，有 `start`、`second`、`dead`、`hurt`、`got`。每个函数第一个参数是 `game`，能读什么、能做什么写在同一个文件的 `RULES`。
- 测试：`bun build.mjs --run && bun test/mods.mjs run`。
