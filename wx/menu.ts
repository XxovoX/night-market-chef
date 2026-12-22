/**
 * 主菜单与局外弹窗：摊主/主菜选择、难度、小吃车改造（含备菜台禁选/无损退回）、
 * 夜市图鉴（招牌菜谱 + 城市风物 + 打卡印章）、销冠榜、适龄提示。
 * 用 Canvas 2D 即时模式 UI 复刻 web 端的全部信息与交互。
 */
import {
  ADV_SPICE_BASE,
  CHARACTERS,
  CURRENT_CITY,
  DIFFICULTIES,
  MAX_MOD_LEVEL,
  MAX_WEAPON_LV,
  MILESTONES,
  WEAPON_COUNT,
  WEAPON_UNLOCK_HINTS,
  advancedSpices,
  buy,
  dishes,
  formatStoveLine,
  isAdvancedSpiceUnlocked,
  isCharacterUnlocked,
  isDifficultyUnlocked,
  isWeaponUnlocked,
  lore,
  modCost,
  mods,
  packageEffects,
  packageNames,
  prepBansOpen,
  refundMods,
  spices,
  spentModCoins,
  stampId,
  starterTraits,
  syncCharacterUnlocks,
} from '../assets/scripts/game';
import { ADV_SPICE_ICONS, CHEF_ICONS, DISH_ICONS, MOD_ICONS, SPICE_ICONS, UI_ICONS } from '../assets/scripts/polish';
import { feedbackArea } from './updates';
import { globalBoard, type Board } from './global-rank';
import { ttOpenRank, ttOpenSidebar, ttSidebarAvailable } from './tt-platform';
import { DISH_ROLES, DISH_SHORT_ROLES, DIFF_SHORT, GAME_TITLE } from '../web/meta';
import type { Api } from './api';
import { IS_TT, sprite } from './env';
import { G } from './gfx';
import { beginScroll, button, C, centeredBox, clamp, drawImg, endScroll, fillRR, fillRect, hot, iconCenter, measure, modalFrame, para, scrollTop, text, toast, ui, W, wrapLines } from './ui';

export const menuState = {
  bookTab: 'recipes' as 'recipes' | 'city',
  justBoughtIdx: -1,
  shopFromReceipt: false,
};

export function modStatText(idx: number, lv: number): string {
  if (idx === 0) return formatStoveLine(lv);
  if (idx === 1) return `移速 +${lv * 3}%`;
  if (idx === 2) return `拾取范围 +${lv * 12}%`;
  if (idx === 3) return `耐心上限 +${lv * 15}`;
  if (idx === 4) {
    const rr = (lv >= 3 ? 1 : 0) + (lv >= 6 ? 1 : 0) + (lv >= 8 ? 1 : 0);
    return rr > 0 ? `经验 +${lv * 8}% · 刷新 +${rr}` : `经验 +${lv * 8}%`;
  }
  return `爆发所需锅气 -${lv * 3}`;
}

export function spiceLabel(i: number): string {
  return i < WEAPON_COUNT ? spices[i] : advancedSpices[i - WEAPON_COUNT];
}

export function spiceIconPath(i: number): string {
  return i < WEAPON_COUNT ? SPICE_ICONS[i] : ADV_SPICE_ICONS[i - WEAPON_COUNT] || SPICE_ICONS[i % WEAPON_COUNT];
}

export function hasAffordableUpgrade(save: Api['save']): boolean {
  return save.mods.some((lv) => lv < MAX_MOD_LEVEL && save.coins >= modCost(lv));
}

function chevron(cx: number, cy: number, size: number, color: string) {
  const ctx = ui.ctx;
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = 4;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(cx - size * 0.25, cy - size * 0.5);
  ctx.lineTo(cx + size * 0.3, cy);
  ctx.lineTo(cx - size * 0.25, cy + size * 0.5);
  ctx.stroke();
  ctx.restore();
}

export function drawDim(onTap?: () => void) {
  fillRect(0, 0, W, ui.H, C.dim);
  if (onTap) hot(0, 0, W, ui.H, onTap);
}

export function drawBackdrop() {
  const ctx = ui.ctx;
  const g = ctx.createLinearGradient(0, 0, 0, ui.H);
  g.addColorStop(0, '#18120f');
  g.addColorStop(0.45, '#15100e');
  g.addColorStop(1, '#110d0b');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, ui.H);
  ctx.save();
  const height = Math.max(W * 1024 / 576, ui.H * 0.78);
  const width = height * 576 / 1024;
  drawImg(sprite('sprites/home_bg.jpg'), (W - width) / 2, -ui.H * 0.12, width, height);
  const shade = ctx.createLinearGradient(0, 0, 0, ui.H);
  shade.addColorStop(0, 'rgba(12,9,8,0.82)');
  shade.addColorStop(0.24, 'rgba(14,11,9,0.34)');
  shade.addColorStop(0.42, 'rgba(14,11,9,0.06)');
  shade.addColorStop(0.56, 'rgba(17,13,11,0.38)');
  shade.addColorStop(0.68, '#110d0b');
  ctx.fillStyle = shade;
  ctx.fillRect(0, 0, W, ui.H);
  ctx.restore();
}

/** 静音状态由 main 注入，用于切换喇叭图标 */
export const menuHooks = {
  isMuted: () => false,
};

function drawStartPlaque(x: number, y: number, w: number, h: number, label: string, icon: any, onTap: () => void) {
  const ctx = ui.ctx;
  // 立体漆木底沿投影（零圆角胶囊）
  fillRect(x, y + 6, w, h, '#6e1c0a');
  const grad = ctx.createLinearGradient(0, y, 0, y + h);
  grad.addColorStop(0, '#eb5a29');
  grad.addColorStop(1, '#c73712');
  ctx.fillStyle = grad;
  ctx.fillRect(x, y, w, h);
  // 外细金边 + 内嵌细金框 + 顶部高光
  ctx.strokeStyle = 'rgba(255,214,132,0.48)';
  ctx.lineWidth = 2;
  ctx.strokeRect(x + 1, y + 1, w - 2, h - 2);
  ctx.strokeStyle = 'rgba(255,228,168,0.40)';
  ctx.lineWidth = 2;
  ctx.strokeRect(x + 9, y + 9, w - 18, h - 18);
  fillRect(x + 2, y + 2, w - 4, 2, 'rgba(255,238,196,0.42)');
  // 四角小金钉
  ctx.fillStyle = 'rgba(255,228,168,0.72)';
  const inset = 15;
  ctx.fillRect(x + inset, y + inset, 4, 4);
  ctx.fillRect(x + w - inset - 4, y + inset, 4, 4);
  ctx.fillRect(x + inset, y + h - inset - 4, 4, 4);
  ctx.fillRect(x + w - inset - 4, y + h - inset - 4, 4, 4);

  const fontSize = 46;
  const isz = 44;
  const tw = measure(label, fontSize, 400, 'display');
  const total = isz + 14 + tw;
  const sx = x + (w - total) / 2;
  drawImg(icon, sx, y + (h - isz) / 2, isz, isz, 1);
  text(label, sx + isz + 14, y + h / 2 + 2, { size: fontSize, weight: 400, family: 'display', color: '#fff9ee', shadow: true });
  hot(x, y, w, h, onTap);
}

