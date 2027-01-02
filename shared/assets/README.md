# 公共素材池

所有游戏的角色、物品和怪物都从这里取，一样东西只有一份来源。游戏自己的文件夹里不放角色图。

- **改角色：** 改 `shared/tools/heroes/` 里的画，跑 `bun run assets`，所有游戏都跟着变。只改一只可以跑 `bun run assets panda`。要有 Playwright，和装了 Pillow、numpy 的 Python。
- **游戏取图：** 在 `build.mjs` 里用 `shared/tools/pool.mjs`，写明要谁、要哪些姿势。`frame`、`each` 给一张张的图，`sheet` 给一整张（一行一只、一列一个姿势），`{ bare: true }` 是蜜獾不拿锤子。构建时自动拼好，一个点都不变，体积约为一张张放的五分之一。
- **测试：** `bun test/assets.mjs`。图和来源对不上，或者游戏自己又放了一份角色图，都不通过。
- `made.json` 记着每批图是从什么做出来的，由 `bun run assets` 写，不要手改。两边都改过合并时，重跑一次。
- 暂时例外：`folk.png`（“占线”“拆包”）的头还是旧画法，先不重做；“进网”“滚到底”的姿势还在它们自己的文件夹里。
- 只有一款游戏用的地图、场地、建筑留在那款游戏里，第二款要用时再搬进来。

这里的文件在构建时被读入，换素材不需要改代码：替换文件后运行 `bun build.mjs`。

## 主角 `player/`

- 斜俯视角：角色**站着**，朝下、右、左、上各有一套画面。支持两种格式：
  - 由 `<rect>` 像素块组成的 SVG（`viewBox` 的宽高就是像素数）。
  - PNG（8 位 RGB 或 RGBA，非隔行），一个 PNG 像素算一个精灵像素。
- 所有帧尺寸必须相同，颜色总数不超过 62 种。
- 左和右分开画，因为锤子上的 DEL 不能镜像。
- `sprite.json` 说明怎么用这些帧：

| 字段 | 含义 |
| --- | --- |
| `scale` | 一个精灵像素在屏幕上占多少 CSS 像素 |
| `anchor` | 两脚之间的落地点在图里的位置 `[x, y]`（精灵像素） |
| `radius` | 碰撞半径（CSS 像素） |
| `down` `right` `left` `up` | 每个朝向的帧文件名：`idle` 站立，`walk` 行走循环，`attack` 近战挥击 |

## 弹窗潮的角色 `heroes/`

每个角色一个文件夹，规则和主角一样，但不用画左边：没有 `left` 时，构建会把右边镜像过来。

现在这几个的帧是画出来的：形状在 `shared/tools/heroes/shapes.mjs` 、`more.mjs`、`rest.mjs`、`third.mjs` 和 `limbs.mjs`，改完运行 `bun run assets`。画完的 PNG 不要直接改，下次会被盖掉。加新角色还要在 `games/city/src/tide/data.ts` 的 `HEROES`、`games/city/src/tide/heroes.ts` 和五种语言里各加一条。

## 图标 `icons/`

`icon-16.png`、`icon-32.png`、`icon-48.png`、`icon-128.png`，会被复制成插件图标，也用在设置页顶部。
