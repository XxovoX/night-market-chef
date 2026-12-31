import { CURRENT_CITY } from '../assets/scripts/game';
import { UI_ICONS } from '../assets/scripts/polish';
import { GAME_TITLE } from './meta';

export const ico = (src: string, cls = 'ico') => `<img class="${cls}" src="${src}" alt="" />`;

export function gameShell(): string {
  return `

    <div id="stage">
      <canvas id="game-canvas"></canvas>
      <div id="toast" class="toast" role="status" aria-live="polite"></div>

      <div id="hud" class="hud hidden">
        <div>
          <div class="xp-dock">
            <div class="xp-strip" id="xp-strip">
              <div class="xp-fill" id="bar-xp" style="transform:scaleX(0)"></div>
            </div>
          </div>
          <div class="hud-top">
            <div class="hud-row">
              <div class="hud-left-group">
                <button class="icon-btn" id="btn-pause" type="button" aria-label="暂停游戏" title="暂停游戏与音量设置"><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="6" y="4" width="4" height="16" rx="1.5"/><rect x="14" y="4" width="4" height="16" rx="1.5"/></svg></button>
                <span class="lv-chip" id="txt-lv">Lv.1</span>
                <div class="pill clock-pill" id="hud-clock"><img src="./sprites/guest_boss.png" alt="" /><span id="hud-clock-txt">05:00</span></div>
              </div>
              <div class="pill" id="hud-stats"><span>喂饱 <span id="hud-fed">0</span></span><span>·</span>${ico(UI_ICONS.coin, 'ico-xs')}<span id="hud-coins">0</span></div>
              <div class="hud-actions-spacer" aria-hidden="true"></div>
            </div>
            <div class="mini-bars">
              <div class="bar-wrap">
                <div class="bar-fill" id="bar-hp" style="transform:scaleX(1);background:linear-gradient(90deg,#e85442,#ff9b42)"></div>
                <div class="bar-text" id="txt-hp">耐心 100/100</div>
              </div>
              <div class="bar-wrap">
                <div class="bar-fill" id="bar-heat" style="transform:scaleX(0);background:linear-gradient(90deg,#f59e0b,#e85442)"></div>
                <div class="bar-text" id="txt-heat">锅气 0%</div>
              </div>
            </div>
            <div class="bar-wrap boss-bar hidden" id="boss-wrap">
              <div class="bar-fill" id="bar-boss" style="transform:scaleX(0);background:linear-gradient(90deg,#f59e0b,#ffd65a)"></div>
              <div class="bar-text" id="txt-boss">500万粉毒舌探店博主</div>
            </div>
            <div class="hud-meta-row">
              <div class="equip-strip" id="hud-slots"></div>
              <div class="equip-tip hidden" id="hud-equip-tip"></div>
              <div class="hud-right-stack">
                <div class="synergy-bar" id="hud-synergy"></div>
                <div class="combo-badge hidden" id="hud-combo">10 连喂！</div>
              </div>
            </div>
            <div class="buff-bar hidden" id="hud-buffs"></div>
            <div class="hud-msg-slot">
              <div class="notice hidden" id="hud-notice"></div>
              <div class="rival-banner hidden" id="rival-banner">
                <img src="./sprites/guest_boss.png" alt="" />
                <div class="rival-text"><span class="rival-name">毒舌博主</span><span id="rival-text"></span></div>
              </div>
              <div class="danmaku-bar hidden" id="boss-danmaku"><div class="danmaku-item" id="danmaku-item"></div></div>
            </div>
          </div>
        </div>
        <div class="touch-guide hidden" id="touch-guide">
          <div class="touch-guide-ring" id="touch-guide-ring"><div class="touch-guide-dot"></div></div>
          <div class="touch-guide-label" id="touch-guide-label">滑动屏幕移动摊车</div>
        </div>
        <button class="dash-btn" id="btn-dash" type="button" aria-label="颠勺滑步">
          <svg class="dash-ring" viewBox="0 0 84 84" aria-hidden="true">
            <circle class="dash-ring-bg" cx="42" cy="42" r="39"></circle>
            <circle class="dash-ring-fg" id="dash-ring-fg" cx="42" cy="42" r="39" stroke-dasharray="245.04" stroke-dashoffset="0"></circle>
          </svg>
          <span id="dash-name">颠勺</span>
          <span class="dash-sub" id="dash-sub">就绪</span>
        </button>
        <div class="hint-foot hidden" id="hud-hint">WASD / 方向键走位 · 空格颠勺滑步 · Esc 暂停</div>
      </div>

      <div id="menu-overlay" class="overlay menu-overlay">
        <div class="menu-top">
          <div class="menu-bar">
            <div class="menu-chip" id="menu-coins" aria-label="当前金币">${ico(UI_ICONS.coin, 'ico-sm')}<span class="menu-coin-val">0</span></div>
            <button type="button" class="menu-chip" id="jar">小费罐</button>
            <button type="button" class="menu-chip" id="stall-open">今日委托</button>
          </div>
          <div class="menu-hero" id="menu-city">
            <div class="menu-kicker">${CURRENT_CITY.station} · ${CURRENT_CITY.city} · ${CURRENT_CITY.mapName}</div>
            <h1 class="brand-title">${GAME_TITLE}</h1>
            <div class="menu-hero-rule" aria-hidden="true"></div>
            <p class="menu-dish-note">${CURRENT_CITY.city}限定 · <b>${CURRENT_CITY.dish}</b></p>
          </div>
        </div>
        <div class="menu-dock">
          <div class="menu-panel">
            <div class="menu-play-block">
              <button class="btn-start-main" id="btn-start" type="button"><span class="start-cursor" aria-hidden="true"></span><span>开始出摊</span></button>
              <div class="dock-row hidden" id="diff-row">
                <div class="diff-bar" id="diff-bar"></div>
              </div>
            </div>
            <div class="dock-links">
              <button class="dock-link" id="btn-shop" type="button"><span>小吃车改造</span><span class="upgrade-tag hidden" id="shop-dot" aria-label="有可升级改造"></span></button>
              <button class="dock-link" id="btn-book" type="button"><span>夜市图鉴</span><span class="dock-link-count hidden" id="menu-book-count"></span></button>
              <button class="dock-link" id="btn-rank" type="button"><span>销冠榜</span></button>
            </div>
            <div class="dock-row dock-loadout">
              <button class="starter-pick" id="btn-chef-pick" type="button" aria-haspopup="dialog" aria-controls="chef-overlay">
                <span class="starter-ico-wrap chef-ico-wrap" id="chef-pick-ico"></span>
                <span class="starter-pick-info">
                  <span class="starter-pick-name" id="chef-desc"></span>
                  <span class="starter-pick-sub hidden" id="chef-sub"></span>
                </span>
                <span class="starter-pick-go hidden" id="chef-pick-go"></span>
              </button>
              <span class="loadout-sep" aria-hidden="true">·</span>
              <button class="starter-pick" id="btn-starter-pick" type="button" aria-haspopup="dialog" aria-controls="starter-overlay">
                <span class="starter-ico-wrap" id="starter-pick-ico"></span>
                <span class="starter-pick-info">
                  <span class="starter-pick-name" id="starter-desc"></span>
                  <span class="starter-pick-sub hidden" id="starter-sub"></span>
                </span>
                <span class="starter-pick-go" id="starter-pick-go"><i class="starter-chev" aria-hidden="true">›</i></span>
              </button>
            </div>
            <button type="button" class="menu-goal hidden" id="menu-goal"></button>
          </div>
          <div class="menu-footer" id="menu-footer">
            <div class="menu-foot-row">
              <button class="menu-age-badge" id="btn-age-badge" type="button" aria-label="适龄提示 8+" title="适龄提示 8+"><img src="./sprites/ui/age_8_plus.png" alt="适龄提示 8+" /></button>
              <div class="menu-info">
                <button class="menu-age-link menu-sound-link" id="btn-mute-menu" type="button" aria-label="静音开关" title="静音开关">${ico(UI_ICONS.soundOn, 'ico-sm')}<span>音效</span></button>
                <button class="menu-age-link" id="btn-updates" type="button">更新日志</button>
                <button class="menu-age-link" data-feedback type="button">意见反馈</button>
                <button class="menu-age-link hidden" id="btn-reward-menu" type="button">赞赏</button>
                <button class="menu-age-link hidden" id="btn-share-app" type="button">分享</button>
                <button class="menu-age-link" id="btn-age-tip" type="button">适龄提示 8+</button>
              </div>
            </div>
            <div class="health-advice">抵制不良游戏，拒绝盗版游戏。注意自我保护，谨防受骗上当。适度游戏益脑，沉迷游戏伤身。合理安排时间，享受健康生活。</div>
          </div>
        </div>
      </div>

      <dialog id="stall" aria-labelledby="stall-title">
        <div class="modal-box">
          <div class="modal-head"><h2 class="modal-title" id="stall-title">今日营业</h2><span class="modal-meta" id="stall-coins"></span><button class="modal-close" type="button" aria-label="关闭今日营业" id="stall-close">×</button></div>
          <div class="modal-body" id="stall-list"></div>
        </div>
      </dialog>
      <div class="overlay hidden" id="steamer"></div>
      <dialog id="updates" aria-labelledby="updates-title">
        <div class="modal-box">
          <div class="modal-head"><h2 class="modal-title" id="updates-title">更新日志</h2><button class="modal-close" type="button" aria-label="关闭更新日志" data-close>×</button></div>
          <div class="modal-body"></div>
          <div class="modal-foot"><button class="btn btn-secondary" type="button" data-feedback>意见反馈</button><button class="btn btn-primary" type="button" data-close autofocus>知道了</button></div>
        </div>
      </dialog>
      <dialog id="feedback" aria-labelledby="feedback-title">
        <div class="modal-box">
          <div class="modal-head"><h2 class="modal-title" id="feedback-title">意见反馈</h2><button class="modal-close" type="button" aria-label="关闭反馈" data-close>×</button></div>
          <div class="modal-body">
            <textarea aria-label="反馈内容" maxlength="500" rows="5" placeholder="遇到了什么问题？也欢迎告诉我们你的想法。"></textarea>
            <small></small><output></output>
          </div>
          <div class="modal-foot"><button class="btn btn-primary" id="copy-feedback" type="button">复制反馈</button></div>
        </div>
      </dialog>

      <div id="chef-overlay" class="overlay hidden" style="z-index:34">
        <div class="modal-box">
          <div class="modal-head">
            <h2 class="modal-title">选择摊主</h2>
            <div class="modal-head-right">
              <span class="modal-meta" id="chef-picker-count">2 位可选</span>
              <button class="modal-close" id="btn-close-chef-x" type="button" aria-label="关闭摊主选择">×</button>
            </div>
          </div>
          <div class="modal-body has-fade">
            <div class="starter-picker-grid" id="chef-picker-grid" role="group" aria-label="摊主"></div>
          </div>
          <div class="modal-foot">
            <button class="btn btn-secondary" id="btn-close-chef" type="button">返回</button>
          </div>
        </div>
      </div>

      <div id="starter-overlay" class="overlay hidden" style="z-index:33">
        <div class="modal-box">
          <div class="modal-head">
            <h2 class="modal-title">选择主菜</h2>
            <div class="modal-head-right">
              <span class="modal-meta" id="starter-picker-count">3 道可选</span>
              <button class="modal-close" id="btn-close-starter-x" type="button" aria-label="关闭主菜选择">×</button>
            </div>
          </div>
          <div class="modal-body has-fade">
            <div class="starter-picker-grid" id="starter-picker-grid" role="group" aria-label="全部主菜"></div>
          </div>
          <div class="modal-foot">
            <button class="btn btn-secondary" id="btn-close-starter" type="button">返回</button>
          </div>
        </div>
      </div>

      <div id="level-overlay" class="overlay hidden">
        <div class="hex-wrap">
          <div class="hex-banner">
            <div class="hex-head-line">
              <h2 class="hex-title" id="level-title">添菜上新</h2>
            </div>
            <div class="hex-sub-row">
              <span class="hex-lv-tag" id="level-badge">Lv.2</span>
              <div class="hex-loadout" id="level-loadout"></div>
            </div>
          </div>
          <div class="choice-list" id="choice-list"></div>
          <div class="reroll-bar">
            <button class="reroll-btn hidden" id="btn-reroll" type="button" aria-label="刷新菜牌"></button>
          </div>
        </div>
      </div>

      <div id="pause-overlay" class="overlay hidden">
        <div class="modal-box">
          <div class="modal-head">
            <h2 class="modal-title">摊位暂歇中</h2>
            <div class="modal-head-right">
              <button class="menu-age-link" data-feedback type="button">反馈</button><button class="modal-icon-btn" id="btn-mute-pause" type="button" aria-label="静音开关" title="静音开关">${ico(UI_ICONS.soundOn, 'ico')}</button>
              <button class="modal-close" id="btn-close-pause" type="button" aria-label="继续游戏">×</button>
            </div>
          </div>
          <div class="modal-body" id="pause-body">
            <div class="pause-sub-row">
              <button class="btn btn-ghost" id="btn-swipe-dash" type="button"></button>
              <button class="btn btn-ghost" id="btn-quality" type="button"></button>
              <button class="btn btn-ghost" id="btn-haptics" type="button"></button>
              <button class="btn btn-ghost" id="btn-music" type="button"></button>
              <button class="btn btn-ghost" id="btn-effects" type="button"></button>
            </div>
            <div class="pause-chef-bar" id="ps-chef"></div>
            <div class="pause-summary">
              <div class="pause-stat"><div class="pause-stat-v" id="ps-time">00:00</div><div class="pause-stat-k">已营业</div></div>
              <div class="pause-stat"><div class="pause-stat-v" id="ps-fed">0 人</div><div class="pause-stat-k">已喂饱</div></div>
              <div class="pause-stat"><div class="pause-stat-v" id="ps-coins">0 金币</div><div class="pause-stat-k">本局收入</div></div>
            </div>
            <details id="formula"><summary>味觉反应</summary><div id="formula-list"></div></details>
            <div class="pause-section-title">已备主菜</div>
            <div class="build-list" id="ps-weapons"></div>
            <div class="pause-section-title hidden" id="ps-spices-title">已备调料</div>
            <div class="pause-spice-row hidden" id="ps-spices"></div>
            <div class="pause-section-title hidden" id="ps-hex-title">已获绝活</div>
            <div class="pause-spice-row hidden" id="ps-hexes"></div>
            <div class="pause-section-title hidden" id="ps-syn-title">菜系羁绊</div>
            <div class="build-list hidden" id="ps-synergies"></div>
          </div>
          <div class="modal-foot">
            <button class="btn btn-primary" id="btn-resume" type="button">继续颠勺</button>
            <button class="btn btn-secondary" id="btn-settle-pause" type="button">提前收摊看小票</button>
            <div class="pause-sub-row">
              <button class="btn btn-ghost" id="btn-restart-pause" type="button">重新开摊</button>
              <button class="btn btn-ghost" id="btn-home-pause" type="button">返回首页</button>
            </div>
          </div>
        </div>
      </div>

      <div id="victory-overlay" class="victory-overlay hidden">
        <div class="victory-plaque">
          <div class="victory-title" id="victory-title">${CURRENT_CITY.victoryTitle}</div>
          <div class="victory-sub" id="victory-sub">${CURRENT_CITY.victorySub}</div>
        </div>
        <div class="victory-skip">轻触屏幕直接看销冠小票</div>
      </div>

      <div id="receipt-overlay" class="overlay hidden">
        <div class="receipt-shell">
          <div class="receipt-scroll">
            <div class="receipt" id="receipt-card">
              <h2><span id="rc-heading">夜市销冠小票</span><span class="grade-badge" id="rc-grade">S</span></h2>
              <div class="sub" id="rc-line"></div>
              <div class="sub" id="rc-sub">营业时刻 19:00 · ${CURRENT_CITY.station}${CURRENT_CITY.city} · ${CURRENT_CITY.mapName}</div>
              <div class="r-bonuses hidden" id="rc-bonuses"></div>
              <div class="sep"></div>
              <div class="r-row" id="rc-row-diff"><span>夜市档位</span><span id="rc-diff">夜市试营业</span></div>
              <div class="r-row"><span>出摊摊主</span><span id="rc-chef">土哥</span></div>
              <div class="r-row"><span>营业结果</span><span id="rc-result">-</span></div>
              <div class="r-row"><span>营业时长</span><span id="rc-time">00:00</span></div>
              <div class="r-row"><span>喂饱食客</span><span id="rc-fed">0 人</span></div>
              <div class="r-row"><span>最高连喂</span><span id="rc-combo">0 连</span></div>
              <div class="r-row" id="rc-row-perfect"><span>完美颠勺</span><span id="rc-perfect">0 次</span></div>
              <div class="r-row" id="rc-row-fever"><span>锅气爆发</span><span id="rc-fever">0 次</span></div>
              <div class="r-row"><span>王牌菜品</span><span id="rc-ace">-</span></div>
              <div id="rc-build"></div>
              <div class="r-row"><span>本局收入</span><span id="rc-coins">0 金币</span></div>
              <div class="sep"></div>
              <div class="r-loadout" id="rc-loadout"></div>
              <button class="r-dmg-toggle" id="btn-toggle-damage" type="button" aria-expanded="false">
                <span id="rc-dmg-summary">查看各菜品输出明细</span>
                <span class="r-dmg-arrow" aria-hidden="true">▼</span>
              </button>
              <div class="r-dmg-panel hidden" id="rc-damage-panel"></div>
              <div class="stamp" id="rc-title">夜市新锐摊主</div>
              <div class="barcode"></div><div class="sub" id="rc-challenge"></div>
              <div class="sub" id="rc-foot" style="margin-bottom:0">感谢光临 · 欢迎明天继续来吃</div>
            </div>
          </div>
          <div class="receipt-actions">
            <div id="replay-actions">
              <button class="btn btn-primary" id="btn-again" type="button">${ico(UI_ICONS.fire, 'ico-md')} 再来一摊</button>
              <button class="btn btn-secondary hidden" id="btn-endless" type="button">通宵挑战</button>
            </div>
            <button class="btn btn-reward-soft hidden" id="btn-double-coins" type="button">${ico(UI_ICONS.coin, 'ico-sm')} 回头客加赏 · 本局金币 ×2</button>
            <button class="btn btn-secondary btn-badge hidden" id="btn-upgrade-receipt" type="button">${ico(UI_ICONS.cart, 'ico-sm')} 去改造小吃车<span class="dot-new">可升级</span></button>
            <div class="btn-row">
              <button class="btn btn-secondary" id="btn-save-receipt" type="button">保存小票</button>
              <button class="btn btn-secondary" id="btn-home-receipt" type="button">返回首页</button>
            </div>
            <button class="btn btn-tip hidden" id="btn-reward-receipt" type="button">${ico(UI_ICONS.redpacket, 'ico-sm')} 请摊主加个餐</button>
          </div>
        </div>
      </div>

      <div id="revive-overlay" class="overlay hidden" style="z-index:32">
        <div class="modal-box" style="max-width:360px">
          <div class="modal-head">
            <h2 class="modal-title">摊位快忙不过来了</h2>
            <div class="modal-head-right">
              <span class="modal-meta" id="revive-hint">本局 1 次</span>
              <button class="modal-close" id="btn-close-revive-x" type="button" aria-label="跳过续摊">×</button>
            </div>
          </div>
          <div class="modal-body">
            <div class="revive-perks">
              <div class="revive-perk"><strong>回满耐心</strong><span>原地续摊</span></div>
              <div class="revive-perk"><strong>3 秒无敌</strong><span>护体缓冲</span></div>
              <div class="revive-perk"><strong>震飞全场</strong><span>立刻解围</span></div>
            </div>
          </div>
          <div class="modal-foot">
            <button class="btn btn-reward" id="btn-revive-go" type="button">${ico(UI_ICONS.fire, 'ico-md')} 再添一把火 · 免费续摊</button>
            <button class="btn btn-ghost" id="btn-revive-skip" type="button">直接收摊结算</button>
          </div>
        </div>
      </div>

      <div id="rank-overlay" class="overlay hidden" style="z-index:32">
        <div class="modal-box">
          <div class="modal-head">
            <h2 class="modal-title">夜市销冠排行榜</h2>
            <button class="modal-close" id="btn-close-rank-x" type="button" aria-label="关闭排行榜">×</button>
          </div>
          <div class="modal-body" id="rank-list"></div>
          <div class="modal-foot">
            <button class="btn btn-secondary" id="btn-close-rank" type="button">返回</button>
          </div>
        </div>
      </div>

      <div id="age-overlay" class="overlay hidden" style="z-index:34">
        <div class="modal-box" style="max-width:360px">
          <div class="modal-head">
            <h2 class="modal-title">适龄提示（8+）</h2>
            <button class="modal-close" id="btn-close-age-x" type="button" aria-label="关闭适龄提示">×</button>
          </div>
          <div class="modal-body age-body">
            <p>1. 本游戏是一款以中华夜市美食文化为主题的休闲动作生存小游戏，适用于年满 8 周岁及以上的用户，建议未成年人在家长监护下使用游戏产品。</p>
            <p>2. 本游戏画面采用 Q 版手绘卡通风格，不包含暴力、恐怖、赌博等不良内容，玩法积极健康，有助于了解地方美食文化。</p>
            <p>3. 本游戏无需账号登录，纯单机本地存档，不含任何实名外链或强制消费功能。</p>
          </div>
          <div class="modal-foot">
            <button class="btn btn-secondary" id="btn-close-age" type="button">返回</button>
          </div>
        </div>
      </div>

      <div id="receipt-preview-overlay" class="overlay hidden" style="z-index:35">
        <div class="receipt-preview-box">
          <div class="receipt-preview-head">
            <div class="receipt-preview-tip" id="receipt-preview-tip">长按下方小票保存到相册</div>
            <button class="modal-close" id="btn-close-receipt-preview-x" type="button" aria-label="关闭小票预览">×</button>
          </div>
          <div class="receipt-preview-frame">
            <img id="receipt-preview-img" class="receipt-preview-img" alt="夜市结算小票" />
          </div>
          <div class="receipt-share-actions hidden" id="receipt-share-actions">
            <button class="btn btn-primary" id="btn-share-receipt" type="button">分享战绩</button>
            <button class="btn btn-secondary" id="btn-post-note" type="button">发笔记晒单</button>
            <button class="btn btn-secondary" id="btn-save-album" type="button">存到相册</button>
          </div>
          <div class="btn-row" id="receipt-preview-actions">
            <button class="btn btn-primary" id="btn-download-receipt" type="button">下载图片</button>
            <button class="btn btn-secondary" id="btn-close-receipt-preview" type="button">返回</button>
          </div>
        </div>
      </div>

      <div id="shop-overlay" class="overlay hidden">
        <div class="modal-box">
          <div class="modal-head">
            <div class="modal-head-left">
              <h2 class="modal-title">小吃车改造</h2>
            </div>
            <div class="modal-head-right">
              <span class="modal-meta modal-meta-strong" id="shop-coins">${ico(UI_ICONS.coin, 'ico-sm')} 0</span>
              <button class="modal-close" id="btn-close-shop-x" type="button" aria-label="关闭改造弹窗">×</button>
            </div>
          </div>
          <div class="modal-body">
            <div id="shop-list" class="shop-list-stack"></div>
            <div id="prep-ban" class="prep-ban"></div>
          </div>
          <div class="modal-foot">
            <div class="shop-foot-row">
              <button class="shop-refund-btn hidden" id="btn-refund-shop" type="button">无损退回金币</button>
              <button class="btn btn-secondary" id="btn-close-shop" type="button">返回</button>
              <button class="btn btn-primary hidden" id="btn-start-from-shop" type="button">直接出摊</button>
            </div>
          </div>
        </div>
      </div>

      <div id="book-overlay" class="overlay hidden">
        <div class="modal-box">
          <div class="modal-head">
            <div class="modal-head-left">
              <h2 class="modal-title">中华夜市图鉴</h2>
            </div>
            <div class="modal-head-right">
              <span class="modal-meta" id="book-progress">0 / 8</span>
              <button class="modal-close" id="btn-close-book-x" type="button" aria-label="关闭图鉴弹窗">×</button>
            </div>
          </div>
          <div class="book-tabs" role="tablist">
            <button class="book-tab on" id="tab-book-recipes" type="button" role="tab" aria-selected="true">招牌菜谱</button>
            <button class="book-tab" id="tab-book-city" type="button" role="tab" aria-selected="false">城市风物</button>
          </div>
          <div class="modal-body has-fade">
            <div id="book-recipes-pane" class="book-pane">
              <div id="book-list" class="book-pane"></div>
            </div>
            <div id="book-city-pane" class="book-pane hidden">
              <div class="book-city-card" id="book-city-card">
                <div>
                  <div class="book-city-kicker"><span>${CURRENT_CITY.station}</span><span>·</span><span>${CURRENT_CITY.hashtag}</span></div>
                  <h3 class="book-city-title">${CURRENT_CITY.city} · ${CURRENT_CITY.mapName}</h3>
                </div>
                <div class="book-city-hook">${CURRENT_CITY.menuHook}</div>
                <div class="book-city-meta">
                  <div class="city-spec-row"><span class="city-spec-k">限定招牌菜</span><span class="city-spec-v">${CURRENT_CITY.dish}</span></div>
                  <div class="city-spec-row"><span class="city-spec-k">菜品效果</span><span class="city-spec-v">${CURRENT_CITY.dishEffect}</span></div>
                  <div class="city-spec-row"><span class="city-spec-k">守关博主</span><span class="city-spec-v">${CURRENT_CITY.bossName}</span></div>
                  <div class="city-spec-row"><span class="city-spec-k">风物地标</span><span class="city-spec-v">${CURRENT_CITY.culture.join(' · ')}</span></div>
                </div>
                <div class="book-city-lore">${CURRENT_CITY.lore}</div>
                <div class="stamp-board">
                  <div class="stamp-board-title">西湖打卡印章</div>
                  <div id="stamp-grid" class="stamp-grid"></div>
                </div>
              </div>
            </div>
          </div>
          <div class="modal-foot">
            <button class="btn btn-secondary" id="btn-close-book" type="button">返回</button>
          </div>
        </div>
      </div>
    </div>
  `;
}
