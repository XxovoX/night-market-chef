import type { Game } from '../assets/scripts/game';

function label(ctx: CanvasRenderingContext2D, x: number, y: number, value: string, color: string) {
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = 'bold 23px sans-serif';
  ctx.lineJoin = 'round';
  ctx.lineWidth = 6;
  ctx.strokeStyle = '#2b131c';
  ctx.strokeText(value, x, y);
  ctx.fillStyle = color;
  ctx.fillText(value, x, y);
}

export function drawChengdu(ctx: CanvasRenderingContext2D, g: Game) {
  ctx.save();
  const wait = Math.ceil(g.tableReady - g.clock);
  for (let i = 0; i < g.teaTables.length; i++) {
    const { x, y, label: name } = g.teaTables[i];
    const color = i ? '#99f8dd' : '#ffd280';
    ctx.globalAlpha = wait > 0 ? 0.64 : 1;
    ctx.fillStyle = i ? '#144541' : '#80221a';
    ctx.strokeStyle = color;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(x, y, 54, 0, 2 * Math.PI);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.ellipse(x, y - 16, 25, 9, 0, 0, Math.PI * 2);
    ctx.fillStyle = i ? '#45a683' : '#f64219';
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(x, y - 16, 25, 0, Math.PI);
    ctx.stroke();
    for (let j = -1; j <= 1; j++) {
      const u = x + j * 11, v = y - 30 + Math.sin(g.clock * 4 + j) * 3;
      ctx.beginPath();
      ctx.moveTo(u, v);
      ctx.quadraticCurveTo(u - 6, v - 6, u, v - 12);
      ctx.stroke();
    }
    label(ctx, x, y + 27, wait > 0 ? wait + '秒' : name, color);
  }
  ctx.restore();
}

// 在菜品弹道之上标出实际判定线和收缩倒计时，另用文字区分进出方向。
export function drawFace(ctx: CanvasRenderingContext2D, g: Game) {
  if (!g.face) return;
  const { red, x, y, r, left } = g.face;
  const color = red ? '#ff9270' : '#87ffed';
  ctx.save();
  ctx.beginPath();
  ctx.arc(x, y, r, 0, 2 * Math.PI);
  ctx.fillStyle = red ? 'rgba(242,30,14,.26)' : 'rgba(12,193,156,.23)';
  ctx.fill();
  ctx.strokeStyle = '#281324';
  ctx.lineWidth = 9;
  ctx.stroke();
  ctx.strokeStyle = color;
  ctx.lineWidth = 5;
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(x, y, r - 10, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * left / 1.6);
  ctx.strokeStyle = '#fffadc';
  ctx.stroke();
  label(ctx, x, y - 62, red ? '红脸 · 出圈' : '青脸 · 入圈', color);
  ctx.restore();
}
