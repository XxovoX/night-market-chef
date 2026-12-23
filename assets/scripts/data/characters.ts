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
    blurb: '穿过人群加速出菜，完美颠勺更猛。',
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
    blurb: '耐心少15%，辣菜混搭也能连爆。',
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
    passive: '停步0.7秒攻速+32%，每1.5秒得2盾，最多25盾。起步后攻速缓降1秒，茶阵内至少加16%。',
    blurb: '移速慢8%，停步生盾，茶阵内走打。',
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
    passive: '限两菜，冷却减18%，单菜再减10%。升级本菜投喂+18%，其他菜+6%。大师突破只加强本菜。',
    blurb: '专练一道快出菜，也能双菜互补。',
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
    blurb: '暴击少8%，召糖兽，留火锅拦人。',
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
    passive: '每80金币投喂+5%，最多+50%。增益掉落率+18%。摇铃吸经验和金币，2.4秒内亲手捡增益震退食客。',
    blurb: '耐心少20%，摇铃捡增益炸开人群。',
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
