import { pairReaction } from './reactions'
import type { SynergyId, TasteId } from './weapons'

export type HexTier = 'silver' | 'gold' | 'prism'
export type HexCategory = 'form' | 'mech' | 'action' | 'shield' | 'curse'
export type HexAxis = 'crit' | 'heat' | 'shield' | 'reaction' | 'dash' | 'form' | 'gamble'

export interface IHexAugment {
  id: number
  tier: HexTier
  category: HexCategory
  axis: HexAxis
  name: string
  desc: string
  /** 需要对应羁绊里至少一件主菜在场，否则不进池。 */
  requireTag?: SynergyId
  /** 需要对应口味的主菜在场。 */
  requireTaste?: TasteId
  /** 需要至少 2 种口味在场或已触发味觉反应才进池，避免单菜白板。 */
  requireReaction?: boolean
  /** 第 2 局起开放的高风险博弈卡。 */
  gamble?: boolean
}

export const SWEET_SHIELD = { interval: 12, floor: 8, bonus: 18 }
export const EMPTY_POT = { interval: 10, cost: 2, bonus: 55 }

/**
 * 41 张纯局内构筑海克斯（14 白银 / 14 黄金 / 13 棱彩）：
 * - 零单武器死锁（全部按通用手感或武器大类/流派轴生效）
 * - 零金币与局外成长干预（纯粹服务单局构筑与爽感）
 * - 棱彩张张改写规则，彻底清退伪棱彩
 */
