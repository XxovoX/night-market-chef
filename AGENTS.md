# 《真香幸存者》项目骨架（Agent 导航）

> 2D 俯视角夜市美食幸存者小游戏，双端同源：**微信小游戏（`wx/` 原生 Canvas 2D 客户端）** 与 **纯离线 Web-Mobile（小红书小工具，`web.ts`）** 共用 `assets/scripts` 引擎。
> 先读本文件定位模块与约束，再按需查阅对应专项文档；不要先通读全量源码。

---

## 1. 常用命令与交付验证

```bash
npm test                                    # tsc --noEmit + 玩法/平衡单测 + 全部工程、UI/UX 与微信端守卫
npm run build                               # esbuild 打包 web.ts + 复制资源 -> dist/ 与离线 zip（约 1.7 MB）
npm run build:wx                            # 打包 wx/main.ts -> dist-wx/（小游戏工程）与 dist-wx-preview/（同构预览）
WX_APPID=wx你的AppID npm run build:wx        # 用真实小游戏 AppID 覆盖默认游客测试号
npm run preview:wx                          # Playwright 390×844 逐屏截图验收微信端（.workbuddy/wx-shots/）
cd dist && python3 -m http.server 4173      # 本地静态预览（访问 http://127.0.0.1:4173/）
cd dist-wx-preview && python3 -m http.server 4174  # 微信端同构预览（访问 http://127.0.0.1:4174/）
```

- **CI**：`.github/workflows/ci.yml` 在每次 push / PR 自动执行 `npm ci` → `npm test` → `npm run build` → `python3 taptap/build-h5.py`。
- **TypeScript 边界**：`tsconfig.json` 检查 `assets/scripts/`、`web/` 与 `wx/` 下全部 `.ts`，以及入口 `web.ts`，排除了依赖 Cocos `cc` 模块的旧占位 `assets/scripts/NightMarket.ts`。
- **微信发布**：`dist-wx/` 由微信开发者工具导入；优先读取 WX_APPID，再读本机 local/wx-appid，缺省使用开发者工具游客测试号（`wx6ac3f5090a6b99c5`），正式上传需 `WX_APPID` 为真实小游戏 AppID。CLI 会拒绝游客 AppID，预览/上传前先确认 AppID。

---

## 2. 模块骨架与依赖方向

