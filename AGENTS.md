# 《夜市颠勺王》项目骨架（Agent 导航）

> 2D 俯视角夜市美食幸存者小游戏，面向 **Cocos Creator 3.8.x（微信小游戏）** 与 **纯离线 Web-Mobile（小红书小工具）** 双端发布。  
> 先读本文件定位模块与约束，再按需查阅对应专项文档；不要先通读全量源码。

---

## 1. 常用命令与交付验证

```bash
npm test                                    # tsc --noEmit + 玩法/平衡单测 + 全部工程与 UI/UX 守卫
npm run build                               # esbuild 打包 web.ts + 复制资源 -> dist/ 与离线 zip（约 1.7 MB）
cd dist && python3 -m http.server 4173      # 本地静态预览（访问 http://127.0.0.1:4173/）
```

- **CI**：`.github/workflows/ci.yml` 在每次 push / PR 自动执行 `npm ci` → `npm test` → `npm run build`。
- **TypeScript 边界**：`tsconfig.json` 检查 `assets/scripts/*.ts` 与 `web.ts`，排除了依赖 Cocos `cc` 模块的 `assets/scripts/NightMarket.ts`。

---

## 2. 模块骨架与依赖方向

```text
assets/scripts/game.ts        纯核心引擎（零 DOM/Canvas/Cocos 依赖，唯一状态与数值真相源）
  ├── assets/scripts/polish.ts    粒子池 FxPool、离线采样+合成 SoundEngine、NightMarketBGM、资源路径映射
  ├── assets/scripts/platform.ts  微信小游戏 / 离线 Web 平台适配（胶囊安全区、激励/分享、本地与云排行）
  ├── assets/scripts/NightMarket.ts  Cocos Creator 3.8 主场景组件（只消费 game.ts）
  └── web.ts                      Web 端总装配（样式、DOM 弹窗、贴图预烘、Canvas 渲染、小票 PNG 导出）

build.mjs                     打包 web.ts -> dist/app.js + dist/index.html + 拷贝 assets/resources -> zip
tests/run.mjs                 内存编译 game.ts 跑玩法/数值单测 + 静态扫描全部源码与资源守卫
settings/v2/packages/project.json  Cocos 750×1334 FIT_WIDTH 设计分辨率
assets/resources/
  ├── sprites/                大地图 plaza_map.jpg、首页 home_bg.jpg、摊车/食客/道具贴图
  ├── sprites/icons/          dish_0..7.png、spice_0..7.png、ui_*.png
  ├── sprites/ui/             三阶手绘卡框 card_silver.png / card_gold.png / card_prism.png
  ├── audio/                  bgm_nightmarket.m4a + 7 个短音效 sfx_*.m4a
  └── fonts/                  离线字体 smiley-sans-subset.woff2 / geist-latin.woff2 / geist-mono-latin.woff2
```

- 所有运行时静态资源都用相对路径 `./sprites/...`、`./audio/...`、`./fonts/...`，由 `build.mjs` 从 `assets/resources/` 原样复制到 `dist/`。

---

## 3. 大文件内部地图（按稳定符号定位）

### `assets/scripts/game.ts`（核心引擎）
1. **全局常量与配置表**：`WEAPON_COUNT` / `MAX_SLOTS` / `ARENA_*`、`dishes` / `spices` / `effects` / `spiceMaxEffects` / `spiceTotalEffect`、`CITY_CHAPTERS` & `CURRENT_CITY`、`SYNERGY_INFO`、`mods` / `MOD_COSTS`、`DIFFICULTIES`、`ORDER_OFFERS`、`HEX_AUGMENTS`、`MILESTONES`、`WAVE_TABLE`。
2. **零 GC 基础结构**：`Thing`（通用实体）、`Pool`（对象池）、`SpatialGrid`（空间网格碰撞，替代物理引擎）。
3. **局外存档与解锁**：`restore`、`isWeaponUnlocked`、`isDifficultyUnlocked`、`claimMilestone`、`buy`、`spentModCoins`、`refundMods`。
4. **单局引擎 `Game`**：
   - 主循环：`tick`（移动、边界、团建圆桌、地面残留、食客 AI/吃饱离场、碰撞、吸物）→ `schedule`（波次/最低同屏配额/井盖/辣油桶/大单/Boss 300s 登场）→ `attack`（8 武器发射与结算）→ `hit`（口味暴击、菜品化学反应、连击、吃饱离场与掉落）。
   - 构筑与交互：`offer`（三选一发牌）、`choose` / `reroll`、`dash`（颠勺滑步 + 震碎弹幕 + 完美颠勺）、`acceptOrder`、`ignite`（锅气爆发）。
   - 结算与激励闭环：`revive` / `declineRevive`、`grantAdReroll`、`finish`、`bankRunProgress`、`claimDoubleCoins`、`getDamageReport`。

