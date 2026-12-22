/**
 * 局内世界渲染 + 屏外目标箭头 + 首页灯笼：由 web.ts 的 drawScene 移植到微信 Canvas 2D，
 * 复用同一套预烘焙贴图与粒子池（FxPool）。
 */
import { dashGesture } from '../web/dash';
import { Game, TAU } from '../assets/scripts/game';
import type { FxPool } from '../assets/scripts/polish';
import { G, getBubbleWidth, getTextSprite } from './gfx';
import { buffArrowTag, drawBuffGlyph, drawCameraShot } from '../web/renderer';

const VIEW_W = 750;

export interface JoyState {
  active: boolean;
  ox: number;
  oy: number;
  x: number;
  y: number;
  dx: number;
  dy: number;
}

export interface SceneOpts {
  ctx: CanvasRenderingContext2D;
  game: Game | null;
  now: number;
  viewH: number;
  fx: FxPool;
  wheelAngle: number;
  joy: JoyState;
}

function rr(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
}

export function drawLanterns(ctx: CanvasRenderingContext2D, now: number, viewW: number) {
  ctx.save();
  ctx.strokeStyle = 'rgba(255, 214, 140, 0.28)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, 26);
  ctx.quadraticCurveTo(viewW / 2, 62, viewW, 26);
  ctx.stroke();
  let gradient: CanvasGradient | null = null;
  for (let i = 1; i <= 5; i++) {
    const t = i / 6;
    const lx = viewW * t;
    const ly = 26 + 4 * t * (1 - t) * 36;
    const sway = Math.sin(now * 0.0025 + i * 1.1) * 4;
    ctx.save();
    ctx.translate(lx + sway, ly + 16);
    if (!gradient) {
      gradient = ctx.createRadialGradient(0, 0, 2, 0, 0, 36);
      gradient.addColorStop(0, 'rgba(255, 140, 66, 0.32)');
      gradient.addColorStop(1, 'rgba(255, 140, 66, 0)');
    }
    ctx.fillStyle = gradient;
    ctx.beginPath();
    ctx.arc(0, 0, 36, 0, TAU);
    ctx.fill();
    ctx.fillStyle = '#e63946';
    ctx.strokeStyle = '#ffd65a';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(0, -2, 11, 14, 0, 0, TAU);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }
  ctx.restore();
}

