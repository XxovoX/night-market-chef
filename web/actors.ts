import type { Game, Thing } from '../assets/scripts/game';
import type { SpritePack } from './battle-assets';
export function applyPose(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  angle: number,
  sx = 1,
  sy = 1,
  base?: DOMMatrix,
) {
  if (base) {
    const c = Math.cos(angle),
      s = Math.sin(angle);
    ctx.setTransform(
      base.a * c * sx,
      base.d * s * sx,
      -base.a * s * sy,
      base.d * c * sy,
      base.e + base.a * x,
      base.f + base.d * y,
    );
  } else if (typeof ctx.transform === 'function') {
    const c = Math.cos(angle),
      s = Math.sin(angle);
    ctx.transform(c * sx, s * sx, -s * sy, c * sy, x, y);
  } else {
    ctx.translate(x, y);
    if (angle) ctx.rotate(angle);
    if (sx !== 1 || sy !== 1) ctx.scale(sx, sy);
  }
}

// 每行六格，三行分别是出招、受击、吃饱或收摊。两城只替换当地的三位。
export function actorId(kind: number, wuhan: boolean) {
  if (wuhan && (kind === 0 || kind === 1 || kind === 7)) return kind === 7 ? 11 : kind + 9;
  return kind === 8 ? -1 : kind === 9 ? 8 : kind;
}
export const enum Pose {
  Rest = -1,
  Act,
  Hit,
  Finish,
  Step,
}
type Brush = CanvasRenderingContext2D;

// 每秒步数、腾空高度、摆幅、向前倾角、受击后仰、离场高度。按动作图列序。
const gait = [
  [2.6, 2.0, 0.056, 0.05, 0.16, 10], // 提包赶路
  [3.5, 4.5, 0.09, 0.02, 0.13, 15], // 学生跨步
  [2.9, 2.7, 0.07, -0.03, 0.17, 12], // 举杆
  [3.8, 1.8, 0.09, -0.04, 0.22, 8], // 怕辣碎步
  [5.2, 3.2, 0.04, 0.16, 0.12, 14], // 骑手
  [1.8, 3.5, 0.09, -0.03, 0.11, 7], // 大胃王
  [2.2, 6.5, 0.11, 0.05, 0.26, 12], // 橘猫
  [2.1, 2.2, 0.055, -0.05, 0.08, 9], // 博主
  [4.2, 2.2, 0.08, 0.13, 0.19, 13], // 探子
  [4.4, 4.0, 0.04, 0.08, 0.14, 11], // 赶路人
  [2.3, 3.0, 0.14, 0, 0.12, 15], // 晨练客
  [1.6, 2.3, 0.06, 0.04, 0.08, 4], // 热干面宗师
];

function phase(e: Thing, id: number, age: number) {
  let speed = gait[id][0];
  if (e.fire > 0) speed *= 1.5;
  else if (e.slow > 0) speed *= 0.72;
  else if (id === 9 && !e.mark) {
    // 每轮最后一段停步嗦面，跨周期时保持脚步连续。
    age = Math.floor(age / 2.4) * 2 + Math.min(age % 2.4, 1.8) + Math.max(0, (age % 2.4) - 1.8) / 3;
  }
  return age * speed + e.id * 0.37;
}
export function stride(e: Thing, id: number) {
  if (id < 0 || e.wait > 0) return 0;
  const age = e.impact > 0.18 - e.impactHold ? e.impactAge : e.age;
  return phase(e, id, age);
}