```text
assets/scripts/game.ts        兼容入口：重导出 data / core / save，Game 类在 core/Engine.ts
  ├── assets/scripts/core/Engine.ts        Game 单局引擎
  ├── assets/scripts/core/types.ts         Thing / Pool / SpatialGrid / Save
  ├── assets/scripts/core/StatPipeline.ts  三乘区伤害、血量曲线、护栏
  ├── assets/scripts/core/EffectBus.ts     五种增益掉落与持续时间
  ├── assets/scripts/core/WuhanMarket.ts  武汉江风、渡轮、过早摊位
  ├── assets/scripts/core/WeaponEngine.ts  stepWeapons 八把主菜发射
  ├── assets/scripts/data/constants.ts
  ├── assets/scripts/data/ids.ts
  ├── assets/scripts/data/buffDrops.ts
  ├── assets/scripts/data/chapters.ts
  ├── assets/scripts/data/weapons.ts
  ├── assets/scripts/data/cityMenu.ts       城市主菜、进化、羁绊、食客与分城图鉴
  ├── assets/scripts/data/passives.ts
  ├── assets/scripts/data/characters.ts
  ├── assets/scripts/data/recipes.ts
  ├── assets/scripts/data/augments.ts
  ├── assets/scripts/data/reactions.ts
  ├── assets/scripts/data/unlocks.ts
  ├── assets/scripts/data/meta.ts
  ├── assets/scripts/data/combat.ts
  ├── assets/scripts/save/season.ts        赛季轮换、目标与分档入账
  ├── assets/scripts/save/market.ts        离线小费、委托、开摊礼与勋章统计
  ├── web/market.ts                        各端营业与勋章列表
  ├── web/steamer.ts                       礼盒转盘、首桶引导与荷花车灯
  ├── assets/scripts/save/migration.ts     restore / serializeSave（v2 字符串 ID）
  ├── assets/scripts/polish.ts    粒子池 FxPool、离线采样+合成 SoundEngine、NightMarketBGM、资源路径映射
  ├── assets/scripts/updates.ts   各端更新内容、日期和已读进度
  ├── web/updates.ts              离线网页更新与反馈
  ├── wx/updates.ts               微信、抖音更新与反馈
  ├── assets/scripts/platform.ts  微信小游戏 / 离线 Web 平台适配（胶囊安全区、激励/分享、本地与云排行）
  ├── assets/scripts/NightMarket.ts  旧 Cocos Creator 3.8 占位组件（无界面，不参与微信发布）
  ├── web.ts                      Web 端总装配（DOM/CSS）
  ├── web/styles.ts               STYLES
  ├── web/meta.ts                 选卡文案与 CHOICE_META
  ├── web/modals.ts               页面骨架 gameShell
  ├── web/receipt.ts              小票文案与小票 PNG
  ├── web/dash.ts                 三端共用的颠勺手势与落点预览
  ├── web/chengdu.ts              成都茶座、红锅与变脸预警
  ├── web/city-art.ts             武汉分包、成都戏台、图片加载及换城
  ├── web/wuhan.ts                三端共用江景、风向和站点绘制
  ├── web/battle-assets.ts        首屏图片重试、地图与变色贴图、战斗图集分档和释放
  ├── web/battle-draw.ts          共用阴影、飘字缓存、预警剔除和屏外箭头
  ├── web/actors.ts               双城食客、橘猫、首领和六位摊主的动作与退场
  ├── web/frame-budget.ts         低配判定、内存告警、粒子和清晰度分档
  ├── web/combat-fx.ts            共用战斗特效图集、主菜弹道、汤池与拾取反馈
  └── web/renderer.ts             增益掉落几何图标与屏外标记字
wx/                             微信小游戏原生 Canvas 2D 客户端（复用同一份引擎与资源）
  ├── wx/main.ts                  入口：状态机、主循环、触摸/键盘、存档与激励闭环
  ├── wx/env.ts                   环境适配：小游戏画布/图像/存储/WebAudio/字体/安全区 + 浏览器预览分支
  ├── wx/ui.ts                    即时模式 Canvas UI：色板、文本换行、按钮、热区、滚动视口、Toast
  ├── wx/gfx.ts                   贴图包、离屏烘焙变体、光晕/彗尾/晶石纹理、飘字缓存
  ├── wx/render.ts                局内世界绘制、屏外目标箭头、首页灯笼
  ├── wx/hud.ts                   HUD、颠勺按钮、触屏引导、三选一卡牌、暂停、续摊、胜利演出与小票
  ├── wx/privacy.ts               微信隐私保护提示与授权
  ├── wx/open-data.ts             好友成绩、头像和昵称，仅在开放数据域绘制
  ├── wx/global-rank.ts           微信云函数全服排行客户端（成绩上报与前百榜单拉取）
  ├── wx/tt-platform.ts           抖音小游戏原生能力（录屏分享、侧边栏复访、官方托管排行榜）
  ├── wx/menu.ts                  主菜单、摊主/主菜/难度选择、小吃车改造、夜市图鉴、销冠榜、适龄提示
  ├── wx/receipt-png.ts           战绩小票高清 PNG（离屏 canvas 导出临时文件 / dataURL）
  └── wx/api.ts                   界面与主循环共享的 Api 接口与 Modal 枚举
cloudfunctions/chefRank/        微信云函数：全服销冠榜（前 100 名 + 个人排名 + 防低分覆盖）

build.mjs                       打包 web.ts -> dist/app.js + dist/index.html + 拷贝 assets/resources -> zip
build-wx.mjs                    打包 wx/main.ts -> dist-wx 小游戏工程 + dist-wx-preview 同构预览 + 资源/字体转换
build-tt.mjs                    打包 wx/main.ts -> dist-tt 抖音小游戏工程 + dist-tt-preview 同构预览 + 资源/字体转换
tests/run.mjs                   内存编译 game.ts 跑玩法/数值单测 + 静态扫描全部源码与资源守卫
tests/perf.mjs                  后期逻辑帧耗时、实体峰值、绘制与复用检查
tests/perf-canvas.mjs           本地浏览器满屏画布耗时与调用次数复测
tests/perf-startup.mjs          三端构建后的冷启动与可操作时间预算
tests/perf-recovery.mjs         启动失败、切后台、画质记忆与小游戏内存告警模拟
tests/perf-soak.mjs             640 秒战斗的离屏峰值、脚本堆与绘制耗时漂移（--live 按实际时间运行）
tests/wx-preview.mjs            微信端浏览器同构逐屏截图脚本（Playwright，390×844）
settings/v2/packages/project.json 旧 Cocos 750×1334 FIT_WIDTH 设计分辨率
assets/resources/
  ├── wuhan/                 武汉首页 home.jpg、夜市地图 market.jpg，小游戏按需分包
  ├── sprites/                杭州大地图 plaza_map.jpg、首页 home_bg.jpg、摊车/食客/道具贴图
  ├── sprites/impact.png      八道菜命中和喂饱爆点，3×3 格，每格 192 像素
  ├── sprites/icons/          dish_0..7.png、spice_0..7.png、ui_*.png
  ├── sprites/ui/             三阶手绘卡框 card_silver.png / card_gold.png / card_prism.png
  ├── audio/                  bgm_*.m4a 与 sfx_*.m4a（离线网页将音乐和短音打入脚本）
  └── fonts/                  离线字体 smiley-sans-subset.woff2 / geist-latin.woff2 / geist-mono-latin.woff2
```