export function drawWorld(o: SceneOpts) {
  const { ctx, game, now, viewH, fx, wheelAngle, joy } = o;
  const cx = VIEW_W / 2;
  const cy = viewH / 2;
  const mapHalfW = 1280;
  const mapHalfH = 810;
  const rawCamX = game ? game.player.x : now * 0.025;
  const rawCamY = game ? game.player.y : Math.sin(now * 0.0005) * 40;
  const maxCamX = Math.max(0, mapHalfW - cx);
  const maxCamY = Math.max(0, mapHalfH - cy);
  const camX = game ? Math.max(-maxCamX, Math.min(maxCamX, rawCamX)) : rawCamX;
  const camY = game ? Math.max(-maxCamY, Math.min(maxCamY, rawCamY)) : rawCamY;

  ctx.fillStyle = '#18121a';
  ctx.fillRect(0, 0, VIEW_W, viewH);

  if (!game) {
    drawLanterns(ctx, now, VIEW_W);
    return;
  }

  ctx.save();
  ctx.translate(cx, cy);
  ctx.translate(-camX, -camY);

  const visL = camX - VIEW_W / 2;
  const visR = camX + VIEW_W / 2;
  const visT = camY - viewH / 2;
  const visB = camY + viewH / 2;

  // 0. 西湖湖滨大地图
  const mapSrc: any = (G.plazaMap && (G.plazaMap.naturalWidth || G.plazaMap.width) > 0 ? G.plazaMap : null);
  if (mapSrc) {
    const bx0 = Math.max(-mapHalfW, visL - 80);
    const bx1 = Math.min(mapHalfW, visR + 80);
    const by0 = Math.max(-mapHalfH, visT - 80);
    const by1 = Math.min(mapHalfH, visB + 80);
    const iw = mapSrc.naturalWidth || mapSrc.width;
    const ih = mapSrc.naturalHeight || mapSrc.height;
    const sw = ((bx1 - bx0) / (mapHalfW * 2)) * iw;
    const sh = ((by1 - by0) / (mapHalfH * 2)) * ih;
    ctx.drawImage(mapSrc, ((bx0 + mapHalfW) / (mapHalfW * 2)) * iw, ((by0 + mapHalfH) / (mapHalfH * 2)) * ih, sw, sh, bx0, by0, bx1 - bx0, by1 - by0);
    ctx.fillStyle = 'rgba(14, 10, 22, 0.24)';
    ctx.fillRect(bx0, by0, bx1 - bx0, by1 - by0);
    ctx.drawImage(G.warmGlowTex, game.player.x - 190, game.player.y - 190, 380, 380);
  }

  // 1.5 地面残留
  for (const hz of game.hazards) {
    if (hz.x < visL - 140 || hz.x > visR + 140 || hz.y < visT - 140 || hz.y > visB + 140) continue;
    ctx.save();
    ctx.translate(hz.x, hz.y);
    ctx.globalAlpha = Math.min(0.88, hz.life * 0.55);
    const tex = hz.kind === 'tofu' ? G.tofuGlowTex : hz.kind === 'chili' ? G.chiliPoolTex : hz.kind === 'sauce' ? G.saucePoolTex : hz.kind === 'tea' ? G.teaMistTex : G.sugarPoolTex;
    ctx.drawImage(tex, -hz.r, -hz.r, hz.r * 2, hz.r * 2);
    ctx.restore();
  }

  // 1.8 Boss 二阶段追踪聚光灯
  for (const sp of game.spotlights) {
    if (sp.x < visL - 100 || sp.x > visR + 100 || sp.y < visT - 100 || sp.y > visB + 100) continue;
    const spPulse = 1 + Math.sin(now * 0.012) * 0.04;
    const sr = sp.r * spPulse;
    ctx.drawImage(G.spotlightTex, sp.x - sr, sp.y - sr, sr * 2, sr * 2);
    ctx.save();
    ctx.globalAlpha = 0.58;
    ctx.drawImage(G.hotpotWarnTex, sp.x - sp.r, sp.y - sp.r, sp.r * 2, sp.r * 2);
    ctx.restore();
  }

  // 1.9 地面掉落
  for (const q of game.loot.items) {
    if (q.life <= 0) continue;
    if (q.x < visL - 80 || q.x > visR + 80 || q.y < visT - 80 || q.y > visB + 80) continue;
    const pulling = q.wait === 1 && q.pullDelay <= 0 && (q.kind === 0 || q.kind === 1);
    if (pulling) {
      const dx = game.player.x - q.x;
      const dy = game.player.y - q.y;
      const len = Math.hypot(dx, dy) || 1;
      const tailLen = Math.min(44, 22 + len * 0.08);
      const tailH = q.kind === 1 ? 16 : q.power >= 8 ? 16 : 13;
      const trailTex = q.kind === 1 ? G.coinTrailTex : q.power >= 8 ? G.xpBigTrailTex : G.xpTrailTex;
      ctx.save();
      ctx.translate(q.x, q.y);
      ctx.rotate(Math.atan2(dy, dx));
      ctx.globalAlpha = 0.88;
      ctx.drawImage(trailTex, -tailLen, -tailH / 2, tailLen + 5, tailH);
      ctx.restore();
    }
    const bob = pulling ? 0 : Math.sin(now * 0.0065 + q.id) * 2.2;
    if (q.kind === 0 || q.kind === 1) {
      const big = q.power >= 8;
      const superXp = q.kind === 0 && q.power >= 22;
      const drawSz = superXp ? 40 : big ? 36 : 30;
      const tex = q.kind === 1 ? (big ? G.coinOrbBigTex : G.coinOrbTex) : superXp ? G.xpOrbBigTex : big ? G.xpOrbMidTex : G.xpOrbTex;
      ctx.fillStyle = 'rgba(0,0,0,0.26)';
      ctx.beginPath();
      ctx.ellipse(q.x, q.y + (big ? 9 : 7), big ? 10.5 : 8, big ? 4 : 3.2, 0, 0, TAU);
      ctx.fill();
      ctx.drawImage(tex, q.x - drawSz / 2, q.y + bob - drawSz / 2, drawSz, drawSz);
      continue;
    }
    ctx.save();
    ctx.translate(q.x, q.y);
    if (q.kind === 2) {
      const lift = Math.sin(now * 0.0055 + q.id) * 3.5;
      ctx.drawImage(G.buffAuraTex, -32, -26, 64, 64);
      ctx.fillStyle = 'rgba(0,0,0,0.28)';
      ctx.beginPath();
      ctx.ellipse(0, 12, 13 - lift * 0.4, 4.5, 0, 0, TAU);
      ctx.fill();
      ctx.translate(0, -lift);
      ctx.fillStyle = '#ff9f1c';
      ctx.strokeStyle = '#fff3b0';
      ctx.lineWidth = 2.5;
      rr(ctx, -14, -12, 28, 24, 6);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#fff3b0';
      ctx.fillRect(-14, -2, 28, 4);
    } else if (q.kind === 3) {
      const lift = Math.sin(now * 0.006 + q.id) * 3;
      ctx.drawImage(G.buffAuraTex, -28, -24, 56, 56);
      ctx.translate(0, -lift);
      ctx.strokeStyle = '#ff4d4f';
      ctx.lineWidth = 6;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(0, 0, 11, Math.PI, 0);
      ctx.stroke();
      ctx.lineCap = 'butt';
      ctx.fillStyle = '#e2e8f0';
      ctx.fillRect(-14, 0, 6, 8);
      ctx.fillRect(8, 0, 6, 8);
    } else if (q.kind === 5) {
      const phase = (now * 0.00075 + q.id * 0.37) % 1;
      const lift = 3 + Math.sin(now * 0.0052 + q.id) * 3.6;
      const auraR = 34 + Math.sin(now * 0.004 + q.id) * 3;
      ctx.drawImage(G.buffAuraTex, -auraR, -auraR + 4, auraR * 2, auraR * 2);
      ctx.save();
      ctx.globalAlpha = (1 - phase) * 0.55;
      const ripR = 16 + phase * 24;
      ctx.drawImage(G.buffRippleTex, -ripR, -ripR + 4, ripR * 2, ripR * 2);
      ctx.restore();
      const shScale = Math.max(0.75, 1 - lift * 0.032);
      ctx.fillStyle = 'rgba(0,0,0,0.34)';
      ctx.beginPath();
      ctx.ellipse(0, 12, 14 * shScale, 5 * shScale, 0, 0, TAU);
      ctx.fill();
      ctx.save();
      ctx.translate(0, -lift);
      ctx.scale(1.16, 1.16);
      const sp = G.buffSprites[q.label];
      drawBuffGlyph(ctx, q.label, sp && (sp.naturalWidth || sp.width) > 0 ? sp : null);
      ctx.restore();
      for (let m = 0; m < 2; m++) {
        const mp = (now * 0.00095 + q.id * 0.29 + m * 0.5) % 1;
        const mx = (m === 0 ? -1 : 1) * (10 + Math.sin(mp * TAU + q.id) * 4);
        const my = 4 - mp * 26;
        const ms = 5.5 + (1 - mp) * 4.5;
        ctx.save();
        ctx.globalAlpha = Math.sin(mp * Math.PI) * 0.85;
        ctx.drawImage(G.softSparkGoldTex, mx - ms, my - ms, ms * 2, ms * 2);
        ctx.restore();
      }
    }
    ctx.restore();
  }

  // 2. 火锅池 / 香气波 / 颠勺气浪
  for (const q of game.shots.items) {
    if (q.x < visL - 200 || q.x > visR + 200 || q.y < visT - 200 || q.y > visB + 200) continue;
    if (q.kind === 2) {
      const isEvo = game.weapons[2] === 6;
      const flyDur = 0.36;
      if (q.age < flyDur) {
        const u = q.age / flyDur;
        const arcH = Math.sin(u * Math.PI) * 95;
        const warnR = q.r * (0.42 + 0.58 * u);
        ctx.save();
        ctx.globalAlpha = 0.45 + 0.45 * u;
        ctx.drawImage(G.hotpotWarnTex, q.tx - warnR, q.ty - warnR, warnR * 2, warnR * 2);
        ctx.restore();
        ctx.save();
        ctx.translate(q.x, q.y - arcH);
        ctx.rotate(u * TAU * 1.2);
        const sc = 0.85 + Math.sin(u * Math.PI) * 0.45;
        ctx.scale(sc, sc);
        const hs = G.dishSprites[2];
        if (hs && (hs.naturalWidth || hs.width) > 0) ctx.drawImage(hs, -28, -28, 56, 56);
        else {
          ctx.fillStyle = '#d9480f';
          ctx.beginPath();
          ctx.arc(0, 0, 18, 0, TAU);
          ctx.fill();
        }
        ctx.restore();
        continue;
      }
      const isWhiteBroth = q.mark === 1;
      const fade = Math.min(1, q.life / 0.45);
      ctx.save();
      ctx.globalAlpha = fade;
      ctx.translate(q.x, q.y);
      const pulseScale = 1 + Math.sin(q.age * 5.5 + q.id) * 0.03;
      const pr = q.r * pulseScale;
      ctx.drawImage(isWhiteBroth ? G.whiteBrothPoolTex : isEvo ? G.hotpotPoolEvoTex : G.hotpotPoolTex, -pr, -pr, pr * 2, pr * 2);
      ctx.save();
      ctx.globalAlpha = fade * (isEvo ? 0.52 : 0.34);
      ctx.drawImage(isWhiteBroth ? G.teaMistTex : G.dashWaveTex, -pr * 0.98, -pr * 0.98, pr * 1.96, pr * 1.96);
      ctx.restore();
      for (let b = 0; b < 5; b++) {
        const phase = (q.age * 1.55 + b * 0.37) % 1;
        const ang = b * 1.25 + q.id;
        const br = q.r * (0.2 + 0.52 * ((b * 0.29) % 1));
        const bx = Math.cos(ang) * br;
        const by = Math.sin(ang) * br;
        const bubR = 3.2 + Math.sin(phase * Math.PI) * 5.2;
        const ba = Math.sin(phase * Math.PI) * 0.72;
        ctx.fillStyle = isWhiteBroth ? `rgba(245, 252, 240, ${ba.toFixed(2)})` : `rgba(255, 198, 96, ${ba.toFixed(2)})`;
        ctx.beginPath();
        ctx.arc(bx, by, bubR, 0, TAU);
        ctx.fill();
        ctx.fillStyle = `rgba(255, 253, 240, ${(ba * 0.95).toFixed(2)})`;
        ctx.beginPath();
        ctx.arc(bx - bubR * 0.3, by - bubR * 0.3, Math.max(1.2, bubR * 0.32), 0, TAU);
        ctx.fill();
      }
      const hs2 = G.dishSprites[2];
      if (hs2 && (hs2.naturalWidth || hs2.width) > 0) {
        ctx.globalAlpha = fade * 0.78;
        const bob = Math.sin(q.age * 9) * 2;
        ctx.drawImage(hs2, -22, -22 + bob, 44, 44);
      }
      ctx.restore();
    } else if (q.kind === 6) {
      const isEvo = game.weapons[6] === 6;
      const progress = Math.min(1, q.age / 0.38);
      const curR = q.r * (0.25 + 0.75 * progress);
      const alpha = Math.max(0, 1 - progress * 0.88);
      ctx.save();
      ctx.translate(q.x, q.y);
      ctx.globalAlpha = alpha;
      ctx.drawImage(isEvo ? G.aromaWaveEvoTex : G.aromaWaveTex, -curR, -curR, curR * 2, curR * 2);
      const innerR = curR * 0.84;
      ctx.globalAlpha = alpha * 0.65;
      ctx.drawImage(isEvo ? G.aromaWaveEvoTex : G.aromaWaveTex, -innerR, -innerR, innerR * 2, innerR * 2);
      const puffTex = isEvo ? G.tofuGlowTex : G.teaMistTex;
      for (let p = 0; p < 6; p++) {
        const ang = (TAU * p) / 6 + q.age * 2.2 + q.id;
        const px = Math.cos(ang) * curR * 0.86;
        const py = Math.sin(ang) * curR * 0.86;
        const pr = 16 + progress * 14;
        ctx.globalAlpha = alpha * 0.52;
        ctx.drawImage(puffTex, px - pr, py - pr, pr * 2, pr * 2);
      }
      ctx.restore();
    } else if (q.kind === 8) {
      const progress = Math.min(1, q.age / 0.28);
      const curR = q.r * (0.32 + 0.72 * progress);
      ctx.save();
      ctx.translate(q.x, q.y);
      ctx.globalAlpha = Math.max(0, 1 - progress);
      ctx.drawImage(G.dashWaveTex, -curR, -curR, curR * 2, curR * 2);
      ctx.restore();
    }
  }

  // 4. 食客渲染
  let fedBubblesLeft = 5;
  let tauntBubblesLeft = 4;
  for (const e of game.guests.items) {
    const isTelegraph = (e.kind === 4 || e.kind === 7) && e.wait > 0 && e.leave <= 0;
    const padX = isTelegraph ? 460 : 140;
    const padT = isTelegraph ? 460 : 170;
    const padB = isTelegraph ? 460 : 120;
    if (e.x < visL - padX || e.x > visR + padX || e.y < visT - padT || e.y > visB + padB) continue;

    if (e.leave > 0) {
      const total = e.kind === 7 ? 1.6 : e.kind === 5 ? 1.05 : 0.95;
      const elapsed = total - Math.max(0, e.leave);
      const hop = Math.abs(Math.sin(e.age * 14 + e.id)) * (e.kind === 7 ? 4 : 9);
      const alpha = Math.min(1, e.leave / 0.3);
      ctx.save();
      ctx.translate(e.x, e.y);
      ctx.globalAlpha = alpha;
      if (e.kind >= 5 || e.id % 3 === 0) {
        ctx.globalAlpha = alpha * (e.kind === 7 ? 1 : 0.85);
        ctx.drawImage(G.warmGlowTex, -e.r * 2.05, -hop - e.r * 2.05, e.r * 4.1, e.r * 4.1);
        ctx.globalAlpha = alpha;
      }
      ctx.fillStyle = 'rgba(0, 0, 0, 0.26)';
      ctx.beginPath();
      ctx.ellipse(0, e.r * 0.84, e.r * 0.82, e.r * 0.32, 0, 0, TAU);
      ctx.fill();
      ctx.save();
      ctx.translate(0, -hop);
      ctx.rotate(Math.sin(e.age * 12 + e.id) * 0.08);
      const pack = G.guestPacks[e.kind];
      const sp = G.guestSprites[e.kind];
      if (sp && (sp.naturalWidth || sp.width) > 0) {
        const size = e.r * 2.55;
        if (Math.cos(e.angle) < 0) ctx.scale(-1, 1);
        ctx.drawImage((pack && pack.fed) || sp, -size / 2, -size / 2, size, size);
      } else {
        ctx.fillStyle = '#fde68a';
        ctx.strokeStyle = '#241218';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(0, 0, e.r * 0.88, 0, TAU);
        ctx.fill();
        ctx.stroke();
      }
      ctx.restore();
      for (let h = 0; h < 2; h++) {
        const hp = (e.age * 1.25 + h * 0.5 + (e.id % 7) * 0.11) % 1;
        const hx = (h === 0 ? -1 : 1) * (e.r * 0.62 + hp * 14);
        const hy = -e.r * 0.82 - hop - hp * 30;
        const hs = 6.2 + (1 - hp) * 3.6;
        ctx.globalAlpha = alpha * (1 - hp) * 0.96;
        ctx.fillStyle = h === 0 ? '#ff8ab4' : '#ffd65a';
        ctx.beginPath();
        ctx.moveTo(hx, hy + hs * 0.55);
        ctx.bezierCurveTo(hx - hs, hy - hs * 0.15, hx - hs * 0.65, hy - hs, hx, hy - hs * 0.35);
        ctx.bezierCurveTo(hx + hs * 0.65, hy - hs, hx + hs, hy - hs * 0.15, hx, hy + hs * 0.55);
        ctx.fill();
      }
      ctx.globalAlpha = alpha;
      ctx.textAlign = 'center';
      let bubble: string | null = null;
      if (e.kind === 7) bubble = '彻底喂服 · 五星好评！';
      else if (e.kind === 5) bubble = '大胃王吃饱啦！';
      else if (e.kind === 9) bubble = '探子：真香！';
      else if (e.kind === 6) bubble = '喵~ 吃饱了';
      else if (e.leave > total - 0.52 && e.id % 2 === 0) bubble = '嗝~ 吃饱啦';
      if (bubble && (e.kind >= 5 || fedBubblesLeft > 0)) {
        if (e.kind < 5) fedBubblesLeft--;
        const isLg = e.kind >= 5;
        const tw = getBubbleWidth(ctx, bubble, isLg);
        ctx.font = isLg ? 'bold 12px "PingFang SC", sans-serif' : 'bold 10.5px "PingFang SC", sans-serif';
        const bubbleY = -e.r * 1.2 - hop - 14 - Math.min(16, elapsed * 26);
        const floatFade = isLg ? 1 : Math.max(0, Math.min(1, (e.leave - (total - 0.52)) / 0.16));
        ctx.globalAlpha = alpha * floatFade;
        ctx.fillStyle = e.kind === 7 ? 'rgba(255, 224, 102, 0.96)' : 'rgba(255, 250, 240, 0.94)';
        ctx.strokeStyle = '#2d1814';
        ctx.lineWidth = 2;
        rr(ctx, -tw / 2, bubbleY, tw, 19, 9);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#2d1814';
        ctx.fillText(bubble, 0, bubbleY + 13.5);
      }
      ctx.restore();
      continue;
    }

    if (e.mark > 0 && e.leave <= 0) {
      ctx.save();
      ctx.strokeStyle = e.mark === 1 ? 'rgba(255, 214, 90, 0.9)' : e.mark === 2 ? '#e54d22' : e.mark === 3 ? '#ffd65a' : '#86efac';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(e.x, e.y, e.r + 8, e.angle - 0.7, e.angle + 0.7);
      ctx.stroke();
      ctx.restore();
    }
    if ((e.kind === 4 || e.kind === 7) && e.wait > 0) {
      const laneW = e.kind === 7 ? 52 : 28;
      const laneLen = 420;
      const pulse = 0.72 + 0.28 * Math.sin(now * 0.022);
      ctx.save();
      ctx.translate(e.x, e.y);
      ctx.rotate(e.angle);
      ctx.globalAlpha = pulse;
      ctx.drawImage(G.chargeLaneTex, 0, -laneW / 2, laneLen, laneW);
      for (let m = 0; m < 2; m++) {
        const mp = (now * 0.0022 + m * 0.5) % 1;
        const mx = 24 + mp * (laneLen - 48);
        const mr = laneW * 0.34;
        ctx.globalAlpha = Math.sin(mp * Math.PI) * 0.75;
        ctx.drawImage(G.hotpotWarnTex, mx - mr, -mr, mr * 2, mr * 2);
      }
      ctx.restore();
    }
    if (e.kind === 2 && e.wait > 0) {
      ctx.save();
      ctx.fillStyle = 'rgba(255, 250, 190, 0.24)';
      ctx.strokeStyle = 'rgba(255, 235, 130, 0.7)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(e.x, e.y);
      ctx.arc(e.x, e.y, 155, e.angle - 0.62, e.angle + 0.62);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    const isStaticProp = e.kind === 8;
    const stepFrame = isStaticProp ? 0 : Math.floor((e.age * 6.2 + e.id * 0.7) % 2);
    const strideTilt = isStaticProp ? 0 : (stepFrame === 0 ? -0.075 : 0.075) * (e.fire > 0 ? 1.55 : 1);
    const strideLift = isStaticProp ? 0 : stepFrame === 0 ? 2.4 : 0;
    const sqWave = e.squish > 0 ? Math.sin((e.squish / 0.16) * Math.PI) : 0;
    const kbTilt = Math.abs(e.kbx) + Math.abs(e.kby) > 70 ? Math.max(-0.26, Math.min(0.26, e.kbx * 0.00085)) : 0;
    const scaleX = 1 + (stepFrame === 0 ? -0.035 : 0.035) + sqWave * 0.3;
    const scaleY = 1 + (stepFrame === 0 ? 0.04 : -0.03) - sqWave * 0.24;
    ctx.save();
    ctx.translate(e.x, e.y);
    ctx.fillStyle = 'rgba(0,0,0,0.34)';
    ctx.beginPath();
    const shadowScale = 1 - strideLift * 0.035;
    ctx.ellipse(0, e.r * 0.84, e.r * 0.85 * shadowScale, e.r * 0.34 * shadowScale, 0, 0, TAU);
    ctx.fill();
    ctx.translate(0, -strideLift);
    if (strideTilt + kbTilt !== 0) ctx.rotate(strideTilt + kbTilt);
    const pack = G.guestPacks[e.kind];
    const sp = G.guestSprites[e.kind];
    const flipX = sp && (sp.naturalWidth || sp.width) > 0 && game.player.x < e.x ? -1 : 1;
    ctx.scale(scaleX * flipX, scaleY);
    if (sp && (sp.naturalWidth || sp.width) > 0) {
      const size = e.r * 2.55;
      const imgSrc = e.flash > 0 ? (pack && pack.flash) || sp : e.fire > 0 ? (pack && pack.fire) || sp : e.slow > 0 ? (pack && pack.slow) || sp : sp;
      ctx.drawImage(imgSrc, -size / 2, -size / 2, size, size);
    } else {
      ctx.fillStyle = e.flash > 0 ? '#ffffff' : '#fb923c';
      ctx.strokeStyle = '#241218';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(0, 0, e.r * 0.88, 0, TAU);
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(-14, -10);
      ctx.lineTo(-7, -26);
      ctx.lineTo(0, -12);
      ctx.moveTo(0, -12);
      ctx.lineTo(7, -26);
      ctx.lineTo(14, -10);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#241218';
      ctx.beginPath();
      ctx.arc(-6, -2, 2.5, 0, TAU);
      ctx.arc(6, -2, 2.5, 0, TAU);
      ctx.fill();
    }
    if (e.kind === 2 && e.wait > 0) {
      ctx.fillStyle = 'rgba(255,255,255,0.92)';
      ctx.beginPath();
      ctx.arc(e.r * 0.72, -e.r * 0.65, 10, 0, TAU);
      ctx.fill();
    }
    if (e.fire > 0) {
      const fr = 12 + Math.sin(now * 0.02 + e.id) * 2.5;
      ctx.drawImage(G.softSparkGoldTex, -fr, -e.r - 8 - fr, fr * 2, fr * 2);
    }
    if (e.fragile > 0) {
      const vr = e.r + 14;
      ctx.drawImage(G.tofuGlowTex, -vr, -vr, vr * 2, vr * 2);
    }
    ctx.restore();

    const mhp = Math.max(1, e.maxHp || e.hp);
    if (e.hp < mhp || e.kind === 5 || e.kind === 7 || e.kind === 9 || e.mark >= 2) {
      const bw = e.r * 1.85;
      const bx = e.x - bw / 2;
      const by = e.y - e.r - 14;
      const hpRatio = Math.max(0, Math.min(1, e.hp / mhp));
      ctx.fillStyle = 'rgba(20, 12, 18, 0.78)';
      ctx.fillRect(bx - 1, by - 1, bw + 2, 7);
      if (hpRatio > 0.01) {
        ctx.fillStyle = e.mark === 2 ? '#ef4444' : e.mark === 3 ? '#ffd65a' : e.mark === 4 ? '#86efac' : e.kind === 9 ? '#ffd65a' : e.kind === 6 ? '#fb923c' : '#ff6b5b';
        ctx.fillRect(bx, by, bw * hpRatio, 5);
      }
    }
    if (e.mark >= 2) {
      const rTag = e.mark === 2 ? '嗜辣评委' : e.mark === 3 ? '甜党评委' : '怕辣评委';
      ctx.fillStyle = e.mark === 2 ? '#ff9e75' : e.mark === 3 ? '#ffe066' : '#86efac';
      ctx.font = 'bold 12px "PingFang SC", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(rTag, e.x, e.y - e.r - 19);
    } else if (e.kind === 5 || e.kind === 6 || e.kind === 7 || e.kind === 9) {
      ctx.fillStyle = e.kind === 9 ? '#ffd65a' : '#fff5d6';
      ctx.font = 'bold 12px "PingFang SC", sans-serif';
      ctx.textAlign = 'center';
      const tag = e.kind === 9 ? `金冠VIP探子 ${Math.ceil(e.life)}s` : ['打工人', '大学生', '打卡拍客', '怕辣星人', '催单骑手', '深夜大胃王', '流浪橘猫', '毒舌探店博主', '爆香辣油桶', '美食探子'][e.kind] || '';
      ctx.fillText(tag, e.x, e.y - e.r - 19);
    } else if (tauntBubblesLeft > 0 && e.taunt && e.fire <= 0 && (e.x - game.player.x) ** 2 + (e.y - game.player.y) ** 2 < 290 ** 2) {
      tauntBubblesLeft--;
      ctx.save();
      const tw = getBubbleWidth(ctx, e.taunt, false);
      ctx.font = 'bold 11px "PingFang SC", sans-serif';
      const bx = e.x - tw / 2;
      const by = e.y - e.r - 36;
      ctx.fillStyle = 'rgba(255, 250, 240, 0.94)';
      ctx.strokeStyle = '#2d1814';
      ctx.lineWidth = 2;
      rr(ctx, bx, by, tw, 20, 8);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#2d1814';
      ctx.textAlign = 'center';
      ctx.fillText(e.taunt, e.x, by + 14);
      ctx.restore();
    }
  }

  // 5. 跟随橘猫
  if (game.cat > 0) {
    const ca = now * 0.004;
    const catX = game.player.x + Math.cos(ca) * 66;
    const catY = game.player.y + Math.sin(ca) * 66;
    ctx.save();
    ctx.translate(catX, catY);
    if (G.catSprite && (G.catSprite.naturalWidth || G.catSprite.width) > 0) ctx.drawImage(G.catSprite, -24, -24, 48, 48);
    else {
      ctx.fillStyle = '#ffa94d';
      ctx.strokeStyle = '#3b1d0a';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(0, 0, 15, 0, TAU);
      ctx.fill();
      ctx.stroke();
    }
    ctx.fillStyle = '#fff3b0';
    ctx.font = 'bold 11px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('吸金猫', 0, -24);
    ctx.restore();
  }

  // 5.5 敌方弹幕
  for (const b of game.enemyBullets) {
    if (b.x < visL - 40 || b.x > visR + 40 || b.y < visT - 40 || b.y > visB + 40) continue;
    ctx.save();
    ctx.translate(b.x, b.y);
    const isFlash = b.kind === 'flash';
    ctx.fillStyle = isFlash ? '#fef08a' : '#ef4444';
    ctx.strokeStyle = isFlash ? '#f59e0b' : '#fff1f2';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(0, 0, b.r, 0, TAU);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = isFlash ? '#78350f' : '#ffffff';
    ctx.font = 'bold 11px "PingFang SC", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(isFlash ? '闪' : '差', 0, 4);
    ctx.restore();
  }

  // 5.8 颠勺气浪残影
  if (game.dashTrail > 0) {
    const alpha = Math.max(0, Math.min(1, game.dashTrail / 0.26));
    const dx = game.player.x - game.dashStart.x;
    const dy = game.player.y - game.dashStart.y;
    const distLen = Math.hypot(dx, dy);
    if (distLen > 8) {
      const ang = Math.atan2(dy, dx);
      ctx.save();
      ctx.translate(game.dashStart.x, game.dashStart.y);
      ctx.rotate(ang);
      ctx.globalAlpha = alpha * 0.85;
      ctx.drawImage(G.dashTrailTex, 0, -28, distLen + 16, 56);
      ctx.restore();
      const ghostCart = G.cartPacks[game.characterId] && G.cartPacks[game.characterId].base;
      if (ghostCart && (ghostCart.naturalWidth || ghostCart.width) > 0) {
        for (let gIdx = 1; gIdx <= 2; gIdx++) {
          const frac = gIdx / 3;
          ctx.save();
          ctx.globalAlpha = alpha * (0.14 + frac * 0.16);
          ctx.translate(game.dashStart.x + dx * frac, game.dashStart.y + dy * frac);
          ctx.drawImage(ghostCart, -46, -46, 92, 92);
          ctx.restore();
        }
      }
    }
  }

  // 5.9 稀有增益透光点
  for (const q of game.loot.items) {
    if (q.life <= 0 || q.kind !== 5) continue;
    if (q.x < visL - 40 || q.x > visR + 40 || q.y < visT - 60 || q.y > visB + 40) continue;
    const lift = 3 + Math.sin(now * 0.0052 + q.id) * 3.6;
    const pulse = 0.55 + 0.45 * Math.sin(now * 0.007 + q.id);
    const r = 11 + pulse * 4;
    ctx.save();
    ctx.globalAlpha = 0.34 + pulse * 0.24;
    ctx.drawImage(G.softSparkGoldTex, q.x - r, q.y - lift - 20 - r, r * 2, r * 2);
    ctx.restore();
  }

  // 6. 玩家小吃车
  ctx.save();
  ctx.translate(game.player.x, game.player.y);
  if (game.canPerfectDash) {
    const pPulse = 0.5 + 0.5 * Math.sin(now * 0.018);
    const pr = 68 + pPulse * 6;
    ctx.save();
    ctx.globalAlpha = 0.55 + pPulse * 0.35;
    ctx.drawImage(G.perfectDashTex, -pr, -pr, pr * 2, pr * 2);
    ctx.restore();
  }
  if (game.shield > 0) {
    const sr = 62 + Math.sin(now * 0.008) * 2;
    ctx.drawImage(G.shieldDomeTex, -sr, -sr, sr * 2, sr * 2);
  }
  if (game.fever > 0 || game.effects.has('buff_chili_oil') || game.comboTier === 3) {
    ctx.fillStyle = game.fever > 0 ? 'rgba(255, 138, 61, 0.28)' : game.comboTier === 3 ? 'rgba(255, 214, 90, 0.25)' : 'rgba(255, 82, 82, 0.2)';
    ctx.beginPath();
    ctx.arc(0, 0, 62 + Math.sin(now * 0.015) * 6, 0, TAU);
    ctx.fill();
  }
  ctx.fillStyle = 'rgba(0,0,0,0.36)';
  ctx.beginPath();
  ctx.ellipse(0, 34, 42, 13, 0, 0, TAU);
  ctx.fill();
  const moveMag = Math.hypot(game.moveVx, game.moveVy);
  const roadBump = moveMag > 0.05 ? Math.sin(wheelAngle * 2.2) * 1.8 : 0;
  for (const wx of [-24, 24]) {
    ctx.save();
    ctx.translate(wx, 29);
    ctx.rotate(wheelAngle);
    ctx.fillStyle = '#2d1c16';
    ctx.strokeStyle = '#d49a52';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(0, 0, 10, 0, TAU);
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = '#f5d292';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(-7, 0);
    ctx.lineTo(7, 0);
    ctx.moveTo(0, -7);
    ctx.lineTo(0, 7);
    ctx.stroke();
    ctx.restore();
  }
  const activeCartPack = G.cartPacks[game.characterId] || G.cartPacks[0];
  const activeCartSprite = activeCartPack && activeCartPack.base;
  if (game.hasHex(101)) {
    const cdx = game.clonePos.x - game.player.x;
    const cdy = game.clonePos.y - game.player.y;
    ctx.save();
    ctx.translate(cdx, cdy);
    ctx.globalAlpha = 0.62 + Math.sin(now * 0.01) * 0.1;
    ctx.fillStyle = 'rgba(255, 214, 102, 0.28)';
    ctx.beginPath();
    ctx.arc(0, 6, 36, 0, TAU);
    ctx.fill();
    if (activeCartSprite && (activeCartSprite.naturalWidth || activeCartSprite.width) > 0) {
      ctx.drawImage(activeCartSprite, -36, -36, 72, 72);
    }
    ctx.restore();
  }
  const wob = Math.sin(now * 0.012) * 0.03 + game.moveVx * 0.14;
  ctx.translate(0, roadBump);
  ctx.rotate(wob);
  if (activeCartSprite && (activeCartSprite.naturalWidth || activeCartSprite.width) > 0) {
    const cartImg = game.hurt > 0.12 ? (activeCartPack.flash as any) || activeCartSprite : activeCartSprite;
    ctx.drawImage(cartImg, -58, -58, 116, 116);
  } else {
    ctx.fillStyle = game.hurt > 0.12 ? '#ffffff' : '#fff3db';
    ctx.strokeStyle = '#241218';
    ctx.lineWidth = 4;
    rr(ctx, -30, -24, 60, 48, 12);
    ctx.fill();
    ctx.stroke();
  }
  ctx.restore();

  // 6.2 摊车脚下耐心条
  if (game.hp < game.max || game.shield > 0) {
    const bw = 72;
    const bh = 7;
    const bx = game.player.x - bw / 2;
    const by = game.player.y + 44;
    const hpRatio = Math.max(0, Math.min(1, game.hp / game.max));
    ctx.save();
    ctx.fillStyle = 'rgba(12, 8, 16, 0.78)';
    rr(ctx, bx - 1, by - 1, bw + 2, bh + 2, 4);
    ctx.fill();
    ctx.fillStyle = hpRatio < 0.3 ? '#ef4444' : hpRatio < 0.6 ? '#f59e0b' : '#4ade80';
    rr(ctx, bx, by, bw * hpRatio, bh, 3);
    ctx.fill();
    if (game.shield > 0) {
      const shRatio = Math.min(1, game.shield / 45);
      ctx.fillStyle = '#7dd3fc';
      rr(ctx, bx, by - 4, bw * shRatio, 3, 2);
      ctx.fill();
    }
    ctx.restore();
  }

  // 7. 环绕蒸笼
  game.orbit((pt) => {
    const isEvo = game.weapons[1] === 6;
    ctx.save();
    ctx.translate(pt.x, pt.y);
    if (isEvo) {
      ctx.fillStyle = 'rgba(255, 214, 90, 0.35)';
      ctx.beginPath();
      ctx.arc(0, 0, 26, 0, TAU);
      ctx.fill();
    }
    const st = G.dishSprites[1];
    if (st && (st.naturalWidth || st.width) > 0) ctx.drawImage(st, -24, -24, 48, 48);
    else {
      ctx.fillStyle = isEvo ? '#ffd45a' : '#e2b87b';
      ctx.strokeStyle = '#4a2c10';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(0, 0, 18, 0, TAU);
      ctx.fill();
      ctx.stroke();
    }
    ctx.restore();
  });

  // 8. 飞行投射物
  let teaGrad: CanvasGradient | null = null;
  let teaEvoGrad: CanvasGradient | null = null;
  for (const q of game.shots.items) {
    if (q.kind === 2 || q.kind === 6 || q.kind === 8) continue;
    const pad = q.kind === 5 ? q.r + 60 : 130;
    if (q.x < visL - pad || q.x > visR + pad || q.y < visT - pad || q.y > visB + pad) continue;
    ctx.save();
    ctx.translate(q.x, q.y);
    ctx.rotate(q.angle);
    if (q.kind === 0) {
      const isEvo = game.weapons[0] === 6;
      ctx.drawImage(isEvo ? G.skewerEvoTrailTex : G.skewerTrailTex, -46, -12, 62, 24);
      ctx.fillStyle = '#f5d9a8';
      rr(ctx, -17, -1.6, 35, 3.2, 1.6);
      ctx.fill();
      for (let m = -8; m <= 8; m += 8) {
        ctx.fillStyle = isEvo ? '#f59e0b' : '#c23b16';
        ctx.beginPath();
        ctx.arc(m, 0, 5.4, 0, TAU);
        ctx.fill();
        ctx.fillStyle = isEvo ? '#fef08a' : '#ff9a52';
        ctx.beginPath();
        ctx.arc(m - 1.5, -1.6, 2, 0, TAU);
        ctx.fill();
      }
    } else if (q.kind === 3) {
      ctx.drawImage(G.beefTrailTex, -42, -13, 46, 26);
      ctx.rotate(q.age * 10);
      const bs = G.dishSprites[3];
      if (bs && (bs.naturalWidth || bs.width) > 0) {
        const s = q.r * 2.4;
        ctx.drawImage(bs, -s / 2, -s / 2, s, s);
      } else {
        ctx.fillStyle = '#8d5524';
        ctx.beginPath();
        ctx.arc(0, 0, q.r * 0.8, 0, TAU);
        ctx.fill();
      }
    } else if (q.kind === 4) {
      ctx.rotate(q.age * 13);
      const br = q.r * 1.38;
      ctx.drawImage(G.bladeSpinTex, -br, -br, br * 2, br * 2);
      const ns = G.dishSprites[4];
      if (ns && (ns.naturalWidth || ns.width) > 0) {
        const s = q.r * 2.1;
        ctx.drawImage(ns, -s / 2, -s / 2, s, s);
      } else {
        ctx.fillStyle = '#f6c873';
        rr(ctx, -q.r * 0.85, -q.r * 0.55, q.r * 1.7, q.r * 1.1, 8);
        ctx.fill();
      }
    } else if (q.kind === 5) {
      const isEvo = game.weapons[5] === 6;
      const wide = game.hasBranch(5, 1);
      const w = wide ? (isEvo ? 36 : 26) : isEvo ? 26 : 16;
      if (!teaGrad) {
        const g = ctx.createLinearGradient(0, -16, 0, 16);
        g.addColorStop(0, 'rgba(255, 196, 62, 0)');
        g.addColorStop(0.3, 'rgba(245, 158, 11, 0.68)');
        g.addColorStop(0.5, 'rgba(255, 253, 232, 0.96)');
        g.addColorStop(0.7, 'rgba(245, 158, 11, 0.68)');
        g.addColorStop(1, 'rgba(255, 196, 62, 0)');
        teaGrad = g;
      }
      if (!teaEvoGrad) {
        const g = ctx.createLinearGradient(0, -26, 0, 26);
        g.addColorStop(0, 'rgba(255, 196, 62, 0)');
        g.addColorStop(0.3, 'rgba(255, 196, 62, 0.78)');
        g.addColorStop(0.5, 'rgba(255, 253, 232, 0.96)');
        g.addColorStop(0.7, 'rgba(255, 196, 62, 0.78)');
        g.addColorStop(1, 'rgba(255, 196, 62, 0)');
        teaEvoGrad = g;
      }
      ctx.fillStyle = isEvo ? teaEvoGrad : teaGrad;
      rr(ctx, 0, -w, q.r, w * 2, w);
      ctx.fill();
      ctx.fillStyle = 'rgba(255, 250, 224, 0.85)';
      ctx.beginPath();
      ctx.arc(q.r, 0, w * 0.55 + Math.sin(q.age * 35) * 3, 0, TAU);
      ctx.fill();
    } else if (q.kind === 7) {
      const isEvo = game.weapons[7] === 6;
      for (let seg = 1; seg <= 5; seg++) {
        const u = seg / 5;
        const sgx = -seg * (isEvo ? 9.5 : 7.5);
        const sgy = Math.sin(q.age * 16 - seg * 0.7) * (3 + u * 5);
        const sr = (isEvo ? 16 : 12) * (1.15 - u * 0.72);
        ctx.globalAlpha = (1 - u * 0.72) * (isEvo ? 0.85 : 0.68);
        ctx.drawImage(G.softSparkGoldTex, sgx - sr, sgy - sr, sr * 2, sr * 2);
      }
      ctx.globalAlpha = 1;
      const ds = G.dishSprites[7];
      if (ds && (ds.naturalWidth || ds.width) > 0) {
        const size = isEvo ? 66 : 48;
        ctx.drawImage(ds, -size / 2, -size / 2, size, size);
      } else {
        ctx.fillStyle = isEvo ? '#ffd65a' : '#f59e0b';
        ctx.beginPath();
        ctx.arc(0, 0, q.r * 0.72, 0, TAU);
        ctx.fill();
      }
    }
    ctx.restore();
  }

  // 8.5 粒子
  fx.draw(ctx, visL - 140, visT - 140, visR + 140, visB + 140);

  // 9. 飘字（离屏贴图）
  for (const t of game.texts.items) {
    if (t.x < visL - 100 || t.x > visR + 100 || t.y < visT - 90 || t.y > visB + 90) continue;
    const ratio = Math.max(0, Math.min(1, t.life / 0.75));
    const pop = ratio > 0.75 ? 1 + (1 - ratio) * 2.2 : 1;
    const tier = t.kind === -3 ? 'crit' : t.kind === -2 ? 'dmg' : 'praise';
    const sc = tier === 'crit' ? pop * 1.28 : tier === 'dmg' ? pop * 0.92 : 1;
    const sp = getTextSprite(t.label, t.color, tier);
    const dw = sp.w * sc;
    const dh = sp.h * sc;
    ctx.globalAlpha = Math.min(1, ratio * 1.4);
    ctx.drawImage(sp.canvas, t.x - dw / 2, t.y - dh / 2, dw, dh);
  }
  ctx.globalAlpha = 1;

  drawCameraShot(ctx, game.cameraShot);
  dashGesture.draw(ctx, game);
  ctx.restore();

  if (game.goldenHour) {
    const pulse = 0.24 + Math.sin(now * 0.008) * 0.08;
    ctx.save();
    ctx.globalAlpha = pulse;
    ctx.drawImage(G.goldenTex, 0, 0, VIEW_W, viewH);
    for (let i = 0; i < 6; i++) {
      const phase = (now * 0.0012 + i * 0.37) % 1;
      const fxX = (i % 2 === 0 ? 54 : VIEW_W - 54) + Math.sin(i * 3.1) * 18;
      const fxY = 210 + i * 110;
      const r = 18 + phase * 36;
      ctx.globalAlpha = Math.sin(phase * Math.PI) * 0.55;
      ctx.drawImage(G.buffRippleTex, fxX - r, fxY - r, r * 2, r * 2);
      const coreR = 10 + (1 - phase) * 12;
      ctx.drawImage(G.softSparkGoldTex, fxX - coreR, fxY - coreR, coreR * 2, coreR * 2);
    }
    ctx.restore();
  }

  // 10. 屏外箭头 + 暗角 + 低血/进化/爆发光幕
  drawOffscreenArrows(ctx, game, now, camX, camY, viewH);
  ctx.drawImage(G.vigTex, 0, 0, VIEW_W, viewH);
  if (game.hp / Math.max(1, game.max) < 0.28) {
    const lowPulse = 0.24 + 0.14 * Math.sin(now * 0.01);
    ctx.globalAlpha = lowPulse;
    ctx.drawImage(G.lowHpTex, 0, 0, VIEW_W, viewH);
    ctx.globalAlpha = 1;
  }
  if (game.evoFlash > 0) {
    ctx.fillStyle = `rgba(255, 224, 110, ${(game.evoFlash * 0.24).toFixed(2)})`;
    ctx.fillRect(0, 0, VIEW_W, viewH);
  }
  if (game.fever > 0) {
    const pulse = Math.max(0, Math.min(1, 0.28 + Math.sin(now * 0.012) * 0.08));
    ctx.globalAlpha = pulse;
    ctx.drawImage(G.feverTex, 0, 0, VIEW_W, viewH);
    ctx.globalAlpha = 1;
  }

  // 11. 浮动虚拟摇杆
  if (joy.active) {
    ctx.save();
    ctx.fillStyle = 'rgba(255, 255, 255, 0.12)';
    ctx.strokeStyle = 'rgba(255, 214, 90, 0.55)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(joy.ox, joy.oy, 68, 0, TAU);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = 'rgba(255, 182, 72, 0.85)';
    ctx.beginPath();
    ctx.arc(joy.x, joy.y, 26, 0, TAU);
    ctx.fill();
    ctx.restore();
  }
}

function drawOffscreenArrows(ctx: CanvasRenderingContext2D, game: Game, now: number, camX: number, camY: number, viewH: number) {
  const markers: { x: number; y: number; color: string; tag: string }[] = [];
  for (const e of game.guests.items) {
    if (e.life <= 0 || e.leave > 0) continue;
    if (e.mark >= 2) markers.push({ x: e.x, y: e.y, color: e.mark === 2 ? '#ef4444' : e.mark === 3 ? '#ffd65a' : '#86efac', tag: '评' });
    else if (e.kind === 6) markers.push({ x: e.x, y: e.y, color: '#fb923c', tag: '猫' });
    else if (e.kind === 9) markers.push({ x: e.x, y: e.y, color: '#ffe066', tag: '探' });
    else if (e.kind === 5) markers.push({ x: e.x, y: e.y, color: '#ff8a3d', tag: '胃' });
    else if (e.kind === 7) markers.push({ x: e.x, y: e.y, color: '#ef4444', tag: '博' });
  }
  for (const l of game.loot.items) {
    if (l.life <= 0) continue;
    if (l.kind === 2) markers.push({ x: l.x, y: l.y, color: '#ffd65a', tag: '礼' });
    else if (l.kind === 3) markers.push({ x: l.x, y: l.y, color: '#f87171', tag: '磁' });
    else if (l.kind === 5 && l.next > 0) markers.push({ x: l.x, y: l.y, color: '#fb923c', tag: buffArrowTag(l.label) });
  }
  if (!markers.length) return;

  const minX = 44;
  const maxX = VIEW_W - 44;
  const minY = 178;
  const maxY = viewH - 96;
  const cx = VIEW_W / 2;
  const cy = viewH / 2;
  const pulse = 1 + Math.sin(now * 0.008) * 0.08;

  for (const m of markers) {
    const spx = m.x - camX + cx;
    const spy = m.y - camY + cy;
    if (spx >= 24 && spx <= VIEW_W - 24 && spy >= 132 && spy <= viewH - 44) continue;
    const ang = Math.atan2(spy - cy, spx - cx);
    const dx = Math.cos(ang);
    const dy = Math.sin(ang);
    const tx = dx > 0.001 ? (maxX - cx) / dx : dx < -0.001 ? (minX - cx) / dx : Infinity;
    const ty = dy > 0.001 ? (maxY - cy) / dy : dy < -0.001 ? (minY - cy) / dy : Infinity;
    const t = Math.min(tx, ty);
    const px = Math.max(minX, Math.min(maxX, cx + dx * t));
    const py = Math.max(minY, Math.min(maxY, cy + dy * t));

    ctx.save();
    ctx.translate(px, py);
    ctx.scale(pulse, pulse);
    ctx.save();
    ctx.rotate(ang);
    ctx.fillStyle = m.color;
    ctx.strokeStyle = '#1c120d';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(26, 0);
    ctx.lineTo(13, -9);
    ctx.lineTo(13, 9);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
    ctx.fillStyle = 'rgba(26, 17, 13, 0.92)';
    ctx.strokeStyle = m.color;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(0, 0, 15, 0, TAU);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#fff7e6';
    ctx.font = '900 13px "PingFang SC", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(m.tag, 0, 1);
    ctx.restore();
  }
  ctx.textBaseline = 'alphabetic';
}
