import {
  BUFF_ARROW_SEC,
  BUFF_BY_ID,
  ELITE_BUFF_CHANCE,
  GROUND_BUFF_CAP,
  LOOT_BUFF,
  PRD_BASE,
  PRD_STEP,
  chiliOilDuration,
  rollBuffId,
} from '../data/buffDrops'
import type { SynergyId } from '../data/weapons'
import { MAX_SHIELD } from './StatPipeline'
import type { Point, Pool, SoundEvent, Thing } from './types'

export interface BuffHost {
  starterWeapon: number
  characterId: number
  hexes: boolean[]
  passives: number[]
  player: Point
  heat: number
  fever: number
  shield: number
  blindTimer: number
  heatThreshold: number
  loot: Pool
  hasHex?(id: number): boolean
  synergyLevel(tag: SynergyId): 0 | 2 | 3
  heal(amount: number): void
  ignite(duration?: number): void
  say(s: string): void
  sound: (id: number | SoundEvent) => void
  shatterBullets(x: number, y: number, radius: number): void
  splashBrush?(): void
  hint?(bit: number): void
  onAirdropPickup?(): void
  goldenHour: boolean
}

/** 角色 / 海克斯 / 调料 / 掉落物 Buff 的统一钩子。Phase 1 先接增益掉落与原井盖三处联动。 */
export class EffectBus {
  remain = [0, 0, 0, 0, 0]
  pity = PRD_BASE
  emberExtendUsed = false
  freshSweetCd = 0
  /** 仅增益掉落消耗的确定性骰子，方便守卫测试，不影响武器随机。 */
  rolls: number[] = []

  tick(dt: number, fever: number) {
    for (let i = 0; i < this.remain.length; i++) {
      if (this.remain[i] > 0) this.remain[i] = Math.max(0, this.remain[i] - dt)
    }
    if (this.freshSweetCd > 0) this.freshSweetCd = Math.max(0, this.freshSweetCd - dt)
    if (fever <= 0) this.emberExtendUsed = false
  }

  has(id: string): boolean {
    const cfg = BUFF_BY_ID[id]
    return !!cfg && cfg.duration > 0 && this.remain[cfg.index] > 0
  }

  spicyFeedBonus(host: BuffHost): number {
    if (!this.has('buff_chili_oil')) return 0
    return host.synergyLevel('spicy') >= 3 ? 0.55 : 0.35
  }

  durationOf(id: string, host: BuffHost): number {
    const hasChiliHex = host.hasHex ? host.hasHex(33) : !!host.hexes[6]
    let d = id === 'buff_chili_oil' ? chiliOilDuration(host.starterWeapon === 2, hasChiliHex) : BUFF_BY_ID[id]?.duration ?? 0
    const brush = host.passives[8] || 0
    if (d > 0 && brush > 0) d *= 1 + 0.16 * brush
    if (d > 0 && host.hasHex?.(97)) d *= 1.2
    if (d > 0 && host.characterId === 1 && host.fever > 0) d += 3
    return d
  }

  groundCap(host: BuffHost): number {
    return host.hasHex?.(104) ? GROUND_BUFF_CAP + 1 : GROUND_BUFF_CAP
  }

  dropMul(host: BuffHost): number {
    const base = (host.characterId === 5 ? 1.18 : 1) * (1 + 0.14 * (host.passives[8] || 0))
    return host.goldenHour ? base * 1.5 : base
  }

  groundCount(host: BuffHost): number {
    let n = 0
    for (const q of host.loot.items) if (q.life > 0 && q.kind === LOOT_BUFF && q.label !== 'cat_bell') n++
    return n
  }

  spawn(host: BuffHost, x: number, y: number, id: string, source = 'unknown'): Thing | null {
    const cfg = BUFF_BY_ID[id]
    if (!cfg) return null
    if (this.groundCount(host) >= this.groundCap(host)) {
      if (source !== 'elite' && source !== 'reviewer' && source !== 'rider_barrel' && source !== 'first_barrel' && source !== 'airdrop') return null
      const ordinary = host.loot.items.find(q => q.life > 0 && q.kind === LOOT_BUFF && q.source === 'trash')
      if (!ordinary) return null
      ordinary.life = 0
    }
    const q = host.loot.add(LOOT_BUFF, x, y, 999)
    q.label = cfg.id
    q.source = source
    q.magnetic = cfg.magnetic
    q.next = BUFF_ARROW_SEC
    q.r = 18
    host.hint?.(1)
    q.wait = 0.45
    return q
  }

