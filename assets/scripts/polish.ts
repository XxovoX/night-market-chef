import { FrameBudget } from '../../web/frame-budget';
import { drawShard } from '../../web/combat-fx';
import { EffectKind, SoundEvent, TAU } from './game';

export const DISH_ICONS = [
  './sprites/icons/dish_0.png',
  './sprites/icons/dish_1.png',
  './sprites/icons/dish_2.png',
  './sprites/icons/dish_3.png',
  './sprites/icons/dish_4.png',
  './sprites/icons/dish_5.png',
  './sprites/icons/dish_6.png',
  './sprites/icons/dish_7.png',
];
export const SPICE_ICONS = [
  './sprites/icons/spice_0.png',
  './sprites/icons/spice_1.png',
  './sprites/icons/spice_2.png',
  './sprites/icons/spice_3.png',
  './sprites/icons/spice_4.png',
  './sprites/icons/spice_5.png',
  './sprites/icons/spice_6.png',
  './sprites/icons/spice_7.png',
];
export const ADV_SPICE_ICONS = [
  './sprites/icons/spice_8.png',
  './sprites/icons/spice_9.png',
  './sprites/icons/spice_10.png',
  './sprites/icons/spice_11.png',
  './sprites/icons/spice_12.png',
  './sprites/icons/spice_13.png',
  './sprites/icons/spice_14.png',
  './sprites/icons/spice_15.png',
];
export const CHEF_ICONS = [
  './sprites/icons/chef_0.png',
  './sprites/icons/chef_1.png',
  './sprites/icons/chef_2.png',
  './sprites/icons/chef_3.png',
  './sprites/icons/chef_4.png',
  './sprites/icons/chef_5.png',
];
export const CHEF_CARTS = [
  './sprites/cart.png',
  './sprites/cart_1.png',
  './sprites/cart_2.png',
  './sprites/cart_3.png',
  './sprites/cart_4.png',
  './sprites/cart_5.png',
];
export const BUFF_ICONS: Record<string, string> = {
  buff_chili_oil: './sprites/icons/buff_0.png',
  buff_plum_juice: './sprites/icons/buff_1.png',
  buff_wok_ember: './sprites/icons/buff_2.png',
  buff_spice_pack: './sprites/icons/buff_3.png',
  buff_iron_lid: './sprites/icons/buff_4.png',
};
export const MOD_ICONS = [
  './sprites/icons/ui_fire.png',
  './sprites/icons/ui_wheel.png',
  './sprites/icons/ui_horn.png',
  './sprites/icons/ui_lantern.png',
  './sprites/icons/ui_book.png',
  './sprites/icons/ui_cart.png',
];
export const UI_ICONS = {
  coin: './sprites/icons/ui_coin.png',
  book: './sprites/icons/ui_book.png',
  cart: './sprites/icons/ui_cart.png',
  fire: './sprites/icons/ui_fire.png',
  ladle: './sprites/icons/ui_ladle.png',
  lock: './sprites/icons/ui_lock.png',
  soundOn: './sprites/icons/ui_sound_on.png',
  soundOff: './sprites/icons/ui_sound_off.png',
  drink: './sprites/icons/ui_drink.png',
  redpacket: './sprites/icons/ui_redpacket.png',
  stamp: './sprites/ui/stamp_seal.png',
};

// 离线网页直接解码包内音频，避免 file 协议下读取相对路径被浏览器拦截。
declare const __PACKED_AUDIO__: Record<string, string> | undefined;
export const AUDIO_FILES = {
  noodles: './audio/sfx_noodles.m4a',
  master: './audio/sfx_master.m4a',
  ember: './audio/sfx_ember.m4a',
  bamboo: './audio/sfx_bamboo.m4a',
  oil: './audio/sfx_oil.m4a',
  bounce: './audio/sfx_bounce.m4a',
  steel: './audio/sfx_steel.m4a',
  tea: './audio/sfx_tea.m4a',
  bubble: './audio/sfx_bubble.m4a',
  glass: './audio/sfx_glass.m4a',
  gong: './audio/sfx_gong.m4a',
  puff: './audio/sfx_puff.m4a',
  bgm: './audio/bgm_nightmarket.m4a',
  boss: './audio/bgm_boss_live.m4a',
  dash: './audio/sfx_dash.m4a',
  sizzle: './audio/sfx_sizzle.m4a',
  coin: './audio/sfx_coin.m4a',
  boom: './audio/sfx_boom.m4a',
  firework: './audio/sfx_firework.m4a',
  fever: './audio/sfx_fever.m4a',
  victory: './audio/sfx_victory.m4a',
} as const;
export type AudioKey = keyof typeof AUDIO_FILES;
const dishHits: readonly AudioKey[] = ['ember', 'bamboo', 'oil', 'bounce', 'steel', 'tea', 'bubble', 'glass'];

type Shape = 'dot' | 'ring' | 'heart' | 'smoke' | 'spark';

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  max: number;
  size: number;
  color: string;
  shape: Shape;
  gravity: number;
}

export class FxPool {
  private list: Particle[] = [];
  readonly budget = new FrameBudget();
  private readonly free: Particle[] = [];

  sampleFrame(ms: number) {
    this.budget.sample(ms);
    this.trimParticles();
  }

  trimParticles() {
    while (this.list.length > this.budget.limit) this.free.push(this.list.pop()!);
  }

  reset() {
    this.budget.reset();
    this.replaceIdx = 0;
    while (this.list.length) this.free.push(this.list.pop()!);
  }
  releaseTextures() {
    if (this.shardSheet) this.shardSheet.width = this.shardSheet.height = 1;
    this.shardSheet = undefined;
    this.shards.clear();
    for (const texture of this.texCache.values()) texture.width = texture.height = 1;
    this.texCache.clear();
  }

  private replaceIdx = 0;
  private texCache = new Map<string, HTMLCanvasElement>();

  // 速度方向按 32 个角度取样，亮心和尖尾合成一次贴图。仅缓存实际用过的颜色和宽高比。
  private shardSheet?: HTMLCanvasElement;
  private readonly shards = new Map<string, number>();
  private drawSpark(ctx: CanvasRenderingContext2D, p: Particle, t: number) {
    if (typeof document === 'undefined') {
      drawShard(ctx, p.x, p.y, p.vx, p.vy, p.size, p.color, t);
      return;
    }
    const length = Math.hypot(p.vx, p.vy) * 0.061;
    const ratio = Math.max(1, Math.min(8, Math.round(p.size * 0.46 * 8 / length)));
    const direction = Math.round(Math.atan2(p.vy, p.vx) * 32 / TAU) & 31;
    const key = p.color + '|' + (ratio * 64 + direction + (t > 0.46 ? 0 : 32));
    let index = this.shards.get(key);
    if (!this.shardSheet) {
      this.shardSheet = document.createElement('canvas');
      this.shardSheet.width = this.shardSheet.height = 768;
    }
    // 每格 24×24，仅在首次遇到这个方向、颜色及亮度时画一格。
    if (index === undefined) {
      index = this.shards.size;
      if (index === 1024) {
        const oldest = this.shards.keys().next().value!;
        index = this.shards.get(oldest)!;
        this.shards.delete(oldest);
      }
      const g = this.shardSheet.getContext('2d')!;
      const x = (index % 32) * 24, y = Math.floor(index / 32) * 24;
      const a = direction * TAU / 32;
      const life = t > 0.46 ? 1 : 0.4;
      const speed = 10 / (life * 0.061);
      g.clearRect(x, y, 24, 24);
      drawShard(g, x + 12, y + 12, Math.cos(a) * speed, Math.sin(a) * speed,
        10 * ratio / (8 * 0.46 * life), p.color, life);
      this.shards.set(key, index);
    }
    const r = length * t * 1.2;
    ctx.drawImage(this.shardSheet, (index % 32) * 24, Math.floor(index / 32) * 24, 24, 24,
      p.x - r, p.y - r, r * 2, r * 2);
  }

