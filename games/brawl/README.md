# 打下线（6 对 6 横版混战）

把对手打飞出窗口的平台格斗，名字暂定。每队 6 个角色、共用 20 条命，4 分钟；你操作一个，其余 11 个是电脑。目前 12 个角色、一张地图、五种语言，电脑用键盘、手机用触屏。中文以外都叫 Knocked Offline。

- `bun build.mjs --brawl` 只生成 `dist/brawl/`（`index.html` 和 `brawl.js`），直接打开就能玩。
- `games/brawl/src/data.ts` 是全部数值：平台、体型、普通攻击、绝活、回场。`sim.ts` 是规则，`bots.ts` 是电脑玩家，`render.ts`、`sound.ts`、`words.ts`、`main.ts` 是画面、声音、文字、页面和操作。
- 规则和画面分开，为以后联机准备：所有人（包括电脑）只通过 `Input` 行动，`sim.step(inputs)` 每次走 1/60 秒，随机只来自种子，状态 `s` 是纯数据，存成文本再用 `Sim.from` 读回后结果完全一样。
- 角色只用现有的四张侧面图（站立、两步走路、攻击），其他姿势在 `render.ts` 的 `fighter()` 里用压扁、拉长、旋转得到。
- 一次离地最多跳两次，落地才恢复；空中挨打或放绝活都不会多给一次。
- 只借鉴“打飞出界”的玩法，画面用网页自己的东西：盾是会裂开的窗口，晕眩是转圈的加载，出界是一串关掉的窗口。别改回圆形气泡盾、头顶绕星星、出界光柱。
- 普通攻击全员共用一套，按轻、中、重三档体型调快慢、伤害和推力。每个角色有一个绝活，回场分飞、钩、冲三类。
- 加角色：`data.ts` 的 `HEROES`、`STATS`、`TRICKS`，`sim.ts` 的 `trick()`，`bots.ts` 的 `WORTH`，`words.ts` 每种语言的 `heroes`；有新道具画面时再加 `render.ts` 的 `tool()`。现在一局正好用满 12 个角色。
- 调平衡：`bun games/brawl/tools/balance.mjs [局数] [蓝队水平] [橙队水平] [你的水平，-1 是站着不动]`，全由电脑打，不代表真人。三档难度在 `main.ts` 的 `LEVELS`。
- 主循环、按键、触屏、声音、存档、镜头、粒子和角色图都用 `shared/engine/`。改引擎后用 `tools/same/` 对照新旧两版，做法见引擎的 README。
- 手机：摇杆和四个按键是引擎的 `Thumbs`，推多远算什么在 `main.ts` 的 `readThumbs()`。`render.ts` 的 `phone` 打开后镜头拉近、跟着玩家走，百分比画在头顶，屏幕外的对手用边上的小箭头表示；竖屏底部留 `THUMBS` 像素给手指。掉到擂台外且两次跳都用完后，“跳”变成“回场”；在擂台上方按第三下没有反应。碰屏幕切到触屏，按键盘切回来。
- 测试：`bun games/brawl/test.mjs`，加 `rules`、`keys`、`touch` 或 `words` 只跑一部分。`touch` 用真的多指触摸模拟四种手机。`words` 把五种语言在六种屏幕上各走一遍，查漏译、溢出和“返回列表”，截图在 `dist/out/brawl-*.jpg`。
- 文字都在 `words.ts`，五种语言，按 `<html lang>` 选，游戏名只写在开头的 `NAME`。网页里用 `data-t` 引用。方括号里的是按键，W、A、S、D 会按玩家的键盘换成实际印的字母（法语键盘是 Z、Q、S、D）。圆按钮上的字太长会自动缩小。
- 官网：`<html data-hall="games.html">` 时，开始、暂停、结束三处出现“全部游戏”，标题也由官网自己写。官网卡片的录像用 `bun games/brawl/tools/film.mjs <文件夹> [语言]` 重录，镜头在它的 `SHOTS`。
- 触摸监听装在 `document.body` 上，不要改回 `window`：iPhone 的 Safari 不把触摸送进只有 `window` 监听的 iframe。

# 打下线（6 对 6 横版混战，小样）

把对手打飞出窗口的平台格斗，名字暂定。每队 6 个角色、共用 20 条命，4 分钟；你操作一个，其余 11 个是电脑。目前 12 个角色、一张地图，只有中文，电脑用键盘、手机用触屏，没有上官网。

- `bun build.mjs --brawl` 只生成 `dist/brawl/`（`index.html` 和 `brawl.js`），直接打开就能玩。
- `games/brawl/src/data.ts` 是全部数值：平台、体型、普通攻击、绝活、回场。`sim.ts` 是规则，`bots.ts` 是电脑玩家，`render.ts`、`sound.ts`、`words.ts`、`main.ts` 是画面、声音、文字、页面和操作。
- 规则和画面分开，为以后联机准备：所有人（包括电脑）只通过 `Input` 行动，`sim.step(inputs)` 每次走 1/60 秒，随机只来自种子，状态 `s` 是纯数据，存成文本再用 `Sim.from` 读回后结果完全一样。
- 角色只用现有的四张侧面图（站立、两步走路、攻击），其他姿势在 `render.ts` 的 `fighter()` 里用压扁、拉长、旋转得到。
- 一次离地最多跳两次，落地才恢复；空中挨打或放绝活都不会多给一次。
- 只借鉴“打飞出界”的玩法，画面用网页自己的东西：盾是会裂开的窗口，晕眩是转圈的加载，出界是一串关掉的窗口。别改回圆形气泡盾、头顶绕星星、出界光柱。
- 普通攻击全员共用一套，按轻、中、重三档体型调快慢、伤害和推力。每个角色有一个绝活，回场分飞、钩、冲三类。
- 加角色：`data.ts` 的 `HEROES`、`STATS`、`TRICKS`，`sim.ts` 的 `trick()`，`bots.ts` 的 `WORTH`，`words.ts` 的 `HERO`；有新道具画面时再加 `render.ts` 的 `tool()`。现在一局正好用满 12 个角色。
- 调平衡：`bun games/brawl/tools/balance.mjs [局数] [蓝队水平] [橙队水平] [你的水平，-1 是站着不动]`，全由电脑打，不代表真人。三档难度在 `main.ts` 的 `LEVELS`。
- 主循环、按键、触屏、声音、存档、镜头、粒子和角色图都用 `shared/engine/`。改引擎后用 `tools/same/` 对照新旧两版，做法见引擎的 README。
- 手机：摇杆和四个按键是引擎的 `Thumbs`，推多远算什么在 `main.ts` 的 `readThumbs()`。`render.ts` 的 `phone` 打开后镜头拉近、跟着玩家走，百分比画在头顶，屏幕外的对手用边上的小箭头表示；竖屏底部留 `THUMBS` 像素给手指。掉到擂台外且两次跳都用完后，“跳”变成“回场”；在擂台上方按第三下没有反应。碰屏幕切到触屏，按键盘切回来。
- 测试：`bun games/brawl/test.mjs`，加 `rules`、`keys` 或 `touch` 只跑一部分。`touch` 用真的多指触摸模拟四种手机。
