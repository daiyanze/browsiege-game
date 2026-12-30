# 换装像素图

依次运行，会重写 `games/city/packs/` 里的四套换装和空白模板（会覆盖手改过的图）：

```bash
bun games/city/tools/skins/base.mjs <蜜獾 SVG 所在文件夹>   # 需要 front、side、back、swing 四张
python3 games/city/tools/skins/skins.py                      # 需要 Pillow 和 numpy
python3 games/city/tools/skins/mkpacks.py
```

`skins.py` 先核对裸装的 16 帧和 `shared/assets/player/` 完全一致，再给每个朝向的站姿穿衣服，最后统一做走路和挥锤动画。