  private getTex(shape: 'ring' | 'smoke' | 'spark' | 'dot', color: string): HTMLCanvasElement | null {
    if (typeof document === 'undefined') return null;
    const key = `${shape}|${color}`;
    const hit = this.texCache.get(key);
    if (hit) return hit;
    const size = shape === 'ring' || shape === 'smoke' ? 64 : shape === 'spark' ? 48 : 32;
    const oldest = this.texCache.size >= 64 ? this.texCache.keys().next().value : undefined;
    const c = oldest ? this.texCache.get(oldest)! : document.createElement('canvas');
    if (oldest) this.texCache.delete(oldest);
    c.width = c.height = size;
    const g = c.getContext('2d');
    if (!g) return null;
    const half = size / 2;
    if (shape === 'ring') {
      // 柔和羽化冲击光波环（替代生硬细圆线）
      const gr = g.createRadialGradient(half, half, half * 0.48, half, half, half);
      gr.addColorStop(0, 'rgba(255,255,255,0)');
      gr.addColorStop(0.38, 'rgba(255,255,255,0)');
      gr.addColorStop(0.68, color);
      gr.addColorStop(0.84, '#fffdf4');
      gr.addColorStop(0.94, color);
      gr.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = gr;
      g.fillRect(0, 0, size, size);
    } else if (shape === 'smoke') {
      // 柔和羽化锅气/烟雾团
      const gr = g.createRadialGradient(half, half, 0, half, half, half);
      gr.addColorStop(0, color);
      gr.addColorStop(0.52, color);
      gr.addColorStop(1, 'rgba(255,248,236,0)');
      g.fillStyle = gr;
      g.fillRect(0, 0, size, size);
    } else if (shape === 'spark') {
      // 柔光外晕 + 中心白热微芒（无硬锯齿感）
      const glow = g.createRadialGradient(half, half, 0, half, half, half);
      glow.addColorStop(0, '#ffffff');
      glow.addColorStop(0.28, color);
      glow.addColorStop(0.65, color);
      glow.addColorStop(1, 'rgba(255,220,120,0)');
      g.globalAlpha = 0.65;
      g.fillStyle = glow;
      g.fillRect(0, 0, size, size);
      g.globalAlpha = 1;
      const core = g.createRadialGradient(half, half, 0, half, half, half * 0.56);
      core.addColorStop(0, '#ffffff');
      core.addColorStop(0.45, color);
      core.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = core;
      g.beginPath();
      g.ellipse(half, half, half * 0.9, half * 0.22, 0, 0, TAU);
      g.fill();
      g.beginPath();
      g.ellipse(half, half, half * 0.22, half * 0.9, 0, 0, TAU);
      g.fill();
    } else {
      // 晶莹柔边红油珠 / 火星粒
      const glow = g.createRadialGradient(half, half, 0, half, half, half);
      glow.addColorStop(0, '#fff7dc');
      glow.addColorStop(0.38, color);
      glow.addColorStop(0.75, color);
      glow.addColorStop(1, 'rgba(255,140,60,0)');
      g.fillStyle = glow;
      g.fillRect(0, 0, size, size);
    }
    this.texCache.set(key, c);
    return c;
  }

  spawn(
    x: number,
    y: number,
    vx: number,
    vy: number,
    life: number,
    size: number,
    color: string,
    shape: Shape = 'dot',
    gravity = 0
  ) {
    let slot: Particle;
    if (this.list.length >= this.budget.limit) {
      slot = this.list[this.replaceIdx % this.list.length];
      this.replaceIdx = (this.replaceIdx + 1) % this.list.length;
    } else {
      const recycled = this.free.pop();
      if (!recycled) {
        this.list.push({ x, y, vx, vy, life, max: life, size, color, shape, gravity });
        return;
      }
      slot = recycled;
      this.list.push(slot);
    }
    slot.x = x;
    slot.y = y;
    slot.vx = vx;
    slot.vy = vy;
    slot.life = slot.max = life;
    slot.size = size;
    slot.color = color;
    slot.shape = shape;
    slot.gravity = gravity;
  }

  trigger(kind: EffectKind, x: number, y: number, weaponIdx = 0) {
    if (kind === 'hit') {
      // 统一清脆命中闪花核心：确保每一发武器打中食客都有干脆的视觉冲击点
      if (weaponIdx !== 2) this.spawn(x, y, 0, 0, 0.12, 20, '#fff4cc', 'ring');
      this.spawn(x, y, (Math.random() - 0.5) * 60, (Math.random() - 0.5) * 60, 0.16, 7.5, '#ffe066', 'spark');
      // 分武器差异化命中打击感反馈
      if (weaponIdx === 1) {
        this.spawn(x, y, 0, -26, 0.28, 13, 'rgba(255,248,236,0.62)', 'smoke');
        this.spawn(x, y, 0, 0, 0.18, 28, '#f5d08a', 'ring');
      } else if (weaponIdx === 2) {
        for (let i = 0; i < 4; i++) {
          const a = Math.random() * TAU;
          this.spawn(x, y, Math.cos(a) * 140, Math.sin(a) * 130 - 94, 0.28, 5.2, i ? '#ff8138' : '#fff7bb', 'spark', 270);
        }
        this.spawn(x, y - 8, 0, -65, 0.38, 12, 'rgba(255, 227, 174, 0.46)', 'smoke');
      } else if (weaponIdx === 3) {
        this.spawn(x, y, 0, 0, 0.22, 40, '#ffe066', 'ring');
        this.spawn(x, y, 0, 0, 0.14, 22, '#ffffff', 'ring');
        for (let i = 0; i < 7; i++) {
          const a = Math.random() * TAU;
          const sp = 120 + Math.random() * 110;
          this.spawn(x, y, Math.cos(a) * sp, Math.sin(a) * sp, 0.26, 6, i % 2 === 0 ? '#fff5c0' : '#ffb347', 'spark');
        }
      } else if (weaponIdx === 4) {
        for (let i = 0; i < 6; i++) {
          const a = Math.random() * TAU;
          this.spawn(x, y, Math.cos(a) * 155, Math.sin(a) * 155, 0.24, 6.2, '#acfbff', 'spark');
        }
      } else if (weaponIdx === 5) {
        for (let i = 0; i < 5; i++) {
          const a = Math.random() * TAU;
          this.spawn(x, y, Math.cos(a) * 130, Math.sin(a) * 130, 0.22, 4.8, '#73f4ff', 'spark');
        }
      } else if (weaponIdx === 6) {
        this.spawn(x, y, 0, 0, 0.28, 42, '#4ade80', 'ring');
      } else if (weaponIdx === 7) {
        for (let i = 0; i < 5; i++) {
          const a = Math.random() * TAU;
          this.spawn(x, y, Math.cos(a) * 110, Math.sin(a) * 110, 0.28, 6.5, '#ff80af', 'spark');
        }
      } else {
        for (let i = 0; i < 4; i++) {
          const a = Math.random() * TAU;
          const sp = 105 + Math.random() * 135;
          this.spawn(x, y, Math.cos(a) * sp, Math.sin(a) * sp, 0.24, 5, i === 0 ? '#fff3b0' : '#ff9f43', 'spark');
        }
      }
    } else if (kind === 'crit') {
      if (weaponIdx !== 2) this.spawn(x, y, 0, 0, 0.2, 38, '#ffe066', 'ring');
      for (let i = 0; i < 9; i++) {
        const a = (TAU * i) / 9 + Math.random() * 0.3;
        const sp = 130 + Math.random() * 155;
        this.spawn(x, y, Math.cos(a) * sp, Math.sin(a) * sp, 0.34, 7, i % 2 === 0 ? '#fff8d6' : '#ffe066', 'spark');
      }
    } else if (kind === 'fed') {
      this.spawn(x, y - 4, 0, 0, 0.24, 30, 'rgba(255, 214, 102, 0.72)', 'ring');
      for (let i = 0; i < 5; i++) {
        const vx = (Math.random() - 0.5) * 105;
        const vy = -72 - Math.random() * 82;
        this.spawn(
          x + (Math.random() - 0.5) * 18,
          y - 8,
          vx,
          vy,
          0.62,
          i === 0 ? 9.5 : 6,
          i % 2 === 0 ? '#ff7aa2' : '#ffd65a',
          i === 0 ? 'heart' : 'spark',
          -20
        );
      }
    } else if (kind === 'pickup_xp') {
      this.spawn(x, y, 0, 0, 0.16, 28, 'rgba(125, 211, 252, 0.62)', 'ring');
      for (let i = 0; i < 3; i++) {
        const a = Math.random() * TAU;
        const sp = 55 + Math.random() * 65;
        this.spawn(x, y, Math.cos(a) * sp, Math.sin(a) * sp - 18, 0.24, 4.5, '#7dd3fc', 'spark');
      }
    } else if (kind === 'pickup_coin') {
      this.spawn(x, y, 0, 0, 0.18, 32, 'rgba(255, 214, 90, 0.78)', 'ring');
      for (let i = 0; i < 4; i++) {
        const a = Math.random() * TAU;
        const sp = 65 + Math.random() * 75;
        this.spawn(x, y, Math.cos(a) * sp, Math.sin(a) * sp - 24, 0.28, 5, '#ffe066', 'spark');
      }
    } else if (kind === 'boom') {
      this.spawn(x, y, 0, 0, 0.36, 122, '#ffd65a', 'ring');
      for (let i = 0; i < 16; i++) {
        const a = (TAU * i) / 16 + Math.random() * 0.2;
        const sp = 140 + Math.random() * 160;
        this.spawn(x, y, Math.cos(a) * sp, Math.sin(a) * sp, 0.42, 6, i % 2 ? '#ff8a3d' : '#ffe066', 'spark');
      }
    } else if (kind === 'fever' || kind === 'evo') {
      this.spawn(x, y, 0, 0, 0.5, 168, kind === 'evo' ? '#ffd65a' : '#ff7b3b', 'ring');
      for (let i = 0; i < 24; i++) {
        const a = (TAU * i) / 24;
        const sp = 160 + Math.random() * 190;
        this.spawn(x, y, Math.cos(a) * sp, Math.sin(a) * sp, 0.55, 7, i % 2 ? '#ffd65a' : '#ff6b4a', 'spark');
      }
    } else if (kind === 'dash') {
      this.spawn(x, y, 0, 0, 0.3, 130, '#ffd65a', 'ring');
      for (let i = 0; i < 12; i++) {
        const a = (TAU * i) / 12 + Math.random() * 0.2;
        const sp = 120 + Math.random() * 140;
        this.spawn(x, y, Math.cos(a) * sp, Math.sin(a) * sp, 0.32, 6, i % 2 ? '#ffe066' : '#ff8a3d', 'spark');
      }
    } else if (kind === 'hurt') {
      for (let i = 0; i < 6; i++) {
        const a = Math.random() * TAU;
        this.spawn(x, y, Math.cos(a) * 120, Math.sin(a) * 120, 0.28, 5, '#ff5252', 'dot');
      }
    }
  }

