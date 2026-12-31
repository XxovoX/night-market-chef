import type { Game } from '../core/Engine'
import type { Save } from '../core/types'

// 使用营业日序号，跨时区和回拨时沿用 refreshDay 的单向推进规则。
const epoch = Date.UTC(2027, 0, 1) / 86400000
const length = 28
const themes = [
  ['锦里灯会', '成都喂饱食客', 'chengdu'],
  ['江城早市', '武汉喂饱食客', 'wuhan'],
  ['湖滨茶会', '杭州喂饱食客', 'hangzhou'],
] as const
function cycle(day: number) { return Math.floor((day - epoch) / length) }
function themeOf(day: number) { return themes[((cycle(day) % themes.length) + themes.length) % themes.length] }
function goals(day: number): readonly (readonly [string, number])[] {
  const city = themeOf(day)[2]
  return [
    ['累计喂饱食客', 3600],
    city === 'wuhan' ? ['拾取增益', 48] : ['触发味觉反应', 120],
    city === 'hangzhou' ? ['喂饱大胃王', 18] : ['累计锅气爆发', 25],
    ['单局最高连喂', 120],
    [themeOf(day)[1], 2400],
  ]
}

export function seasonCounts(day: number, raw?: unknown) {
  return goals(day).map(([, target], i) => {
    const v = Array.isArray(raw) ? raw[i] : 0
    return Number.isSafeInteger(v) && v > 0 ? Math.min(target, v) : 0
  })
}

export function advanceSeason(m: Save['market'], day: number) {
  if (cycle(day) !== cycle(m.day)) m.season = seasonCounts(day)
}

export function seasonInfo(m: Save['market']) {
  const list = goals(m.day)
  const done = list.filter(([, target], i) => m.season[i] >= target).length
  const left = epoch + (cycle(m.day) + 1) * length - m.day
  return { name: themeOf(m.day)[0], left, list, done }
}

export const seasonPrizes = [[1, 60], [2, 120], [3, 180]] as const

export function settleSeason(g: Game) {
  const m = g.save.market
  const { done, list } = seasonInfo(m)
  const city = themeOf(m.day)[2]
  const gains = [g.fed, city === 'wuhan' ? g.buffPicked : g.reactions,
    city === 'hangzhou' ? g.elitesFed : g.bursts, g.maxCombo, g.cityId === city ? g.fed : 0]
  list.forEach(([, target], i) => {
    m.season[i] = Math.min(target, i === 3 ? Math.max(m.season[i], gains[i]) : m.season[i] + gains[i])
  })
  const after = seasonInfo(m).done
  let bonus = 0
  for (const [step, coins] of seasonPrizes) if (done < step && after >= step) bonus += coins
  g.save.coins += bonus
  return bonus
}
