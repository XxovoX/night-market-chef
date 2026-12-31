import { connectNightBest } from '../web/market';
import { cityBook } from '../assets/scripts/game';
import { receiptStory } from '../web/receipt';
import { Steamer } from '../web/steamer';
/**
 * 真香幸存者 · 微信小游戏入口（Canvas 2D 原生实现，无引擎依赖）
 * 复用 assets/scripts 的纯 TS 引擎/数据/音效合成与手绘资源，界面全部用 Canvas 重做。
 */
import { dashGesture, dashButton } from '../web/dash';
import { submitGlobal } from './global-rank';
import { bindPrivacy, privacyVisible, renderPrivacy } from './privacy';
import { ttHighlight, ttSyncRecording, ttInit, ttShareVideo, ttStartRecording, ttStopRecording, ttSubmitRank } from './tt-platform';
import { log, renderUpdates, syncFeedback } from './updates';
import { createImage, IS_MINIGAME, IS_TT, IS_WX, miniHost, bindTouch, bindVisibility, getMetrics, initEnv, logicalHeight, refreshMetrics, VIEW_W, type TouchPoint } from './env';
import { hot, beginFrame, drawToast, getSafe, initUI, setViewport, toast, ui, uiDown, uiMove, uiUp, uiCancel } from './ui';
import { lowEndDevice } from '../web/frame-budget';
import { cityArt } from '../web/city-art';
import { G, initGfx, selectKitchen, prepareBattle, releaseBattle } from './gfx';
import { clearDrawCaches, drawWorld, type JoyState } from './render';
import {
  CHARACTERS,
  isDifficultyUnlocked,
  DIFFICULTIES,
  MAX_MOD_LEVEL,
  MILESTONES, visit, collect, refreshDay,
  WEAPON_COUNT,
  claimMilestone,
  isWeaponUnlocked,
  restore,
  serializeSave,
  type Game as GameType,
  type Save,
} from '../assets/scripts/game';
import { Game } from '../assets/scripts/game';
import { CHEF_ICONS, FxPool, NightMarketBGM, SoundEngine } from '../assets/scripts/polish';
import { platform } from '../assets/scripts/platform';
import { GAME_TITLE, HEX_TITLES } from '../web/meta';
import type { Api, Modal, Prefs, RewardScene } from './api';
import {
  freshHook,
  hasAffordableUpgrade,
  menuHooks,
  menuState,
  renderAge,
  renderBook,
  renderChefPicker,
  renderMenu, renderStall,
  renderRank, openRank, hideRank,
  renderShopModal,
  renderStarterPicker, renderCityPicker,
} from './menu';
import {
  buildBonusTags,
  hudState,
  renderChoiceOverlay,
  renderHud,
  renderPause,
  renderReceipt,
  renderReceiptPreview,
  renderRevive,
  renderVictory,
  resetHudState,
} from './hud';
import { buildReceiptCanvas } from './receipt-png';

const STORAGE_KEY = 'night_market_chef_save_v1';
const PREFS_KEY = 'night_market_chef_prefs_v1';

let canvas: any = null;
let ctx: CanvasRenderingContext2D;
let fx: FxPool;
let sound: SoundEngine;
let bgm: NightMarketBGM;
let save: Save = restore(null);
let prefs: Prefs = { starterIdx: 0, difficultyIdx: 0, muted: false };
let game: GameType | null = null;
let paused = false;
let modal: Modal = null;
let viewH = 1200;
let viewScale = 1;
let renderQuality = 1;
const steamer = new Steamer();
let nextVisit = 60000;
let last = 0;
let hidden = false;
let frameId: number | undefined;
let compact = false;
let smooth = false;
const lowEnd = lowEndDevice(miniHost);
let hudAccum = 0;
let steamAccum = 0;
let dustAccum = 0;
let wheelAngle = 0;
let receiptShown = false;
let victoryPhase: 'idle' | 'playing' | 'done' = 'idle';
let victoryTimer = 0;
let victoryFxAccum = 0;
let victoryPopIdx = 0;
let lastChoicesKey = '';
let runStartBookCount = 0;
let choiceTimer: ReturnType<typeof setTimeout> | null = null;
const freshUnlocked = new Set<number>();
const joy: JoyState = { active: false, ox: 0, oy: 0, x: 0, y: 0, dx: 0, dy: 0 };
let joyId = -1;
const touchRoles = new Map<number, 'ui' | 'joy' | 'dash'>();
let uiPointer: number | null = null;