  /** 把增益包弹出尸体、落到拾取圈外，避免在脚下 0.45 秒后被直接收走。 */
  private kick(host: BuffHost, q: Thing) {
    const dx = q.x - host.player.x
    const dy = q.y - host.player.y
    const base = dx * dx + dy * dy < 64 ? Math.random() * Math.PI * 2 : Math.atan2(dy, dx)
    const a = base + (Math.random() - 0.5) * 0.9
    const hop = 112
    q.x += Math.cos(a) * hop
    q.y += Math.sin(a) * hop
    q.vx = Math.cos(a) * 160
    q.vy = Math.sin(a) * 160
  }

  /** @returns 实际落地的个数 */
  tryDrop(host: BuffHost, x: number, y: number, chance: number, count: number, source = 'unknown'): number {
    let spawned = 0
    for (let i = 0; i < count; i++) {
      const gate = Math.min(1, chance * this.dropMul(host))
      if (gate < 1 && this.nextUnit() >= gate) continue
      const id = rollBuffId(this.nextUnit())
      const spread = (i - (count - 1) / 2) * 28
      const item = this.spawn(host, x + spread, y, id, source)
      if (item) {
        this.kick(host, item)
        spawned++
      }
    }
    return spawned
  }

  onTrashFed(host: BuffHost, x: number, y: number, kind: number) {
    if (kind < 0 || kind > 4) return
    if (this.groundCount(host) >= this.groundCap(host)) {
      this.pity = Math.min(1, this.pity + PRD_STEP)
      return
    }
    if (this.nextUnit() < Math.min(1, this.pity * this.dropMul(host))) {
      this.pity = PRD_BASE
      const item = this.spawn(host, x, y, rollBuffId(this.nextUnit()), 'trash')
      if (item) this.kick(host, item)
    } else {
      this.pity = Math.min(1, this.pity + PRD_STEP)
    }
  }

  onEliteFed(host: BuffHost, x: number, y: number) {
    this.tryDrop(host, x, y, ELITE_BUFF_CHANCE, 1, 'elite')
  }

  pickup(host: BuffHost, id: string) {
    const cfg = BUFF_BY_ID[id]
    if (!cfg) return
    if (cfg.duration > 0) this.remain[cfg.index] = Math.max(this.remain[cfg.index], this.durationOf(id, host))
    if (host.hasHex?.(97)) {
      host.shield = Math.min(MAX_SHIELD, host.shield + 5)
    }
    if (host.hasHex?.(104)) {
      // 空投补给专线：拾取任意增益时，所有已激活持续增益延长 3s（单次封顶 1.8x 基础时长防无限无敌）
      for (const def of Object.values(BUFF_BY_ID)) {
        if (def.duration <= 0) continue
        if (this.remain[def.index] > 0) {
          const capDur = this.durationOf(def.id, host) * 1.8
          this.remain[def.index] = Math.min(capDur, this.remain[def.index] + 3)
        }
      }
      if (host.onAirdropPickup) host.onAirdropPickup()
    }
    if ((host.passives[8] || 0) >= 3 && host.splashBrush) host.splashBrush()
    if (id === 'buff_plum_juice') {
      host.heal(25)
      host.blindTimer = 0
    } else if (id === 'buff_wok_ember') {
      if (host.fever > 0) {
        if (!this.emberExtendUsed) {
          host.fever += 2.5
          this.emberExtendUsed = true
        }
      } else {
        host.heat += 32
        if (host.heat >= host.heatThreshold) host.ignite()
      }
    } else if (id === 'buff_iron_lid') {
      host.shield = Math.min(MAX_SHIELD, host.shield + 22)
      host.shatterBullets(host.player.x, host.player.y, 150)
    }
    host.sound('pickup_chest')
    host.say(`拾起${cfg.name}`)
  }

  private nextUnit(): number {
    if (this.rolls.length) return this.rolls.shift() as number
    return Math.random()
  }
}