export function renderMenu(a: Api, fresh: Set<number>) {
  const save = a.save;
  const H = ui.H;
  const ctx = ui.ctx;
  drawBackdrop();

  // 顶部左上：纯净金币读数（无胶囊、无多余按钮；右上完全避让平台胶囊）
  const topY = Math.max(36, ui.safeTop - 8);
  const coinStr = String(save.coins);
  const coinTextW = measure(coinStr, 32, 700, 'sans');
  drawImg(G.iconSprites.coin, 32, topY + 6, 34, 34);
  text(coinStr, 78, topY + 24, { size: 32, weight: 700, color: C.gold, shadow: true });
  const ruleW = Math.max(96, 46 + coinTextW + 24);
  const coinRule = ctx.createLinearGradient(32, 0, 32 + ruleW, 0);
  coinRule.addColorStop(0, 'rgba(255,214,90,0.55)');
  coinRule.addColorStop(1, 'rgba(255,214,90,0)');
  ctx.fillStyle = coinRule;
  ctx.fillRect(32, topY + 48, ruleW, 2);

  const unlockedDiffs = DIFFICULTIES.filter((d) => isDifficultyUnlocked(save, d.id));
  const showDiff = unlockedDiffs.length > 1;
  const nextIdx = MILESTONES.findIndex((m, idx) => !save.claimed[idx]);
  const nextM = nextIdx >= 0 ? MILESTONES[nextIdx] : null;
  const gap = 16;
  const utilH = 72;
  const adviceH = 112;
  const stagePadTop = 26;
  const dockH =
    stagePadTop +
    (showDiff ? 76 + gap : 0) +
    108 +
    gap +
    (nextM ? 36 + gap : 0) +
    112 +
    gap +
    72 +
    12 +
    utilH +
    adviceH;
  const dockTop = H - dockH;

  // 英雄区文案：稳稳落在星空与远山之间，中腹完整留给西湖摊车与橘座
  const compactTop = dockTop - (topY + 64) < 520;
  const kickerY = topY + (compactTop ? 62 : 76);
  const kickerTxt = `${CURRENT_CITY.station} · ${CURRENT_CITY.city} · ${CURRENT_CITY.mapName}`;
  const kickerW = measure(kickerTxt, 23, 600, 'sans');
  const lineLen = 32;
  const lgL = ctx.createLinearGradient(W / 2 - kickerW / 2 - 14 - lineLen, 0, W / 2 - kickerW / 2 - 14, 0);
  lgL.addColorStop(0, 'rgba(255,214,90,0)');
  lgL.addColorStop(1, 'rgba(255,214,90,0.58)');
  ctx.fillStyle = lgL;
  ctx.fillRect(W / 2 - kickerW / 2 - 14 - lineLen, kickerY - 1, lineLen, 2);
  const lgR = ctx.createLinearGradient(W / 2 + kickerW / 2 + 14, 0, W / 2 + kickerW / 2 + 14 + lineLen, 0);
  lgR.addColorStop(0, 'rgba(255,214,90,0.58)');
  lgR.addColorStop(1, 'rgba(255,214,90,0)');
  ctx.fillStyle = lgR;
  ctx.fillRect(W / 2 + kickerW / 2 + 14, kickerY - 1, lineLen, 2);
  text(kickerTxt, W / 2, kickerY, { size: 23, weight: 600, color: 'rgba(255,232,188,0.88)', align: 'center', shadow: true });

  const titleSize = compactTop ? 78 : 88;
  const titleY = kickerY + (compactTop ? 62 : 70);
  // 双层朱砂立体影
  text(GAME_TITLE, W / 2, titleY + 5, { size: titleSize, weight: 400, family: 'display', align: 'center', color: 'rgba(92,24,10,0.88)' });
  text(GAME_TITLE, W / 2, titleY, { size: titleSize, weight: 400, family: 'display', align: 'center', color: '#fff9f0', shadow: true });

  const hookY = titleY + (compactTop ? 46 : 54);
  const hookH = para(CURRENT_CITY.menuHook, 56, hookY, W - 112, { size: 24, weight: 500, color: 'rgba(255,246,235,0.90)', align: 'center', lineH: 34, shadow: true });
  const dishY = hookY + hookH + 18;
  text(`${CURRENT_CITY.city}限定 · ${CURRENT_CITY.dish}`, W / 2, dishY, { size: 23, weight: 600, color: '#ffe08a', align: 'center', shadow: true });
  ui.toastY = dishY + 34;

  // 官方标准适龄提示标识（CADPA 8+）：稳稳落地于摊车左侧青石板空位，不挡主视觉与右上系统胶囊
  const ageW = 64;
  const ageH = Math.round(ageW * 1038 / 810);
  const ageX = 32;
  const ageY = dockTop - ageH - 18;
  drawImg(G.ageIcon, ageX, ageY, ageW, ageH);
  hot(ageX - 12, ageY - 12, ageW + 24, ageH + 24, () => {
    a.play('ui_tap');
    a.openModal('age');
  });

  // 底部无缝暗墨舞台（零圆角大卡片，顶部细金装饰线 + 菱形钉）
  const stageGrad = ctx.createLinearGradient(0, dockTop, 0, H);
  stageGrad.addColorStop(0, 'rgba(19,14,12,0.92)');
  stageGrad.addColorStop(0.28, '#110d0b');
  stageGrad.addColorStop(1, '#110d0b');
  ctx.fillStyle = stageGrad;
  ctx.fillRect(0, dockTop, W, dockH);

  const topRule = ctx.createLinearGradient(36, 0, W - 36, 0);
  topRule.addColorStop(0, 'rgba(255,214,90,0)');
  topRule.addColorStop(0.2, 'rgba(255,214,90,0.36)');
  topRule.addColorStop(0.5, 'rgba(255,214,90,0.62)');
  topRule.addColorStop(0.8, 'rgba(255,214,90,0.36)');
  topRule.addColorStop(1, 'rgba(255,214,90,0)');
  ctx.fillStyle = topRule;
  ctx.fillRect(36, dockTop, W - 72, 2);
  ctx.save();
  ctx.translate(W / 2, dockTop + 1);
  ctx.rotate(Math.PI / 4);
  ctx.fillStyle = C.gold;
  ctx.fillRect(-5, -5, 10, 10);
  ctx.restore();

  let cy = dockTop + stagePadTop;
  const cx = 36;
  const cw = W - 72;

  // 难度页签：无框细下划线风格
  if (showDiff) {
    const tw = cw / unlockedDiffs.length;
    fillRect(cx, cy + 74, cw, 2, 'rgba(255,228,196,0.10)');
    unlockedDiffs.forEach((d, i) => {
      const info = DIFF_SHORT[d.id] || { label: d.badge, sub: '' };
      const on = a.prefs.difficultyIdx === d.id;
      const x = cx + i * tw;
      if (i > 0) fillRect(x, cy + 16, 2, 42, 'rgba(255,228,196,0.10)');
      text(info.label, x + tw / 2, cy + 24, { size: 28, weight: 700, color: on ? C.gold : 'rgba(246,241,234,0.56)', align: 'center' });
      const subTxt = save.clears[d.id] ? `${info.sub} · 已通` : info.sub;
      text(subTxt, x + tw / 2, cy + 54, { size: 20, weight: 500, color: on ? '#ffe4a0' : C.faint, align: 'center' });
      if (on) {
        const ug = ctx.createLinearGradient(x + 20, 0, x + tw - 20, 0);
        ug.addColorStop(0, 'rgba(255,214,90,0)');
        ug.addColorStop(0.2, C.gold);
        ug.addColorStop(0.8, C.warm);
        ug.addColorStop(1, 'rgba(255,138,61,0)');
        ctx.fillStyle = ug;
        ctx.fillRect(x + 20, cy + 72, tw - 40, 4);
      }
      hot(x, cy, tw, 76, () => {
        a.prefs.difficultyIdx = d.id;
        a.persistPrefs();
        a.play('ui_tap');
        a.refreshMenu();
      });
    });
    cy += 76 + gap;
  }

  // 摊主 / 主菜开放式备菜栏（零圆角盒，中间细竖线分隔）
  if (!isWeaponUnlocked(save, a.prefs.starterIdx)) a.prefs.starterIdx = 0;
  const starterIdx = a.prefs.starterIdx;
  if (!isCharacterUnlocked(save, save.chef || 0)) save.chef = 0;
  const chefIdx = save.chef || 0;
  const chef = CHARACTERS[chefIdx];
  const anyFresh = Array.from(fresh).some((i) => isWeaponUnlocked(save, i));
  const selFresh = fresh.has(starterIdx);
  const halfW = cw / 2;

  drawPickerButton(cx, cy, halfW - 12, 108, CHEF_ICONS[chefIdx], chef.name, `${chef.title} · ${chef.active}`, false, () => {
    a.play('ui_tap');
    a.openModal('chef');
  });
  fillRect(cx + halfW - 1, cy + 16, 2, 74, 'rgba(255,228,196,0.12)');
  drawPickerButton(cx + halfW + 12, cy, halfW - 12, 108, DISH_ICONS[starterIdx], dishes[starterIdx], DISH_SHORT_ROLES[starterIdx], !selFresh && anyFresh, () => {
    a.play('ui_tap');
    a.openModal('starter');
  });
  fillRect(cx, cy + 106, cw, 2, 'rgba(255,228,196,0.08)');
  cy += 108 + gap;

  // 里程碑进度
  if (nextM) {
    const cur = Math.min(nextM.target, Math.max(0, nextM.progress(save)));
    text(`下个里程碑：${nextM.title}（${cur}/${nextM.target}）`, W / 2, cy + 16, { size: 22, weight: 500, color: C.muted, align: 'center' });
    cy += 36 + gap;
  }

  // 开始出摊：中式漆木红匾（高度保持 112）
  drawStartPlaque(cx, cy, cw, 112, '开始出摊', G.iconSprites.fire, () => a.startRun());
  cy += 112 + gap;

  // 三个次级入口：无框文字+图标菜单行，按文案长度分配列宽，细竖线分隔
  const canUp = hasAffordableUpgrade(save);
  const unlockedBook = save.book.filter(Boolean).length;
  const links: { label: string; icon: any; ratio: number; badge?: string; onTap: () => void }[] = [
    { label: '小吃车改造', icon: G.iconSprites.cart, ratio: 0.42, badge: canUp ? '可升级' : undefined, onTap: () => { a.play('ui_tap'); menuState.shopFromReceipt = false; a.openModal('shop'); } },
    { label: unlockedBook > 0 ? `图鉴 ${unlockedBook}/8` : '夜市图鉴', icon: G.iconSprites.book, ratio: 0.33, onTap: () => { a.play('ui_tap'); a.openModal('book'); } },
    { label: '销冠榜', icon: G.iconSprites.coin, ratio: 0.25, onTap: () => { a.play('ui_tap'); a.openModal('rank'); } },
  ];
  let linkX = cx;
  links.forEach((lk, i) => {
    const linkW = cw * lk.ratio;
    const x = linkX;
    linkX += linkW;
    if (i > 0) fillRect(x, cy + 16, 2, 40, 'rgba(255,228,196,0.14)');
    const iconSz = 28;
    const tw = measure(lk.label, 24, 600, 'sans');
    const badgeW = lk.badge ? measure(lk.badge, 16, 700, 'sans') + 12 : 0;
    const total = iconSz + 8 + tw + (badgeW ? 8 + badgeW : 0);
    const sx = x + (linkW - total) / 2;
    drawImg(lk.icon, sx, cy + (72 - iconSz) / 2, iconSz, iconSz);
    text(lk.label, sx + iconSz + 8, cy + 37, { size: 24, weight: 600, color: 'rgba(246,241,234,0.92)' });
    if (lk.badge) {
      const bx = sx + iconSz + 8 + tw + 8;
      const by = cy + 23;
      fillRect(bx, by, badgeW, 26, '#c9372c');
      ctx.strokeStyle = 'rgba(255,214,90,0.48)';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(bx + 0.75, by + 0.75, badgeW - 1.5, 24.5);
      text(lk.badge, bx + badgeW / 2, by + 14, { size: 16, weight: 700, color: '#fff9ee', align: 'center' });
    }
    hot(x, cy, linkW, 72, lk.onTap);
  });
  cy += 72 + 12;

  // 底部工具行：音效开关 · 更新日志 · 意见反馈（抖音可选侧边栏）
  fillRect(cx, cy, cw, 2, 'rgba(255,228,196,0.08)');
  const muted = menuHooks.isMuted();
  const utilItems: { key: string; label: string; icon?: any; color: string; onTap?: () => void }[] = [
    { key: 'mute', label: muted ? '静音' : '音效', icon: G.iconSprites[muted ? 'soundOff' : 'soundOn'], color: muted ? C.faint : 'rgba(255,232,190,0.88)', onTap: () => a.toggleMute() },
    { key: 'updates', label: '更新日志', color: 'rgba(246,241,234,0.72)', onTap: () => { a.play('ui_tap'); a.openModal('updates'); } },
    { key: 'feedback', label: '意见反馈', color: 'rgba(246,241,234,0.72)' },
  ];
  if (IS_TT && ttSidebarAvailable()) {
    utilItems.push({
      key: 'sidebar',
      label: '侧边栏',
      color: 'rgba(255,232,190,0.86)',
      onTap: () => {
        a.play('ui_tap');
        ttOpenSidebar((ok) => {
          if (!ok) toast('侧边栏入口暂不可用');
        });
      },
    });
  }
  const uw = cw / utilItems.length;
  utilItems.forEach((item, i) => {
    const ux = cx + i * uw;
    const uy = cy + 4;
    if (item.icon) {
      const isz = 26;
      const tw = measure(item.label, 23, 600, 'sans');
      const total = isz + 8 + tw;
      const sx = ux + (uw - total) / 2;
      drawImg(item.icon, sx, uy + (66 - isz) / 2, isz, isz, muted ? 0.55 : 0.92);
      text(item.label, sx + isz + 8, uy + 34, { size: 23, weight: 600, color: item.color });
    } else {
      text(item.label, ux + uw / 2, uy + 34, { size: 23, weight: 600, color: item.color, align: 'center' });
    }
    if (item.key === 'feedback') feedbackArea(ux, uy, uw, 66);
    else if (item.onTap) hot(ux, uy, uw, 66, item.onTap);
  });

  // 底部《健康游戏忠告》：标题 + 完整正文（严格按平台文案，对称双行不留孤标点）
  const footY = cy + utilH;
  text('《健康游戏忠告》', W / 2, footY + 12, { size: 20, weight: 700, color: 'rgba(241,228,212,0.72)', align: 'center' });
  para('抵制不良游戏，拒绝盗版游戏。注意自我保护，谨防受骗上当。\n适度游戏益脑，沉迷游戏伤身。合理安排时间，享受健康生活。', 24, footY + 28, W - 48, {
    size: 19,
    weight: 500,
    color: 'rgba(221,207,193,0.56)',
    align: 'center',
    lineH: 26,
  });
}