function guestAction(e: Thing, g: Game, id: number, step: number) {
  if (id < 0 || e.flash > 0) return Pose.Rest;
  // 蓄力时优先显示架势，命中仍有闪白和方向后坐，不让连击遮住预警。
  const aiming =
    (e.kind === 7 && (e.dash > 0 || e.wait > 0 || g.cameraShot || g.bossInvuln > 0 || g.bossBulletCd <= 0.45)) ||
    (e.kind === 2 && (e.wait > 0 || e.dash > 0)) ||
    (e.kind === 4 && e.wait > 0 && e.wait < 0.15);
  if (aiming) return Pose.Act;
  if (e.impact > 0.042) return Pose.Hit;
  if (e.fire > 0 || e.slow > 0) return Pose.Rest;
  const up = step % 1 > 0.24 && step % 1 < 0.86;
  switch (id) {
    case 0:
    case 1:
    case 3: {
      const dx = e.x - g.player.x,
        dy = e.y - g.player.y;
      return e.mark === 1 || dx * dx + dy * dy < 132 * 132 ? Pose.Act : Pose.Rest;
    }

    case 4:
      return e.wait <= 0.15 ? Pose.Act : Pose.Rest;
    case 5: {
      const due = (e.next || 2.8) - e.age;
      return (due >= 0 && due < 0.36 && Math.hypot(e.x - g.player.x, e.y - g.player.y) <= 420) || due > 4.54
        ? Pose.Act
        : Pose.Rest;
    }
    case 6:
      return up ? Pose.Act : Pose.Rest;

    case 8:
      return e.age % 1.4 < 0.48 ? Pose.Act : Pose.Rest;
    case 9:
      return !e.mark && e.age % 2.4 >= 1.8 ? Pose.Act : Pose.Rest;
    case 10:
      return Math.floor(e.age) % 2 ? Pose.Act : Pose.Rest;
    default:
      return Pose.Rest;
  }
}

export function guestPose(ctx: Brush, e: Thing, g: Game, flip: number, base?: DOMMatrix) {
  const id = actorId(e.kind, g.cityId === 'wuhan');
  const held = e.impact > 0.18 - e.impactHold;
  // 锁定冲刺和自拍方向后，即使摊主穿过身后也不转头。
  if (id === 4 || ((id === 7 || id === 11 || id === 2) && e.dash > 0) || e.mark === 1 || e.fire > 0)
    flip = Math.cos(e.angle) < 0 ? -1 : 1;
  const step = stride(e, id);
  const action = guestAction(e, g, id, step);
  const t = step % 1;
  const arc = 4 * t * (1 - t);
  const u = held ? 0 : 1 - e.impact / (0.18 - e.impactHold);
  const recoil = e.impact > 0 ? 6.75 * u * (1 - u) ** 2 : Math.sin(Math.min(1, e.squish / 0.16) * Math.PI);
  const push = id < 0 || held || e.impact <= 0 ? 0 : recoil * (e.kind === 7 ? 2 : e.impactHeavy ? 11 : 5);
  const x = held ? e.impactX : e.x + e.impactDirX * push;
  const y = held ? e.impactY : e.y + e.impactDirY * push;
  if (id < 0) {
    applyPose(ctx, x, y, 0, flip * (1 + recoil * 0.17), 1 - recoil * 0.16, base);
    return action;
  }
  const [, lift, swing, lean, flinch] = gait[id];
  let tilt = lean + Math.sin(step * Math.PI) * swing;
  let rise = lift * arc;
  let squash = 0.04 - arc * 0.065;
  if (e.wait > 0 && (id === 2 || id === 4 || e.kind === 7)) {
    // 瞄准时脚钉在地面，末段压低重心，拍客则向后仰。
    const load = 1 - Math.min(1, e.wait);
    tilt = id === 2 ? -0.16 * load : -0.09 + load * 0.27;
    squash = id === 2 ? -0.04 : load * 0.14;
    rise = -squash * e.r;
  } else if (e.kind === 7 && e.dash > 0) {
    tilt = id === 11 ? 0.24 : 0.18;
    rise = 2;
    squash = 0.07;
  } else if (e.kind === 7 && action === Pose.Act) {
    tilt = (id === 11 ? -0.15 : -0.09) + 0.07 * Math.sin(e.age * (g.enraged ? 26 : 13));
    rise += g.bossInvuln > 0 ? 8 * Math.sin((Math.PI * g.bossInvuln) / 1.5) : 3;
  } else if (id === 5 && action === Pose.Act) {
    tilt = e.next - e.age > 4 ? 0.18 : -0.18;
  } else if (id === 10) {
    tilt += Math.sin(e.age * Math.PI) * 0.12;
  } else if (id === 6) {
    tilt = (t - 0.5) * 0.42;
  }
  const knocked = held ? 0 : Math.max(-0.22, Math.min(0.22, e.kbx * 0.00085));
  squash += recoil * (e.kind === 7 ? 0.1 : 0.16);
  // 赶路人、打工人和大学生的跨步画朝右，其余角色道具朝左。
  const mirror = id === 0 || id === 9 || (id === 1 && action === Pose.Act) ? flip : -flip;
  applyPose(ctx, x, y - rise, (tilt - recoil * flinch) * flip + knocked, mirror * (1 + squash), 1 - squash, base);
  if (action === Pose.Rest && !held && e.flash <= 0 && e.fire <= 0 && e.slow <= 0 && e.wait <= 0 && id !== 6)
    return Pose.Step + (Math.floor(step * 2) % 4);
  return action;
}

