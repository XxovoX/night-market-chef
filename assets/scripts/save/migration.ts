import { syncCharacterUnlocks } from '../data/characters'
import { MAX_MOD_LEVEL, WEAPON_COUNT } from '../data/constants'
import { CHARACTER_IDS, DIFF_IDS, MILESTONE_IDS, MOD_IDS, WEAPON_IDS } from '../data/ids'
import { MEDAL_BUDGET, MILESTONES, MOD_COSTS, mods } from '../data/meta'
import { DEFAULT_UNLOCKED_WEAPONS } from '../data/weapons'
import type { Save } from '../core/types'

import { cityClears, isCityUnlocked } from '../data/chapters'
import { readMarket, canChooseChef } from './market'

function emptySave(): Save {
  return {
    market: readMarket(null,false), tipsSeen: 0,
    coins: 0,
    wins: 0,
    totalFed: 0,
    totalBursts: 0,
    mods: MOD_IDS.map(() => 0),
    wuhanBook: WEAPON_IDS.map(() => false),
    chengduBook: WEAPON_IDS.map(() => false),
    book: Array.from({ length: WEAPON_COUNT }, () => false),
    unlocked: Array.from({ length: WEAPON_COUNT }, () => false),
    claimed: MILESTONE_IDS.map(() => false),
    cityId: 'hangzhou',
    clears: DIFF_IDS.map(() => false),
    wuhanClears: DIFF_IDS.map(() => false),
    chengduClears: DIFF_IDS.map(() => false),
    chefs: CHARACTER_IDS.map((_, i) => i < 2),
    chef: 0,
    bestCoins: 0,
    buffPicked: 0,
    tasteReactions: 0,
    bans: [],
    stamps: [],
    lastPrisms: [],
  }
}

function isV2(data: Record<string, unknown>): boolean {
  if (data.version === 2) return true
  const rawMods = data.mods
  return !!rawMods && typeof rawMods === 'object' && !Array.isArray(rawMods)
}

function readLevels(raw: unknown, ids: readonly string[], v2: boolean): number[] {
  if (v2 && raw && typeof raw === 'object' && !Array.isArray(raw)) {
    const rec = raw as Record<string, unknown>
    return ids.map((id) => Math.min(MAX_MOD_LEVEL, Math.max(0, Number(rec[id]) | 0)))
  }
  const arr = Array.isArray(raw) ? raw : []
  return ids.map((_, i) => Math.min(MAX_MOD_LEVEL, Math.max(0, Number(arr[i]) | 0)))
}

function readIdFlags(raw: unknown, ids: readonly string[], v2: boolean): boolean[] {
  if (v2 && Array.isArray(raw) && (raw.length === 0 || typeof raw[0] === 'string')) {
    const set = new Set(raw.filter((item) => typeof item === 'string') as string[])
    return ids.map((id) => set.has(id))
  }
  const arr = Array.isArray(raw) ? raw : []
  return ids.map((_, i) => arr[i] === true)
}

