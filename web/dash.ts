import type { Game } from '../assets/scripts/game';

type Point = { x: number; y: number };
export const dashButton = (width: number, height: number) => ({ x: width - 104, y: height - 122, r: 78 });

// 坐标统一使用 750 设计宽度。技能拖动与移动摇杆各自跟踪一根手指。
export class DashGesture {
  private button?: Point & { id: number; dragged: boolean };
  private swipe?: Point & { id: number; at: number };
  direction?: Point;

  begin(id: number, p: Point) {
    if (this.button) return false;
    this.button = { id, x: p.x, y: p.y, dragged: false };
    this.swipe = undefined;
    return true;
  }

  move(id: number, p: Point) {
    const b = this.button;
    if (!b || b.id !== id) return;
    const x = p.x - b.x, y = p.y - b.y;
    const len = Math.hypot(x, y);
    if (len >= 22) b.dragged = true;
    this.direction = b.dragged && len > 14 ? { x, y } : undefined;
  }

  release(id: number, p: Point, fire: (aim?: Point) => void) {
    if (!this.button || this.button.id !== id) return;
    this.move(id, p);
    const aim = this.direction;
    const cancel = this.button.dragged && !aim;
    this.cancel(id);
    if (!cancel) fire(aim);
  }

  // 仅在短促划动后抬指时触发，长按走位、短距离滑动和系统取消都不消耗技能。
  startSwipe(id: number, p: Point, at: number) {
    if (!this.button) this.swipe = { id, x: p.x, y: p.y, at };
  }

  endSwipe(id: number, p: Point, at: number, fire: (aim: Point) => void) {
    const s = this.swipe;
    if (!s || s.id !== id) return;
    this.swipe = undefined;
    const x = p.x - s.x, y = p.y - s.y;
    if (at - s.at <= 180 && Math.hypot(x, y) >= 132) fire({ x, y });
  }

  cancel(id?: number) {
    if (id === undefined || this.button?.id === id) this.button = this.direction = undefined;
    if (id === undefined || this.swipe?.id === id) this.swipe = undefined;
  }

  draw(ctx: CanvasRenderingContext2D, game: Game) {
    if (!this.direction || game.dashCd > 0) return;
    const { x, y } = game.player;
    const target = game.dashTarget(this.direction.x, this.direction.y);
    const a = Math.atan2(this.direction.y, this.direction.x);
    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    const len = Math.hypot(target.x - x, target.y - y);
    if (len > 22) {
      ctx.moveTo(x, y);
      ctx.lineTo(target.x - 22 * Math.cos(a), target.y - 22 * Math.sin(a));
    }
    ctx.moveTo(target.x + 22, target.y);
    ctx.arc(target.x, target.y, 22, 0, Math.PI * 2);
    ctx.translate(target.x, target.y);
    ctx.rotate(a);
    ctx.moveTo(-8, -10);
    ctx.lineTo(6, 0);
    ctx.lineTo(-8, 10);
    ctx.strokeStyle = '#422317';
    ctx.lineWidth = 12;
    ctx.stroke();
    ctx.strokeStyle = '#ffe588';
    ctx.lineWidth = 6;
    ctx.stroke();
    ctx.restore();
  }
}

export const dashGesture = new DashGesture();