function loadPrefs(): Prefs {
  try {
    const raw = JSON.parse(storageGetRaw(PREFS_KEY) || '{}');
    return {
      starterIdx: Math.max(0, Math.min(WEAPON_COUNT - 1, Number(raw?.starterIdx) | 0)),
      difficultyIdx: Math.max(0, Math.min(DIFFICULTIES.length - 1, Number(raw?.difficultyIdx) | 0)),
      muted: raw?.muted === true,
      haptics: raw?.haptics !== false,
      music: raw?.music === 0 || raw?.music === 1 ? raw.music : 2,
      effects: raw?.effects === 0 || raw?.effects === 1 ? raw.effects : 2,
      swipeDash: raw?.swipeDash === true,
      smooth: raw?.smooth === true,
    };
  } catch {
    return { starterIdx: 0, difficultyIdx: 0, muted: false };
  }
}

function storageGetRaw(key: string): string | null {
  // 延迟引用，避免与 env 初始化顺序耦合
  const g = globalThis as unknown as { localStorage?: { getItem: (k: string) => string | null } };
  try {
    return g.localStorage ? g.localStorage.getItem(key) : null;
  } catch {
    return null;
  }
}

function storageSetRaw(key: string, value: string) {
  const g = globalThis as unknown as { localStorage?: { setItem: (k: string, v: string) => void } };
  try {
    g.localStorage?.setItem(key, value);
  } catch {
    // 忽略
  }
}

function loadSave(): Save {
  try {
    return restore(storageGetRaw(STORAGE_KEY));
  } catch {
    return restore(null);
  }
}

function persistSave() {
  storageSetRaw(STORAGE_KEY, serializeSave(save));
}

function persistPrefs() {
  sound.effectsLevel = prefs.effects ?? 2;
  if (smooth !== !!prefs.smooth) {
    smooth = !!prefs.smooth;
    fx.budget.configure(smooth, lowEnd);
    fx.trimParticles();
  }
  storageSetRaw(PREFS_KEY, JSON.stringify(prefs));
}

const art = cityArt(() => createImage(), miniHost, toast);
function refreshMenu() {
  art.select(save.cityId);
  if (save.cityId === 'hangzhou') G.setPlaza();
  let autoReward = 0;
  for (let idx = 0; idx < MILESTONES.length; idx++) {
    const m = MILESTONES[idx];
    if (!save.claimed[idx] && m.progress(save) >= m.target && claimMilestone(save, idx)) {
      autoReward += m.reward;
    }
  }
  if (autoReward > 0) {
    persistSave();
    toast(`勋章达成 · 自动入账 +${autoReward} 金币`);
  }
  if (!isWeaponUnlocked(save, prefs.starterIdx)) prefs.starterIdx = 0;
  if (!isDifficultyUnlocked(save, prefs.difficultyIdx)) prefs.difficultyIdx = 0;
}

function clearChoiceTimer() {
  if (choiceTimer) {
    clearTimeout(choiceTimer);
    choiceTimer = null;
  }
}

function bankBeforeExit() {
  if (!game || game.result) return;
  const earned = game.bankRunProgress();
  if (earned > 0) toast(`本局 +${earned} 金币已自动入账`);
}
function startRun(next?: Game) {
  const owner = game, screen = modal;
  if (art.waitForMap(() => {
    if (!hidden && game === owner && modal === screen) startRun(next);
  })) return;
  fx.reset();
  if (!hidden) prepareBattle(fx.budget.compact);
  bankBeforeExit();
  sound.unlock();
  sound.play('ui_tap');
  clearChoiceTimer();
  save = loadSave();
  runStartBookCount = cityBook(save).filter(Boolean).length;
  game = next ?? new Game(
    save,
    (ev) => sound.play(ev),
    () => persistSave(),
    (kind, x, y, wIdx) => fx.trigger(kind, x, y, wIdx),
    prefs.starterIdx,
    isDifficultyUnlocked(save, prefs.difficultyIdx) ? prefs.difficultyIdx : 0,
    save.chef || 0
  );
  G.setPlaza(art.market);
  selectKitchen(game);
  steamer.reset();
  game.onMoment = event => {
    if (prefs.haptics !== false) platform.haptic(event);
    if (IS_TT) ttHighlight(event);
  };
  if (!next) { connectNightBest(game); game.beginService(); }
  game.height = viewH;
  game.enableRevivePrompt = !next && platform.rewardMode('revive') === 'ad';
  if (!game.enableRevivePrompt) game.revivesLeft = 0;
  if (platform.rewardMode('reroll') !== 'ad') game.adRerollsLeft = 0;
  keepAwake(true);
  if (IS_TT) ttStartRecording();
  paused = false;
  modal = null;
  menuState.shopFromReceipt = false;
  victoryPhase = 'idle';
  victoryTimer = 0;
  victoryFxAccum = 0;
  victoryPopIdx = 0;
  receiptShown = false;
  lastChoicesKey = '';
  wheelAngle = 0;
  steamAccum = 0;
  dustAccum = 0;
  hudAccum = 0;
  dashGesture.cancel();
  joy.active = false;
  joy.dx = 0;
  joy.dy = 0;
  joyId = -1;
  resetHudState();
  ui.scrollOff = {};
}