function drawPickerButton(x: number, y: number, w: number, h: number, iconSrc: string, title: string, sub: string, hasNew: boolean, onTap: () => void) {
  const ctx = ui.ctx;
  // 方形漆黑印章头像框 + 细金边（零圆角盒）
  const boxSize = 82;
  const bx = x + 4;
  const by = y + (h - boxSize) / 2;
  fillRect(bx, by, boxSize, boxSize, 'rgba(12,9,8,0.78)');
  ctx.strokeStyle = 'rgba(255,214,90,0.32)';
  ctx.lineWidth = 2;
  ctx.strokeRect(bx + 1, by + 1, boxSize - 2, boxSize - 2);
  iconCenter(sprite(iconSrc), bx + boxSize / 2, by + boxSize / 2, 70);
  if (hasNew) {
    fillRect(bx + boxSize - 22, by - 8, 30, 30, '#c9372c');
    ctx.strokeStyle = 'rgba(255,214,90,0.65)';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(bx + boxSize - 21.25, by - 7.25, 28.5, 28.5);
    text('新', bx + boxSize - 7, by + 8, { size: 18, weight: 700, color: '#fff9ee', align: 'center' });
  }
  const tx = bx + boxSize + 16;
  text(title, tx, y + 36, { size: 29, weight: 700, color: C.ink, maxWidth: w - (tx - x) - 28 });
  text(sub, tx, y + 72, { size: 20, weight: 500, color: C.muted, maxWidth: w - (tx - x) - 28 });
  chevron(x + w - 14, y + h / 2, 20, 'rgba(255,214,90,0.62)');
  hot(x, y, w, h, onTap);
}

