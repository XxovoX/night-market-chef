import { TAU } from '../data/constants'

export type Point = { x: number; y: number }
export const dist = (a: Point, b: Point) => (a.x - b.x) ** 2 + (a.y - b.y) ** 2
export const rand = (n: number) => Math.random() * n
export const aim = (a: Point, b: Point) => Math.atan2(b.y - a.y, b.x - a.x)

export function move(p: Point, a: number, d: number) {
  p.x += Math.cos(a) * d
  p.y += Math.sin(a) * d
}

export function pointSegDistSq(px: number, py: number, ax: number, ay: number, bx: number, by: number) {
  const vx = bx - ax
  const vy = by - ay
  const lenSq = vx * vx + vy * vy || 1
  const t = Math.max(0, Math.min(1, ((px - ax) * vx + (py - ay) * vy) / lenSq))
  const dx = px - (ax + vx * t)
  const dy = py - (ay + vy * t)
  return dx * dx + dy * dy
}

export function angleDiff(a: number, b: number) {
  let d = (a - b) % TAU
  if (d > Math.PI) d -= TAU
  if (d < -Math.PI) d += TAU
  return Math.abs(d)
}

export class Thing {
  x = 0
  y = 0
  sx = 0
  sy = 0
  tx = 0
  ty = 0
  kind = 0
  hp = 0
  maxHp = 0
  r = 0
  life = 0
  age = 0
  angle = 0
  wait = 0
  fire = 0
  slow = 0
  fragile = 0
  fragileMul = 0
  flash = 0
  next = 0
  dash = 0
  sweat = 0
  burnTick = 0
  burnCount = 0
  squish = 0
  impact = 0
  impactX = 0
  impactY = 0
  impactAge = 0
  impactHeavy = false
  impactHold = 0
  impactDish = -1
  impactDirX = 0
  impactDirY = 0
  damageTarget = 0
  kbx = 0
  kby = 0
  kbCrash = false
  /** 单次击退速度上限。0 表示沿用全局 460。 */
  kbCap = 0
  /** 击退防连推冷却（秒）：避免高频多弹道把怪永久定在原地 */
  kbCd = 0
  /** 连续受击退递减层数（0..3，满 3 层进入短暂霸体防无限连推） */
  kbResist = 0
  /** 距离递减层数清零的剩余时间（秒） */
  kbResistTimer = 0
  cutTimer = 0
  chemCd = 0
  vx = 0
  vy = 0
  pullDelay = 0
  returning = false
  /** 金币/经验默认可被磁铁吸附；增益掉落物实例固定为 false。 */
  magnetic = true
  lockTarget?: Thing
  hits = new Set<Thing>()
  label = ''
  source = ''
  taunt = ''
  color = ''
  volleyMul = 1
  power = 0
  id = 0
  /** 0 普通，1 排队长龙，2 嗜辣评审，3 甜党评审，4 怕辣评审 */
  mark = 0
  taste = ''
  tasteAt = 0
  lastWeapon = -1
  reactCd = 0
  /** 吃饱离场剩余秒数：>0 表示已喂饱、正开心地走向场外，不再受击/碰撞/伤害玩家 */
  leave = 0
}