  emitSteam(x: number, y: number) {
    this.spawn(
      x + (Math.random() - 0.5) * 24,
      y - 18,
      (Math.random() - 0.5) * 18,
      -36 - Math.random() * 24,
      0.78,
      8 + Math.random() * 6,
      'rgba(255, 245, 232, 0.44)',
      'smoke'
    );
  }

  emitEmber(x: number, y: number) {
    this.spawn(
      x + (Math.random() - 0.5) * 32,
      y - 10,
      (Math.random() - 0.5) * 28,
      -52 - Math.random() * 38,
      0.48,
      3.5 + Math.random() * 2,
      Math.random() < 0.5 ? '#ff7b3b' : '#ffe066',
      'spark',
      -12
    );
  }

  emitWheelDust(x: number, y: number, vx = 0, vy = 0) {
    this.spawn(
      x + (Math.random() - 0.5) * 18,
      y + 24 + (Math.random() - 0.5) * 6,
      -vx * 0.25 + (Math.random() - 0.5) * 24,
      -vy * 0.25 - 10 - Math.random() * 14,
      0.42,
      5.5 + Math.random() * 4,
      'rgba(232, 212, 186, 0.34)',
      'smoke'
    );
  }

  emitFlame(x: number, y: number) {
    this.spawn(
      x + (Math.random() - 0.5) * 14,
      y,
      (Math.random() - 0.5) * 40,
      -40 - Math.random() * 35,
      0.34,
      6 + Math.random() * 4,
      Math.random() < 0.5 ? '#ff5722' : '#ffd65a',
      'dot'
    );
  }

  emitFirework(x: number, y: number, palette = ['#ffe066', '#ff7aa2', '#7dd3fc', '#ff8a3d']) {
    const ringCol = palette[Math.floor(Math.random() * palette.length)];
    this.spawn(x, y, 0, 0, 0.55, 135, ringCol, 'ring');
    for (let i = 0; i < 20; i++) {
      const a = (TAU * i) / 20 + (Math.random() - 0.5) * 0.14;
      const sp = 110 + Math.random() * 195;
      const col = palette[i % palette.length];
      this.spawn(x, y, Math.cos(a) * sp, Math.sin(a) * sp - 28, 0.72 + Math.random() * 0.25, 6.5 + Math.random() * 3, col, i % 4 === 0 ? 'heart' : 'spark', 120);
    }
  }

  update(dt: number) {
    const drag = Math.pow(0.94, dt * 60);
    let n = 0;
    for (const p of this.list) {
      p.life -= dt;
      if (p.life <= 0) {
        this.free.push(p);
        continue;
      }
      p.vy += p.gravity * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vx *= drag;
      p.vy *= drag;
      this.list[n++] = p;
    }
    this.list.length = n;
  }

  /** 零 save/restore 粒子绘制：使用预烘焙柔光贴图替代生硬线段圆环，按粒子尺寸和拖尾范围剔除 */
  draw(ctx: CanvasRenderingContext2D, left = -Infinity, top = -Infinity, right = Infinity, bottom = Infinity) {
    for (const p of this.list) {
      const pad = Math.max(4, p.size * 1.72) + (p.shape === 'spark' ? 0.061 * Math.max(Math.abs(p.vx), Math.abs(p.vy)) : 0);
      if (p.x < left - pad || p.x > right + pad || p.y < top - pad || p.y > bottom + pad) continue;
      const t = Math.max(0, p.life / p.max);
      if (p.shape === 'ring') {
        const curR = Math.max(4, p.size * (1.18 - t * 0.78));
        ctx.globalAlpha = t * 0.88;
        const tex = this.getTex('ring', p.color);
        if (tex) {
          ctx.drawImage(tex, p.x - curR, p.y - curR, curR * 2, curR * 2);
        } else {
          ctx.strokeStyle = p.color;
          ctx.lineWidth = 1 + 3 * t;
          ctx.beginPath();
          ctx.arc(p.x, p.y, curR, 0, TAU);
          ctx.stroke();
        }
      } else if (p.shape === 'smoke') {
        const r = Math.max(4, p.size * (1.72 - t * 0.58));
        ctx.globalAlpha = t * 0.72;
        const tex = this.getTex('smoke', p.color);
        if (tex) {
          ctx.drawImage(tex, p.x - r, p.y - r, r * 2, r * 2);
        } else {
          ctx.fillStyle = p.color;
          ctx.beginPath();
          ctx.arc(p.x, p.y, r, 0, TAU);
          ctx.fill();
        }
      } else if (p.shape === 'heart') {
        const s = p.size * (0.85 + (1 - t) * 0.35);
        const x = p.x;
        const y = p.y;
        ctx.globalAlpha = t;
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.moveTo(x, y + s * 0.55);
        ctx.bezierCurveTo(x - s, y - s * 0.15, x - s * 0.65, y - s, x, y - s * 0.35);
        ctx.bezierCurveTo(x + s * 0.65, y - s, x + s, y - s * 0.15, x, y + s * 0.55);
        ctx.fill();
      } else if (p.shape === 'spark') {
        const r = Math.max(3, p.size * (0.55 + t * 1.15));
        ctx.globalAlpha = Math.min(1, t * 1.15);
        if (this.budget.scale === 1 && p.vx * p.vx + p.vy * p.vy > 4800) {
          this.drawSpark(ctx, p, t);
          continue;
        }
        const tex = this.getTex('spark', p.color);
        if (tex) {
          ctx.drawImage(tex, p.x - r, p.y - r, r * 2, r * 2);
        } else {
          ctx.fillStyle = p.color;
          ctx.beginPath();
          ctx.arc(p.x, p.y, r * 0.55, 0, TAU);
          ctx.fill();
        }
      } else {
        const r = Math.max(2.5, p.size * (0.45 + t * 0.95));
        ctx.globalAlpha = t;
        const tex = this.getTex('dot', p.color);
        if (tex) {
          ctx.drawImage(tex, p.x - r, p.y - r, r * 2, r * 2);
        } else {
          ctx.fillStyle = p.color;
          ctx.beginPath();
          ctx.arc(p.x, p.y, r * 0.6, 0, TAU);
          ctx.fill();
        }
      }
    }
    ctx.globalAlpha = 1;
  }
}