// ===================== 摊主 / 主菜选择器 =====================

function pickerCard(o: {
  x: number;
  y: number;
  w: number;
  h: number;
  icon: string;
  name: string;
  line1: string;
  line2: string;
  selected: boolean;
  locked: boolean;
  isNew?: boolean;
  onTap: () => void;
}) {
  const { x, y, w, h } = o;
  fillRR(x, y, w, h, 24, o.selected ? 'rgba(232,90,42,0.16)' : 'rgba(255,255,255,0.04)');
  ui.ctx.strokeStyle = o.selected ? C.gold : C.borderSoft;
  ui.ctx.lineWidth = o.selected ? 3 : 2;
  ui.ctx.beginPath();
  ui.ctx.roundRect(x, y, w, h, 24);
  ui.ctx.stroke();
  const icoBox = Math.min(112, h - 36);
  fillRR(x + 16, y + (h - icoBox) / 2, icoBox, icoBox, 22, 'rgba(0,0,0,0.28)');
  iconCenter(sprite(o.icon), x + 16 + icoBox / 2, y + h / 2, icoBox * 0.86, o.locked ? 0.45 : 1);
  if (o.isNew) {
    fillRR(x + 16 + icoBox - 22, y + 12, 40, 34, 17, C.accent);
    text('新', x + 16 + icoBox - 2, y + 30, { size: 19, weight: 700, color: '#fff', align: 'center' });
  }
  const tx = x + 16 + icoBox + 20;
  const tw = w - (tx - x) - 24;
  text(o.name, tx, y + 38, { size: 32, weight: 700, color: o.locked ? C.faint : C.ink, maxWidth: tw });
  text(o.line1, tx, y + 80, { size: 22, weight: 600, color: o.locked ? C.faint : C.accentInk, maxWidth: tw });
  const lines = wrapLines(o.line2, tw, 21, 500, 'sans');
  lines.slice(0, 2).forEach((ln, i) => {
    text(ln, tx, y + 112 + i * 28, { size: 21, weight: 500, color: C.muted });
  });
  if (o.selected) {
    const label = '当前';
    const bw = measure(label, 20, 700) + 24;
    fillRR(x + w - bw - 14, y + 14, bw, 34, 17, C.gold);
    text(label, x + w - bw / 2 - 14, y + 32, { size: 20, weight: 700, color: '#241218', align: 'center' });
  }
  if (o.locked) iconCenter(G.iconSprites.lock, x + w - 34, y + h - 34, 30, 0.8);
  hot(x, y, w, h, o.onTap);
}

export function renderChefPicker(a: Api) {
  const save = a.save;
  syncCharacterUnlocks(save);
  if (!isCharacterUnlocked(save, save.chef || 0)) save.chef = 0;
  const openCount = CHARACTERS.filter((_, i) => isCharacterUnlocked(save, i)).length;
  const box = centeredBox(700, ui.H - 96);
  const close = () => {
    a.play('ui_tap');
    a.closeModal();
  };
  drawDim(close);
  const c = modalFrame({ ...box, title: '选择摊主', meta: `${openCount} 位可选`, onClose: close });
  scrollTop('chef');
  beginScroll('chef', c.x, c.y, c.w, c.h);
  let cy = c.y + 4;
  CHARACTERS.forEach((chef, i) => {
    const unlocked = isCharacterUnlocked(save, i);
    const selected = (save.chef || 0) === i;
    pickerCard({
      x: c.x,
      y: cy,
      w: c.w,
      h: 152,
      icon: CHEF_ICONS[i],
      name: chef.name,
      line1: unlocked ? `${chef.title} · ${chef.active}` : chef.unlock,
      line2: unlocked ? chef.blurb : '尚未解锁',
      selected,
      locked: !unlocked,
      onTap: () => {
        if (!unlocked) return;
        a.play('ui_tap');
        save.chef = i;
        a.persistSave();
        a.closeModal();
        a.refreshMenu();
      },
    });
    cy += 152 + 14;
  });
  endScroll('chef', cy - c.y + 8);
  button({ x: box.x + (box.w - 300) / 2, y: box.y + box.h - 28 - 84, w: 300, h: 84, label: '返回', kind: 'secondary', size: 30, onTap: close });
}