function goHome(openShopAfter = false) {
  bankBeforeExit();
  keepAwake(false);
  if (IS_TT) ttStopRecording();
  clearChoiceTimer();
  if (game) {
    for (const nw of game.newlyUnlocked) freshUnlocked.add(nw);
  }
  game = null;
  releaseCaches();
  paused = false;
  victoryPhase = 'idle';
  victoryTimer = 0;
  receiptShown = false;
  modal = null;
  dashGesture.cancel();
  joy.active = false;
  joy.dx = 0;
  joy.dy = 0;
  joyId = -1;
  refreshMenu();
  if (openShopAfter) {
    menuState.shopFromReceipt = true;
    menuState.justBoughtIdx = -1;
    modal = 'shop';
    ui.scrollOff.shop = 0;
  }
}

function openModal(m: Modal) {
  art.cancelStart();
  if (m !== 'receiptPreview' && m !== 'revive') {
    paused = m === 'pause';
  }
  if (modal === 'rank') hideRank();
  if (m === 'rank') openRank();
  modal = m;
  if (m === 'updates') ui.scrollOff.updates = 0;
  if (m === 'shop') menuState.justBoughtIdx = -1;
  ui.scrollOff.chef = 0;
  ui.scrollOff.starter = 0;
  ui.scrollOff.shop = 0;
  ui.scrollOff.book = 0;
  ui.scrollOff.pause = 0;
  ui.scrollOff.receipt = 0;
  if (m === 'shop' && !menuState.shopFromReceipt) menuState.justBoughtIdx = -1;
}

function openPause() {
  if (!game || game.result || game.choices.length || game.pendingRevive || victoryPhase === 'playing') return;
  if (paused) return;
  paused = true;
  modal = 'pause';
  dashGesture.cancel();
  joy.active = false;
  joy.dx = 0;
  joy.dy = 0;
  ui.scrollOff.pause = 0;
}

function closePaused() {
  paused = false;
  if (modal === 'pause') modal = null;
  game?.grantBriefGrace(0.4);
}

function settleFromPause() {
  if (!game) return;
  paused = false;
  modal = null;
  game.finish('提前打烊');
}

function commitChoice(cid: number) {
  if (!game || !game.choices.length || ui.now < hudState.choiceUnlockAt || choiceTimer) return;
  sound.unlock();
  sound.play('ui_tap');
  hudState.pickedCid = cid;
  choiceTimer = setTimeout(() => {
    choiceTimer = null;
    if (!game) return;
    game.choose(cid);
    hudState.pickedCid = -1;
  }, 140);
}

function requestReroll() {
  if (!game || game.nightEvent || !game.choices.length || ui.now < hudState.choiceUnlockAt || choiceTimer) return;
  sound.unlock();
  const afterReroll = () => {
    if (!game) return;
    if (game.hexPromotedThisReroll) {
      const tierLabel = HEX_TITLES[game.hexTier];
      toast(`升阶为${tierLabel}！`);
    }
    const tiers = game.choices.map((c) => game!.tierOf(c));
    if (tiers.includes('prism')) setTimeout(() => sound.play('hex_reveal_prism'), 160);
    else if (tiers.includes('gold')) setTimeout(() => sound.play('hex_reveal_gold'), 160);
    hudState.pickedCid = -1;
    hudState.choiceUnlockAt = ui.now + 260;
  };
  if (game.rerolls > 0 || game.save.market.tickets > 0) {
    sound.play('ui_tap');
    if (game.reroll()) afterReroll();
    return;
  }
  if (game.adRerollsLeft > 0) {
    sound.play('ui_tap');
    api.requestReward('reroll', () => {
      if (game && game.grantAdReroll()) {
        toast('菜牌已刷新！');
        afterReroll();
      }
    });
  }
}

const keys = new Set<string>();
function inputX() { return joy.active ? joy.dx : Number(keys.has('d') || keys.has('arrowright')) - Number(keys.has('a') || keys.has('arrowleft')); }
function inputY() { return joy.active ? joy.dy : Number(keys.has('s') || keys.has('arrowdown')) - Number(keys.has('w') || keys.has('arrowup')); }
function keyDown(e: any) {
  if (privacyVisible()) return;
  if (steamer.active) { steamer.skip(); return; }
  const key = String(e.key || '').toLowerCase();
  if (keys.has(key) || e.repeat) return;
  keys.add(key);
  if (key === 'shift') triggerDash();
  else if (key === 'escape') {
    if (modal && modal !== 'receipt') api.closeModal();
    else openPause();
  } else if (key === 'enter' || key === ' ' || key === 'space') {
    if ((!game && !modal) || modal === 'receipt') startRun();
    else if (modal === 'pause' && key === 'enter') closePaused();
    else if (key !== 'enter') triggerDash();
  } else if (game?.choices.length && !modal) {
    if (key === 'r') requestReroll();
    else if (/^[123]$/.test(key) && game.choices[Number(key)-1] != null) commitChoice(game.choices[Number(key)-1]);
  }
}
function keepAwake(keepScreenOn: boolean) {
  try { miniHost?.setKeepScreenOn?.({ keepScreenOn }); } catch {}
}
function triggerDash(aim?: { x: number; y: number }) {
  if (!game || paused || game.result || game.choices.length || game.pendingRevive || victoryPhase === 'playing') return;
  if (game.dash(aim?.x ?? inputX(), aim?.y ?? inputY())) {
    hudState.dashedInRun = true;
  }
}