export function leaveHop(e: Thing, g: Game, elapsed: number) {
  const id = actorId(e.kind, g.cityId === 'wuhan');
  const t = Math.max(0, elapsed - e.impactHold - 0.08);
  if (id < 0) return 0;
  if (e.kind === 7) return gait[id][5] * Math.sin(Math.PI * Math.min(1, t / 0.43));
  const p = (t * (id === 5 ? 2.4 : id === 6 ? 2.8 : 3.3)) % 1;
  return gait[id][5] * 4 * p * (1 - p) * (1 - t * 0.5);
}

function frame(ctx: Brush, sheet: HTMLImageElement | undefined, col: number, row: Pose, size: number) {
  if (!sheet || row === Pose.Rest) return false;
  const cell = (sheet.naturalWidth || sheet.width) / 6;
  if (!cell) return false;
  ctx.drawImage(sheet, col * cell, row * cell, cell, cell, -size / 2, -size / 2, size, size);
  return true;
}

// 以 192 格原画标注两腿范围、分界、膝高和步幅。坐姿猫用扑跳，不拆腿。
// 手提包、裙边、扇子和围裙保留在上身层，脚在衣摆下面交替落地。
const feet = [
  [82, 93, 113, 155, 7],
  [65, 94, 124, 156, 10],
  [85, 109, 137, 158, 6],
  [71, 96, 119, 163, 5],
  [70, 108, 154, 161, 6],
  [74, 105, 143, 170, 5],
  null,
  [72, 105, 134, 155, 7],
  [75, 101, 135, 163, 6],
  [46, 102, 174, 154, 7],
  [22, 100, 185, 161, 6],
  [21, 99, 188, 171, 4],
];

export class Footsteps {
  private ready = 0;
  constructor(private sheet: HTMLCanvasElement) {}

  bake(img: HTMLImageElement, kind: number, wuhan: boolean) {
    const id = actorId(kind, wuhan);
    const legs = feet[id];
    const ctx = this.sheet.getContext('2d');
    if (!legs || !ctx) return;
    const [left, mid, right, knee, travel] = legs;
    const side = this.sheet.width / 4;
    const scale = (img.naturalWidth || img.width) / 192;
    const part = (l: number, t: number, r: number, b: number) => {
      ctx.drawImage(img, l * scale, t * scale, (r - l) * scale, (b - t) * scale, l, t, r - l, b - t);
    };
    // 左脚着地、右脚提膝、右脚着地、左脚提膝。逐帧绘制只需一次取图。
    for (let i = 0; i < 4; i++) {
      ctx.save();
      ctx.translate(i * side + 1, kind * side + 1);
      ctx.scale((side - 2) / 192, (side - 2) / 192);
      for (let leg = 0; leg < 2; leg++) {
        const l = leg ? mid : left,
          r = leg ? right : mid;
        const lead = leg === i >> 1;
        const dx = i % 2 ? 0 : (lead ? 0.6 : -0.6) * travel;
        const dy = i % 2 && !lead ? travel : 0;
        ctx.save();
        ctx.translate((l + r) / 2, knee - dy);
        ctx.rotate(-dx / (192 - knee));
        ctx.translate(-(l + r) / 2, -knee);
        part(l, knee - 4, r, 192);
        ctx.restore();
      }
      part(0, 0, 192, knee);
      part(0, knee, left, 192);
      part(right, knee, 192, 192);
      ctx.restore();
    }
    this.ready |= 1 << kind;
  }