export function renderStarterPicker(a: Api) {
  const save = a.save;
  if (!isWeaponUnlocked(save, a.prefs.starterIdx)) a.prefs.starterIdx = 0;
  let openCount = 0;
  for (let i = 0; i < WEAPON_COUNT; i++) if (isWeaponUnlocked(save, i)) openCount++;
  const box = centeredBox(700, ui.H - 96);
  const close = () => {
    a.play('ui_tap');
    a.closeModal();
  };
  drawDim(close);
  const c = modalFrame({ ...box, title: '选择主菜', meta: `${openCount} 道可选`, onClose: close });
  scrollTop('starter');
  beginScroll('starter', c.x, c.y, c.w, c.h);
  let cy = c.y + 4;
  for (let i = 0; i < WEAPON_COUNT; i++) {
    const unlocked = isWeaponUnlocked(save, i);
    const selected = unlocked && a.prefs.starterIdx === i;
    pickerCard({
      x: c.x,
      y: cy,
      w: c.w,
      h: 156,
      icon: DISH_ICONS[i],
      name: dishes[i],
      line1: unlocked ? DISH_ROLES[i] : `未解锁：${WEAPON_UNLOCK_HINTS[i]}`,
      line2: unlocked ? starterTraits[i] : '尚未解锁',
      selected,
      locked: !unlocked,
      isNew: unlocked && freshSetHas(i),
      onTap: () => {
        if (!unlocked) return;
        a.play('ui_tap');
        freshSetDelete(i);
        a.prefs.starterIdx = i;
        a.persistPrefs();
        a.closeModal();
        a.refreshMenu();
      },
    });
    cy += 156 + 14;
  }
  endScroll('starter', cy - c.y + 8);
  button({ x: box.x + (box.w - 300) / 2, y: box.y + box.h - 28 - 84, w: 300, h: 84, label: '返回', kind: 'secondary', size: 30, onTap: close });
}

/** 新解锁主菜集合由 main 注入 */
export const freshHook = {
  has: (_i: number) => false,
  delete: (_i: number) => {},
};
function freshSetHas(i: number) {
  return freshHook.has(i);
}
function freshSetDelete(i: number) {
  freshHook.delete(i);
}

// ===================== 小吃车改造 =====================

export function renderShopModal(a: Api) {
  const save = a.save;
  const box = centeredBox(710, ui.H - 80);
  const close = () => {
    a.play('ui_tap');
    menuState.shopFromReceipt = false;
    a.closeModal();
  };
  drawDim(close);
  const c = modalFrame({ ...box, title: '小吃车改造', meta: `金币 ${save.coins}`, onClose: close });
  const footH = 112;
  const bodyH = c.h - footH;
  beginScroll('shop', c.x, c.y, c.w, bodyH);
  let cy = c.y;
  const x = c.x;
  const w = c.w;

  mods.forEach((name, i) => {
    const lv = save.mods[i] || 0;
    const cost = modCost(lv);
    const maxed = lv >= MAX_MOD_LEVEL;
    const lack = Math.max(0, cost - save.coins);
    const statLine = maxed
      ? `当前 ${modStatText(i, lv)} · 已满级`
      : lv === 0
        ? `升至 Lv.1：${modStatText(i, 1)}`
        : `${modStatText(i, lv)} → ${modStatText(i, lv + 1)}`;
    const statLines = wrapLines(statLine, w - 232, 21, 500, 'sans');
    const rowH = 158 + Math.max(0, statLines.length - 1) * 30;
    fillRR(x, cy, w, rowH, 24, menuState.justBoughtIdx === i ? 'rgba(255,214,90,0.12)' : 'rgba(255,255,255,0.045)');
    if (menuState.justBoughtIdx === i) {
      ui.ctx.strokeStyle = 'rgba(255,214,90,0.6)';
      ui.ctx.lineWidth = 2.5;
      ui.ctx.beginPath();
      ui.ctx.roundRect(x, cy, w, rowH, 24);
      ui.ctx.stroke();
    }
    // 左侧信息
    const infoX = x + 20;
    drawImg(sprite(MOD_ICONS[i] || UI_ICONS.fire), infoX, cy + 16, 44, 44);
    text(name, infoX + 54, cy + 38, { size: 30, weight: 700 });
    text(`Lv.${lv}/${MAX_MOD_LEVEL}`, x + w - 196, cy + 32, { size: 22, weight: 700, color: C.gold, align: 'right' });
    // 等级点
    for (let p = 0; p < MAX_MOD_LEVEL; p++) {
      fillRR(infoX + p * 26, cy + 68, 20, 10, 5, p < lv ? '#ffd65a' : 'rgba(255,255,255,0.14)');
    }
    // 数值行（自动换行，绝不压到右侧升级按钮）
    statLines.forEach((ln, li) => {
      text(ln, infoX, cy + 112 + li * 30, { size: 21, weight: 500, color: maxed ? C.gold : '#e6d9ca' });
    });
    // 购买按钮
    const bw = 168;
    const bx = x + w - bw - 16;
    button({
      x: bx,
      y: cy + (rowH - 82) / 2,
      w: bw,
      h: 82,
      label: maxed ? '已满级' : '升级',
      sub: maxed ? undefined : `${cost} 金币`,
      size: 27,
      kind: maxed ? 'secondary' : lack > 0 ? 'secondary' : 'primary',
      disabled: maxed,
      onTap: () => {
        if (maxed) return;
        if (buy(save, i)) {
          menuState.justBoughtIdx = i;
          a.persistSave();
          a.play(2);
          toast(`${mods[i]} 升至 Lv.${save.mods[i]}`);
          a.refreshMenu();
        } else if (lack > 0) {
          a.play('ui_tap');
          toast(`还差 ${lack} 金币，出摊赚金币后可升级`);
        }
      },
    });
    cy += rowH + 14;
  });

  // 备菜台禁选
  cy += 8;
  const open = prepBansOpen(save);
  text(open ? `备菜台禁选 ${(save.bans || []).length}/2` : '备菜台禁选', x + 4, cy + 22, { size: 30, weight: 700 });
  cy += 48;
  if (!open) {
    cy += para('首次通关任意难度后，可以禁选 2 道主菜或调料，它们不再出现在升级三选一里。', x + 4, cy, w - 8, {
      size: 22,
      weight: 500,
      color: C.muted,
      lineH: 32,
    });
  } else {
    cy += para('点一下禁选，再点一次收回。至少留一道主菜。', x + 4, cy, w - 8, { size: 22, weight: 500, color: C.muted, lineH: 32 });
    cy += 12;
    const chips: { id: number; name: string }[] = [];
    for (let i = 0; i < WEAPON_COUNT; i++) if (isWeaponUnlocked(save, i)) chips.push({ id: i, name: dishes[i] });
    for (let i = 0; i < WEAPON_COUNT; i++) chips.push({ id: 8 + i, name: spices[i] });
    for (let i = 0; i < advancedSpices.length; i++) if (isAdvancedSpiceUnlocked(save, i)) chips.push({ id: ADV_SPICE_BASE + i, name: advancedSpices[i] });
    const bans = save.bans || [];
    let px = x + 4;
    const maxX = x + w - 4;
    for (const chip of chips) {
      const label = chip.name;
      const tw = measure(label, 22, 600);
      const cw = tw + (bans.includes(chip.id) ? 76 : 30);
      if (px + cw > maxX) {
        px = x + 4;
        cy += 60;
      }
      const on = bans.includes(chip.id);
      fillRR(px, cy, cw, 50, 25, on ? 'rgba(232,90,42,0.32)' : 'rgba(255,255,255,0.06)');
      ui.ctx.strokeStyle = on ? C.accentInk : C.borderSoft;
      ui.ctx.lineWidth = 2;
      ui.ctx.beginPath();
      ui.ctx.roundRect(px, cy, cw, 50, 25);
      ui.ctx.stroke();
      text(label, px + cw / 2, cy + 26, { size: 22, weight: 600, color: on ? '#fff2e8' : C.muted, align: 'center' });
      const id = chip.id;
      hot(px, cy, cw, 50, () => {
        const next = [...(save.bans || [])];
        const at = next.indexOf(id);
        if (at >= 0) next.splice(at, 1);
        else if (next.length >= 2) {
          toast('两个禁选槽都满了');
          return;
        } else if (id < WEAPON_COUNT) {
          const openWeapons = chips.filter((ch) => ch.id < WEAPON_COUNT).length;
          const bannedWeapons = next.filter((b) => b < WEAPON_COUNT).length;
          if (bannedWeapons + 1 >= openWeapons) {
            toast('至少留一道主菜');
            return;
          }
          next.push(id);
        } else next.push(id);
        save.bans = next;
        a.persistSave();
        a.play('ui_tap');
      });
      px += cw + 10;
    }
    cy += 50;
  }
  cy += 20;
  endScroll('shop', cy - c.y + 12);

  // 底部按钮
  const fy = box.y + box.h - 28 - 84;
  const spent = spentModCoins(save);
  if (spent > 0) {
    button({
      x: c.x,
      y: fy,
      w: 250,
      h: 84,
      label: `退回 ${spent} 金币`,
      kind: 'ghost',
      size: 25,
      onTap: () => {
        const refunded = refundMods(save);
        if (refunded <= 0) return;
        menuState.justBoughtIdx = -1;
        a.persistSave();
        a.play('refund');
        toast(`已无损退回 ${refunded} 金币`);
        a.refreshMenu();
      },
    });
  }
  const hasStart = menuState.shopFromReceipt;
  const btnW = hasStart ? 190 : 240;
  button({
    x: box.x + box.w - 36 - btnW,
    y: fy,
    w: btnW,
    h: 84,
    label: '返回',
    kind: 'secondary',
    size: 30,
    onTap: close,
  });
  if (hasStart) {
    button({
      x: box.x + box.w - 36 - btnW - 12 - 220,
      y: fy,
      w: 220,
      h: 84,
      label: '直接出摊',
      kind: 'gold',
      size: 30,
      onTap: () => {
        menuState.shopFromReceipt = false;
        a.startRun();
      },
    });
  }
}