function exportPreviewTempFile(cb?: (path: string) => void) {
  const cv = hudState.previewCanvas;
  if (!cv) return;
  if (!IS_MINIGAME) return;
  const fail = () => cb?.('');
  try {
    cv.toTempFilePath({
      fileType: 'png',
      success: (res: { tempFilePath: string }) => {
        if (cv !== hudState.previewCanvas) return;
        hudState.previewPath = res.tempFilePath || '';
        cb?.(hudState.previewPath);
      },
      fail,
    });
  } catch { fail(); }
}

function openReceiptPreview() {
  if (!game) return;
  const built = buildReceiptCanvas(game, save);
  if (!built) return;
  hudState.previewCanvas = built.canvas;
  hudState.previewPath = '';
  modal = 'receiptPreview';
  exportPreviewTempFile();
}

function saveReceiptToAlbum() {
  if (IS_MINIGAME) {
    const hostApi = miniHost;
    const doSave = (filePath: string) => {
      if (!filePath) {
        toast('小票还在生成中，请稍后再试');
        return;
      }
      const saveImage = () => {
        if (modal !== 'receiptPreview' || filePath !== hudState.previewPath) return;
        if (!hostApi?.saveImageToPhotosAlbum) return toast('当前版本不支持保存到相册');
        hostApi.saveImageToPhotosAlbum({
          filePath,
          success: () => toast('已保存到相册'),
          fail: () => toast('未保存小票，请检查相册权限'),
        });
      };
      try {
        if (hostApi?.requirePrivacyAuthorize) hostApi.requirePrivacyAuthorize({ success: saveImage, fail: () => toast('未保存小票') });
        else saveImage();
      } catch { toast('未保存小票'); }
    };
    if (hudState.previewPath) doSave(hudState.previewPath);
    else exportPreviewTempFile((p) => doSave(p));
    return;
  }
  // 浏览器预览：触发下载
  try {
    const cv = hudState.previewCanvas;
    if (!cv || typeof cv.toDataURL !== 'function') {
      toast('预览模式不支持保存');
      return;
    }
    const a = document.createElement('a');
    a.href = cv.toDataURL('image/png');
    a.download = `receipt-${Date.now()}.png`;
    a.click();
    toast('已保存图片');
  } catch {
    toast('预览模式不支持保存');
  }
}

function shareReceipt() {
  if (!game) return;
  const title = receiptStory(game).share;
  if (IS_TT) {
    ttStopRecording();
    ttShareVideo(title, (ok, reason) => {
      if (ok) toast('分享成功！');
      else if (reason) toast(reason);
    });
    return;
  }
  if (!IS_WX) { toast('请在小游戏中分享战绩'); return; }
  if (!platform.shareResult(title, hudState.previewPath)) toast('分享暂时不可用');
}

