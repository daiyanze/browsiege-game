# browsiege-game

开发说明都在 [README.md](README.md)，动手前先读“开发”一节和要改的那款游戏。

- 所有游戏都要做手机、手柄、键盘适配，新游戏和新功能从一开始就三种一起做，提示写五种语言，三种都要有测试。做法见 README“手机、手柄、键盘”。
- 所有游戏都要能让电脑自动对打或自动通关，用来看平衡性和合理性，并接进 `bun run auto`，在自己的电脑上就能跑。改了数值、角色或规则，前后各跑一次比较。做法见 README“电脑自动对打”。
- 用 bun，不用 npm、npx 和 node：`bun install`、`bun build.mjs`、`bun test/<名字>.mjs`。打安装包用 `bun run package`。
