# 照片分包

生成器调用 `require('./game/src/photo-path').photoPath(id)` 即可得到分包名和相对 `game/` 的 JPEG 路径。照片编号永久对应同一幅作品，旧存档会用编号恢复画册。

首关的 `photo-13`、`photo-25`、`photo-37` 与第 21、23、24 关首次使用的 `photo-10`、`photo-11`、`photo-12` 对调目录。首关四张照片都在主包，无需下载相册分包。每个文件名仍为 `photo-编号.jpg`。

| 照片编号 | 运行时目录 | 所在包 |
| --- | --- | --- |
| 01–09、13、25、37 | `assets/photos/` | 主包 |
| 10、14–24 | `packs/album-02/` | `album-02` |
| 11、26–36 | `packs/album-03/` | `album-03` |
| 12、38–48 | `packs/album-04/` | `album-04` |
| 49–108，每 12 张一包 | `packs/album-05/` 至 `packs/album-09/` | `album-05` 至 `album-09` |
| 109–120 · 萌宠乐园 | `packs/album-10/` | `album-10` |
| 121–132 · 甜蜜烘焙 | `packs/album-11/` | `album-11` |
| 133–144 · 蔚蓝水族 | `packs/album-12/` | `album-12` |
| 145–156 · 东方雅趣 | `packs/album-13/` | `album-13` |
| 157–168 · 童话旅途 | `packs/album-14/` | `album-14` |

本次扩充的 60 张照片由生图模型逐张生成，游戏使用 512 × 768 的 JPEG。主线 v4 的前十关保留教学用图。新开局从第 11 关起轮换新增题材，第 35 关可见齐 60 张新图，第 40 关可见齐全部 168 张。已有半局按存档中的照片编号恢复，棋面和三星预算保持不变。

每十二张照片一包。将新原画导出为 2:3 的 JPEG，按上表写入目录，并在照片目录表及对应关卡中使用同一个 ID。运行 `npm run build` 将根据实际照片目录更新 `game/game.json` 的普通分包声明，写入目录入口 `game.js`，再将 JPEG 按原路径复制到 `artifacts/web/packs/`。微信开发者工具继续导入项目根目录。

场景使用 `app.assets.loadAll(本次可见照片ID)`。微信端先下载对应分包，再解码所需图片。下载失败后再次调用即可重试。网页直接请求相同路径。全尺寸照片的内存缓存保留最近访问的 24 张；相册滚动、切换关卡及返回旧局时按画面所需编号重新请求。

微信官方当前规定主包上限 4M、所有包合计上限 30M。这里使用普通分包，由 `wx.loadSubpackage` 的成功回调确认内容可读。平台以开发者工具的打包结果核算大小。[微信小游戏分包指南](https://developers.weixin.qq.com/minigame/dev/guide/base-ability/subPackage/useSubPackage.html) [加载分包接口](https://developers.weixin.qq.com/minigame/dev/api/base/subpackage/wx.loadSubpackage.html)