/**
 * 独立游戏级程序化音效引擎（纯离线 WebAudio）：
 * - 8 把武器各自独立打击音效 + 60ms 节流 + 随机微音高防听觉疲劳
 * - 拾取经验球五声音阶递增（Vampire Survivors 式多巴胺音阶）
 * - 白银 / 黄金 / 棱彩三阶海克斯出现、悬停、刷新、锁定全套仪式感音效
 */
export class SoundEngine {
  ctx?: AudioContext;
  muted = false;
  private output?: GainNode;
  private level = 2;
  set effectsLevel(level: number) {
    this.level = level;
    if (this.output) this.output.gain.value = level / 2;
  }
  private noiseBuf?: AudioBuffer;
  private master?: AudioNode;
  private reverbSend?: GainNode;
  private samples = new Map<AudioKey, AudioBuffer>();
  private samplesRequested = false;
  private lastPlayed = new Map<string, number>();
  private xpStreak = 0;
  private lastXpMs = 0;
  private coinStreak = 0;
  private lastCoinMs = 0;
  private fedStreak = 0;
  private lastFedMs = 0;
  private hitSerial = 0;
  private lastHitAnyMs = 0;
  private lastVoiceMs = 0;
  private rerollStreak = 0;
  private lastRerollMs = 0;
  // 复刻《吸血鬼幸存者》复古 16-bit 宝石音阶：16 阶逐层飙高（单颗自带双音上跳，连吸一路直冲高音）
  private readonly xpScale = [
    587.33, 622.25, 659.25, 698.46, 739.99, 783.99, 830.61, 880.0,
    932.33, 987.77, 1046.5, 1108.73, 1174.66, 1244.51, 1318.51, 1396.91,
  ];

