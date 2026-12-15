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
  private master?: AudioNode;
  private echoSend?: GainNode;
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
      this.initBus();
      this.initNoise();
    }
    if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
  }

  private initBus() {
    if (!this.ctx) return;
    const comp = this.ctx.createDynamicsCompressor();
    comp.threshold.value = -14;
    comp.knee.value = 18;
    comp.ratio.value = 4;
    comp.attack.value = 0.004;
    comp.release.value = 0.14;
    comp.connect(this.ctx.destination);
    this.master = comp;

    // 轻量质感双抽头回声总线（专供三选一/刷新/进化等仪式感音效，营造通透大厂空间尾韵）
    const send = this.ctx.createGain();
    send.gain.value = 0.34;
    const lp = this.ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 3400;
    const d1 = this.ctx.createDelay(0.3);
    d1.delayTime.value = 0.068;
    const g1 = this.ctx.createGain();
    g1.gain.value = 0.42;
    const d2 = this.ctx.createDelay(0.3);
    d2.delayTime.value = 0.145;
    const g2 = this.ctx.createGain();
    g2.gain.value = 0.24;

    send.connect(lp);
    lp.connect(d1);
    d1.connect(g1);
    g1.connect(comp);
    d1.connect(d2);
    d2.connect(g2);
    g2.connect(comp);
    this.echoSend = send;
  }

  private initNoise() {
    if (!this.ctx) return;
    const len = Math.floor(this.ctx.sampleRate * 0.35);
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    this.noiseBuf = buf;
  }

  private outNode(): AudioNode {
    return this.master ?? this.ctx!.destination;
  }

  private tone(freq: number, endFreq: number, dur: number, type: OscillatorType, vol: number, delay = 0, wet = false) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(Math.max(36, freq), t);
    osc.frequency.exponentialRampToValueAtTime(Math.max(36, endFreq), t + dur);
    g.gain.setValueAtTime(0.0005, t);
    g.gain.linearRampToValueAtTime(vol, t + Math.min(0.008, dur * 0.2));
    g.gain.exponentialRampToValueAtTime(0.0007, t + dur);
    osc.connect(g);
    g.connect(this.outNode());
    if (wet && this.echoSend) g.connect(this.echoSend);
    osc.start(t);
    osc.stop(t + dur + 0.02);
  }

  /** 双微失谐水晶钟/金属泛音（模拟金铲铲/炉石出金出彩的清脆饱满音色） */
  private chime(freq: number, dur: number, vol: number, delay = 0, wet = true) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime + delay;
    const partials: [number, OscillatorType, number, number][] = [
      [1, 'triangle', vol, dur],
      [1.004, 'sine', vol * 0.55, dur * 0.95],
      [2.0, 'sine', vol * 0.32, dur * 0.65],
      [3.01, 'sine', vol * 0.14, dur * 0.35],
    ];
    for (const [mul, type, amp, d] of partials) {
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq * mul, t);
      g.gain.setValueAtTime(0.0005, t);
      g.gain.linearRampToValueAtTime(amp, t + 0.006);
      g.gain.exponentialRampToValueAtTime(0.0006, t + d);
      osc.connect(g);
      g.connect(this.outNode());
      if (wet && this.echoSend) g.connect(this.echoSend);
      osc.start(t);
      osc.stop(t + d + 0.02);
    }
  }

  private noise(dur: number, filterType: BiquadFilterType, freq: number, vol: number, delay = 0, wet = false) {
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
    g.connect(this.outNode());
    if (wet && this.echoSend) g.connect(this.echoSend);
    src.start(t);
    src.stop(t + dur + 0.015);
  }

  /** 牌面切风 / 洗牌扫频噪音 */
  private sweepNoise(dur: number, startFreq: number, endFreq: number, vol: number, delay = 0, wet = true) {
    if (!this.ctx || !this.noiseBuf) return;
    const t = this.ctx.currentTime + delay;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuf;
    const flt = this.ctx.createBiquadFilter();
    flt.type = 'bandpass';
    flt.Q.value = 1.8;
    flt.frequency.setValueAtTime(startFreq, t);
    flt.frequency.exponentialRampToValueAtTime(endFreq, t + dur);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.0005, t);
    g.gain.linearRampToValueAtTime(vol, t + dur * 0.25);
    g.gain.exponentialRampToValueAtTime(0.0008, t + dur);
    src.connect(flt);
    flt.connect(g);
    g.connect(this.outNode());
    if (wet && this.echoSend) g.connect(this.echoSend);
    src.start(t);
    src.stop(t + dur + 0.015);
  }

  play(ev: number | SoundEvent | 'hex_hover') {
    if (this.muted) return;
    const key = typeof ev === 'number' ? (ev === 0 ? 'hit_0' : ev === 1 ? 'fed' : ev === 2 ? 'hex_reveal_gold' : 'fever') : ev;
    const nowMs = performance.now();
    // 高频命中与拾取 60ms 节流（海克斯仪式音效不丢音）
    const throttle = key.startsWith('hex_') || key === 'fever' || key === 'finish' ? 18 : 60;
    if (nowMs - (this.lastPlayed.get(key) || 0) < throttle) return;
    this.lastPlayed.set(key, nowMs);

    if (!this.ctx) this.unlock();
    if (!this.ctx) return;
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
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
        // 清脆微动机械轻敲（滑过三张卡时滴答解压）
        this.tone(1180, 1480, 0.032, 'triangle', 0.06, 0);
        this.noise(0.018, 'highpass', 3600, 0.03, 0);
        break;
      case 'hex_reroll':
        // 参考金铲铲 D 牌 / 老虎机洗牌：四连机械拨片咔哒 + 牌面切风 + 落锁脆响
        this.sweepNoise(0.14, 900, 3400, 0.14, 0, true);
        this.tone(360, 520, 0.04, 'triangle', 0.11, 0);
        this.tone(460, 660, 0.04, 'triangle', 0.12, 0.04);
        this.tone(580, 820, 0.045, 'triangle', 0.13, 0.08);
        this.tone(740, 1060, 0.055, 'triangle', 0.14, 0.12);
        this.chime(1174.66, 0.22, 0.11, 0.15, true);
        this.noise(0.03, 'highpass', 3200, 0.08, 0.15);
        break;
      case 'hex_reveal_silver':
        // 三张牌依次切风翻开（0/60/120ms 音画同步）+ 银钟大三和弦
        this.sweepNoise(0.07, 1200, 3000, 0.1, 0, false);
        this.sweepNoise(0.07, 1400, 3400, 0.1, 0.06, false);
        this.sweepNoise(0.08, 1600, 3800, 0.11, 0.12, true);
        this.tone(196, 130, 0.16, 'sine', 0.14, 0);
        this.chime(587.33, 0.26, 0.11, 0.02, true);
        this.chime(739.99, 0.28, 0.12, 0.08, true);
        this.chime(880.0, 0.38, 0.14, 0.14, true);
        break;
      case 'hex_reveal_gold':
        // 参考炉石出金 / 吸血鬼幸存者升级号角：低音托底 + 三连切风 + 金色明亮大三琶音 + 叮铃星光
        this.tone(146.83, 98, 0.26, 'sine', 0.2, 0);
        this.sweepNoise(0.08, 1000, 3200, 0.11, 0, false);
        this.sweepNoise(0.08, 1400, 3800, 0.12, 0.06, false);
        this.sweepNoise(0.1, 1800, 4400, 0.13, 0.12, true);
        this.chime(523.25, 0.28, 0.12, 0.01, true);
        this.chime(659.25, 0.3, 0.13, 0.07, true);
        this.chime(783.99, 0.34, 0.14, 0.13, true);
        this.chime(1046.5, 0.52, 0.17, 0.19, true);
        this.chime(1567.98, 0.42, 0.09, 0.22, true);
        break;
      case 'hex_reveal_prism':
        // 参考海克斯棱彩降临：Sub 低音炮冲击 + 极速梦幻扫弦 + 水晶星尘爆发
        this.tone(110, 46, 0.42, 'sine', 0.26, 0, true);
        this.tone(220, 110, 0.22, 'triangle', 0.14, 0);
        this.sweepNoise(0.24, 900, 5600, 0.16, 0.02, true);
        this.chime(523.25, 0.32, 0.12, 0.03, true);
        this.chime(659.25, 0.34, 0.13, 0.08, true);
        this.chime(783.99, 0.38, 0.14, 0.13, true);
        this.chime(987.77, 0.42, 0.14, 0.18, true);
        this.chime(1174.66, 0.48, 0.15, 0.23, true);
        this.chime(1567.98, 0.65, 0.18, 0.28, true);
        this.chime(2093.0, 0.52, 0.1, 0.32, true);
        break;
      case 'hex_select_silver':
        // 机械锁定咔哒 + 清亮上升五度确认音
        this.tone(240, 110, 0.12, 'sine', 0.18, 0);
        this.noise(0.035, 'bandpass', 2400, 0.11, 0);
        this.chime(659.25, 0.2, 0.13, 0.01, true);
        this.chime(987.77, 0.34, 0.16, 0.06, true);
        break;
      case 'hex_select_gold':
        // 重锤盖金印 + 金属锁扣 + 明亮大三和弦绽放
        this.tone(190, 62, 0.22, 'sine', 0.24, 0, true);
        this.noise(0.05, 'bandpass', 2200, 0.13, 0);
        this.chime(587.33, 0.24, 0.13, 0.02, true);
        this.chime(739.99, 0.28, 0.14, 0.06, true);
        this.chime(880.0, 0.34, 0.15, 0.1, true);
        this.chime(1174.66, 0.52, 0.19, 0.14, true);
        break;
      case 'hex_select_prism':
        // 神装超武/棱彩锁定：震撼低音砸落 + 能量注入扫频 + 璀璨水晶尾韵
        this.tone(135, 44, 0.36, 'sine', 0.28, 0, true);
        this.tone(270, 120, 0.18, 'triangle', 0.15, 0);
        this.sweepNoise(0.22, 1200, 6000, 0.16, 0.02, true);
        this.chime(587.33, 0.28, 0.13, 0.02, true);
        this.chime(880.0, 0.34, 0.15, 0.07, true);
        this.chime(1174.66, 0.42, 0.16, 0.12, true);
        this.chime(1479.98, 0.54, 0.18, 0.17, true);
        this.chime(1760.0, 0.68, 0.2, 0.22, true);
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