const api: Api = {
  play: (ev) => sound.play(ev),
  unlockSound: () => sound.unlock(),
  persistSave: () => persistSave(),
  persistPrefs: () => persistPrefs(),
  refreshMenu: () => refreshMenu(),
  startRun: () => startRun(),
  continueNight: () => {
    const next = game?.continueNight();
    if (next) startRun(next);
  },
  goHome: (openShopAfter) => goHome(openShopAfter),
  openModal: (m) => openModal(m),
  closeModal: () => {
    art.cancelStart();
    if (modal === 'updates') log.dismiss();
    if (modal === 'rank') hideRank();
    if (modal === 'pause') {
      closePaused();
      return;
    }
    if (modal === 'revive') {
      if (game?.pendingRevive) game.declineRevive();
      paused = false;
      modal = null;
      return;
    }
    if (modal === 'receiptPreview') {
      modal = game && game.result ? 'receipt' : null;
      return;
    }
    if (modal === 'shop') menuState.shopFromReceipt = false;
    modal = null;
  },
  toggleMute: () => {
    sound.muted = !sound.muted;
    prefs.muted = sound.muted;
    persistPrefs();
    if (!sound.muted) {
      sound.unlock();
      sound.play('ui_tap');
    }
    toast(sound.muted ? '已静音' : '已开启声音');
  },
  openPause: () => openPause(),
  closePause: () => closePaused(),
  settleFromPause: () => settleFromPause(),
  requestReward: (scene: RewardScene, onGrant: () => void) => {
    const owner = game;
    const choices = owner?.choices.join(',');
    platform.requestReward(scene, () => {
      if (!owner || owner !== game) return;
      if (scene === 'reroll' && choices !== owner.choices.join(',')) return;
      onGrant();
    }, reason => {
      if (owner === game) toast(reason === 'closed' ? '看完视频才能领取奖励' : '广告暂时不可用，请稍后重试');
    });
  },
  shareResult: (title) => {
    if (!platform.shareResult(title)) toast('请在微信中分享战绩');
  },
  requestReroll: () => requestReroll(),
  commitChoice: (cid) => commitChoice(cid),
  openReceiptPreview: () => openReceiptPreview(),
  saveReceiptToAlbum: () => saveReceiptToAlbum(),
  shareReceipt: () => shareReceipt(),
  skipVictory: () => {
    if (victoryPhase === 'playing') {
      sound.play('ui_tap');
      victoryPhase = 'done';
      victoryTimer = 0;
    }
  },
  get save() {
    return save;
  },
  get game() {
    return game;
  },
  get prefs() {
    return prefs;
  },
};

// ===== 触摸输入 =====

function resetInput() {
  keys.clear();
  dashGesture.cancel();
  touchRoles.clear();
  uiPointer = null;
  uiCancel();
  joyId = -1;
  joy.active = false;
  joy.dx = joy.dy = 0;
}

function onTouchStart(points: TouchPoint[]) {
  sound.unlock();
  for (const pt of points) {
    if (touchRoles.has(pt.id)) continue;
    if (game && !paused && !game.result && !game.choices.length && !game.pendingRevive && !modal && victoryPhase !== 'playing' && !privacyVisible()) {
      const b = dashButton(VIEW_W, viewH);
      if (Math.hypot(pt.x - b.x, pt.y - b.y) <= b.r + 8) {
        if (!game.dashCd && dashGesture.begin(pt.id, pt)) touchRoles.set(pt.id, 'dash');
        continue;
      }
    }
    if (uiPointer === null) {
      if (uiDownSafe(pt.x, pt.y)) {
        touchRoles.set(pt.id, 'ui');
        uiPointer = pt.id;
        continue;
      }
    }
    // 未命中任何 UI：局内进入浮动摇杆
    if (joyId === -1 && game && !paused && !game.result && !game.choices.length && !game.pendingRevive && victoryPhase !== 'playing' && modal === null) {
      if (prefs.swipeDash && !game.dashCd) dashGesture.startSwipe(pt.id, pt, Date.now());
      touchRoles.set(pt.id, 'joy');
      joyId = pt.id;
      joy.active = true;
      joy.ox = joy.x = pt.x;
      joy.oy = joy.y = pt.y;
      joy.dx = 0;
      joy.dy = 0;
    }
  }
}

let uiDownSafe = (x: number, y: number): boolean => uiDown(x, y);
let uiMoveSafe = (x: number, y: number): void => uiMove(x, y);
let uiUpSafe = (): void => uiUp();

function onTouchMove(points: TouchPoint[]) {
  for (const pt of points) {
    const role = touchRoles.get(pt.id);
    if (role === 'dash') dashGesture.move(pt.id, pt);
    else if (role === 'ui') {
      uiMoveSafe(pt.x, pt.y);
    } else if (role === 'joy' && joy.active && pt.id === joyId) {
      const dx = pt.x - joy.ox;
      const dy = pt.y - joy.oy;
      const len = Math.hypot(dx, dy);
      const maxR = 68;
      const clamped = Math.min(len, maxR);
      joy.x = joy.ox + (len > 0.001 ? (dx / len) * clamped : 0);
      joy.y = joy.oy + (len > 0.001 ? (dy / len) * clamped : 0);
      joy.dx = len > 6 ? dx / len : 0;
      joy.dy = len > 6 ? dy / len : 0;
      if (len > 12) hudState.movedInRun = true;
    }
  }
}

function onTouchEnd(points: TouchPoint[]) {
  for (const pt of points) {
    const role = touchRoles.get(pt.id);
    touchRoles.delete(pt.id);
    if (role === 'dash') dashGesture.release(pt.id, pt, triggerDash);
    else if (role === 'ui') {
      if (uiPointer === pt.id) {
        uiUpSafe();
        uiPointer = null;
      }
    } else if (role === 'joy' && pt.id === joyId) {
      dashGesture.endSwipe(pt.id, pt, Date.now(), triggerDash);
      joy.active = false;
      joy.dx = 0;
      joy.dy = 0;
      joyId = -1;
    }
  }
}

// ===== 尺寸 =====

