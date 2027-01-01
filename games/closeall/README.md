# 全部关闭（横版过关，独立小游戏）

带两个电脑队友，在一张网页上从左打到右，关掉所有弹窗和首领“强制重启”。名字是暂用的，没查过重名和商标。

```
bun build.mjs --closeall          # 写到 dist/closeall/，直接用浏览器打开 index.html
bun games/closeall/test.mjs             # 规则、键盘、手机触屏、五种语言；加 rules、keys、touch 或 words 只跑一部分
bun games/closeall/tools/balance.mjs 6 0.6 1   # 电脑代打：每个角色几局、玩家水平 0 到 1、难度 0 到 2
```

- `games/closeall/src/data.ts` 是角色、怪物、首领、难度的数字，和每一段出什么怪（`STRETCHES`）。
- 每个角色的招式互不相同：`kits.ts` 写时间、范围、伤害（`chain` 地面一套，`lift` 挑空，`air` 空中，`dive` 砸下，`rush` 跑打，`OWN` 是钻地、抱摔这类特殊的），`looks.ts` 写每招用哪几张图和什么光。加角色两边都要写，不要共用别人的招。
- 连招靠 `sim.ts` 的 `swing()`：打中以后下一招马上能接（`open`），没打中要等收招；定格时按的键不会过期。普通招能接绝活，绝活能接别的绝活。每次浮空里，砸地弹起、撞边弹回各一次，挑空第二次变低，受击越多落得越快，所以没有无限连，`games/closeall/test.mjs rules` 会查。
- 攒气和超频：能量三格（`ENERGY`），打中、挨打会涨，按住“打”站着攒（`charge`）。两格换一次超频（`BOOST`，7 秒）：出手快四分之一，绝活变成 EX（数字在 `kits.ts` 的 `EX`），花的是时间不是能量；空手开会震开身边的怪，连招中途开会把怪定住，能接着打。超频时再按一次，把剩下的时间一次放完（`LOAD`，每个角色一种，`sim.ts` 的 `load()`、`render.ts` 的 `great()`），剩得越多越疼。`State.hush` 是全场定格的那几帧，期间按的键仍然算数。
- 侧闪（`SLIP`）：站着或上下走时按跳。刚好躲开会让怪变慢，下一击穿过一整排（`SLASH`）。左右跑时按跳还是跳。
- `sim.ts` 是规则，`foes.ts` 是怪物和首领，`bots.ts` 是队友。坐标是 x 左右、y 远近（越大越靠近镜头）、z 离地高度。状态是纯数据，存下来再读，结果完全一样。角色只通过 `Input` 行动，以后接联机不用改规则。
- `moves.ts` 认搓招（下前、下上、下下）和判断打没打到。`render.ts` 画场景和角色，`foe-art.ts` 画怪物，不依赖规则，别的游戏也能用。
- 主循环、按键、触屏、声音、存档、特效、角色图、镜头的震动和平滑都用 `shared/engine/`。引擎还没有的留在游戏里：`pad.ts`（提前按、连按两下跑、方向记录）、`ground.ts`（有纵深的距离、互相推开、影子）、`view.ts`（锁住一段的镜头）。
- 被打、倒地这些图用 `bun shared/tools/heroes/draw.mjs /tmp/o --moves` 画，每个角色六张，“滚到底”也用。出招的图更大（104×88），姿势写在 `shared/tools/heroes/fight.mjs`，用 `HERO=fox bun shared/tools/heroes/draw.mjs /tmp/o --fight` 画，`/tmp/o/fight.png` 是总览。加角色时先画这两种，再在 `data.ts`、`kits.ts`、`looks.ts`、`words.ts` 各加一条。
- 文字都在 `words.ts`，按 `<html lang>` 选；页面里的 `data-t`、`data-label`、`data-lines` 写的是它的键，方括号里的是按键。游戏名只写在最上面的 `NAME`。按键按位置认，所以法语说明写的是法语键盘上的字母（Z Q S D、A）。
- 官网页面从 `games/closeall/page.html` 生成：`<html data-hall="games.html">` 时出现“全部游戏”链接。卡片录像用 `bun games/closeall/tools/film.mjs <文件夹>` 重录，需要 ffmpeg。
- 画面是夜里的深色网页。`night.ts` 画背景：天空、远处的窗口、发光的卡片和地面倒影，发光和模糊只画一次存成图片（Safari 的画布不能模糊），下一段的图在这一段打的时候每帧备一张。`light.ts` 画弧光、火花、裂纹和集中线。队友的光效调淡，出招提示画在光效上面。连续两秒低于每秒 42 帧就不画远处窗口和倒影。系统设了减少动态效果时不震动、不推近，闪白很淡。
- 还没做：只有一关、4 个角色。真手机、Safari 和真人难度没测，译文没请母语者校对。

## Mod

标题页点“Mod”，可以玩样例，也可以打开自己的 `.js` 或 `.json` 文件。怎么写、怎么接见根目录 README 的“每款游戏都能加 Mod”。

- 样例在 `games/closeall/mods/`：`shift.json`（加班夜：只有三段路，人更多，咖啡更管用，能重来 5 次），`snacks.js`（边打边吃：每关掉 5 个回一点血和能量，过一段送一杯咖啡）。
- 能改的数值：角色手感、几次机会、咖啡和卡顿、关卡里的平台和怪。每一项的范围写在 `src/mods.ts` 的 `KIND`，超出范围的文件会被退回，并说明哪里不对。
- 能写的规则：用 `CloseAll.mod({ … })` 交出去，函数放在 `on` 里，有 `start`、`second`、`gone`、`cleared`、`hit`。每个函数第一个参数是 `game`，能读什么、能做什么写在同一个文件的 `RULES`。
- 测试：`bun build.mjs --closeall && bun test/mods.mjs closeall`。
