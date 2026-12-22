/** 三乘区：武器基伤 × (1+通用面板) × (1+流派条件) × 暴击倍率 × 目标乘区。脏标记由调用方按需重算，本模块不分配中间对象。 */

export const CD_DIV_MIN = 0.45
export const DASH_CD_MIN = 1.8
export const DASH_MASTER_CD_MIN = 1.2
export const DASH_PERFECT_CD_MIN = 0.9
export const MAX_SHIELD = 50
export const FRESH_SWEET_HEAL_CD = 4
export const MAX_INRUN_COIN_BONUS = 0.75
export const BOSS_ELASTIC_RATIO = 0.045
export const BOSS_ELASTIC_KEEP = 0.22
export const MATCH_MUL = 1.35
/** 攻速乘区上限。0 改造无增益时实际倍率远低于此，不会改动现有 DPS。 */
export const FIRE_RATE_CAP = 3.8
/** 移速乘区上限。给走位手感留余量，同时挡住爆发、红油和角色加乘叠到 3 倍。 */
export const MOVE_MUL_CAP = 2.35
/** 精英 5 分钟血量终点。比最厚杂兵再厚一截，不再使用会在 5 分钟涨到 8.75 倍的二次曲线。 */
export const ELITE_HP_END = 4.5

/**
 * 杂兵 5 分钟血量分层终点：
 * 0 打工人 / 1 大学生为酥脆人海（2.45x~2.65x），确保后期构筑成型后一扫一大片；
 * 2 拍客 / 3 怕辣 / 4 骑手为中坚压力怪（3.1x~3.3x），保留定位差异而不堆成血牛墙。
 */
const TRASH_HP_END = [2.65, 2.45, 3.25, 3.1, 3.3]

export function stoveFeedBonus(level: number, runLevel = 1): number {
  const n = Math.max(0, Math.min(8, level | 0))
  const extraLv = Math.max(0, (runLevel | 0) - 1)
  return n * 0.02 + Math.min(0.16, n * 0.002 * extraLv)
}

export function bookFeedBonus(lit: number): number {
  return Math.max(0, lit) * 0.015
}

export function formatStoveLine(level: number): string {
  const n = Math.max(0, level | 0)
  return `基础投喂 +${n * 2}% · 每升1级 +${n * 2 / 10}% · 总上限 +${n ? n * 2 + 16 : 0}%`
}

export function gingerHurtGrace(gingerLv: number): number {
  const lv = Math.max(0, Math.min(3, gingerLv | 0))
  return Math.min(0.65, 0.25 + 0.12 * lv)
}

export function composeDamage(base: number, general: number, conditional: number, critMul: number, targetMul: number): number {
  return base * (1 + general) * (1 + conditional) * critMul * targetMul
}

/** 满改满图鉴 + 角色面板 + 可选对味，供开局禁秒守卫直接验算。 */
export function guardedOpeningHit(base: number, stoveLv: number, bookLit: number, panel: number, matched: boolean): number {
  const general = stoveFeedBonus(stoveLv) + bookFeedBonus(bookLit) + panel
  return composeDamage(base, general, 0, 1, matched ? MATCH_MUL : 1)
}

export function weaponCdDiv(passiveLv: number, doubleStove: boolean): number {
  return Math.max(CD_DIV_MIN, (1 - 0.08 * passiveLv) * (doubleStove ? 0.75 : 1))
}

export function clampDashCd(raw: number, master = false): number {
  return Math.max(master ? DASH_MASTER_CD_MIN : DASH_CD_MIN, raw)
}

export function clampPerfectDashCd(raw: number): number {
  return Math.max(DASH_PERFECT_CD_MIN, raw)
}

export function capInRunCoinBonus(raw: number): number {
  return Math.min(MAX_INRUN_COIN_BONUS, Math.max(0, raw))
}

export function clampFireRate(raw: number): number {
  return Math.min(FIRE_RATE_CAP, Math.max(0.2, raw))
}

export function clampMoveMul(raw: number): number {
  return Math.min(MOVE_MUL_CAP, Math.max(0.35, raw))
}

/**
 * 普通杂兵（0-4）按定位分层：人海脆皮（0/1）5 分钟锁在 2.45x~2.65x，中坚怪（2/3/4）锁在 3.1x~3.3x；
 * 曲线微凸（x^1.08），避免中期过早发肉，把压力放到成团数量与站位拉扯上。
 * 精英走独立曲线，5 分钟 4.5 倍；橘猫、Boss、辣油桶、探子不随时间膨胀。
 */
export function layeredHpScale(mins: number, kind: number): number {
  if (kind === 5) {
    const x = Math.min(Math.max(mins, 0), 5) / 5
    const u = Math.pow(x, 1.08)
    return 1 + (ELITE_HP_END - 1) * u
  }
  if (kind < 0 || kind > 4) return 1
  const end = TRASH_HP_END[kind]
  const x = Math.min(Math.max(mins, 0), 5) / 5
  const u = Math.pow(x, 1.08)
  return 1 + (end - 1) * u
}

/** 近 1 秒承伤超过最大生命 6% 的溢出部分按 35% 结算。recent 按同样的 6% 每秒泄漏。 */
export function applyBossElastic(dmg: number, recent: number, maxHp: number): { dmg: number; recent: number } {
  const cap = Math.max(1, maxHp) * BOSS_ELASTIC_RATIO
  let out = dmg
  if (recent > cap) out *= BOSS_ELASTIC_KEEP
  else if (recent + out > cap) {
    const under = cap - recent
    out = under + (out - under) * BOSS_ELASTIC_KEEP
  }
  return { dmg: out, recent: recent + out }
}
