/**
 * 战绩小票高清 PNG 生成（离屏 canvas 绘制）：
 * 微信端通过 cv.toTempFilePath 导出临时文件后保存相册/分享；
 * 浏览器预览端导出 dataURL 供下载。
 */
import { CHARACTERS, CURRENT_CITY, DIFFICULTIES, Game, Save, isDifficultyUnlocked, packageNames } from '../assets/scripts/game';
import { DISH_SHORT_NAMES, GAME_TITLE } from '../web/meta';
import { FONTS, createOffscreenCanvas } from './env';
import { receiptStory, formatDamageNum, formatDuration, formatNightClock, receiptHeading } from '../web/receipt';

function drawRoundBar(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  if (w <= 0) return;
  g.beginPath();
  if (typeof (g as unknown as { roundRect?: unknown }).roundRect === 'function') {
    g.roundRect(x, y, w, h, Math.min(r, w / 2, h / 2));
    g.fill();
    return;
  }
  g.rect(x, y, w, h);
  g.fill();
}

export function buildReceiptCanvas(game: Game | null, save: Save): { canvas: any; filename: string } | null {
  if (!game) return null;
  const isBlackGold = game.result === '夜市销冠' && game.difficulty === 2;
  const heading = receiptHeading(game.result);
  const dmgReport = game.getDamageReport();
  const dmgRows = dmgReport.filter((r) => r.damage > 0);
  const showDiff = DIFFICULTIES.filter((d) => isDifficultyUnlocked(save, d.id)).length > 1 || game.difficulty > 0;
  const story = receiptStory(game);
  const rows: [string, string][] = [];
  const chef = CHARACTERS[game.characterId] || CHARACTERS[0];
  if (showDiff) rows.push(['夜市档位', `${game.diffCfg.name} (${game.diffCfg.badge})`]);
  rows.push(['出摊摊主', `${chef.name} · ${chef.title}`]);
  rows.push(['营业结果', game.result]);
  rows.push(['营业时长', formatDuration(game.time + game.overtime)]);
  rows.push(['喂饱食客', `${game.fed} 人`]);
  rows.push(['最高连喂', `${game.maxCombo} 连`]);
  if (game.perfectCount > 0) rows.push(['完美颠勺', `${game.perfectCount} 次`]);
  if (game.bursts > 0) rows.push(['锅气爆发', `${game.bursts} 次`]);
  rows.push(['王牌菜品', game.totalDamage ? game.ace : '暂无'],...story.build);
  rows.push(['本局收入', `${game.coins} 金币`]);

  const tableTop = 218 + rows.length * 46;
  const tableEnd = tableTop + 72 + Math.max(1, dmgRows.length) * 32 + 10;
  const canvasHeight = Math.max(820, tableEnd + 254);
  const c = createOffscreenCanvas(560, canvasHeight);
  c.width = 560;
  c.height = canvasHeight;
  const g = c.getContext('2d') as CanvasRenderingContext2D;
  const bg = isBlackGold ? '#1c1410' : '#faf7f0';
  g.fillStyle = '#0e0c0b';
  g.fillRect(0, 0, c.width, c.height);

  // 锯齿热敏纸底板
  const tooth = 14;
  g.fillStyle = bg;
  g.beginPath();
  g.moveTo(16, 20);
  for (let x = 16; x < c.width - 16; x += tooth) {
    g.lineTo(x + tooth / 2, 10);
    g.lineTo(Math.min(c.width - 16, x + tooth), 20);
  }
  g.lineTo(c.width - 16, c.height - 20);
  for (let x = c.width - 16; x > 16; x -= tooth) {
    g.lineTo(x - tooth / 2, c.height - 10);
    g.lineTo(Math.max(16, x - tooth), c.height - 20);
  }
  g.closePath();
  g.fill();
  if (isBlackGold) {
    g.strokeStyle = '#ffd65a';
    g.lineWidth = 5;
    g.strokeRect(24, 28, c.width - 48, c.height - 56);
  }

  const display = FONTS.display;
  const sans = FONTS.sans;
  const mono = FONTS.mono;
  g.fillStyle = isBlackGold ? '#f7e2a8' : '#181818';
  g.textAlign = 'center';
  g.font = `400 36px ${display}`;
  g.fillText(`${heading} [${game.grade}]`, 280, 82);
  g.fillStyle = isBlackGold ? '#d4bc84' : '#6a6a6a';
  g.font = `400 18px ${mono}`;
  g.fillText(`营业时刻 ${formatNightClock(game.time)} · ${CURRENT_CITY.station}${CURRENT_CITY.city} · ${CURRENT_CITY.mapName}`, 280, 118);

  g.strokeStyle = isBlackGold ? '#8a6d3b' : 'rgba(24,24,24,0.18)';
  g.lineWidth = 2;
  g.setLineDash([8, 6]);
  g.beginPath();
  g.fillText(story.line, 280, 150, 452);
  g.moveTo(54, 178);
  g.lineTo(506, 178);
  g.stroke();
  g.setLineDash([]);

  rows.forEach(([k, v], idx) => {
    const y = 226 + idx * 46;
    g.fillStyle = isBlackGold ? '#d4bc84' : '#6a6a6a';
    g.font = `400 20px ${sans}`;
    g.textAlign = 'left';
    g.fillText(k, 58, y);
    g.fillStyle = isBlackGold ? '#fff4d6' : '#181818';
    g.font = `600 20px ${sans}`;
    g.textAlign = 'right';
    g.fillText(v, 502, y, 330);
  });

  g.strokeStyle = isBlackGold ? '#8a6d3b' : 'rgba(24,24,24,0.18)';
  g.setLineDash([8, 6]);
  g.beginPath();
  g.moveTo(54, tableTop);
  g.lineTo(506, tableTop);
  g.stroke();
  g.setLineDash([]);

  const loadout = game.weapons
    .map((lv, i) => (lv > 0 ? (lv === 6 ? `${packageNames[i]}` : `${DISH_SHORT_NAMES[i]}Lv.${lv}`) : ''))
    .filter(Boolean)
    .join(' · ');
  if (loadout) {
    g.fillStyle = isBlackGold ? '#f5dca0' : '#6a6a6a';
    g.textAlign = 'center';
    g.font = `500 15px ${sans}`;
    g.fillText(`本局阵容：${loadout}`, 280, tableTop + 30, 452);
  }

  const detailHeadY = tableTop + 60;
  g.fillStyle = isBlackGold ? '#ffd65a' : '#6a6a6a';
  g.textAlign = 'left';
  g.font = `600 14px ${sans}`;
  g.fillText('各菜品投喂输出', 58, detailHeadY);
  g.textAlign = 'right';
  g.fillText(`总输出 ${formatDamageNum(game.totalDamage)}`, 502, detailHeadY);
  if (dmgRows.length === 0) {
    g.fillStyle = isBlackGold ? '#d4bc84' : '#6a6a6a';
    g.textAlign = 'center';
    g.font = `400 14px ${sans}`;
    g.fillText('本局尚未造成投喂输出', 280, detailHeadY + 32);
  }
  dmgRows.forEach((r, idx) => {
    const y = detailHeadY + 30 + idx * 32;
    const barY = y + 8;
    g.textAlign = 'left';
    g.fillStyle = isBlackGold ? '#fff4d6' : '#181818';
    g.font = `600 14px ${sans}`;
    const tag = r.isAce ? '  [王牌]' : r.isEvo ? '  [招牌]' : '';
    g.fillText(`${r.name}${tag}`, 58, y);
    g.textAlign = 'right';
    g.fillStyle = isBlackGold ? '#ffd65a' : '#c9372c';
    g.fillText(`${formatDamageNum(r.damage)} · ${r.share.toFixed(1).replace(/\.0$/, '')}%`, 502, y);
    g.fillStyle = isBlackGold ? 'rgba(255,255,255,0.12)' : 'rgba(24,24,24,0.10)';
    drawRoundBar(g, 58, barY, 444, 4, 2);
    g.fillStyle = isBlackGold ? '#ffd65a' : r.isAce ? '#c9372c' : '#e54d22';
    drawRoundBar(g, 58, barY, Math.max(r.damage > 0 ? 10 : 0, (444 * Math.min(100, r.share)) / 100), 4, 2);
  });

  // 称号红印章
  const stampY = tableEnd + 44;
  g.save();
  g.translate(280, stampY);
  g.rotate(-0.04);
  g.strokeStyle = isBlackGold ? '#ffd65a' : '#c9372c';
  g.lineWidth = 4;
  g.strokeRect(-162, -32, 324, 64);
  g.fillStyle = isBlackGold ? '#ffd65a' : '#c9372c';
  g.textAlign = 'center';
  g.font = `400 30px ${display}`;
  g.fillText(story.stamp, 0, 10);
  g.restore();

  // 底部条形码
  g.fillStyle = isBlackGold ? '#ffd65a' : '#181818';
  const bars = [2, 3, 4, 2, 1, 3, 2, 5, 2, 2, 3, 1, 4, 2, 2, 3, 1, 4, 2, 3, 2, 2, 5, 1, 3, 2, 4, 2, 1, 3, 2, 4];
  let bx = 94;
  const barTop = stampY + 64;
  bars.forEach((w, idx) => {
    if (idx % 2 === 0) g.fillRect(bx, barTop, w * 4, 34);
    bx += w * 4 + 3;
  });

  g.fillStyle = isBlackGold ? '#d4bc84' : '#6a6a6a';
  g.textAlign = 'center';
  g.font = `400 16px ${sans}`;
  g.fillText(story.challenge,280,barTop+64);
  g.fillText(game.hookLine || `${GAME_TITLE} · 欢迎明天继续来吃`, 280, barTop + 96, 452);

  return { canvas: c, filename: `${heading}-${Date.now()}.png` };
}
