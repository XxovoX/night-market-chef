import { seasonInfo } from '../assets/scripts/game';
import { pairReaction, MILESTONES, HEX_AUGMENTS, CHARACTERS, DIFFICULTIES, Game, Save, isDifficultyUnlocked } from '../assets/scripts/game';
import { menuView, formulas, recipeLabel, GAME_TITLE } from './meta';

export function receiptLocation({ city }: Game) {
  return `${city.station}${city.city} · ${city.mapName}`;
}

export function formatDuration(sec: number): string {
  const s = Math.max(0, Math.floor(sec));
  return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
}

export function receiptHeading(result: string): string {
  if (result === '夜市销冠') return '夜市销冠小票';
  if (result === '提前打烊') return '夜市收摊小票';
  return '夜市打烊小票';
}

export function receiptDish(id: number, lv: number, top?: ReturnType<Game['getDamageReport']>[number], game?: Game) {
  const view = menuView(game ?? {cityId:'hangzhou'});
  if (top?.isAce && top.id === id) {
    const name = lv === 6 ? '招牌' + view.short[id] : `${view.short[id]} Lv.${lv}`;
    return { ace: true, label: `${name} ${Math.round(top.share)}%` };
  }
  return { ace: false, label: lv === 6 ? view.packageNames[id] : `${view.short[id]} Lv.${lv}` };
}

export function pauseSummary(game: Game) {
  return `营业 ${formatDuration(game.duration)} · 喂饱 ${game.fed} 人 · ${game.endlessRound ? '金币仅当局' : game.incomeText}`;
}

export function formatDamageNum(n: number): string {
  const v = Math.max(0, Math.round(n));
  if (v >= 100000) return `${(v / 10000).toFixed(1)}万`;
  return v.toLocaleString('zh-CN');
}

export function drawRoundBar(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  if (w <= 0) return;
  g.beginPath();
  g.roundRect(x, y, w, h, Math.min(r, w / 2, h / 2));
  g.fill();
}

export function showReceiptResult(result: string) {
  return !receiptHeading(result).includes(result);
}

export function receiptRows(game: Game, save: Save) {
  const showDiff = DIFFICULTIES.filter((d) => isDifficultyUnlocked(save, d.id)).length > 1 || game.difficulty > 0;
  const rows: [string, string][] = [];
  const chef = CHARACTERS[game.characterId] || CHARACTERS[0];
  if (showDiff) rows.push(['夜市档位', `${game.diffCfg.name} (${game.diffCfg.badge})`]);
  rows.push(['出摊摊主', `${chef.name} · ${chef.title}`]);
  if (showReceiptResult(game.result)) rows.push(['营业结果', game.result]);
  rows.push(['营业时长', formatDuration(game.duration)]);
  rows.push(['喂饱食客', `${game.fed} 人`]);
  rows.push(['最高连喂', `${game.maxCombo} 连`]);
  if (game.perfectCount > 0) rows.push(['完美颠勺', `${game.perfectCount} 次`]);
  if (game.bursts > 0) rows.push(['锅气爆发', `${game.bursts} 次`]);
  rows.push(...receiptStory(game).build);
  rows.push(['本局收入', game.incomeText]);
  return rows;
}