// ===================== 夜市图鉴 =====================

export function renderBook(a: Api) {
  const save = a.save;
  const box = centeredBox(720, ui.H - 80);
  const close = () => {
    a.play('ui_tap');
    a.closeModal();
  };
  drawDim(close);
  const unlocked = save.book.filter(Boolean).length;
  const pct = Number((unlocked * 1.5).toFixed(1));
  const c = modalFrame({
    ...box,
    title: '中华夜市图鉴',
    meta: menuState.bookTab === 'recipes' ? `${unlocked} / ${WEAPON_COUNT} · +${pct}% 投喂` : undefined,
    onClose: close,
  });

  // 页签
  const tabH = 72;
  const tabW = (c.w - 12) / 2;
  const tabs: { id: 'recipes' | 'city'; label: string }[] = [
    { id: 'recipes', label: '招牌菜谱' },
    { id: 'city', label: '城市风物' },
  ];
  tabs.forEach((t, i) => {
    const on = menuState.bookTab === t.id;
    const x = c.x + i * (tabW + 12);
    fillRR(x, c.y, tabW, tabH, 20, on ? 'rgba(255,214,90,0.16)' : 'rgba(255,255,255,0.045)');
    ui.ctx.strokeStyle = on ? C.gold : C.borderSoft;
    ui.ctx.lineWidth = 2;
    ui.ctx.beginPath();
    ui.ctx.roundRect(x, c.y, tabW, tabH, 20);
    ui.ctx.stroke();
    text(t.label, x + tabW / 2, c.y + tabH / 2 + 1, { size: 28, weight: 700, color: on ? C.gold : C.muted, align: 'center' });
    hot(x, c.y, tabW, tabH, () => {
      if (menuState.bookTab === t.id) return;
      a.play('ui_tap');
      menuState.bookTab = t.id;
      scrollTop('book');
    });
  });

  const bodyY = c.y + tabH + 16;
  const bodyH = c.y + c.h - bodyY;
  beginScroll('book', c.x, bodyY, c.w, bodyH);
  let cy = bodyY;
  if (menuState.bookTab === 'recipes') {
    for (let i = 0; i < WEAPON_COUNT; i++) {
      const has = save.book[i];
      const weaponOpen = isWeaponUnlocked(save, i);
      if (has) {
        const effectLines = wrapLines(packageEffects[i], c.w - 48, 21, 500, 'sans');
        const loreLines = wrapLines(lore[i] || '', c.w - 48, 20, 500, 'sans');
        const h = 34 + 44 + 44 * 3 + 12 + effectLines.length * 30 + 10 + loreLines.length * 28 + 28;
        fillRR(c.x, cy, c.w, h, 24, 'rgba(255,255,255,0.045)');
        // 标题行
        drawImg(sprite(DISH_ICONS[i]), c.x + 20, cy + 18, 44, 44);
        text(packageNames[i], c.x + 74, cy + 42, { size: 31, weight: 700, color: C.gold });
        text('已点亮 +1.5%', c.x + c.w - 22, cy + 42, { size: 21, weight: 600, color: C.okInk, align: 'right' });
        // 三段配方
        let ry = cy + 82;
        const recipeRows: [string, string][] = [
          [DISH_ICONS[i], `${dishes[i]} Lv.${MAX_WEAPON_LV}`],
          [SPICE_ICONS[i], spices[i]],
          [ADV_SPICE_ICONS[i], `${advancedSpices[i]}（同味/2件羁绊可替代）`],
        ];
        for (const [ic, tx] of recipeRows) {
          drawImg(sprite(ic), c.x + 22, ry + 6, 30, 30);
          text(tx, c.x + 62, ry + 22, { size: 22, weight: 600, color: '#e6d9ca', maxWidth: c.w - 100 });
          ry += 44;
        }
        ry += 4;
        for (const ln of effectLines) {
          text(ln, c.x + 24, ry + 14, { size: 21, weight: 500, color: C.accentInk });
          ry += 30;
        }
        ry += 8;
        for (const ln of loreLines) {
          text(ln, c.x + 24, ry + 14, { size: 20, weight: 500, color: C.muted });
          ry += 28;
        }
        cy += h + 14;
      } else {
        const h = 146;
        fillRR(c.x, cy, c.w, h, 24, 'rgba(255,255,255,0.028)');
        text(packageNames[i], c.x + 24, cy + 42, { size: 30, weight: 700, color: C.faint });
        text('未点亮 +1.5%', c.x + c.w - 22, cy + 42, { size: 21, weight: 600, color: C.muted, align: 'right' });
        const unlockExtra = i === 6 ? `（${Math.min(200, save.totalFed)}/200）` : '';
        const reason = weaponOpen ? '组合主菜与调料即可点亮套餐' : `主菜解锁：${WEAPON_UNLOCK_HINTS[i]}${unlockExtra}`;
        const ry = cy + 76;
        const tw = Math.min(c.w - 48, measure(reason, 22, 500) + 74);
        fillRR(c.x + 22, ry, tw, 50, 25, 'rgba(0,0,0,0.28)');
        drawImg(G.iconSprites.lock, c.x + 36, ry + 12, 26, 26);
        text(reason, c.x + 72, ry + 26, { size: 22, weight: 500, color: C.muted, maxWidth: tw - 84 });
        cy += h + 14;
      }
    }
  } else {
    // 城市风物
    const cardPad = 24;
    const innerX = c.x + cardPad;
    const innerW = c.w - cardPad * 2;
    let y = cy + 12;
    text(`${CURRENT_CITY.station} · ${CURRENT_CITY.hashtag}`, innerX, y + 20, { size: 24, weight: 600, color: C.gold });
    y += 52;
    text(`${CURRENT_CITY.city} · ${CURRENT_CITY.mapName}`, innerX, y + 22, { size: 38, weight: 700, family: 'display' });
    y += 60;
    y += para(CURRENT_CITY.menuHook, innerX, y, innerW, { size: 24, weight: 500, color: '#eadfd2', lineH: 36 });
    y += 18;
    const specs: [string, string][] = [
      ['限定招牌菜', CURRENT_CITY.dish],
      ['菜品效果', CURRENT_CITY.dishEffect],
      ['守关博主', CURRENT_CITY.bossName],
      ['风物地标', CURRENT_CITY.culture.join(' · ')],
    ];
    for (const [k, v] of specs) {
      fillRR(innerX, y, innerW, 56, 16, 'rgba(255,255,255,0.045)');
      text(k, innerX + 18, y + 29, { size: 22, weight: 600, color: C.muted });
      text(v, innerX + innerW - 18, y + 29, { size: 22, weight: 600, color: C.ink, align: 'right', maxWidth: innerW - 170 });
      y += 64;
    }
    y += 8;
    y += para(CURRENT_CITY.lore, innerX, y, innerW, { size: 22, weight: 500, color: '#d9cdc0', lineH: 34 });
    y += 22;
    // 印章区
    text('西湖打卡印章', innerX, y + 20, { size: 28, weight: 700, color: C.gold });
    y += 50;
    const cellW = (innerW - 20) / 3;
    CHARACTERS.forEach((chef, index) => {
      const col = index % 3;
      const row = Math.floor(index / 3);
      const sx = innerX + col * (cellW + 10);
      const sy = y + row * 136;
      const got = (save.stamps || []).includes(stampId(index));
      fillRR(sx, sy, cellW, 122, 20, got ? 'rgba(232,90,42,0.18)' : 'rgba(255,255,255,0.03)');
      ui.ctx.strokeStyle = got ? 'rgba(255,158,117,0.6)' : C.borderSoft;
      ui.ctx.lineWidth = 2;
      ui.ctx.beginPath();
      ui.ctx.roundRect(sx, sy, cellW, 122, 20);
      ui.ctx.stroke();
      // 印章圈
      const ccx = sx + cellW / 2;
      const ccy = sy + 46;
      ui.ctx.save();
      ui.ctx.strokeStyle = got ? C.accentInk : 'rgba(255,255,255,0.14)';
      ui.ctx.lineWidth = 3;
      ui.ctx.beginPath();
      ui.ctx.arc(ccx, ccy, 34, 0, Math.PI * 2);
      ui.ctx.stroke();
      ui.ctx.restore();
      text(chef.mark, ccx, ccy + 2, { size: 36, weight: 700, family: 'display', color: got ? C.accentInk : 'rgba(255,255,255,0.2)', align: 'center' });
      text(got ? `${chef.name} · 已真香` : chef.name, sx + cellW / 2, sy + 102, { size: 19, weight: 600, color: got ? C.ink : C.muted, align: 'center', maxWidth: cellW - 8 });
    });
    y += 2 * 136;
    cy = y + 8;
  }
  endScroll('book', cy - bodyY + 12);

  button({ x: box.x + (box.w - 300) / 2, y: box.y + box.h - 28 - 84, w: 300, h: 84, label: '返回', kind: 'secondary', size: 30, onTap: close });
}

