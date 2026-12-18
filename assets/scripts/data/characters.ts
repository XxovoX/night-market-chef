import type { Save } from '../core/types'
import type { SynergyId } from './weapons'

export interface CharacterDef {
  id: string
  name: string
  title: string
  unlock: string
  /** 通用面板池。忱宝与万顺的百分比都走这里，方便开局禁秒守卫一次算完。 */
  panel: number
  hpMul: number
  moveAdd: number
  signature: SynergyId | 'none'
  active: string
  passive: string
  blurb: string
  mark: string
}

export const CHARACTERS: CharacterDef[] = [
  {
    id: 'chef_zhang',
    name: '土哥',
    title: '铁锅老炮',
    unlock: '初始开放',
    panel: 0,
    hpMul: 1,
    moveAdd: 0,
    signature: 'street',
    active: '烈火颠勺',
    passive: '完美颠勺后全武器冷却减半，并获得 3 秒猛火攻速',
    blurb: '标准 4 菜 4 料。完美颠勺是他的独家手艺。',
    mark: '土',
  },
  {
    id: 'chef_jiao',
    name: '忱宝',
    title: '山城辣妹',
    unlock: '初始开放',
    panel: 0.1,
    hpMul: 0.85,
    moveAdd: 0.1,
    signature: 'spicy',
    active: '泼油爆燃',
    passive: '每件辣味主菜让锅气 +12%；爆发时移速 +30%，增益多留 3 秒',
    blurb: '耐心 -15%，走位更快。辣味菜会把锅气顶起来。',
    mark: '忱',
  },
  {
    id: 'chef_afu',
    name: '郭帅',
    title: '潮汕茶仙',
    unlock: '累计喂饱 300 名食客',
    panel: 0,
    hpMul: 1,
    moveAdd: -0.08,
    signature: 'fresh',
    active: '高冲茶阵',
    passive: '停步超过 0.7 秒后攻速 +32%，每 1.5 秒获得 2 点护盾（此来源最多 25）',
    blurb: '移速 -8%，范围 +18%，暴伤 +20%，站定出茶阵。',
    mark: '郭',
  },
  {
    id: 'chef_tie',
    name: '万顺',
    title: '东北大勺',
    unlock: '首次通关任意难度',
    panel: 0.15,
    hpMul: 1,
    moveAdd: 0,
    signature: 'street',
    active: '铁板猛冲',
    passive: '每升 1 级主菜 +12% 精兵倍率，超武后可「大师突破」(+15%/级)',
    blurb: '主菜只留 2 格，冷却 -18%，两道硬菜打满重炮。',
    mark: '万',
  },
  {
    id: 'chef_tang',
    name: '翔叔',
    title: '非遗艺人',
    unlock: '点亮任意 2 道招牌套餐',
    panel: 0,
    hpMul: 1,
    moveAdd: 0,
    signature: 'fresh',
    active: '撒糖成兵',
    passive: '糖画小兽与牛肉丸数量 +1；喂饱概率掉麦芽糖回 2 耐心',
    blurb: '拾取 +25%，暴击 -8%，糖兽能替你拦拍客骑手。',
    mark: '翔',
  },
  {
    id: 'chef_cat',
    name: '橘猫老板',
    title: '招财摊主',
    unlock: '单局金币收入达到 350',
    panel: 0,
    hpMul: 0.8,
    moveAdd: 0,
    signature: 'none',
    active: '招财铃铛',
    passive: '每 80 金币，条件投喂 +5%（最多 +50%）；增益掉落率 +18%',
    blurb: '耐心 -20%，局内金币 +25%（仍受 +75% 上限）。铃铛只吸经验与金币。',
    mark: '猫',
  },
]

export const CHARACTER_COUNT = CHARACTERS.length

export function syncCharacterUnlocks(save: Save) {
  if (!save.chefs || save.chefs.length < CHARACTER_COUNT) {
    const prev = save.chefs || []
    save.chefs = Array.from({ length: CHARACTER_COUNT }, (_, i) => prev[i] === true)
  }
  save.chefs[0] = true
  save.chefs[1] = true
  if (save.totalFed >= 300) save.chefs[2] = true
  if (save.wins > 0 || save.clears.some(Boolean)) save.chefs[3] = true
  if (save.book.filter(Boolean).length >= 2) save.chefs[4] = true
  if ((save.bestCoins || 0) >= 350) save.chefs[5] = true
}

export function isCharacterUnlocked(save: Save, index: number): boolean {
  return index >= 0 && index < CHARACTER_COUNT && save.chefs[index] === true
}
