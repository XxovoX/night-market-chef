/** 五种增益掉落的绘制（优先手绘贴图，加载前用几何图形兜底，禁用系统表情与 ctx.filter）。 */

export function buffArrowTag(id: string): string {
  if (id === 'buff_chili_oil') return '辣'
  if (id === 'buff_plum_juice') return '梅'
  if (id === 'buff_wok_ember') return '火'
  if (id === 'buff_spice_pack') return '香'
  if (id === 'buff_iron_lid') return '盖'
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

// 在飘字上方绘制固定命中范围，内圈与外圈重合时结算，避免强闪或震屏。
export function drawCameraShot(ctx: CanvasRenderingContext2D, shot: import('../assets/scripts/game').Game['cameraShot']) {
  if (!shot) return
  const { x, y, r, remaining, delay } = shot
  const progress = 1 - Math.max(0, remaining / delay)
  ctx.save()
  ctx.translate(x, y)
  ctx.beginPath()
  ctx.arc(0, 0, r, 0, Math.PI * 2)
  ctx.fillStyle = 'rgba(215,34,28,0.16)'
  ctx.fill()
  ctx.lineWidth = 10
  ctx.strokeStyle = '#5c1719'
  ctx.stroke()
  ctx.lineWidth = 6
  ctx.strokeStyle = '#ff5343'
  ctx.stroke()
  ctx.beginPath()
  ctx.arc(0, 0, r * progress, 0, Math.PI * 2)
  ctx.strokeStyle = '#fff0ab'
  ctx.lineWidth = 4
  ctx.stroke()
  for (let i = 0; i < 4; i++) {
    ctx.beginPath()
    ctx.moveTo(-11, -r - 15)
    ctx.lineTo(11, -r - 15)
    ctx.lineTo(0, -r + 2)
    ctx.closePath()
    ctx.fillStyle = '#fff0ab'
    ctx.fill()
    ctx.rotate(Math.PI / 2)
  }
  ctx.restore()
}
