# 手机 App（小样）

iOS 和安卓共用的外壳（Capacitor 9）。打开就是游戏大厅（`lobby/`），里面是 36 款游戏（不含要靠浏览器插件的开放世界），名单、颜色、文字在 `games.json`。全部打包在 App 里，没网也能玩。游戏代码和官网完全相同，不知道自己在 App 里。网页包和电脑程序的首页不是大厅，是 `web/index.html` 的列表（`src/shell.ts`、`src/home.ts`，`bun build.mjs --site`）。

- `bun build.mjs --app`（在仓库根目录跑）生成 `app/www/`。加游戏：名字、颜色、介绍写在 `games.json`（网页包和电脑程序的首页列表也用它，`cast` 是那里的三张图），顺序、分类和在大厅里要有的东西见 `lobby/README.md`。`way` 写 `landscape` 或 `portrait` 就锁住方向。`lobby/games.json` 里有、这里没有的游戏，场地对不上，打包会报错。开放世界的图和代码不会打进包，`bun app/test/home.mjs files` 会查。
- `src/hall.ts`：App 唯一的一页，由它启动大厅，一直开着，游戏在框里开。App 的事都在这里：震动、返回键（游戏中先暂停，再按回大厅，再按回标题，再按离开；不能暂停的先提醒一次）、切到后台暂停、按 `games.json` 锁横竖屏、存档、更新。刘海的边距也由它留给框。怎么暂停一款游戏在 `lobby/src/inside.ts`。
- 屏幕边缘（`MainActivity.java` 和 `tools/web.mjs`）：系统栏藏起来，从边缘滑出来后几秒自己收回，不然会一直占着上下两条；网页里的字不跟系统的字体大小变，不然排好的一屏放不下；框已经避开刘海，新的 WebView 却还会把刘海告诉框里的页面，所以打包时把游戏里的 `safe-area-inset` 都换成 0，免得避开两次。
- 附近房间的列表靠 `Near.java`、`Near.swift`，由 `src/lan.ts` 的 `nearHere()` 放到 `window.lobbyNear`。没有它们的旧外壳照常只用房间码，同一份网页两边都能跑，所以加它们时 `shell` 没有加一。iOS 的服务名要写在 `Info.plist` 的 `NSBonjourServices` 里，安卓 17 起要问本地网络权限。
- `src/lan.ts`、安卓的 `Lan.java`、iOS 的 `Lan.swift`：网页做不到的局域网连线，由 `hall.ts` 放到 `window.lobbyWires`，大厅见到它才显示“多人”。要靠新安装包，热更新送不到。做法见根目录 README“多人联机”。
- `src/frame.ts`：框里每款游戏的第一个脚本，把震动和手柄接到外面那一页。
- `src/saves.ts`：存档仍写 localStorage，同时抄一份到系统存储，网页存储被系统清掉时启动时补回来。
- `src/pads.ts` 和安卓的 `Pads.java`：安卓上由 App 自己读手柄，再按网页的标准顺序交给游戏。App 里的浏览器不可靠，不认识的手柄收不到或标成“不确定”，游戏会忽略。任何手柄都行，掌机自带的也行，不用按型号写。
- `app.json`：版本号、外壳号 `shell`、更新地址。

## 热更新

启动时读更新地址上的 `latest.json`。外壳号相同、版本更高才下载，下次冷启动时换上，不打断正在玩的一局。`src/update.ts` 是全部逻辑，签名核对和退回由 `@capgo/capacitor-updater` 做：新版本 10 秒内没有把大厅的标题画面跑起来就退回上一版（不等 3D，慢手机来得及），并且不再下载那一版。插件自带的统计和它们的云服务都关了。

发一个更新：

1. 改 `app.json` 的 `version`，跑 `bun build.mjs --app`。
2. `cd app && bun tools/pack.mjs www <输出文件夹> <版本号> <私钥>`，得到 `latest.json` 和 `<版本号>.bin`。
3. 把两个文件放到官网的 `site/app/`。先放 `.bin`，再放 `latest.json`。

什么能热更新：游戏里的一切网页内容。改了原生部分（插件、权限、图标、Capacitor 版本）要发商店新版本，并把 `shell` 加一，旧外壳就不会拿到配不上的内容。全新的游戏也走商店，理由见方案文档。

私钥不能进仓库：拿到它就能给所有手机换代码。`keys/update-public.pem` 是正式的公钥（0.19.0 起；0.1.0 小样用的是另一对），私钥由 Grant 保管。公钥编在 App 里，换了之后旧 App 收不到更新。

## 构建和测试

`bun app/test/home.mjs`（先 `bun build.mjs --app`）在手机尺寸的浏览器里查：包里没有别的游戏，五种语言的标题放得下，触屏、手柄、键盘都能进大厅开游戏，画不了 3D 时有列表，旧版的语言和成绩还在，每款能开、按返回先暂停再离开。可以分开同时跑：`files`、`title`、`hands`、`games 0 10`、`games 10 20`、`games 20 29`。改了 `app/` 或加了游戏先跑它，再上模拟器。

模拟器用 `-gpu lavapipe` 画图，不用默认的 `swiftshader_indirect`：后者在台球开局时 8 次有 5 次自己崩溃（SIGSEGV），同一个包换 lavapipe 和 swangle_indirect 各 8 次都正常。它慢一半，所以测试的帧数更低。测试失败时 `test/android.sh` 会打印内存和崩溃记录。

`.github/workflows/app.yml` 构建并测试，只在 `app/` 或它自己变动时跑；只改了游戏代码时，要测就在 Actions 页手动启动（手动启动也会跑 iOS）。iOS 要用云端 Mac，贵很多，提交说明里带 `[ios]` 才跑。`test/build.sh` 做一个会自测的版本和五个更新（好的、起不来的、被改过的、别人签名的、给别的外壳的），`test/app.mjs` 在模拟器上从头走一遍。

`android/sample.keystore` 是公开密码的测试签名，只为了新小样能覆盖安装旧小样。

正式版用另一个签名，由发布流程（仓库根目录 README 的“发布”）从 Secret `ANDROID_SIGNING` 里取，内容是一行 `密码:base64 的 p12`。`keys/android-cert.sha256` 是它的指纹，签错了会停下来不发布。这个签名丢了就没有第二个：已经装了的人再也收不到新版，只能卸载重装。没有这个 Secret 时，PR 上的 APK 用测试签名。