  unlock() {
    if (this.muted) return;
    const AC = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AC) return;
    if (!this.ctx) {
      try {
        this.ctx = new AC();
        this.initBus();
        this.initNoise();
      } catch {
        this.ctx = undefined;
        return;
      }
    }
    if (this.ctx.state === 'suspended') Promise.resolve(this.ctx.resume()).catch(() => {});
    this.preloadSamples();
  }

  private preloadSamples() {
    const native = (globalThis as any).tt || (globalThis as any).wx;
    if (this.samplesRequested || !this.ctx?.decodeAudioData) return;
    const packed = typeof __PACKED_AUDIO__ === 'undefined' ? undefined : __PACKED_AUDIO__;
    if (!native?.getFileSystemManager && !packed && typeof fetch !== 'function') return;
    this.samplesRequested = true;
    const ctx = this.ctx;
    // 微信 / 抖音小游戏从包内读取，解码失败的单个音效继续用程序合成。
    const read = (key: AudioKey, retry: boolean) => {
      let done = false;
      const fail = () => {
        if (done) return;
        done = true;
        if (retry) setTimeout(() => read(key, false), 300);
      };
      const save = (buf: AudioBuffer) => {
        if (!buf) return fail();
        if (!done) this.samples.set(key, buf);
        done = true;
      };
      try {
        const decode = (data: ArrayBuffer) => {
          try {
            ctx.decodeAudioData(data, save, fail)?.then(save, fail);
          } catch { fail(); }
        };
        const path = AUDIO_FILES[key];
        if (native?.getFileSystemManager) {
          native.getFileSystemManager().readFile({
            filePath: path.slice(2),
            success: ({ data }: { data: ArrayBuffer }) => decode(data),
            fail,
          });
        } else if (packed?.[path]) {
          const bytes = atob(packed[path]);
          const buffer = new Uint8Array(bytes.length);
          for (let i = 0; i < bytes.length; i++) buffer[i] = bytes.charCodeAt(i);
          decode(buffer.buffer);
        } else if (typeof location !== 'undefined' && location.protocol !== 'file:') {
          fetch(path).then(r => r.arrayBuffer()).then(decode, fail);
        }
      } catch { fail(); }
    };
    for (const key of Object.keys(AUDIO_FILES) as AudioKey[]) read(key, true);
  }

  getSample(key: AudioKey): AudioBuffer | undefined {
    return this.samples.get(key);
  }

  private playSample(key: AudioKey, vol = 0.5, rate = 1, pan = 0, wet = false): boolean {
    if (!this.ctx) return false;
    const buf = this.samples.get(key);
    if (!buf) return false;
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    src.playbackRate.value = Math.max(0.5, Math.min(2.0, rate));
    const g = this.ctx.createGain();
    g.gain.value = vol;
    src.connect(g);
    this.route(g, pan, wet);
    src.start(this.ctx.currentTime);
    return true;
  }

  private initBus() {
    if (!this.ctx) return;
    const comp = this.ctx.createDynamicsCompressor();
    comp.threshold.value = -12;
    comp.knee.value = 16;
    comp.ratio.value = 4.5;
    comp.attack.value = 0.003;
    comp.release.value = 0.16;
    this.output = this.ctx.createGain();
    this.output.gain.value = this.level / 2;
    this.output.connect(this.ctx.destination);
    comp.connect(this.output);
    this.master = comp;

    // 1.35 秒真实立体声海克斯大厅卷积混响（ConvolverNode Impulse Response）
    const sr = this.ctx.sampleRate;
    const len = Math.floor(sr * 1.35);
    const ir = this.ctx.createBuffer(2, len, sr);
    for (let ch = 0; ch < 2; ch++) {
      const data = ir.getChannelData(ch);
      let lp = 0;
      for (let i = 0; i < len; i++) {
        const u = i / len;
        const env = Math.pow(1 - u, 2.6);
        const white = Math.random() * 2 - 1;
        // 高频随时间自然柔和衰减，模拟大礼堂金属/水晶余韵
        lp = lp * 0.62 + white * 0.38;
        data[i] = lp * env;
      }
    }
    const conv = this.ctx.createConvolver();
    conv.buffer = ir;
    const send = this.ctx.createGain();
    send.gain.value = 0.42;
    send.connect(conv);
    conv.connect(comp);
    this.reverbSend = send;
  }

  private initNoise() {
    if (!this.ctx) return;
    const len = Math.floor(this.ctx.sampleRate * 0.45);
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    this.noiseBuf = buf;
  }

  private route(node: AudioNode, pan = 0, wet = false) {
    if (!this.ctx) return;
    const dest = this.master ?? this.ctx.destination;
    let out: AudioNode = node;
    if (pan !== 0 && typeof this.ctx.createStereoPanner === 'function') {
      const p = this.ctx.createStereoPanner();
      p.pan.value = Math.max(-1, Math.min(1, pan));
      node.connect(p);
      out = p;
    }
    out.connect(dest);
    if (wet && this.reverbSend) out.connect(this.reverbSend);
  }

  private tone(freq: number, endFreq: number, dur: number, type: OscillatorType, vol: number, delay = 0, pan = 0, wet = false) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(Math.max(32, freq), t);
    osc.frequency.exponentialRampToValueAtTime(Math.max(32, endFreq), t + dur);
    g.gain.setValueAtTime(0.0005, t);
    g.gain.linearRampToValueAtTime(vol, t + Math.min(0.006, dur * 0.18));
    g.gain.exponentialRampToValueAtTime(0.0006, t + dur);
    osc.connect(g);
    this.route(g, pan, wet);
    osc.start(t);
    osc.stop(t + dur + 0.02);
  }

  /** 非整数倍 FM 金属/水晶钟声合成（1:1 复刻金铲铲海克斯黄铜齿轮、拉丝钢锁扣与棱彩水晶棱镜质感） */
  private fmBell(
    freq: number,
    modRatio: number,
    modDepth: number,
    dur: number,
    vol: number,
    delay = 0,
    pan = 0,
    wet = true
  ) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime + delay;
    const car = this.ctx.createOscillator();
    const mod = this.ctx.createOscillator();
    const modGain = this.ctx.createGain();
    const g = this.ctx.createGain();

    car.type = 'sine';
    mod.type = 'sine';
    car.frequency.setValueAtTime(freq, t);
    mod.frequency.setValueAtTime(freq * modRatio, t);

    // 调制指数极快衰减：敲击瞬间金属/水晶感极强，尾音纯净清透
    modGain.gain.setValueAtTime(freq * modDepth, t);
    modGain.gain.exponentialRampToValueAtTime(Math.max(1, freq * 0.04), t + Math.min(0.18, dur * 0.45));

    g.gain.setValueAtTime(0.0005, t);
    g.gain.linearRampToValueAtTime(vol, t + 0.004);
    g.gain.exponentialRampToValueAtTime(0.0006, t + dur);

    mod.connect(modGain);
    modGain.connect(car.frequency);
    car.connect(g);
    this.route(g, pan, wet);

    mod.start(t);
    car.start(t);
    mod.stop(t + dur + 0.025);
    car.stop(t + dur + 0.025);
  }

  /** 电影级海克斯动态铜管 / 魔导弦乐垫音（双失谐锯齿波 + 滤波张开包络） */
  private brassSwell(freqs: number[], dur: number, vol: number, delay = 0, startCut = 420, endCut = 3400) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime + delay;
    const flt = this.ctx.createBiquadFilter();
    flt.type = 'lowpass';
    flt.Q.value = 1.6;
    flt.frequency.setValueAtTime(startCut, t);
    flt.frequency.exponentialRampToValueAtTime(endCut, t + dur * 0.35);
    flt.frequency.exponentialRampToValueAtTime(Math.max(300, startCut * 1.4), t + dur);

    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.0005, t);
    g.gain.linearRampToValueAtTime(vol, t + Math.min(0.055, dur * 0.2));
    g.gain.exponentialRampToValueAtTime(0.0006, t + dur);

    flt.connect(g);
    this.route(g, 0, true);

    for (const f of freqs) {
      for (const detune of [-7, 7]) {
        const osc = this.ctx.createOscillator();
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(f, t);
        osc.detune.value = detune;
        osc.connect(flt);
        osc.start(t);
        osc.stop(t + dur + 0.03);
      }
    }
  }

  /** 机械锁扣重锤瞬态（金铲铲点选/刷新时那一下极解压的物理咔哒砸地感） */
  private mechLatch(pitch = 1, vol = 0.22, delay = 0, pan = 0, wet = true) {
    this.tone(175 * pitch, 52 * pitch, 0.14, 'sine', vol, delay, pan, wet);
    this.noise(0.028, 'bandpass', 2600 * pitch, vol * 0.72, delay, pan, false);
    this.fmBell(920 * pitch, 1.414, 2.2, 0.09, vol * 0.55, delay + 0.004, pan, wet);
  }

  private noise(dur: number, filterType: BiquadFilterType, freq: number, vol: number, delay = 0, pan = 0, wet = false) {
    if (!this.ctx || !this.noiseBuf) return;
    const t = this.ctx.currentTime + delay;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuf;
    const flt = this.ctx.createBiquadFilter();
    flt.type = filterType;
    flt.frequency.setValueAtTime(freq, t);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0008, t + dur);
    src.connect(flt);
    flt.connect(g);
    this.route(g, pan, wet);
    src.start(t);
    src.stop(t + dur + 0.015);
  }

  /** 牌面切风 / 魔导能量反抽扫频 */
  private sweepNoise(dur: number, startFreq: number, endFreq: number, vol: number, delay = 0, pan = 0, wet = true) {
    if (!this.ctx || !this.noiseBuf) return;
    const t = this.ctx.currentTime + delay;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuf;
    const flt = this.ctx.createBiquadFilter();
    flt.type = 'bandpass';
    flt.Q.value = 2.2;
    flt.frequency.setValueAtTime(startFreq, t);
    flt.frequency.exponentialRampToValueAtTime(endFreq, t + dur);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.0005, t);
    g.gain.linearRampToValueAtTime(vol, t + dur * 0.35);
    g.gain.exponentialRampToValueAtTime(0.0008, t + dur);
    src.connect(flt);
    flt.connect(g);
    this.route(g, pan, wet);
    src.start(t);
    src.stop(t + dur + 0.015);
  }

  play(ev: number | SoundEvent | 'hex_hover' | 'ui_tap' | 'stamp' | 'refund') {
    if (this.muted) return;
    const key = typeof ev === 'number' ? (ev === 0 ? 'hit_0' : ev === 1 ? 'fed' : ev === 2 ? 'hex_reveal_gold' : 'fever') : ev;
    const nowMs = performance.now();
    const throttle =
      key.startsWith('hex_') || key === 'fever' || key === 'finish' || key === 'victory' || key === 'level_up' || key === 'ui_tap' || key === 'stamp' || key === 'refund'
        ? 18
        : key === 'pickup_xp'
          ? 34
          : key === 'pickup_coin'
            ? 42
            : 60;
    if (nowMs - (this.lastPlayed.get(key) || 0) < throttle) return;
    // 全武器命中音全局节流：后期多把武器同时高频命中时避免节点风暴（牛肉丸等低频强特征弹击音单独放行防被吞音）
    if (key.startsWith('hit_') && key !== 'hit_3') {
      if (nowMs - this.lastHitAnyMs < 34) return;
      this.lastHitAnyMs = nowMs;
    }
    this.lastPlayed.set(key, nowMs);

    if (!this.ctx) this.unlock();
    if (!this.ctx) return;
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    const jit = () => 0.94 + Math.random() * 0.12;

    // 采样承担材质，短促合成音补手机扬声器上的冲击。序号只影响音色，不消耗战斗随机数。
    if (key.startsWith('hit_')) {
      const id = Number(key.slice(4));
      const sample = dishHits[id];
      if (sample && this.playSample(sample, id === 7 ? 0.24 : 0.31, 0.97 + (this.hitSerial++ % 5) * 0.016)) {
        if (id === 3) this.tone(186, 640, 0.093, 'triangle', 0.16);
        else if (id === 4) this.tone(1240, 570, 0.07, 'triangle', 0.09);
        else if (id === 5) this.noise(0.075, 'highpass', 2900, 0.07);
        else if (id === 7) this.tone(1046, 1396, 0.06, 'sine', 0.085);
        else this.tone(id === 6 ? 156 : 285, id === 6 ? 48 : 92, id === 6 ? 0.14 : 0.068, 'sine', 0.15);
        return;
      }
    }
    switch (key) {
      case 'mix_noodles':
        this.playSample('noodles', 0.3, 1);
        break;
      case 'wuhan_enter':
        this.playSample('master', 0.46, 1);
        this.tone(190, 56, 0.24, 'triangle', 0.15);
        break;
      case 'boss_enter':
      case 'boss_phase':
      case 'boss_finish': {
        const phase = key === 'boss_phase', finish = key === 'boss_finish';
        this.playSample('gong', finish ? 0.41 : 0.34, phase ? 1.32 : finish ? 0.74 : 1);
        this.tone(phase ? 385 : 190, 56, 0.24, 'triangle', 0.15);
        if (phase) this.tone(330, 74, 0.17, 'triangle', 0.14, 0.14);
        if (finish) this.playSample('glass', 0.25, 0.83);
        break;
      }
      case 'combo_0': case 'combo_1': case 'combo_2': case 'combo_3': {
        const rate = 1 + Number(key.slice(6)) * 0.16;
        this.playSample('puff', 0.26, rate);
        this.tone(480 * rate, 1140 * rate, 0.12, 'triangle', 0.115, 0.035);
        break;
      }
      case 'evolve':
        this.playSample('puff', 0.36, 0.72);
        this.playSample('glass', 0.27, 0.89);
        this.tone(180, 950, 0.32, 'sine', 0.1, 0.04);
        break;
      case 'hit_0': // 炭火烤串：厚实穿透“啪”声 + 炭火脆响（稳压 BGM，拳拳到肉）
        this.tone(240 * jit(), 95, 0.055, 'triangle', 0.145);
        this.tone(680 * jit(), 260, 0.045, 'triangle', 0.11);
        this.noise(0.032, 'highpass', 2400, 0.07);
        break;
      case 'hit_1': // 小笼包蒸笼：饱满 Q 弹低频“噗咚”撞击
        this.tone(290 * jit(), 110, 0.08, 'sine', 0.165);
        this.noise(0.024, 'bandpass', 1100, 0.055);
        break;
      case 'hit_2': // 牛油火锅：真实热油滋啦采样 + 沉厚滚油低频
        if (!this.playSample('sizzle', 0.34, jit())) {
          this.noise(0.075, 'bandpass', 3200 * jit(), 0.095);
        }
        this.tone(320 * jit(), 145, 0.06, 'triangle', 0.085);
        break;
      case 'hit_3': // 手打牛肉丸：高穿透力 Q 弹实心撞击（嘭弹 + 脆击瞬态，绝不被混音吞掉）
        this.tone(185 * jit(), 680 * jit(), 0.11, 'triangle', 0.22);
        this.tone(360 * jit(), 150, 0.065, 'sine', 0.18);
        this.noise(0.032, 'bandpass', 1900 * jit(), 0.11);
        break;
      case 'hit_4': // 铁板烤冷面铲：铁铲清脆横扫切击
        this.noise(0.065, 'bandpass', 2100 * jit(), 0.095);
        this.tone(520 * jit(), 190, 0.075, 'triangle', 0.13);
        break;
      case 'hit_5': // 长嘴壶工夫茶：高压水柱锐利击打
        this.noise(0.055, 'highpass', 3400 * jit(), 0.085);
        this.tone(940 * jit(), 580, 0.06, 'sine', 0.115);
        break;
      case 'hit_6': // 臭豆腐螺蛳粉：震撼重低音冲击波
        this.tone(145 * jit(), 48, 0.17, 'sine', 0.22);
        this.noise(0.09, 'lowpass', 720, 0.1);
        break;
      case 'hit_7': // 糖画转盘：清亮晶莹风铃敲击
        this.tone(1046 * jit(), 1396 * jit(), 0.085, 'sine', 0.115);
        this.tone(2093 * jit(), 2349 * jit(), 0.05, 'triangle', 0.055);
        break;
      case 'finish_heavy':
        this.tone(185, 62, 0.14, 'sine', 0.19);
        this.noise(0.045, 'bandpass', 1600, 0.085);
        this.tone(640, 1280, 0.13, 'triangle', 0.095, 0.048);
        break;
      case 'crit': // 先出菜品本音，再突出重击的裂响和低频
        this.noise(0.021, 'highpass', 3400, 0.055);
        this.tone(920 * jit(), 1480, 0.065, 'triangle', 0.115, 0.014);
        this.tone(240 * jit(), 82, 0.074, 'sine', 0.125);
        break;
      case 'fed': {
        // 连续喂饱解压反馈：750ms 内连杀逐级攀升音高，干脆清亮零拖尾
        this.fedStreak = nowMs - this.lastFedMs < 750 ? Math.min(10, this.fedStreak + 1) : 0;
        this.lastFedMs = nowMs;
        const mul = 1 + this.fedStreak * 0.042;
        const pan = ((this.fedStreak % 3) - 1) * 0.2;
        this.tone(540 * mul * jit(), 780 * mul, 0.06, 'sine', 0.115, 0.018, pan, false);
        this.tone(820 * mul * jit(), 1120 * mul, 0.075, 'triangle', 0.095, 0.05, pan, false);
        break;
      }
      case 'pickup_xp': {
        // 合法 1:1 听感复刻《吸血鬼幸存者》复古 16-bit 芯片双音上跳：柔化方波 28ms 极快跳高纯五度，单颗极抓耳，连吸 16 阶逐层飙升
        this.xpStreak = nowMs - this.lastXpMs < 700 ? Math.min(this.xpScale.length - 1, this.xpStreak + 1) : 0;
        this.lastXpMs = nowMs;
        const f = this.xpScale[this.xpStreak];
        const t = this.ctx.currentTime;
        const osc = this.ctx.createOscillator();
        const flt = this.ctx.createBiquadFilter();
        const g = this.ctx.createGain();
        osc.type = 'square';
        // 第 1 跳基频 -> 28ms 瞬间上跳纯五度（标志性“叮咯！”复古宝石质感）
        osc.frequency.setValueAtTime(f, t);
        osc.frequency.setValueAtTime(f * 1.498, t + 0.028);
        flt.type = 'lowpass';
        flt.frequency.setValueAtTime(4200, t);
        g.gain.setValueAtTime(0.0005, t);
        g.gain.linearRampToValueAtTime(0.145, t + 0.003);
        g.gain.setValueAtTime(0.135, t + 0.028);
        g.gain.exponentialRampToValueAtTime(0.0008, t + 0.095);
        osc.connect(flt);
        flt.connect(g);
        g.connect(this.ctx.destination);
        osc.start(t);
        osc.stop(t + 0.105);
        break;
      }
      case 'level_up': {
        // 升级瞬间清脆跃升四音和弦（C5 → E5 → G5 → C6），不管抽到什么品质卡都第一时间听出“升级啦！”
        const notes = [523.25, 659.25, 783.99, 1046.5];
        const t0 = this.ctx.currentTime;
        notes.forEach((nf, idx) => {
          const st = t0 + idx * 0.052;
          const dur = idx === notes.length - 1 ? 0.28 : 0.1;
          const osc = this.ctx!.createOscillator();
          const flt = this.ctx!.createBiquadFilter();
          const g = this.ctx!.createGain();
          osc.type = idx === notes.length - 1 ? 'triangle' : 'square';
          osc.frequency.setValueAtTime(nf, st);
          flt.type = 'lowpass';
          flt.frequency.setValueAtTime(3800, st);
          g.gain.setValueAtTime(0.0005, st);
          g.gain.linearRampToValueAtTime(idx === notes.length - 1 ? 0.19 : 0.12, st + 0.004);
          g.gain.exponentialRampToValueAtTime(0.0008, st + dur);
          osc.connect(flt);
          flt.connect(g);
          g.connect(this.ctx!.destination);
          osc.start(st);
          osc.stop(st + dur + 0.02);
        });
        break;
      }
      case 'pickup_coin': {
        // 清脆收银金币连响：金属铜钱采样音高连升 10 档，无混响零延迟
        this.coinStreak = nowMs - this.lastCoinMs < 620 ? Math.min(9, this.coinStreak + 1) : 0;
        this.lastCoinMs = nowMs;
        const mul = 1 + this.coinStreak * 0.052;
        const pan = Math.sin(this.coinStreak * 1.1) * 0.25;
        if (!this.playSample('coin', 0.42, mul, pan, false)) {
          this.tone(987.77 * mul, 1046.5 * mul, 0.055, 'triangle', 0.12, 0, pan, false);
          this.tone(1318.51 * mul, 1396.91 * mul, 0.09, 'sine', 0.12, 0.035, pan, false);
        }
        break;
      }
      case 'pickup_chest':
        this.tone(523, 659, 0.1, 'triangle', 0.07, 0);
        this.tone(659, 784, 0.1, 'triangle', 0.07, 0.07);
        this.tone(1046, 1318, 0.18, 'sine', 0.075, 0.14);
        break;
      case 'pickup_magnet':
        this.tone(240, 1180, 0.28, 'sine', 0.075);
        this.tone(360, 1480, 0.24, 'triangle', 0.045, 0.04);
        break;
      case 'hex_hover':
        // 轻脆竹木轻触声
        this.fmBell(1480, 2.756, 1.4, 0.045, 0.065, 0, 0, false);
        this.noise(0.014, 'highpass', 4200, 0.035, 0, 0, false);
        break;
      case 'ui_tap':
        // 全站通用轻脆竹木按键声：干脆克制，有独立游戏手绘微触感
        this.tone(540 * jit(), 340, 0.04, 'triangle', 0.085, 0, 0, false);
        this.fmBell(1240, 2.2, 0.8, 0.038, 0.055, 0, 0, false);
        this.noise(0.012, 'bandpass', 2600, 0.028, 0, 0, false);
        break;
      case 'stamp':
        // 结算小票称号红印章“啪”盖章顿挫声
        this.tone(170, 52, 0.13, 'sine', 0.24, 0, 0, false);
        this.noise(0.042, 'bandpass', 1400, 0.12, 0, 0, false);
        this.fmBell(740, 1.8, 1.1, 0.09, 0.075, 0.01, 0, false);
        break;
      case 'refund':
        // 无损退回改造金币：三声清亮回袋铜钱声
        this.tone(784, 987, 0.065, 'triangle', 0.11, 0, -0.2, false);
        this.tone(987, 1175, 0.065, 'triangle', 0.11, 0.055, 0, false);
        this.tone(1175, 1568, 0.12, 'sine', 0.13, 0.11, 0.2, true);
        break;
      case 'hex_reroll': {
        // 1:1 复刻金铲铲 / 云顶之弈 D 牌刷新：金属拨杆咔嗒 + 左中右三卡高速黄铜滚翻 + 收银机清脆落锁（连刷音高微升）
        this.rerollStreak = nowMs - this.lastRerollMs < 1800 ? Math.min(4, this.rerollStreak + 1) : 0;
        this.lastRerollMs = nowMs;
        const p = 1 + this.rerollStreak * 0.045;
        this.mechLatch(1.15 * p, 0.2, 0, -0.45, false);
        this.sweepNoise(0.13, 1100 * p, 4200 * p, 0.16, 0.01, 0, true);
        this.fmBell(680 * p, 2.756, 2.2, 0.08, 0.13, 0.035, -0.55, false);
        this.fmBell(860 * p, 2.756, 2.2, 0.09, 0.14, 0.07, 0, false);
        this.fmBell(1080 * p, 2.756, 2.0, 0.14, 0.16, 0.105, 0.55, true);
        this.fmBell(1568 * p, 3.41, 1.3, 0.24, 0.13, 0.135, 0, true);
        this.noise(0.025, 'highpass', 3600, 0.09, 0.135, 0, false);
        break;
      }
      case 'hex_reveal_silver':
        // 1:1 复刻云顶白银海克斯亮相：精密拉丝钢左→中→右依次展开 + 沉稳金属锁扣和声
        this.sweepNoise(0.1, 800, 2600, 0.13, 0, -0.6, true);
        this.sweepNoise(0.1, 1000, 3000, 0.13, 0.065, 0, true);
        this.sweepNoise(0.12, 1200, 3400, 0.14, 0.13, 0.6, true);
        this.mechLatch(0.95, 0.18, 0.01, -0.6, true);
        this.fmBell(440, 2.756, 1.8, 0.36, 0.14, 0.02, -0.6, true);
        this.fmBell(554.37, 2.756, 1.8, 0.42, 0.15, 0.085, 0, true);
        this.fmBell(659.25, 2.756, 1.6, 0.58, 0.17, 0.15, 0.6, true);
        break;
      case 'hex_reveal_gold':
        // 1:1 复刻云顶黄金海克斯亮相：暖厚黄铜号角铺底 + 左→中→右金卡翻滚 + 圣光黄铜大钟在混响大厅荡开
        this.tone(110, 73.42, 0.34, 'sine', 0.24, 0, 0, true);
        this.brassSwell([220, 329.63, 440], 0.68, 0.11, 0.02, 480, 2600);
        this.sweepNoise(0.1, 900, 3400, 0.14, 0, -0.65, true);
        this.sweepNoise(0.1, 1200, 3900, 0.14, 0.065, 0, true);
        this.sweepNoise(0.14, 1500, 4800, 0.16, 0.13, 0.65, true);
        this.fmBell(523.25, 2.756, 2.4, 0.42, 0.15, 0.02, -0.65, true);
        this.fmBell(659.25, 2.756, 2.4, 0.48, 0.16, 0.085, 0, true);
        this.fmBell(783.99, 2.756, 2.2, 0.56, 0.17, 0.15, 0.65, true);
        this.fmBell(1046.5, 2.756, 1.6, 0.95, 0.2, 0.21, 0, true);
        this.fmBell(2093.0, 3.41, 1.0, 0.65, 0.09, 0.24, 0.3, true);
        break;
      case 'hex_reveal_prism':
        // 1:1 复刻云顶棱彩海克斯降临：电影级 Sub 低音砸落 + 宽声场魔导铜管张开 + 6 颗左右声道水晶玻璃棱镜漫天碎钻
        this.tone(98, 38, 0.56, 'sine', 0.32, 0, 0, true);
        this.tone(196, 82, 0.28, 'triangle', 0.16, 0, 0, true);
        this.sweepNoise(0.32, 700, 6200, 0.2, 0.01, 0, true);
        this.brassSwell([196, 293.66, 392, 493.88, 587.33], 0.98, 0.13, 0.03, 420, 4600);
        this.fmBell(783.99, 3.41, 2.6, 0.55, 0.15, 0.04, -0.75, true);
        this.fmBell(987.77, 3.41, 2.5, 0.62, 0.16, 0.095, 0.75, true);
        this.fmBell(1174.66, 3.41, 2.4, 0.72, 0.17, 0.15, -0.5, true);
        this.fmBell(1479.98, 3.41, 2.2, 0.85, 0.18, 0.205, 0.5, true);
        this.fmBell(1975.53, 3.41, 1.8, 1.05, 0.19, 0.26, -0.25, true);
        this.fmBell(2349.32, 3.41, 1.5, 1.15, 0.15, 0.315, 0.25, true);
        this.fmBell(3135.96, 3.41, 1.1, 0.9, 0.1, 0.36, 0, true);
        break;
      case 'hex_select_silver':
        // 金铲铲白银锁卡：干脆机械锁扣砸落 + 钢片确认鸣响
        this.mechLatch(1.0, 0.24, 0, 0, true);
        this.fmBell(587.33, 2.756, 1.8, 0.32, 0.16, 0.015, -0.25, true);
        this.fmBell(880.0, 2.756, 1.5, 0.52, 0.19, 0.06, 0.25, true);
        break;
      case 'hex_select_gold':
        // 金铲铲黄金锁卡：厚重铜印砸入棋盘 + 铜管瞬间绽放 + 清亮金钟余韵
        this.mechLatch(0.88, 0.28, 0, 0, true);
        this.tone(130.81, 55, 0.32, 'sine', 0.26, 0, 0, true);
        this.brassSwell([261.63, 392.0, 523.25], 0.58, 0.12, 0.01, 600, 3200);
        this.fmBell(659.25, 2.756, 2.1, 0.42, 0.16, 0.02, -0.4, true);
        this.fmBell(783.99, 2.756, 2.0, 0.52, 0.17, 0.065, 0.4, true);
        this.fmBell(1046.5, 2.756, 1.5, 0.88, 0.22, 0.11, 0, true);
        break;
      case 'hex_select_prism':
        // 金铲铲棱彩/超武锁卡：震撼海克斯能量重锤砸地 + 宏大魔导和弦 + 水晶星尘 1.1 秒漫长尾韵
        this.mechLatch(0.75, 0.32, 0, 0, true);
        this.tone(110, 36, 0.52, 'sine', 0.34, 0, 0, true);
        this.sweepNoise(0.28, 1200, 6800, 0.2, 0.01, 0, true);
        this.brassSwell([220, 329.63, 440, 554.37, 659.25], 0.92, 0.14, 0.02, 550, 5200);
        this.fmBell(880.0, 3.41, 2.4, 0.55, 0.17, 0.025, -0.65, true);
        this.fmBell(1108.73, 3.41, 2.2, 0.68, 0.18, 0.075, 0.65, true);
        this.fmBell(1318.51, 3.41, 2.0, 0.82, 0.19, 0.125, -0.35, true);
        this.fmBell(1760.0, 3.41, 1.6, 1.15, 0.22, 0.18, 0.35, true);
        this.fmBell(2637.02, 3.41, 1.2, 0.95, 0.12, 0.23, 0, true);
        break;
      case 'boom':
        if (!this.playSample('boom', 0.56, jit(), 0, true)) {
          this.tone(150, 48, 0.22, 'sine', 0.11, 0);
          this.noise(0.14, 'lowpass', 900, 0.065, 0);
        }
        break;
      case 'firework':
        if (!this.playSample('firework', 0.44, 0.92 + Math.random() * 0.18, (Math.random() - 0.5) * 0.6, true)) {
          this.noise(0.18, 'highpass', 2400, 0.06, 0);
        }
        break;
      case 'hurt':
        this.tone(180, 85, 0.12, 'sawtooth', 0.065, 0);
        break;
      case 'fever':
        if (!this.playSample('fever', 0.54, 1, 0, true)) {
          this.tone(392, 587, 0.12, 'sawtooth', 0.09, 0);
          this.tone(587, 880, 0.18, 'sawtooth', 0.095, 0.09);
          this.tone(880, 1175, 0.26, 'triangle', 0.11, 0.2);
        }
        break;
      case 'dash':
        if (!this.playSample('dash', 0.54, jit(), 0, false)) {
          this.noise(0.11, 'bandpass', 1400, 0.08, 0);
          this.tone(320, 740, 0.12, 'triangle', 0.075, 0);
        }
        break;
      case 'finish':
        this.tone(523, 523, 0.12, 'triangle', 0.075, 0);
        this.tone(659, 659, 0.12, 'triangle', 0.075, 0.08);
        this.tone(784, 1046, 0.24, 'triangle', 0.085, 0.16);
        break;
      case 'victory':
        // 喂服 500 万粉毒舌博主专属终结胜利大号角：真实喜庆国风合奏 + 烟花 + 铜管金钟
        this.playSample('victory', 0.65, 1, 0, true);
        this.playSample('firework', 0.42, 1.0, -0.4, true);
        this.tone(110, 46, 0.55, 'sine', 0.24, 0, 0, true);
        this.fmBell(1046.5, 3.41, 1.4, 1.1, 0.18, 0.34, 0, true);
        break;
    }
  }
}

