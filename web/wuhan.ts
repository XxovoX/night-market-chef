import { DOCK_RADIUS, DOCK_X, DOCK_Y, STALL_RADIUS, STALLS } from '../assets/scripts/core/WuhanMarket';
import type { Game } from '../assets/scripts/game';

// 图标取自底图的渡船和面摊。有效范围与引擎共用，地面标记始终在食客和危险预警下方。
export function drawWuhan(ctx: CanvasRenderingContext2D, game: Game, image: HTMLImageElement, left: number, right: number, top: number) {
  const market = game.marketMap;
  if (!market) return;
  const time = game.clock;
  ctx.save();
  // 将远岸置于栏杆之后，横移慢于近景。竖屏状态栏下同时保留桥、楼和渡船。
  const bank = -300;
  if (top < bank) {
    const width = right - left;
    const sky = bank - 254;
    const sourceX = 300 + (left + width / 2) * 0.17;
    if (top < sky) ctx.drawImage(image, 248, 0, 588, 66, left - 10, top - 10, width + 20, sky - top + 12);
    ctx.drawImage(image, sourceX, 0, 936, 323, left - 10, sky, width + 20, bank - sky);
    ctx.fillStyle = 'rgba(14,10,22,0.14)';
    ctx.fillRect(left - 10, top - 10, width + 20, bank - top + 10);
  }
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = 'bold 22px sans-serif';
  ctx.lineJoin = 'round';
  for (let i = -2; i < STALLS.length; i++) {
    const dock = i < 0;
    const x = dock ? (i === -2 ? -DOCK_X : DOCK_X) : STALLS[i].x;
    if (x < left - 80 || x > right + 80) continue;
    const y = dock ? DOCK_Y : STALLS[i].y;
    const r = dock ? DOCK_RADIUS : STALL_RADIUS;
    const wait = Math.ceil((dock ? market.ferryAt : market.readyAt[i]) - time);
    const color = dock ? '#a5f0ff' : '#ffdc8a';
    ctx.globalAlpha = wait > 0 ? 0.54 : 1;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fillStyle = dock ? '#0a365bdd' : '#4f240ddd';
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = color;
    ctx.stroke();
    if (wait <= 0) {
      const t = (time * 0.7) % 1;
      ctx.globalAlpha = (1 - t) * 0.6;
      ctx.beginPath();
      ctx.arc(x, y, r + t * 14, 0, Math.PI * 2);
      ctx.stroke();
      ctx.globalAlpha = 1;
    }
    const bob = Math.sin(time * 3) * 2;
    ctx.save();
    ctx.beginPath();
    if (dock) ctx.ellipse(x, y - 10 + bob, 38, 16, 0, 0, Math.PI * 2);
    else ctx.arc(x, y - 13 + bob, 24, 0, Math.PI * 2);
    ctx.clip();
    if (dock) ctx.drawImage(image, 579, 189, 135, 59, x - 38, y - 27 + bob, 76, 33);
    else ctx.drawImage(image, 1431, 738, 94, 99, x - 25, y - 39 + bob, 50, 52);
    ctx.restore();
    const label = wait > 0 ? wait + '秒' : dock ? (x < 0 ? '渡轮 →' : '← 渡轮') : '过早 +5';
    ctx.lineWidth = 5;
    ctx.strokeStyle = '#281d19';
    ctx.strokeText(label, x, y + 24);
    ctx.fillStyle = color;
    ctx.fillText(label, x, y + 24);
  }
  if (market.wind) {
    ctx.lineWidth = 2;
    ctx.strokeStyle = '#cefbff';
    ctx.globalAlpha = 0.55;
    ctx.beginPath();
    for (let i = 0; i < 13; i++) {
      const u = (time * 0.54 + i * 0.382) % 1;
      const x = market.wind > 0 ? left - 100 + u * (right - left + 200) : right + 100 - u * (right - left + 200);
      const y = -265 + i * 62 + 12 * Math.sin(i + time * 2);
      const dx = market.wind * (46 + (i % 4) * 15);
      ctx.moveTo(x - dx, y + 5);
      ctx.quadraticCurveTo(x - dx / 2, y - 5, x, y);
      ctx.lineTo(x - market.wind * 11, y - 7);
    }
    ctx.stroke();
  }
  ctx.restore();
}
