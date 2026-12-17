# 夜市颠勺王

2D 俯视角夜市美食幸存者小游戏，面向 **Cocos Creator 3.8.x（微信小游戏）** 与 **小红书小工具（纯离线 Web-Mobile）** 双端发布。

世界观与文旅设定见 [`WORLDVIEW.md`](./WORLDVIEW.md)：无名摊主带着寻味橘猫“橘座”专挑被群嘲“美食荒漠”的城市出摊，首站 **杭州 · 西湖湖滨**，限定招牌菜“龙井虾仁”，按“一城市 · 一图 · 一菜 · 一 Boss”模板扩展。

项目模块骨架、大文件定位与改法导航见 [`AGENTS.md`](./AGENTS.md)。

## 本地试玩与构建

```bash
npm test      # 类型检查 + 核心玩法单元测试 + 工程红线守卫
npm run build # 生成纯离线包 dist/index.html、dist/app.js 与 dist/night-market-chef-web-mobile.zip
```

本地预览：`cd dist && python3 -m http.server 4173`，浏览器打开 `http://127.0.0.1:4173/`。

## 双端发布

- **小红书小工具**：直接上传 `dist/night-market-chef-web-mobile.zip`（零外部网络依赖，全相对路径）。
- **微信小游戏**：在 Cocos Creator 3.8.x 中打开本目录，将 `assets/scripts/NightMarket.ts` 挂到主场景节点，构建选择 `WeChat Mini Game` 即可。