/** 轻快国风夜市循环背景音乐（优先播放离线古筝/竹笛/堂鼓采样循环，锅气爆发自动提速升温；解码前无缝五声音阶兜底） */
export class NightMarketBGM {
  private step = 0;
  private accum = 0;
  private src?: AudioBufferSourceNode;
  private gain?: GainNode;
  private readonly melody = [523.25, 587.33, 659.25, 783.99, 659.25, 880, 783.99, 659.25, 587.33, 659.25, 523.25, 0, 659.25, 783.99, 880, 1046.5];
  private readonly bass = [130.81, 0, 196, 0, 146.83, 0, 196, 0, 174.61, 0, 196, 0, 164.81, 0, 196, 0];

  private filter?: BiquadFilterNode;
  private state = -1;

  private stopSample(fade = false) {
    const src = this.src, gain = this.gain, filter = this.filter;
    if (!src || !gain) return;
    this.src = this.gain = this.filter = undefined;
    this.state = -1;
    const release = () => { src.disconnect(); gain.disconnect(); filter?.disconnect(); };
    if (fade && src.context && gain.gain.setTargetAtTime) {
      const now = src.context.currentTime;
      gain.gain.setTargetAtTime(0, now, 0.09);
      src.onended = release;
      try { src.stop(now + 0.55); return; } catch {}
    }
    try { src.stop(); } catch {}
    release();
  }

