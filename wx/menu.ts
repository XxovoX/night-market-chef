import { cityBook } from '../assets/scripts/game';
import { menuView } from '../web/meta';
import { cityRows, stallLabel, stallRows } from '../web/market';
/**
 * 主菜单与局外弹窗：摊主/主菜选择、难度、小吃车改造（含备菜台禁选/无损退回）、
 * 夜市图鉴（招牌菜谱 + 城市风物 + 打卡印章）、销冠榜、适龄提示。
 * 用 Canvas 2D 即时模式 UI 复刻 web 端的全部信息与交互。
 */
import {
  ADV_SPICE_BASE,
  CHARACTERS,
  selectedCity, selectCity,
  DIFFICULTIES,
  MAX_MOD_LEVEL,
  MAX_WEAPON_LV,
  MILESTONES, closestMedal, jar, collect, gift, refreshDay,
  WEAPON_COUNT,
  WEAPON_UNLOCK_HINTS,
  advancedSpices,
  buy,
  formatPickupLine,
  formatStoveLine,
  isAdvancedSpiceUnlocked,
  canChooseChef, dailyChef, modNodes,
  isDifficultyUnlocked,
  isWeaponUnlocked,
  modCost,
  mods,
  prepBansOpen,
  refundMods,
  spices,
  spentModCoins,
  stampId,
  starterTraits,
  syncCharacterUnlocks,
} from '../assets/scripts/game';
import { ADV_SPICE_ICONS, CHEF_ICONS, MOD_ICONS, SPICE_ICONS, UI_ICONS } from '../assets/scripts/polish';
import { feedbackArea } from './updates';
import { globalBoard, type Board } from './global-rank';
import { ttOpenRank, ttOpenSidebar, ttSidebarAvailable } from './tt-platform';
import { DIFF_SHORT, GAME_TITLE, menuGoal } from '../web/meta';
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
  if (idx === 2) return formatPickupLine(lv);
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

export function drawBackdrop(local = false) {
  const ctx = ui.ctx;
  ctx.fillStyle = '#0e0b0a';
  ctx.fillRect(0, 0, W, ui.H);
  ctx.save();
  // 按城市底图原比例铺满竖屏。
  const img = local ? menuHooks.cityHome() : sprite('sprites/home_bg.jpg');
  const w = img?.width || 576, h = img?.height || 1024;
  const scale = Math.max(W / w, ui.H / h);
  const width = w * scale;
  const height = h * scale;
  drawImg(img, (W - width) / 2, (ui.H - height) / 2, width, height);
  const shade = ctx.createLinearGradient(0, 0, 0, ui.H);
  shade.addColorStop(0, 'rgba(10,9,10,0.72)');
  shade.addColorStop(0.26, 'rgba(10,9,10,0.14)');
  shade.addColorStop(0.48, 'rgba(10,9,10,0.02)');
  shade.addColorStop(0.78, 'rgba(10,9,10,0.36)');
  shade.addColorStop(1, 'rgba(10,9,10,0.92)');
  ctx.fillStyle = shade;
  ctx.fillRect(0, 0, W, ui.H);
  // 左下方柔墨晕影：托出无框文字菜单，右侧摊车与橘猫保持透亮
  const leftGlow = ctx.createRadialGradient(W * 0.16, ui.H * 0.72, 16, W * 0.16, ui.H * 0.72, W * 0.68);
  leftGlow.addColorStop(0, 'rgba(10,8,8,0.84)');
  leftGlow.addColorStop(0.55, 'rgba(10,8,8,0.48)');
  leftGlow.addColorStop(1, 'rgba(10,8,8,0)');
  ctx.fillStyle = leftGlow;
  ctx.fillRect(0, ui.H * 0.35, W, ui.H * 0.65);
  ctx.restore();
}

/** 静音状态由 main 注入，用于切换喇叭图标 */
export const menuHooks = {
  cityHome: (): HTMLImageElement | undefined => undefined,
  isMuted: () => false,
};