- 所有运行时静态资源都用相对路径 `./wuhan/...`、`./sprites/...`、`./audio/...`、`./fonts/...`，三端从 `assets/resources/` 打包。网页把音频嵌入脚本供本地直接打开，小游戏复制音频并转换字体。

---

## 3. 大文件内部地图（按稳定符号定位）

### `assets/scripts/game.ts`（核心引擎）
1. **全局常量与配置表**：`WEAPON_COUNT` / `MAX_SLOTS` / `ARENA_*`、`dishes` / `spices` / `effects` / `spiceMaxEffects` / `spiceTotalEffect`、`CITY_CHAPTERS` & `CURRENT_CITY`、`SYNERGY_INFO`、`mods` / `MOD_COSTS`、`DIFFICULTIES`、`BUFF_DROPS`、`HEX_AUGMENTS`、`MILESTONES`、`WAVE_TABLE`。配置表在 `assets/scripts/data/`，存档迁移在 `assets/scripts/save/migration.ts`。
2. **零 GC 基础结构**：`Thing`（通用实体）、`Pool`（对象池）、`SpatialGrid`（空间网格碰撞，替代物理引擎）。
3. **局外存档与解锁**：`restore`、`isWeaponUnlocked`、`isDifficultyUnlocked`、`claimMilestone`、`buy`、`spentModCoins`、`refundMods`。
4. **单局引擎 `Game`**：
   - 主循环：`tick`（移动、边界、地面残留、食客 AI/吃饱离场、碰撞、增益走近拾取）→ `schedule`（波次/最低同屏配额/新档首局 6 秒、常规 15 秒首桶/Boss 300s 登场）→ `attack`（交给 `stepWeapons`）→ `hit`（三乘区、口味暴击、菜品化学反应、连击、吃饱离场与掉落）。
   - 构筑与交互：`offer`（三选一发牌）、`choose` / `reroll`、`dash`（颠勺滑步 + 震碎弹幕 + 完美颠勺）、`ignite`（锅气爆发）。
   - 结算与激励闭环：`revive` / `declineRevive`、`grantAdReroll`、`finish`、`bankRunProgress`、`claimDoubleCoins`、`getDamageReport`。

### `web.ts`（Web 端视图、交互与渲染）
1. **前端文案与卡面元数据**（`web/meta.ts`）：`DISH_SHORT_NAMES` / `DISH_ROLES` / `DISH_CARD_ROLES`、`SPICE_DELTA_DESC` / `SPICE_MAX_DESC`、`CHOICE_META`（升级卡标题/徽标/图标/当级增量文案）。
2. **样式表**（`web/styles.ts` 的 `STYLES`）：`@font-face`、暖夜两层色板变量、全部弹窗/HUD/三选一/小票样式。页面骨架在 `web/modals.ts`，小票在 `web/receipt.ts`，增益图标在 `web/renderer.ts`。
3. **主装配入口 `mountWebGame()`**：
   - HTML 模板注入与事件绑定（触屏浮动摇杆、键盘 `WASD`/`Space`/`1-3`/`Esc`、`visibilitychange` 自动暂停）。
   - 贴图与离屏缓存：`makeBattleAssets` / `bakeVariants`（预烘受击/变色变体，禁用 `ctx.filter`）、`makeRadialTex`、`makeOrbTex`。
   - 页面与弹窗：`refreshMenu`、`renderStarterPicker`、`renderShop`、`renderBook`、`renderRank`、`openPause` / `renderPauseBuild`、`buildReceiptDataUrl` / `openReceiptPreview`。
   - 实时渲染与 HUD：`updateHud`（文本节点增量更新 + 单一消息位）、`drawScene`（视口剔除、遮罩降帧、动态清晰度）、`drawOffscreenArrows`、`loop`。

