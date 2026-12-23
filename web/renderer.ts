import { SELFIE, CAMERA_MOVES, SWEEP_HALF_WIDTH, sweepAngle, type CameraShot } from '../assets/scripts/data/combat'
import type { Game, IEnemyBullet, Thing } from '../assets/scripts/game'

/** 五种增益掉落的绘制（优先手绘贴图，加载前用几何图形兜底，禁用系统表情与 ctx.filter）。 */

export function buffArrowTag(id: string): string {
  if (id === 'buff_chili_oil') return '辣'
  if (id === 'buff_plum_juice') return '梅'
  if (id === 'buff_wok_ember') return '火'
  if (id === 'buff_spice_pack') return '香'
  if (id === 'buff_iron_lid') return '盖'
  if (id === 'cat_bell') return '铃'
  return '益'
}

export function drawBuffGlyph(
  ctx: CanvasRenderingContext2D,
  id: string,
  sprite: CanvasImageSource | null
) {
  if (sprite) {
    ctx.drawImage(sprite, -16, -16, 32, 32)
    return
  }
  if (id === 'cat_bell') {
    ctx.fillStyle = '#fbbf24'
    ctx.beginPath()
    ctx.arc(0, 0, 12, 0, Math.PI * 2)
    ctx.fill()
    ctx.strokeStyle = '#92400e'
    ctx.lineWidth = 2.2
    ctx.stroke()
    ctx.strokeStyle = '#fef3c7'
    ctx.lineWidth = 2
    ctx.beginPath()
    ctx.moveTo(-8, 2)
    ctx.lineTo(8, 2)
    ctx.stroke()
    ctx.fillStyle = '#78350f'
    ctx.beginPath()
    ctx.arc(0, 4, 2.6, 0, Math.PI * 2)
    ctx.fill()
    return
  }
  if (id === 'buff_chili_oil') {
    ctx.fillStyle = '#c2410c'
    ctx.beginPath()
    ctx.roundRect(-10, -12, 20, 22, 4)
    ctx.fill()
    ctx.fillStyle = '#ef4444'
    ctx.beginPath()
    ctx.arc(0, -12, 6, 0, Math.PI * 2)
    ctx.fill()
    return
  }
  if (id === 'buff_wok_ember') {
    ctx.fillStyle = '#fb923c'
    ctx.beginPath()
    ctx.arc(0, 2, 10, 0, Math.PI * 2)
    ctx.fill()
    ctx.fillStyle = '#fde68a'
    ctx.beginPath()
    ctx.arc(0, -2, 5, 0, Math.PI * 2)
    ctx.fill()
    return
  }
  if (id === 'buff_spice_pack') {
    ctx.fillStyle = '#f5d76e'
    ctx.beginPath()
    ctx.roundRect(-11, -9, 22, 18, 4)
    ctx.fill()
    ctx.strokeStyle = '#b45309'
    ctx.lineWidth = 2
    ctx.stroke()
    return
  }
  ctx.strokeStyle = '#fbbf24'
  ctx.lineWidth = 3
  ctx.beginPath()
  ctx.arc(0, 0, 12, 0, Math.PI * 2)
  ctx.stroke()
  ctx.beginPath()
  ctx.arc(0, 0, 5, 0, Math.PI * 2)
  ctx.stroke()
}

type Surface = (width: number, height: number) => HTMLCanvasElement
const TAU = 2 * Math.PI