export const HEX_AUGMENTS: IHexAugment[] = [
  // ===== 白银巧手（14 张）：基础润滑、手感补强、安全兜底 =====
  { id: 27, tier: 'silver', category: 'action', axis: 'dash', name: '轻便小推车', desc: '移速 +15% · 拾取范围 +25%' },
  { id: 28, tier: 'silver', category: 'form', axis: 'form', name: '加量不加价', desc: '全菜投喂 +12%' },
  { id: 29, tier: 'silver', category: 'shield', axis: 'shield', name: '备用酸梅汤', desc: '耐心上限 +25 · 恢复 40 耐心' },
  { id: 30, tier: 'silver', category: 'mech', axis: 'heat', name: '旺火煤气罐', desc: '锅气 +35% · 全攻速 +8%' },
  { id: 39, tier: 'silver', category: 'action', axis: 'dash', name: '铁锅热得快', desc: '主动冷却 -25% · 气浪范围 +30%' },
  { id: 70, tier: 'silver', category: 'form', axis: 'form', name: '利落透穿', desc: '投射穿透 +1 · 弹速 +15%' },
  { id: 71, tier: 'silver', category: 'shield', axis: 'shield', name: '寒气锁鲜', desc: '范围环绕主菜 · 命中减速 1 秒' },
  { id: 76, tier: 'silver', category: 'mech', axis: 'reaction', name: '反应扩音', desc: '反应范围 +30% · 冷却降至 1.1s', requireReaction: true },
  { id: 77, tier: 'silver', category: 'mech', axis: 'reaction', name: '余味留存', desc: '减速易伤时长 · 延长 40%' },
  { id: 81, tier: 'silver', category: 'action', axis: 'dash', name: '见缝插针', desc: '完美闪避放宽 · 闪避回 6 耐心' },
  { id: 94, tier: 'silver', category: 'form', axis: 'form', name: '宽口大炒勺', desc: '全菜范围 +15%' },
  { id: 95, tier: 'silver', category: 'mech', axis: 'form', name: '快手切配', desc: '经验获取 +18% · 升级回 8 耐心' },
  { id: 96, tier: 'silver', category: 'form', axis: 'crit', name: '现磨胡椒粉', desc: '暴击率 +10% · 暴击伤害 +15%' },
  { id: 97, tier: 'silver', category: 'shield', axis: 'shield', name: '保鲜冰袋', desc: '增益时长 +20% · 拾取回 5 护盾' },

  // ===== 黄金拿手（14 张）：5 大流派引擎 + 高风险博弈 =====
  { id: 31, tier: 'gold', category: 'action', axis: 'crit', name: '铁板重击', desc: '暴击率 +18% · 暴击轻推小怪' },
  { id: 32, tier: 'gold', category: 'form', axis: 'crit', name: '连喂上头', desc: '每25连喂 +6% · 最高 +30%' },
  { id: 75, tier: 'gold', category: 'form', axis: 'crit', name: '暴击火星链', desc: '暴击溅射 2 人 · 65% 火星伤' },
  { id: 33, tier: 'gold', category: 'mech', axis: 'heat', name: '加辣不手软', desc: '辣味投喂 +30% · 红油罐延 4 秒', requireTaste: 'spicy' },
  { id: 72, tier: 'gold', category: 'mech', axis: 'heat', name: '余温焦香', desc: '爆发投喂 +30% · 爆发范围 +20%' },
  { id: 73, tier: 'gold', category: 'form', axis: 'heat', name: '滚油烈焰', desc: '范围主菜 +25% · 投喂 +15%' },
  { id: 79, tier: 'gold', category: 'shield', axis: 'shield', name: '鲜甜护体', desc: `每${SWEET_SHIELD.interval}秒补至${SWEET_SHIELD.floor}盾 · 有盾投喂 +${SWEET_SHIELD.bonus}%` },
  { id: 74, tier: 'gold', category: 'shield', axis: 'shield', name: '冰镇破防', desc: '减速目标 +28% · 易伤再 +10%' },
  { id: 78, tier: 'gold', category: 'mech', axis: 'reaction', name: '焦糖助燃', desc: '反应伤害 +45% · 喷火撞飞更远', requireReaction: true },
  { id: 80, tier: 'gold', category: 'mech', axis: 'reaction', name: '重口加深', desc: '核爆范围加大 · 易伤升至 35%', requireReaction: true },
  { id: 82, tier: 'gold', category: 'action', axis: 'dash', name: '滑步带火', desc: '主动留红油带 · 落地攻速 +30%' },
  { id: 34, tier: 'gold', category: 'action', axis: 'dash', name: '旋风吸摊', desc: '每15秒全屏吸 · 吸后攻速 +25%' },
  { id: 83, tier: 'gold', category: 'curse', axis: 'gamble', name: '空锅赌徒', desc: `全菜投喂 +${EMPTY_POT.bonus}% · 每${EMPTY_POT.interval}秒扣${EMPTY_POT.cost}耐心`, gamble: true },
  { id: 85, tier: 'gold', category: 'curse', axis: 'gamble', name: '背水一战', desc: '低耐投喂 +35% · 满状态 -10%', gamble: true },

  // ===== 棱彩绝活（13 张）：彻底改写规则的奇观卡 =====
  { id: 35, tier: 'prism', category: 'form', axis: 'form', name: '吃饱二次爆香', desc: '吃饱原地炸香 · 首领积伤也爆' },
  { id: 36, tier: 'prism', category: 'form', axis: 'crit', name: '飞签一分二', desc: '暴击或喂饱 · 分裂 2 追踪签' },
  { id: 37, tier: 'prism', category: 'mech', axis: 'heat', name: '全街辣味传染', desc: '小怪喷火乱撞 · 首领叠辣爆燃', requireTaste: 'spicy' },
  { id: 38, tier: 'prism', category: 'mech', axis: 'heat', name: '锅气永动机', desc: '锅气获取翻倍 · 爆发放烈焰波' },
  { id: 40, tier: 'prism', category: 'curse', axis: 'gamble', name: '双灶并炒', desc: '全菜冷却 -25% · 耐心上限 -20%', gamble: true },
  { id: 84, tier: 'prism', category: 'curse', axis: 'gamble', name: '夜市爆满狂潮', desc: '人潮加速涌来 · 每10连喂爆破', gamble: true },
  { id: 98, tier: 'prism', category: 'form', axis: 'form', name: '多加一口灶', desc: '主菜槽位 +1 · 送Lv.2新主菜' },
  { id: 99, tier: 'prism', category: 'form', axis: 'form', name: '秘方全开', desc: 'Lv.3+ 主菜 · 双秘方共存' },
  { id: 100, tier: 'prism', category: 'form', axis: 'form', name: '满汉全席', desc: 'Lv.4 即可进化 · 每超武 +10%' },
  { id: 101, tier: 'prism', category: 'form', axis: 'form', name: '食神分身', desc: '常驻学徒分身 · 半威放主力菜' },
  { id: 102, tier: 'prism', category: 'action', axis: 'dash', name: '猛火颠锅大师', desc: '主动冷却 -40% · 颠勺齐射主菜' },
  { id: 103, tier: 'prism', category: 'mech', axis: 'reaction', name: '百味炼丹炉', desc: '任意两把主菜 · 触发随机反应' },
  { id: 104, tier: 'prism', category: 'shield', axis: 'shield', name: '空投补给专线', desc: '16秒空投增益 · 拾取全延 3 秒' },
]

export const HEX_NAMES = HEX_AUGMENTS.map((h) => h.name)
export const HEX_DESCS = HEX_AUGMENTS.map((h) => h.desc)

export const HEX_INDEX: Record<number, number> = {}
for (let i = 0; i < HEX_AUGMENTS.length; i++) HEX_INDEX[HEX_AUGMENTS[i].id] = i