### `wx/`（微信小游戏原生 Canvas 2D 客户端）
1. **环境与 UI 基础**（`wx/env.ts`、`wx/ui.ts`、`wx/gfx.ts`）：
   - `wx/env.ts`：`IS_WX` 判断、`initEnv`（首个 `wx.createCanvas` 作为上屏画布）、`getMetrics` / `refreshMetrics`（`wx.getWindowInfo` + 胶囊安全区）、`createCanvas` / `createImage` / `createOffscreenCanvas`、`loadFont`（`wx.loadFont` 加载 ttf）、`bindTouch` / `bindVisibility`、`wx.createWebAudioContext` 适配、`Canvas.toTempFilePath` 包装；非微信环境提供 DOM 预览分支（`wx-preview-canvas` 元素）。
   - `wx/ui.ts`：色板 `C`、`beginFrame`、`text` / `para` / `wrapLines`、`button`、`hot` / `uiDown` / `uiMove` / `uiUp`、`beginScroll` / `endScroll`、`modalFrame`、`centeredBox`、`toast` / `drawToast`。
   - `wx/gfx.ts`：`initGfx`、`G`（贴图包、预烘焙变体、光晕/彗尾/晶石贴图、飘字缓存）、`getTextSprite`、`prepareBattle`。
2. **表现与流程**（`wx/render.ts`、`wx/hud.ts`、`wx/menu.ts`、`wx/receipt-png.ts`、`wx/main.ts`、`wx/api.ts`）：
   - `wx/render.ts`：`drawWorld`（视口剔除、食客/弹幕/掉落/粒子池）、`drawOffscreenArrows`、首页灯笼。
   - `wx/hud.ts`：HUD 条与槽位、触屏摇杆/颠勺按钮/触屏引导、`renderChoiceOverlay`（三阶卡框 + 换一批）、暂停面板、倒地续摊、胜利慢镜演出、小票与预览、伤害明细。
   - `wx/menu.ts`：主菜单首页海报布局、摊主/主菜/难度选择、小吃车改造（6×8 改造项、备菜台禁选、无损退回）、夜市图鉴（招牌菜谱 + 城市风物 + 印章）、销冠榜（全服与微信好友）、适龄提示。
   - `wx/receipt-png.ts`：`buildReceiptPng`（离屏 canvas 绘制高清小票，微信端导出临时文件保存相册，预览端导出 dataURL）。
   - `wx/main.ts`：`bootstrap` / 主循环、`api` 对象（`startRun` / `pause` / `finishRun` / `openModal` 等）、弹窗状态 `modal`、`persistSave`、`toggleMute`、`openPause`、`closePaused`；仅在 `!IS_WX` 时暴露 `window.__wxGame` 供 `tests/wx-preview.mjs` 自动化验收。
   - `wx/api.ts`：`Api` 接口、`Modal` 枚举、`Prefs`、`RewardScene`。

### `assets/scripts/polish.ts`（表现与音频）
- 图标与音频路径表：`DISH_ICONS`、`SPICE_ICONS`、`MOD_ICONS`、`UI_ICONS`、`AUDIO_FILES`。
- `FxPool`：零 GC 粒子池，`draw()` 严禁逐粒子 `save/restore/translate`。
- `SoundEngine`：解码离线 `.m4a` 采样 + WebAudio 程序合成（13 阶五声音阶吸豆连响、全局命中节流）。
- `NightMarketBGM`：离线 BGM 循环与锅气爆发提速切换。

---

## 4. 关键隐性编码速查