function drawDiamond(cx: number, cy: number, half: number, color: string, glow?: string) {
  const ctx = ui.ctx;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(Math.PI / 4);
  if (glow) {
    ctx.shadowColor = glow;
    ctx.shadowBlur = 14;
  }
  ctx.fillStyle = color;
  ctx.fillRect(-half, -half, half * 2, half * 2);
  ctx.restore();
}

export function renderMenu(a: Api, fresh: Set<number>) {
  const save = a.save;
  const H = ui.H;
  const ctx = ui.ctx;
  drawBackdrop(save.cityId !== 'hangzhou');

  // 左上角：纯净金币读数（无胶囊、零边框；右上完全留给平台系统胶囊）
  const topY = Math.max(32, ui.safeTop - 10);
  drawImg(G.iconSprites.coin, 36, topY + 6, 32, 32);
  text(String(save.coins), 80, topY + 23, { size: 30, weight: 600, color: '#ffe29a', shadow: true });

  const jx = Math.max(176, 128 + measure(String(save.coins), 30, 600));
  const value = jar(save);
  fillRR(jx - 32, topY + 12, 24, 24, 10, '#e88836');
  fillRR(jx - 28, topY + 8, 16, 6, 3, '#ffe4a0');
  fillRR(jx - 32, topY + 20, 24, 8, 4, '#ffcd67');
  text(value ? '小费 +' + value : '小费罐', jx, topY + 23, { size: 24, weight: 600, color: C.gold, shadow: true });
  hot(jx - 36, topY - 10, 160, 64, () => {
    const info = collect(save);
    if (!info) return openStall(a);
    a.play('pickup_coin');
    a.persistSave();
    a.refreshMenu();
    toast(info);
  });
  text(stallLabel(save), jx + 136, topY + 23, { size: 24, weight: 600, color: C.gold, shadow: true });
  hot(jx + 128, topY - 10, 148, 64, () => openStall(a));

  const city = selectedCity(save);
  // 中上方：电影级海报大标题（干脆利落三层，中腹完整留给西湖全景与摊车）
  const compact = H < 1420;
  const kickerY = topY + (compact ? 64 : 84);
  const kickerTxt = `${city.city} · ${city.mapName}    换城 ›`;
  hot(W / 2 - 188, kickerY - (compact ? 8 : 26), 376, 64, () => {
    a.play('ui_tap');
    a.openModal('city');
  });
  text(kickerTxt, W / 2, kickerY, { size: 22, weight: 500, color: 'rgba(255,236,204,0.82)', align: 'center', shadow: true });

  const titleSize = compact ? 84 : 96;
  const titleY = kickerY + (compact ? 60 : 68);
  text(GAME_TITLE, W / 2, titleY + 4, { size: titleSize, weight: 400, family: 'display', align: 'center', color: 'rgba(95,25,10,0.84)' });
  text(GAME_TITLE, W / 2, titleY, { size: titleSize, weight: 400, family: 'display', align: 'center', color: '#fffaf0', shadow: true });

  const dishY = titleY + (compact ? 68 : 76);
  text(city.dish, W / 2, dishY, { size: 23, weight: 500, color: 'rgba(255,242,222,0.86)', align: 'center', shadow: true });
  ui.toastY = dishY + 34;

  // 底部极静合规区高度核算
  const footAdviceH = 92;
  const footBarH = 82;
  const footTop = H - footAdviceH - footBarH;

  // 左侧无框电影级文字主菜单（稳稳落在左侧空旷湖面与青石板上，绝不挡右侧摊车与橘猫）
  const unlockedDiffs = DIFFICULTIES.filter((d) => isDifficultyUnlocked(save, d.id));
  const showDiff = unlockedDiffs.length > 1;
  const nextIdx = closestMedal(save);
  const nextM = nextIdx >= 0 ? MILESTONES[nextIdx] : null;
  const menuLinkH = compact ? 64 : 74;
  const diffH = showDiff ? 48 : 0;
  const loadoutH = 68;
  const goalH = nextM ? 36 : 0;
  const startH = 112; // 保持 112 逻辑像素主热区
  const totalMenuH = startH + diffH + menuLinkH * 3 + loadoutH + goalH + 14;
  let cy = Math.max(dishY + 42, footTop - totalMenuH - 12);
  const leftX = 42;
  const indentX = 78;

  // 1. 主行动
  const startMidY = cy + startH / 2;
  const startSize = compact ? 58 : 64;
  const startW = measure('开始出摊', startSize, 400, 'display');
  text('开始出摊', indentX, startMidY + 4, { size: startSize, weight: 400, family: 'display', color: 'rgba(105,28,8,0.95)' });
  text('开始出摊', indentX, startMidY, { size: startSize, weight: 400, family: 'display', color: '#ffd65a', shadow: true });
  hot(leftX - 8, cy, indentX - leftX + startW + 44, startH, () => a.startRun());
  cy += startH - 12;

  // 2. 内联难度切换（仅解锁多档后出现，无框轻字 + 暖金底线）
  if (showDiff) {
    let dx = indentX;
    unlockedDiffs.forEach((d, i) => {
      const info = DIFF_SHORT[d.id];
      const on = a.prefs.difficultyIdx === d.id;
      if (i > 0) {
        text('·', dx + 10, cy + 20, { size: 22, weight: 500, color: 'rgba(255,240,218,0.38)', align: 'center' });
        dx += 24;
      }
      const label = on ? info.label + ' · ' + info.threat : info.label;
      const lw = measure(label, 23, on ? 700 : 500, 'sans');
      text(label, dx, cy + 20, { size: 23, weight: on ? 700 : 500, color: on ? '#ffd65a' : 'rgba(255,240,218,0.56)', shadow: true });
      if (on) fillRect(dx, cy + 37, lw, 2, '#ffd65a');
      hot(dx - 8, cy - 4, lw + 16, 48, () => {
        a.prefs.difficultyIdx = d.id;
        a.persistPrefs();
        a.play('ui_tap');
        a.refreshMenu();
      });
      dx += lw + 10;
    });
    cy += diffH;
  }

  cy += 8;

  // 3. 竖排无框主菜单项：小吃车改造 / 夜市图鉴 / 销冠榜
  const canUp = hasAffordableUpgrade(save);
  const unlockedBook = cityBook(save).filter(Boolean).length;
  const links: { label: string; count?: string; dot?: boolean; onTap: () => void }[] = [
    { label: '小吃车改造', dot: canUp, onTap: () => { a.play('ui_tap'); menuState.shopFromReceipt = false; a.openModal('shop'); } },
    { label: '夜市图鉴', count: unlockedBook > 0 ? `${unlockedBook} / 8` : undefined, onTap: () => { a.play('ui_tap'); a.openModal('book'); } },
    { label: '销冠榜', onTap: () => { a.play('ui_tap'); a.openModal('rank'); } },
  ];
  links.forEach((lk) => {
    const midY = cy + menuLinkH / 2;
    const lw = measure(lk.label, 31, 500, 'sans');
    text(lk.label, indentX, midY, { size: 31, weight: 500, color: 'rgba(255,248,238,0.94)', shadow: true });
    let extraW = 0;
    if (lk.dot) {
      drawDiamond(indentX + lw + 22, midY, 6, '#e85a2a', '#e85a2a');
      extraW = 36;
    } else if (lk.count) {
      const cw = measure(lk.count, 23, 500, 'sans');
      text(lk.count, indentX + lw + 18, midY + 1, { size: 23, weight: 500, color: 'rgba(255,220,160,0.78)', shadow: true });
      extraW = 24 + cw;
    }
    hot(indentX - 16, cy, Math.max(240, lw + extraW + 40), menuLinkH, lk.onTap);
    cy += menuLinkH;
  });

  // 4. 极简出战备菜行：摊主小图+名字 · 主菜小图+名字 ›（两段独立可点，直达对应选择器）
  if (!isWeaponUnlocked(save, a.prefs.starterIdx)) a.prefs.starterIdx = 0;
  const starterIdx = a.prefs.starterIdx;
  if (!canChooseChef(save, save.chef || 0)) save.chef = 0;
  const chefIdx = save.chef || 0;
  const chef = CHARACTERS[chefIdx];
  const anyFresh = Array.from(fresh).some((i) => isWeaponUnlocked(save, i));
  const selFresh = fresh.has(starterIdx);

  const loadMidY = cy + loadoutH / 2;
  const icoSz = 42;
  let lx = indentX;
  drawImg(sprite(CHEF_ICONS[chefIdx]), lx, loadMidY - icoSz / 2, icoSz, icoSz);
  const chefW = measure(chef.name, 25, 500, 'sans');
  text(chef.name, lx + icoSz + 10, loadMidY, { size: 25, weight: 500, color: 'rgba(255,244,228,0.88)', shadow: true });
  const free = dailyChef(save);
  const badge = free === chefIdx ? '今日限免' : free >= 0 ? CHARACTERS[free].name + '限免' : '';
  const chefHitW = icoSz + 10 + chefW + 10 + (badge ? measure(badge, 22, 700, 'sans') + 12 : 0);
  if (badge) text(badge, lx + icoSz + chefW + 20, loadMidY, { size: 22, weight: 700, color: C.gold });
  hot(lx - 8, cy, chefHitW + 12, loadoutH, () => {
    a.play('ui_tap');
    a.openModal('chef');
  });

  lx += chefHitW + 4;
  text('·', lx + 6, loadMidY, { size: 24, weight: 600, color: 'rgba(255,232,196,0.48)', align: 'center' });
  lx += 20;

  drawImg(sprite(menuView(save).icons[starterIdx]), lx, loadMidY - icoSz / 2, icoSz, icoSz);
  if (!selFresh && anyFresh) {
    drawDiamond(lx + icoSz - 2, loadMidY - icoSz / 2 + 2, 5, '#e85a2a', '#e85a2a');
  }
  const dishName = menuView(save).dishes[starterIdx];
  const dishW = measure(dishName, 25, 500, 'sans');
  text(dishName, lx + icoSz + 10, loadMidY, { size: 25, weight: 500, color: 'rgba(255,244,228,0.88)', shadow: true });
  chevron(lx + icoSz + 10 + dishW + 16, loadMidY, 16, '#ffd65a');
  const dishHitW = icoSz + 10 + dishW + 30;
  hot(lx - 6, cy, dishHitW + 14, loadoutH, () => {
    a.play('ui_tap');
    a.openModal('starter');
  });
  cy += loadoutH;

  // 5. 极轻里程碑提示（有未完成目标时淡显一行）
  if (nextM) {
    const cur = Math.min(nextM.target, Math.max(0, nextM.progress(save)));
    hot(indentX - 8, cy, 520, 40, () => openStall(a, true));
    text(menuGoal(nextM, cur), indentX, cy + 16, { size: 23, weight: 500, color: '#ffefd6', shadow: true });
  }

  // 底部第一行：左下 8+ 官方适龄标识 + 右下贴底工具栏（音效 / 更新日志 / 意见反馈 / 抖音侧边栏）
  const ageW = 56;
  const ageH = Math.round(ageW * 1038 / 810);
  const ageX = 36;
  const ageY = footTop + footBarH - ageH - 6;
  drawImg(G.ageIcon, ageX, ageY, ageW, ageH);
  hot(ageX - 12, ageY - 12, ageW + 24, ageH + 24, () => {
    a.play('ui_tap');
    a.openModal('age');
  });

  const muted = menuHooks.isMuted();
  const utilItems: { key: string; label: string; icon?: any; color: string; onTap?: () => void }[] = [
    { key: 'mute', label: muted ? '静音' : '音效', icon: G.iconSprites[muted ? 'soundOff' : 'soundOn'], color: muted ? C.faint : 'rgba(255,236,204,0.88)', onTap: () => a.toggleMute() },
    { key: 'updates', label: '更新日志', color: 'rgba(255,242,226,0.78)', onTap: () => { a.play('ui_tap'); a.openModal('updates'); } },
    { key: 'feedback', label: '意见反馈', color: 'rgba(255,242,226,0.78)' },
  ];
  if (IS_TT && ttSidebarAvailable()) {
    utilItems.push({
      key: 'sidebar',
      label: '侧边栏',
      color: 'rgba(255,236,204,0.86)',
      onTap: () => {
        a.play('ui_tap');
        ttOpenSidebar((ok) => {
          if (!ok) toast('侧边栏入口暂不可用');
        });
      },
    });
  }
  const utilGap = 28;
  const utilSizes = utilItems.map((it) => {
    const tw = measure(it.label, 23, 500, 'sans');
    return (it.icon ? 24 + 8 : 0) + tw;
  });
  const totalUtilW = utilSizes.reduce((s, v) => s + v, 0) + utilGap * (utilItems.length - 1);
  let ux = W - 36 - totalUtilW;
  const utilY = footTop + footBarH - 58;
  utilItems.forEach((item, i) => {
    const iw = utilSizes[i];
    if (item.icon) {
      drawImg(item.icon, ux, utilY + (56 - 24) / 2, 24, 24, muted ? 0.55 : 0.92);
      text(item.label, ux + 32, utilY + 28, { size: 23, weight: 500, color: item.color, shadow: true });
    } else {
      text(item.label, ux, utilY + 28, { size: 23, weight: 500, color: item.color, shadow: true });
    }
    const hitX = ux - 10;
    const hitW = iw + 20;
    if (item.key === 'feedback') feedbackArea(hitX, utilY - 6, hitW, 66);
    else if (item.onTap) hot(hitX, utilY - 6, hitW, 66, item.onTap);
    ux += iw + utilGap;
  });

  // 底部《健康游戏忠告》：标题 + 对称双行完整正文
  const adviceTop = footTop + footBarH + 4;
  text('《健康游戏忠告》', W / 2, adviceTop + 10, { size: 19, weight: 700, color: 'rgba(241,228,212,0.62)', align: 'center' });
  para('抵制不良游戏，拒绝盗版游戏。注意自我保护，谨防受骗上当。\n适度游戏益脑，沉迷游戏伤身。合理安排时间，享受健康生活。', 24, adviceTop + 24, W - 48, {
    size: 18,
    weight: 500,
    color: 'rgba(221,207,193,0.48)',
    align: 'center',
    lineH: 24,
  });
}