/** 海克斯专场等级窗口：对应 5 分钟对局的开局定调（0:30）/ 中期引擎（2:00）/ 后期压轴（3:15）三幕 */
export const HEX_ROUND_LEVELS = [2, 7, 12] as const

/**
 * 稀缺金铲铲式概率曲线（整局约 32% 概率见到至少一轮棱彩，保持棱彩的稀缺惊喜感）：
 * - Lv.2：76% 白银 / 20% 黄金 / 4% 棱彩
 * - Lv.7：38% 白银 / 52% 黄金 / 10% 棱彩
 * - Lv.12：0% 白银 / 78% 黄金 / 22% 棱彩（后期保底黄金，且留足时间围绕棱彩成型）
 */
const HEX_TIER_CUTS: Record<number, [number, number]> = {
  2: [0.76, 0.2],
  7: [0.38, 0.52],
  12: [0, 0.78],
}

/** 整轮同阶。roll 取 [0,1)。 */
export function rollHexTier(level: number, roll: number): HexTier {
  const cuts = HEX_TIER_CUTS[level] || HEX_TIER_CUTS[12]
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
  passives?: ReadonlyArray<number>
  characterId?: number
  canSlow?: boolean
  canCrit?: boolean
  alchemy?: boolean
  mechOpen: boolean
  gambleOpen: boolean
  /** 本局已经发过但未选的海克斯 id，用于降权减少复读 */
  seenInRun?: ReadonlySet<number>
  /** 上一局选过的棱彩 id，跨局微降权鼓励换套路 */
  lastPrisms?: ReadonlyArray<number>
}

export function eligibleHexes(ctx: HexOfferContext, tier?: HexTier): IHexAugment[] {
  const out: IHexAugment[] = []
  const multiTaste = ctx.tastes.size >= 2
  for (let i = 0; i < HEX_AUGMENTS.length; i++) {
    const h = HEX_AUGMENTS[i]
    if (tier && h.tier !== tier) continue
    if (ctx.owned[i]) continue
    if (ctx.exclude.includes(h.id)) continue
    if (h.gamble && !ctx.gambleOpen) continue
    if (h.requireReaction && !ctx.mechOpen && !multiTaste) continue
    if (h.requireTag && !ctx.tags.has(h.requireTag)) continue
    if (h.requireTaste && !ctx.tastes.has(h.requireTaste)) continue
    out.push(h)
  }
  return out
}

/** 评估一张海克斯与当前阵容的契合度，供结构化三槽出牌与卡面「契合」提示共用。 */
export function hexAffinity(h: IHexAugment, ctx: Pick<HexOfferContext, 'tags' | 'tastes' | 'weapons' | 'passives' | 'characterId' | 'canSlow' | 'canCrit' | 'alchemy'>): number {
  let score = 0
  const w = ctx.weapons || []
  const p = ctx.passives || []
  const eqCount = w.filter((lv) => lv > 0).length
  const hasProj = (w[0] || 0) > 0 || (w[3] || 0) > 0 || (w[4] || 0) > 0
  const hasArea = (w[1] || 0) > 0 || (w[2] || 0) > 0 || (w[6] || 0) > 0 || (w[7] || 0) > 0
  if ((h.id === 71 || h.id === 73) && !hasArea) return 0
  if (h.id === 70 && !hasProj) return 0
  if ((h.id === 33 || h.id === 37) && !ctx.tastes.has('spicy')) return 0
  if (h.id === 75 && !ctx.canCrit) return 0
  if (h.id === 103) return eqCount >= 2 ? 3 : 0
  if (h.id === 74 || h.id === 77 || h.requireReaction) {
    const tastes = [...ctx.tastes]
    const random = ctx.alchemy && eqCount >= 2
    const nuke = random || (ctx.tastes.has('spicy') && ctx.tastes.has('stinky'))
    const steam = ctx.tastes.has('fresh') && ctx.tastes.has('spicy')
    if (h.id === 80) return nuke ? 3 : 0
    if (h.id === 74 || h.id === 77) return ctx.canSlow || w[6] || nuke || steam ? 3 : 0
    if (!random && !tastes.some(a => tastes.some(b => {
      const reaction = pairReaction(a, b)
      return reaction && reaction !== 'relief'
    }))) return 0
  }
  if (h.axis === 'heat' && (ctx.tags.has('spicy') || ctx.characterId === 1 || (p[6] || 0) > 0)) score += 3
  if (h.axis === 'shield' && (ctx.tags.has('fresh') || ctx.characterId === 2 || (p[9] || 0) > 0 || (p[8] || 0) > 0)) score += 3
  if (h.axis === 'crit' && ((p[3] || 0) > 0 || (p[5] || 0) > 0 || ctx.tags.has('street'))) score += 3
  if (h.axis === 'reaction' && (ctx.tastes.size >= 2 || (p[10] || 0) > 0 || (p[13] || 0) > 0)) score += 3
  if (h.axis === 'dash' && (ctx.characterId === 0 || ctx.characterId === 3 || (p[4] || 0) > 0 || (p[12] || 0) > 0)) score += 3
  if (h.id === 70 && hasProj) score += 2
  if (h.id === 71 && hasArea) score += 2
  if (h.id === 73 && hasArea) score += 2
  if (h.id === 98 && (ctx.characterId === 3 || eqCount >= 2)) score += 3
  if (h.id === 99 && w.some((lv) => lv >= 2)) score += 3
  if (h.id === 100 && w.some((lv) => lv >= 3)) score += 3
  if (h.id === 101 && w.some(lv => lv >= 3)) score += 3
  if (h.id === 35 && (hasArea || hasProj)) score += 2
  if (h.id === 104 && ((p[8] || 0) > 0 || ctx.characterId === 5)) score += 3
  return score
}