| 概念 | 编码规则 | 同步位置 |
| :--- | :--- | :--- |
| **`choiceId` 区间** | `0..7` 主菜；`8..15` 经典调料；`16..23` 招牌套餐进化；`24..26` 满槽补给；`27..40` 基础绝活；`41..56` Lv.3 秘方（每菜 A/B）；`60..67` 进阶调料；`70..85` 与 `94..104` 扩充海克斯；`86..93` 万顺大师突破；`105..110` 夜市突发二选一；`111..116` 无尽抉择 | `assets/scripts/core/Engine.ts` (`offer`/`choose`), `web/meta.ts` (`CHOICE_META`), `wx/hud.ts`, `assets/scripts/data/recipes.ts`, `assets/scripts/data/augments.ts` |
| **`Game.hexes` 下标** | 布尔数组与 `HEX_AUGMENTS` 顺序一一对应（41 张：14 银 / 14 金 / 13 彩，零金币与单武器锁）。品阶按 `Lv.2 / Lv.7 / Lv.12` 整轮抽取，遇进化顺延一级，宝箱单独抽一张 | `assets/scripts/game.ts`, `web/meta.ts`, `wx/hud.ts` |
| **`guests.mark`** | `0` 普通；`1` 排队长龙（直线、血量和经验 0.75）；`2/3/4` 评审团嗜辣/甜党/怕辣 | `assets/scripts/core/Engine.ts`, `web.ts`, `wx/render.ts` |
| **槽位与等级** | 上限 4 主菜 + 4 调料；`weapons[i]`: `0` 未装、`1..5` 常规、`6` 招牌进化；`passives[i]`: `0..3` | `assets/scripts/game.ts`, `web.ts`, `wx/hud.ts`、`wx/menu.ts` |
| **`guests.kind`** | `0`打工人或过早赶路人 `1`大学生或江滩晨练客 `2`打卡拍客 `3`怕辣星人 `4`催单骑手 `5`深夜大胃王(精英) `6`流浪橘猫 `7`毒舌探店博主或热干面宗师(Boss) `8`爆香辣油桶 `9`神秘美食探子 | `assets/scripts/game.ts` (`names`/`spawn`), `web.ts`, `wx/render.ts` |
| **`shots.kind`** | `0..7` 对应 8 把主菜（`1` 小笼包由 `Game.orbit()` 实时算位置，不进 `shots`）；`8` 为颠勺锅气浪 | `assets/scripts/game.ts` (`attack`/`dash`), `web.ts`, `wx/render.ts` |
| **`loot.kind`** | `0`经验球 `1`金币 `2`大胃王礼盒 `3`全屏吸金磁铁 `5`增益掉落（`magnetic: false`，走近才捡） | `assets/scripts/game.ts` (`tick`), `web/renderer.ts`, `wx/render.ts` |
| **吃饱离场状态** | `e.leave > 0` 表示已喂饱正开心离场，不可再锁定、受击或伤害玩家 | `assets/scripts/game.ts`, `web.ts`, `wx/render.ts` |
| **本地存储键** | 存档 `night_market_chef_save_v1`；偏好 `night_market_chef_prefs_v1`；本地排行 `night_market_chef_rank_v1` | `web.ts`, `assets/scripts/platform.ts`, `wx/env.ts`, `wx/main.ts` |
| **微信端字体** | `build-wx.mjs` 把 woff2 转 ttf 输出到产出目录，`wx/env.ts` 通过 `wx.loadFont` 注册后 `ctx.font` 才能显示中文字体 | `build-wx.mjs`, `wx/env.ts` |
| **同构预览入口** | `window.__wxGame` 仅在非微信环境暴露（`startRun` / `openModal` / `openPause` / `api` / `ui`），用于 `tests/wx-preview.mjs` 自动化验收 | `wx/main.ts`, `tests/wx-preview.mjs` |

---

## 5. 常见改动导航（“要改 X 去哪改”）