// ===================== 销冠榜 =====================

let rankTab: 'friends' | 'global' = 'friends';
let world: Board | undefined;
let rankRequest = 0;
let friends: any;
let rankStatus = '';
let activeCanvas = '';

export function hideRank() {
  rankRequest++;
  if (activeCanvas) {
    try { friends.postMessage({ type: 'hide' }); } catch {}
  }
  activeCanvas = '';
  friends = undefined;
}

export function openRank() {
  hideRank();
  if (IS_TT) {
    rankStatus = '正在打开抖音官方销冠榜';
    const request = rankRequest;
    void ttOpenRank((msg) => {
      if (request === rankRequest) rankStatus = msg;
    });
    return;
  }
  rankTab = 'global';
  world = undefined;
  scrollTop('world');
  rankStatus = '正在读取全服排行';
  const request = rankRequest;
  globalBoard().then(result => {
    if (request !== rankRequest) return;
    world = result;
    rankStatus = '还没有摊主上榜';
  }).catch(() => {
    if (request === rankRequest) rankStatus = '全服榜暂时无法连接，请稍后重试';
  });
}

function drawGlobal(board: Board, x:number, y:number, width:number, height:number) {
  const mine = board.mine;
  fillRR(x, y, width, 68, 18, 'rgba(255,214,90,.12)');
  text(mine ? `我的排名  第 ${mine.rank} 名` : '我还未上榜', x + 22, y + 34, {size:26,weight:700,color:C.gold});
  if (mine) text(`${mine.score} 分`, x + width - 22, y + 34, {size:25,align:'right',color:C.gold});
  const top = y + 82;
  const h = height - 82;
  const step = 104;
  const off = beginScroll('world', x, top, width, h);
  const first = Math.floor(off / step);
  const end = Math.min(board.list.length, Math.ceil((off+h)/step));
  for (let i=first; i<end; ++i) {
    const row = board.list[i];
    const cy = top + i * step;
    fillRR(x,cy,width-10,94,18,row.mine ? 'rgba(255,214,90,.14)' : 'rgba(255,255,255,.05)');
    text(String(row.rank), x+38,cy+47,{size:26,weight:700,align:'center',color:row.rank<=3?C.gold:C.ink});
    drawImg(sprite(CHEF_ICONS[row.chef] || CHEF_ICONS[0]),x+76,cy+12,70,70);
    text(row.mine?'我':`摊主 ${row.alias}`, x+164,cy+31,{size:26,weight:700});
    text(`喂饱 ${Math.floor(row.score / 1000)} 人`,x+164,cy+66,{size:22,color:C.muted});
    text(`${row.score} 分`,x+width-34,cy+47,{size:24,weight:700,color:C.gold,align:'right',maxWidth:220});
  }
  endScroll('world',board.list.length*step);
}

