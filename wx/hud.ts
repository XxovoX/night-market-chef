/**
 * 局内界面：HUD、颠勺按钮、触屏引导、三选一卡牌、暂停、倒地续摊、关底胜利演出、结算小票与小票预览。
 */
import { ttVideoLabel } from './tt-platform';
import { feedbackArea } from './updates';
import { dashButton } from '../web/dash';
import {
  BOSS_DANMAKU,
  BOSS_SPAWN_TIME,
  BRANCH_BASE,
  BUFF_DROPS,
  CHARACTERS,
  CURRENT_CITY,
  DIFFICULTIES,
  HEX_AUGMENTS,
  HEX_INDEX,
  MAX_SLOTS,
  MAX_WEAPON_LV,
  SYNERGY_INFO,
  WEAPON_COUNT,
  advancedSpiceTotal,
  advancedSpices,
  dishes,
  isDifficultyUnlocked,
  packageEffects,
  packageNames,
  spiceTotalEffect,
  type Game,
  type SynergyId,
} from '../assets/scripts/game';
import { ADV_SPICE_ICONS, CHEF_ICONS, DISH_ICONS, SPICE_ICONS, UI_ICONS } from '../assets/scripts/polish';
import { platform } from '../assets/scripts/platform';
import { CHEF_ACTIVE_SHORT, CHOICE_META, choiceMark, recommend, reactionRows, recipeLabel, DISH_SHORT_NAMES, GAME_TITLE } from '../web/meta';
import { receiptStory, formatDamageNum, formatDuration, formatNightClock, receiptHeading } from '../web/receipt';
import type { Api } from './api';
import { getMetrics, IS_TT, sprite } from './env';
import { G } from './gfx';
import { hasAffordableUpgrade, menuHooks, spiceIconPath, spiceLabel } from './menu';
import { beginScroll, button, C, centeredBox, clamp, drawImg, endScroll, fillRR, fillRect, hot, iconCenter, measure, modalFrame, para, text, toast, ui, W, wrapLines } from './ui';

export const hudState = {
  movedInRun: false,
  dashedInRun: false,
  hintDismissed: false,
  formulas:false,
  choiceUnlockAt: 0,
  lastChoicesKey: '',
  pickedCid: -1,
  equipTipKey: '',
  equipTipText: '',
  equipTipUntil: 0,
  damageOpen: false,
  receiptKey: '',
  previewCanvas: null as any,
  previewPath: '',
  bonusTags: [] as string[],
  lastDashTap: 0,
};

export function resetHudState() {
  hudState.movedInRun = false;
  hudState.dashedInRun = false;
  hudState.formulas=false;
  hudState.hintDismissed = false;
  hudState.choiceUnlockAt = 0;
  hudState.lastChoicesKey = '';
  hudState.pickedCid = -1;
  hudState.equipTipKey = '';
  hudState.equipTipText = '';
  hudState.equipTipUntil = 0;
  hudState.damageOpen = false;
  hudState.receiptKey = '';
  hudState.bonusTags = [];
}

function dashCircle(cx: number, cy: number, r: number, color: string, lw: number) {
  const ctx = ui.ctx;
  ctx.strokeStyle = color;
  ctx.lineWidth = lw;
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.stroke();
}

// ===================== 局内 HUD =====================

