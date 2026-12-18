import type { SynergyId, TasteId } from './weapons'

export type HexTier = 'silver' | 'gold' | 'prism'
export type HexCategory = 'form' | 'mech' | 'action' | 'econ' | 'curse'

export interface IHexAugment {
  id: number
  tier: HexTier
  category: HexCategory
  name: string
  desc: string
  /** 需要对应羁绊里至少一件主菜在场，否则不进池。 */
  requireTag?: SynergyId
  /** 需要对应口味的主菜在场。街头绝活没有独立口味，用 requireTag。 */
  requireTaste?: TasteId
  /** 需要装备指定主菜下标才进池，避免发到完全白板的单菜形态卡。 */
  requireWeapon?: number
  /** 需要先触发过味觉反应才进池。 */
  requireReaction?: boolean
  /** 首通后才进池的高风险赌狗。 */
  gamble?: boolean
}

export const HEX_AUGMENTS: IHexAugment[] = [
  { id: 27, tier: 'silver', category: 'action', name: '轻便小推车', desc: '移速 +15% · 拾取范围 +25%' },
  { id: 28, tier: 'silver', category: 'econ', name: '加量不加价', desc: '全菜投喂 +18%' },
  { id: 29, tier: 'silver', category: 'econ', name: '备用酸梅汤', desc: '耐心上限 +25 · 回复 40 耐心' },
  { id: 30, tier: 'silver', category: 'mech', name: '旺火煤气罐', desc: '锅气 +35% · 全攻速 +10%' },
  { id: 31, tier: 'gold', category: 'action', name: '铁板重击', desc: '暴击率 +20% · 暴击重击击退' },
  { id: 32, tier: 'gold', category: 'econ', name: '老顾客回头', desc: '每喂饱 25 人 · 爆 10 金币红包' },
  { id: 33, tier: 'gold', category: 'mech', name: '加辣不手软', desc: '辣味投喂 +30% · 红油罐延长 4 秒', requireTag: 'spicy' },
  { id: 34, tier: 'gold', category: 'econ', name: '招财猫巡街', desc: '每 15 秒全屏吸物 · 经验金币 +20%' },
  { id: 35, tier: 'prism', category: 'form', name: '吃饱二次爆香', desc: '食客吃饱原地 · 炸香投喂周围' },
  { id: 36, tier: 'prism', category: 'form', name: '飞签一分二', desc: '暴击或喂饱 · 分裂 2 根追踪签' },
  { id: 37, tier: 'prism', category: 'form', name: '全街辣味传染', desc: '食客吃辣几率 · 喷火乱撞周围', requireTag: 'spicy' },
  { id: 38, tier: 'prism', category: 'mech', name: '锅气永动机', desc: '锅气获取翻倍 · 爆发落金币雨' },
  { id: 39, tier: 'silver', category: 'action', name: '铁锅热得快', desc: '主动技冷却 -25% · 气浪范围 +30%' },
  { id: 40, tier: 'prism', category: 'curse', name: '双灶并炒', desc: '全菜冷却 -20% · 耐心上限 -20%', gamble: true },
  { id: 70, tier: 'silver', category: 'form', name: '串签回旋', desc: '烤串命中有几率 · 折返一根签', requireWeapon: 0 },
  { id: 71, tier: 'silver', category: 'form', name: '笼盖回温', desc: '蒸笼命中 · 附带短暂减速', requireWeapon: 1 },
  { id: 72, tier: 'gold', category: 'form', name: '冷面回油', desc: '烤冷面命中几率 · 留红油灼烧', requireWeapon: 4 },
  { id: 73, tier: 'gold', category: 'form', name: '火锅沸腾', desc: '火锅落点范围 +20%', requireWeapon: 2 },
  { id: 74, tier: 'prism', category: 'form', name: '茶烟锁喉', desc: '工夫茶命中 · 至少减速 1.2 秒', requireWeapon: 5 },
  { id: 75, tier: 'prism', category: 'form', name: '糖路封街', desc: '糖浆路径上的 · 减速翻倍延长', requireWeapon: 7 },
  { id: 76, tier: 'silver', category: 'mech', name: '反应扩音', desc: '反应范围 +25% · 冷却 1.2 秒', requireReaction: true },
  { id: 77, tier: 'silver', category: 'mech', name: '余味留存', desc: '反应减速和易伤 · 多留 0.5 秒', requireReaction: true },
  { id: 78, tier: 'gold', category: 'mech', name: '焦糖助燃', desc: '喷火乱窜的 · 撞飞距离更远', requireReaction: true },
  { id: 79, tier: 'gold', category: 'mech', name: '解腻添金', desc: '爽口解腻掉落 · 金币翻倍', requireReaction: true },
  { id: 80, tier: 'prism', category: 'mech', name: '重口加深', desc: '重口核爆范围更大 · 易伤 +35%', requireReaction: true },
  { id: 81, tier: 'silver', category: 'action', name: '见缝插针', desc: '完美闪避判定 · 容错范围更宽' },
  { id: 82, tier: 'gold', category: 'action', name: '滑步带火', desc: '主动技路径 · 留下一段红油火带' },
  { id: 83, tier: 'gold', category: 'curse', name: '空锅赌徒', desc: '全菜投喂 +40% · 每 8 秒扣 6 耐心', gamble: true },
  { id: 84, tier: 'prism', category: 'curse', name: '一掷千金', desc: '局内金币 +40% · 经验 -20%', gamble: true },
  { id: 85, tier: 'gold', category: 'curse', name: '背水一战', desc: '耐心<40%投喂 +35% · >80% -10%', gamble: true },
]