/** 同时接受旧版数字下标存档与 v2 字符串 ID 存档，运行时统一还原成下标数组。 */
export function restore(raw: string | null): Save {
  let data: Record<string, unknown> = {}
  try {
    const parsed = JSON.parse(raw || '{}')
    if (parsed && typeof parsed === 'object') data = parsed
  } catch {
    data = {}
  }
  const v2 = isV2(data)
  const num = (v: unknown) => (typeof v === 'number' && Number.isSafeInteger(v) && v > 0 ? v : 0)
  const totalFed = num(data.totalFed)
  const book = readIdFlags(data.book, WEAPON_IDS, v2)
  const unlockedRaw = readIdFlags(data.unlocked, WEAPON_IDS, v2)
  const unlocked = WEAPON_IDS.map(
    (_, i) =>
      DEFAULT_UNLOCKED_WEAPONS.includes(i) ||
      unlockedRaw[i] === true ||
      book[i] === true ||
      (i === 6 && totalFed >= 200) ||
      (i === 7 && book.some(Boolean))
  )
  const save = emptySave()
  save.market = readMarket(data.market, !raw)
  save.tipsSeen = num(data.tipsSeen) & 15
  save.coins = num(data.coins)
  save.wins = num(data.wins)
  save.totalFed = totalFed
  save.totalBursts = num(data.totalBursts)
  save.mods = readLevels(data.mods, MOD_IDS, v2)
  save.book = book
  save.unlocked = unlocked
  save.claimed = readIdFlags(data.claimed, MILESTONE_IDS, v2)
  save.clears = readIdFlags(data.clears, DIFF_IDS, v2)
  save.chefs = readIdFlags(data.chefs, CHARACTER_IDS, v2)
  save.bestCoins = num(data.bestCoins)
  save.buffPicked = num(data.buffPicked)
  save.tasteReactions = num(data.tasteReactions)
  save.bans = readBans(data.bans)
  save.stamps = readStamps(data.stamps)
  // 单城老档可能只留下胜场或印章。只补普通通关，不补发印章、胜场和奖励。
  if (save.wins || save.stamps.some(x => x.endsWith('@hangzhou')) || save.clears.some(Boolean)) save.clears[0] = true
  if (isCityUnlocked(save, 'wuhan')) {
    save.wuhanBook = readIdFlags(data.wuhanBook, WEAPON_IDS, v2)
    save.wuhanClears = readIdFlags(data.wuhanClears, DIFF_IDS, v2)
    if (data.cityId === 'wuhan') save.cityId = 'wuhan'
  } else save.stamps = save.stamps.filter(x => !x.endsWith('@wuhan'))
  if (isCityUnlocked(save, 'chengdu')) {
    save.chengduClears = readIdFlags(data.chengduClears, DIFF_IDS, v2)
    save.chengduBook = readIdFlags(data.chengduBook, WEAPON_IDS, v2)
    if (data.cityId === 'chengdu') save.cityId = 'chengdu'
  } else save.stamps = save.stamps.filter(x => !x.endsWith('@chengdu'))
  for (let i = 0; i < WEAPON_COUNT; i++) {
    if (save.wuhanBook[i] || save.chengduBook[i]) save.unlocked[i] = save.unlocked[7] = true
  }
  save.lastPrisms = Array.isArray(data.lastPrisms)
    ? data.lastPrisms.filter((x): x is number => typeof x === 'number' && Number.isSafeInteger(x) && x > 0).slice(0, 6)
    : []
  const chefRaw = data.chef
  if (typeof chefRaw === 'string') {
    const found = CHARACTER_IDS.indexOf(chefRaw as (typeof CHARACTER_IDS)[number])
    save.chef = found >= 0 ? found : 0
  } else if (typeof chefRaw === 'number' && chefRaw > 0) {
    save.chef = Math.min(CHARACTER_IDS.length - 1, chefRaw | 0)
  }
  syncCharacterUnlocks(save)
  if (!canChooseChef(save, save.chef)) save.chef = 0
  return save
}

