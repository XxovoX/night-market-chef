import { learnedRecipes, cityMenu } from './cityMenu'
import { CHARACTER_IDS } from './ids'
import { ADV_SPICE_BASE } from './recipes'
import { CHARACTERS } from './characters'
import { advancedSpices, spices } from './passives'
import { CURRENT_CITY } from './chapters'
import { DEFAULT_UNLOCKED_WEAPONS, dishes } from './weapons'
import type { Save } from '../core/types'

export function weaponOpen(save: Save, index: number): boolean {
  return DEFAULT_UNLOCKED_WEAPONS.includes(index) || save.unlocked[index] === true || save.book[index] === true
}

export function prepBansOpen(save: Save): boolean {
  return save.wins > 0 || save.clears.some(Boolean)
}

export function gambleHexesOpen(save: Save): boolean {
  return (save.totalFed || 0) >= 30 || prepBansOpen(save)
}

/** 8 张机制海克斯：第一次味觉反应后进池。老存档用通关或喂饱人数补发。 */
export function mechanismHexesOpen(save: Save, runReactions = 0): boolean {
  return (save.tasteReactions || 0) + runReactions >= 1 || save.wins > 0 || (save.totalFed || 0) >= 100
}

export function isAdvancedSpiceUnlocked(save: Save, index: number, runBuff = 0, runReactions = 0): boolean {
  if (index === 0) return weaponOpen(save, 2)
  if (index === 1) return weaponOpen(save, 5)
  if (index === 2) return (save.tasteReactions || 0) + runReactions >= 15
  if (index === 3) return weaponOpen(save, 3)
  if (index === 4) return (save.buffPicked || 0) + runBuff >= 5
  if (index === 5) return learnedRecipes(save) >= 2
  if (index === 6) return weaponOpen(save, 6)
  if (index === 7) return (save.bestCoins || 0) >= 350 || save.chefs?.[5] === true
  return false
}

export function stampId(chef: number, city = CURRENT_CITY.id): string {
  return `${CHARACTER_IDS[chef] || CHARACTER_IDS[0]}@${city}`
}

const LABELS: Record<string, string> = {
  'weapon:2': dishes[2],
  'weapon:3': dishes[3],
  'weapon:5': dishes[5],
  'weapon:6': dishes[6],
  'weapon:7': dishes[7],
  'spice:0': advancedSpices[0],
  'spice:1': advancedSpices[1],
  'spice:2': advancedSpices[2],
  'spice:3': advancedSpices[3],
  'spice:4': advancedSpices[4],
  'spice:5': advancedSpices[5],
  'spice:6': advancedSpices[6],
  'spice:7': advancedSpices[7],
  'chef:2': CHARACTERS[2].name,
  'chef:3': CHARACTERS[3].name,
  'chef:4': CHARACTERS[4].name,
  'chef:5': CHARACTERS[5].name,
  ban: '备菜台禁选',
  gamble: '赌狗绝活',
}

export function unlockKeys(save: Save): string[] {
  const keys: string[] = []
  for (let i = 0; i < dishes.length; i++) if (weaponOpen(save, i)) keys.push(`weapon:${i}`)
  for (let i = 0; i < advancedSpices.length; i++) if (isAdvancedSpiceUnlocked(save, i)) keys.push(`spice:${i}`)
  for (let i = 0; i < CHARACTERS.length; i++) if (save.chefs?.[i]) keys.push(`chef:${i}`)
  for (const stamp of save.stamps || []) keys.push(`stamp:${stamp}`)
  if (save.clears.some(Boolean)) keys.push('city:wuhan')
  if (save.wuhanClears.some(Boolean)) keys.push('city:chengdu')
  if (prepBansOpen(save)) keys.push('ban')
  if (gambleHexesOpen(save)) keys.push('gamble')
  return keys
}

