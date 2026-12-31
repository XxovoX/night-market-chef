import { HOTPOT_FLIGHT, TAU, WEAPON_COUNT } from '../data/constants'
import { aim, dist, move, pointSegDistSq, rand, type Point, type Thing } from './types'
import { clampFireRate, weaponCdDiv } from './StatPipeline'
import type { Game } from './Engine'

/**
 * 供「食神分身」(50% 威力) 与「猛火颠锅大师」(100% 威力) 复用的额外主力菜齐射。
 * 自动选择当前最高级主菜，并对火锅池做安全数量限流，保证高密度下满帧运行。
 */
export function fireBonusWeaponVolley(game: Game, origin: Point, powerMul = 0.5) {
  let best = game.starterWeapon
  let bestLv = game.weapons[best] || 0
  for (let i = 0; i < WEAPON_COUNT; i++) {
    const lv = game.weapons[i] || 0
    if (lv > bestLv) {
      best = i
      bestLv = lv
    }
  }
  if (bestLv <= 0) return
  const up = bestLv === 6
  const tgt = game.nearest(origin)
  if (!tgt && best !== 1 && best !== 6) return
  const baseA = tgt ? aim(origin, tgt) : game.facing

  if (best === 1) {
    const r = (up ? 150 : 115) * game.range
    const dmg = (up ? 34 : 14 + (bestLv - 1) * 3.2) * powerMul
    game.onEffect('dash', origin.x, origin.y, 1)
    game.grid.around(origin, r, (e) => {
      if (e.life > 0 && e.kind !== 8) {
        game.hit(e, 1, dmg, true)
        if (game.hasHex(71)) game.applySlow(e, 1.0)
      }
    })
    return
  }

  if (best === 6) {
    const r = (up ? 240 : 150 + bestLv * 16) * game.range
    const dmg = (up ? 58 : 18 + (bestLv - 1) * 7.5) * powerMul
    game.onEffect('boom', origin.x, origin.y, 6)
    game.grid.around(origin, r, (e) => {
      if (e.life > 0 && e.kind !== 8) {
        game.hit(e, 6, dmg, true)
        game.applyFragile(e, up ? 3.2 : 2.2, up ? 0.3 : 0.15)
      }
    })
    return
  }

  if (best === 2) {
    const tPos = tgt ?? origin
    const dmg = (up ? 42 : 14 + bestLv * 4) * powerMul
    const r = (up ? 105 : 74 + bestLv * 6) * game.range * (game.hasHex(73) ? 1.25 : 1)
    game.onEffect('boom', tPos.x, tPos.y, 2)
    game.grid.around(tPos, r, (e) => {
      if (e.life > 0 && e.kind !== 8) game.hit(e, 2, dmg, true)
    })
    return
  }

  if (best === 5) {
    const beamLen = (up ? 440 : 340 + bestLv * 24) * game.range
    const ex = origin.x + Math.cos(baseA) * beamLen
    const ey = origin.y + Math.sin(baseA) * beamLen
    const dmg = (up ? 46 : 16 + (bestLv - 1) * 5) * powerMul
    game.onEffect('crit', ex, ey, 5)
    for (const e of game.guests.items) {
      if (e.life <= 0 || e.leave > 0) continue
      if (pointSegDistSq(e.x, e.y, origin.x, origin.y, ex, ey) <= (26 + e.r) ** 2) {
        game.hit(e, 5, dmg, true)
      }
    }
    return
  }

  if (best === 4) {
    const count = Math.min(3, up ? 3 : Math.max(1, Math.ceil(bestLv / 2)))
    for (let j = 0; j < count; j++) {
      const n = game.shots.add(4, origin.x, origin.y, 1.3)
      n.angle = baseA + (j - (count - 1) / 2) * 0.24
      n.r = (up ? 44 : 22 + bestLv * 3.5) * game.range
      n.hp = 6
      n.volleyMul = powerMul
    }
    return
  }

  if (best === 3) {
    const b = game.shots.add(3, origin.x, origin.y, 1.8)
    b.angle = baseA
    b.r = 16 * game.range
    b.hp = up ? 5 : 3
    b.volleyMul = powerMul
    return
  }

  if (best === 7) {
    const tPos = tgt ?? origin
    const dmg = (up ? 44 : 14 + bestLv * 3) * powerMul
    game.onEffect('crit', tPos.x, tPos.y, 7)
    game.grid.around(tPos, 110 * game.range, (e) => {
      if (e.life > 0 && e.kind !== 8) {
        game.hit(e, 7, dmg, true)
        game.applySlow(e, 0.9)
      }
    })
    return
  }

  // 默认 0 炭火烤串签（含半威分身标记）
  const count = up ? 6 : Math.min(5, bestLv + 1)
  for (let j = 0; j < count; j++) {
    const q = game.shots.add(0, origin.x, origin.y, 1.15 * game.range)
    q.angle = baseA + (j - (count - 1) / 2) * 0.18
    q.r = 15 * game.range
    q.hp = (up ? 4 : 2) + (game.hasHex(70) ? 1 : 0)
    q.volleyMul = powerMul
  }
}