const FALLBACK_ORDER: Record<HexTier, HexTier[]> = {
  silver: ['silver', 'gold', 'prism'],
  gold: ['gold', 'silver', 'prism'],
  prism: ['prism', 'gold', 'silver'],
}

function pickWeighted(
  candidates: IHexAugment[],
  ctx: HexOfferContext,
  nextInt: (n: number) => number,
  preferFit: boolean
): IHexAugment | undefined {
  if (!candidates.length) return undefined
  const weights: number[] = []
  let total = 0
  for (const h of candidates) {
    let w = preferFit ? 10 + hexAffinity(h, ctx) * 8 : 10
    if (ctx.seenInRun?.has(h.id)) w *= 0.35
    if (h.tier === 'prism' && ctx.lastPrisms?.includes(h.id)) w *= 0.35
    const iw = Math.max(1, Math.round(w))
    weights.push(iw)
    total += iw
  }
  let roll = nextInt(total)
  for (let i = 0; i < candidates.length; i++) {
    roll -= weights[i]
    if (roll < 0) return candidates[i]
  }
  return candidates[candidates.length - 1]
}

// 宝箱只展示一张，独立从同阶卡池抽取，避免未展示的候选被记为玩家放弃。
export function chestHex(ctx: HexOfferContext, tier: HexTier, nextInt: (n: number) => number) {
  for (const step of FALLBACK_ORDER[tier]) {
    const picked = pickWeighted(eligibleHexes(ctx, step), ctx, nextInt, false)
    if (picked) return picked.id
  }
}

/**
 * 三槽结构化发牌（参考云顶之弈 / 哈迪斯，避免三张同质化比白值）：
 * - 槽 1：当前阵容高契合流派卡
 * - 槽 2：与槽 1 不同轴的转折 / 机制引擎卡
 * - 槽 3：第三轴通用或高风险博弈卡
 * 同时叠加本局未选降权与跨局棱彩反连抽权重。
 */
export function assembleHexOffer(ctx: HexOfferContext, tier: HexTier, nextInt: (n: number) => number): number[] {
  const out: IHexAugment[] = []
  const pickFrom = (pool: IHexAugment[], preferFit: boolean) => {
    const picked = pickWeighted(pool, ctx, nextInt, preferFit)
    if (picked) out.push(picked)
  }

  for (const step of FALLBACK_ORDER[tier]) {
    const base = eligibleHexes(ctx, step).filter((h) => !out.some((x) => x.id === h.id))
    if (!base.length) continue

    if (out.length === 0) {
      const highFit = base.filter((h) => hexAffinity(h, ctx) >= 2)
      pickFrom(highFit.length ? highFit : base, true)
    }
    if (out.length === 1) {
      const usedAxis = out[0].axis
      const pivot = base.filter((h) => h.id !== out[0].id && h.axis !== usedAxis && !h.gamble)
      const rest = base.filter((h) => h.id !== out[0].id && h.axis !== usedAxis)
      pickFrom(pivot.length ? pivot : rest.length ? rest : base.filter((h) => h.id !== out[0].id), false)
    }
    if (out.length === 2) {
      const usedAxes = new Set(out.map((h) => h.axis))
      const usedIds = new Set(out.map((h) => h.id))
      const rem = base.filter((h) => !usedIds.has(h.id))
      const gambleOrThird = rem.filter((h) => h.gamble || !usedAxes.has(h.axis))
      pickFrom(gambleOrThird.length ? gambleOrThird : rem, false)
    }
    while (out.length < 3) {
      const rem = base.filter((h) => !out.some((x) => x.id === h.id))
      if (!rem.length) break
      pickFrom(rem, false)
    }
    if (out.length >= 3) break
  }
  return out.map((h) => h.id)
}