  draw(ctx: Brush, kind: number, index: number, size: number) {
    if (!(this.ready & (1 << kind))) return false;
    const side = this.sheet.width / 4;
    ctx.drawImage(this.sheet, index * side, kind * side, side, side, -size / 2, -size / 2, size, size);
    return true;
  }
}

// 仅转动车轮内圈，外沿、轮轴和车身保持在原画位置。
const hubs = [
  [[128, 165, 17]],
  [
    [41, 166, 13],
    [141, 166, 12],
  ],
  [
    [56, 170, 12],
    [135, 168, 15],
  ],
  [
    [40, 160, 17],
    [133, 167, 13],
  ],
  [
    [49, 170, 12],
    [137, 169, 13],
  ],
  [
    [62, 171, 10],
    [112, 170, 10],
  ],
];
function spinWheels(ctx: Brush, img: HTMLImageElement, id: number, angle: number) {
  if (typeof ctx.clip !== 'function') return;
  for (const [px, py, r] of hubs[id]) {
    const x = ((px - 96) * 116) / 192,
      y = ((py - 96) * 116) / 192;
    ctx.save();
    ctx.translate(x, y);
    ctx.beginPath();
    ctx.arc(0, 0, (r * 116) / 192, 0, Math.PI * 2);
    ctx.clip();
    ctx.rotate(angle);
    ctx.drawImage(img, -58 - x, -58 - y, 116, 116);
    ctx.restore();
  }
}

const cartMotion = [
  // 侧倾、颠簸频率、颠簸高度、受击后仰
  [0.09, 2, 1.8, 0.13],
  [0.12, 2.5, 2.4, 0.21],
  [0.055, 1.5, 1, 0.11],
  [0.065, 1, 1.3, 0.09],
  [0.08, 1.8, 1.6, 0.14],
  [0.13, 2.8, 3, 0.25],
];

export class Actors {
  steps?: Footsteps;
  guests?: HTMLImageElement;
  special?: HTMLImageElement;
  chefs?: HTMLImageElement;
  private player?: Game['player'];
  private downAt = -1;
  private down = 0;
  private hurtAt = -1;
  private previousHurt = 0;

  // 耐心耗尽后引擎已停，用画面时钟播放趴台再显示弹窗。
  update(g: Game, now: number) {
    if (this.player !== g.player) {
      this.player = g.player;
      this.hurtAt = this.downAt = -1;
      this.previousHurt = 0;
    }
    if (g.hp > 0 && this.downAt >= 0) this.hurtAt = -1;
    else if (g.hurt > this.previousHurt) this.hurtAt = g.clock;
    this.previousHurt = g.hurt;
    if (g.hp > 0 || (!g.pendingRevive && g.result !== '忙不过来')) this.downAt = -1;
    else if (this.downAt < 0) this.downAt = now;
    this.down = this.downAt < 0 ? 0 : Math.min(1, (now - this.downAt) / 250);
    return this.downAt >= 0 && this.down < 1;
  }

  guest(ctx: Brush, e: Thing, g: Game, row: Pose, size: number) {
    // 变脸班主沿用动作位移，面具由当前判定决定，不能被杭州首领的动作帧覆盖。
    if (g.cityId === 'chengdu' && e.kind === 7) return false;
    const id = actorId(e.kind, g.cityId === 'wuhan');
    if (id < 0) return false;
    if (row >= Pose.Step) return this.steps?.draw(ctx, e.kind, row - Pose.Step, size) || false;
    return frame(ctx, id < 6 ? this.guests : this.special, id % 6, row, size);
  }

  fed(ctx: Brush, e: Thing, g: Game, elapsed: number, hop: number, pack: SpritePack) {
    const t = Math.max(0, elapsed - e.impactHold);
    const id = actorId(e.kind, g.cityId === 'wuhan');
    const hit = t < (e.kind === 7 ? 0.16 : 0.08);
    const turn =
      id === 6
        ? 0.48 * Math.sin(t * 10)
        : id === 11
          ? 0.11 * Math.sin(t * 8)
          : id === 7
            ? -0.15 * Math.sin(t * 6)
            : hop * (e.id % 2 ? 0.012 : -0.012);
    const squash = hit ? t * 0.92 : hop * -0.004;
    applyPose(ctx, 0, -hop, turn, (Math.cos(e.angle) < 0 ? -1 : 1) * (1 + squash), 1 - squash);
    const size = e.r * 2.55;
    if (elapsed >= e.impactHold && this.guest(ctx, e, g, hit ? Pose.Hit : Pose.Finish, size)) return;
    ctx.drawImage((elapsed < e.impactHold ? pack.flash : pack.fed) || pack.base, -size / 2, -size / 2, size, size);
  }