// 按主菜下标排列，蒸笼由环绕碰撞单独结算。
const baseCooldowns = [0.72, 0, 2.08, 0.91, 1.35, 1.42, 1.6, 1.65]
const evolvedCooldowns = [0.45, 0, 2.2, 1.0, 1.15, 1.35, 1.35, 1.55]

/** 八把主菜的发射与弹道结算（含完整 Lv.3 秘方分支、「秘方全开」双分支共存与超武继承）。 */
export function stepWeapons(game: Game, dt: number) {
  let cdDiv = weaponCdDiv(game.passives[0] || 0, game.hasHex(40))
  if (game.characterId === 3) cdDiv = Math.max(0.45, cdDiv * 0.82)
  const fireMul = game.teaSpeed
  const speed = clampFireRate(
    (((game.fever > 0 ? 1.6 : 1) *
      (game.effects.has('buff_chili_oil') ? 1.2 : 1) *
      (game.hasHex(30) ? 1.08 : 1) *
      (game.perfectBuff > 0 ? 1.4 : 1) *
      (game.dashFury > 0 ? 1.3 : 1) *
      (game.vacuumFury > 0 ? 1.25 : 1)) /
      cdDiv) *
      fireMul
  )
  const p = game.player
  const hasB1 = (w: number) => game.hasBranch(w, 1)
  const hasB2 = (w: number) => game.hasBranch(w, 2)
  const areaHexMul = game.hasHex(73) ? 1.25 : 1
  const pierceHexAdd = game.hasHex(70) ? 1 : 0

  const steamRoute = game.goldenRoute(1)
  const spinMul = (hasB2(1) ? 1.4 : 1) * (steamRoute === 2 && game.shield > 0 ? 1.22 : steamRoute ? 1.06 : 1)
  game.spin += dt * speed * (2.0 + game.weapons[1] * 0.55) * spinMul

  // 1. 小笼包蒸笼环绕（AOE护身：清脆皮+续航，蟹黄爆汁分支溅射减速，叠笼疾转分支高速暴击）
  game.orbit((o, outer) =>
    game.grid.around(o, (31 + game.weapons[1] * 1.4) * areaHexMul, (e) => {
      if (e.power > game.clock) return
      const up = game.weapons[1] === 6
      e.power = game.clock + (up ? 0.25 : 0.3) / speed
      const base = up ? 34 : (game.starterWeapon === 1 ? 14 : 12) + (game.weapons[1] - 1) * 3.2
      game.hit(e, 1, e.kind === 7 ? base * 2 : base)
      if (e.kind < 4 && e.life > 0 && !e.leave) game.knockback(e, aim(p, e), game.cityId === 'wuhan' && outer ? 28 : 18)
      if (hasB1(1)) {
        const splashR = (up ? 104 : 94) * areaHexMul
        const splashDmg = up ? 18 : base * 0.72
        game.grid.around(e, splashR, (b) => {
          game.applySlow(b, up ? (steamRoute === 1 ? 4 : 2.5) : 1.8)
          if (b !== e) game.hit(b, 1, splashDmg, true)
        })
      }
      if (up) {
        game.steamerHits++
        if (game.steamerHits % 8 === 0) game.heal(1)
        if ((outer || e.life > 0) && !hasB1(1)) {
          game.grid.around(e, 64 * areaHexMul, (b) => {
            game.applySlow(b, steamRoute === 1 ? 4 : 2.5)
            if (b !== e) game.hit(b, 1, 10, true)
          })
        }
      }
    })
  )

  // 2. 发射各类主动武器
  for (let i = 0; i < WEAPON_COUNT; i++) {
    const l = game.weapons[i]
    const up = l === 6
    if (!l || i === 1 || (game.cool[i] -= dt * speed) > 0) continue
    const target = i === 7 && hasB2(7) ? game.priorityTarget(p) : game.nearest(p)
    if (!target && i !== 6) continue

    const lvCdMul = up ? 1 : Math.max(0.7, 1 - 0.07 * (l - 1))
    const branchCdMul = i === 4 && hasB2(4) ? 0.82 : i === 5 && up && hasB2(5) ? 0.85 : 1
    const route = game.goldenRoute(i)
    const goldenCdMul = i === 4 && game.flipTime > 0 ? 0.78 : route ? 0.94 : 1
    game.cool[i] = (up ? evolvedCooldowns : baseCooldowns)[i] * lvCdMul * branchCdMul * goldenCdMul

    if (i === 6) {
      // 臭豆腐螺蛳粉：真实向外扩散的冲击波（十里飘香加范围强推，浓汤回震向内二次投喂）
      const r = (up ? 280 : 160 + l * 20) * game.range * areaHexMul * (hasB1(6) ? 1.28 : 1)
      const wave = game.shots.add(6, p.x, p.y, 0.38)
      wave.r = r
      wave.power = up ? 1 : 0
      if (up) {
        game.addHazard('tofu', p.x, p.y, r * 0.68, 3.0 * game.linger, 0.5)
      }
      continue
    }

    if (i === 7) {
      // 糖画转盘：同屏上限 [2,2,3,3,4]，超武 3 条金龙；翔叔被动召唤物 +1
      const maxActive = (up ? 3 : [2, 2, 3, 3, 4][Math.min(4, l - 1)]) + (game.characterId === 4 ? 1 : 0)
      let firstDragon: Thing | undefined
      let activeDragons = 0
      for (const s of game.shots.items) {
        if (s.kind !== 7 || s.life <= 0) continue
        firstDragon ??= s
        activeDragons++
      }
      const canSpawn = Math.max(0, maxActive - activeDragons)
      const baseAngle = target ? aim(p, target) : rand(TAU)
      const keep = game.linger
      if (canSpawn === 0 && firstDragon) {
        firstDragon.life = (up ? 3.4 : 2.6 + l * 0.2) * keep
      }
      for (let j = 0; j < canSpawn; j++) {
        const q = game.shots.add(7, p.x, p.y, (up ? 3.4 : 2.6 + l * 0.2) * keep)
        q.angle = baseAngle + (j - (canSpawn - 1) / 2) * 0.7
        q.r = (up ? 28 : 20 + l * 1.5) * game.range * areaHexMul
        q.hp = 99
      }
      continue
    }

    const count =
      i === 0
        ? up
          ? 16 // 10 散射 + 6 聚焦锁定
          : l + 1
        : i === 2
        ? up
          ? 9
          : l >= 5
          ? 3
          : l >= 3
          ? 2
          : 1
        : i === 3
        ? up
          ? 3
          : l >= 4
          ? 2
          : 1
        : i === 4
        ? up
          ? 4
          : Math.min(4, l)
        : i === 5
        ? up
          ? 3
          : l >= 5
          ? 3
          : l >= 3
          ? 2
          : 1
        : 1
    const extraSkewers = i !== 0 ? 0 : route === 1 ? 2 : route === 2 && game.effects.remain.some(t => t > 0) ? 4 : 0
    const shotCount =
      count +
      (i === 0 && hasB1(0) ? 2 : 0) +
      (i === 0 && up && hasB2(0) ? 2 : 0) +
      extraSkewers

    const bossOrMax = i === 5 && (up || hasB2(5)) ? game.highestHpTarget() ?? target : target

    // 一轮齐射只扫描一次全部弹道。保留原来逐口淘汰的顺序，寿命相同时先淘汰先发的锅。
    const pots = game.potVolley
    if (i === 2) {
      pots.length = 0
      for (const q of game.shots.items) if (q.kind === 2 && q.life > 0) pots.push(q)
    }
    for (let j = 0; j < shotCount; j++) {
      const keep = i === 2 || i === 3 || i === 7 ? game.linger : 1
      const life =
        (i === 2
          ? 2.6 + l * 0.4
          : i === 3
          ? 4.4 * game.range
          : i === 4
          ? 1.65
          : i === 5
          ? up
            ? hasB2(5)
              ? 1.15
              : 0.95
            : 0.48 + l * 0.05
          : 1.35 * game.range) * keep
      const q = game.shots.add(i, p.x, p.y, life)
      if (i === 2) {
        if (pots.length >= 18) {
          let oldest = 0
          for (let k = 1; k < pots.length; k++) if (pots[k].life < pots[oldest].life) oldest = k
          pots[oldest].life = 0
          pots.copyWithin(oldest, oldest + 1)
          pots.pop()
        }
        pots.push(q)
      }
      const focus = i === 0 && up && game.boss && game.boss.life > 0 ? game.boss : target
      const baseAngle = focus ? aim(p, focus) : rand(TAU)
      if (i === 0) {
        if (up) {
          const ringCount = (hasB1(0) ? 12 : 10) + extraSkewers / 2
          const focusCount = shotCount - ringCount
          if (j < ringCount) q.angle = baseAngle + (TAU * j) / ringCount
          else {
            const focusStep = hasB2(0) ? 0.045 : 0.105
            q.angle = baseAngle + (j - ringCount - (focusCount - 1) / 2) * focusStep
          }
        } else {
          const step = hasB1(0) && hasB2(0) ? 0.16 : hasB1(0) ? 0.3 : hasB2(0) ? 0.08 : 0.22
          q.angle = baseAngle + (j - (shotCount - 1) / 2) * step
        }
      } else if (i === 3) q.angle = baseAngle + (j - (shotCount - 1) / 2) * (up ? 0.12 : 0.22)
      else if (i === 4) q.angle = baseAngle + (j - (shotCount - 1) / 2) * 0.25
      else if (i === 5) {
        if ((up || hasB2(5)) && j === 0 && bossOrMax) {
          q.lockTarget = bossOrMax
          q.angle = aim(p, bossOrMax)
        } else {
          q.angle = baseAngle + (up ? (TAU * j) / 2 : (j - (shotCount - 1) / 2) * 0.34)
        }
      } else q.angle = baseAngle

      q.r =
        i === 2
          ? (54 + l * 10) * game.range
          : i === 4
          ? (up ? 52 : 24 + l * 4) * game.range
          : i === 5
          ? (up ? 480 : 370 + l * 28) * game.range
          : (14 + l * 1.2) * game.range

      if (i === 2) {
        const b = up ? p : j === 0 && target ? target : game.randomActiveGuest() ?? target ?? p
        q.sx = p.x
        q.sy = p.y
        q.tx = b.x + (up ? ((j % 3) - 1) * 155 : j === 0 ? 0 : rand(90) - 45)
        q.ty = b.y + (up ? (Math.floor(j / 3) - 1) * 155 : j === 0 ? 0 : rand(90) - 45)
        q.x = p.x
        q.y = p.y
        // 鸳鸯双汤：红油灼烧池(0)与白汤减速池(1)交替落下；双分支共存时保 1.12x 面积且享 2.1x 爆溅
        if (hasB1(2)) {
          q.mark = up ? j % 2 : game.potToggle++ % 2
          q.r *= hasB2(2) ? 1.12 : 1.25
        } else if (hasB2(2)) {
          q.r *= 0.9
        }
        q.r *= areaHexMul * (route === 2 ? 1.12 : 1)
      }
      q.hp =
        i === 3
          ? (up ? 6 : Math.min(6, l + 2)) + game.passives[4] + pierceHexAdd
          : i === 0
          ? (up ? 8 : 2 + Math.floor(l / 2)) + game.passives[4] + pierceHexAdd
          : up
          ? 8 + pierceHexAdd
          : Math.ceil((l + 1) / 2) + game.passives[4] + pierceHexAdd
      if (i === 4 && hasB1(4)) q.r *= 1.4
      if (i === 0 && hasB2(0)) q.hp += 2
    }
  }

  // 3. 更新所有投射物/召唤物
  let dragonOnBoss = false
  const projSpeedMul =
    (1 + 0.1 * game.passives[3]) * (game.synergyLevel('street') >= 2 ? 1.2 : 1) * (game.hasHex(70) ? 1.15 : 1)
  const beastLevel = game.characterId === 4 ? Math.min(5, Math.max(...game.weapons)) : 0
  for (const q of game.shots.items) {
    q.life -= dt
    if (q.life <= 0) {
      if (q.kind === 2 || q.kind === 3 || q.kind === 7) game.garlicBurst(q, q.kind, q.volleyMul)
      continue
    }
    q.age += dt
    const i = q.kind
    if (i === 8) {
      q.x = game.dashStart.x
      q.y = game.dashStart.y
      continue
    }
    const l = i === 7 && q.mark === 1 ? Math.max(beastLevel, game.weapons[i]) : game.weapons[i]
    const up = l === 6
    const route = game.goldenRoute(i)

    if (i === 2) {
      const flyDur = HOTPOT_FLIGHT
      if (q.age < flyDur) {
        const u = q.age / flyDur
        q.x = q.sx + (q.tx - q.sx) * u
        q.y = q.sy + (q.ty - q.sy) * u
        continue
      }
      const isWhiteBroth = q.mark === 1
      if (!q.power) {
        q.power = 1
        q.x = q.tx
        q.y = q.ty
        game.sound(hasB2(2) ? 'boom' : 'hit_2')
        game.onEffect(hasB2(2) ? 'boom' : 'crit', q.x, q.y, 2)
        // 落地热油爆溅（滚油泼溅分支高额爆溅）
        const splashDmg = (up ? 26 : 7 + l * 2.5) * (hasB2(2) ? 2.1 : 1) * (route === 1 ? 1.24 : 1)
        const splashR = hasB2(2) ? q.r * 1.3 : q.r
        game.grid.around(q, splashR, (e) => {
          if (isWhiteBroth && e.life > 0) game.applySlow(e, 2.0)
          if (game.cityId === 'wuhan') game.applySlow(e, up ? 1.6 : 0.75)
          const bossSplash = e.kind === 5 || e.kind === 7 ? 1.25 : 1
          game.hit(e, 2, splashDmg * bossSplash, false, isWhiteBroth ? 'fresh' : undefined)
        })
      }
      if ((q.wait -= dt) <= 0) {
        q.wait = 0.5 / speed
        const burnDmg = up ? 33 : 5 + (l - 1) * 1.6
        game.grid.around(q, q.r, (e) => {
          if (game.clock - e.burnTick > 0.34) {
            e.burnTick = game.clock
            e.burnCount = 0
          }
          const burnCap = up && e.kind === 7 ? 3 : 2
          if (e.burnCount >= burnCap) return
          e.burnCount++
          if (isWhiteBroth && e.life > 0) game.applySlow(e, 2.0)
          game.hit(e, 2, up && e.kind === 7 ? burnDmg * 1.45 : burnDmg, false, isWhiteBroth ? 'fresh' : undefined)
        })
      }
      continue
    }
    if (i === 6) {
      q.x = p.x
      q.y = p.y
      const prog = Math.min(1, q.age / 0.38)
      const curR = q.r * (0.25 + 0.75 * prog)
      const pushBranchMul = (hasB1(6) ? 1.35 : 1) * (route === 1 ? 1.22 : 1)
      const basePush =
        (up ? 76 : 36 + l * 6) *
        pushBranchMul *
        (1 + 0.18 * game.passives[6] + (game.starterWeapon === 6 ? 0.2 : 0))
      game.grid.around(p, curR, (e) => {
        if (q.hits.has(e) || e.life <= 0) return
        q.hits.add(e)
        game.hit(e, 6, up ? (e.kind === 7 ? 92 : 58) : 18 + (l - 1) * 7.5)
        if (e.life > 0) {
          const dRatio = Math.min(1, Math.sqrt(dist(p, e)) / Math.max(1, q.r))
          const falloff = 1.1 - dRatio * 0.45
          const push = basePush * falloff
          game.knockback(e, aim(p, e), push, true)
          const tofuLv = game.passives[14] || 0
          let fragileDur = up ? 4.0 : 2.5
          if (hasB1(6)) fragileDur = Math.max(fragileDur, 4)
          game.applyFragile(e, (fragileDur + (route === 2 ? 1 : 0)) * (1 + 0.2 * tofuLv), Math.min(0.6, (up ? 0.35 : 0.15) + 0.06 * tofuLv))
        }
      })
      if (hasB2(6) && prog > 0.92 && q.chemCd <= 0) {
        q.chemCd = 1
        game.onEffect('dash', p.x, p.y, 6)
        const echo = (up ? 58 : 18 + (l - 1) * 7.5) * 0.55
        game.grid.around(p, curR * 0.85, (b) => {
          if (b.life > 0 && b.kind !== 8) game.hit(b, 6, echo, true)
        })
      }
      continue
    }
    if (i === 4) {
      const spd = (up ? 580 : 490) * projSpeedMul * (hasB2(4) ? 1.25 : 1)
      if (q.age < 0.65) {
        move(q, q.angle, dt * spd)
      } else {
        if (!q.power) {
          q.power = 1
          q.hits.clear()
          q.wait = 0
        }
        q.angle = aim(q, p)
        move(q, q.angle, dt * spd * 1.15)
        // 加蛋加肠大面皮：返程沿途留 2 秒灼烧酱痕
        if (hasB1(4)) {
          q.wait -= dt
          if (q.wait <= 0 && game.hazards.length < 22) {
            q.wait = 0.18
            game.addHazard('sauce', q.x, q.y, Math.max(36, q.r * 0.72), 2.0 * game.linger, 0.2, q.volleyMul)
          }
        }
        if (dist(q, p) < 38 ** 2) q.life = 0
      }
      game.grid.around(q, q.r, (e) => {
        if (q.hits.has(e)) return
        q.hits.add(e)
        let baseDmg = up ? 30 * (q.power ? 1.4 : 1) : 14 + (l - 1) * 2.0
        if (hasB2(4) && q.power) baseDmg *= 1.55
        if (route === 1 && q.power) baseDmg *= 1.15
        game.hit(e, 4, baseDmg * q.volleyMul, q.volleyMul < 1)
        if (q.power && e.life > 0) {
          if (up) game.applySlow(e, 1.5)
          else if (game.cityId === 'wuhan') game.applySlow(e, 0.5)
        }
      })
      continue
    }
    if (i === 5) {
      q.x = p.x
      q.y = p.y
      if (q.lockTarget) {
        if (q.lockTarget.life > 0 && q.lockTarget.leave <= 0) {
          q.angle = aim(p, q.lockTarget)
        } else {
          q.lockTarget = game.highestHpTarget()
          q.power = 0
          if (q.lockTarget) q.angle = aim(p, q.lockTarget)
        }
      } else if (up || hasB1(5)) {
        q.angle += dt * (up ? 2.4 : 1.15)
      }
      if ((q.wait -= dt) <= 0) {
        q.wait = 0.16
        const ex = p.x + Math.cos(q.angle) * q.r
        const ey = p.y + Math.sin(q.angle) * q.r
        const halfW = hasB1(5) ? (up ? 38 : 28) : up ? 28 : 19
        let hitLocked = false
        // 茶束按原始食客顺序命中，先用线段包围盒排除远处食客。
        const left = Math.min(p.x, ex) - halfW, right = Math.max(p.x, ex) + halfW
        const top = Math.min(p.y, ey) - halfW, bottom = Math.max(p.y, ey) + halfW
        for (const e of game.guests.items) {
          if (e.life <= 0 || e.leave > 0) continue
          if (e.x < left - e.r || e.x > right + e.r || e.y < top - e.r || e.y > bottom + e.r) continue
          if (pointSegDistSq(e.x, e.y, p.x, p.y, ex, ey) <= (halfW + e.r) ** 2) {
            if (hasB2(5) && e === q.lockTarget) {
              hitLocked = true
              q.power = Math.min(up ? 5 : 4, q.power + 1)
            }
            const rampStep = up ? 0.11 : 0.08
            const rampMul = hasB2(5) && e === q.lockTarget ? 1 + rampStep * q.power : 1
            const teaBonus = route === 1 && e === q.lockTarget ? 1.12 :
              route === 2 && (e.slow > 0 || e.sweat > 0 || e.fragile > 0) ? 1.1 : 1
            game.hit(e, 5, (up ? 36 : 12 + (l - 1) * 4.2) * rampMul * teaBonus)
            if (hasB1(5)) game.applySlow(e, 2)
            else if (game.cityId === 'wuhan') game.applySlow(e, up ? 0.9 : 0.4)
          }
        }
        if (hasB2(5) && !hitLocked) q.power = 0
      }
      continue
    }
    if (i === 7) {
      // 一条金龙追首领，其余优先保护摊车，避免冲锋时整队远离玩家。
      const chaseBoss = up && !dragonOnBoss && game.boss && game.boss.life > 0
      const tgt = chaseBoss ? game.boss : hasB2(7) ? game.priorityTarget(p) : game.nearest(p)
      if (chaseBoss) dragonOnBoss = true
      if (tgt) q.angle = aim(q, tgt)
      const sugarSpd = (up ? 560 : 420 + l * 18) * projSpeedMul * (hasB2(7) ? 1.35 : 1) * (route === 2 ? 1.25 : 1)
      move(q, q.angle, dt * sugarSpd)
      if ((up || hasB1(7)) && Math.floor(q.age * 2.5) > Math.floor((q.age - dt) * 2.5) && game.hazards.length < 20) {
        game.addHazard('sugar', q.x, q.y, 46 * areaHexMul, 2.0 * game.linger, 0)
      }
      if ((q.wait -= dt) <= 0) {
        let touched = false
        game.grid.around(q, q.r + (up ? 116 : 62 + l * 9) * areaHexMul, (e) => {
          game.hit(e, 7, up ? (e.kind === 7 ? 76 : 40) : 10 + (l - 1) * 1.8)
          if (e.kind < 4) game.applySlow(e, route === 1 ? 1.5 : 0.45)
          touched = true
        })
        if (touched) q.wait = up ? 0.22 : 0.38
      }
      continue
    }

    // 0 烤串 & 3 牛肉丸
    if (i === 3 && q.returning) {
      q.angle = aim(q, p)
      move(q, q.angle, dt * (440 + 55 * l) * 1.18 * projSpeedMul)
      if (dist(q, p) < 62 ** 2) {
        q.returning = false
        q.hits.clear()
        const next = game.nearest(p)
        if (next) q.angle = aim(q, next)
      }
      continue
    }

    const skewerSpd = i === 0 && hasB2(0) ? 760 : 580
    move(q, q.angle, dt * (i === 3 ? 430 + 55 * l : skewerSpd) * projSpeedMul)
    game.grid.around(q, q.r, (e) => {
      if (q.life <= 0 || q.hits.has(e) || q.wait > game.clock) return
      q.hits.add(e)
      const isSplit = i === 0 && q.power >= 100
      const isBranchSub = i === 3 && q.power === 65
      const isSataySub = i === 3 && q.power === 50
      const mainBallBase = up ? 20 * 1.1 ** (q.power % 5) : 12 + (l - 1) * 1.2
      let baseHit = isSplit
        ? 16 + (q.power - 100)
        : isBranchSub
        ? (up ? 20 : 12 + (l - 1) * 1.2) * 0.65
        : isSataySub
        ? 20
        : i === 0
        ? up
          ? 19
          : 9 + (l - 1) * 4.25
        : mainBallBase
      if (i === 3 && hasB2(3) && !isSataySub && !isBranchSub) {
        baseHit *= 1 + 0.15 * Math.min(4, q.power)
      }
      if (game.cityId === 'wuhan') {
        if (i === 0 && !isSplit) game.applySlow(e, up ? 0.65 : 0.28)
        if (i === 3 && !isBranchSub && !isSataySub && q.power >= 2) game.applyFragile(e, 1, 0.08)
      }
      if (game.cityId === 'chengdu' && !isSplit && !isBranchSub && !isSataySub) {
        if (i === 0 && e.kind < 4) game.applySlow(e, up ? 0.8 : 0.35)
        if (i === 3 && q.power % 3 === 2) {
          game.grid.around(q, 92, other => {
            if (other.kind < 4 && !other.mark && !other.leave) game.knockback(other, aim(q, other), 25)
          })
          game.onEffect('crit', q.x, q.y, 3)
        }
      }
      baseHit *= q.volleyMul
      game.hit(e, i, baseHit, isSplit || isSataySub || isBranchSub || q.volleyMul < 1)
      // 未进化的牛肉丸弹射时兼顾相邻食客，单个目标不会重复吃到溅射。
      if (i === 3 && !up && !isSataySub && !isBranchSub) {
        game.grid.around(q, 78, (other) => {
          if (other !== e && other.kind < 5) game.hit(other, 3, baseHit * 0.65, true)
        })
      }
      if (i === 0 && !isSplit && e.kind < 4 && e.mark < 2 && (up || hasB1(0)) && e.life > 0) {
        game.knockback(e, q.angle, up ? 16 : 11)
      }
      if (i === 3 && e.life > 0 && e.kind < 4 && e.mark < 2) game.knockback(e, q.angle, 14)
      if (i === 3 && hasB1(3) && !isSataySub && !isBranchSub && q.power > 0 && q.power % 3 === 0) {
        const sub = game.shots.add(3, q.x, q.y, 1.2)
        sub.volleyMul = q.volleyMul
        sub.power = 65
        sub.r = q.r * 0.75
        sub.hp = 1
        sub.angle = q.angle + 0.45
        sub.hits.add(e)
      }
      if (i === 3 && !isSataySub && !isBranchSub) {
        q.power++
        if (up && q.power % 5 === 0) {
          game.sound('boom')
          game.grid.around(q, 132, (b) => game.hit(b, 3, 90 * q.volleyMul, true))
          if (q.volleyMul === 1 && game.meatballCoinCd <= 0 && !(game.boss && game.boss.life > 0)) {
            game.meatballCoinCd = 2.5
            game.loot.add(1, q.x, q.y).power = 2
          }
          game.onEffect('boom', q.x, q.y, 3)
          game.popup(q, '五弹爆香！')
        }
        const next = game.nearest(q, e)
        if (next) {
          q.angle = aim(q, next)
          q.hits.clear()
          q.hits.add(e)
        } else {
          // 铁丸重弹分支：单挑往返不额外扣耐久；常规分支回弹多扣 1 点耐久
          q.returning = true
          if (!hasB2(3)) q.hp--
          q.angle = aim(q, p)
        }
        q.wait = game.clock + 0.04
      }
      if (--q.hp <= 0) {
        q.life = 0
        if (i === 3 && !isSataySub && !isBranchSub) game.garlicBurst(q, 3, q.volleyMul)
        if (i === 3 && route === 2 && !isSataySub && !isBranchSub) {
          game.grid.around(q, 90, b => game.hit(b, 3, 25 * q.volleyMul, true))
        }
      }
    })
  }
}
