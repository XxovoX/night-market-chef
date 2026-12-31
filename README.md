# 真香幸存者

2D 俯视角夜市美食幸存者小游戏，三端同源发布：

- **微信小游戏**：`wx/` 原生 Canvas 2D 客户端 + `build-wx.mjs` 打包（无引擎黑盒、包体小，复用 `assets/scripts` 纯 TS 引擎、数据与 `polish.ts` 音效合成）。
- **抖音小游戏**与微信共用战斗和界面，分别打包。
- **小红书小工具（纯离线 Web-Mobile）**：`web.ts` 装配 DOM/CSS 界面，`build.mjs` 打包为离线 zip。

世界观与文旅设定见 [`WORLDVIEW.md`](./WORLDVIEW.md)，项目模块骨架与改法导航见 [`AGENTS.md`](./AGENTS.md)。

通关杭州后，点首页「换城」去武汉江汉路。通关武汉可去成都锦里戏台。三城分别解锁难度，切换后从普通档开始。武汉普通、进阶、地狱通关额外奖励 40、60、80 金币。每天在武汉累计喂饱 500 人另得 80 金币，不影响原有三单送券。

成都有串串香、钟水饺、冒菜和三大炮。靠近红锅添锅气，去茶座回耐心，两处共用 25 秒等待时间。变脸班主出红脸要跑出圈，出青脸要进圈。三档通关另奖 60、80、100 金币。

- 胜利小票可选「无尽模式」，沿用本局菜单，每轮出一道二选一。每过一轮就记录本机同城同档最佳，常规局奖励保留，无尽不计金币、委托、赛季和排行榜。
- 首页点「赛季委托」或「赛季领礼」。每 28 天轮换一次活动，按本机营业日结算。完成任意三项共得 360 金币和当季小票章，换季只重置活动进度和印章。

## 本地试玩与构建

```bash
npm test           # 类型检查 + 玩法/平衡单测 + 全部工程与 UI/UX 守卫
npm run build      # 生成纯离线包 dist/index.html、dist/app.js 与 dist/night-market-chef-web-mobile.zip
npm run build:wx   # 生成微信小游戏工程 dist-wx/ 与浏览器同构预览 dist-wx-preview/
npm run build:tt   # 生成抖音小游戏工程 dist-tt/ 与浏览器同构预览 dist-tt-preview/
npm run preview:wx # Playwright 在 390×844 手机视口逐屏截图验收（输出到 .workbuddy/wx-shots/）
```

- Web 预览：`cd dist && python3 -m http.server 4173`，浏览器打开 `http://127.0.0.1:4173/`。
- 微信端同构预览：`cd dist-wx-preview && python3 -m http.server 4174`，浏览器打开 `http://127.0.0.1:4174/`（与微信端跑同一份打包逻辑，仅环境适配层走浏览器分支）。

## 三端发布

- **小红书小工具**：直接上传 `dist/night-market-chef-web-mobile.zip`（零外部网络依赖，全相对路径）。
- **微信小游戏**：
  1. 在 [微信公众平台](https://mp.weixin.qq.com/) 注册“小程序”，服务类目选择“游戏 → 小游戏”，完成主体认证、小程序备案与平台要求的软著/版号材料，取得小游戏 AppID。
  2. 用真实 AppID 重新构建：`WX_APPID=你的AppID npm run build:wx`（未指定时先读取本机 local/wx-appid，若不存在则使用开发者工具游客测试号 `wx6ac3f5090a6b99c5`）。
  3. 打开微信开发者工具 → 导入项目 → 选择 `dist-wx` 目录；真机预览/调试无误后点击“上传”。
  4. 在公众平台配置隐私保护指引、适龄提示（8+）、小游戏类目与自审信息，提交审核并发布。
  5. 广告位：构建时通过 `WX_AD_REVIVE`、`WX_AD_REROLL`、`WX_AD_DOUBLE_COINS` 分别传入续摊、刷新和金币翻倍的激励视频广告位编号。未配置的入口隐藏，仅收到完整播放回调才发放奖励。
  6. 销冠榜包含「全服排行」与「微信好友」两个页签：全服排行由 `cloudfunctions/chefRank` 云函数提供前 100 名与个人排名（构建时优先读 `WX_CLOUD_ENV`，再读本机 `local/wx-cloud-env`）；好友榜在开放数据域内绘制昵称与头像，首次查看需同意隐私指引并授权好友信息，拒绝后仍可玩游戏。
- **抖音小游戏**：
  1. 在 [抖音开放平台](https://developer.open-douyin.com/) 注册个人/企业开发者并创建小游戏，获取 `TT_APPID`（可写入本机 `local/tt-appid` 或通过环境变量传入）。
  2. 运行 `TT_APPID=你的AppID npm run build:tt` 生成 `dist-tt/`，用「抖音开发者工具」导入 `dist-tt/` 预览与上传。
  3. 已内置抖音高光剪辑与「发抖音晒高光」分享（剪辑不可用时可分享原录屏）、首页「侧边栏」复访入口、以及零服务器的官方托管排行榜（`tt.setImRankData` / `tt.getImRankList`）；激励视频通过 `TT_AD_REVIVE`、`TT_AD_REROLL`、`TT_AD_DOUBLE_COINS` 配置，未配置时自动隐藏。

> 备注：项目早期规划的 Cocos Creator 3.8 入口 `assets/scripts/NightMarket.ts` 只是无界面的旧占位，不参与微信构建；微信小游戏正式发布走 `wx/` 原生 Canvas 客户端。