export const HEX_NAMES = HEX_AUGMENTS.map((h) => h.name)
export const HEX_DESCS = HEX_AUGMENTS.map((h) => h.desc)

export const HEX_INDEX: Record<number, number> = {}
for (let i = 0; i < HEX_AUGMENTS.length; i++) HEX_INDEX[HEX_AUGMENTS[i].id] = i

const HEX_TIER_CUTS: Record<number, [number, number]> = {
  2: [0.82, 0.15],
  5: [0.55, 0.37],
  8: [0.28, 0.54],
}

/** 整轮同阶。roll 取 [0,1)。 */
export function rollHexTier(level: number, roll: number): HexTier {
  const cuts = HEX_TIER_CUTS[level] || HEX_TIER_CUTS[8]
  if (roll < cuts[0]) return 'silver'
  if (roll < cuts[0] + cuts[1]) return 'gold'
  return 'prism'
}

/** 重随 5% 升一阶，每轮最多一次。棱彩不再升。 */
export function promoteHexTier(tier: HexTier, roll: number, already: boolean): HexTier {
  if (already || tier === 'prism' || roll >= 0.05) return tier
  return tier === 'silver' ? 'gold' : 'prism'
}

export interface HexOfferContext {
  exclude: number[]
  owned: boolean[]
  tags: ReadonlySet<string>
  tastes: ReadonlySet<string>
  weapons?: ReadonlyArray<number>
  mechOpen: boolean
  gambleOpen: boolean
}

export function eligibleHexes(ctx: HexOfferContext, tier?: HexTier): IHexAugment[] {
  const out: IHexAugment[] = []
  for (let i = 0; i < HEX_AUGMENTS.length; i++) {
    const h = HEX_AUGMENTS[i]
    if (tier && h.tier !== tier) continue
    if (ctx.owned[i]) continue
    if (ctx.exclude.includes(h.id)) continue
    if (h.gamble && !ctx.gambleOpen) continue
    if (h.requireReaction && !ctx.mechOpen) continue
    if (h.requireTag && !ctx.tags.has(h.requireTag)) continue
    if (h.requireTaste && !ctx.tastes.has(h.requireTaste)) continue
    if (h.requireWeapon !== undefined && (!ctx.weapons || (ctx.weapons[h.requireWeapon] || 0) <= 0)) continue
    out.push(h)
  }
  return out
}

const FALLBACK_ORDER: Record<HexTier, HexTier[]> = {
  silver: ['silver', 'gold', 'prism'],
  gold: ['gold', 'silver', 'prism'],
  prism: ['prism', 'gold', 'silver'],
}

/** 先抽目标品阶，池子不够再向下补，保证专场仍是三张海克斯。 */
export function assembleHexOffer(ctx: HexOfferContext, tier: HexTier, nextInt: (n: number) => number): number[] {
  const out: number[] = []
  for (const step of FALLBACK_ORDER[tier]) {
    const pool = eligibleHexes(ctx, step).map((h) => h.id).filter((id) => !out.includes(id))
    while (out.length < 3 && pool.length) {
      out.push(pool.splice(nextInt(pool.length), 1)[0])
    }
    if (out.length >= 3) break
  }
  return out
}