// 三端共享同一组离屏光效。纹理只在画布初始化后绘制一次，不消耗战斗随机数。
export function makeBattleLight(canvas: Surface) {
  function glow(size: number, stops: [number, string][]) {
    const image = canvas(size, size)
    const g = image.getContext('2d')!
    const r = size / 2
    const gradient = g.createRadialGradient(r, r, 0, r, r, r)
    for (const [offset, color] of stops) gradient.addColorStop(offset, color)
    g.fillStyle = gradient
    g.fillRect(0, 0, size, size)
    return image
  }

  const flare = glow(80, [
    [0, '#ffffff'], [0.12, '#fffdcd'], [0.28, 'rgba(255,211,99,.67)'],
    [0.56, 'rgba(255,148,36,.24)'], [1, 'rgba(255,110,20,0)'],
  ])
  const star = flare.getContext('2d')!
  star.translate(40, 40)
  for (let i = 0; i < 4; i++) {
    star.fillStyle = '#fffde1'
    star.beginPath()
    star.moveTo(-8, 0)
    star.quadraticCurveTo(-2, -4, 0, i % 2 ? -39 : -30)
    star.quadraticCurveTo(2, -4, 8, 0)
    star.fill()
    star.rotate(Math.PI / 2)
  }
  const fire = glow(96, [
    [0, '#fff9a5'], [0.22, '#ffbd40'], [0.48, 'rgba(255,92,9,.72)'], [1, 'rgba(216,35,5,0)'],
  ])
  const mint = glow(52, [
    [0, '#edffdf'], [0.3, '#87fac5'], [1, 'rgba(51,213,158,0)'],
  ])
  const focus = glow(288, [
    [0, 'rgba(180,16,4,.08)'], [0.64, 'rgba(231,35,14,.22)'],
    [0.79, 'rgba(240,46,19,.63)'], [0.83, 'rgba(255,141,48,.85)'],
    [0.87, 'rgba(241,44,4,.45)'], [1, 'rgba(223,28,11,0)'],
  ])
  const rim = focus.getContext('2d')!
  rim.translate(144, 144)
  for (let i = 0; i < 54; i++) {
    rim.rotate(TAU / 54)
    const scale = 0.65 + Math.sin(i * 8.7) * 0.32
    rim.drawImage(fire, 118 - 7 * scale, -20, 14 * scale, 40)
    if (i % 3 === 0) rim.drawImage(flare, 111, -9, 18, 18)
  }

  // 光束越靠近镜头越集中，末端以细碎的暖色光斑消散。距离标尺为 240。
  function beam(half: number, warm: boolean) {
    const image = canvas(272, 448)
    const g = image.getContext('2d')!
    g.translate(0, 224)
    const streak = g.createLinearGradient(0, 0, 256, 0)
    streak.addColorStop(0, '#fffbdc')
    streak.addColorStop(0.32, warm ? '#ffac43' : '#fffacd')
    streak.addColorStop(0.85, warm ? '#ff5220' : '#ffd961')
    streak.addColorStop(1, 'rgba(255,131,47,0)')
    g.fillStyle = streak
    for (let i = -90; i <= 90; i++) {
      const t = i / 90
      g.save()
      g.rotate(t * half)
      g.globalAlpha = (1 - t ** 6) * (0.065 + 0.032 * Math.cos(i * 1.73)) * (warm ? 0.72 : 1)
      const w = 240 * Math.tan(half * 0.052)
      g.beginPath()
      g.moveTo(0, -2)
      g.lineTo(256, -w)
      g.lineTo(256, w)
      g.lineTo(0, 2)
      g.fill()
      if (i % 5 === 0) {
        g.globalAlpha = 0.44
        g.drawImage(flare, 178 + 53 * Math.cos(i * 2.7), -3, 15, 6)
      }
      g.restore()
    }
    return image
  }
  const flash = beam(SELFIE.halfAngle, false)
  const advancedSweep = beam(CAMERA_MOVES[1].arc / 2, true)
  const hellSweep = beam(CAMERA_MOVES[2].arc / 2, true)
  const ray = beam(SWEEP_HALF_WIDTH * 1.4, false)

  function shine(ctx: CanvasRenderingContext2D, x: number, y: number, size: number) {
    ctx.drawImage(flare, x - size, y - size, size * 2, size * 2)
  }

  function drawSelfie(ctx: CanvasRenderingContext2D, x: number, y: number, angle: number, wait: number) {
    ctx.save()
    ctx.translate(x, y)
    ctx.rotate(angle)
    ctx.scale(SELFIE.range / 240, SELFIE.range / 240)
    ctx.globalAlpha = 0.66 + 0.28 * Math.exp(-Math.abs(wait - (SELFIE.hold - SELFIE.windup)) * 6)
    ctx.drawImage(flash, 0, -224)
    const p = Math.min(1, (SELFIE.hold - wait) / SELFIE.windup)
    ctx.drawImage(flare, 50 + 136 * p, -14, 64, 28)
    ctx.restore()
  }

  function drawCameraShot(ctx: CanvasRenderingContext2D, shot: CameraShot | undefined) {
    if (!shot) return
    const { x, y, r, remaining, delay } = shot
    const progress = 1 - Math.max(0, remaining / delay)
    ctx.save()
    ctx.translate(x, y)
    if (shot.mode === 'sweep') {
      const angle = sweepAngle(shot)
      const armed = remaining <= 0
      ctx.save()
      ctx.rotate(shot.start + shot.arc / 2)
      const scale = r / 240
      ctx.scale(scale, scale)
      ctx.globalAlpha = shot.crossed ? 0.12 : 0.56
      ctx.drawImage(Math.abs(shot.arc) === CAMERA_MOVES[1].arc ? advancedSweep : hellSweep, 0, -224)
      ctx.restore()
      ctx.rotate(angle)
      ctx.scale(scale, scale)
      ctx.globalAlpha = shot.crossed ? 0.28 : armed ? 1 : 0.35 + 0.45 * progress
      ctx.drawImage(ray, 0, -224)
      shine(ctx, 232, 0, armed ? 17 : 8)
      if (!armed) {
        // 流光沿预定轨迹先行，给出扫动方向和开拍时间。
        ctx.rotate(shot.arc * progress)
        for (let i = 0; i < 3; i++) {
          shine(ctx, 116 + 52 * i, 0, 9)
          ctx.rotate(-shot.arc * 0.034)
        }
      }
    } else {
      const size = r * 1.2
      ctx.globalAlpha = 0.72 + 0.28 * progress
      ctx.drawImage(focus, -size, -size, size * 2, size * 2)
      // 光点从外向内合焦，外层火星始终与实际判定边缘重合。
      const count = shot.mode === 'burst' ? 4 - shot.index : 1
      for (let i = 0; i < count; i++) shine(ctx, (i - (count - 1) / 2) * 29, -r, 22)
      ctx.rotate(progress * 1.6)
      for (let i = 0; i < 6; i++) {
        const dx = r * (1 - progress)
        ctx.drawImage(fire, dx - 10, -26, 20, 52)
        shine(ctx, dx, 0, 12)
        ctx.rotate(TAU / 6)
      }
    }
    ctx.restore()
  }

  // 差评是飞来的红色小票，拍客则掷出高亮闪光。纸边、卷角和怒眉都只烘焙一次。
  const review = glow(80, [
    [0, '#ff3427'], [0.55, 'rgba(255,35,18,.82)'], [1, 'rgba(190,20,12,0)'],
  ])
  const ink = review.getContext('2d')!
  ink.translate(40, 40)
  ink.rotate(-0.24)
  ink.lineJoin = 'round'
  ink.beginPath()
  ink.moveTo(-24, -26)
  ink.lineTo(14, -26)
  ink.lineTo(25, -14)
  ink.quadraticCurveTo(29, 0, 20, 26)
  for (let i = 0; i < 4; i++) {
    ink.lineTo(14 - 11 * i, 21)
    ink.lineTo(9 - 11 * i, 26)
  }
  ink.quadraticCurveTo(-17, 3, -24, -26)
  ink.closePath()
  ink.lineWidth = 9
  ink.strokeStyle = '#671324'
  ink.stroke()
  ink.lineWidth = 5
  ink.strokeStyle = '#fff1ce'
  ink.stroke()
  const paper = ink.createLinearGradient(0, -26, 0, 26)
  paper.addColorStop(0, '#ff643c')
  paper.addColorStop(1, '#cb0d34')
  ink.fillStyle = paper
  ink.fill()
  ink.fillStyle = '#ffe6b3'
  ink.beginPath()
  ink.moveTo(13, -26)
  ink.lineTo(25, -14)
  ink.lineTo(12, -12)
  ink.fill()
  ink.lineCap = 'round'
  ink.lineWidth = 6
  ink.beginPath()
  ink.moveTo(-13, -9)
  ink.lineTo(-4, -4)
  ink.moveTo(14, -9)
  ink.lineTo(5, -4)
  ink.moveTo(-9, 10)
  ink.quadraticCurveTo(0, 2, 9, 10)
  ink.stroke()

  function drawBullet(ctx: CanvasRenderingContext2D, b: IEnemyBullet) {
    const flash = b.kind === 'flash'
    const r = b.r
    ctx.save()
    ctx.translate(b.x, b.y)
    ctx.rotate(Math.atan2(b.vy, b.vx))
    ctx.globalAlpha = 0.6
    ctx.drawImage(flash ? flare : fire, -4 * r, -r, 5 * r, r * 2)
    ctx.restore()
    if (flash) shine(ctx, b.x, b.y, r * 2.25)
    else ctx.drawImage(review, b.x - r * 1.6, b.y - r * 1.6, r * 3.2, r * 3.2)
  }

  function drawTrail(ctx: CanvasRenderingContext2D, e: Thing) {
    const spark = e.mark === 2 ? fire : e.mark === 4 ? mint : flare
    const dx = Math.cos(e.angle), dy = Math.sin(e.angle)
    for (let i = 0; i < 3; i++) {
      const size = 14 - i * 3
      const offset = (e.age * 36 + 12 * i) % 36
      const side = Math.sin(e.age * 5 + i * 2) * 9
      const reach = e.r * 0.9 + offset
      ctx.drawImage(spark, e.x - dx * reach - dy * side - size, e.y - dy * reach + dx * side - size, size * 2, size * 2)
    }
  }

  function drawFlash(ctx: CanvasRenderingContext2D, radius: number, wait: number) {
    const glow = Math.exp(-Math.abs(wait - (SELFIE.hold - SELFIE.windup)) * 8)
    shine(ctx, radius * 0.72, -radius * 0.65, 18 + 17 * glow)
  }

  function drawStove(ctx: CanvasRenderingContext2D, game: Game) {
    const tea = (game.teaSpeed - 1) / 0.32
    const hot = game.fever > 0 || game.perfectBuff > 0 || game.spicyReaction > 0 || game.flipTime > 0 || game.effects.has('buff_chili_oil') || game.comboTier === 3
    // 铃响时金光向车头收拢，提示亲手拾取的时机。
    if (game.bellTimer > 0) {
      for (let i = 0; i < 5; i++) {
        const t = (game.clock * 1.5 + i / 5) % 1
        const a = i * 2.4 + t * 0.7
        const r = 92 - t * 58
        shine(ctx, Math.cos(a) * r, Math.sin(a) * r * 0.65, 11 * Math.sin(Math.PI * t))
      }
    }
    if (game.pickupSpeedBuff > 0) {
      // 满级麦芽糖拾取加速时，车轮扬起糖屑。
      for (let i = 0; i < 6; i++) {
        const t = (game.clock * 2 + i / 6) % 1
        shine(ctx, (i % 2 ? -27 : 27) - Math.cos(game.facing) * t * 60,
          29 - Math.sin(game.facing) * t * 60 - 12 * Math.sin(t * Math.PI), 13 * (1 - t))
      }
    }
    if (!tea && !hot) return
    ctx.save()
    if (hot) {
      for (let i = 0; i < 9; i++) {
        const p = (game.clock * 1.6 + i * 0.618) % 1
        const x = (i - 4) * 12 + Math.sin(7 * p + i) * 5
        const h = (game.fever > 0 ? 110 : 70) * (1 - p * 0.6)
        ctx.globalAlpha = (1 - p) * 0.86
        ctx.drawImage(fire, x - 18, 42 - h - p * 43, 36, h)
      }
    }
    if (tea) {
      ctx.lineCap = 'round'
      for (let i = 0; i < 4; i++) {
        const p = (game.clock * 0.86 + i * 0.25) % 1
        const x = (i % 2 ? 1 : -1) * (47 + p * 7)
        const y = 26 - 74 * p
        ctx.globalAlpha = 0.8 * tea * Math.sin(p * Math.PI)
        ctx.beginPath()
        ctx.moveTo(x, y)
        ctx.bezierCurveTo(x + 20, y - 15, x - 16, y - 20, x, y - 41)
        ctx.strokeStyle = 'rgba(86,215,181,.35)'
        ctx.lineWidth = 10
        ctx.stroke()
        ctx.strokeStyle = '#bffff0'
        ctx.lineWidth = 3
        ctx.stroke()
      }
    }
    ctx.restore()
  }

  return { drawCameraShot, drawSelfie, drawFlash, drawBullet, drawStove, drawTrail }
}