  companion(ctx: Brush, g: Game, cat: HTMLImageElement) {
    const age = 4 - g.cat;
    const angle = age * 4;
    const p = (age * 3.2) % 1;
    const leap = 4 * p * (1 - p);
    ctx.translate(g.player.x + Math.cos(angle) * 66, g.player.y + Math.sin(angle) * 66 - leap * 8);
    ctx.save();
    ctx.rotate((p - 0.5) * 0.38);
    if (Math.sin(angle) < 0) ctx.scale(-1, 1);
    if (!frame(ctx, this.special, 0, g.cat < 0.28 ? Pose.Finish : Pose.Act, 48)) ctx.drawImage(cat, -24, -24, 48, 48);
    ctx.restore();
  }

  cart(ctx: Brush, g: Game, wheel: number, pack: SpritePack) {
    const id = g.characterId;
    const move = Math.min(1, Math.hypot(g.moveVx, g.moveVy));
    const age = g.clock - this.hurtAt;
    const cast = g.dashTrail > 0 || (g.fever > 0 && g.feverDuration - g.fever < 0.38);
    let row = Pose.Rest;
    const [turn, rate, bounce, kick] = cartMotion[id];
    let lean = g.moveVx * turn;
    let lift = move * Math.sin(wheel * rate) * bounce;
    lift += (1 - move) * Math.sin(g.clock * (id === 5 ? 4 : 2.5) + id) * 1.25;
    let squash = 0;
    if (this.downAt >= 0) {
      const p = this.down;
      row = p < 0.28 ? Pose.Hit : Pose.Finish;
      lift = Math.sin(Math.PI * p * 2) * 4 - p * 4;
      lean = -0.14 * Math.sin(p * Math.PI);
      squash = 0.16 * Math.max(0, 1 - Math.abs(p - 0.58) * 3);
    } else if (this.hurtAt >= 0 && age < 0.24) {
      row = Pose.Hit;
      const k = Math.sin((Math.PI * age) / 0.24);
      lean -= kick * k;
      lift += k * (id === 5 ? 8 : 4);
      squash = k * 0.09;
    } else if (cast || (id === 5 && g.bellTimer > 0)) {
      row = Pose.Act;
      const p = g.dashTrail > 0 ? 1 - g.dashTrail / 0.26 : Math.min(1, (g.feverDuration - g.fever) / 0.38);
      const k = Math.sin(p * Math.PI);
      switch (id) {
        case 0:
          lean -= 0.18 * k;
          lift += 10 * k;
          break;
        case 1:
          lean += 0.21 * k;
          lift += 5 * k;
          break;
        case 2:
          lean -= 0.08 * k;
          lift += 3 * k;
          break;
        case 3:
          lean += Math.cos(g.facing) * 0.24 * k;
          squash = 0.14 * k;
          break;
        case 4:
          lean -= 0.14 * k;
          lift += 7 * k;
          break;
        case 5:
          lean += 0.16 * Math.sin(g.bellTimer * 22);
          lift += Math.abs(Math.sin(g.bellTimer * 11)) * 6;
          break;
      }
    }
    applyPose(ctx, 0, -lift, lean, 1 + squash, 1 - squash);
    if (row === Pose.Hit && this.downAt < 0 && age < 0.045 && pack.flash) ctx.drawImage(pack.flash, -58, -58, 116, 116);
    else if (!frame(ctx, this.chefs, id, row, 116)) {
      ctx.drawImage(pack.base, -58, -58, 116, 116);
      if (move > 0.05) spinWheels(ctx, pack.base, id, wheel);
    }
  }
}