export function renderHud(a: Api) {
  const g = a.game;
  if (!g) return;
  const ctx = ui.ctx;
  const top = ui.safeTop;
  const left = 24;
  const right = W - 24;

  // 0. 顶部经验条
  const xpRatio = clamp(g.xp / Math.max(1, g.need), 0, 1);
  const xpY = Math.max(6, top - 30);
  fillRR(left, xpY, W - 48, 14, 7, 'rgba(255,255,255,0.14)');
  if (xpRatio > 0.01) {
    fillRR(left, xpY, Math.max(14, (W - 48) * xpRatio), 14, 7, xpRatio >= 0.8 ? '#ffe066' : '#f5b93c');
  }

  // 1. 顶栏：暂停 / 等级 / 倒计时 / 战绩
  const rowY = top + 4;
  const btnS = 56;
  fillRR(left, rowY, btnS, btnS, 28, C.glass);
  fillRect(left + 19, rowY + 17, 6, 22, C.ink);
  fillRect(left + 31, rowY + 17, 6, 22, C.ink);
  const pauseHit = () => a.openPause();
  hot(left - 4, rowY - 4, btnS + 8, btnS + 8, pauseHit);

  const lvX = left + btnS + 10;
  const lvLabel = `Lv.${g.level}`;
  const lvW = Math.max(74, measure(lvLabel, 27, 700) + 28);
  fillRR(lvX, rowY + 6, lvW, 44, 14, C.gold);
  text(lvLabel, lvX + lvW / 2, rowY + 29, { size: 27, weight: 700, color: '#241218', align: 'center' });

  const clockX = lvX + lvW + 10;
  const bossOn = !!(g.boss && g.boss.life > 0);
  const clockLabel = bossOn ? `决战 ${formatDuration(g.overtime)}` : g.endlessRound ? `${g.endlessRound}轮 ${formatDuration(g.endlessLeft)}` : formatDuration(Math.max(0, BOSS_SPAWN_TIME - g.time));
  const clockW = measure(clockLabel, 28, 700) + 70;
  fillRR(clockX, rowY + 2, clockW, 52, 26, bossOn ? 'rgba(196,42,30,0.94)' : C.glass);
  drawImg(sprite('./sprites/guest_boss.png'), clockX + 12, rowY + 13, 30, 30);
  text(clockLabel, clockX + 52, rowY + 29, { size: 28, weight: 700, color: '#fff' });

  // 右侧战绩胶囊
  const fedLabel = `${g.fed}`;
  const coinLabel = `${g.coins}`;
  const statW = 18 + measure('喂饱', 23, 600) + 8 + measure(fedLabel, 26, 700) + 18 + 26 + 8 + measure(coinLabel, 26, 700) + 22;
  const statX = right - statW;
  fillRR(statX, rowY + 4, statW, 48, 24, C.glass);
  let sx = statX + 16;
  text('喂饱', sx, rowY + 29, { size: 23, weight: 600, color: C.ink });
  sx += measure('喂饱', 23, 600) + 8;
  text(fedLabel, sx, rowY + 29, { size: 26, weight: 700, color: C.gold });
  sx += measure(fedLabel, 26, 700) + 16;
  drawImg(G.iconSprites.coin, sx, rowY + 15, 26, 26);
  sx += 30;
  text(coinLabel, sx, rowY + 29, { size: 26, weight: 700, color: C.gold });

  // 2. 耐心条 + 锅气条
  const barY = rowY + 66;
  const hpW = Math.round((W - 48) * 0.535);
  const heatW = W - 48 - hpW - 12;
  const barH = 36;
  const hpRatio = clamp(g.hp / Math.max(1, g.max), 0, 1);
  fillRR(left, barY, hpW, barH, 18, 'rgba(14,12,11,0.82)');
  if (hpRatio > 0.01) {
    ctx.save();
    ui.ctx.beginPath();
    ui.ctx.roundRect(left, barY, hpW, barH, 18);
    ui.ctx.clip();
    const hg = ctx.createLinearGradient(left, 0, left + hpW, 0);
    hg.addColorStop(0, '#e85442');
    hg.addColorStop(1, '#ff9b42');
    ctx.fillStyle = hg;
    ctx.fillRect(left, barY, hpW * hpRatio, barH);
    ctx.restore();
  }
  const shieldTxt = g.shield > 0 ? ` +盾${Math.ceil(g.shield)}` : '';
  text(`耐心 ${Math.ceil(g.hp)}/${g.max}${shieldTxt}`, left + hpW / 2, barY + 19, { size: 22, weight: 700, color: '#fff', align: 'center', shadow: true });

  const heatRatio = g.fever > 0 ? Math.min(1, g.fever / g.feverDuration) : Math.min(1, g.heat / Math.max(1, g.heatThreshold));
  const heatX = left + hpW + 12;
  fillRR(heatX, barY, heatW, barH, 18, 'rgba(14,12,11,0.82)');
  if (heatRatio > 0.01) {
    ctx.save();
    ui.ctx.beginPath();
    ui.ctx.roundRect(heatX, barY, heatW, barH, 18);
    ui.ctx.clip();
    const tg = ctx.createLinearGradient(heatX, 0, heatX + heatW, 0);
    tg.addColorStop(0, '#f59e0b');
    tg.addColorStop(1, '#e85442');
    ctx.fillStyle = tg;
    ctx.fillRect(heatX, barY, heatW * heatRatio, barH);
    ctx.restore();
  }
  const heatLabel = g.fever > 0 ? `锅气爆发 ${g.fever.toFixed(1)}s` : `锅气 ${Math.floor(heatRatio * 100)}%`;
  text(heatLabel, heatX + heatW / 2, barY + 19, { size: 22, weight: 700, color: '#fff', align: 'center', shadow: true });

  let belowY = barY + barH + 10;

  // 3. Boss 条
  if (bossOn && g.boss) {
    const fedRatio = clamp(1 - g.boss.hp / Math.max(1, g.boss.maxHp), 0, 1);
    fillRR(left, belowY, W - 48, 40, 20, 'rgba(48,16,12,0.92)');
    ctx.save();
    ui.ctx.beginPath();
    ui.ctx.roundRect(left, belowY, W - 48, 40, 20);
    ui.ctx.clip();
    const bg = ctx.createLinearGradient(left, 0, W - 48, 0);
    bg.addColorStop(0, '#f59e0b');
    bg.addColorStop(1, '#ffd65a');
    ctx.fillStyle = bg;
    ctx.fillRect(left, belowY, (W - 48) * fedRatio, 40);
    ctx.restore();
    const phaseTag = g.phaseLabel;
    text(`500万粉博主 (${phaseTag}) · 喂服 ${Math.floor(fedRatio * 100)}%`, W / 2, belowY + 21, { size: 23, weight: 700, color: '#fff', align: 'center', shadow: true });
    belowY += 50;
  }

  // 4. 已装备槽位 + 羁绊 + 连喂
  const eqW: { i: number; lv: number }[] = [];
  const eqP: { i: number; lv: number }[] = [];
  for (let i = 0; i < WEAPON_COUNT; i++) if (g.weapons[i] > 0) eqW.push({ i, lv: g.weapons[i] });
  for (let i = 0; i < WEAPON_COUNT + advancedSpices.length; i++) if (g.passives[i] > 0) eqP.push({ i, lv: g.passives[i] });
  let eqX = left;
  const cellS = 52;
  const drawCell = (kind: 'w' | 'p', i: number, lv: number) => {
    const isEvo = kind === 'w' && lv === 6;
    const size = kind === 'w' ? cellS : 46;
    const cy = belowY + (cellS - size) / 2;
    fillRR(eqX, cy, size, size, 14, isEvo ? 'rgba(232,120,42,0.55)' : kind === 'p' ? 'rgba(20,38,32,0.84)' : C.glass);
    if (isEvo) {
      ui.ctx.strokeStyle = C.gold;
      ui.ctx.lineWidth = 2;
      ui.ctx.beginPath();
      ui.ctx.roundRect(eqX, cy, size, size, 14);
      ui.ctx.stroke();
    }
    const iconSrc = kind === 'w' ? DISH_ICONS[i] : spiceIconPath(i);
    iconCenter(sprite(iconSrc), eqX + size / 2, cy + size / 2, size * 0.62);
    // 等级角标
    const badgeTxt = isEvo ? '满' : String(lv);
    const bw = Math.max(26, measure(badgeTxt, 18, 700) + 12);
    fillRR(eqX + size - bw + 4, cy + size - 26, bw, 26, 13, '#181818');
    text(badgeTxt, eqX + size - bw / 2 + 4, cy + size - 12, { size: 18, weight: 700, color: C.gold, align: 'center' });
    // 点击显示详情
    const name = kind === 'w' ? (isEvo ? packageNames[i] : dishes[i]) : spiceLabel(i);
    const branch = kind === 'w' ? recipeLabel(g, i) : '';
    const branchTxt = branch ? ` · 秘方：${branch}` : '';
    const goldenTxt = kind === 'w' && g.golden[i] ? ` · 黄金配方 · ${g.goldenText(i)}` : '';
    const detail =
      kind === 'w'
        ? (isEvo ? packageEffects[i] : '') + branchTxt + goldenTxt
        : i < WEAPON_COUNT
          ? spiceTotalEffect(i, lv)
          : advancedSpiceTotal(i - WEAPON_COUNT, lv);
    const key = `${kind}_${i}`;
    hot(eqX - 2, cy - 2, size + 4, size + 4, () => {
      a.play('ui_tap');
      if (hudState.equipTipKey === key) {
        hudState.equipTipKey = '';
        return;
      }
      hudState.equipTipKey = key;
      hudState.equipTipText = `${name} ${isEvo ? '招牌套餐' : `Lv.${lv}`}\n${detail || '查看详情'}`;
      hudState.equipTipUntil = ui.now + 3000;
    });
    eqX += size + 8;
  };
  for (const it of eqW) drawCell('w', it.i, it.lv);
  if (eqW.length && eqP.length) eqX += 4;
  for (const it of eqP) drawCell('p', it.i, it.lv);

  // 右侧羁绊 + 连喂
  let synX = right;
  const synBadges: { label: string }[] = [];
  for (const tag of ['street', 'fresh', 'spicy'] as SynergyId[]) {
    const lv = g.synergyLevel(tag);
    if (lv > 0) synBadges.push({ label: `${SYNERGY_INFO[tag].name} ${lv}` });
  }
  for (const sb of synBadges) {
    const bw = measure(sb.label, 20, 600) + 24;
    synX -= bw;
    fillRR(synX, belowY + 8, bw, 36, 12, 'rgba(232,90,42,0.88)');
    text(sb.label, synX + bw / 2, belowY + 27, { size: 20, weight: 600, color: '#fff', align: 'center' });
    synX -= 6;
  }
  if (g.combo >= 3) {
    const label = g.comboTier === 3 ? `${g.combo} 连喂 · 巅峰！` : `${g.combo} 连喂！`;
    const bw = measure(label, 25, 700) + 32;
    const bx = right - bw;
    // 右侧空位足够时和装备同行，否则独占下一行，避免长播报覆盖连喂数。
    const wrap = bx < eqX + 8 || synBadges.length > 0;
    const by = belowY + (wrap ? cellS + 4 : (cellS - 42) / 2);
    if (wrap) belowY += 48;
    if (g.comboTier === 3) {
      fillRR(bx, by, bw, 42, 21, '#ffd65a');
      text(label, bx + bw / 2, by + 22, { size: 25, weight: 700, color: '#181818', align: 'center' });
    } else if (g.comboTier === 2) {
      fillRR(bx, by, bw, 42, 21, '#e85a2a');
      text(label, bx + bw / 2, by + 22, { size: 25, weight: 700, color: '#fff', align: 'center' });
    } else {
      fillRR(bx, by, bw, 42, 21, '#ffd65a');
      text(label, bx + bw / 2, by + 22, { size: 25, weight: 700, color: '#181818', align: 'center' });
    }
    ui.ctx.fillStyle = '#fff6c5';
    ui.ctx.fillRect(bx + bw * 0.12, by + 37, bw * 0.76 * Math.min(1, g.comboTimer / g.comboDuration), 4);
  }
  belowY += cellS + 8;

  // 装备详情浮层
  if (hudState.equipTipKey && ui.now < hudState.equipTipUntil) {
    const lines = wrapLines(hudState.equipTipText, W - 120, 21, 500, 'sans');
    const boxH = 20 + lines.length * 30;
    fillRR(left, belowY, W - 48, boxH, 16, 'rgba(18,14,12,0.96)');
    ui.ctx.strokeStyle = 'rgba(255,214,90,0.55)';
    ui.ctx.lineWidth = 2;
    ui.ctx.beginPath();
    ui.ctx.roundRect(left, belowY, W - 48, boxH, 16);
    ui.ctx.stroke();
    lines.forEach((ln, i) => text(ln, left + 18, belowY + 26 + i * 30, { size: 21, weight: 500, color: i === 0 ? C.gold : C.muted }));
    belowY += boxH + 8;
    hot(left, belowY - boxH - 8, W - 48, boxH, () => {
      hudState.equipTipKey = '';
    });
  }

  // 5. 随身增益倒计时胶囊
  const buffs: { key: string; icon: any; label: string; golden?: boolean }[] = [];
  if (g.goldenHour) buffs.push({ key: 'golden', icon: G.iconSprites.fire, label: `黄金档 ${Math.max(1, Math.ceil(200 - g.time))}s`, golden: true });
  for (const b of BUFF_DROPS) {
    if (b.duration <= 0) continue;
    const rem = g.effects.remain[b.index] || 0;
    if (rem > 0.05) {
      const shortName = b.id === 'buff_chili_oil' ? '红油' : b.id === 'buff_plum_juice' ? '免控' : b.id === 'buff_spice_pack' ? '爆香' : '金钟';
      buffs.push({ key: b.id, icon: G.buffSprites[b.id] || sprite('./sprites/icons/buff_0.png'), label: `${shortName} ${rem.toFixed(1)}s` });
    }
  }
  if (buffs.length) {
    let bx = left;
    for (const bf of buffs) {
      const tw = measure(bf.label, 20, 600);
      const bw = tw + 58;
      if (bx + bw > right) break;
      fillRR(bx, belowY, bw, 38, 12, bf.golden ? 'rgba(232,90,42,0.92)' : 'rgba(28,18,12,0.86)');
      ui.ctx.strokeStyle = bf.golden ? 'rgba(255,224,102,0.65)' : 'rgba(255,214,90,0.35)';
      ui.ctx.lineWidth = 1.5;
      ui.ctx.beginPath();
      ui.ctx.roundRect(bx, belowY, bw, 38, 12);
      ui.ctx.stroke();
      iconCenter(bf.icon, bx + 22, belowY + 19, 26);
      text(bf.label, bx + 40, belowY + 20, { size: 20, weight: 600, color: bf.golden ? '#fff' : '#fff4d6' });
      bx += bw + 6;
    }
    belowY += 46;
  }

  // 6. 固定单一消息位
  const msgY = belowY + 22;
  if (!g.battleNews && !g.hintText && g.time>=g.pulseUntil && g.tauntTime > 0 && g.tauntBanner) {
    const maxW = W - 72;
    const lines = wrapLines(g.tauntBanner, maxW - 120, 22, 600, 'sans').slice(0, 1);
    const msg = `毒舌博主：${lines[0] || ''}`;
    const tw = Math.min(W - 72, measure(msg, 22, 600) + 80);
    const x = (W - tw) / 2;
    fillRR(x, msgY - 24, tw, 50, 25, 'rgba(22,17,15,0.92)');
    drawImg(sprite('./sprites/guest_boss.png'), x + 10, msgY - 15, 30, 30);
    text(msg, x + 50, msgY + 1, { size: 22, weight: 600, color: '#ffd0c2', maxWidth: tw - 64 });
  } else {
    let noticeText = '';
    if (g.battleNews) noticeText=g.battleNews;
    else if (g.time<g.pulseUntil) noticeText='冲刺躲开可触发完美颠勺';
    else if (g.hintText) noticeText=g.hintText;
    else if (g.messageTime > 0 && g.notice) noticeText = g.notice;
    else if (g.goldenHour) noticeText = `夜市黄金档 · 经验×1.35 增益×1.5 · 剩 ${Math.max(1, Math.ceil(200 - g.time))}s`;
    else if (g.rush > 0) noticeText = `夜宵高峰 · 剩 ${Math.ceil(g.rush)}s`;
    if (noticeText) {
      const tw = Math.min(W - 48, measure(noticeText, 22, 600) + 44);
      const x = (W - tw) / 2;
      fillRR(x, msgY - 24, tw, 48, 24, 'rgba(232,90,42,0.94)');
      text(noticeText, W / 2, msgY + 1, { size: 22, weight: 600, color: '#fff', align: 'center', maxWidth: tw - 24 });
    } else if (bossOn && g.bossPhase === 2) {
      const idx = Math.floor(g.overtime * 0.45) % BOSS_DANMAKU.length;
      const msg = BOSS_DANMAKU[idx] || '';
      const strip = 100 - ((g.overtime * 42) % 130);
      const tw = measure(msg, 23, 700) + 40;
      const x = (W * strip) / 100 - tw / 2;
      ctx.save();
      ctx.beginPath();
      ctx.rect(0, msgY - 26, W, 52);
      ctx.clip();
      fillRR(x, msgY - 24, tw, 48, 24, 'rgba(20,14,12,0.86)');
      text(msg, x + 20, msgY + 1, { size: 23, weight: 700, color: '#ffe9a8', shadow: true });
      ctx.restore();
    }
  }

  // 7. 开局触屏引导（前 6 秒）
  const guideVisible = g.firstRun && !hudState.dashedInRun && g.time <= 6 && !hudState.hintDismissed && !g.choices.length && !g.result;
  if (guideVisible) {
    const fade = clamp((6 - g.time) / 0.8, 0, 1);
    ctx.save();
    ctx.globalAlpha = fade;
    const label = hudState.movedInRun ? '拖动技能瞄准，松手冲刺' : '滑动屏幕移动摊车';
    const tw = measure(label, 22, 600) + 36;
    if (!hudState.movedInRun) {
      const gx = W / 2;
      const gy = ui.H - 320;
      fillRR(gx - 76, gy - 42, 152, 84, 42, 'rgba(18,15,13,0.56)');
      ctx.strokeStyle = 'rgba(255,255,255,0.5)';
      ctx.lineWidth = 2.5;
      ctx.setLineDash([10, 8]);
      ctx.beginPath();
      ctx.roundRect(gx - 76, gy - 42, 152, 84, 42);
      ctx.stroke();
      ctx.setLineDash([]);
      const glide = Math.sin(ui.now * 0.004) * 26;
      ctx.fillStyle = '#ffb648';
      ctx.beginPath();
      ctx.arc(gx + glide, gy, 20, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#fff5c2';
      ctx.beginPath();
      ctx.arc(gx + glide - 6, gy - 6, 6, 0, Math.PI * 2);
      ctx.fill();
      fillRR(gx - tw / 2, gy + 54, tw, 46, 23, 'rgba(22,17,15,0.92)');
      text(label, gx, gy + 78, { size: 22, weight: 600, color: '#fff', align: 'center' });
    } else {
      const gy = ui.H - 236;
      fillRR(W - 32 - tw, gy, tw, 46, 23, 'rgba(22,17,15,0.92)');
      text(label, W - 32 - tw / 2, gy + 24, { size: 22, weight: 600, color: '#fff', align: 'center' });
    }
    ctx.restore();
  }

  // 8. 颠勺按钮（右下角）
  const { r, x: dcx, y: dcy } = dashButton(W, ui.H);
  if(g.time<g.pulseUntil) dashCircle(dcx,dcy,r+16+8*Math.sin(ui.now*.014),'#ffe690',6);
  const dashName = CHEF_ACTIVE_SHORT[g.characterId] || '颠勺';
  const cooling = g.dashCd > 0;
  const perfect = !cooling && g.canPerfectDash;
  ctx.save();
  const bg = ctx.createLinearGradient(0, dcy - r, 0, dcy + r);
  if (cooling) {
    bg.addColorStop(0, '#5b4a42');
    bg.addColorStop(1, '#3d312c');
  } else if (perfect) {
    bg.addColorStop(0, '#ffe066');
    bg.addColorStop(1, '#f26532');
  } else {
    bg.addColorStop(0, '#f26532');
    bg.addColorStop(1, '#d64518');
  }
  ctx.fillStyle = 'rgba(0,0,0,0.32)';
  ctx.beginPath();
  ctx.arc(dcx, dcy + 6, r + 5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = bg;
  ctx.beginPath();
  ctx.arc(dcx, dcy, r, 0, Math.PI * 2);
  ctx.fill();
  // 冷却环
  dashCircle(dcx, dcy, r + 6, 'rgba(255,255,255,0.22)', 5);
  if (cooling) {
    const ratio = clamp(g.dashCd / Math.max(0.1, g.dashMaxCd), 0, 1);
    ctx.strokeStyle = '#ffd65a';
    ctx.lineWidth = 5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(dcx, dcy, r + 6, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * (1 - ratio));
    ctx.stroke();
    ctx.lineCap = 'butt';
  } else {
    const glow = 0.6 + 0.4 * Math.sin(ui.now * 0.008);
    ctx.globalAlpha = glow;
    dashCircle(dcx, dcy, r + 6, perfect ? '#ffe066' : '#ffd65a', 5);
    ctx.globalAlpha = 1;
  }
  text(dashName, dcx, dcy - 12, { size: 31, weight: 700, family: 'display', color: perfect ? '#241218' : '#fff', align: 'center' });
  text(cooling ? `${g.dashCd.toFixed(1)}s` : perfect ? '完美!' : '就绪', dcx, dcy + 24, { size: 22, weight: 600, color: perfect ? '#241218' : 'rgba(255,255,255,0.92)', align: 'center' });
  ctx.restore();
}

// ===================== 三选一卡牌 =====================

export function renderChoiceOverlay(a: Api) {
  const g = a.game;
  if (!g || !g.choices.length) return;
  const ctx = ui.ctx;
  const H = ui.H;
  fillRect(0, 0, W, H, 'rgba(10,8,8,0.86)');
  hot(0, 0, W, H, () => {});

  const hasBranch = g.choices.some((c) => c >= BRANCH_BASE && c < BRANCH_BASE + WEAPON_COUNT * 2);
  const hexTitle = g.hexTier === 'prism' ? '三棱彩绝活' : g.hexTier === 'gold' ? '三黄金拿手' : '三白银巧手';
  const title = g.nightEvent ? g.nightEvent.title : g.hexRound ? hexTitle : g.freeDishRound ? '多加一口灶 · 免费添菜' : g.chest ? g.giftTitle : hasBranch ? '秘方二选一' : '添菜上新';

  const safeTop = ui.safeTop;
  const titleY = safeTop + 44;
  text(title, W / 2, titleY, { size: 54, weight: 700, family: 'display', color: C.ink, align: 'center', shadow: true });
  // 等级 + 已备阵容
  const lvLabel = `Lv.${g.level}`;
  const lvW = measure(lvLabel, 24, 700) + 26;
  const eqW: { i: number; lv: number }[] = [];
  const eqP: { i: number; lv: number }[] = [];
  for (let i = 0; i < WEAPON_COUNT; i++) if (g.weapons[i] > 0) eqW.push({ i, lv: g.weapons[i] });
  for (let i = 0; i < WEAPON_COUNT + advancedSpices.length; i++) if (g.passives[i] > 0) eqP.push({ i, lv: g.passives[i] });
  const cells: { icon: string; lv: number; evo?: boolean; spice?: boolean }[] = [];
  for (const it of eqW) cells.push({ icon: DISH_ICONS[it.i], lv: it.lv, evo: it.lv === 6 });
  for (const it of eqP) cells.push({ icon: spiceIconPath(it.i), lv: it.lv, spice: true });
  for (let k = eqW.length; k < g.weaponSlotMax; k++) cells.push({ icon: '', lv: 0 });
  for (let k = eqP.length; k < MAX_SLOTS; k++) cells.push({ icon: '', lv: 0, spice: true });
  const cellSz = cells.length > 8 ? 44 : 48;
  const rowW = lvW + 12 + cells.length * (cellSz + 6);
  let rx = (W - rowW) / 2;
  const rowY = titleY + 48;
  fillRR(rx, rowY, lvW, 44, 14, C.gold);
  text(lvLabel, rx + lvW / 2, rowY + 23, { size: 24, weight: 700, color: '#241218', align: 'center' });
  rx += lvW + 12;
  for (const cell of cells) {
    fillRR(rx, rowY, cellSz, cellSz, 13, cell.icon ? (cell.evo ? 'rgba(232,120,42,0.55)' : cell.spice ? 'rgba(20,38,32,0.84)' : C.glass) : 'rgba(255,255,255,0.07)');
    if (cell.icon) iconCenter(sprite(cell.icon), rx + cellSz / 2, rowY + cellSz / 2, cellSz * 0.64);
    if (cell.icon) {
      const bt = cell.evo ? '满' : String(cell.lv);
      const bw = Math.max(24, measure(bt, 16, 700) + 10);
      fillRR(rx + cellSz - bw + 3, rowY + cellSz - 24, bw, 24, 12, '#181818');
      text(bt, rx + cellSz - bw / 2 + 3, rowY + cellSz - 11, { size: 16, weight: 700, color: C.gold, align: 'center' });
    }
    rx += cellSz + 6;
  }

  // 卡牌区域
  const gap = 14;
  const cardW = g.nightEvent ? 278 : 226;
  const totalW = cardW * g.choices.length + gap * (g.choices.length - 1);
  const startX = (W - totalW) / 2;
  const cardsTop = rowY + cellSz + 26;
  const rerollY = H - 164;
  const availH = rerollY - 26 - cardsTop;
  const cardH = clamp(Math.min(availH, Math.round(cardW * 2.62)), 480, 620);
  const cardsY = cardsTop + Math.max(0, (availH - cardH) / 2);

  const locked = ui.now < hudState.choiceUnlockAt;
  const best = recommend(g);
  g.choices.forEach((cid, idx) => {
    const m = CHOICE_META(g, cid);
    const x = startX + idx * (cardW + gap);
    const y = cardsY;
    const picked = hudState.pickedCid === cid;
    const dimmed = hudState.pickedCid >= 0 && !picked;
    ctx.save();
    if (dimmed) ctx.globalAlpha = 0.35;
    const frame = m.tier === 'prism' ? G.cardPrism : m.tier === 'gold' ? G.cardGold : G.cardSilver;
    const frameReady = frame && (frame.naturalWidth || frame.width) > 0;
    if (frameReady) {
      // 背景框按等比铺满卡牌矩形（与 web 背景 100% 100% 一致）
      ctx.fillStyle = 'rgba(0,0,0,0.35)';
      ctx.beginPath();
      ctx.ellipse(x + cardW / 2, y + cardH + 4, cardW * 0.42, 16, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.drawImage(frame, x, y, cardW, cardH);
    } else {
      fillRR(x, y, cardW, cardH, 20, 'rgba(32,24,20,0.96)');
      ui.ctx.strokeStyle = m.tier === 'prism' ? '#9ff0ff' : m.tier === 'gold' ? C.gold : '#cbd5e1';
      ui.ctx.lineWidth = 4;
      ui.ctx.beginPath();
      ui.ctx.roundRect(x, y, cardW, cardH, 20);
      ui.ctx.stroke();
    }
    const innerX = x + cardW * 0.115;
    const innerW = cardW * 0.77;
    let ty = y + cardH * 0.245;
    // 徽标
    const mark=choiceMark(g,cid);
    const badge=mark||m.badge;
    if(best===cid) {
      fillRR(innerX,y+cardH*.14,76,36,12,C.gold);
      text('推荐',innerX+38,y+cardH*.14+18,{size:22,weight:700,color:'#35180a',align:'center'});
    }
    const badgeSize = 21;
    const badges = badge.split('\n');
    const badgeTw = Math.max(...badges.map(line => measure(line, badgeSize, 600)));
    const badgeW = Math.min(innerW, badgeTw + 24);
    const badgeBg = mark ? 'rgba(12,42,28,0.92)' : m.tier === 'gold' ? 'rgba(255,196,64,0.26)' : m.tier === 'prism' ? 'rgba(140,120,255,0.34)' : 'rgba(164,212,238,0.20)';
    const badgeFg = mark ? '#a5f5c2' : m.tier === 'gold' ? '#ffe9a8' : C.ink;
    const extra = (badges.length - 1) * 24;
    fillRR(x + cardW / 2 - badgeW / 2, ty - extra / 2, badgeW, 38 + extra, 12, badgeBg);
    badges.forEach((line, row) => text(line, x + cardW / 2, ty + 20 - extra / 2 + row * 24, { size: badgeSize, weight: 600, color: badgeFg, align: 'center', maxWidth: badgeW - 12 }));
    ty += 94;
    // 图标
    ctx.fillStyle = m.tier === 'gold' ? 'rgba(28,16,10,0.55)' : m.tier === 'prism' ? 'rgba(24,14,44,0.55)' : 'rgba(12,18,24,0.55)';
    ctx.beginPath();
    ctx.arc(x + cardW / 2, ty, 46, 0, Math.PI * 2);
    ctx.fill();
    iconCenter(sprite(m.icon), x + cardW / 2, ty, 74);
    ty += 76;
    // 标题
    const nameLines = wrapLines(m.title, innerW, 29, 700, 'display');
    for (const ln of nameLines.slice(0, 2)) {
      text(ln, x + cardW / 2, ty, { size: 29, weight: 700, family: 'display', color: m.tier === 'gold' ? '#fff0c4' : '#ffffff', align: 'center', maxWidth: innerW });
      ty += 36;
    }
    ty += 8;
    // 描述
    const descColor = m.tier === 'gold' ? 'rgba(250,235,204,0.92)' : m.tier === 'prism' ? 'rgba(240,230,255,0.94)' : 'rgba(220,238,248,0.9)';
    const maxDescY = y + cardH * 0.9;
    const descLines = g.nightEvent || HEX_INDEX[cid] !== undefined ? m.desc.split('\n') : wrapLines(m.desc, innerW, 22, 500, 'sans');
    for (const ln of descLines) {
      if (ty + 16 > maxDescY) break;
      text(ln, x + cardW / 2, ty + 14, { size: 22, weight: 500, color: descColor, align: 'center', maxWidth: innerW });
      ty += 31;
    }
    if (picked) {
      fillRR(x, y, cardW, cardH, 20, 'rgba(255,214,90,0.22)');
    }
    ctx.restore();
    if (!locked) hot(x, y, cardW, cardH, () => {
      if (ui.now < hudState.choiceUnlockAt || hudState.pickedCid >= 0) return;
      a.unlockSound();
      a.play('ui_tap');
      hudState.pickedCid = cid;
      a.commitChoice(cid);
    });

  });

  // 刷新按钮
  const rerollCount = g.rerolls > 0 ? g.rerolls : g.save.market.tickets || g.adRerollsLeft;
  if (!g.nightEvent && rerollCount > 0) {
    const mode = platform.rewardMode('reroll');
    const label = g.rerolls > 0 ? '换一批' : g.save.market.tickets ? '用重随券' : mode === 'ad' ? '看短片再换' : '再换一批';
    const adStyle = g.rerolls <= 0 && !g.save.market.tickets;
    const tw = measure(label, 28, 700);
    const bw = tw + 132;
    const bx = (W - bw) / 2;
    const by = rerollY;
    fillRR(bx, by, bw, 82, 41, adStyle ? C.accent : C.surfaceSoft);
    ui.ctx.strokeStyle = 'rgba(255,228,196,0.14)';
    ui.ctx.lineWidth = 2;
    ui.ctx.beginPath();
    ui.ctx.roundRect(bx, by, bw, 82, 41);
    ui.ctx.stroke();
    // 刷新矢量图标
    const ix = bx + 34;
    const iy = by + 41;
    ctx.save();
    ctx.strokeStyle = '#fff';
    ctx.lineWidth = 4;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(ix, iy, 14, -0.4, Math.PI * 1.35);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(ix + 16, iy - 16);
    ctx.lineTo(ix + 15, iy - 2);
    ctx.lineTo(ix + 2, iy - 4);
    ctx.stroke();
    ctx.restore();
    text(label, ix + 32, by + 42, { size: 28, weight: 700, color: '#fff' });
    const countLabel = String(rerollCount);
    const cw2 = 40;
    fillRR(bx + bw - cw2 - 16, by + 21, cw2, 40, 20, 'rgba(255,255,255,0.22)');
    text(countLabel, bx + bw - cw2 / 2 - 16, by + 42, { size: 24, weight: 700, color: '#fff', align: 'center' });
    hot(bx, by, bw, 82, () => {
      if (ui.now < hudState.choiceUnlockAt || hudState.pickedCid >= 0) return;
      a.unlockSound();
      a.requestReroll();
    });
  }
}

// ===================== 暂停弹窗 =====================

export function renderPause(a: Api) {
  const g = a.game;
  if (!g) return;
  const box = centeredBox(710, ui.H - 100);
  const close = () => {
    a.play('ui_tap');
    a.closePause();
  };
  fillRect(0, 0, W, ui.H, C.dim);
  hot(0, 0, W, ui.H, close);
  const c = modalFrame({ ...box, title: '摊位暂歇中', onClose: close });
  // 头部静音按钮
  const mx = box.x + box.w - 36 - 56 - 62;
  const my = box.y + 24;
  text('反馈', mx-64,my+28,{size:26,color:C.gold,align:'center'});
  feedbackArea(mx-120,my-4,108,64);
  fillRR(mx, my, 56, 56, 28, 'rgba(255,255,255,0.08)');
  iconCenter(G.iconSprites[menuHooks.isMuted() ? 'soundOff' : 'soundOn'], mx + 28, my + 28, 32);
  hot(mx, my, 56, 56, () => a.toggleMute());
  void iconCenter;

  const canReceipt = g.fed > 0 || g.coins > 0 || g.time >= 10;
  const footH = (canReceipt ? 84 + 12 : 0) + 84 + 14 + 64 + 28;
  const by = box.y + box.h - 28;
  const resumeY = by - 64 - 14 - 84 - (canReceipt ? 12 + 84 : 0);
  const bodyY = c.y;
  const bodyH = resumeY - 14 - bodyY;

  // 计算内容并滚动绘制
  beginScroll('pause', c.x, bodyY, c.w, bodyH);
  let cy = bodyY;
  const x = c.x;
  const w = c.w;
  const chef = CHARACTERS[g.characterId] || CHARACTERS[0];

  button({
    x, y: cy, w: (w - 12) / 2, h: 68, kind: 'ghost', size: 26,
    label: '快划冲刺 · ' + (a.prefs.swipeDash ? '已开' : '已关'),
    onTap: () => {
      a.prefs.swipeDash = !a.prefs.swipeDash;
      a.persistPrefs();
    },
  });
  button({
    x: x + (w + 12) / 2, y: cy, w: (w - 12) / 2, h: 68, kind: 'ghost', size: 26,
    label: '画质 · ' + (a.prefs.smooth ? '流畅' : '自动'),
    onTap: () => {
      a.prefs.smooth = !a.prefs.smooth;
      a.persistPrefs();
    },
  });
  cy += 82;
  button({ x, y: cy, w, h: 68, kind: 'ghost', size: 26,
    label: '震动反馈 · ' + (a.prefs.haptics !== false ? '已开' : '已关'),
    onTap: () => { a.prefs.haptics = a.prefs.haptics === false; a.persistPrefs(); },
  });
  cy += 82;
  for (const key of ['music', 'effects'] as const) {
    button({ x: key === 'music' ? x : x + (w + 12) / 2, y: cy, w: (w - 12) / 2, h: 68, kind: 'ghost', size: 26,
      label: (key === 'music' ? '音乐' : '音效') + ' · ' + ['关', '轻', '标准'][a.prefs[key] ?? 2],
      onTap: () => { a.prefs[key] = ((a.prefs[key] ?? 2) + 1) % 3; a.persistPrefs(); },
    });
  }
  cy += 82;
  // 摊主信息条
  const passiveLines = wrapLines(chef.passive, w - 116, 21, 500, 'sans');
  const chefBarH = Math.max(96, 34 + passiveLines.length * 28 + 30);
  fillRR(x, cy, w, chefBarH, 22, 'rgba(255,255,255,0.045)');
  fillRR(x + 14, cy + (chefBarH - 80) / 2, 80, 80, 20, 'rgba(0,0,0,0.28)');
  iconCenter(sprite(CHEF_ICONS[g.characterId] || CHEF_ICONS[0]), x + 54, cy + chefBarH / 2, 70);
  text(`${chef.name} · ${chef.title}（${chef.active}）`, x + 108, cy + 32, { size: 27, weight: 700, maxWidth: w - 124 });
  passiveLines.forEach((ln, i) => text(ln, x + 108, cy + 66 + i * 28, { size: 21, weight: 500, color: C.muted, maxWidth: w - 124 }));
  cy += chefBarH + 14;

  // 三项统计
  const stats: [string, string][] = [
    [formatDuration(g.duration), '已营业'],
    [`${g.fed} 人`, '已喂饱'],
    [g.endlessRound ? '仅当局' : g.incomeText, '本局收入'],
  ];
  const statW = (w - 20) / 3;
  stats.forEach(([v, k], i) => {
    const sx = x + i * (statW + 10);
    fillRR(sx, cy, statW, 96, 20, 'rgba(255,255,255,0.045)');
    text(v, sx + statW / 2, cy + 38, { size: 31, weight: 700, color: C.gold, align: 'center' });
    text(k, sx + statW / 2, cy + 72, { size: 21, weight: 500, color: C.muted, align: 'center' });
  });
  cy += 110;

  text(hudState.formulas?'收起味觉反应':'查看味觉反应',x+w-8,cy+16,{size:25,weight:600,color:C.gold,align:'right'});
  hot(x+w-240,cy-8,240,48,()=>{hudState.formulas=!hudState.formulas;});
  if(hudState.formulas) {
    cy+=40;
    for(const row of reactionRows(g)) {
      text(row,x+8,cy+20,{size:25,weight:500,color:row.startsWith('已')?'#83dba5':C.muted});
      cy+=44;
    }
  }
  // 已备主菜
  text('已备主菜', x + 4, cy + 16, { size: 27, weight: 700, color: C.accentInk });
  cy += 42;
  for (let i = 0; i < WEAPON_COUNT; i++) {
    const lv = g.weapons[i];
    if (!lv) continue;
    const isEvo = lv === 6;
    const branch = recipeLabel(g, i);
    const branchTag = branch ? ` · ${branch}` : '';
    const mastery = g.weaponMastery[i] || 0;
    const rightLabel = isEvo ? `${g.golden[i] ? '黄金配方' : '招牌套餐'}${mastery > 0 ? ` +${mastery}` : ''}` : `Lv.${lv}/${g.hasHex(100) ? Math.max(lv, 4) : MAX_WEAPON_LV}`;
    const rowH = 72;
    fillRR(x, cy, w, rowH, 18, 'rgba(255,255,255,0.04)');
    drawImg(sprite(DISH_ICONS[i]), x + 14, cy + 14, 44, 44);
    text(`${isEvo ? packageNames[i] : dishes[i]}${branchTag}`, x + 70, cy + 37, { size: 25, weight: 600, maxWidth: w - 260 });
    text(rightLabel, x + w - 16, cy + 37, { size: 23, weight: 700, color: isEvo ? C.gold : C.muted, align: 'right' });
    cy += rowH + 8;
  }
  cy += 6;

  // 调料 / 绝活 / 羁绊
  const section = (title: string, drawBody: (startY: number) => number) => {
    text(title, x + 4, cy + 16, { size: 27, weight: 700, color: C.accentInk });
    cy += 42;
    cy = drawBody(cy) + 8;
  };
  const chipFlow = (items: { icon?: string; label: string }[]) => {
    let px = x;
    let py = cy;
    for (const it of items) {
      const tw = measure(it.label, 22, 600);
      const cw = tw + (it.icon ? 56 : 24);
      if (px + cw > x + w) {
        px = x;
        py += 56;
      }
      fillRR(px, py, cw, 48, 24, 'rgba(255,255,255,0.055)');
      let tx = px + 14;
      if (it.icon) {
        drawImg(sprite(it.icon), px + 10, py + 10, 28, 28);
        tx = px + 44;
      }
      text(it.label, tx, py + 25, { size: 22, weight: 600, color: '#eadfd2' });
      px += cw + 8;
    }
    return py + 48;
  };

  const spiceChips: { icon?: string; label: string }[] = [];
  for (let i = 0; i < WEAPON_COUNT + advancedSpices.length; i++) {
    if (!g.passives[i]) continue;
    spiceChips.push({ icon: spiceIconPath(i), label: `${spiceLabel(i)} Lv.${g.passives[i]}` });
  }
  if (spiceChips.length) section('已备调料', () => chipFlow(spiceChips));

  const hexChips: { label: string }[] = [];
  for (let i = 0; i < HEX_AUGMENTS.length; i++) {
    if (g.hexes[i]) hexChips.push({ label: HEX_AUGMENTS[i].name });
  }
  if (hexChips.length) section('已获绝活', () => chipFlow(hexChips));

  const synRows: { name: string; desc: string; lv: number }[] = [];
  for (const tag of ['spicy', 'fresh', 'street'] as SynergyId[]) {
    const lv = g.synergyLevel(tag);
    if (lv) synRows.push({ name: `${SYNERGY_INFO[tag].name} ${lv}件套`, desc: lv >= 3 ? SYNERGY_INFO[tag].desc3 : SYNERGY_INFO[tag].desc2, lv });
  }
  if (synRows.length) {
    section('菜系羁绊', () => {
      for (const sr of synRows) {
        const lines = wrapLines(sr.desc, w - 270, 21, 500, 'sans');
        const rowH = Math.max(64, 20 + lines.length * 28);
        fillRR(x, cy, w, rowH, 18, 'rgba(255,255,255,0.04)');
        const nw = measure(sr.name, 21, 600) + 26;
        fillRR(x + 14, cy + (rowH - 40) / 2, nw, 40, 12, 'rgba(232,90,42,0.88)');
        text(sr.name, x + 14 + nw / 2, cy + rowH / 2 + 1, { size: 21, weight: 600, color: '#fff', align: 'center' });
        lines.forEach((ln, li) => text(ln, x + w - 16, cy + 24 + li * 28, { size: 21, weight: 500, color: C.muted, align: 'right' }));
        cy += rowH + 8;
      }
      return cy - 8;
    });
  }
  endScroll('pause', cy - bodyY + 12);

  // 底部按钮
  let fy = resumeY;
  button({ x, y: fy, w, h: 84, label: '继续颠勺', kind: 'primary', size: 32, onTap: close });
  fy += 84 + 12;
  if (canReceipt) {
    button({
      x,
      y: fy,
      w,
      h: 84,
      label: g.endlessRound ? '结束通宵挑战' : g.coins > 0 ? `提前收摊看小票（${g.coins} 金币）` : '提前收摊看小票',
      kind: 'secondary',
      size: 28,
      onTap: () => a.settleFromPause(),
    });
    fy += 84 + 14;
  }
  const halfW = (w - 12) / 2;
  button({
    x,
    y: fy,
    w: halfW,
    h: 64,
    label: '重新开摊',
    kind: 'ghost',
    size: 26,
    onTap: () => a.startRun(),
  });
  button({
    x: x + halfW + 12,
    y: fy,
    w: halfW,
    h: 64,
    label: '返回首页',
    kind: 'ghost',
    size: 26,
    onTap: () => a.goHome(false),
  });
  void by;
}

// ===================== 倒地续摊 =====================

export function renderRevive(a: Api) {
  const g = a.game;
  if (!g) return;
  const box = centeredBox(660, 640);
  const skip = () => {
    a.play('ui_tap');
    a.closeModal();
  };
  fillRect(0, 0, W, ui.H, C.dim);
  hot(0, 0, W, ui.H, skip);
  const c = modalFrame({ ...box, title: '摊位快忙不过来了', meta: `本局 ${g.revivesLeft} 次`, onClose: skip });
  // 三项权益
  const perks: [string, string][] = [
    ['回满耐心', '原地续摊'],
    ['3 秒无敌', '护体缓冲'],
    ['震飞附近食客', '立刻解围'],
  ];
  const pw = (c.w - 20) / 3;
  perks.forEach(([k, v], i) => {
    const px = c.x + i * (pw + 10);
    fillRR(px, c.y + 6, pw, 150, 22, 'rgba(255,214,90,0.08)');
    ui.ctx.strokeStyle = 'rgba(255,214,90,0.22)';
    ui.ctx.lineWidth = 2;
    ui.ctx.beginPath();
    ui.ctx.roundRect(px, c.y + 6, pw, 150, 22);
    ui.ctx.stroke();
    text(k, px + pw / 2, c.y + 62, { size: 28, weight: 700, color: C.gold, align: 'center' });
    text(v, px + pw / 2, c.y + 106, { size: 22, weight: 500, color: C.muted, align: 'center' });
  });

  const mode = platform.rewardMode('revive');
  const goLabel = mode === 'ad' ? '看短片 · 免费续摊' : '再添一把火 · 免费续摊';
  const fy = box.y + box.h - 28 - 84 - 12 - 62;
  button({
    x: c.x,
    y: fy,
    w: c.w,
    h: 84,
    label: goLabel,
    kind: 'reward',
    size: 30,
    icon: G.iconSprites.fire,
    onTap: () => {
      a.unlockSound();
      a.play('ui_tap');
      a.requestReward('revive', () => {
        if (a.game && a.game.revive()) {
          a.closeModal();
        }
      });
    },
  });
  button({
    x: c.x + (c.w - 340) / 2,
    y: fy + 84 + 12,
    w: 340,
    h: 62,
    label: '直接收摊结算',
    kind: 'ghost',
    size: 26,
    onTap: skip,
  });
}

// ===================== 关底胜利演出 =====================

export function renderVictory(a: Api) {
  const g = a.game;
  if (!g) return;
  const ctx = ui.ctx;
  const cy = ui.H * 0.42;
  ctx.save();
  ctx.fillStyle = 'rgba(12,8,6,0.35)';
  ctx.fillRect(0, 0, W, ui.H);
  // 金色牌匾
  const pillW = Math.min(W - 70, 660);
  fillRR(W / 2 - pillW / 2, cy - 120, pillW, 240, 36, 'rgba(24,16,10,0.82)');
  ui.ctx.strokeStyle = 'rgba(255,214,90,0.7)';
  ui.ctx.lineWidth = 4;
  ui.ctx.beginPath();
  ui.ctx.roundRect(W / 2 - pillW / 2, cy - 120, pillW, 240, 36);
  ui.ctx.stroke();
  const titleLines = wrapLines(CURRENT_CITY.victoryTitle, pillW - 50, 58, 700, 'display');
  titleLines.forEach((ln, i) => text(ln, W / 2, cy - 54 + i * 66, { size: 58, weight: 700, family: 'display', color: C.gold, align: 'center', shadow: true }));
  const subLines = wrapLines(CURRENT_CITY.victorySub, pillW - 70, 25, 600, 'sans');
  subLines.forEach((ln, i) => text(ln, W / 2, cy + 38 + i * 36, { size: 25, weight: 600, color: '#fff4dc', align: 'center' }));
  text('轻触屏幕直接看销冠小票', W / 2, cy + 154, { size: 23, weight: 500, color: 'rgba(255,246,232,0.78)', align: 'center' });
  ctx.restore();
  hot(0, 0, W, ui.H, () => a.skipVictory());
}

// ===================== 结算小票 =====================

const BARCODE = [2, 3, 4, 2, 1, 3, 2, 5, 2, 2, 3, 1, 4, 2, 2, 3, 1, 4, 2, 3, 2, 2, 5, 1, 3, 2, 4, 2, 1, 3, 2, 4];

export function renderReceipt(a: Api) {
  const g = a.game;
  if (!g) return;
  const save = a.save;
  const isBlackGold = g.result === '夜市销冠' && g.difficulty === 2;
  const paper = isBlackGold ? '#1c1410' : C.paper;
  const ink = isBlackGold ? '#f7e2a8' : C.paperInk;
  const muted = isBlackGold ? '#d4bc84' : C.paperMuted;
  const accent = isBlackGold ? '#ffd65a' : '#c9372c';

  fillRect(0, 0, W, ui.H, 'rgba(10,8,7,0.78)');
  hot(0, 0, W, ui.H, () => {});

  // 底部操作区
  const topPad = 58;
  const dblMode = platform.rewardMode('double_coins');
  const dblLabel = dblMode === 'ad' ? '看短片 · 本局金币 ×2' : '回头客加赏 · 本局金币 ×2';
  const showDouble = dblMode !== 'unavailable' && g.coins > 0 && !g.doubleClaimed;
  const showUpgrade = hasAffordableUpgrade(save);
  const btnH = 80;
  let ay = ui.H - topPad;
  // 从下往上排：保存小票/返回首页（抖音端含高光分享）-> 去改造 -> 加倍 -> 再来一摊
  ay -= 70;
  if (IS_TT) {
    const triBtn = (W - 48 - 24) / 3;
    button({
      x: 24,
      y: ay,
      w: triBtn,
      h: 70,
      label: ttVideoLabel(),
      disabled: ttVideoLabel() === '高光剪辑中',
      kind: 'reward',
      size: 25,
      onTap: () => {
        a.play('ui_tap');
        a.shareReceipt();
      },
    });
    button({
      x: 24 + triBtn + 12,
      y: ay,
      w: triBtn,
      h: 70,
      label: '保存小票',
      kind: 'secondary',
      size: 25,
      onTap: () => {
        a.play('ui_tap');
        a.openReceiptPreview();
      },
    });
    button({
      x: 24 + (triBtn + 12) * 2,
      y: ay,
      w: triBtn,
      h: 70,
      label: '返回首页',
      kind: 'secondary',
      size: 25,
      onTap: () => {
        a.play('ui_tap');
        a.goHome(false);
      },
    });
  } else {
    const halfBtn = (W - 48 - 12) / 2;
    button({
      x: 24,
      y: ay,
      w: halfBtn,
      h: 70,
      label: '保存小票',
      kind: 'secondary',
      size: 27,
      onTap: () => {
        a.play('ui_tap');
        a.openReceiptPreview();
      },
    });
    button({
      x: 24 + halfBtn + 12,
      y: ay,
      w: halfBtn,
      h: 70,
      label: '返回首页',
      kind: 'secondary',
      size: 27,
      onTap: () => {
        a.play('ui_tap');
        a.goHome(false);
      },
    });
  }
  ay -= 12;
  let curTop = ay;
  if (showDouble) {
    curTop -= btnH + 12;
    button({
      x: 24,
      y: curTop + 12,
      w: W - 48,
      h: btnH,
      label: dblLabel,
      kind: 'reward',
      size: 30,
      icon: G.iconSprites.coin,
      onTap: () => {
        if (!a.game || a.game.doubleClaimed || a.game.coins <= 0) return;
        a.unlockSound();
        a.play('ui_tap');
        const baseCoins = a.game.coins;
        a.requestReward('double_coins', () => {
          if (a.game && a.game.claimDoubleCoins()) {
            toast(`营业额翻倍！额外入账 +${baseCoins} 金币`);
          }
        });
      },
    });
  }
  if (showUpgrade) {
    curTop -= btnH + 12;
    button({
      x: 24,
      y: curTop + 12,
      w: W - 48,
      h: btnH,
      label: '去改造小吃车',
      kind: 'secondary',
      size: 30,
      icon: G.iconSprites.cart,
      onTap: () => {
        a.play('ui_tap');
        a.goHome(true);
      },
    });
  }
  const canContinue = g.canContinue && !!a.continueNight;
  if (canContinue) button({
    x: W / 2 + 6, y: curTop - btnH, w: (W - 60) / 2, h: btnH,
    label: '通宵挑战', kind: 'secondary', size: 32,
    onTap: () => a.continueNight?.(),
  });
  button({
    x: 24,
    y: curTop - btnH,
    w: canContinue ? (W - 60) / 2 : W - 48,
    h: btnH,
    label: '再来一摊',
    kind: 'primary',
    size: 34,
    icon: G.iconSprites.fire,
    onTap: () => a.startRun(),
  });
  curTop -= btnH;

  // 小票纸面
  const sheetX = 22;
  const sheetW = W - 44;
  const sheetY = ui.safeTop - 4 + 12;
  const sheetH = curTop - 12 - sheetY;
  if (sheetH < 200) return;
  fillRR(sheetX + 4, sheetY + 6, sheetW, sheetH, 26, 'rgba(0,0,0,0.35)');
  fillRR(sheetX, sheetY, sheetW, sheetH, 26, paper);
  if (isBlackGold) {
    ui.ctx.strokeStyle = '#ffd65a';
    ui.ctx.lineWidth = 4;
    ui.ctx.beginPath();
    ui.ctx.roundRect(sheetX + 10, sheetY + 10, sheetW - 20, sheetH - 20, 20);
    ui.ctx.stroke();
  }

  const viewX = sheetX + 26;
  const viewW = sheetW - 52;
  beginScroll('receipt', viewX, sheetY + 12, viewW, sheetH - 24);
  let cy = sheetY + 34;
  const cxMid = sheetX + sheetW / 2;

  // 标题 + 等级徽章
  const story = receiptStory(g);
  const heading = receiptHeading(g.result);
  text(`${heading}`, cxMid, cy + 10, { size: 44, weight: 700, family: 'display', color: ink, align: 'center' });
  // 等级徽章
  const gw = 64;
  fillRR(cxMid + measure(heading, 44, 700, 'display') / 2 + 10, cy - 18, gw, 54, 16, accent);
  text(g.grade, cxMid + measure(heading, 44, 700, 'display') / 2 + 10 + gw / 2, cy + 10, { size: 34, weight: 700, color: isBlackGold ? '#1c1410' : '#fff', align: 'center' });
  cy += 58;
  text(`营业时刻 ${formatNightClock(g.marketTime)} · ${CURRENT_CITY.station}${CURRENT_CITY.city} · ${CURRENT_CITY.mapName}`, cxMid, cy, { size: 21, weight: 500, family: 'mono', color: muted, align: 'center', maxWidth: viewW });
  cy += 40; // 下方 0.37 further

  text(story.line,cxMid,cy,{size:25,weight:600,color:accent,align:'center',maxWidth:viewW});
  cy+=40;
  // 喜报徽章
  if (hudState.bonusTags.length) {
    let bx = viewX;
    let by = cy;
    for (const tag of hudState.bonusTags) {
      const tw = measure(tag, 21, 600);
      const bw = tw + 28;
      if (bx + bw > viewX + viewW) {
        bx = viewX;
        by += 50;
      }
      fillRR(bx, by, bw, 40, 20, isBlackGold ? 'rgba(255,214,90,0.16)' : 'rgba(232,90,42,0.12)');
      text(tag, bx + bw / 2, by + 21, { size: 21, weight: 600, color: accent, align: 'center' });
      bx += bw + 8;
    }
    cy = by + 54;
  }

  // 虚线分隔
  const dashLine = (y: number) => {
    const ctx = ui.ctx;
    ctx.save();
    ctx.strokeStyle = isBlackGold ? 'rgba(255,214,90,0.4)' : C.paperLine;
    ctx.lineWidth = 2;
    ctx.setLineDash([10, 8]);
    ctx.beginPath();
    ctx.moveTo(viewX, y);
    ctx.lineTo(viewX + viewW, y);
    ctx.stroke();
    ctx.restore();
  };
  dashLine(cy);
  cy += 14;

  // 明细行
  const showDiff = DIFFICULTIES.filter((d) => isDifficultyUnlocked(save, d.id)).length > 1 || g.difficulty > 0;
  const chef = CHARACTERS[g.characterId] || CHARACTERS[0];
  const rows: [string, string][] = [];
  if (showDiff) rows.push(['夜市档位', `${g.diffCfg.name} (${g.diffCfg.badge})`]);
  rows.push(['出摊摊主', `${chef.name} · ${chef.title}`]);
  rows.push(['营业结果', g.result]);
  rows.push(['营业时长', formatDuration(g.duration)]);
  rows.push(['喂饱食客', `${g.fed} 人`]);
  rows.push(['最高连喂', `${g.maxCombo} 连`]);
  if (g.perfectCount > 0) rows.push(['完美颠勺', `${g.perfectCount} 次`]);
  if (g.bursts > 0) rows.push(['锅气爆发', `${g.bursts} 次`]);
  rows.push(['王牌菜品', g.totalDamage ? g.ace : '暂无'],...story.build);
  rows.push(['本局收入', g.incomeText]);
  for (const [k, v] of rows) {
    text(k, viewX, cy + 18, { size: 25, weight: 500, color: muted });
    text(v, viewX + viewW, cy + 18, { size: 25, weight: 600, color: ink, align: 'right', maxWidth: viewW * 0.64 });
    cy += 46;
  }
  cy += 6;
  dashLine(cy);
  cy += 20;

  // 本局阵容 chips
  const chips: { icon: string; label: string }[] = [];
  for (let i = 0; i < WEAPON_COUNT; i++) {
    const lv = g.weapons[i];
    if (!lv) continue;
    chips.push({ icon: DISH_ICONS[i], label: lv === 6 ? packageNames[i] : `${DISH_SHORT_NAMES[i]} Lv.${lv}` });
  }
  for (let i = 0; i < WEAPON_COUNT + advancedSpices.length; i++) {
    const lv = g.passives[i];
    if (!lv) continue;
    chips.push({ icon: spiceIconPath(i), label: `${spiceLabel(i)} Lv.${lv}` });
  }
  if (chips.length) {
    let px = viewX;
    for (const ch of chips) {
      const tw = measure(ch.label, 22, 600);
      const cw = tw + 66;
      if (px + cw > viewX + viewW) {
        px = viewX;
        cy += 56;
      }
      fillRR(px, cy, cw, 48, 16, isBlackGold ? 'rgba(255,214,90,0.12)' : 'rgba(24,24,24,0.055)');
      drawImg(sprite(ch.icon), px + 10, cy + 10, 28, 28);
      text(ch.label, px + 44, cy + 25, { size: 22, weight: 600, color: ink });
      px += cw + 8;
    }
    cy += 62;
  }

  // 输出明细折叠
  const dmgReport = g.getDamageReport();
  const totalDmg = g.totalDamage;
  const topRow = dmgReport[0];
  const summary =
    topRow && totalDmg > 0
      ? `${hudState.damageOpen ? '收起菜品输出明细' : '查看菜品输出明细'} · ${DISH_SHORT_NAMES[topRow.id]} ${Math.round(topRow.share)}%`
      : hudState.damageOpen
        ? '收起菜品输出明细'
        : '查看菜品输出明细';
  fillRR(viewX, cy, viewW, 58, 16, isBlackGold ? 'rgba(255,214,90,0.12)' : 'rgba(24,24,24,0.055)');
  text(summary, viewX + viewW / 2 - 14, cy + 30, { size: 23, weight: 600, color: ink, align: 'center', maxWidth: viewW - 56 });
  // 向下小箭头
  const axx = viewX + viewW - 30;
  const ayy = cy + 29;
  ui.ctx.save();
  ui.ctx.strokeStyle = muted;
  ui.ctx.lineWidth = 3.5;
  ui.ctx.lineCap = 'round';
  ui.ctx.beginPath();
  if (hudState.damageOpen) {
    ui.ctx.moveTo(axx - 8, ayy + 4);
    ui.ctx.lineTo(axx, ayy - 5);
    ui.ctx.lineTo(axx + 8, ayy + 4);
  } else {
    ui.ctx.moveTo(axx - 8, ayy - 4);
    ui.ctx.lineTo(axx, ayy + 5);
    ui.ctx.lineTo(axx + 8, ayy - 4);
  }
  ui.ctx.stroke();
  ui.ctx.restore();
  hot(viewX, cy, viewW, 58, () => {
    a.play('ui_tap');
    hudState.damageOpen = !hudState.damageOpen;
  });
  cy += 72;

  if (hudState.damageOpen && dmgReport.length) {
    text('各菜品投喂输出明细', viewX, cy + 14, { size: 23, weight: 600, color: muted });
    text(`总输出 ${formatDamageNum(totalDmg)}`, viewX + viewW, cy + 14, { size: 23, weight: 600, color: muted, align: 'right' });
    cy += 40;
    for (const r of dmgReport) {
      const barY = cy + 20;
      text(r.name, viewX, cy + 8, { size: 24, weight: 600, color: ink });
      const nmW = measure(r.name, 24, 600);
      if (r.isAce || r.isEvo) {
        const tag = r.isAce ? '王牌' : '招牌';
        const tagW = measure(tag, 18, 700) + 18;
        fillRR(viewX + nmW + 10, cy - 6, tagW, 28, 8, r.isAce ? accent : isBlackGold ? '#ffd65a' : '#b45309');
        text(tag, viewX + nmW + 10 + tagW / 2, cy + 9, { size: 18, weight: 700, color: '#fff', align: 'center' });
      }
      const pct = totalDmg > 0 ? `${r.share.toFixed(1).replace(/\.0$/, '')}%` : '0%';
      text(`${formatDamageNum(r.damage)}  ${pct}`, viewX + viewW, cy + 8, { size: 24, weight: 600, color: accent, align: 'right' });
      fillRR(viewX, barY, viewW, 8, 4, isBlackGold ? 'rgba(255,255,255,0.12)' : 'rgba(24,24,24,0.10)');
      const fillW = Math.max(r.damage > 0 ? 10 : 0, (viewW * Math.min(100, r.share)) / 100);
      if (fillW > 0) fillRR(viewX, barY, fillW, 8, 4, r.isAce ? accent : isBlackGold ? '#ffd65a' : '#e54d22');
      cy += 56;
    }
    cy += 8;
  }

  // 红印章
  const stampY = cy + 64;
  ui.ctx.save();
  ui.ctx.translate(cxMid, stampY);
  ui.ctx.rotate(-0.04);
  ui.ctx.strokeStyle = accent;
  ui.ctx.lineWidth = 5;
  ui.ctx.strokeRect(-168, -42, 336, 84);
  text(story.stamp, 0, 2, { size: 40, weight: 700, family: 'display', color: accent, align: 'center' });
  ui.ctx.restore();
  cy = stampY + 62;

  // 条形码
  let bx = cxMid - 152;
  ui.ctx.fillStyle = isBlackGold ? '#ffd65a' : '#181818';
  BARCODE.forEach((w, idx) => {
    if (idx % 2 === 0) ui.ctx.fillRect(bx, cy, w * 4, 36);
    bx += w * 4 + 3;
  });
  cy += 60;

  text(story.challenge,cxMid,cy+8,{size:24,weight:600,color:ink,align:'center'});
  cy+=36;
  // 结语
  const allBook = save.book.every(Boolean);
  const foot = (a.continueNight && g.nightHint) || g.hookLine || (allBook ? '全图鉴认证金印 · 感谢光临' : '感谢光临 · 欢迎明天继续来吃');
  const footLines = wrapLines(foot, viewW - 20, 22, 500, 'sans');
  for (const ln of footLines) {
    text(ln, cxMid, cy + 14, { size: 22, weight: 500, family: 'mono', color: muted, align: 'center' });
    cy += 32;
  }
  cy += 16;
  endScroll('receipt', cy - (sheetY + 12) + 8);
}

// ===================== 小票图片预览 =====================

export function renderReceiptPreview(a: Api) {
  const box = centeredBox(690, ui.H - 110);
  const close = () => {
    a.play('ui_tap');
    a.closeModal();
  };
  fillRect(0, 0, W, ui.H, 'rgba(10,8,7,0.86)');
  hot(0, 0, W, ui.H, close);
  const c = modalFrame({ ...box, title: '战绩小票', meta: platform.isWechat() ? '可保存到相册' : '预览模式', onClose: close });
  // 图片展示区
  const imgAreaY = c.y + 4;
  const imgAreaH = c.h - 96 - 14;
  const ctx = ui.ctx;
  fillRR(c.x, imgAreaY, c.w, imgAreaH, 20, 'rgba(0,0,0,0.4)');
  const cv = hudState.previewCanvas;
  if (cv) {
    const iw = cv.width;
    const ih = cv.height;
    const scale = Math.min((c.w - 24) / iw, (imgAreaY + imgAreaH - 8 - imgAreaY) / ih);
    const dw = iw * scale;
    const dh = ih * scale;
    drawImg(cv, c.x + (c.w - dw) / 2, imgAreaY + 8 + (imgAreaH - 16 - dh) / 2, dw, dh);
  } else {
    text('正在生成小票…', c.x + c.w / 2, imgAreaY + imgAreaH / 2, { size: 26, weight: 500, color: C.muted, align: 'center' });
  }
  // 底部按钮
  const fy = box.y + box.h - 28 - 84;
  if (platform.isWechat()) {
    const bw = (c.w - 12 * 2) / 3;
    button({ x: c.x, y: fy, w: bw, h: 84, label: '保存到相册', kind: 'primary', size: 26, onTap: () => a.saveReceiptToAlbum() });
    button({ x: c.x + bw + 12, y: fy, w: bw, h: 84, label: '分享战绩', kind: 'secondary', size: 26, onTap: () => a.shareReceipt() });
    button({ x: c.x + (bw + 12) * 2, y: fy, w: bw, h: 84, label: '返回', kind: 'secondary', size: 26, onTap: close });
  } else {
    const bw = (c.w - 12) / 2;
    button({ x: c.x, y: fy, w: bw, h: 84, label: '保存图片', kind: 'primary', size: 28, onTap: () => a.saveReceiptToAlbum() });
    button({ x: c.x + bw + 12, y: fy, w: bw, h: 84, label: '返回', kind: 'secondary', size: 28, onTap: close });
  }
}

// 供 main 使用：结算小票元信息
export function buildBonusTags(g: Game, save: Api['save'], runStartBookCount: number): string[] {
  const tags: string[] = [];
  if (g.firstClearTag) tags.push(g.firstClearTag);
  const newBooks = save.book.filter(Boolean).length - runStartBookCount;
  if (newBooks > 0) tags.push(`新点亮 ${newBooks} 道图鉴`);
  for (const nw of g.newlyUnlocked) tags.push(`解锁新主菜：${DISH_SHORT_NAMES[nw]}`);
  return tags;
}

export { CHEF_ICONS, UI_ICONS, DISH_ICONS, ADV_SPICE_ICONS, SPICE_ICONS, getMetrics };