export function buildReceiptDataUrl(game: Game | null, save: Save): { dataUrl: string; filename: string } | null {
  if (!game) return null;
  const isBlackGold = game.result === '夜市销冠' && game.difficulty === 2;
  const heading = receiptHeading(game.result);
  const dmgRows = game.getDamageReport();
  const story = receiptStory(game);
  const rows = receiptRows(game, save);
  const tableTop = 218 + rows.length * 46;
  const tableEnd = tableTop + 44 + Math.max(1, dmgRows.length) * 32 + 10;
  const canvasHeight = Math.max(820, tableEnd + 254);
  const c = document.createElement('canvas');
  c.width = 560;
  c.height = canvasHeight;
  const g = c.getContext('2d')!;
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

  g.fillStyle = isBlackGold ? '#f7e2a8' : '#181818';
  g.textAlign = 'center';
  g.font = '400 36px "Smiley Sans", "PingFang SC", sans-serif';
  g.fillText(`${heading} [${game.grade}]`, 280, 82);
  g.fillStyle = isBlackGold ? '#d4bc84' : '#6a6a6a';
  g.font = '400 18px "Geist Mono", monospace';
  g.fillText(receiptLocation(game), 280, 118);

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
    g.font = '400 20px "Geist", "PingFang SC", sans-serif';
    g.textAlign = 'left';
    g.fillText(k, 58, y);
    g.fillStyle = isBlackGold ? '#fff4d6' : '#181818';
    g.font = '600 20px "Geist", "PingFang SC", sans-serif';
    g.textAlign = 'right';
    g.fillText(v, 502, y, 330);
  });

  // 各菜品投喂输出明细（数值 + 占比 + 比例条）：完整导出到晒单小票，和结算页可展开面板一致
  g.strokeStyle = isBlackGold ? '#8a6d3b' : 'rgba(24,24,24,0.18)';
  g.setLineDash([8, 6]);
  g.beginPath();
  g.moveTo(54, tableTop);
  g.lineTo(506, tableTop);
  g.stroke();
  g.setLineDash([]);

  const detailHeadY = tableTop + 32;
  g.fillStyle = isBlackGold ? '#ffd65a' : '#6a6a6a';
  g.textAlign = 'left';
  g.font = '600 14px "Geist", "PingFang SC", sans-serif';
  g.fillText('各菜品投喂输出', 58, detailHeadY);
  g.textAlign = 'right';
  g.fillText(`总输出 ${formatDamageNum(game.totalDamage)}`, 502, detailHeadY);
  if (dmgRows.length === 0) {
    g.fillStyle = isBlackGold ? '#d4bc84' : '#6a6a6a';
    g.textAlign = 'center';
    g.font = '400 14px "Geist", "PingFang SC", sans-serif';
    g.fillText('本局尚未造成投喂输出', 280, detailHeadY + 32);
  }
  dmgRows.forEach((r, idx) => {
    const y = detailHeadY + 30 + idx * 32;
    const barY = y + 8;
    g.textAlign = 'left';
    g.fillStyle = isBlackGold ? '#fff4d6' : '#181818';
    g.font = '600 14px "Geist", "PingFang SC", sans-serif';
    const tag = r.isAce ? '  [王牌]' : r.isEvo ? '  [招牌]' : '';
    const level = !r.isEvo && r.lv ? ` Lv.${r.lv}` : '';
    g.fillText(`${r.name}${level}${tag}`, 58, y, 246);
    g.textAlign = 'right';
    g.fillStyle = isBlackGold ? '#ffd65a' : '#c9372c';
    g.fillText(`${formatDamageNum(r.damage)} · ${r.share.toFixed(1).replace(/\.0$/, '')}%`, 502, y);
    // 占比条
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
  g.font = '400 30px "Smiley Sans", "PingFang SC", sans-serif';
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
  g.font = '400 16px "Geist", "PingFang SC", sans-serif';
  g.fillText(story.challenge,280,barTop+64);
  g.fillText(game.hookLine || `${GAME_TITLE} · 欢迎明天继续来吃`, 280, barTop + 96, 452);

  return {
    dataUrl: c.toDataURL('image/png'),
    filename: `${heading}-${Date.now()}.png`,
  };
}


// 各端展示与导出共用同一份战绩。只和本人同档历史比较，不把本地前八榜当作全服分布。
const stories = new WeakMap<Game, ReturnType<typeof makeStory>>();
export function receiptStory(game: Game) {
  const known = stories.get(game);
  if (known) return known;
  const story = makeStory(game);
  if (game.result) stories.set(game, story);
  return story;
}
function makeStory(game: Game) {
  const won = game.result === '夜市销冠';
  const ace = game.getDamageReport().find((r) => r.isAce);
  const lead = ace ? menuView(game).short[ace.id] : menuView(game).short[game.starterWeapon];
  const branch = ace && recipeLabel(game, ace.id);
  const skills = HEX_AUGMENTS.filter((h, i) => game.hexes[i] && h.tier !== 'silver')
    .sort((a, b) => Number(b.tier === 'prism') - Number(a.tier === 'prism'))
    .slice(0, 2);
  const build: [string, string][] = [];
  const traits: string[] = [];
  for (const tag of ['spicy', 'fresh', 'street'] as const) {
    const lv = game.synergyLevel(tag);
    if (lv) traits.push(game.menu.bonds[tag].name.slice(0, 2) + lv + '件');
  }
  for (const [a, b, , name] of formulas) {
    const reaction = pairReaction(a, b);
    if (reaction && game.flavours.has(reaction)) traits.push(name);
  }
  if (traits.length) build.push(['本局流派', traits.slice(0, 2).join(' · ')]);
  if (branch) build.push(['王牌秘方', branch]);
  if (skills.length) build.push(['关键绝活', skills.map((h) => h.name).join(' · ')]);
  const wuhan = game.cityId === 'wuhan';
  const market = game.cityId === 'chengdu' ? '锦里夜市' : wuhan ? '江汉路夜市' : '西湖夜市';
  if (game.endlessRound) {
    const line = `无尽第${game.endlessRound}轮 · 喂饱 ${game.fed} 人`;
    const title = market + '，' + line;
    const challenge = '来挑战 · 无尽坚持 ' + formatDuration(game.clock);
    return { line, build, stamp: '无尽营业', title, content: title + '，' + challenge, challenge, share: title };
  }
  const earned = MILESTONES.filter((m) => m.stamp && (!m.stampCity || m.stampCity === game.cityId) && m.progress(game.save) >= m.target);
  const season = seasonInfo(game.save.market);
  const stamp = (season.done >= 3 && season.name) || earned.find((m) => !game.save.claimed[m.id])?.stamp || earned.pop()?.stamp || game.title;
  const line =
    game.percentile ||
    (won
      ? game.revived
        ? '续摊逆转，' + game.rivalName + '也说真香'
        : '一命喂服' + game.rivalName
      : game.maxCombo > 1
        ? '最高连喂 ' + game.maxCombo + ' 人'
        : market + ' · 喂饱 ' + game.fed + ' 人');
  const score = ace ? ace.name + ' 扛了 ' + ace.share + '% 的投喂量。' : '';
  const headline = won
    ? [lead + '让' + game.rivalName + '改口了', market + '，靠' + lead + '拿下销冠', game.cityId === 'chengdu' ? '班主吃完又来了一把！' : wuhan ? '今晚在武汉排队过早！' : '谁说杭州是美食荒漠？'][
        (ace?.id ?? game.starterWeapon) % 3
      ]
    : game.result === '提前打烊'
      ? '今天的' + market + '就摆到这儿'
      : game.maxCombo >= 50
        ? '连喂 ' + game.maxCombo + ' 人还是忙翻了'
        : lead + '摊主忙到打烊';
  const challenge = '来挑战 · 喂饱 ' + (game.fed + 1) + ' 人';
  const title = headline.slice(0, 20);
  const content =
    '我用' +
    CHARACTERS[game.characterId].name +
    '在' + game.city.mapName + '喂饱了 ' +
    game.fed +
    ' 人，' +
    (won ? game.rivalName + '终于说真香！' : game.result === '提前打烊' ? '提前收摊，晒晒菜单。' : '最后还是忙不过来了。') +
    score +
    build.map(([k, v]) => (k === '本局流派' ? '这局打出了' : k + '选了') + v + '。').join('') +
    '换你摆摊，能超过我吗？\n' + game.city.hashtag.slice(0, -1) + ' #真香幸存者 #摸鱼小游戏 #' + market;
  return { line, build, stamp, title, content, challenge, share: title + '｜《真香幸存者》' + challenge };
}
