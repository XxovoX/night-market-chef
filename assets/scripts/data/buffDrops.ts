export const LOOT_XP = 0
export const LOOT_COIN = 1
export const LOOT_CHEST = 2
export const LOOT_MAGNET = 3
export const LOOT_BUFF = 5

export const GROUND_BUFF_CAP = 2
export const BUFF_PICKUP_RATIO = 0.45
export const BARREL_BUFF_CHANCE = 0.4
export const RIDER_BARREL_BUFF_COUNT = 1
export const ELITE_BUFF_CHANCE = 0.65
export const PRD_BASE = 0.003
export const PRD_STEP = 0.0008
export const BUFF_ARROW_SEC = 2

export interface BuffDrop {
  id: string
  index: number
  name: string
  weight: number
  /** 秒。0 表示纯瞬时效果，重复拾取不叠层。 */
  duration: number
  magnetic: false
}

export const BUFF_DROPS: BuffDrop[] = [
  { id: 'buff_chili_oil', index: 0, name: '猛火红油罐', weight: 30, duration: 10, magnetic: false },
  { id: 'buff_plum_juice', index: 1, name: '冰镇酸梅汤', weight: 25, duration: 3, magnetic: false },
  { id: 'buff_wok_ember', index: 2, name: '旺火炭火球', weight: 20, duration: 0, magnetic: false },
  { id: 'buff_spice_pack', index: 3, name: '秘制爆香包', weight: 15, duration: 9, magnetic: false },
  { id: 'buff_iron_lid', index: 4, name: '铁锅金钟盖', weight: 10, duration: 8, magnetic: false },
]

export const BUFF_BY_ID: Record<string, BuffDrop> = {}
for (const buff of BUFF_DROPS) BUFF_BY_ID[buff.id] = buff

export function rollBuffId(unit: number): string {
  let cursor = unit * 100
  for (const buff of BUFF_DROPS) {
    cursor -= buff.weight
    if (cursor < 0) return buff.id
  }
  return BUFF_DROPS[BUFF_DROPS.length - 1].id
}

/** 猛火红油罐时长：基础 10 秒，火锅起手 +2.5 秒，加辣不手软 +4 秒。 */
export function chiliOilDuration(hotpotStarter: boolean, spicyHex: boolean): number {
  return 10 + (hotpotStarter ? 2.5 : 0) + (spicyHex ? 4 : 0)
}