function progressLine(save: Save): string {
  const goals: { label: string; cur: number; max: number; done: boolean }[] = [
    { label: '快手铁板油', cur: save.buffPicked || 0, max: 5, done: isAdvancedSpiceUnlocked(save, 4) },
    { label: '爆香麻椒油', cur: save.tasteReactions || 0, max: 15, done: isAdvancedSpiceUnlocked(save, 2) },
    { label: '臭豆腐螺蛳粉', cur: save.totalFed || 0, max: 200, done: weaponOpen(save, 6) },
    { label: '郭帅', cur: save.totalFed || 0, max: 300, done: save.chefs?.[2] === true },
    { label: '糖画转盘', cur: learnedRecipes(save), max: 1, done: weaponOpen(save, 7) },
    { label: '翔叔', cur: learnedRecipes(save), max: 2, done: save.chefs?.[4] === true },
    { label: '橘猫老板', cur: save.bestCoins || 0, max: 350, done: save.chefs?.[5] === true },
    { label: '万顺', cur: prepBansOpen(save) ? 1 : 0, max: 1, done: save.chefs?.[3] === true },
  ]
  let best: { label: string; cur: number; max: number } | undefined
  let bestRatio = -1
  for (const goal of goals) {
    if (goal.done) continue
    const ratio = goal.max > 0 ? Math.min(1, goal.cur / goal.max) : 0
    if (ratio > bestRatio) {
      bestRatio = ratio
      best = goal
    }
  }
  if (best && bestRatio > 0) return `下局进度 · ${best.label}（${Math.min(best.cur, best.max)}/${best.max}）`
  if (!weaponOpen(save, 2)) return '下局目标 · 单局锅气爆发 2 次解锁' + cityMenu(save).dishes[2]
  if (!weaponOpen(save, 5)) return '下局目标 · 单局喂饱 1 只大胃王解锁' + cityMenu(save).dishes[5]
  if (!weaponOpen(save, 3)) return '下局目标 · 单局 30 连喂解锁' + cityMenu(save).dishes[3]
  if (!isAdvancedSpiceUnlocked(save, 4)) return '下局目标 · 累计拾取 5 个增益解锁快手铁板油'
  if (save.cityId === 'chengdu') return '换位摊主来盖成都章'
  return save.cityId === 'wuhan' ? '换位摊主来盖武汉章' : '六位摊主菜单齐了 · 换人再盖一枚西湖章'
}

/** 小票底部只留一行：刚解锁的摊主、印章、主菜，否则是最接近的进度。 */
export function nextRunHook(save: Save, fresh: string[]): string {
  const chef = fresh.find((key) => key.startsWith('chef:') && LABELS[key])
  if (fresh.includes('city:chengdu')) return '成都站已解锁 · 点首页站牌换城'
  if (fresh.includes('city:wuhan')) return chef ? `已解锁武汉站和${LABELS[chef]}` : '武汉站已解锁 · 点首页站牌换城'
  if (chef) return `刚解锁摊主：${LABELS[chef]}`
  const stamp = fresh.find((key) => key.startsWith('stamp:'))
  if (stamp) {
    const chefId = stamp.slice('stamp:'.length).split('@')[0]
    const found = CHARACTERS.find((c) => c.id === chefId)
    return `${found?.name || '摊主'} · ${stamp.endsWith('@chengdu') ? '成都' : stamp.endsWith('@wuhan') ? '武汉' : '西湖'}已真香`
  }
  const item = fresh.find((key) => LABELS[key])
  if (item) return `刚解锁：${item.startsWith('weapon:') ? cityMenu(save).dishes[Number(item.slice(7))] : LABELS[item]}`
  return progressLine(save)
}

export function banChoiceLabel(id: number): string {
  if (id >= 0 && id < dishes.length) return dishes[id]
  if (id >= 8 && id < 16) return spices[id - 8] || '调料'
  if (id >= ADV_SPICE_BASE && id < ADV_SPICE_BASE + advancedSpices.length) return advancedSpices[id - ADV_SPICE_BASE]
  return '禁选'
}
