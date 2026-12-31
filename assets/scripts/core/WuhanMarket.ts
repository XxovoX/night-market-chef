import type { Game } from './Engine'

export const DOCK_X = 620
export const DOCK_Y = -215
export const DOCK_RADIUS = 48
export const STALL_RADIUS = 52
export const STALLS = [{ x: -255, y: 285 }, { x: 255, y: 285 }, { x: 820, y: 55 }, { x: -820, y: 55 }]
export const FERRY_WAIT = 12
export const STALL_WAIT = 45

/** 一局一份，计时跟随战斗时钟，暂停、选菜和顿帧均不消耗。 */
export class WuhanMarket {
  readonly readyAt = STALLS.map(() => 0)
  private occupied = -1
  private aboard = false
  ferryAt = 0
  wind = 0

  tailwind(g: Game, x: number) {
    // 先留出熟悉场地的时间。每轮吹六秒，方向交替，逆风和松手都不受影响。
    const cycle = Math.floor(g.clock / 24)
    const wind = g.clock % 24 >= 18 ? (cycle % 2 ? -1 : 1) : 0
    if (wind && this.wind !== wind) {
      g.popup({ x: g.player.x, y: g.player.y - 72 }, wind > 0 ? '江风向右 · 顺风加速' : '江风向左 · 顺风加速', '#abedff')
    }
    this.wind = wind
    return 0.18 * Math.max(0, Math.min(1, x * this.wind))
  }

  visit(g: Game) {
    const p = g.player
    const atDock = (Math.abs(p.x) - DOCK_X) ** 2 + (p.y - DOCK_Y) ** 2 <= DOCK_RADIUS ** 2
    if (atDock && !this.aboard && g.clock >= this.ferryAt) {
      this.ferryAt = g.clock + FERRY_WAIT
      p.x = p.x > 0 ? -DOCK_X : DOCK_X
      p.y = DOCK_Y
      g.dashInvuln = Math.max(g.dashInvuln, 0.8)
      g.popup({ x: p.x, y: p.y - 72 }, p.x > 0 ? '渡轮到站 · 户部巷' : '渡轮到站 · 江汉路', '#abedff')
      g.sound('dash')
    }
    this.aboard = atDock
    let near = -1
    for (let i = 0; i < STALLS.length; i++) {
      const s = STALLS[i]
      if ((p.x - s.x) ** 2 + (p.y - s.y) ** 2 > STALL_RADIUS ** 2) continue
      near = i
      if (this.occupied !== i && g.clock >= this.readyAt[i] && g.hp < g.max) {
        const gain = Math.min(5, g.max - g.hp)
        this.readyAt[i] = g.clock + STALL_WAIT
        g.heal(gain)
        g.popup({ x: p.x, y: p.y - 72 }, '过早 · 耐心 +' + Math.round(gain * 10) / 10, '#bcf795')
        g.sound('pickup_coin')
      }
      break
    }
    this.occupied = near
  }
}
