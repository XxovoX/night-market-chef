import type { Game } from '../assets/scripts/game'

// 掉落决定奖励。转盘只读取结果，暂停、跳过和重绘都不会再抽一次。
export class Steamer {
  private serial = 0
  reset() {
    this.serial = 0
    this.active = false
  }
  private start = 0
  private beat = -1
  active = false
  skip() {
    this.active = false
  }
  draw(g: Game, ctx: CanvasRenderingContext2D, now: number, w: number, h: number) {
    if (g.giftSerial !== this.serial) {
      this.serial = g.giftSerial
      this.start = now
      this.beat = -1
      this.active = true
    }
    const t = (now - this.start) / 1100
    if (!this.active || t >= 1 || !g.choices.length) {
      this.active = false
      return false
    }
    const beat = Math.min(5, Math.floor(t * 8))
    if (beat !== this.beat) {
      this.beat = beat
      g.sound(beat === 5 ? 'hex_reveal_gold' : beat % 2 ? 'hit_1' : 'hit_3')
    }
    ctx.save()
    ctx.fillStyle = 'rgba(19,10,7,.83)'
    ctx.fillRect(0, 0, w, h)
    ctx.translate(w / 2, h / 2)
    const scale = Math.min(w / 750, h / 960)
    ctx.scale(scale, scale)
    const turn = Math.min(1, t / 0.65),
      lift = 1 - (1 - turn) ** 3
    const flare = Math.max(0, 1 - Math.abs(t - 0.68) * 4)
    const gold = '#ffe494'
    const label = (s: string, y: number, sz: number, color = gold) => {
      ctx.textAlign = 'center'
      ctx.font = '700 ' + sz + 'px sans-serif'
      ctx.fillStyle = color
      ctx.fillText(s, 0, y)
    }
    const disc = (r: number, color: string, x = 0, y = 0) => {
      ctx.beginPath()
      ctx.arc(x, y, r, 0, Math.PI * 2)
      ctx.fillStyle = color
      ctx.fill()
    }
    ctx.save()
    ctx.rotate(t)
    for (let i = 0; i < 24; i++) {
      ctx.rotate(Math.PI / 12)
      ctx.beginPath()
      ctx.moveTo(-14, 144)
      ctx.lineTo(0, 224 + ((i % 3) + 1) * 54 * flare)
      ctx.lineTo(14, 144)
      ctx.fillStyle = 'rgba(255,185,50,' + (0.16 + 0.54 * flare) + ')'
      ctx.fill()
    }
    ctx.restore()
    disc(194, '#703017')
    disc(184, gold)
    disc(174, '#ac431b')
    ctx.save()
    ctx.rotate(lift * Math.PI * 4)
    for (let i = 0; i < 12; i++) {
      ctx.rotate(Math.PI / 6)
      ctx.beginPath()
      ctx.moveTo(0, 0)
      ctx.arc(0, 0, 168, Math.PI / 2 - Math.PI / 12, Math.PI / 2 + Math.PI / 12)
      ctx.fillStyle = i % 2 ? '#e5752c' : '#bd3822'
      ctx.fill()
      disc(9, gold, 0, 146)
    }
    ctx.restore()
    disc(124, '#692016')
    disc(114, '#40150d')
    label(['', '单盖奖', '双黄蛋', '满汉全席'][g.giftCount], 10, 42)
    label(g.giftCount === 3 ? '耐心 +25' : '连选 ' + g.giftCount + ' 次', 55, 26)
    ctx.save()
    const open = Math.min(1, Math.max(0, (t - 0.36) * 3.6))
    ctx.translate(0, -open * 300)
    ctx.rotate(0.08 * Math.sin(t * 55) * (1 - open) + open * 0.24)
    ctx.scale(1, 1 - open * 0.68)
    disc(187, '#89431c')
    disc(176, '#f6bb60')
    for (let i = -4; i <= 4; i++) {
      const width = Math.sqrt(163 ** 2 - (i * 34) ** 2)
      ctx.fillStyle = '#d58535'
      ctx.fillRect(-width, i * 34 - 4, width * 2, 8)
    }
    disc(58, '#8d3619')
    disc(47, '#cb4425')
    label('赏', 18, 52)
    ctx.restore()
    label('大胃王礼盒', 286, 44)
    label('轻触跳过', 344, 24, '#f7e4cb')
    ctx.restore()
    return true
  }
}

export function drawStallDetails(ctx: CanvasRenderingContext2D, g: Game) {
  if (g.guideBarrel) {
    ctx.save()
    ctx.strokeStyle = '#ffe08c'
    ctx.lineWidth = 5
    ctx.setLineDash([10, 10])
    ctx.beginPath()
    ctx.moveTo(0, 0)
    ctx.lineTo(g.guideBarrel.x - g.player.x, g.guideBarrel.y - g.player.y)
    ctx.stroke()
    ctx.restore()
  }
}

let lamp: HTMLCanvasElement | undefined
export function lotus(target: CanvasRenderingContext2D, surface: (w: number, h: number) => HTMLCanvasElement) {
  if (!lamp) {
    lamp = surface(96, 64)
    const ctx = lamp.getContext('2d')!
    ctx.scale(2, 2)
    ctx.translate(24, 24)
    for (let i = -2; i <= 2; i++) {
      ctx.save()
      ctx.rotate(i * 0.58)
      ctx.beginPath()
      ctx.ellipse(0, -9, 6, 12, 0, 0, Math.PI * 2)
      ctx.fillStyle = i % 2 ? '#ff88a1' : '#ffd2cb'
      ctx.fill()
      ctx.restore()
    }
    ctx.fillStyle = '#fff193'
    ctx.beginPath()
    ctx.arc(0, 0, 6, 0, Math.PI * 2)
    ctx.fill()
  }
  target.drawImage(lamp, 17, -60, 48, 32)
}
