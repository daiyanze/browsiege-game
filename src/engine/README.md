# 自研引擎

我们所有的游戏都建在它上面。引擎管主循环、操作、声音、存档、镜头、粒子、角色图和网页地图；规则、数值、电脑玩家和每款游戏自己的画法由游戏写。

- 这个文件夹不能引用外面的任何文件，游戏之间也不能互相引用，`test/engine.mjs` 会检查（还没搬完的游戏列在里面）。从外面用时，从 `index.ts` 引入。
- 至少两款游戏真的要用的东西才放进来。每个文件只做一件事。

## 通用部分

| 部分 | 做什么 |
|---|---|
| `Loop` | 主循环。`steps` 按固定步长走规则，`between` 给画面补间；不要固定步长的游戏直接用 `dt` |
| `Keys` | 按键映射成动作，每步读一次，两帧之间按下又松开的也算。用在我们自己的页面上 |
| `Thumbs` | 触屏：左手摇杆落在哪就从哪开始，右手多个按钮，能从一个滑到另一个 |
| `Synth` | 一张声音表，现场合成，不用下载 |
| `kept`、`keep` | 存档，读不到或坏了就当没有。键名一旦用了就不能改 |
| `Rng`、`hashStr` | 带种子的随机数 |
| `Camera`、`fillWindow` | 平滑跟随、不出边界、震动（系统设了减少动态效果就不震） |
| `Bits` | 粒子、光圈、飘字，数量有上限；游戏能加自己的种类 |
| `Figures` | 像素角色图：描边、整体变色、按姿势压扁拉长旋转，做过的图会留着 |
| `words` | 在画布上写带描边的字 |
| `GroundView` | 高处斜看一块平地的镜头，用普通 2D 画布就能画：`at` 算出某点在屏幕哪里、一个单位有多少像素，`back` 从屏幕点找回地面点，`order` 按远近排序。x 向右，y 向镜头，z 向上 |
| `stepBall`、`toss`、`foresee` 等 | 有高度的球：飞、拐弯、弹、滚，碰杆、板和圆环。`toss` 算出几秒后正好到某点的速度，`rollFor` 算地滚球，`foresee` 预先看球会到哪 |
| `Grid` | 一格一格的地面，每格有高度：站得住吗、推出墙外、子弹飞多远、看不看得见、怎么走。格子随时能改，路会自己重算，算完之前沿用旧的，`work(格数)` 每步只算一部分，两台机器结果一样 |

```ts
const loop = new Loop((dt) => {
  loop.steps(dt, () => { sim.step(read()); });   // 规则，每秒 60 步
  draw(loop.between, dt);                         // 画面，在两步之间补间
});
loop.start();
```

规则的约定：只读输入，不看时钟和画面，不用 `Math.random`，状态是纯数据。这样一局能存、能重放、以后能联机。按住多久由规则按步数数，输入只给“按着没有”。

坐标：没有纵深的游戏 x 向右、y 向下。有纵深的平地游戏 x 向右、y 向镜头（越大越近）、z 向上。

完整的例子见 `src/brawl/main.ts`。

### 搬一款旧游戏

1. 留一份旧版的构建。
2. 只换外围，不动规则和数值。
3. 在 `tools/same/<游戏>.mjs` 写几段操作，跑 `node tools/same/run.mjs <游戏> <旧构建> <新构建>`。两版用同样的时钟、随机数和操作，逐步比状态，每 15 帧逐像素比画面，再比声音、存档、页面文字和每帧用时（最多慢 5%）。

## 有纵深的世界（3D）

从 `src/engine/solid` 单独引入，2D 游戏不会带上它。里面用 three.js 0.188.0（MIT 许可，打包时保留声明），只有这个文件夹能引用它，接口里也不出现它的任何东西，以后能换掉。它只管画，不管规则。浏览器建不出 WebGL 时 `new Stage` 会抛错，游戏要接住并显示一句话。x 向右，z 向镜头，y 向上。

