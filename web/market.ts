import { type Game, CITY_CHAPTERS, cityClears, seasonInfo, seasonPrizes, cityDifficulty, WUHAN_ORDER, isCityUnlocked, CHARACTERS, MILESTONES, Save, giftLabel, jar, medalGroups, orders } from '../assets/scripts/game'

export function stallRows(s: Save) {
  const m = s.market
  const rows: { title: string; value: string; head?: boolean; done?: boolean; choose?: number }[] = []
  const head = (title: string, value = '') => rows.push({ title, value, head: true })
  const season = seasonInfo(m)
  head('赛季 · ' + season.name, '含今日还剩 ' + season.left + ' 天')
  rows.push({ title: '任选三项盖本季小票章', value: Math.min(season.done, 3) + ' / 3' })
  season.list.forEach(([title, target], i) => {
    rows.push({ title, value: m.season[i] + ' / ' + target, done: m.season[i] >= target })
  })
  for (const [step, reward] of seasonPrizes) {
    const done = season.done >= step
    rows.push({ title: '完成 ' + step + ' 项 · +' + reward + ' 金币', value: done ? '已入账' : '达成自动入账', done })
  }
  head('打烊小费罐', jar(s) + ' / 240')
  rows.push({ title: '离线每小时 20 金币', value: '最多存 12 小时' })
  head('今日委托', '重随券 ×' + m.tickets)
  rows.push({ title: '收摊自动入账', value: '三单送 1 张今日重随券' })
  orders(s).forEach(([, label, target, reward], i) => {
    const done = m.counts[i] >= target
    rows.push({
      title: label + '  ' + m.counts[i] + '/' + target,
      value: done ? '已入账' : '+' + reward + ' 金币',
      done,
    })
  })
  if (isCityUnlocked(s, 'wuhan')) {
    const done = m.wuhanFed >= WUHAN_ORDER.target
    head('武汉加单')
    rows.push({ title: '武汉喂饱食客  ' + m.wuhanFed + '/' + WUHAN_ORDER.target,
      value: done ? '已入账' : '+' + WUHAN_ORDER.reward + ' 金币', done })
  }
  if (m.starter) {
    head('七日开摊礼', m.gifts + ' / 7')
    for (let d = 1; d <= 7; d++) {
      const today = d === m.gifts + 1 && m.giftDay < m.day
      const pick = today && d === 7 && s.chefs.includes(false)
      rows.push({
        title: '第' + d + '天 · ' + giftLabel(s, d),
        value: d <= m.gifts ? '已领取' : today && !pick ? '领取' : '',
        done: d <= m.gifts,
        choose: today && !pick ? -1 : undefined,
      })
      if (pick)
        CHARACTERS.forEach((c, i) => {
          if (!s.chefs[i]) rows.push({ title: c.name + ' · ' + c.title, value: '选这位', choose: i })
        })
    }
  }
  head('夜市勋章', s.claimed.filter(Boolean).length + ' / ' + MILESTONES.length)
  for (const medal of MILESTONES) {
    const i = medal.id
    const group = [0, 4, 14, 22, 30].indexOf(i)
    if (group >= 0) head(medalGroups[group])
    const done = s.claimed[i],
      current = Math.min(medal.progress(s), medal.target)
    rows.push({
      title: medal.title,
      value: done
        ? '已入账'
        : current === medal.target
          ? '待入账'
          : current + '/' + medal.target + ' · +' + medal.reward,
      done,
    })
    if (medal.stamp)
      rows.push({
        title: '小票印章 · ' + medal.stamp,
        value: current === medal.target ? '已点亮' : '待点亮',
        done: current === medal.target,
      })
  }
  return rows
}

export function stallLabel(s: Save) {
  const m = s.market
  return m.starter && m.gifts < 7 && m.giftDay < m.day ? '赛季领礼' : '赛季委托'
}

export function cityRows(s: Save) {
  return CITY_CHAPTERS.map(city => {
    const open = isCityUnlocked(s, city.id)
    const current = city.id === s.cityId
    const cleared = cityClears(s, city.id).filter(Boolean).length
    const title = city.city + ' · ' + city.mapName
    const status = !open ? '通关' + CITY_CHAPTERS[city.order - 2].city + '解锁' : current ? '当前' : '前往'
    const progress = city.dish + (open ? (cleared ? ' · 已通关 ' + cleared + ' 档' : ' · 尚未通关') : '')
    const detail = city.id !== 'hangzhou'
      ? '普通、进阶、地狱通关另奖 ' + cityDifficulty[city.id].map(d => d.bonus).join(' / ') + ' 金币'
      : '通关普通、进阶，依次解锁更高难度'
    return { id: city.id, open, current, title, status, progress, detail }
  })
}

// 正常榜单只保留常规局。每击败一次返场首领立即保存，不依赖收摊。
export function connectNightBest(g: Game) {
  const key = 'night_market_chef_endless_' + g.cityId + '_' + g.difficulty;
  try {
    const best = Number(localStorage.getItem(key));
    if (Number.isSafeInteger(best) && best > 0) g.nightBest = best;
  } catch { /* 存储不可用时仍能继续营业 */ }
  g.onNightRecord = cleared => {
    try {
      const previous = Number(localStorage.getItem(key));
      if (!Number.isSafeInteger(previous) || previous < cleared) localStorage.setItem(key, String(cleared));
    } catch { /* 保留本局成绩 */ }
  };
}