function resize() {
  refreshMetrics();
  const m = getMetrics();
  viewH = logicalHeight();
  if (!IS_MINIGAME) {
    canvas.style.width = m.windowWidth + 'px';
    canvas.style.left = (window.innerWidth - m.windowWidth) / 2 + 'px';
  }
  const baseDpr = Math.min(m.pixelRatio || 1, 1.5);
  let targetW = Math.max(240, Math.round(m.windowWidth * baseDpr * renderQuality));
  let scale = targetW / VIEW_W;
  let targetH = Math.max(1, Math.round(viewH * scale));
  const maxPixels = 1_150_000 * renderQuality * renderQuality;
  if (targetW * targetH > maxPixels) {
    const shrink = Math.sqrt(maxPixels / (targetW * targetH));
    targetW = Math.max(240, Math.round(targetW * shrink));
    scale = targetW / VIEW_W;
    targetH = Math.max(1, Math.round(viewH * scale));
  }
  viewScale = scale;
  if (canvas.width !== targetW) canvas.width = targetW;
  if (canvas.height !== targetH) canvas.height = targetH;
  if (game) game.height = viewH;
  const safe = getSafe();
  setViewport(viewH, safe.top, safe.right);
}

// ===== 主循环 =====

function updateGameState(now: number) {
  if (!game) return;
  const g = game;

  // 选卡变化：短时防误触
  const choicesKey = g.choices.length ? [g.level, g.giftSerial, g.giftIndex, g.freeDishRound, ...g.choices].join(',') : '';
  if (choicesKey !== lastChoicesKey) {
    lastChoicesKey = choicesKey;
    if (g.choices.length) {
      hudState.equipTipKey = '';
      hudState.pickedCid = -1;
      hudState.choiceUnlockAt = now + 260;
    } else {
      hudState.pickedCid = -1;
    }
  }

  // 倒地续摊弹窗
  if (g.pendingRevive && modal !== 'revive') {
    modal = 'revive';
    paused = true;
    joy.active = false;
    joy.dx = 0;
    joy.dy = 0;
  } else if (!g.pendingRevive && modal === 'revive') {
    modal = null;
    paused = false;
  }

  // 喂服关底 Boss：慢镜烟花演出
  if (g.result === '夜市销冠' && victoryPhase === 'idle' && !receiptShown) {
    victoryPhase = 'playing';
    victoryTimer = 1.35;
    victoryFxAccum = 0;
    victoryPopIdx = 0;
    modal = null;
    paused = false;
    sound.play('victory');
    const bx = g.boss ? g.boss.x : g.player.x;
    const by = g.boss ? g.boss.y : g.player.y - 60;
    fx.emitFirework(bx, by);
    fx.emitFirework(g.player.x - 110, g.player.y - 90);
    fx.emitFirework(g.player.x + 110, g.player.y - 90);
    g.popup({ x: bx, y: by - 20 }, g.city.bossFeedPopup, '#ffe066', -3, true);
  }

  // 结算小票弹出
  if (g.result && !receiptShown && victoryPhase !== 'playing') {
    receiptShown = true;
    keepAwake(false);
    victoryPhase = 'done';
    for (const nw of g.newlyUnlocked) freshUnlocked.add(nw);
    if (IS_TT) {
      ttStopRecording();
      if (!g.endlessRound) void ttSubmitRank(g.fed, g.coins);
    } else if (IS_WX && !g.endlessRound) {
      submitGlobal({fed:g.fed, coins:g.coins, chef:g.characterId});
    }
    if (!g.endlessRound) platform.reportScore({
      fed: g.fed,
      coins: g.coins,
      grade: g.grade,
      difficulty: g.difficulty,
      title: g.title,
    });
    hudState.bonusTags = g.endlessRound ? [] : buildBonusTags(g, save, runStartBookCount);
    hudState.damageOpen = false;
    hudState.equipTipKey = '';
    modal = 'receipt';
    paused = false;
    ui.scrollOff.receipt = 0;
    setTimeout(() => sound.play('stamp'), 220);
  }
}

function releaseCaches() {
  releaseBattle();
  clearDrawCaches(fx.budget.compact);
  fx.releaseTextures();
}

