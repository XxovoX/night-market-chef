import { learnedRecipes } from './cityMenu'
import type { Save } from '../core/types'

export interface CharacterDef {
  id: string
  name: string
  title: string
  unlock: string
  /** 通用面板池。忱宝与万顺的百分比都走这里，方便开局禁秒守卫一次算完。 */
  panel: number
  hpMul: number
  moveAdd: number
  preferredDishes: number[]
  preferredSpices: number[]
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
    preferredDishes: [4, 1, 6, 0],
    preferredSpices: [12, 4, 1, 3],
    active: '烈火颠勺',
    passive: '穿过3名食客猛火1.5秒。完美颠勺猛火3秒，全菜剩余冷却减半。',
    blurb: '穿过3人猛火1.5秒，完美颠勺全菜提速',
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
    preferredDishes: [0, 2, 4, 6],
    preferredSpices: [6, 0, 10, 14],
    active: '泼油爆燃',
    passive: '每道辣菜锅气+12%，辣味反应后3秒多算一道，最多+36%。爆发时移速+30%，拾取增益多留3秒。',
    blurb: '耐心少15%，每道辣菜多攒12%锅气',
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
    preferredDishes: [1, 5, 6, 2],
    preferredSpices: [1, 9, 13, 6],
    active: '高冲茶阵',
    passive: '停步0.7秒攻速+28%，每1.5秒得2盾，最多25盾。起步攻速缓降0.6秒，茶阵内至少加14%。',
    blurb: '移速慢8%，停步攻速加28%并生盾',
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
    preferredDishes: [0, 3, 4, 5],
    preferredSpices: [0, 2, 3, 5],
    active: '铁板猛冲',
    passive: '限两菜，冷却减18%。升级本菜投喂+13%，其他菜+6%。大师突破上限4级，只加强本菜。',
    blurb: '限两菜，冷却减18%，可专精突破',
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
    preferredDishes: [7, 3, 2, 4, 6],
    preferredSpices: [11, 1, 14, 13],
    active: '撒糖成兵',
    passive: '颠勺召两只糖兽，随最高主菜成长。糖兽上限+1，弹射、召唤和地面效果延长15%。喂饱有机会回2耐心。',
    blurb: '暴击率减8个百分点，颠勺召两只糖兽',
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
    preferredDishes: [0, 1, 4, 7],
    preferredSpices: [8, 7, 12, 4],
    active: '招财铃铛',
    passive: '每80金币投喂+5%，最多+50%；增益掉率+18%。摇铃清弹幕并连喂回耐，首领战掉铃铛能量点可捡爆破。',
    blurb: '耐心少20%，每80金币投喂加5%',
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
  if (learnedRecipes(save) >= 2) save.chefs[4] = true
  if ((save.bestCoins || 0) >= 350) save.chefs[5] = true
}

export function isCharacterUnlocked(save: Save, index: number): boolean {
  return index >= 0 && index < CHARACTER_COUNT && (save.chefs[index] === true || (index === 3 && save.market.trials > 0))
}