### `web.ts`（Web 端视图、交互与渲染）
1. **前端文案与卡面元数据**：`DISH_SHORT_NAMES` / `DISH_ROLES` / `DISH_CARD_ROLES`、`SPICE_DELTA_DESC` / `SPICE_MAX_DESC`、`CHOICE_META`（升级卡标题/徽标/图标/当级增量文案）。
2. **内联样式表**：`STYLES`（`@font-face`、暖夜两层色板变量、全部弹窗/HUD/三选一/小票样式）。
3. **主装配入口 `mountWebGame()`**：
   - HTML 模板注入与事件绑定（触屏浮动摇杆、键盘 `WASD`/`Space`/`1-3`/`Esc`、`visibilitychange` 自动暂停）。
   - 贴图与离屏缓存：`loadSpritePack` / `bakeSpriteVariant`（预烘受击/变色变体，禁用 `ctx.filter`）、`makeRadialTex`、`makeOrbTex`。
   - 页面与弹窗：`refreshMenu`、`renderStarterPicker`、`renderShop`、`renderBook`、`renderRank`、`openPause` / `renderPauseBuild`、`buildReceiptDataUrl` / `openReceiptPreview`。
   - 实时渲染与 HUD：`updateHud`（文本节点增量更新 + 单一消息位）、`drawScene`（视口剔除、遮罩降帧、动态清晰度）、`drawOffscreenArrows`、`loop`。

### `assets/scripts/polish.ts`（表现与音频）
- 图标与音频路径表：`DISH_ICONS`、`SPICE_ICONS`、`MOD_ICONS`、`UI_ICONS`、`AUDIO_FILES`。
- `FxPool`：零 GC 粒子池，`draw()` 严禁逐粒子 `save/restore/translate`。
- `SoundEngine`：解码离线 `.m4a` 采样 + WebAudio 程序合成（13 阶五声音阶吸豆连响、全局命中节流）。
- `NightMarketBGM`：离线 BGM 循环与锅气爆发提速切换。

---

## 4. 关键隐性编码速查

| 概念 | 编码规则 | 同步位置 |
| :--- | :--- | :--- |
| **`choiceId` 区间** | `0..7` 主菜；`8..15` 调料；`16..23` 招牌套餐进化；`24..26` 满槽补给（酸梅汤/打赏/猛火颠勺）；`27..40` 招牌绝活（对应 `HEX_AUGMENTS[id - 27]`） | `assets/scripts/game.ts` (`offer`/`choose`), `web.ts` (`CHOICE_META`) |
| **`Game.hexes` 下标** | 布尔数组 `0..13`，与 `HEX_AUGMENTS` 顺序和 `web.ts` 内 `hexIcons[0..13]` 一一对应 | `assets/scripts/game.ts`, `web.ts` |
| **槽位与等级** | 上限 4 主菜 + 4 调料；`weapons[i]`: `0` 未装、`1..5` 常规、`6` 招牌进化；`passives[i]`: `0..3` | `assets/scripts/game.ts`, `web.ts`, `assets/scripts/NightMarket.ts` |
| **`guests.kind`** | `0`打工人 `1`大学生 `2`打卡拍客 `3`怕辣星人 `4`催单骑手 `5`深夜大胃王(精英) `6`流浪橘猫 `7`毒舌探店博主(Boss) `8`爆香辣油桶 `9`神秘美食探子 | `assets/scripts/game.ts` (`names`/`spawn`), `web.ts`, `assets/scripts/NightMarket.ts` |
| **`shots.kind`** | `0..7` 对应 8 把主菜（`1` 小笼包由 `Game.orbit()` 实时算位置，不进 `shots`）；`8` 为颠勺锅气浪 | `assets/scripts/game.ts` (`attack`/`dash`), `web.ts`, `assets/scripts/NightMarket.ts` |
| **`loot.kind`** | `0`经验球 `1`金币 `2`大胃王礼盒 `3`全屏吸金磁铁 `4`回耐心补给 | `assets/scripts/game.ts` (`tick`), `web.ts`, `assets/scripts/NightMarket.ts` |
| **吃饱离场状态** | `e.leave > 0` 表示已喂饱正开心离场，不可再锁定、受击或伤害玩家 | `assets/scripts/game.ts`, `web.ts`, `assets/scripts/NightMarket.ts` |
| **本地存储键** | 存档 `night_market_chef_save_v1`；偏好 `night_market_chef_prefs_v1`；本地排行 `night_market_chef_rank_v1` | `web.ts`, `assets/scripts/NightMarket.ts`, `assets/scripts/platform.ts` |