function frame(now: number) {
  if (hidden) {
    frameId = undefined;
    return;
  }
  frameId = requestAnimationFrame(frame);
  if (!last) last = now;
  const rawDt = (now - last) / 1000;
  last = now;
  const dt = Math.min(0.05, Math.max(0, rawDt));
  if (now >= nextVisit) {
    nextVisit = now + 60000;
    const changed = refreshDay(save);
    visit(save,false);
    persistSave();
    if (changed && !game) refreshMenu();
  }

  const playing = !privacyVisible() && !!(game && !paused && !game.result && !game.choices.length && !game.pendingRevive && modal === null && victoryPhase !== 'playing');

  if (IS_TT && game) ttSyncRecording(game.clock, playing || victoryPhase === 'playing');
  if (playing) fx.sampleFrame(rawDt * 1000);
  if (game && compact !== fx.budget.compact) {
    compact = fx.budget.compact;
    clearDrawCaches(compact);
    fx.releaseTextures();
    prepareBattle(compact);
  }
  const scale = game && !game.result ? fx.budget.scale : 1;
  if (renderQuality !== scale) {
    renderQuality = scale;
    resize();
  }
  ctx.setTransform(viewScale, 0, 0, viewScale, 0, 0);

  if (playing && game) {
    const ix = inputX();
    const iy = inputY();
    if (ix || iy) hudState.movedInRun = true;
    game.tick(dt, ix, iy);
    if (game.choices.length || game.result || game.pendingRevive) dashGesture.cancel();
    steamAccum += dt;
    const moveSpd = Math.hypot(game.moveVx, game.moveVy);
    if (moveSpd > 0.05) {
      wheelAngle += dt * (game.moveVx >= 0 ? 1 : -1) * (8 + moveSpd * 7);
      dustAccum += dt;
      if (dustAccum >= 0.11) {
        dustAccum = 0;
        fx.emitWheelDust(game.player.x, game.player.y, game.moveVx * 110, game.moveVy * 110);
      }
    }
    if (steamAccum >= 0.14) {
      steamAccum = 0;
      fx.emitSteam(game.player.x, game.player.y);
      if (Math.random() < (game.fever > 0 ? 0.85 : 0.38)) fx.emitEmber(game.player.x, game.player.y);
      if (game.comboTier === 3) fx.emitFlame(game.player.x, game.player.y + 18);
      for (const e of game.guests.items) {
        if (e.fire > 0) fx.emitFlame(e.x, e.y);
      }
    }
  }

  if (!game || !G.actors.update(game, now)) updateGameState(now);
  if (victoryPhase === 'playing' && game) {
    game.advanceFeedback(dt);
    victoryTimer -= dt;
    victoryFxAccum += dt;
    if (victoryFxAccum >= 0.22) {
      victoryFxAccum = 0;
      const ox = (Math.random() - 0.5) * 360;
      const oy = -60 + (Math.random() - 0.5) * 260;
      fx.emitFirework(game.player.x + ox, game.player.y + oy);
      sound.play('firework');
      const cheers = [game.city.bossFeedPopup, '老板封神！', game.rivalName + '当场真香！', '全街追着锅气跑！', '再来一份！'];
      game.popup(
        { x: game.player.x + ox * 0.8, y: game.player.y + oy * 0.6 },
        cheers[victoryPopIdx++ % cheers.length],
        victoryPopIdx % 2 === 0 ? '#ffe066' : '#ff8ab4',
        -3,
        true
      );
    }
    for (const t of game.texts.items) {
      t.life -= dt * 0.45;
      t.y -= dt * 36;
    }
    game.texts.sweep();
    fx.update(dt * 0.55);
    if (victoryTimer <= 0) {
      victoryPhase = 'done';
      updateGameState(now);
    }
  } else if (playing) {
    fx.update(dt);
  }

  bgm.tick(dt, sound.ctx, !hidden, sound.muted, !!(game && game.fever > 0),
    sound.getSample('bgm'), sound.getSample('boss'), game?.boss && !game.result ? game.bossPhase : 0,
    !playing, prefs.music ?? 2);

  // ===== 绘制 =====
  beginFrame(now);
  if (!game) {
    renderMenu(api, freshUnlocked);
    if (modal === 'updates') renderUpdates(api);
    else if (modal === 'stall') renderStall(api);
    else if (modal === 'chef') renderChefPicker(api);
    else if (modal === 'city') renderCityPicker(api);
    else if (modal === 'starter') renderStarterPicker(api);
    else if (modal === 'shop') renderShopModal(api);
    else if (modal === 'book') renderBook(api);
    else if (modal === 'rank') renderRank(api);
    else if (modal === 'age') renderAge(api);
  } else {
    drawWorld({ ctx, game, now, viewH, fx, wheelAngle, joy });
    if (!game.result && victoryPhase !== 'playing') {
      if (game.choices.length) {
        if (modal === null && steamer.draw(game,ctx,now,VIEW_W,viewH)) {
          hudState.choiceUnlockAt = now + 260;
          hot(0,0,VIEW_W,viewH,()=>steamer.skip());
        } else if (modal === null) renderChoiceOverlay(api);
      } else {
        renderHud(api);
      }
    }
    if (victoryPhase === 'playing') renderVictory(api);
    if (modal === 'pause') renderPause(api);
    else if (modal === 'revive') renderRevive(api);
    else if (modal === 'receipt') renderReceipt(api);
    else if (modal === 'receiptPreview') renderReceiptPreview(api);
  }
  syncFeedback(!privacyVisible() && (!modal || modal === 'updates' || modal === 'pause'));
  renderPrivacy();
  drawToast();
  hudAccum += dt;
  void hudAccum;
}