  tick(dt: number, ctx: AudioContext | undefined, active: boolean, muted: boolean, fever: boolean,
       normal?: AudioBuffer, boss?: AudioBuffer, phase = 0, quiet = false, level = 2) {
    if (!active || muted || !level || !ctx || ctx.state !== 'running') {
      this.stopSample();
      return;
    }
    const fight = !!(phase && boss);
    const buf = fight ? boss : normal;
    if (buf) {
      const rate = fight ? (phase === 2 ? 1.08 : 1) : (fever ? 1.1 : 1);
      const volume = (fight ? 0.066 : fever ? 0.062 : 0.045) * (quiet ? 0.55 : 1) * level / 2;
      if (this.src?.buffer !== buf) {
        this.stopSample(true);
        const src = ctx.createBufferSource();
        src.buffer = buf;
        src.loop = true;
        src.playbackRate.value = rate;
        const gain = ctx.createGain();
        gain.gain.value = 0;
        src.connect(gain);
        try {
          const filter = ctx.createBiquadFilter();
          filter.type = 'lowpass';
          filter.frequency.value = quiet ? 900 : 20000;
          filter.connect(ctx.destination);
          gain.connect(filter);
          this.filter = filter;
        } catch { gain.connect(ctx.destination); }
        src.start(ctx.currentTime);
        this.src = src;
        this.gain = gain;
      }
      const state = phase * 16 + Number(quiet) * 8 + Number(fever) * 4 + level;
      if (this.state === state) return;
      this.state = state;
      const smooth = (p: AudioParam, value: number) => {
        if (p.setTargetAtTime) p.setTargetAtTime(value, ctx.currentTime, 0.12);
        else p.value = value;
      };
      smooth(this.src.playbackRate, rate);
      smooth(this.gain!.gain, volume);
      if (this.filter) smooth(this.filter.frequency, quiet ? 900 : 20000);
      return;
    }
    if (quiet) return;
    // 采样尚未解码完成时的纯离线五声音阶兜底
    const stepDur = fever ? 0.21 : 0.26;
    this.accum += dt;
    if (this.accum < stepDur) return;
    this.accum -= stepDur;

    const now = ctx.currentTime;
    const idx = this.step++ % this.melody.length;
    const mFreq = this.melody[idx];
    const bFreq = this.bass[idx];

    if (mFreq > 0) {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = fever ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(fever ? mFreq * 1.122 : mFreq, now);
      g.gain.setValueAtTime(0.02, now);
      g.gain.exponentialRampToValueAtTime(0.0006, now + stepDur * 0.85);
      osc.connect(g);
      g.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + stepDur * 0.9);
    }

    if (bFreq > 0) {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(bFreq, now);
      g.gain.setValueAtTime(0.024, now);
      g.gain.exponentialRampToValueAtTime(0.0006, now + stepDur * 0.75);
      osc.connect(g);
      g.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + stepDur * 0.8);
    }
  }
}