// ===================== 摊主 / 主菜选择器 =====================

function pickerCard(o: {
  x: number;
  y: number;
  w: number;
  h: number;
  icon: string;
  cart?: number;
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
  const cart = o.cart === undefined ? undefined : G.cartPacks[o.cart]?.base;
  iconCenter(cart || sprite(o.icon), x + 16 + icoBox / 2, y + h / 2, cart ? icoBox : icoBox * 0.86, o.locked ? (cart ? 0.84 : 0.45) : 1);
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
  if (o.locked) iconCenter(G.iconSprites.lock, x + w - 34, o.cart === undefined ? y + h - 34 : y + 34, 30, 0.8);
  hot(x, y, w, h, o.onTap);
}

export function renderCityPicker(a: Api) {
  drawDim(a.closeModal);
  const box = centeredBox(690, 694);
  ui.toastY = Math.min(ui.toastY, box.y - 76);
  const c = modalFrame({ ...box, title: '选择城市', onClose: a.closeModal });
  cityRows(a.save).forEach((row, i) => {
    const y = c.y + i * 182;
    const x = c.x + 24;
    fillRR(c.x, y, c.w, 162, 24, row.current ? '#462b18' : row.open ? '#37241a' : '#251d19');
    text(row.title, x, y + 38, { size: 32, weight: 700, color: C.ink });
    text(row.status, c.x + c.w - 24, y + 38, { size: 24, weight: 600, color: C.gold, align: 'right' });
    text(row.progress, x, y + 84, { size: 24, weight: 500, color: C.muted });
    text(row.detail, x, y + 126, { size: 23, weight: 500, color: '#ead7bc', maxWidth: c.w - 48 });
    if (row.open) hot(c.x, y, c.w, 162, () => {
      if (!selectCity(a.save, row.id)) return;
      a.play('ui_tap');
      if (!row.current) {
        a.prefs.difficultyIdx = 0;
        a.persistPrefs();
        a.persistSave();
        a.refreshMenu();
      }
      a.closeModal();
    });
  });
}

export function renderChefPicker(a: Api) {
  const save = a.save;
  syncCharacterUnlocks(save);
  if (!canChooseChef(save, save.chef || 0)) save.chef = 0;
  const free = dailyChef(save);
  const openCount = CHARACTERS.filter((_, i) => canChooseChef(save, i)).length;
  const box = centeredBox(700, ui.H - 96);
  const close = () => {
    a.play('ui_tap');
    a.closeModal();
  };
  drawDim(close);
  const c = modalFrame({ ...box, title: '选择摊主', meta: `${openCount} 位可选`, onClose: close });
  beginScroll('chef', c.x, c.y, c.w, c.h);
  let cy = c.y + 4;
  CHARACTERS.forEach((chef, i) => {
    const unlocked = canChooseChef(save, i);
    const selected = (save.chef || 0) === i;
    pickerCard({
      x: c.x,
      y: cy,
      w: c.w,
      h: 152,
      icon: CHEF_ICONS[i],
      cart: i,
      name: chef.name,
      line1: i === free ? '今日限免 1 局 · 不盖章' : i===3 && unlocked && !save.chefs[i] ? `体验剩 ${save.market.trials} 局` : unlocked ? `${chef.title} · ${chef.active}` : chef.unlock,
      line2: chef.blurb,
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
      icon: menuView(save).icons[i],
      name: menuView(save).dishes[i],
      line1: unlocked ? menuView(save).roles[i] : `未解锁：${WEAPON_UNLOCK_HINTS[i]}`,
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
    const statLines = i === 2
      ? modStatText(i, maxed ? lv : lv + 1).split(' · ').map((line, j) => {
          if (!lv || maxed) return line;
          return modStatText(i, lv).split(' · ')[j] + ' → ' + line.slice(line.lastIndexOf(' ') + 1);
        })
      : wrapLines(statLine, w - 232, 21, 500, 'sans');
    for (let j = 0; j < modNodes[i].length; j++) {
      const level = 4 * (j + 1);
      statLines.push(...wrapLines((lv >= level ? '已开' : 'Lv.' + level) + ' · ' + modNodes[i][j], w - 232, 22, 500, 'sans'));
    }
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
    for (let i = 0; i < WEAPON_COUNT; i++) if (isWeaponUnlocked(save, i)) chips.push({ id: i, name: menuView(save).dishes[i] });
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
  const unlocked = cityBook(save).filter(Boolean).length;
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
      const has = cityBook(save)[i];
      const weaponOpen = isWeaponUnlocked(save, i);
      if (has) {
        const effectLines = wrapLines(menuView(save).packageEffects[i], c.w - 48, 21, 500, 'sans');
        const loreLines = wrapLines(menuView(save).lore[i] || '', c.w - 48, 20, 500, 'sans');
        const h = 34 + 44 + 44 * 3 + 12 + effectLines.length * 30 + 10 + loreLines.length * 28 + 28;
        fillRR(c.x, cy, c.w, h, 24, 'rgba(255,255,255,0.045)');
        // 标题行
        drawImg(sprite(menuView(save).icons[i]), c.x + 20, cy + 18, 44, 44);
        text(menuView(save).packageNames[i], c.x + 74, cy + 42, { size: 31, weight: 700, color: C.gold });
        text('已点亮 +1.5%', c.x + c.w - 22, cy + 42, { size: 21, weight: 600, color: C.okInk, align: 'right' });
        // 三段配方
        let ry = cy + 82;
        const recipeRows: [string, string][] = [
          [menuView(save).icons[i], `${menuView(save).dishes[i]} Lv.${MAX_WEAPON_LV}`],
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
        text(menuView(save).packageNames[i], c.x + 24, cy + 42, { size: 30, weight: 700, color: C.faint });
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
    const city = selectedCity(save);
    const cardPad = 24;
    const innerX = c.x + cardPad;
    const innerW = c.w - cardPad * 2;
    let y = cy + 12;
    text(`${city.station} · ${city.hashtag}`, innerX, y + 20, { size: 24, weight: 600, color: C.gold });
    y += 52;
    text(`${city.city} · ${city.mapName}`, innerX, y + 22, { size: 38, weight: 700, family: 'display' });
    y += 60;
    y += para(city.menuHook, innerX, y, innerW, { size: 24, weight: 500, color: '#eadfd2', lineH: 36 });
    y += 18;
    const specs: [string, string][] = [
      ['限定招牌菜', city.dish],
      ['菜品效果', city.dishEffect],
      ['守关人物', city.bossName],
      ['风物地标', city.culture.join(' · ')],
    ];
    for (const [k, v] of specs) {
      fillRR(innerX, y, innerW, 56, 16, 'rgba(255,255,255,0.045)');
      text(k, innerX + 18, y + 29, { size: 22, weight: 600, color: C.muted });
      text(v, innerX + innerW - 18, y + 29, { size: 22, weight: 600, color: C.ink, align: 'right', maxWidth: innerW - 170 });
      y += 64;
    }
    y += 8;
    y += para(city.lore, innerX, y, innerW, { size: 22, weight: 500, color: '#d9cdc0', lineH: 34 });
    y += 22;
    // 印章区
    text(city.city + '打卡印章', innerX, y + 20, { size: 28, weight: 700, color: C.gold });
    y += 50;
    const cellW = (innerW - 20) / 3;
    CHARACTERS.forEach((chef, index) => {
      const col = index % 3;
      const row = Math.floor(index / 3);
      const sx = innerX + col * (cellW + 10);
      const sy = y + row * 136;
      const got = (save.stamps || []).includes(stampId(index, city.id));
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
    '4. 本游戏以夜市美食为游戏主题。通过判断食客口味、搭配地方名菜与规划升级路线，锻炼玩家的反应能力和策略规划能力；同时展现杭州西湖、武汉江汉路、成都锦里等城市夜市美食文化，传递积极乐观的烟火气。',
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

let showMedals = false;
function openStall(a: Api, medals = false) {
  refreshDay(a.save);
  scrollTop('stall');
  showMedals = medals;
  a.openModal('stall');
}

export function renderStall(a: Api) {
  const s = a.save;
  const close = () => a.closeModal();
  drawDim(close);
  const box = centeredBox(704, ui.H - 96);
  const c = modalFrame({ ...box, title: '今日营业', meta: '金币 ' + s.coins, onClose: close });
  ui.toastY = Math.max(8, c.y - 76);
  const rows = stallRows(s);
  const height = (r: (typeof rows)[number]) => (r.head || r.choose !== undefined ? 80 : 60);
  if (showMedals) {
    showMedals = false;
    ui.scrollContent.stall = rows.reduce((n, r) => n + height(r), 0);
    ui.scrollOff.stall = rows
      .slice(
        0,
        rows.findIndex((r) => r.title === '夜市勋章'),
      )
      .reduce((n, r) => n + height(r), 0);
  }
  const offset = beginScroll('stall', c.x, c.y, c.w, c.h);
  let y = c.y;
  for (const row of rows) {
    const h = height(row),
      tap = row.choose !== undefined;
    if (y + h >= c.y + offset && y < c.y + offset + c.h) {
      if (tap) fillRR(c.x, y, c.w, h - 4, 16, '#42281a');
      const color = row.done ? '#83dba5' : row.head ? C.gold : C.ink;
      text(row.title, c.x + 12, y + h / 2, {
        size: row.head ? 30 : 25,
        weight: row.head ? 700 : 500,
        color,
        maxWidth: c.w - 48 - measure(row.value, 23, 500),
      });
      text(row.value, c.x + c.w - 12, y + h / 2, {
        size: 23,
        weight: 500,
        color: tap ? C.gold : row.done ? color : C.muted,
        align: 'right',
      });
      if (tap)
        hot(c.x, y, c.w, h, () => {
          const message = gift(s, row.choose);
          if (message) {
            a.play('pickup_chest');
            a.persistSave();
            a.refreshMenu();
            toast(message);
          }
        });
    }
    y += h;
  }
  endScroll('stall', y - c.y);
  button({
    x: box.x + (box.w - 300) / 2,
    y: box.y + box.h - 108,
    w: 300,
    h: 80,
    label: '返回',
    kind: 'secondary',
    size: 30,
    onTap: close,
  });
}