// ===== 启动 =====

function boot() {
  const env = initEnv();
  canvas = env.canvas;
  ctx = env.ctx;
  initUI(ctx);
  viewH = logicalHeight();
  resize();

  prefs = loadPrefs();
  save = loadSave();
  fx = new FxPool();
  visit(save,true);
  persistSave();
  smooth = !!prefs.smooth;
  fx.budget.configure(smooth, lowEnd);
  compact = fx.budget.compact;
  clearDrawCaches(compact);
  initGfx(save.chef || 0, compact);
  sound = new SoundEngine();
  sound.muted = prefs.muted;
  sound.effectsLevel = prefs.effects ?? 2;
  bgm = new NightMarketBGM();
  menuHooks.cityHome = () => art.home;
  menuHooks.isMuted = () => sound.muted;
  freshHook.has = (i) => freshUnlocked.has(i);
  freshHook.delete = (i) => {
    freshUnlocked.delete(i);
  };
  platform.init();
  if (IS_WX) {
    const client = (globalThis as any).wx;
    bindPrivacy(client, () => modal === 'receiptPreview');
    try { client.getOpenDataContext?.({ sharedCanvasMode: 'offscreenCanvas' }); } catch {}
  } else if (IS_TT) {
    ttInit(() => {
      if (hidden) visit(save,true);
      const info = collect(save,true);
      if (info) { persistSave(); sound.play('pickup_coin'); toast(info); }
    });
  }
  refreshMenu();
  if (log.unread()) openModal('updates');

  bindTouch({
    start: onTouchStart,
    move: onTouchMove,
    end: onTouchEnd,
    cancel: resetInput,
  });
  function pauseForBackground() {
    art.cancelStart();
    resetInput();
    bgm.tick(0, sound.ctx, false, sound.muted, false);
    if (game && !paused && !game.result && !game.choices.length && !game.pendingRevive && victoryPhase !== 'playing') {
      openPause();
    }
  }
  bindVisibility(() => {
    if (hidden) return;
    visit(save,false); persistSave();
    hidden = true;
    if (frameId !== undefined && typeof cancelAnimationFrame === 'function') {
      cancelAnimationFrame(frameId);
      frameId = undefined;
    }
    pauseForBackground();
    releaseCaches();
  }, () => {
    if (!hidden) return;
    visit(save,true); persistSave();
    if (!game) refreshMenu();
    hidden = false;
    if (frameId === undefined) frameId = requestAnimationFrame(frame);
    last = 0;
    fx.budget.resume();
    resize();
    pauseForBackground();
    if (game) prepareBattle(fx.budget.compact);
    if (sound.ctx) sound.unlock();
  }, pauseForBackground, () => {
    fx.budget.memoryWarning();
    fx.trimParticles();
    compact = true;
    releaseCaches();
    if (!hidden && game) prepareBattle(true);
  });
  const keyUp = (e: any) => keys.delete(String(e.key || '').toLowerCase());
  if (IS_MINIGAME) {
    miniHost?.onKeyDown?.(keyDown);
    miniHost?.onKeyUp?.(keyUp);
    miniHost?.onWindowResize?.(resize);
  } else {
    window.addEventListener('keydown', keyDown);
    window.addEventListener('keyup', keyUp);
    window.addEventListener('resize', () => resize());
  }

  // 浏览器同构预览调试钩子（小游戏端不暴露）
  if (!IS_MINIGAME) {
    (window as unknown as { __wxGame?: unknown }).__wxGame = {
      get game() {
        return game;
      },
      get modal() {
        return modal;
      },
      get save() {
        return save;
      },
      get prefs() {
        return prefs;
      },
      get paused() {
        return paused;
      },
      get hudState() {
        return hudState;
      },
      ui,
      api,
      startRun,
      goHome,
      refreshMenu,
      openModal,
      openPause,
      closePaused,
      setSave: (s: Save) => {
        save = s;
        persistSave();
        refreshMenu();
      },
      persistSave,
      persistPrefs,
      levelUp: () => {
        if (!game) return;
        game.xp = game.need - 0.001;
      },
      forceChoices: (kinds?: number[]) => {
        if (!game) return;
        game.level = Math.max(2, game.level + 1);
        game.xp = game.need;
        if (kinds) game.choices = kinds;
      },
      finish: (reason: string) => {
        if (game) game.finish(reason);
      },
      MAX_MOD_LEVEL,
      WEAPON_COUNT,
      CHARACTERS,
    };
  }

  last = 0;
  if (!hidden) frameId = requestAnimationFrame(frame);
}

boot();