| 部分 | 做什么 |
|---|---|
| `Stage` | 场景、光、雾和镜头。`look` 是某人的眼睛，`lookDown` 是高处斜看、没有透视，随时能换；`under` 从屏幕点找回地面点；`ease` 画得慢时自动降清晰度 |
| `Atlas` | 把很多小图拼在一张大图上，用到它的东西一次画完 |
| `Shapes` | 不动的东西：方块和面，贴图或纯色，焊成一整块画。只有它投影子，阴影只在它变了以后重算 |
| `Blocks` | 一大群会动的纯色方块：碎屑、弹道、烟、旗杆 |
| `Cards` | 一大群平面图：站着的人和旗，躺在地上的圈，永远朝镜头的标志。每张能透明、翻转、倾倒、发白 |
| `Reliefs` | 像素图逐格加厚成立体，例如武器。同一种一次画完；`hold` 是第一人称手里拿的 |
| `Sheet` | 铺在地上的一张大图，例如地面，或者每帧重画的明暗 |

`Blocks`、`Cards`、`Reliefs` 每帧都是先 `begin`，每个东西 `put` 一次，最后 `end`。同一种东西不管多少个都只画一次，所以别为每个人单独建。完整的例子见 `src/busyline/view.ts`。

## 把网页变成地图

把任意网页变成一张能碰撞、能打坏、还能完全复原的地图。

| 部分 | 做什么 |
|---|---|
| `PageMap` | 分片扫描网页，把元素变成方块；查附近的方块、推开碰撞、判断视线、找空位；页面变了会重扫 |
| `PageFx` | 对网页的全部改动：打碎元素、敲掉单词、抖动。`rollback` 退回到 `mark` 那一刻，`restore` 全部复原 |
| `Walls` | 斜俯视角用：给元素画出立体的墙，颜色取自元素本身。侧视的游戏不需要 |
| `Input` | 键盘、鼠标、触屏摇杆。游戏期间网页收不到这些操作 |

### 最小用法

```ts
import { Input, PageFx, PageMap, type PageBlock } from '../engine';

const map = new PageMap<PageBlock>({ hp: () => 10, wall: () => 0, dress: (b) => b }, 'mygame');
const fx = new PageFx('mygame');
const input = new Input();
fx.init();
input.attach();
map.observe();
map.startScan();

// 每一帧
if (map.scanning) map.scanStep(4);      // 最多用 4 毫秒
map.resolve(player, 9);                 // 把半径 9 的圆推出方块
input.endFrame();

// 打碎一个方块
map.kill(block);
fx.destroy(block);

// 退出
input.detach();
map.dispose();
fx.restore();
```

每隔零点几秒还要调用 `map.refreshVisible(...)` 和 `map.maybeRescan(performance.now())`，地图才会跟上网页的变化。完整的例子见 `src/samples/hop/main.ts`。

### 游戏自己决定什么

- 引擎只说元素是什么（`role`）：`picture`、`button`、`field`、`heading`、`ad`、`link`、`panel`。
- `PageRules` 决定它在游戏里多耐打（`hp`）、多高（`wall`），`dress` 给方块加上游戏自己的字段，也能改 `solid` 和 `flat`。城市的规则在 `src/game/world.ts`。
- `WallStyle` 改墙的颜色、加装饰。城市的窗户和霓虹在 `src/game/facade.ts`。
- 名字（上面的 `mygame`）用来区分同一张网页上的不同游戏。游戏加进网页的元素要带上 `data-<名字>`，这样不会被当成地图。

### 要注意的

- 坐标都是网页坐标，滚动网页就是移动镜头。
- `panel` 里面还有别的方块，打碎它会把里面的内容一起藏起来。`panel` 和 `link` 默认 `solid: false`。
- 只认整个窗口滚动的网页；浮在屏幕上的固定栏不算地图；读不到别的网站的内嵌页面。
