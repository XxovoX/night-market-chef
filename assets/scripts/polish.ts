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
  private maxCount = 240;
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

  trigger(kind: EffectKind, x: number, y: number, weaponIdx = 0) {
    if (kind === 'hit') {
      // 分武器差异化命中打击感反馈
      if (weaponIdx === 1) {
        this.spawn(x, y, 0, -24, 0.28, 12, 'rgba(255,248,236,0.55)', 'smoke');
        this.spawn(x, y, 0, 0, 0.18, 22, '#f5d08a', 'ring');
      } else if (weaponIdx === 2) {
        for (let i = 0; i < 4; i++) {
          const a = Math.random() * TAU;
          this.spawn(x, y, Math.cos(a) * 90, Math.sin(a) * 90 - 25, 0.24, 4.5, '#ff4d2e', 'dot', 180);
        }
      } else if (weaponIdx === 3) {
        this.shake = Math.max(this.shake, 2.2);
        this.spawn(x, y, 0, 0, 0.2, 28, '#ffe082', 'ring');
        for (let i = 0; i < 4; i++) {
          const a = Math.random() * TAU;
          this.spawn(x, y, Math.cos(a) * 120, Math.sin(a) * 120, 0.22, 4, '#ffd166', 'dot');
        }
      } else if (weaponIdx === 4) {
        for (let i = 0; i < 5; i++) {
          const a = Math.random() * TAU;
          this.spawn(x, y, Math.cos(a) * 135, Math.sin(a) * 135, 0.22, 5.5, '#fbbf24', 'spark');
        }
      } else if (weaponIdx === 5) {
        for (let i = 0; i < 4; i++) {
          const a = Math.random() * TAU;
          this.spawn(x, y, Math.cos(a) * 110, Math.sin(a) * 110, 0.2, 4, '#fde68a', 'dot');
        }
      } else if (weaponIdx === 6) {
        this.shake = Math.max(this.shake, 4.2);
        this.spawn(x, y, 0, 0, 0.28, 36, '#4ade80', 'ring');
      } else if (weaponIdx === 7) {
        for (let i = 0; i < 4; i++) {
          const a = Math.random() * TAU;
          this.spawn(x, y, Math.cos(a) * 95, Math.sin(a) * 95, 0.28, 6, '#ffe066', 'spark');
        }
      } else {
        for (let i = 0; i < 3; i++) {
          const a = Math.random() * TAU;
          const sp = 80 + Math.random() * 110;
          this.spawn(x, y, Math.cos(a) * sp, Math.sin(a) * sp, 0.22, 4, '#ffb347', 'dot');
        }
      }
    } else if (kind === 'crit') {
      this.shake = Math.max(this.shake, 3.8);
      this.spawn(x, y, 0, 0, 0.22, 34, '#ffe066', 'ring');
      for (let i = 0; i < 7; i++) {
        const a = (TAU * i) / 7 + Math.random() * 0.3;
        const sp = 115 + Math.random() * 135;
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
      this.shake = Math.max(this.shake, 7.8);
      this.spawn(x, y, 0, 0, 0.36, 122, '#ffd65a', 'ring');
      for (let i = 0; i < 16; i++) {
        const a = (TAU * i) / 16 + Math.random() * 0.2;
        const sp = 140 + Math.random() * 160;
        this.spawn(x, y, Math.cos(a) * sp, Math.sin(a) * sp, 0.42, 6, i % 2 ? '#ff8a3d' : '#ffe066', 'spark');
      }
    } else if (kind === 'fever' || kind === 'evo') {
      this.shake = Math.max(this.shake, 8.8);
      this.spawn(x, y, 0, 0, 0.5, 168, kind === 'evo' ? '#ffd65a' : '#ff7b3b', 'ring');
      for (let i = 0; i < 24; i++) {
        const a = (TAU * i) / 24;
        const sp = 160 + Math.random() * 190;
        this.spawn(x, y, Math.cos(a) * sp, Math.sin(a) * sp, 0.55, 7, i % 2 ? '#ffd65a' : '#ff6b4a', 'spark');
      }
    } else if (kind === 'dash') {
      this.shake = Math.max(this.shake, 4.5);
      this.spawn(x, y, 0, 0, 0.3, 130, '#ffd65a', 'ring');
      for (let i = 0; i < 12; i++) {
        const a = (TAU * i) / 12 + Math.random() * 0.2;
        const sp = 120 + Math.random() * 140;
        this.spawn(x, y, Math.cos(a) * sp, Math.sin(a) * sp, 0.32, 6, i % 2 ? '#ffe066' : '#ff8a3d', 'spark');
      }
    } else if (kind === 'hurt') {
      this.shake = Math.max(this.shake, 6.2);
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

/**
 * 独立游戏级程序化音效引擎（纯离线 WebAudio）：
 * - 8 把武器各自独立打击音效 + 60ms 节流 + 随机微音高防听觉疲劳
 * - 拾取经验球五声音阶递增（Vampire Survivors 式多巴胺音阶）
 * - 白银 / 黄金 / 棱彩三阶海克斯出现、悬停、刷新、锁定全套仪式感音效
 */
export class SoundEngine {
  ctx?: AudioContext;
  muted = false;
  private noiseBuf?: AudioBuffer;
  private lastPlayed = new Map<string, number>();
  private xpStreak = 0;
  private lastXpMs = 0;
  private coinStreak = 0;
  private lastCoinMs = 0;
  private readonly xpScale = [523.25, 587.33, 659.25, 783.99, 880, 1046.5, 1174.66, 1318.5, 1567.98];

  unlock() {
    if (this.muted) return;
    const AC = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AC) return;
    if (!this.ctx) {
      this.ctx = new AC();
      this.initNoise();
    }
    if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
  }

  private initNoise() {
    if (!this.ctx) return;
    const len = Math.floor(this.ctx.sampleRate * 0.25);
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    this.noiseBuf = buf;
  }

  private tone(freq: number, endFreq: number, dur: number, type: OscillatorType, vol: number, delay = 0) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(Math.max(40, freq), t);
    osc.frequency.exponentialRampToValueAtTime(Math.max(40, endFreq), t + dur);
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0007, t + dur);
    osc.connect(g);
    g.connect(this.ctx.destination);
    osc.start(t);
    osc.stop(t + dur + 0.015);
  }

  private noise(dur: number, filterType: BiquadFilterType, freq: number, vol: number, delay = 0) {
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
    g.connect(this.ctx.destination);
    src.start(t);
    src.stop(t + dur + 0.01);
  }

  play(ev: number | SoundEvent | 'hex_hover') {
    if (this.muted) return;
    const key = typeof ev === 'number' ? (ev === 0 ? 'hit_0' : ev === 1 ? 'fed' : ev === 2 ? 'hex_reveal_gold' : 'fever') : ev;
    const nowMs = performance.now();
    // 高频命中与拾取 60ms 节流（海克斯仪式音效不节流）
    const throttle = key.startsWith('hex_') || key === 'fever' || key === 'finish' ? 20 : 60;
    if (nowMs - (this.lastPlayed.get(key) || 0) < throttle) return;
    this.lastPlayed.set(key, nowMs);

    if (!this.ctx) this.unlock();
    if (!this.ctx || this.ctx.state !== 'running') return;
    const jit = () => 0.94 + Math.random() * 0.12;

    switch (key) {
      case 'hit_0': // 炭火烤串：清脆穿刺
        this.tone(620 * jit(), 230, 0.055, 'triangle', 0.05);
        this.noise(0.03, 'highpass', 2400, 0.025);
        break;
      case 'hit_1': // 小笼包蒸笼：Q弹闷撞
        this.tone(260 * jit(), 135, 0.075, 'sine', 0.065);
        break;
      case 'hit_2': // 牛油火锅：滚油滋啦
        this.noise(0.07, 'bandpass', 3200 * jit(), 0.045);
        this.tone(420 * jit(), 260, 0.05, 'sawtooth', 0.02);
        break;
      case 'hit_3': // 手打牛肉丸：弹性 Duang!
        this.tone(210 * jit(), 520 * jit(), 0.09, 'sine', 0.075);
        break;
      case 'hit_4': // 铁板烤冷面铲：金属横扫
        this.noise(0.065, 'bandpass', 1800 * jit(), 0.04);
        this.tone(480 * jit(), 210, 0.07, 'triangle', 0.05);
        break;
      case 'hit_5': // 长嘴壶工夫茶：高压水柱
        this.noise(0.06, 'highpass', 3600 * jit(), 0.035);
        this.tone(920 * jit(), 680, 0.055, 'sine', 0.04);
        break;
      case 'hit_6': // 臭豆腐螺蛳粉：重低音香气冲击波
        this.tone(135 * jit(), 52, 0.16, 'sine', 0.095);
        this.noise(0.09, 'lowpass', 650, 0.045);
        break;
      case 'hit_7': // 糖画转盘：晶莹风铃叮铃
        this.tone(1046 * jit(), 1318 * jit(), 0.09, 'sine', 0.048);
        break;
      case 'crit': // 暴击清脆裂响
        this.tone(880 * jit(), 1320, 0.065, 'triangle', 0.055);
        break;
      case 'fed': // 食客满足上升双音
        this.tone(540 * jit(), 760, 0.07, 'sine', 0.055, 0);
        this.tone(760 * jit(), 1020, 0.09, 'sine', 0.048, 0.045);
        break;
      case 'pickup_xp': {
        // Vampire Survivors 式五声音阶递增
        this.xpStreak = nowMs - this.lastXpMs < 550 ? Math.min(this.xpScale.length - 1, this.xpStreak + 1) : 0;
        this.lastXpMs = nowMs;
        const f = this.xpScale[this.xpStreak];
        this.tone(f, f * 1.06, 0.075, 'sine', 0.052);
        break;
      }
      case 'pickup_coin': {
        this.coinStreak = nowMs - this.lastCoinMs < 600 ? Math.min(6, this.coinStreak + 1) : 0;
        this.lastCoinMs = nowMs;
        const mul = 1 + this.coinStreak * 0.05;
        this.tone(987.77 * mul, 987.77 * mul, 0.055, 'triangle', 0.05, 0);
        this.tone(1318.5 * mul, 1318.5 * mul, 0.09, 'sine', 0.055, 0.045);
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
        this.tone(760, 880, 0.03, 'sine', 0.025);
        break;
      case 'hex_reroll':
        this.noise(0.05, 'bandpass', 2200, 0.05, 0);
        this.tone(420, 620, 0.05, 'triangle', 0.05, 0.03);
        this.tone(560, 820, 0.06, 'triangle', 0.05, 0.08);
        break;
      case 'hex_reveal_silver':
        this.noise(0.04, 'highpass', 2800, 0.035, 0);
        this.tone(587, 880, 0.14, 'sine', 0.065, 0.02);
        break;
      case 'hex_reveal_gold':
        this.tone(440, 554, 0.12, 'triangle', 0.07, 0);
        this.tone(554, 659, 0.14, 'triangle', 0.075, 0.07);
        this.tone(880, 1108, 0.22, 'sine', 0.075, 0.14);
        break;
      case 'hex_reveal_prism':
        this.tone(110, 65, 0.28, 'sine', 0.11, 0);
        this.tone(523, 659, 0.14, 'triangle', 0.07, 0.04);
        this.tone(784, 1046, 0.16, 'sine', 0.075, 0.11);
        this.tone(1046, 1568, 0.26, 'sine', 0.08, 0.19);
        this.noise(0.14, 'highpass', 4200, 0.035, 0.12);
        break;
      case 'hex_select_silver':
        this.tone(660, 990, 0.09, 'triangle', 0.07, 0);
        break;
      case 'hex_select_gold':
        this.tone(220, 160, 0.1, 'sine', 0.08, 0);
        this.tone(659, 988, 0.16, 'triangle', 0.08, 0.03);
        break;
      case 'hex_select_prism':
        this.tone(130, 55, 0.26, 'sine', 0.12, 0);
        this.tone(587, 880, 0.12, 'triangle', 0.075, 0.04);
        this.tone(880, 1175, 0.15, 'triangle', 0.08, 0.1);
        this.tone(1175, 1760, 0.28, 'sine', 0.085, 0.17);
        break;
      case 'boom':
        this.tone(150, 48, 0.22, 'sine', 0.11, 0);
        this.noise(0.14, 'lowpass', 900, 0.065, 0);
        break;
      case 'hurt':
        this.tone(180, 85, 0.12, 'sawtooth', 0.065, 0);
        break;
      case 'fever':
        this.tone(392, 587, 0.12, 'sawtooth', 0.065, 0);
        this.tone(587, 880, 0.18, 'sawtooth', 0.07, 0.09);
        this.tone(880, 1175, 0.26, 'triangle', 0.075, 0.2);
        break;
      case 'dash':
        this.noise(0.11, 'bandpass', 1400, 0.08, 0);
        this.tone(320, 740, 0.12, 'triangle', 0.075, 0);
        break;
      case 'finish':
        this.tone(523, 523, 0.12, 'triangle', 0.075, 0);
        this.tone(659, 659, 0.12, 'triangle', 0.075, 0.08);
        this.tone(784, 1046, 0.24, 'triangle', 0.085, 0.16);
        break;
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