export function serializeSave(s: Save): string {
  const modMap: Record<string, number> = {}
  for (let i = 0; i < MOD_IDS.length; i++) modMap[MOD_IDS[i]] = Math.max(0, s.mods[i] || 0)
  const book: string[] = []
  const unlocked: string[] = []
  for (let i = 0; i < WEAPON_IDS.length; i++) {
    if (s.book[i]) book.push(WEAPON_IDS[i])
    if (s.unlocked[i]) unlocked.push(WEAPON_IDS[i])
  }
  const claimed: string[] = []
  for (let i = 0; i < MILESTONE_IDS.length; i++) if (s.claimed[i]) claimed.push(MILESTONE_IDS[i])
  const clears: string[] = []
  for (let i = 0; i < DIFF_IDS.length; i++) if (s.clears[i]) clears.push(DIFF_IDS[i])
  const chefs: string[] = []
  for (let i = 0; i < CHARACTER_IDS.length; i++) if (s.chefs[i]) chefs.push(CHARACTER_IDS[i])
  return JSON.stringify({
    version: 2,
    market: s.market, tipsSeen: s.tipsSeen,
    coins: s.coins,
    wins: s.wins,
    totalFed: s.totalFed,
    totalBursts: s.totalBursts,
    bestCoins: s.bestCoins || 0,
    chef: CHARACTER_IDS[s.chef] || CHARACTER_IDS[0],
    mods: modMap,
    book,
    wuhanBook: WEAPON_IDS.filter((_, i) => s.wuhanBook[i]),
    chengduBook: WEAPON_IDS.filter((_, i) => s.chengduBook[i]),
    unlocked,
    claimed,
    cityId: s.cityId,
    clears,
    wuhanClears: DIFF_IDS.filter((_, i) => s.wuhanClears[i]),
    chengduClears: DIFF_IDS.filter((_, i) => s.chengduClears[i]),
    chefs,
    buffPicked: s.buffPicked || 0,
    tasteReactions: s.tasteReactions || 0,
    bans: (s.bans || []).slice(0, 2),
    stamps: s.stamps || [],
    lastPrisms: (s.lastPrisms || []).slice(0, 6),
  })
}

function readBans(raw: unknown): number[] {
  if (!Array.isArray(raw)) return []
  const out: number[] = []
  for (const item of raw) {
    const n = typeof item === 'number' ? item : -1
    const ok = (n >= 0 && n < 16) || (n >= 60 && n < 68)
    if (ok && !out.includes(n)) out.push(n)
    if (out.length >= 2) break
  }
  return out
}

function readStamps(raw: unknown): string[] {
  if (!Array.isArray(raw)) return []
  const out: string[] = []
  for (const item of raw) {
    if (typeof item !== 'string' || !CHARACTER_IDS.some(id => item === id + '@hangzhou' || item === id + '@wuhan' || item === id + '@chengdu')) continue
    if (!out.includes(item)) out.push(item)
  }
  return out
}

export function isWeaponUnlocked(s: Save, i: number): boolean {
  return DEFAULT_UNLOCKED_WEAPONS.includes(i) || s.unlocked[i] === true || s.book[i] === true
}

export function isDifficultyUnlocked(s: Save, diffId: number): boolean {
  return diffId === 0 || (diffId > 0 && diffId < DIFF_IDS.length && cityClears(s)[diffId - 1] === true)
}

export function claimMilestone(s: Save, i: number) {
  const m = MILESTONES[i]
  if (!m || s.claimed[i] || m.progress(s) < m.target) return false
  if (s.market.paid + m.reward > MEDAL_BUDGET) return false
  s.market.paid += m.reward
  s.claimed[i] = true
  s.coins += m.reward
  return true
}

export function modCost(lv: number) {
  return MOD_COSTS[Math.min(MOD_COSTS.length - 1, Math.max(0, lv))]
}

export function buy(s: Save, i: number) {
  const cost = modCost(s.mods[i])
  if (i < 0 || i >= mods.length || s.mods[i] >= MAX_MOD_LEVEL || s.coins < cost) return false
  s.coins -= cost
  s.mods[i]++
  return true
}

export function spentModCoins(s: Save): number {
  let total = 0
  for (let i = 0; i < mods.length; i++) {
    const lv = Math.min(MAX_MOD_LEVEL, Math.max(0, s.mods[i] || 0))
    for (let k = 0; k < lv; k++) total += modCost(k)
  }
  return total
}

export function refundMods(s: Save): number {
  const total = spentModCoins(s)
  if (total <= 0) return 0
  s.coins += total
  for (let i = 0; i < mods.length; i++) s.mods[i] = 0
  return total
}
