import { seasonCounts, advanceSeason, settleSeason } from './season'
import type { Save } from '../core/types'
import { CITY_CHAPTERS } from '../data/chapters'
import { DIFFICULTIES, MEDAL_BUDGET } from '../data/meta'
import { CHARACTERS, isCharacterUnlocked } from '../data/characters'
import type { Game } from '../core/Engine'

type Metric = 'fed' | 'bursts' | 'buffPicked' | 'reactions' | 'perfectCount' | 'elitesFed'
type Order = [Metric, string, number, number]
const pairs: Order[][] = [
  [
    ['fed', '喂饱食客', 300, 60],
    ['bursts', '锅气爆发', 2, 60],
  ],
  [
    ['buffPicked', '拾取增益', 3, 80],
    ['reactions', '触发味觉反应', 8, 80],
  ],
  [
    ['perfectCount', '完美颠勺', 1, 100],
    ['elitesFed', '喂饱大胃王', 1, 100],
  ],
]
export const WUHAN_ORDER = { target: 500, reward: 80 }
const gifts = [150, 0, 0, 250, 400, 300, 0]
const unit = 180000 // 每三分钟一枚金币

export function readMarket(raw: unknown, fresh: boolean) {
  const m = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {}
  const n = (x: unknown, cap = Number.MAX_SAFE_INTEGER) =>
    typeof x === 'number' && Number.isSafeInteger(x) && x > 0 ? Math.min(x, cap) : 0
  const values = (v: unknown, count: number) => Array.from({ length: count }, (_, i) => n(Array.isArray(v) ? v[i] : 0))
  return {
    starter: fresh || m.starter === true,
    started: m.started === true,
    day: n(m.day),
    season: seasonCounts(n(m.day), m.season),
    seen: n(m.seen),
    offline: n(m.offline, 240 * unit),
    collected: n(m.collected, 240),
    sidebar: m.sidebar === true,
    tickets: n(m.tickets, 2),
    counts: values(m.counts, 3),
    wuhanFed: n(m.wuhanFed, WUHAN_ORDER.target),
    giftDay: n(m.giftDay),
    gifts: n(m.gifts, 7),
    trialDay: n(m.trialDay),
    trials: n(m.trials, 2),
    best: values(m.best, 8),
    paid: n(m.paid, MEDAL_BUDGET),
    history: Array.from({ length: CITY_CHAPTERS.length * DIFFICULTIES.length }, (_, i) => {
      const h = Array.isArray(m.history) ? m.history[i] : null
      return Array.isArray(h) ? h.slice(-30).map((x) => n(x)) : ([] as number[])
    }),
  }
}

export function marketDay(now: number) {
  const d = new Date(now)
  return Math.floor(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 86400000)
}

// 与营业委托共用本地日历，已领的万顺体验次数优先使用。
export function dailyChef(s: Save, now = Date.now()) {
  const day = marketDay(now)
  if (day < s.market.day || s.market.trialDay >= day) return -1
  let count = 0
  for (let i = 2; i < CHARACTERS.length; i++) if (!isCharacterUnlocked(s, i)) count++
  if (!count) return -1
  let index = day % count
  for (let i = 2; i < CHARACTERS.length; i++) {
    if (!isCharacterUnlocked(s, i) && !index--) return i
  }
  return -1
}

export function canChooseChef(s: Save, i: number) {
  return isCharacterUnlocked(s, i) || (i >= 0 && dailyChef(s) === i)
}

export function refreshDay(s: Save, now = Date.now()) {
  const m = s.market
  const day = marketDay(now)
  if (day <= m.day) return false
  advanceSeason(m, day)
  m.day = day
  m.collected = m.tickets = 0
  m.sidebar = false
  m.counts.fill(0)
  m.wuhanFed = 0
  return true
}

// 前台只更新最后在线时间。只有启动与切回前台才累计离线时长。
export function visit(s: Save, returning: boolean, now = Date.now()) {
  const m = s.market
  refreshDay(s, now)
  if (now <= m.seen) return
  if (returning && m.seen) m.offline = Math.min(unit * 240, m.offline + now - m.seen)
  m.seen = now
}

export function jar(s: Save) {
  return Math.min(240 - s.market.collected, Math.floor(s.market.offline / unit))
}

export function collect(s: Save, sidebar = false, now = Date.now()) {
  refreshDay(s, now)
  const m = s.market
  if (sidebar && m.sidebar) return ''
  const amount = jar(s)
  if (!amount && !sidebar) return ''
  m.offline -= amount * unit
  m.collected += amount
  if (sidebar) {
    m.sidebar = true
    m.tickets++
  }
  s.coins += amount * (sidebar ? 2 : 1)
  return sidebar
    ? '侧边栏加赏 · ' + (amount ? '双倍小费 +' + amount * 2 + ' · ' : '') + '今日重随券 +1'
    : '打烊小费 +' + amount + ' 金币'
}

export function orders(s: Save) {
  const seed = s.market.day * 5
  return pairs.map((pair, i) => pair[(seed >> i) & 1])
}

export function settleMarket(g: Game) {
  const s = g.save,
    m = s.market
  refreshDay(s)
  g.seasonBonus = settleSeason(g)
  const list = orders(s)
  const before = m.counts.every((v, i) => v >= list[i][2])
  list.forEach(([key, , target, reward], i) => {
    if (m.counts[i] >= target) return
    m.counts[i] = Math.min(target, m.counts[i] + g[key])
    if (m.counts[i] === target) s.coins += reward
  })
  if (!before && m.counts.every((v, i) => v >= list[i][2])) m.tickets++
  if (g.cityId === 'wuhan' && m.wuhanFed < WUHAN_ORDER.target) {
    m.wuhanFed = Math.min(WUHAN_ORDER.target, m.wuhanFed + g.fed)
    if (m.wuhanFed === WUHAN_ORDER.target) s.coins += WUHAN_ORDER.reward
  }
  const results = [
    g.perfectCount,
    g.riderHits,
    g.cameraHits,
    g.maxCombo,
    +g.cleanElite,
    g.flavours.size,
    g.weapons.filter((v) => v === 6).length,
    g.golden.filter(Boolean).length,
  ]
  results.forEach((v, i) => (m.best[i] = Math.max(v, m.best[i])))
  if (g.fed || g.time >= 10) m.paid = 0
}

export function giftLabel(s: Save, day: number) {
  if (day === 2) return '万顺体验 2 局'
  if (day === 3) return '西湖荷花车灯'
  if (day === 7) return s.chefs.every(Boolean) ? '全员到齐 · 500 金币' : '自选一位摊主'
  return gifts[day - 1] + ' 金币'
}
export function gift(s: Save, chef = -1, now = Date.now()) {
  refreshDay(s, now)
  const m = s.market,
    day = m.gifts + 1
  if (!m.starter || day > 7 || m.giftDay >= m.day) return ''
  let label = giftLabel(s, day)
  if (day === 7 && !s.chefs.every(Boolean)) {
    if (!CHARACTERS[chef] || s.chefs[chef]) return ''
    s.chefs[chef] = true
    label = '解锁' + CHARACTERS[chef].name
  } else if (day === 2) m.trials = 2
  else s.coins += day === 7 ? 500 : gifts[day - 1]
  m.gifts = day
  m.giftDay = m.day
  return '开摊礼 · ' + label
}