function openFriends() {
  hideRank();
  rankTab = 'friends';
  const client = (globalThis as any).wx;
  const request = rankRequest;
  rankStatus = '正在打开微信好友榜';
  if (!client?.getOpenDataContext) {
    rankStatus = '请在微信小游戏中查看好友榜';
    return;
  }
  const fail = () => {
    if (request === rankRequest) rankStatus = '好友榜暂不可用，请检查微信好友信息授权';
  };
  const show = () => {
    if (request !== rankRequest) return;
    try {
      friends = client.getOpenDataContext();
      if (!friends?.canvas) fail();
    } catch { fail(); }
  };
  const authorize = () => {
    if (request !== rankRequest) return;
    try {
      if (client.authorize) client.authorize({ scope: 'scope.WxFriendInteraction', success: show, fail });
      else show();
    } catch { fail(); }
  };
  try {
    if (client.requirePrivacyAuthorize) client.requirePrivacyAuthorize({ success: authorize, fail });
    else authorize();
  } catch { fail(); }
}

export function renderRank(a: Api) {
  const box = centeredBox(700, Math.min(ui.H - 140, 1320));
  const close = () => {
    a.play('ui_tap');
    a.closeModal();
  };
  drawDim(close);
  const c = modalFrame({ ...box, title: '夜市销冠榜', onClose: close });
  button({ x: box.x + (box.w - 300) / 2, y: box.y + box.h - 28 - 84, w: 300, h: 84, label: '返回', kind: 'secondary', size: 30, onTap: close });
  if (IS_TT) {
    const height = Math.floor(c.h - 16);
    text(rankStatus, W / 2, c.y + height * 0.36, { size: 26, color: C.muted, align: 'center', maxWidth: c.w - 24 });
    button({
      x: c.x + (c.w - 360) / 2,
      y: c.y + height * 0.52,
      w: 360,
      h: 84,
      label: '打开抖音销冠榜',
      kind: 'primary',
      size: 28,
      onTap: () => {
        a.play('ui_tap');
        openRank();
      },
    });
    return;
  }
  const tabWidth = (c.w - 12) / 2;
  button({x:c.x,y:c.y,w:tabWidth,h:70,label:'全服排行',size:26,kind:rankTab==='global'?'primary':'secondary',onTap:openRank});
  button({x:c.x+tabWidth+12,y:c.y,w:tabWidth,h:70,label:'微信好友',size:26,kind:rankTab==='friends'?'primary':'secondary',onTap:openFriends});
  c.y += 88;
  const height = Math.floor(c.h - 104);
  if (rankTab === 'global' && world?.list.length) {
    drawGlobal(world,c.x,c.y,c.w,height);
    return;
  }
  if (friends?.canvas) {
    try {
      const cv = friends.canvas;
      const key = c.w + 'x' + height;
      if (activeCanvas !== key) {
        cv.width = c.w;
        cv.height = height;
        friends.postMessage({ type: 'show' });
        activeCanvas = key;
      }
      ui.ctx.drawImage(cv, c.x, c.y, c.w, height);
      for (const i of [0, 1]) hot(c.x + i * c.w / 2, c.y + height - 62, c.w / 2, 62,
        () => friends?.postMessage({ type: 'page', delta: i ? 1 : -1 }));
      return;
    } catch {
      hideRank();
      rankStatus = '好友榜加载失败，请稍后重试';
    }
  }
  text(rankStatus, W / 2, c.y + height / 2, {size: 26, color: C.muted, align: 'center', maxWidth: c.w - 12});
}

// ===================== 适龄提示 =====================

export function renderAge(a: Api) {
  const paras = [
    '1. 本游戏是一款动作游戏，适用于年满8周岁及以上用户，建议未成年人在家长监护下使用游戏产品。',
    '2. 本游戏基于现代都市故事背景，画面风格为卡通/动漫风格，无基于历史和真实事件改编内容，有着积极快乐的氛围体验。游戏主要玩法为单人模式，没有基于语音和文字的陌生人社交系统。',
    '3. 根据国家相关要求，游戏中用户实名认证系统，未通过实名认证的用户不可进入游戏；认证为未成年人的用户除周五、周六、周日及法定节假日每日20时至21时外其他时间均不可进入游戏；游戏中无付费内容。',
    '4. 本游戏以夜市美食为游戏主题。通过判断食客口味、搭配地方名菜与规划升级路线，锻炼玩家的反应能力和策略规划能力；同时展现杭州西湖等城市夜市美食文化，传递积极乐观的烟火气。',
  ];
  const contentW = 670 - 72;
  let contentH = 8;
  for (const p of paras) contentH += wrapLines(p, contentW - 8, 25, 500, 'sans').length * 40 + 18;
  const boxH = Math.min(ui.H - 140, 126 + contentH + 104 + 20);
  const box = centeredBox(670, boxH);
  const close = () => {
    a.play('ui_tap');
    a.closeModal();
  };
  drawDim(close);
  const c = modalFrame({ ...box, title: '适龄提示（8+）', onClose: close });
  let cy = c.y + 8;
  for (const p of paras) {
    cy += para(p, c.x + 4, cy, c.w - 8, { size: 25, weight: 500, color: '#e6d9ca', lineH: 40 }) + 18;
  }
  button({ x: box.x + (box.w - 300) / 2, y: box.y + box.h - 28 - 84, w: 300, h: 84, label: '返回', kind: 'secondary', size: 30, onTap: close });
}
