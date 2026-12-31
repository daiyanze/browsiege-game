# browsiege-game

开发说明都在 [README.md](README.md)，动手前先读“开发”一节和要改的那款游戏的 `games/<代号>/README.md`。

- 所有游戏都要做手机、手柄、键盘适配，新游戏和新功能从一开始就三种一起做，提示写五种语言，三种都要有测试。做法见 README“手机、手柄、键盘”。
- 所有游戏都要能让电脑自动对打或自动通关，用来看平衡性和合理性，并接进 `bun run auto`，在自己的电脑上就能跑。改了数值、角色或规则，前后各跑一次比较。做法见 README“电脑自动对打”。
- 所有游戏都要能和同一个局域网里的朋友一起玩，新游戏从第一版就做 `src/online.ts` 和 `online.test.mjs`。做法见 README“多人联机”。
- 所有游戏都要能加 Mod，新游戏从第一版就做 `src/mods.ts` 和 `mods/` 里的两个样例。做法见 README“每款游戏都能加 Mod”。
- 一款游戏一个文件夹，游戏之间不互相引用，两款以上要用的放 `shared/`。目录和加新游戏的步骤见 README“目录”。
- 用 bun，不用 npm、npx 和 node：`bun install`、`bun build.mjs`、`bun games/<代号>/test.mjs`。打安装包用 `bun run package`。