export class Pool {
  items: Thing[] = []
  free: Thing[] = []
  serial = 0
  add(kind: number, x: number, y: number, life = 999) {
    const p = this.free.pop() ?? new Thing()
    p.id = ++this.serial
    p.kind = kind
    p.x = x
    p.y = y
    p.sx = x
    p.sy = y
    p.tx = x
    p.ty = y
    p.life = life
    p.hp =
      p.maxHp =
      p.r =
      p.age =
      p.angle =
      p.wait =
      p.fire =
      p.slow =
      p.fragile =
      p.fragileMul =
      p.flash =
      p.next =
      p.dash =
      p.sweat =
      p.burnTick =
      p.burnCount =
      p.impact =
      p.impactX =
      p.impactY =
      p.impactAge =
      p.damageTarget =
      p.squish =
      p.kbx =
      p.kby =
      p.kbCd =
      p.kbResist =
      p.kbResistTimer =
      p.cutTimer =
      p.chemCd =
      p.vx =
      p.vy =
      p.pullDelay =
      p.power =
        0
    p.impactHeavy = false
    p.impactHold = p.impactDirX = p.impactDirY = 0
    p.impactDish = -1
    p.volleyMul = 1
    p.mark = 0
    p.taste = ''
    p.tasteAt = 0
    p.lastWeapon = -1
    p.reactCd = 0
    p.returning = false
    p.kbCrash = false
    p.kbCap = 0
    p.magnetic = true
    p.leave = 0
    p.lockTarget = undefined
    if (p.hits.size) p.hits.clear()
    p.label = ''
    p.source = ''
    p.taunt = ''
    this.items.push(p)
    return p
  }
  sweep() {
    let n = 0
    for (let i = 0; i < this.items.length; i++) {
      const p = this.items[i]
      if (!(p.life > 0)) this.free.push(p)
      else {
        if (n !== i) this.items[n] = p
        n++
      }
    }
    if (n !== this.items.length) this.items.length = n
  }
}

// 常用区域直接按格下标访问，远处生成的食客仍参与查询。只清理上一帧使用过的格子。
class GridCells {
  private readonly slots = new Array<Thing[] | undefined>(32 * 32)
  private readonly outside = new Map<number, Thing[]>()
  private readonly used: Thing[][] = []

  get size() { return this.used.length }

  clear() {
    for (const bucket of this.used) bucket.length = 0
    this.used.length = 0
    if (this.outside.size) this.outside.clear()
  }

  get(x: number, y: number) {
    if (x < -16 || x >= 16 || y < -16 || y >= 16) return this.outside.get(y * 10000 + x)
    return this.slots[(y + 16) * 32 + x + 16]
  }

  insert(p: Thing) {
    const x = Math.floor(p.x / 120)
    const y = Math.floor(p.y / 120)
    let bucket = this.get(x, y)
    if (!bucket) {
      bucket = []
      if (x < -16 || x >= 16 || y < -16 || y >= 16) this.outside.set(y * 10000 + x, bucket)
      else this.slots[(y + 16) * 32 + x + 16] = bucket
    }
    if (!bucket.length) this.used.push(bucket)
    bucket.push(p)
  }
}

export class SpatialGrid {
  readonly cells = new GridCells()

  rebuild(list: Thing[]) {
    this.cells.clear()
    for (const p of list) {
      if (p.life > 0 && p.leave <= 0) this.cells.insert(p)
    }
  }
  around(p: Point, r: number, fn: (e: Thing) => void) {
    const b = r + 55
    for (let y = Math.floor((p.y - b) / 120); y <= Math.floor((p.y + b) / 120); y++)
      for (let x = Math.floor((p.x - b) / 120); x <= Math.floor((p.x + b) / 120); x++) {
        const a = this.cells.get(x, y)
        if (a) for (const e of a) if (e.life > 0 && e.leave <= 0 && dist(p, e) <= (r + e.r) ** 2) fn(e)
      }
  }
  /** 零闭包人群软碰撞分离：只查周围紧邻格子，避免后期每帧 90 次闭包分配与重复距离计算 */
  separate(e: Thing, dt: number, halfW: number, minY: number, maxY: number) {
    let sepX = 0
    let sepY = 0
    let neighbors = 0
    const span = e.r * 2.1 + 12
    const x0 = Math.floor((e.x - span) / 120)
    const x1 = Math.floor((e.x + span) / 120)
    const y0 = Math.floor((e.y - span) / 120)
    const y1 = Math.floor((e.y + span) / 120)
    for (let gy = y0; gy <= y1 && neighbors < 5; gy++) {
      for (let gx = x0; gx <= x1 && neighbors < 5; gx++) {
        const a = this.cells.get(gx, gy)
        if (!a) continue
        for (let i = 0; i < a.length; i++) {
          const other = a[i]
          if (other === e || other.life <= 0 || other.leave > 0 || other.kind === 8) continue
          const dx = e.x - other.x
          const dy = e.y - other.y
          const dSq = dx * dx + dy * dy
          const minD = (e.r + other.r) * 0.82
          if (dSq > 0.01 && dSq < minD * minD) {
            const inv = 1 / Math.sqrt(dSq)
            sepX += dx * inv
            sepY += dy * inv
            if (++neighbors >= 5) break
          }
        }
      }
    }
    if (neighbors > 0) {
      e.x = Math.max(-halfW - 20, Math.min(halfW + 20, e.x + sepX * dt * 82))
      e.y = Math.max(minY - 10, Math.min(maxY + 20, e.y + sepY * dt * 82))
    }
  }
}