---

## 5. 常见改动导航（“要改 X 去哪改”）

- **改数值 / 武器 / 波次 / Boss / 绝活 / 羁绊**：改 `assets/scripts/game.ts`；若改武器或绝活表现同步看 `web.ts` 与 `assets/scripts/NightMarket.ts`，并跑 `npm test` 过平衡守卫。
- **改升级选卡、提示文案、弹窗、HUD 或 CSS**：改 `web.ts`（调料文案同步看 `assets/scripts/game.ts` 的 `effects` / `spiceMaxEffects` / `spiceTotalEffect`），遵守 `UI_DESIGN_SPEC.md`。
- **新增或修改城市章节**：在 `assets/scripts/game.ts` 的 `CITY_CHAPTERS` 增改数据，替换对应底图与首页图，并同步 `WORLDVIEW.md`。
- **新增或替换贴图 / 音效 / 字体**：放入 `assets/resources/{sprites,audio,fonts}/`，在 `assets/scripts/polish.ts` 或 `web.ts` 用 `./` 相对路径引用，确认离线包体积不超红线。
- **改微信小游戏能力（广告位、分享、云排行）**：改 `assets/scripts/platform.ts`（如 `WX_AD_UNIT_IDS`）与 `assets/scripts/NightMarket.ts`。

---

## 6. 自动化守卫与人工验收边界

- **机械守卫（全部由 `tests/run.mjs` 自动校验，不要重复手检）**：
  - 玩法与数值：4+4 槽位上限、8 武器 DPS 区间与零进化倒挂、严禁满改 Lv.1 一击秒杀基础怪（`< 38`）、前 15 秒新手保护与全武器防站桩挂机、Boss 300s 登场且双超武击杀 `>= 18s`、同屏怪物密度、喂饱离场（`e.leave > 0`）双端同步。
  - 工程与资源：禁 Box2D、禁 `http(s)://` 外链、禁系统 Emoji、禁 `ctx.filter`、离线音频 `<= 500 KB`（禁 `vo_` AI 语音）、离线字体 `<= 260 KB`、全部引用资源文件存在、本骨架文件与核心文件同步校验。
  - 界面与文案：CSS 间距严格 4px 倍数、圆角 `0` 或 `8px..40px`、暖夜两层材质与离线双字体、三阶手绘卡框、术语拆分（锅气爆发 / 夜宵高峰 / 忙不过来）、升级选卡仅展示当级增量不剧透满级。
- **需真机/浏览器目测验收（`tests/run.mjs` 无法替代）**：任何界面改动需在 `390×844` 手机竖屏与 `1280×800` 桌面宽屏实测画面、无遮挡、无缺字与 0 报错（清单见 `UI_DESIGN_SPEC.md` 第五节）。

---

## 7. 专项文档分工（按需查阅）

- `EXPANSION_PLAN.md`：核心框架扩充与四阶段重构路线（角色×主菜解耦、增益掉落、Lv.3 秘方、16 调料、全概率海克斯与长线复玩）。
- `WORLDVIEW.md`：世界观、叙事“三不原则”、首站杭州文案闭环与后续 8 站规划模板。
- `UI_DESIGN_SPEC.md`：双字体体系、5 级字号阶梯、暖夜材质、4px 栅格与渲染验收标准。
- `ART_PROMPTS.md`：中式文旅手绘美术规范与地图/卡框生图提示词。
- `PROGRESS.md`：已完成玩法/体验盘点与下一阶段推进方向。
- `README.md`：项目简介、本地试玩与双端发布入口。
