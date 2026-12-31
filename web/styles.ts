import { CARD_CROP, PRIMARY_BUTTON } from './meta';

function cardBackground([x, y, w, h]: readonly number[]) {
  return `background-size:${100 / w}% ${100 / h}%;background-position:${100 * x / (1 - w)}% ${100 * y / (1 - h)}%`;
}

export const STYLES = `
@font-face{font-family:"Smiley Sans";src:url("./fonts/smiley-sans-subset.woff2") format("woff2");font-weight:400 700;font-style:normal;font-display:swap}
@font-face{font-family:"Geist";src:url("./fonts/geist-latin.woff2") format("woff2");font-weight:100 900;font-style:normal;font-display:swap}
@font-face{font-family:"Geist Mono";src:url("./fonts/geist-mono-latin.woff2") format("woff2");font-weight:100 900;font-style:normal;font-display:swap}
/* 部分小工具容器会注入全局斜体，强制所有文字回归正体，避免标题与 HUD 文字歪斜 */
html,body,#app,button,input,span,div,h1,h2,h3,p,i,b,strong{font-style:normal!important}
:root{
  --font-display:"Smiley Sans","Geist",-apple-system,BlinkMacSystemFont,"PingFang SC","HarmonyOS Sans SC","Noto Sans CJK SC","Microsoft YaHei",sans-serif;
  --font-sans:"Geist",-apple-system,BlinkMacSystemFont,"SF Pro Text","PingFang SC","HarmonyOS Sans SC","MiSans","Noto Sans CJK SC","Hiragino Sans GB","Microsoft YaHei",sans-serif;
  --font-mono:"Geist Mono","SF Mono",ui-monospace,"PingFang SC","HarmonyOS Sans SC",monospace;
  --surface:#181311;
  --surface-soft:#231c18;
  --surface-hover:#2d241f;
  --ink:#f6f1ea;
  --ink-muted:#a89d93;
  --ink-faint:#7c7269;
  --paper-ink:#181818;
  --paper-muted:#6a6a6a;
  --accent:#e85a2a;
  --accent-hover:#f26b3d;
  --accent-soft:rgba(232,90,42,.16);
  --accent-ink:#ff9e75;
  --ok-soft:rgba(52,199,89,.14);
  --ok-ink:#6ee798;
  --glass:rgba(18,15,13,.74);
  --glass-strong:rgba(20,16,14,.84);
  --glass-hover:rgba(255,255,255,.10);
  --gold:#ffd65a;
  --warm:#ff8a3d;
  --red:#e85a2a;
  --green:#34c759;
  --text:#f6f1ea;
  --muted:#a89d93;
}
*{box-sizing:border-box;-webkit-tap-highlight-color:transparent;user-select:none}
html,body{margin:0;padding:0;width:100%;height:100%;overflow:hidden;background:#0e0c0b;color:var(--text);font-family:var(--font-sans);-webkit-font-smoothing:antialiased;-moz-osx-font-smoothing:grayscale}
#app{position:relative;width:100%;height:100%;display:flex;align-items:center;justify-content:center;background:radial-gradient(circle at 50% 20%,#241b16,#0c0a09 76%)}
#stage{position:relative;height:100%;aspect-ratio:750/1334;max-width:100vw;max-height:100vh;overflow:hidden;background:#161210;box-shadow:0 24px 64px rgba(0,0,0,.64)}
@media (max-aspect-ratio:750/1334){#stage{width:100vw;height:100vh;aspect-ratio:auto}}
canvas{display:block;width:100%;height:100%;touch-action:none}
button{font-family:inherit}
button:focus-visible{outline:2px solid var(--accent);outline-offset:2px}
.overlay{position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;padding:16px;background:rgba(12,10,9,.62);backdrop-filter:blur(14px);-webkit-backdrop-filter:blur(14px);z-index:20}
.hidden{display:none!important}

.menu-info{display:flex;justify-content:center}
.menu-info .menu-age-link,.modal-head .menu-age-link{padding:0 8px}
dialog{margin:auto;padding:0;border:none;width:min(404px,92%);background:transparent;color:var(--ink)}
dialog::backdrop{background:rgba(12,10,9,.76);backdrop-filter:blur(8px)}
dialog .modal-box{max-height:84vh;max-height:84dvh}
#updates .modal-foot{flex-direction:row}
#updates .btn{flex:1}
#updates time{color:var(--gold);font:600 14px var(--font-sans)}
#updates p{position:relative;margin:0;padding-left:16px;font:400 15px/1.6 var(--font-sans)}
#updates p::before{content:"";position:absolute;left:0;top:8px;width:6px;height:6px;border-radius:8px;background:var(--gold)}
#updates p+time{margin-top:8px;padding-top:16px;border-top:1px solid var(--surface-hover)}
#feedback textarea{background:var(--surface-soft);border:1px solid var(--surface-hover);border-radius:12px;resize:none;padding:12px;color:var(--ink);font:400 16px/1.5 var(--font-sans);user-select:text;-webkit-user-select:text;touch-action:auto}
#feedback textarea:focus{outline:1px solid var(--gold)}
#feedback small{text-align:right;color:var(--ink-muted)}
#feedback output{font-size:14px;line-height:1.5}
#feedback button:disabled{opacity:.48}
/* 全局轻反馈 Toast（漆木细金横签，零圆角胶囊） */
.toast{position:absolute;left:50%;top:calc(16px + env(safe-area-inset-top, 0px));transform:translateX(-50%) translateY(-8px);z-index:50;pointer-events:none;background:rgba(24,18,15,.96);color:#fff6e6;font-size:13px;font-weight:500;padding:8px 16px;border-radius:0;box-shadow:0 12px 28px rgba(0,0,0,.58),inset 0 0 0 1px rgba(255,214,90,.36);opacity:0;transition:opacity .2s,transform .2s;white-space:nowrap;font-variant-numeric:tabular-nums}
.toast.show{opacity:1;transform:translateX(-50%) translateY(0)}
.toast.menu-toast{top:calc(200px + env(safe-area-inset-top, 0px));transform:translateX(-50%) translateY(-8px)}
.toast.menu-toast.show{transform:translateX(-50%) translateY(0)}

/* 局内极简贴边 HUD */
.hud{position:absolute;inset:0;pointer-events:none;z-index:10;display:flex;flex-direction:column;justify-content:space-between;padding-bottom:calc(12px + env(safe-area-inset-bottom, 0px))}
.xp-dock{width:100%;padding-top:env(safe-area-inset-top, 0px);background:rgba(14,12,11,.88);flex-shrink:0}
.xp-strip{position:relative;width:100%;height:8px;background:rgba(255,255,255,.12);overflow:hidden}
.xp-fill{position:relative;width:100%;height:100%;transform-origin:left center;transform:scaleX(0);background:linear-gradient(90deg,#f59e0b 0%,#ffd65a 65%,#fff4bd 100%);will-change:transform}
.xp-strip.near .xp-fill{background:linear-gradient(90deg,#ff8a3d 0%,#fde047 60%,#ffffff 100%)}
.hud-top{display:flex;flex-direction:column;gap:8px;padding:8px 12px 12px;background:linear-gradient(180deg,rgba(14,12,11,.76) 0%,rgba(14,12,11,.32) 72%,rgba(14,12,11,0) 100%)}
.hud-row{display:flex;align-items:center;justify-content:space-between;gap:8px}
.hud-left-group{display:flex;align-items:center;gap:8px;min-width:0}
.lv-chip{background:#ffd65a;color:#181818;font-size:12px;font-weight:700;padding:4px 8px;border-radius:8px;flex-shrink:0;line-height:1.2;font-variant-numeric:tabular-nums}
.pill{background:rgba(22,17,15,.84);box-shadow:inset 0 1px 0 rgba(255,232,200,.08);border:none;border-radius:20px;padding:4px 12px;font-size:12px;font-weight:600;color:#ffffff;display:inline-flex;align-items:center;gap:4px;white-space:nowrap;flex-shrink:0;font-variant-numeric:tabular-nums}
.pill.clock-pill{font-size:14px;font-weight:600;letter-spacing:.02em;padding:4px 12px;background:#8c3023;color:#fff;font-variant-numeric:tabular-nums}
.pill.boss-time{background:rgba(196,42,30,.92);color:#ffffff}
.hud-actions{display:flex;gap:8px;flex-shrink:0}
/* 顶部右侧预留给小工具胶囊（退出/分享），可交互按钮一律靠左，避免被遮挡 */
.hud-actions-spacer{flex:1 1 auto;min-width:0}
.icon-btn{position:relative;pointer-events:auto;width:36px;height:36px;background:rgba(22,17,15,.84);box-shadow:inset 0 1px 0 rgba(255,232,200,.08);border:none;color:#ffffff;border-radius:20px;padding:0;font-size:14px;font-weight:600;cursor:pointer;white-space:nowrap;display:inline-flex;align-items:center;justify-content:center;gap:4px;transition:transform .12s,background .15s}
.icon-btn::after{content:"";position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);width:100%;height:100%;min-width:44px;min-height:44px}
.icon-btn:hover{background:rgba(255,255,255,.18)}
.icon-btn:active{transform:scale(.94)}
.icon-btn svg{width:16px;height:16px;fill:currentColor}
.mini-bars{display:grid;grid-template-columns:1.35fr 1fr;gap:8px}
.bar-wrap{position:relative;height:16px;border-radius:8px;background:rgba(14,12,11,.78);overflow:hidden}
.bar-fill{width:100%;height:100%;border-radius:8px;transform-origin:left center;will-change:transform}
.bar-text{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;font-size:11px;font-weight:600;color:#ffffff;text-shadow:0 1px 2px rgba(0,0,0,.85);letter-spacing:.01em;font-variant-numeric:tabular-nums}
.boss-bar{height:20px;background:rgba(48,16,12,.92)}
.hud-meta-row{position:relative;display:flex;align-items:flex-start;justify-content:space-between;gap:8px;min-height:0}
.equip-strip{display:flex;align-items:center;gap:4px;flex-wrap:wrap;max-width:74%}
.equip-cell{position:relative;width:32px;height:32px;border-radius:8px;background:var(--glass);border:none;display:flex;align-items:center;justify-content:center;flex-shrink:0;padding:0;pointer-events:auto;cursor:pointer;transition:transform .12s,background .15s}
.equip-cell:active{transform:scale(.92)}
.equip-cell.active-tip{background:rgba(255,214,90,.24);box-shadow:0 0 0 1.5px #ffd65a}
.equip-cell.spice{width:28px;height:28px;border-radius:16px;background:rgba(20,38,32,.84)}
.equip-cell.evo{background:linear-gradient(135deg,rgba(232,90,42,.55),rgba(255,214,90,.55));box-shadow:0 0 0 1.5px #ffd65a}
.equip-cell img{width:20px;height:20px;object-fit:contain}
.equip-cell.spice img{width:16px;height:16px}
.equip-lv{position:absolute;right:-4px;bottom:-4px;min-width:16px;height:16px;padding:0 4px;border-radius:8px;background:#181818;color:#ffd65a;font-size:10px;font-weight:700;line-height:16px;text-align:center;font-variant-numeric:tabular-nums}
.equip-cell.spice .equip-lv{color:#86efac}
.equip-cell.evo .equip-lv{background:#ffd65a;color:#181818}
.equip-div{width:8px;height:16px;flex-shrink:0}
.equip-tip{position:absolute;left:0;top:40px;z-index:16;pointer-events:auto;background:var(--surface);border:none;border-radius:12px;padding:12px 16px;font-size:14px;font-weight:600;color:var(--ink);box-shadow:0 16px 40px rgba(0,0,0,.48),inset 0 1px 0 rgba(255,228,196,.08);max-width:260px;line-height:1.45}
.equip-tip span{display:block;font-size:13px;font-weight:400;color:var(--ink-muted);margin-top:4px}
.hud-right-stack{display:flex;flex-direction:column;align-items:flex-end;gap:4px;flex-shrink:0}
.buff-bar{display:flex;align-items:center;gap:4px;flex-wrap:wrap}
.buff-pill{display:inline-flex;align-items:center;gap:4px;padding:4px 8px;border-radius:12px;background:rgba(28,18,12,.84);box-shadow:inset 0 0 0 1px rgba(255,214,90,.35);color:#fff4d6;font-size:11px;font-weight:600;font-variant-numeric:tabular-nums}
.buff-pill img{width:16px;height:16px;object-fit:contain}
.buff-pill.golden{background:rgba(232,90,42,.9);box-shadow:inset 0 0 0 1px rgba(255,224,102,.65);color:#ffffff}
.synergy-bar{display:flex;gap:4px;flex-wrap:wrap;justify-content:flex-end}
.syn-pill{font-size:11px;font-weight:600;padding:4px 8px;border-radius:8px;background:rgba(232,90,42,.88);color:#ffffff}
.combo-badge::after{content:"";position:absolute;bottom:0;left:12%;width:76%;height:4px;background:#fff6c5;transform-origin:left;transform:scaleX(var(--remaining,1))}
.combo-badge{position:relative;font-family:var(--font-display);background:linear-gradient(90deg,#ffd65a,#ff8a3d);color:#181818;font-weight:400;font-size:15px;letter-spacing:.04em;padding:4px 12px;border-radius:16px;box-shadow:0 4px 12px rgba(255,140,40,.35);font-variant-numeric:tabular-nums}
.combo-badge.t2{background:linear-gradient(135deg,#ff8a3d,#e85a2a);color:#ffffff}
.combo-badge.t3{background:linear-gradient(135deg,#ffd65a,#ff6b2b);color:#181818;box-shadow:0 0 16px rgba(255,214,90,.65)}
.hud-msg-slot{position:relative;height:32px;flex-shrink:0;pointer-events:none}
.notice{position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);max-width:96%;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;margin:0;background:rgba(232,90,42,.94);color:#ffffff;font-weight:600;font-size:13px;padding:4px 16px;border-radius:20px;box-shadow:0 8px 20px rgba(0,0,0,.3)}
.rival-banner{position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);max-width:96%;margin:0;background:rgba(22,17,15,.92);box-shadow:0 8px 24px rgba(0,0,0,.4),inset 0 1px 0 rgba(255,232,200,.08);border:none;border-radius:20px;padding:4px 16px 4px 8px;display:flex;align-items:center;gap:8px;white-space:nowrap}
.rival-banner img{width:24px;height:24px;border-radius:12px;background:rgba(255,255,255,.12);object-fit:contain;flex-shrink:0}
.rival-text{font-size:12px;line-height:1.3;color:#ffffff;font-weight:500;overflow:hidden;text-overflow:ellipsis}
.rival-name{color:#ff9b85;font-weight:600;margin-right:4px}
.danmaku-bar{position:absolute;inset:0;overflow:hidden;pointer-events:none}
.danmaku-item{position:absolute;top:50%;right:0;transform:translate3d(0,-50%,0);will-change:transform;white-space:nowrap;font-size:13px;font-weight:600;color:#ffffff;text-shadow:0 1px 4px rgba(0,0,0,.92)}
.hint-foot{align-self:center;font-size:12px;font-weight:400;color:rgba(255,255,255,.86);background:rgba(22,17,15,.82);box-shadow:inset 0 1px 0 rgba(255,232,200,.08);border:none;border-radius:20px;padding:8px 16px;margin-bottom:4px;transition:opacity .45s ease,transform .45s ease}
.hint-foot.fade-out{opacity:0;transform:translateY(8px)}
@keyframes glideThumb{0%,100%{transform:translate(-16px,0)}50%{transform:translate(16px,0)}}
@keyframes guidePulse{0%,100%{transform:scale(1);opacity:.65}50%{transform:scale(1.1);opacity:.3}}
.touch-guide{position:absolute;left:50%;bottom:calc(124px + env(safe-area-inset-bottom, 0px));transform:translateX(-50%);pointer-events:none;display:flex;flex-direction:column;align-items:center;gap:8px;transition:opacity .35s ease,transform .35s ease;z-index:11}
.touch-guide.fade-out{opacity:0;transform:translateX(-50%) translateY(8px)}
.touch-guide.step-dash .touch-guide-ring{display:none}
.touch-guide.step-dash{left:auto;right:16px;bottom:calc(116px + env(safe-area-inset-bottom, 0px));transform:none;align-items:flex-end}
.touch-guide.step-dash.fade-out{opacity:0;transform:translateY(8px)}
.touch-guide-ring{position:relative;width:72px;height:40px;border-radius:20px;border:1.5px dashed rgba(255,255,255,.5);background:rgba(18,15,13,.56);display:flex;align-items:center;justify-content:center}
.touch-guide-ring::after{content:"";position:absolute;inset:-4px;border-radius:24px;border:1.5px solid rgba(255,214,90,.32);animation:guidePulse 1.5s ease-in-out infinite}
.touch-guide-dot{width:16px;height:16px;border-radius:8px;background:radial-gradient(circle at 35% 30%,#fff5c2,#ff8a3d);box-shadow:0 0 12px rgba(255,168,72,.8);animation:glideThumb 1.5s ease-in-out infinite}
.touch-guide-label{font-size:13px;font-weight:500;color:#ffffff;background:rgba(22,17,15,.92);border:none;border-radius:20px;padding:8px 16px;white-space:nowrap}

/* 颠勺滑步按钮 + 环形冷却环 */
.dash-btn{pointer-events:auto;position:absolute;right:16px;bottom:calc(28px + env(safe-area-inset-bottom, 0px));width:76px;height:76px;border-radius:40px;border:none;background:radial-gradient(circle at 50% 28%,#c43d13,#942215 72%,#70160d);color:#fff;font-family:var(--font-display);font-weight:400;font-size:18px;letter-spacing:.06em;box-shadow:0 4px 12px rgba(0,0,0,.36);cursor:pointer;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:0;user-select:none;touch-action:none;transition:transform .12s,opacity .15s}
.dash-ladle{width:28px;height:28px;object-fit:contain;pointer-events:none}
.dash-btn:not(.cooling) .dash-ring,.dash-btn.kb-compact .dash-ladle,.dash-btn.cooling .dash-ladle,.dash-btn.perfect-ready .dash-ladle,.dash-btn:not(.cooling):not(.perfect-ready):not(.kb-compact) .dash-sub{display:none}
.dash-btn.kb-compact{width:56px;height:56px;right:16px;bottom:calc(20px + env(safe-area-inset-bottom, 0px));font-size:15px;box-shadow:0 6px 16px rgba(232,90,42,.36);opacity:.92}
.dash-btn.kb-compact .dash-ring{inset:-4px;width:64px;height:64px}
.dash-btn.kb-compact .dash-sub{font-size:10px}
.dash-btn:active{transform:scale(.92)}
.dash-btn.cooling{background:linear-gradient(180deg,#5b4a42,#3d312c);opacity:.78;box-shadow:0 4px 12px rgba(0,0,0,.32)}
.dash-ring{position:absolute;inset:-4px;width:84px;height:84px;pointer-events:none;transform:rotate(-90deg)}
.dash-ring-bg{fill:none;stroke:rgba(255,255,255,.22);stroke-width:4}
.dash-ring-fg{fill:none;stroke:#ffd65a;stroke-width:4;stroke-linecap:round;transition:stroke-dashoffset .08s linear}
@keyframes perfectPulse{0%,100%{transform:scale(1);box-shadow:0 0 0 0 rgba(255,224,102,.8),0 8px 24px rgba(255,214,90,.65)}50%{transform:scale(1.06);box-shadow:0 0 0 12px rgba(255,224,102,0),0 8px 28px rgba(255,214,90,.85)}}
.dash-btn.perfect-ready{background:linear-gradient(180deg,#ffe066,#f26532);color:#181818;animation:perfectPulse .7s ease-in-out infinite}
.dash-sub{font-family:var(--font-sans);font-size:11px;font-weight:600;letter-spacing:0;opacity:.92;font-variant-numeric:tabular-nums}

/* 图标尺寸 */
.ico{width:18px;height:18px;object-fit:contain;vertical-align:middle;flex-shrink:0}
.ico-xs{width:14px;height:14px;object-fit:contain;vertical-align:middle;flex-shrink:0}
.ico-sm{width:16px;height:16px;object-fit:contain;vertical-align:middle;flex-shrink:0}
.ico-md{width:24px;height:24px;object-fit:contain;vertical-align:middle;flex-shrink:0}
.ico-lg{width:36px;height:36px;object-fit:contain;vertical-align:middle;flex-shrink:0}

/* 首页：方案 B「画卷留白 · 独立大作电影感」（全屏手绘西湖夜景 + 左侧无框竖排文字菜单 + 零面板零胶囊） */
.menu-overlay{padding:0!important;justify-content:space-between!important;overflow-y:auto;overflow-x:hidden;background-color:#110d0b!important;background-image:linear-gradient(180deg,rgba(10,9,10,.72) 0%,rgba(10,9,10,.14) 26%,rgba(10,9,10,.02) 48%,rgba(10,9,10,.34) 78%,rgba(10,9,10,.92) 100%),radial-gradient(ellipse at 14% 72%,rgba(10,8,8,.84) 0%,rgba(10,8,8,.50) 38%,rgba(10,8,8,0) 70%),var(--home-photo,none)!important;background-position:center top,center center,center center!important;background-size:100% 100%,100% 100%,cover!important;background-repeat:no-repeat!important;backdrop-filter:none!important}
.menu-top{width:100%;max-width:460px;padding:calc(16px + env(safe-area-inset-top, 0px)) 20px 0;display:flex;flex-direction:column;align-items:center;gap:12px}
.menu-bar{width:100%;display:flex;justify-content:flex-start;align-items:center;gap:8px;min-height:32px}
.menu-bar-right{display:flex;align-items:center;gap:8px}
@keyframes coinBump{0%{transform:scale(1)}40%{transform:scale(1.08)}100%{transform:scale(1)}}
.menu-chip{position:relative;height:32px;background:transparent;border:none;border-radius:0;padding:0 12px 0 0;font-size:15px;font-weight:600;color:#ffe29a;display:inline-flex;align-items:center;gap:8px;white-space:nowrap;font-variant-numeric:tabular-nums;text-shadow:0 2px 8px rgba(0,0,0,.95)}
#steamer{z-index:50;background:transparent;backdrop-filter:none;-webkit-backdrop-filter:none}
#jar::before{content:'';width:12px;height:12px;background:linear-gradient(#ffd677 18%,#c96b27 20% 36%,#ffc261 38% 70%,#b94e23 75%);border-radius:8px;box-shadow:0 -4px 0 -2px #ffe4a0}
#stall-list{gap:0}
.stall-row{display:flex;align-items:center;justify-content:space-between;text-align:left;gap:8px;padding:8px 0;font-size:13px;line-height:1.5;color:#f6f1ea}
.stall-row span{color:#cbb7a5;font-size:12px}
.stall-row.done,.stall-row.done span{color:#83dba5}
.stall-row.head{font-size:16px;font-weight:600;color:#ffd889;padding:20px 0 8px}
.stall-row.head:first-child{padding-top:4px}
button.stall-row{border:none;background:#42281a;border-radius:12px;padding:12px}
button.stall-row span,#formula summary{color:#ffcc70}
#formula{font-size:14px;line-height:1.8}
#formula summary{cursor:pointer}
.choice-card .choice-badge.link{background:rgba(12,42,28,.9);color:#a5f5c2;white-space:pre;line-height:1.3;padding:4px;letter-spacing:0}
.choice-list.night-event{grid-template-columns:repeat(2,minmax(0,1fr));max-width:320px;gap:8px}
.choice-recommended{position:absolute;top:6%;left:12%;font-size:11px;font-weight:700;color:#35180a;background:#ffe37f;padding:4px 8px;border-radius:8px;z-index:3}
#btn-dash.teach{animation:teach .5s infinite alternate}
@keyframes teach{to{box-shadow:0 0 24px 8px #ffca50}}
.menu-chip.bump{animation:coinBump .4s ease}
.menu-coin-val{letter-spacing:.02em}
.menu-link{min-height:44px;height:40px;background:transparent;border:none;color:#ffffff;font-size:14px;font-weight:500;padding:0 16px;cursor:pointer;display:inline-flex;align-items:center;transition:color .15s,transform .12s;border-radius:0}
.menu-link:hover{color:#ffd65a}
.menu-link:active{transform:scale(.96)}
.menu-icon{position:relative;width:40px;height:40px;border-radius:0;background:transparent;border:none;display:inline-flex;align-items:center;justify-content:center;cursor:pointer;padding:0;transition:opacity .15s,transform .12s}
.menu-icon::after{content:"";position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);width:44px;height:44px}
.menu-icon:hover{opacity:.88}
.menu-icon:active{transform:scale(.94)}
.menu-hero{display:flex;flex-direction:column;align-items:center;text-align:center;gap:4px;padding-top:12px}
.city-option{display:grid;grid-template-columns:1fr auto;gap:8px;text-align:left;padding:16px;border-radius:16px;background:#37241a;color:#fff4dc;border:1px solid rgba(255,228,196,.16);cursor:pointer;font:inherit}
.city-option[aria-pressed=true]{background:#462b18;border-color:#ffce72}
.city-option b{font-size:18px;font-weight:600}
.city-option strong{color:#ffd889;font-size:13px;align-self:center}
.city-option span{grid-column:1/-1;color:#ead7bc;font-size:12px;line-height:1.5}
.city-option:disabled{background:#251d19;cursor:default}
.menu-kicker{cursor:pointer;background:transparent;border:none;padding:4px 8px;position:relative;font-family:inherit;font-size:12px;font-weight:500;letter-spacing:.30em;color:rgba(255,236,204,.82);text-shadow:0 1px 8px rgba(0,0,0,.92)}
.menu-kicker::after{content:"";position:absolute;inset:-8px 0}
.brand-title{margin:4px 0 0;font-family:var(--font-display);font-size:48px;font-weight:400;letter-spacing:.14em;color:#fffaf0;line-height:1.06;text-shadow:0 4px 24px rgba(0,0,0,.86),0 2px 0 rgba(95,25,10,.82);white-space:nowrap}
.menu-dish-note{margin:4px 0 0;font-size:12px;font-weight:500;color:rgba(255,242,222,.86);letter-spacing:.08em;text-shadow:0 2px 10px rgba(0,0,0,.96)}
.menu-dish-note b{color:#ffe29a;font-weight:600}
.menu-dock{width:100%;max-width:460px;padding:0 20px calc(12px + env(safe-area-inset-bottom, 0px));display:flex;flex-direction:column;gap:12px}
.menu-panel{width:100%;border-radius:0;padding:0;background:transparent;border:none;box-shadow:none;display:flex;flex-direction:column;align-items:flex-start;gap:8px}
.menu-play-block{display:flex;flex-direction:column;align-items:flex-start;gap:4px}
.dock-row{display:flex;align-items:center;gap:4px}
.diff-bar{display:flex;align-items:center;gap:12px;padding-left:20px}
.diff-tab{position:relative;min-height:36px;background:transparent;border:none;padding:4px 0;cursor:pointer;color:rgba(255,240,218,.56);display:inline-flex;align-items:center;justify-content:center;gap:4px;line-height:1.25;font-family:inherit;border-radius:0;text-shadow:0 1px 6px rgba(0,0,0,.95);transition:color .15s,transform .12s}
.diff-tab::after{content:"";position:absolute;left:-4px;right:-4px;top:-4px;bottom:-4px}
.diff-tab+.diff-tab::before{content:"·";position:absolute;left:-8px;top:50%;transform:translateY(-50%);color:rgba(255,240,218,.38);pointer-events:none}
.diff-tab:hover{color:rgba(255,246,232,.92)}
.diff-tab .diff-label{font-size:12px;font-weight:500;letter-spacing:.06em}
.diff-tab i{display:none}
.diff-tab.on{color:#ffd65a}
.diff-tab.on .diff-label{font-weight:600;box-shadow:inset 0 -1px 0 #ffd65a;padding-bottom:4px}
.diff-tab:active{transform:scale(.96)}
/* 首页备菜行：极简一行双图标直切，无卡片无描边 */
.chef-mark{width:36px;height:36px;border-radius:0;display:inline-flex;align-items:center;justify-content:center;flex-shrink:0;font-family:var(--font-display);font-size:16px;font-weight:700;color:#181311;background:#ffb25a}
.chef-mark.c1{background:#ff7a55}
.chef-mark.c2{background:#8fd0a8}
.chef-mark.c3{background:#f0c878}
.chef-mark.c4{background:#f0b4cc}
.chef-mark.c5{background:#ffe08a}
.starter-card.locked{opacity:.55;cursor:default}
.starter-card.locked:hover{background:var(--surface-soft)}
.starter-card.locked:active{transform:none}
.dock-loadout{padding-left:20px;gap:8px;flex-wrap:wrap}
.loadout-sep{color:rgba(255,232,196,.48);font-size:13px;pointer-events:none;text-shadow:0 2px 6px rgba(0,0,0,.95)}
.starter-pick{position:relative;flex:0 1 auto;min-width:0;min-height:44px;display:inline-flex;align-items:center;gap:4px;padding:4px 0;border-radius:0;border:none;background:transparent;cursor:pointer;font-family:inherit;text-align:left;transition:opacity .15s,transform .12s}
.starter-pick:hover .starter-pick-name{color:#ffd65a}
.starter-pick:active{transform:scale(.97)}
.starter-ico-wrap{position:relative;width:24px;height:24px;border-radius:0;background:transparent;display:inline-flex;align-items:center;justify-content:center;flex-shrink:0;overflow:visible}
.starter-ico-wrap img.starter-ico,.chef-ico-wrap img.chef-ico{width:24px;height:24px;object-fit:contain;filter:drop-shadow(0 2px 4px rgba(0,0,0,.9))}
.starter-pick-info{display:inline-flex;align-items:center;min-width:0}
.starter-pick-name{font-size:13px;font-weight:500;color:rgba(255,244,228,.88);line-height:1.25;white-space:nowrap;text-shadow:0 2px 8px rgba(0,0,0,.98);transition:color .15s}
#chef-sub{margin-left:4px;color:var(--gold);white-space:nowrap}
.starter-pick-sub{font-size:12px;font-weight:400;color:var(--ink-muted)}
.starter-pick-go{flex-shrink:0;display:inline-flex;align-items:center;gap:4px;font-size:15px;font-weight:500;color:#ffd65a;text-shadow:0 2px 6px rgba(0,0,0,.95)}
.starter-chev{font-style:normal;font-size:15px;line-height:1}
.starter-new{position:absolute;right:-4px;top:-4px;background:#c9372c;color:#ffffff;font-size:9px;font-weight:700;line-height:1;padding:0 4px;border-radius:0}
.starter-fresh-dot{width:6px;height:6px;border-radius:0;background:#e85a2a;transform:rotate(45deg);box-shadow:0 0 8px #e85a2a}
/* 主菜选择器：单层微抬暗块双列网格，内紧外松 */
.starter-picker-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px}
.starter-card{position:relative;display:flex;flex-direction:column;align-items:center;gap:8px;padding:16px 12px;border-radius:16px;border:none;background:var(--surface-soft);cursor:pointer;font-family:inherit;text-align:center;transition:background .15s,box-shadow .15s,transform .12s}
.starter-card:hover{background:var(--surface-hover)}
.starter-card:active{transform:scale(.97)}
.starter-card.on{background:#2f1d16;box-shadow:inset 0 0 0 2px var(--accent)}
.starter-card-ico{position:relative;width:48px;height:48px;display:flex;align-items:center;justify-content:center;flex-shrink:0}
.starter-card-ico img{width:48px;height:48px;object-fit:contain}
#chef-overlay .modal-box{max-height:96%}
#chef-picker-grid{grid-template-columns:1fr;gap:8px}
#chef-picker-grid .starter-card{flex-direction:row;gap:8px;text-align:left;padding:8px}
#chef-picker-grid .starter-card-ico,#chef-picker-grid .chef-portrait{width:60px;height:60px}
#chef-picker-grid .starter-card-body{align-items:flex-start}
#chef-picker-grid .starter-card.locked{opacity:.82}
.starter-card-body{width:100%;min-width:0;display:flex;flex-direction:column;align-items:center;gap:4px}
.starter-card-name{font-size:15px;font-weight:600;color:var(--ink);line-height:1.3;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:100%}
.starter-card-role{font-size:12px;font-weight:400;color:var(--ink-muted);line-height:1.4;max-width:100%}
.starter-card-trait{font-size:12px;font-weight:600;color:var(--accent-ink);line-height:1.3}
.starter-card-tag{position:absolute;right:12px;top:12px;padding:4px 8px;border-radius:8px;background:var(--accent);color:#ffffff;font-size:11px;font-weight:600;line-height:1.1}
.menu-goal{min-width:232px;background:none;border:none;padding:4px 0 4px 20px;font-size:12px;font-weight:500;line-height:1.4;color:#ffefd6;text-align:left;text-shadow:0 1px 4px #160d08;font-variant-numeric:tabular-nums;cursor:pointer}
/* 首页用亮金文字，弹窗主按钮用白字。 */
.btn{width:100%;min-height:48px;border:none;border-radius:14px;padding:12px 16px;font-size:15px;font-weight:600;letter-spacing:.02em;cursor:pointer;transition:transform .12s,background .15s,opacity .15s;display:inline-flex;align-items:center;justify-content:center;gap:8px}
.btn:active{transform:scale(.97)}
.btn-primary{font-family:var(--font-display);font-size:18px;font-weight:400;letter-spacing:.08em;background:linear-gradient(180deg,${PRIMARY_BUTTON.top},${PRIMARY_BUTTON.bottom});color:#ffffff;box-shadow:0 6px 20px rgba(232,90,42,.34)}
.btn-primary:hover{filter:brightness(1.06)}
.btn-start-main{position:relative;min-height:48px;padding:4px 8px 4px 20px;border:none;border-radius:0;background:transparent;cursor:pointer;display:inline-flex;align-items:center;gap:12px;font-family:var(--font-display);font-size:32px;font-weight:400;letter-spacing:.14em;color:#ffd65a;text-shadow:0 2px 0 rgba(105,28,8,.95),0 0 22px rgba(255,160,50,.45),0 4px 16px rgba(0,0,0,.95);transition:transform .14s ease,color .15s}
.btn-start-main:hover{color:#fff0a8;transform:translateX(4px)}
.btn-start-main:active{transform:scale(.97)}
.btn-reward{font-family:var(--font-display);font-size:18px;font-weight:400;letter-spacing:.06em;background:linear-gradient(180deg,#f26532,#d64518);color:#ffffff}
.btn-reward:hover{filter:brightness(1.06)}
.btn-reward-soft{min-height:44px;padding:8px 16px;font-size:14px;font-weight:600;background:rgba(255,214,90,.18);color:#ffe49c;border:none}
.btn-reward-soft:hover{background:rgba(255,214,90,.26)}
.btn-tip{min-height:40px;padding:8px 16px;font-size:13px;font-weight:500;background:rgba(243,200,122,.1);color:#f3c87a;border:1px solid rgba(243,200,122,.28)}
.btn-tip:hover{background:rgba(243,200,122,.18);color:#ffe8b8}
.btn-secondary{background:var(--surface-soft);color:var(--ink);font-weight:500}
.btn-secondary:hover{background:var(--surface-hover)}
.btn-ghost{background:transparent;color:var(--ink-muted);padding:12px 16px;font-size:14px;font-weight:500}
.btn-ghost:hover{color:var(--ink);background:var(--surface-soft)}
.btn-row{width:100%;display:grid;grid-template-columns:1fr 1fr;gap:8px}
.btn-badge{position:relative}
.dot-new{background:var(--accent);color:#ffffff;font-size:11px;font-weight:600;padding:4px 8px;border-radius:8px;line-height:1.1;flex-shrink:0}
.dock-links{display:flex;flex-direction:column;align-items:flex-start;gap:0;padding-left:20px}
.dock-link{position:relative;min-height:44px;background:transparent;border:none;padding:4px 12px 4px 0;color:rgba(255,248,238,.92);font-size:16px;font-weight:500;letter-spacing:.10em;cursor:pointer;display:inline-flex;align-items:center;justify-content:flex-start;gap:8px;white-space:nowrap;text-shadow:0 2px 10px rgba(0,0,0,.98);transition:color .15s,transform .14s;border-radius:0}
.dock-link:hover{color:#ffd65a;transform:translateX(4px)}
.dock-link:active{transform:scale(.97)}
.dock-link-count{font-size:12px;font-weight:400;letter-spacing:.02em;color:rgba(255,220,160,.78);font-variant-numeric:tabular-nums}
.upgrade-tag{width:6px;height:6px;border-radius:0;background:#e85a2a;transform:rotate(45deg);box-shadow:0 0 8px #e85a2a;display:inline-block;flex-shrink:0}
.menu-footer{width:100%;display:flex;flex-direction:column;gap:4px}
.menu-foot-row{width:100%;display:flex;align-items:flex-end;justify-content:space-between;gap:8px}
.menu-age-badge{position:relative;width:28px;height:36px;padding:0;border:none;background:none;cursor:pointer;filter:drop-shadow(0 2px 6px rgba(0,0,0,.85));transition:transform .14s ease;flex-shrink:0}
.menu-age-badge::after{content:"";position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);width:44px;height:44px}
.menu-age-badge img{width:100%;height:100%;display:block}
.menu-age-badge:hover{transform:scale(1.06)}
.menu-age-badge:active{transform:scale(.94)}
.menu-info{display:flex;align-items:center;justify-content:flex-end;flex-wrap:wrap;gap:4px}
.health-advice{font-size:10px;line-height:1.45;color:rgba(255,244,230,.44);text-align:center;text-shadow:0 1px 4px rgba(0,0,0,.95);padding:0 4px}
.menu-age-link{position:relative;min-height:44px;padding:0 8px;background:none;border:none;color:rgba(255,242,226,.76);font-size:12px;font-weight:500;letter-spacing:.02em;cursor:pointer;display:inline-flex;align-items:center;justify-content:center;gap:4px;text-shadow:0 1px 6px rgba(0,0,0,.95);transition:color .15s}
.menu-age-link:hover{color:#ffd65a}
.menu-sound-link{color:rgba(255,232,190,.88)}
.menu-sound-link.is-muted{color:rgba(246,241,234,.46)}
.menu-sound-link.is-muted img{opacity:.52}
#btn-age-tip{display:none}
@media (max-width:420px){
  .hud-row{gap:4px}
  .pill{padding:4px 8px;font-size:12px}
  .brand-title{font-size:44px}
  .hint-foot{align-self:flex-start;margin-left:12px;max-width:calc(100% - 92px);padding:8px 12px}
}

/* 通用独立游戏暖夜弹窗（22px 得意黑标题 + 内紧外松 4px 栅格 + 单层微抬内容块，零嵌套描边） */
.modal-box{width:100%;max-width:404px;background:var(--surface);border:none;border-radius:24px;display:flex;flex-direction:column;max-height:86%;overflow:hidden;box-shadow:0 24px 64px rgba(0,0,0,.68),inset 0 1px 0 rgba(255,228,196,.08);color:var(--ink)}
.modal-head{display:flex;align-items:center;justify-content:space-between;gap:12px;padding:20px 20px 12px;border-bottom:none;flex-shrink:0;background:var(--surface)}
.modal-head-left{display:flex;align-items:center;gap:8px;min-width:0}
.modal-head-right{display:flex;align-items:center;gap:8px;flex-shrink:0}
.modal-title{margin:0;font-family:var(--font-display);font-size:22px;font-weight:400;color:var(--ink);letter-spacing:.04em;line-height:1.2;white-space:nowrap}
.modal-meta{display:inline-flex;align-items:center;gap:4px;font-size:13px;font-weight:500;color:var(--ink-muted);white-space:nowrap;font-variant-numeric:tabular-nums}
.modal-meta-strong{color:var(--gold);font-weight:600;font-size:14px}
.modal-icon-btn{position:relative;width:36px;height:36px;border-radius:20px;border:none;background:var(--surface-soft);color:var(--ink-muted);cursor:pointer;display:inline-flex;align-items:center;justify-content:center;padding:0;transition:background .15s,transform .12s}
.modal-icon-btn::after{content:"";position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);width:44px;height:44px}
.modal-icon-btn:hover{background:var(--surface-hover)}
.modal-icon-btn:active{transform:scale(.92)}
.modal-close{position:relative;width:36px;height:36px;border-radius:20px;border:none;background:var(--surface-soft);color:var(--ink-muted);font-size:20px;font-weight:400;line-height:1;cursor:pointer;display:inline-flex;align-items:center;justify-content:center;transition:background .15s,color .15s,transform .12s}
.modal-close::after{content:"";position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);width:44px;height:44px}
.modal-close:hover{background:var(--surface-hover);color:var(--ink)}
.modal-close:active{transform:scale(.92)}
.modal-body{position:relative;flex:1;overflow-y:auto;padding:4px 20px 16px;display:flex;flex-direction:column;gap:12px;scrollbar-width:thin;scrollbar-color:rgba(255,228,196,.18) transparent}
.modal-body.has-fade{mask-image:linear-gradient(180deg,#000 0%,#000 calc(100% - 20px),transparent 100%);-webkit-mask-image:linear-gradient(180deg,#000 0%,#000 calc(100% - 20px),transparent 100%);padding-bottom:24px}
.modal-body::-webkit-scrollbar{width:4px}
.modal-body::-webkit-scrollbar-track{background:transparent}
.modal-body::-webkit-scrollbar-thumb{background:rgba(255,228,196,.18);border-radius:8px}
.modal-body::-webkit-scrollbar-thumb:hover{background:rgba(255,228,196,.32)}
.modal-foot{padding:12px 20px 20px;border-top:none;flex-shrink:0;background:var(--surface);display:flex;flex-direction:column;gap:8px}

/* 中式夜市「白银竹牌 · 鎏金灯笼 · 棱彩翼冠」手绘素材三选一 */
@keyframes plaqueIn{from{opacity:0;transform:translateY(20px) scale(.94)}to{opacity:1;transform:translateY(0) scale(1)}}
@keyframes sheenSweep{0%{transform:translateX(-170%) skewX(-22deg)}36%,100%{transform:translateX(300%) skewX(-22deg)}}
@keyframes prismAura{0%,100%{filter:drop-shadow(0 0 12px rgba(96,238,255,.42))}50%{filter:drop-shadow(0 0 16px rgba(242,116,222,.52))}}
@keyframes cardPick{0%{transform:scale(1)}45%{transform:scale(1.05) translateY(-4px);filter:brightness(1.18)}100%{transform:scale(1.02) translateY(-2px);filter:brightness(1.1)}}
#level-overlay{padding:16px 8px!important;background:rgba(12,10,9,.82)!important;backdrop-filter:blur(12px)!important;-webkit-backdrop-filter:blur(12px)!important}
.hex-wrap{width:100%;max-width:444px;display:flex;flex-direction:column;align-items:center;gap:16px}
.hex-banner{width:100%;display:flex;flex-direction:column;align-items:center;gap:8px}
.hex-head-line{width:100%;display:flex;align-items:center;justify-content:center;gap:12px}
.hex-title{margin:0;font-family:var(--font-display);font-size:28px;font-weight:400;letter-spacing:.12em;color:#fff8ec;text-shadow:0 2px 12px rgba(0,0,0,.55);white-space:nowrap}
.hex-sub-row{display:flex;align-items:center;justify-content:center;gap:8px;flex-wrap:wrap}
.hex-lv-tag{font-size:12px;font-weight:700;color:#181818;background:#ffd65a;padding:4px 12px;border-radius:12px;font-variant-numeric:tabular-nums}
#level-capacity{font-size:12px;font-weight:600;color:#ffe7b5}
#level-capacity:empty{display:none}
.hex-loadout{display:flex;align-items:center;gap:4px;flex-wrap:wrap;justify-content:center}
.choice-list{width:100%;display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:4px;align-items:stretch}
.choice-card{position:relative;overflow:visible;width:100%;min-height:272px;padding:84px 12px 24px;border:none;border-radius:0;color:#f4f8ff;cursor:pointer;display:flex;flex-direction:column;align-items:center;justify-content:flex-start;text-align:center;gap:4px;transition:transform .16s ease,filter .18s,opacity .16s;animation:plaqueIn .25s cubic-bezier(.22,1,.36,1) both;background-color:transparent;background-position:center;background-size:100% 100%;background-repeat:no-repeat}
.choice-card:nth-child(2){animation-delay:.05s}
.choice-card:nth-child(3){animation-delay:.1s}
.choice-card:hover{transform:translateY(-4px);filter:brightness(1.08)}
.choice-card:active{transform:scale(.96)}
.choice-card.picked{animation:cardPick .18s ease forwards!important;z-index:4}
.choice-card.dimmed{opacity:.35;transform:scale(.95);pointer-events:none}
.card-sheen{position:absolute;inset:18.5% 12.5% 7% 12.5%;border-radius:8px;overflow:hidden;pointer-events:none;z-index:1}
.card-sheen::after{content:"";position:absolute;top:-20%;bottom:-20%;left:0;width:46%;background:linear-gradient(90deg,transparent,rgba(206,238,255,.16),transparent);opacity:0}
.choice-card:hover .card-sheen::after{opacity:.75;animation:sheenSweep 1.6s ease-in-out infinite}
.choice-card.tier-silver{background-image:url('./sprites/ui/card_silver.png');${cardBackground(CARD_CROP.silver)}}
.choice-card.tier-gold{background-image:url('./sprites/ui/card_gold.png');${cardBackground(CARD_CROP.gold)};filter:drop-shadow(0 0 12px rgba(255,196,68,.3))}
.choice-card.tier-gold:hover{filter:brightness(1.08) drop-shadow(0 0 16px rgba(255,204,76,.44))}
.choice-card.tier-gold .card-sheen::after{opacity:1;background:linear-gradient(90deg,transparent,rgba(255,232,148,.22),transparent);animation:sheenSweep 3.8s ease-in-out infinite}
.choice-card.tier-prism{background-image:url('./sprites/ui/card_prism.png');${cardBackground(CARD_CROP.prism)};animation:plaqueIn .25s cubic-bezier(.22,1,.36,1) both,prismAura 2.4s ease-in-out infinite}
.choice-card.tier-prism:hover{filter:brightness(1.08) drop-shadow(0 0 20px rgba(130,236,255,.55))}
.choice-card.tier-prism .card-sheen::after{opacity:1;background:linear-gradient(90deg,transparent,rgba(104,242,255,.24),rgba(220,136,255,.26),rgba(255,152,226,.22),transparent);animation:sheenSweep 2.3s ease-in-out infinite}
.choice-badge{position:absolute;top:22%;transform:translateY(-50%);z-index:2;font-size:11px;font-weight:600;padding:4px 8px;border-radius:8px;letter-spacing:.02em;background:rgba(164,212,238,.18);color:#d8f1ff;line-height:1.1;font-variant-numeric:tabular-nums}
.tier-gold .choice-badge{background:#513214;color:#ffe9a8}
.tier-prism .choice-badge{background:#493263;color:#fff}
.choice-ico-wrap{position:relative;z-index:2;width:48px;height:48px;display:flex;align-items:center;justify-content:center;flex-shrink:0}
.choice-ico-wrap::before{content:"";position:absolute;inset:-4px;border-radius:28px;filter:blur(10px);opacity:.38;pointer-events:none;background:#7ec4e4}
.tier-gold .choice-ico-wrap::before{background:#ffb836;opacity:.52}
.tier-prism .choice-ico-wrap::before{background:conic-gradient(#5cf2ff,#c684ff,#ff7ad9,#ffe680,#5cf2ff);opacity:.78}
.choice-ico{position:relative;width:48px;height:48px;border-radius:24px;background:rgba(12,18,24,.52);display:flex;align-items:center;justify-content:center;flex-shrink:0}
.tier-gold .choice-ico{background:rgba(28,16,10,.52)}
.tier-prism .choice-ico{background:rgba(24,14,44,.52)}
.choice-name{position:relative;z-index:2;width:100%;min-width:0;font-size:14px;font-weight:700;line-height:1.25;color:#ffffff;overflow-wrap:anywhere}
.tier-gold .choice-name{color:#fff0c4}
.tier-prism .choice-name{color:#ffffff}
.choice-desc{position:relative;z-index:2;width:100%;min-width:0;font-size:13px;color:#dceef8;line-height:1.4;font-weight:400;white-space:pre-line;word-break:normal;overflow-wrap:anywhere;text-align:center;flex:1;font-variant-numeric:tabular-nums}
.tier-gold .choice-desc{color:rgba(250,235,204,.88)}
.tier-prism .choice-desc{color:rgba(240,230,255,.9)}
.key-cap{font-size:11px;font-weight:700;min-width:20px;height:20px;padding:0 4px;border-radius:8px;background:rgba(24,24,24,.84);color:#ffd65a;display:inline-flex;align-items:center;justify-content:center;font-variant-numeric:tabular-nums}
.card-key-corner{position:absolute;right:12%;top:6%;z-index:3}
@media (min-width:420px){.choice-list{gap:8px}.choice-card{min-height:292px;padding:92px 16px 28px;gap:8px}.choice-ico-wrap,.choice-ico{width:52px;height:52px}.choice-name{font-size:15px}.choice-desc{font-size:13px;line-height:1.4}}
.reroll-bar{display:flex;align-items:center;justify-content:center}
.reroll-btn{position:relative;min-width:48px;height:48px;padding:0 20px;border-radius:24px;border:none;background:var(--surface-soft);color:var(--ink);font-size:14px;font-weight:600;cursor:pointer;display:inline-flex;align-items:center;justify-content:center;gap:8px;box-shadow:0 12px 28px rgba(0,0,0,.48),inset 0 1px 0 rgba(255,228,196,.08);transition:transform .12s,background .15s}
.reroll-btn.ad-reroll{background:var(--accent);color:#ffffff}
.reroll-btn:hover{background:var(--surface-hover)}
.reroll-btn.ad-reroll:hover{background:var(--accent-hover)}
.reroll-btn:active{transform:scale(.95)}
.reroll-btn svg{width:16px;height:16px;stroke:currentColor;fill:none;stroke-width:2.2;stroke-linecap:round;stroke-linejoin:round;flex-shrink:0}
.reroll-count{min-width:20px;height:20px;padding:0 8px;border-radius:12px;background:rgba(255,214,90,.18);color:#ffd65a;font-size:12px;font-weight:700;line-height:20px;text-align:center;font-variant-numeric:tabular-nums}
.reroll-btn.ad-reroll .reroll-count{background:rgba(255,255,255,.22);color:#ffffff}

/* 改造商店 & 销冠榜 & 图鉴（单层微抬暗块，内紧外松，零嵌套描边） */
@keyframes shopFlash{0%{background:#352218}100%{background:var(--surface-soft)}}
.shop-list-stack{display:flex;flex-direction:column;gap:8px}
.shop-item{background:var(--surface-soft);border:none;border-radius:16px;padding:12px 12px 12px 16px;display:flex;align-items:center;justify-content:space-between;gap:12px}
.shop-item.just-bought{animation:shopFlash .6s ease}
.shop-info{flex:1;min-width:0;display:flex;flex-direction:column;gap:4px}
.shop-title-row{display:flex;align-items:center;gap:8px}
.shop-name{font-size:15px;font-weight:600;color:var(--ink);line-height:1.25}
.shop-lv{font-size:12px;font-weight:500;color:var(--ink-muted);font-variant-numeric:tabular-nums}
.shop-pips{display:flex;gap:4px;margin:4px 0 0}
.shop-pip{width:16px;height:4px;border-radius:8px;background:rgba(255,245,235,.12)}
.shop-pip.on{background:var(--accent)}
.shop-stat{font-size:13px;font-weight:400;color:var(--ink-muted);line-height:1.35;margin-top:4px;font-variant-numeric:tabular-nums}
.shop-stat strong{color:var(--gold);font-weight:600}
.buy-btn{min-height:44px;border:none;border-radius:12px;padding:0 12px;min-width:104px;font-size:13px;font-weight:600;cursor:pointer;background:var(--accent);color:#ffffff;white-space:nowrap;display:inline-flex;align-items:center;justify-content:center;transition:transform .12s,background .15s;font-variant-numeric:tabular-nums}
.buy-btn:hover{background:var(--accent-hover)}
.buy-btn:active{transform:scale(.96)}
.buy-btn.lack{background:rgba(255,245,235,.06);color:var(--ink-muted);font-weight:500}
.buy-btn.lack:hover{background:rgba(255,245,235,.12);color:var(--ink)}
.buy-btn:disabled{background:rgba(255,245,235,.06);color:var(--ink-muted);cursor:default}
.buy-btn.maxed{background:var(--ok-soft);color:var(--ok-ink)}
.shop-refund-btn{min-height:48px;padding:0 16px;border-radius:14px;background:var(--accent-soft);border:none;color:var(--accent-ink);font-size:14px;font-weight:600;cursor:pointer;white-space:nowrap;transition:background .15s,transform .12s;font-variant-numeric:tabular-nums}
.shop-refund-btn:hover{background:rgba(232,90,42,.24)}
.shop-refund-btn:active{transform:scale(.96)}
.shop-foot-row{display:flex;gap:8px;width:100%}
.shop-foot-row .btn{flex:1}

.rank-item{background:var(--surface-soft);border:none;border-radius:16px;padding:12px 16px;display:flex;align-items:center;justify-content:space-between;gap:12px}
.rank-left{display:flex;align-items:center;gap:12px;min-width:0}
.rank-meta{min-width:0;display:flex;flex-direction:column;gap:4px}
.rank-title-row{display:flex;align-items:center;gap:8px;min-width:0}
.rank-title{font-size:15px;font-weight:600;color:var(--ink);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.rank-grade{font-size:11px;font-weight:700;color:var(--accent-ink);background:var(--accent-soft);padding:4px 8px;border-radius:8px;line-height:1;flex-shrink:0}
.rank-sub{font-size:12px;font-weight:400;color:var(--ink-muted)}
.rank-right{text-align:right;flex-shrink:0;display:flex;flex-direction:column;gap:4px;font-variant-numeric:tabular-nums}
.rank-fed{font-size:15px;font-weight:700;color:var(--gold)}
.rank-coins{font-size:12px;font-weight:400;color:var(--ink-muted)}
.rank-idx{width:28px;height:28px;border-radius:16px;background:rgba(255,245,235,.08);color:var(--ink-muted);font-size:13px;font-weight:700;display:inline-flex;align-items:center;justify-content:center;flex-shrink:0;font-variant-numeric:tabular-nums}
.rank-idx.top1{background:#ffd65a;color:#181818}
.rank-idx.top2{background:#d9dfe6;color:#181818}
.rank-idx.top3{background:#f0bc8c;color:#181818}

/* 图鉴：分段控件 + 单层微抬菜谱块（内部零嵌套盒） + 城市规格块 */
.book-tabs{display:grid;grid-template-columns:1fr 1fr;gap:4px;margin:0 20px 12px;padding:4px;border-radius:14px;background:var(--surface-soft);flex-shrink:0}
.book-tab{min-height:40px;border-radius:10px;border:none;background:transparent;color:var(--ink-muted);font-size:14px;font-weight:500;cursor:pointer;transition:background .15s,color .15s,box-shadow .15s}
.book-tab.on{background:#342a24;color:var(--ink);font-weight:600;box-shadow:0 2px 8px rgba(0,0,0,.28)}
.book-pane{display:flex;flex-direction:column;gap:12px}
.book-item{background:var(--surface-soft);border:none;border-radius:16px;padding:12px 16px;display:flex;flex-direction:column;align-items:stretch;gap:8px}
.book-item.locked{opacity:.84}
.book-head{display:flex;width:100%;justify-content:space-between;align-items:center;gap:12px}
.book-name{font-size:15px;font-weight:600;color:var(--ink);display:inline-flex;align-items:center;gap:8px}
.book-item.locked .book-name{color:var(--ink-muted)}
.book-status{font-size:12px;font-weight:500;color:var(--ink-muted);white-space:nowrap}
.book-status.lit{color:var(--ok-ink);font-weight:600}
.book-unlock-pill{display:flex;align-items:flex-start;gap:8px;font-size:13px;font-weight:500;color:var(--accent-ink);line-height:1.4}
.book-unlock-pill span{flex:1;min-width:0;overflow-wrap:break-word;word-break:break-word}
.book-unlock-pill img{flex-shrink:0}
.book-recipe{display:flex;align-items:center;gap:8px;flex-wrap:wrap;font-size:13px;font-weight:400;color:var(--ink-muted);line-height:1.4}
/* 配方三段独立成行，图标与文字对齐且允许长文案换行，避免被挤出截断 */
.book-recipe-grid{display:grid;grid-template-columns:1fr;gap:8px}
.book-ing{display:flex;align-items:center;gap:8px;min-width:0}
.book-ing img{flex-shrink:0}
.book-ing span{min-width:0;overflow-wrap:break-word;word-break:break-word;line-height:1.4}
.book-effect{font-size:13px;color:var(--ink);font-weight:500;line-height:1.5;text-wrap:pretty}
.book-lore{font-size:13px;font-weight:400;color:var(--ink-muted);line-height:1.6;text-wrap:pretty}
.book-banner{font-size:13px;color:var(--ink-muted);background:var(--surface-soft);border-radius:12px;padding:12px 16px;text-align:center;font-weight:500}
.book-city-card{display:flex;flex-direction:column;gap:16px;padding:4px 0}
.book-city-kicker{display:flex;align-items:center;gap:8px;font-size:13px;font-weight:600;color:var(--accent-ink)}
.book-city-title{margin:4px 0 0;font-family:var(--font-display);font-size:24px;font-weight:400;color:var(--ink);letter-spacing:.04em;line-height:1.2}
.book-city-hook{font-size:14px;font-weight:500;color:var(--ink);line-height:1.5}
.book-city-meta{display:flex;flex-direction:column;gap:8px;background:var(--surface-soft);border-radius:16px;padding:12px 16px}
.city-spec-row{display:flex;align-items:baseline;justify-content:space-between;gap:12px;font-size:13px;line-height:1.45}
.city-spec-k{color:var(--ink-muted);font-weight:400;flex-shrink:0}
.city-spec-v{color:var(--ink);font-weight:500;text-align:right}
.book-city-lore{font-size:13px;font-weight:400;color:var(--ink-muted);line-height:1.7;text-wrap:pretty}
.stamp-board{display:flex;flex-direction:column;gap:12px}
.stamp-board-title{font-size:14px;font-weight:600;color:var(--ink)}
.stamp-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px}
.stamp-seal{display:flex;flex-direction:column;align-items:center;gap:8px;min-height:96px;padding:12px 8px;border-radius:16px;background:var(--surface-soft)}
.stamp-mark{position:relative;width:52px;height:52px;border-radius:26px;display:flex;align-items:center;justify-content:center;font-family:var(--font-display);font-size:20px;color:rgba(246,241,234,.58);background-image:url('./sprites/ui/stamp_seal.png');background-size:contain;background-position:center;background-repeat:no-repeat;filter:grayscale(.75) brightness(.85);opacity:.56;transition:transform .2s,opacity .2s}
.stamp-seal.on{background:#2d1915;box-shadow:inset 0 0 0 1px rgba(229,77,34,.45)}
.stamp-seal.on .stamp-mark{color:#c9372c;filter:none;opacity:1;transform:rotate(-5deg)}
.stamp-name{font-size:12px;font-weight:500;color:var(--ink-muted);text-align:center;line-height:1.35}
.stamp-seal.on .stamp-name{color:#ffe4a0;font-weight:600}
.prep-ban{margin-top:16px;display:flex;flex-direction:column;gap:8px;padding:12px;border-radius:16px;background:var(--surface-soft)}
.prep-ban-title{font-size:14px;font-weight:600;color:var(--ink)}
.prep-ban-note{font-size:13px;font-weight:400;color:var(--ink-muted);line-height:1.5}
.prep-ban-grid{display:flex;flex-wrap:wrap;gap:8px}
.prep-chip{min-height:44px;padding:8px 12px;border:0;border-radius:16px;background:rgba(255,244,230,.08);color:var(--ink);font-size:13px;font-weight:500}
.prep-chip.on{background:#c9372c;color:#ffffff}

/* 复活弹窗：三栏效果块 */
.revive-perks{display:grid;grid-template-columns:repeat(3,1fr);gap:8px;padding:4px 0}
.revive-perk{background:var(--surface-soft);border:none;border-radius:16px;padding:12px 8px;text-align:center;display:flex;flex-direction:column;align-items:center;gap:4px}
.revive-perk strong{font-size:15px;font-weight:600;color:var(--gold)}
.revive-perk span{font-size:12px;font-weight:400;color:var(--ink-muted)}

/* 暂停构筑复盘面板：当前摊主卡 + 一整块数据总览条 + 紧致装备行 */
.pause-chef-bar{display:flex;align-items:center;gap:12px;background:var(--surface-soft);border-radius:16px;padding:12px 16px}
.pause-chef-bar img{width:40px;height:40px;object-fit:contain;flex-shrink:0}
.pause-chef-meta{display:flex;flex-direction:column;gap:4px;min-width:0}
.pause-chef-name{font-size:15px;font-weight:600;color:var(--ink);line-height:1.25}
.pause-chef-sub{font-size:13px;font-weight:400;color:#dbcbbc;line-height:1.4}
.pause-summary{font-size:14px;font-weight:600;color:#ffe1a1;text-align:center;line-height:1.5;font-variant-numeric:tabular-nums}
.pause-section-title{font-size:13px;font-weight:600;color:var(--ink-muted);letter-spacing:.02em;margin-top:4px}
.build-list{display:flex;flex-direction:column;gap:8px}
.build-row{background:var(--surface-soft);border:none;border-radius:12px;padding:8px 12px;display:flex;align-items:center;justify-content:space-between;gap:12px}
.build-left{display:flex;align-items:center;gap:8px;font-size:15px;font-weight:600;color:var(--ink);min-width:0}
.build-right{font-size:13px;font-weight:500;color:var(--ink-muted);white-space:nowrap;display:inline-flex;align-items:center;gap:4px;font-variant-numeric:tabular-nums}
.build-right.evo{color:var(--gold);font-weight:600}
.pause-spice-row{display:flex;flex-wrap:wrap;gap:8px}
.pause-spice-chip{background:var(--surface-soft);border:none;border-radius:12px;padding:8px 12px;font-size:13px;font-weight:500;color:var(--ink);display:inline-flex;align-items:center;gap:8px;font-variant-numeric:tabular-nums}
#pause-overlay .modal-head{border-bottom:1px solid rgba(255,228,196,.12)}
.pause-sub-row .btn{grid-column:span 2;padding:8px 4px;font-size:13px;color:#f7e5cf;background:rgba(255,255,255,.06);letter-spacing:0}
.pause-sub-row .btn:nth-child(-n+2){grid-column:span 3}
.pause-sub-row .btn:active{background:rgba(255,255,255,.14)}
.pause-sub-row{display:grid;grid-template-columns:repeat(6,minmax(0,1fr));gap:8px}

/* 适龄提示正文 */
.age-body{font-size:14px;font-weight:400;line-height:1.7;color:var(--ink-muted)}
.age-body p{margin:0}

/* 热敏小票（拟物热敏纸 #FAF7F0 + #181818/#6A6A6A 墨色 + 得意黑抬头与印章） */
@keyframes receiptPrint{0%{opacity:0;transform:translateY(-24px)}100%{opacity:1;transform:translateY(0)}}
@keyframes stampSlam{0%{opacity:0;transform:scale(1.55) rotate(-6deg)}70%{opacity:1;transform:scale(.95) rotate(-1deg)}100%{opacity:1;transform:scale(1) rotate(-2deg)}}
.receipt-shell{width:100%;max-width:368px;max-height:94%;display:flex;flex-direction:column;align-items:center;overflow:hidden}
.receipt-scroll{width:100%;flex:1;min-height:0;overflow-y:auto;overflow-x:hidden;padding:12px 4px 16px;scrollbar-width:thin;scrollbar-color:rgba(255,255,255,.28) transparent}
.receipt-scroll::-webkit-scrollbar{width:4px}
.receipt-scroll::-webkit-scrollbar-thumb{background:rgba(255,255,255,.28);border-radius:8px}
.receipt{width:100%;background:#faf7f0;color:var(--paper-ink);border-radius:0;padding:20px 20px 16px;box-shadow:0 20px 48px rgba(0,0,0,.52);font-family:var(--font-mono);position:relative;animation:receiptPrint .28s cubic-bezier(.22,1,.36,1) both;font-variant-numeric:tabular-nums}
.receipt::before,.receipt::after{content:"";position:absolute;left:0;right:0;height:8px;background-size:16px 8px}
.receipt::before{top:-8px;background-image:linear-gradient(135deg,transparent 50%,#faf7f0 50%),linear-gradient(225deg,transparent 50%,#faf7f0 50%)}
.receipt::after{bottom:-8px;background-image:linear-gradient(45deg,transparent 50%,#faf7f0 50%),linear-gradient(315deg,transparent 50%,#faf7f0 50%)}
.receipt h2{margin:0;text-align:center;font-family:var(--font-display);font-size:22px;font-weight:400;letter-spacing:.06em;color:var(--paper-ink)}
.receipt .sub{text-align:center;font-size:12px;font-weight:400;color:var(--paper-muted);margin:4px 0 8px}
.receipt .sep{border-top:1px dashed rgba(24,24,24,.18);margin:8px 0}
.receipt .r-row{display:flex;justify-content:space-between;font-size:13px;margin:4px 0;line-height:1.45}
.receipt .r-row span:first-child{color:var(--paper-muted);font-weight:400}
.receipt .r-row span:last-child{color:var(--paper-ink);font-weight:600}
.receipt .r-loadout{display:flex;align-items:center;justify-content:center;gap:4px;flex-wrap:wrap;margin:8px 0 4px}
.receipt .r-dish-chip{display:inline-flex;align-items:center;gap:4px;font-family:var(--font-sans);font-size:12px;font-weight:500;padding:4px;border-radius:8px;background:rgba(24,24,24,.06);color:var(--paper-ink)}
.receipt.black-gold .r-dish-chip{background:rgba(255,214,90,.14);color:#fce8b2}
.receipt .r-bonuses{display:flex;justify-content:center;gap:8px;flex-wrap:wrap;margin-bottom:8px}
.receipt .r-dish-chip.ace{background:#b42e22;color:#fff;font-weight:600}
.receipt.black-gold .r-dish-chip.ace{background:#ffd65a;color:#1c1410}
.receipt .r-bonus-tag{font-family:var(--font-sans);font-size:12px;font-weight:600;padding:4px 12px;border-radius:12px;background:#c9372c;color:#ffffff}
.receipt.black-gold .r-bonus-tag{background:#ffd65a;color:#181818}
.receipt .stamp{margin:12px auto 16px;text-align:center;border:2px solid #c9372c;color:#c9372c;border-radius:8px;padding:8px 16px;font-family:var(--font-display);font-weight:400;font-size:19px;letter-spacing:.08em;transform:rotate(-2deg);background:rgba(201,55,44,.04);animation:stampSlam .3s cubic-bezier(.22,1,.36,1) .2s both}
.barcode{height:20px;margin:0 16px 8px;background:repeating-linear-gradient(90deg,#181818 0 2px,transparent 2px 5px,#181818 5px 9px,transparent 9px 11px,#181818 11px 12px,transparent 12px 15px);opacity:.78}
.receipt.black-gold .barcode{background:repeating-linear-gradient(90deg,#ffd65a 0 2px,transparent 2px 5px,#ffd65a 5px 9px,transparent 9px 11px,#ffd65a 11px 12px,transparent 12px 15px);opacity:.72}
.receipt-actions{width:100%;flex-shrink:0;display:flex;flex-direction:column;gap:8px;padding-top:12px}
#replay-actions:not(.btn-row) .btn-primary{width:100%}
.receipt-actions .btn{min-height:44px;padding:8px 16px}
.receipt-actions .btn-secondary{background:rgba(255,255,255,.14);color:#ffffff;backdrop-filter:blur(12px);-webkit-backdrop-filter:blur(12px)}
.receipt-actions .btn-secondary:hover{background:rgba(255,255,255,.22)}
.receipt.black-gold{background:linear-gradient(180deg,#201814,#140f0c);color:#f7e2a8;box-shadow:inset 0 0 0 2px #ffd65a,0 20px 48px rgba(0,0,0,.56)}
.receipt.black-gold::before{background-image:linear-gradient(135deg,transparent 50%,#201814 50%),linear-gradient(225deg,transparent 50%,#201814 50%)}
.receipt.black-gold::after{background-image:linear-gradient(45deg,transparent 50%,#140f0c 50%),linear-gradient(315deg,transparent 50%,#140f0c 50%)}
.receipt.black-gold h2,.receipt.black-gold .r-row span:last-child{color:#fff3d0}
.receipt.black-gold .sub,.receipt.black-gold .r-row span:first-child{color:#cbb78b}
.receipt.black-gold .sep{border-top-color:rgba(255,214,90,.28)}
.receipt.black-gold .stamp{color:#ffd65a;border-color:#ffd65a;background:rgba(255,214,90,.06)}
.grade-badge{display:inline-block;padding:4px 8px;border-radius:8px;background:#c9372c;color:#ffffff;font-family:var(--font-sans);font-weight:700;font-size:12px;line-height:1;margin-left:8px;vertical-align:middle}
.receipt.black-gold .grade-badge{background:#ffd65a;color:#181818}
/* 小票高清长按保存预览层 */
.receipt-preview-box{width:100%;max-width:360px;max-height:92%;display:flex;flex-direction:column;align-items:center;gap:12px}
.receipt-preview-head{width:100%;display:flex;align-items:center;justify-content:space-between;gap:12px}
.receipt-preview-tip{flex:1;background:var(--glass-strong);color:#ffffff;font-size:14px;font-weight:500;padding:8px 16px;border-radius:20px;text-align:center}
.receipt-preview-frame{width:100%;flex:1;min-height:0;overflow-y:auto;display:flex;justify-content:center;padding:4px 0}
.receipt-preview-img{width:100%;max-width:320px;height:auto;border-radius:12px;box-shadow:0 20px 48px rgba(0,0,0,.64);-webkit-touch-callout:default;user-select:auto;display:block}
.receipt-preview-box .btn-secondary{background:rgba(255,255,255,.14);color:#ffffff}
/* 小红书容器：战绩分享三按钮（分享/发笔记/存相册） */
.receipt-share-actions{width:100%;display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px}
/* 结算小票内嵌：无边框一体化菜品输出明细 */
.r-dmg-toggle{width:100%;min-height:44px;margin:4px 0 0;padding:8px 12px;border-radius:12px;border:none;background:rgba(24,24,24,.05);color:var(--paper-ink);font-family:var(--font-sans);font-size:13px;font-weight:500;cursor:pointer;display:flex;align-items:center;justify-content:space-between;gap:8px;transition:background .15s}
.r-dmg-toggle.open{border-radius:12px 12px 0 0}
.r-dmg-toggle:hover{background:rgba(24,24,24,.09)}
.receipt.black-gold .r-dmg-toggle{background:rgba(255,214,90,.10);color:#fde8b2}
.r-dmg-arrow{font-size:11px;color:var(--paper-muted);transition:transform .2s}
.receipt.black-gold .r-dmg-arrow{color:#d4bc84}
.r-dmg-toggle.open .r-dmg-arrow{transform:rotate(180deg)}
.r-dmg-panel{margin:0 0 8px;padding:4px 12px 12px;border-radius:0 0 12px 12px;background:rgba(24,24,24,.05);border:none;display:flex;flex-direction:column;gap:8px;font-family:var(--font-sans)}
.receipt.black-gold .r-dmg-panel{background:rgba(255,214,90,.08)}
.r-dmg-head{display:flex;justify-content:space-between;align-items:center;font-size:12px;font-weight:500;color:var(--paper-muted)}
.receipt.black-gold .r-dmg-head{color:#d4bc84}
.r-dmg-item{display:flex;flex-direction:column;gap:4px}
.r-dmg-top{display:flex;justify-content:space-between;align-items:center;gap:8px;font-size:13px;font-weight:500}
.r-dmg-name{display:inline-flex;align-items:center;gap:4px;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;color:var(--paper-ink)}
.receipt.black-gold .r-dmg-name{color:#fff3d0}
.r-dmg-tag{font-size:11px;font-weight:600;padding:4px 8px;border-radius:8px;background:#c9372c;color:#ffffff;line-height:1;flex-shrink:0}
.r-dmg-tag.evo{background:#b45309;color:#ffffff}
.receipt.black-gold .r-dmg-tag{background:#ffd65a;color:#181818}
.r-dmg-val{font-size:13px;font-weight:600;white-space:nowrap;color:var(--paper-ink);font-variant-numeric:tabular-nums}
.receipt.black-gold .r-dmg-val{color:#fff4d6}
.r-dmg-pct{font-size:12px;font-weight:600;color:#c9372c;margin-left:4px}
.receipt.black-gold .r-dmg-pct{color:#ffd65a}
.r-dmg-track{width:100%;height:4px;border-radius:8px;background:rgba(24,24,24,.10);overflow:hidden}
.receipt.black-gold .r-dmg-track{background:rgba(255,255,255,.12)}
.r-dmg-fill{height:100%;border-radius:8px;background:var(--accent);transition:width .25s ease}
.r-dmg-fill.ace{background:#c9372c}
.receipt.black-gold .r-dmg-fill{background:linear-gradient(90deg,#f59e0b,#ffd65a)}
/* 关底博主喂服慢镜烟花终结演出横幅 */
@keyframes victoryPop{0%{opacity:0;transform:scale(.82) translateY(12px)}60%{opacity:1;transform:scale(1.03) translateY(0)}100%{opacity:1;transform:scale(1) translateY(0)}}
.victory-overlay{position:absolute;inset:0;z-index:19;display:flex;flex-direction:column;align-items:center;justify-content:flex-start;padding-top:22%;pointer-events:auto;cursor:pointer;background:radial-gradient(circle at 50% 45%,rgba(255,196,72,.14),rgba(12,10,9,.32) 72%)}
.victory-plaque{padding:20px 28px;border-radius:24px;text-align:center;background:var(--glass-strong);backdrop-filter:blur(20px);-webkit-backdrop-filter:blur(20px);border:none;box-shadow:0 20px 48px rgba(0,0,0,.52),inset 0 1px 0 rgba(255,214,90,.28);animation:victoryPop .42s cubic-bezier(.22,1,.36,1) both}
.victory-title{font-family:var(--font-display);font-size:28px;font-weight:400;letter-spacing:.08em;white-space:nowrap;color:#fff8e8}
.victory-sub{margin-top:8px;font-size:14px;font-weight:400;color:rgba(255,226,154,.92)}
.victory-skip{margin-top:16px;font-size:12px;font-weight:500;color:rgba(255,255,255,.78);background:var(--glass);padding:8px 16px;border-radius:20px}
@media (max-height:820px){.menu-top{gap:4px;padding-top:calc(12px + env(safe-area-inset-top, 0px))}.menu-hero{gap:4px;padding-top:4px}.brand-title{font-size:42px}.toast.menu-toast{top:calc(176px + env(safe-area-inset-top, 0px))}.menu-panel{gap:4px}.btn-start-main{font-size:30px;min-height:44px}.dock-link{min-height:40px}.menu-age-link{min-height:44px}.menu-age-badge{width:28px;height:36px}}
@media (max-height:700px){.menu-top{gap:4px;padding-top:calc(8px + env(safe-area-inset-top, 0px))}.menu-hero{gap:4px;padding-top:0}.brand-title{font-size:38px}.menu-dish-note{margin:0}.toast.menu-toast{top:calc(140px + env(safe-area-inset-top, 0px))}.menu-dock{gap:8px;padding-bottom:calc(8px + env(safe-area-inset-bottom, 0px))}.menu-panel{gap:0}.btn-start-main{font-size:28px;min-height:44px}.dock-link{min-height:36px;font-size:15px}}
`;

