import { EffectKind, TAU } from './game';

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
export const MOD_ICONS = [
  './sprites/icons/ui_fire.png',
  './sprites/icons/ui_wheel.png',
  './sprites/icons/ui_horn.png',
  './sprites/icons/ui_lantern.png',
];
export const UI_ICONS = {
  coin: './sprites/icons/ui_coin.png',
  book: './sprites/icons/ui_book.png',
  cart: './sprites/icons/ui_cart.png',
  fire: './sprites/icons/ui_fire.png',
  lock: './sprites/icons/ui_lock.png',
  soundOn: './sprites/icons/ui_sound_on.png',
  soundOff: './sprites/icons/ui_sound_off.png',
  drink: './sprites/icons/ui_drink.png',
  redpacket: './sprites/icons/ui_redpacket.png',
};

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
  private maxCount = 220;
  shake = 0;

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
    if (this.list.length >= this.maxCount) {
      const oldest = this.list.shift()!;
      oldest.x = x;
      oldest.y = y;
      oldest.vx = vx;
      oldest.vy = vy;
      oldest.life = life;
      oldest.max = life;
      oldest.size = size;
      oldest.color = color;
      oldest.shape = shape;
      oldest.gravity = gravity;
      this.list.push(oldest);
      return;
    }
    this.list.push({ x, y, vx, vy, life, max: life, size, color, shape, gravity });
  }

  trigger(kind: EffectKind, x: number, y: number) {
    if (kind === 'hit') {
      for (let i = 0; i < 3; i++) {
        const a = Math.random() * TAU;
        const sp = 70 + Math.random() * 110;
        this.spawn(x, y, Math.cos(a) * sp, Math.sin(a) * sp, 0.22, 4, '#ffb347', 'dot');
      }
    } else if (kind === 'crit') {
      this.shake = Math.max(this.shake, 3.2);
      for (let i = 0; i < 7; i++) {
        const a = (TAU * i) / 7 + Math.random() * 0.3;
        const sp = 110 + Math.random() * 130;
        this.spawn(x, y, Math.cos(a) * sp, Math.sin(a) * sp, 0.32, 6, '#ffe066', 'spark');
      }
    } else if (kind === 'fed') {
      for (let i = 0; i < 4; i++) {
        const vx = (Math.random() - 0.5) * 90;
        const vy = -65 - Math.random() * 75;
        this.spawn(
          x + (Math.random() - 0.5) * 18,
          y - 8,
          vx,
          vy,
          0.62,
          i === 0 ? 9 : 6,
          i % 2 === 0 ? '#ff7aa2' : '#ffd65a',
          i === 0 ? 'heart' : 'spark',
          -20
        );
      }
    } else if (kind === 'boom') {
      this.shake = Math.max(this.shake, 7.5);
      this.spawn(x, y, 0, 0, 0.36, 118, '#ffd65a', 'ring');
      for (let i = 0; i < 16; i++) {
        const a = (TAU * i) / 16 + Math.random() * 0.2;
        const sp = 140 + Math.random() * 160;
        this.spawn(x, y, Math.cos(a) * sp, Math.sin(a) * sp, 0.42, 6, i % 2 ? '#ff8a3d' : '#ffe066', 'spark');
      }
    } else if (kind === 'fever' || kind === 'evo') {
      this.shake = Math.max(this.shake, 8.5);
      this.spawn(x, y, 0, 0, 0.5, 165, kind === 'evo' ? '#ffd65a' : '#ff7b3b', 'ring');
      for (let i = 0; i < 24; i++) {
        const a = (TAU * i) / 24;
        const sp = 160 + Math.random() * 190;
        this.spawn(x, y, Math.cos(a) * sp, Math.sin(a) * sp, 0.55, 7, i % 2 ? '#ffd65a' : '#ff6b4a', 'spark');
      }
    } else if (kind === 'hurt') {
      this.shake = Math.max(this.shake, 6);
      for (let i = 0; i < 6; i++) {
        const a = Math.random() * TAU;
        this.spawn(x, y, Math.cos(a) * 120, Math.sin(a) * 120, 0.28, 5, '#ff5252', 'dot');
      }
    }
  }

  emitSteam(x: number, y: number) {
    this.spawn(
      x + (Math.random() - 0.5) * 24,
      y - 16,
      (Math.random() - 0.5) * 18,
      -34 - Math.random() * 24,
      0.75,
      8 + Math.random() * 6,
      'rgba(255, 245, 232, 0.42)',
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

  update(dt: number) {
    this.shake = Math.max(0, this.shake - dt * 24);
    let n = 0;
    for (const p of this.list) {
      p.life -= dt;
      if (p.life <= 0) continue;
      p.vy += p.gravity * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vx *= 0.94;
      p.vy *= 0.94;
      this.list[n++] = p;
    }
    this.list.length = n;
  }

  draw(ctx: CanvasRenderingContext2D) {
    for (const p of this.list) {
      const t = Math.max(0, p.life / p.max);
      ctx.save();
      ctx.globalAlpha = t;
      ctx.translate(p.x, p.y);
      if (p.shape === 'ring') {
        const curR = p.size * (1.15 - t * 0.8);
        ctx.strokeStyle = p.color;
        ctx.lineWidth = Math.max(2, 7 * t);
        ctx.beginPath();
        ctx.arc(0, 0, curR, 0, TAU);
        ctx.stroke();
      } else if (p.shape === 'smoke') {
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(0, 0, p.size * (1.55 - t * 0.55), 0, TAU);
        ctx.fill();
      } else if (p.shape === 'heart') {
        const s = p.size * (0.85 + (1 - t) * 0.35);
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.moveTo(0, s * 0.55);
        ctx.bezierCurveTo(-s, -s * 0.15, -s * 0.65, -s, 0, -s * 0.35);
        ctx.bezierCurveTo(s * 0.65, -s, s, -s * 0.15, 0, s * 0.55);
        ctx.fill();
      } else if (p.shape === 'spark') {
        const s = p.size * t;
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.moveTo(0, -s);
        ctx.lineTo(s * 0.4, -s * 0.4);
        ctx.lineTo(s, 0);
        ctx.lineTo(s * 0.4, s * 0.4);
        ctx.lineTo(0, s);
        ctx.lineTo(-s * 0.4, s * 0.4);
        ctx.lineTo(-s, 0);
        ctx.lineTo(-s * 0.4, -s * 0.4);
        ctx.closePath();
        ctx.fill();
      } else {
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(0, 0, p.size * t, 0, TAU);
        ctx.fill();
      }
      ctx.restore();
    }
  }
}

/** 纯离线轻快五声音阶夜市循环背景音乐 */
export class NightMarketBGM {
  private step = 0;
  private accum = 0;
  private readonly melody = [523.25, 587.33, 659.25, 783.99, 659.25, 880, 783.99, 659.25, 587.33, 659.25, 523.25, 0, 659.25, 783.99, 880, 1046.5];
  private readonly bass = [130.81, 0, 196, 0, 146.83, 0, 196, 0, 174.61, 0, 196, 0, 164.81, 0, 196, 0];

  tick(dt: number, ctx: AudioContext | undefined, active: boolean, muted: boolean, fever: boolean) {
    if (!active || muted || !ctx || ctx.state !== 'running') return;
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
      g.gain.setValueAtTime(0.022, now);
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
      g.gain.setValueAtTime(0.026, now);
      g.gain.exponentialRampToValueAtTime(0.0006, now + stepDur * 0.75);
      osc.connect(g);
      g.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + stepDur * 0.8);
    }
  }
}