- **改数值 / 武器 / 波次 / Boss / 绝活 / 羁绊**：改 `assets/scripts/game.ts`；若改武器或绝活表现同步看 `web.ts`、`wx/render.ts`、`wx/hud.ts`，并跑 `npm test` 过平衡守卫。
- **改升级选卡、提示文案、弹窗、HUD 或 CSS**：Web 端改 `web.ts` 与 `web/styles.ts`；微信端改 `wx/hud.ts` / `wx/menu.ts` / `wx/ui.ts`（调料文案同步看 `assets/scripts/game.ts` 的 `effects` / `spiceMaxEffects` / `spiceTotalEffect`），遵守 `UI_DESIGN_SPEC.md`。
- **改微信端触控 / 布局 / 安全区 / 音频 / 字体**：改 `wx/env.ts`、`wx/ui.ts`、`wx/gfx.ts`；每改完跑 `npm run build:wx && npm run preview:wx` 看 390×844 截图是否有遮挡与 0 报错。
- **新增或修改城市章节**：在 `assets/scripts/game.ts` 的 `CITY_CHAPTERS` 增改数据，替换对应底图与首页图，并同步 `WORLDVIEW.md` 与 `wx/menu.ts` 图鉴页。
- **新增或替换贴图 / 音效 / 字体**：放入 `assets/resources/{sprites,audio,fonts}/`，在 `assets/scripts/polish.ts` 或 `web.ts` / `wx/gfx.ts` 用 `./` 相对路径引用；同时跑 `npm run build && npm run build:wx` 确认离线包体积不超红线。
- **改微信小游戏能力（广告位、分享、云排行、AppID）**：能力适配改 `assets/scripts/platform.ts`（如 `WX_AD_UNIT_IDS`）；AppID 用 `WX_APPID` 环境变量传给 `build-wx.mjs`；旧 Cocos 占位 `assets/scripts/NightMarket.ts` 仅供兼容，不需要同步。

---

## 6. 自动化守卫与人工验收边界

- **机械守卫（全部由 `tests/run.mjs` 自动校验，不要重复手检）**：
  - 玩法与数值：4+4 槽位上限、8 武器 DPS 区间与零进化倒挂、严禁满改 Lv.1 一击秒杀基础怪（`< 38`）、前 15 秒新手保护与全武器防站桩挂机、Boss 300s 登场且双超武击杀区间、同屏怪物密度、喂饱离场（`e.leave > 0`）双端同步。
  - 工程与资源：禁 Box2D、禁 `http(s)://` 外链、禁系统 Emoji、禁 `ctx.filter`、离线音频 `<= 500 KB`（禁 `vo_` AI 语音）、离线字体 `<= 260 KB`、全部引用资源文件存在、本骨架文件与核心文件同步校验。
  - 微信端专项：`wx/` 客户端模块及开放数据域存在；必须通过小游戏原生能力（`wx.createCanvas` / `wx.getWindowInfo` / `wx.createImage` / `wx.createWebAudioContext` / `wx.loadFont` / `Canvas.toTempFilePath` / `wx.onTouchStart` / `wx.setStorageSync`）；禁外链与 `ctx.filter`；`build-wx.mjs` 必须生成 `compileType: 'game'` 工程配置并保留 4MB 首包体积守卫。
  - 界面与文案：CSS 间距严格 4px 倍数、圆角 `0` 或 `8px..40px`、暖夜两层材质与离线双字体、三阶手绘卡框、术语拆分（锅气爆发 / 夜宵高峰 / 忙不过来）、升级选卡仅展示当级增量不剧透满级。
- **需真机/浏览器目测验收（`tests/run.mjs` 无法替代）**：任何界面改动需在 `390×844` 手机竖屏与 `1280×800` 桌面宽屏实测画面、无遮挡、无缺字与 0 报错（清单见 `UI_DESIGN_SPEC.md` 第五节）；微信端以 `npm run preview:wx` 的逐屏截图为第一道验收，正式提审前必须在微信开发者工具真机预览确认。

---

## 7. 专项文档分工（按需查阅）

- `EXPANSION_PLAN.md`：核心框架扩充与四阶段重构路线（角色×主菜解耦、增益掉落、Lv.3 秘方、16 调料、全概率海克斯与长线复玩）。
- `WORLDVIEW.md`：世界观、叙事“三不原则”、杭州、武汉、成都文案与后续城市规划模板。
- `UI_DESIGN_SPEC.md`：双字体体系、5 级字号阶梯、暖夜材质、4px 栅格与渲染验收标准。
- `ART_PROMPTS.md`：中式文旅手绘美术规范与地图/卡框生图提示词。
- `PROGRESS.md`：已完成玩法/体验盘点与微信小游戏原生客户端进展。
- `README.md`：项目简介、本地试玩、微信小游戏构建与双端发布步骤。