export interface Save {
  market: ReturnType<typeof import('../save/market').readMarket>
  tipsSeen: number
  coins: number
  wins: number
  totalFed: number
  totalBursts: number
  mods: number[]
  chengduBook: boolean[]
  wuhanBook: boolean[]
  book: boolean[]
  unlocked: boolean[]
  claimed: boolean[]
  cityId: import('../data/chapters').CityId
  clears: boolean[]
  chengduClears: boolean[]
  wuhanClears: boolean[]
  /** 6 名摊主是否解锁。运行时布尔数组，落盘写成 chef_* 字符串。 */
  chefs: boolean[]
  /** 当前选择的摊主下标。老存档缺省为土哥。 */
  chef: number
  /** 单局金币收入的历史最高，用来解锁橘猫老板。 */
  bestCoins: number
  /** 累计拾取的增益掉落，用来解锁快手铁板油。 */
  buffPicked: number
  /** 累计触发的味觉反应，用来解锁爆香麻椒油。 */
  tasteReactions: number
  /** 备菜台禁选的 choiceId，最多 2 个。 */
  bans: number[]
  /** 角色×城市印章，形如 chef_zhang@hangzhou。 */
  stamps: string[]
  /** 上一局选过的棱彩海克斯 id，跨局微降权鼓励尝试不同奇观。 */
  lastPrisms?: number[]
}

export type EffectKind = 'hit' | 'crit' | 'fed' | 'fever' | 'boom' | 'hurt' | 'evo' | 'dash' | 'pickup_xp' | 'pickup_coin'
export type SoundEvent =
  | 'hit_0'
  | 'hit_1'
  | 'hit_2'
  | 'hit_3'
  | 'hit_4'
  | 'hit_5'
  | 'hit_6'
  | 'hit_7'
  | 'crit'
  | 'fed'
  | 'finish_heavy'
  | 'mix_noodles' | 'wuhan_enter'
  | 'boss_enter'
  | 'boss_phase'
  | 'boss_finish'
  | 'evolve'
  | 'combo_0' | 'combo_1' | 'combo_2' | 'combo_3'
  | 'pickup_xp'
  | 'pickup_coin'
  | 'pickup_chest'
  | 'pickup_magnet'
  | 'level_up'
  | 'hex_reveal_silver'
  | 'hex_reveal_gold'
  | 'hex_reveal_prism'
  | 'hex_select_silver'
  | 'hex_select_gold'
  | 'hex_select_prism'
  | 'hex_reroll'
  | 'fever'
  | 'boom'
  | 'hurt'
  | 'finish'
  | 'victory'
  | 'firework'
  | 'dash'

export interface IDamageReportItem {
  id: number
  name: string
  lv: number
  isEvo: boolean
  damage: number
  share: number
  isAce: boolean
}

export interface ISpotlight {
  x: number
  y: number
  r: number
}

export interface IEnemyBullet {
  x: number
  y: number
  vx: number
  vy: number
  r: number
  life: number
  dmg: number
  kind: 'boss' | 'flash'
}
