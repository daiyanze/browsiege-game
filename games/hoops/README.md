# 弹窗篮球（半场 3 对 3）

街头篮球，名字暂定。你操作一名球员，两名队友和三名对手由电脑打；5 分钟一局，20 秒进攻时限，平局加时 1 分钟。目前 10 个角色（五个位置各两个）、一块球场，五种语言，电脑用键盘、手机用触屏。外文名是 Popup Hoops，只写在 `words.ts` 的 `NAME`。

- 和朋友分两队对打时，每个人在准备面板上自己选队，见根目录 README“多人联机”。
- `bun build.mjs --hoops` 只生成 `dist/hoops/`（`index.html` 和 `hoops.js`），直接打开就能玩。
- `games/hoops/src/data.ts` 是全部数值：球场、角色能力、各位置能做什么、动作快慢。`sim.ts` 是规则，`bots.ts` 是电脑玩家，`render.ts`、`sound.ts`、`words.ts`、`main.ts` 是画面、声音、文字、页面和操作。
- 规则和画面分开：所有人（包括电脑）只通过 `Input` 行动，随机只来自种子，存成文本再用 `Sim.from` 读回后结果一样。
- 命中看能力、距离和干扰，没有松手时机条。出手时先定进不进；不中的球会先预演落点，保证不会自己弹进去，所以显示的命中率是真的（测试里有对照）。
- 换球权后要先把球带出三分线才能投；收球后不能再运；没有犯规。
- 身体图是空手的，在 `games/hoops/assets/`，用 `bun games/hoops/tools/draw.mjs` 生成；手臂和球由 `render.ts` 的 `player()` 画，所以一套身体能做所有动作。
- 只借鉴街头篮球的玩法，人物、动作名、球场和声音都用自己的。
- 蓝队是自己人，红队是对手，球场不要用这两种颜色。
- 调平衡：`bun games/hoops/tools/balance.mjs [局数] [蓝队水平] [红队水平] [角色]`，全由电脑打，不代表真人。三档难度在 `main.ts` 的 `LEVELS`。
- 文字全在 `words.ts`，按 `<html lang>` 选；加文字要五种语言一起补，类型检查会查漏。`<html data-hall="games.html">` 写了列表页地址，菜单、暂停和结束页就有“返回列表”。
- 官网卡片的录像：`bun games/hoops/tools/film.mjs <文件夹> [语言]`，先要 `--hoops` 构建。
- 测试：`bun games/hoops/test.mjs`，加 `rules`、`keys`、`touch` 或 `words` 只跑一部分，后三个先要 `--hoops` 构建。

## Mod

标题页点“Mod”，可以玩样例，也可以打开自己的 `.js` 或 `.json` 文件。怎么写、怎么接见根目录 README 的“每款游戏都能加 Mod”。

- 样例在 `games/hoops/mods/`：`freeze.js`（定住：抢断定身），`moon.json`（月球球场：跳得更高，谁都能扣篮，一局 3 分钟）。
- 能改的数值：时间、快慢、重力、上篮、每个角色、突破和抢断。每一项的范围写在 `src/mods.ts` 的 `KIND`，超出范围的文件会被退回，并说明哪里不对。
- 能写的规则：用 `Hoops.mod({ … })` 交出去，函数放在 `on` 里，有 `start`、`second`、`shot`、`score`、`steal`、`block`、`rebound`。每个函数第一个参数是 `game`，能读什么、能做什么写在同一个文件的 `RULES`。
- 测试：`bun build.mjs --hoops && bun test/mods.mjs hoops`。
