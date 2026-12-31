import { build } from 'esbuild'

const built = await build({ entryPoints: ['assets/scripts/game.ts'], bundle: true, write: false, format: 'esm', target: ['es2020'] })
const code = built.outputFiles[0].text
const { Game, restore, WEAPON_COUNT, CHARACTERS, spices, advancedSpices, HEX_AUGMENTS, HEX_INDEX, ARENA_HALF_W, ARENA_MIN_Y, ARENA_MAX_Y, angleDiff, sweepAngle } = await import(`data:text/javascript;base64,${Buffer.from(code).toString('base64')}`)

function seedRandom(seed) {
  let state = seed >>> 0
  Math.random = () => {
    state = Math.imul(1664525, state) + 1013904223
    return (state >>> 0) / 4294967296
  }
}

function fixedWeapons(characterId, starterWeapon) {
  const core = [
    [0, 1, 3, 7],
    [0, 2, 6, 4],
    [1, 5, 2, 4],
    [starterWeapon, 5],
    [7, 3, 1, 5],
    [0, 2, 4, 5],
  ][characterId]
  return [...new Set([starterWeapon, ...core])].slice(0, characterId === 3 ? 2 : 4)
}

const pairedCards = [79, 83]

// 三列分别为追求的主菜、调料下标、偏好第二秘方的菜。仅靠真实三选一成型。
const styles = [
  ['贴身横扫', 0, [4,1,6], [12,1,4], [4,1]],
  ['极限反击', 0, [0,3,5], [12,3,5], [0,3,5]],
  ['全街喷火', 1, [0,2,4], [6,0,2], [2]],
  ['连锁爆燃', 1, [2,6,7], [10,14,11], [7]],
  ['铜墙铁壁', 2, [1,5,6], [1,9,6], []],
  ['定点狙击', 2, [5,0,3], [5,13,3], [5,0,3]],
  ['单菜冷面', 3, [4], [0,2,5,4], [4]],
  ['单菜工夫茶', 3, [5], [0,2,5,13], [5]],
  ['一攻一守', 3, [2,1], [1,11,9,2], []],
  ['双重火力', 3, [0,3], [3,5,4,0], [0,3]],
  ['百兽夜行', 4, [7,3,1], [11,1,7], [7]],
  ['满地留香', 4, [2,4,6], [11,14,13], []],
  ['拾取爆破', 5, [0,7,4], [8,7,12], [4]],
  ['高速游走', 5, [3,1,6], [4,7,6], [1,6]],
]

// 同一套主菜、调料与操作，只替换关键秘方，区分选错秘方与整套偏弱。
const variants = [
  ['游走改铁丸', '高速游走', [1, 3, 6]],
  ['工夫茶改茶雾', '单菜工夫茶', []],
  ['冷面改大面皮', '单菜冷面', []],
  ['连锁改爆溅', '连锁爆燃', [2, 7]],
  ['一攻一守改疾转', '一攻一守', [1]],
].map(([name, base, branches]) => {
  const route = styles.find(s => s[0] === base)
  return [name, ...route.slice(1, 4), branches]
})

// 复核两条表现相差最大的路线。保留起手和走位，分别调整配菜或调料。
const swaps = [
  ['游走换茶宠', 5, [3,1,6], [4,7,5], [1,6]],
  ['游走换工夫茶', 5, [3,1,5], [4,7,6], [1,5]],
  ['单茶换嫩姜丝', 3, [5], [0,2,9,13], [5]],
]

function spiceSlot(id) {
  return id >= 8 && id < 16 ? id - 8 : id >= 60 && id < 68 ? id - 52 : -1
}

function chooseCard(game, desiredWeapons, paired = false, style = null, avoid = -1) {
  const wanted = new Set(desiredWeapons)
  const score = (id) => {
    if (id === avoid || paired && pairedCards.includes(id)) return -Infinity
    if (style) {
      if (id === 98 && desiredWeapons.length === 1) return -500
      if (id >= 41 && id < 57) {
        const w = Math.floor((id - 41) / 2)
        return style[4].includes(w) === (id % 2 === 0) ? 1300 : 1200
      }
      const slot = spiceSlot(id)
      if (slot >= 0 && style[3].includes(slot)) return game.passives[slot] ? 810 : 895
      if (id < 8 && wanted.has(id) && !game.weapons[id]) return 905
      if (id >= 86 && id < 94 && desiredWeapons.length === 2 && game.equippedWeapons < 2) return 875
    }
    if (id >= 16 && id < 24) return wanted.has(id - 16) ? 1400 : -300
    if (id >= 41 && id < 57) return wanted.has(Math.floor((id - 41) / 2)) ? 1250 : -300
    if (id >= 86 && id < 94) return wanted.has(id - 86) ? 1100 : -300
    if (id >= 0 && id < 8) {
      const lv = game.weapons[id] || 0
      return wanted.has(id) ? (lv > 0 ? 900 + (5 - Math.min(lv, 5)) * 20 : 500) : -300
    }
    if (id >= 8 && id < 16) {
      const slot = id - 8
      const lv = game.passives[slot] || 0
      return wanted.has(slot) ? 780 + (3 - Math.min(lv, 3)) * 25 : -300
    }
    if (id >= 60 && id < 68) return wanted.has(id - 60) ? 740 : -300
    if (HEX_INDEX[id] !== undefined) return 320
    if (id >= 24 && id <= 26) return 260
    return 100
  }
  return game.choices.reduce((best, id) => (score(id) > score(best) ? id : best), game.choices[0])
}

function runOne(difficulty, characterId, starterWeapon, seed, growth = 8, revive = true, audit = null, cityId = 'hangzhou') {
  seedRandom(seed)
  const save = restore(null)
  // 默认满成长，部分成长开放全部组合但不点图鉴，零成长使用初始存档。
  if (growth > 0) {
    if (audit) Object.assign(save, { totalFed: 1200, tasteReactions: 20, buffPicked: 10, wins: 1 })
    save.unlocked.fill(true)
    save.chefs.fill(true)
    save.mods.fill(growth)
    if (growth === 8) { save.book.fill(true); save.wuhanBook.fill(true); save.chengduBook.fill(true) }
  }
  const endless = process.argv[2] === 'endless'
  if (endless || process.argv[2] === 'cities') {
    save.wins = 1
    save.clears.fill(true)
    save.wuhanClears.fill(true)
    save.cityId = cityId
    save.market.started = true
  }
  let game = new Game(save, () => {}, () => {}, () => {}, starterWeapon, difficulty, characterId)
  if (game.cityId !== cityId) throw Error('城市模拟未进入目标关卡')
  game.enableRevivePrompt = revive
  const style = audit?.style
  const desiredWeapons = style ? style[2] : fixedWeapons(characterId, starterWeapon)
  let injected = false
  let stationary = 0
  let bellPicks = 0
  const buffDrops = { first_barrel: 0, barrel: 0, elite: 0, reviewer: 0, rider_barrel: 0, trash: 0, unknown: 0 }
  const spawnBuff = game.effects.spawn.bind(game.effects)
  game.effects.spawn = (...args) => {
    const item = spawnBuff(...args)
    if (item) buffDrops[item.source] = (buffDrops[item.source] || 0) + 1
    return item
  }
  const offers = []
  let bossLevel = 0
  let bossAt = 0
  let bossKill = 0
  let minPreBossHp = game.max
  let banked, strategies = 0
  for (let frame = 0; frame < (endless ? 54000 : 24000) && !game.result; frame++) {
    if (game.pendingRevive) {
      game.revive()
      continue
    }
    if (!bossAt && game.hp < minPreBossHp) minPreBossHp = game.hp
    if (game.nightEvent) {
      if (game.endlessRound) strategies++
      game.choose(game.choices[game.endlessRound ? starterWeapon % 2 : 0])
    }
    if (game.choices.length) {
      const slotReady = audit?.spice ? !game.chest && !game.hexRound && game.level >= 3 : game.hexRound && game.level === 2
      const force = !injected && slotReady && audit?.force != null
      if (force) injected = true
      let pick = force ? audit.force : audit?.random ? game.choices[Math.floor(Math.random() * game.choices.length)] :
        chooseCard(game, desiredWeapons, audit?.paired, style, audit?.avoid)
      if (style && !game.hexRound && pick < 8 && !desiredWeapons.includes(pick) && game.rerolls > 0) {
        game.reroll()
        pick = chooseCard(game, desiredWeapons, false, style)
      }
      if (!force && pick === audit?.avoid) throw Error('对照组补拿了实验卡')
      if (audit?.paired && !force && pairedCards.includes(pick)) throw Error('对照组后续选到了实验卡，请检查候选卡池')
      if (audit?.second && pick >= 41 && pick < 57 && pick % 2 && game.choices.includes(pick + 1)) pick++
      if (force) game.choices = pick === -1 ? [] : [pick]
      if (audit) offers.push([game.level, Math.round(game.clock), +game.chest, +game.hexRound, pick, ...game.choices])
      if (pick === -1) {
        // 空过对照保留选卡后的短暂无敌，不赋予任何一张卡的效果。
        game.hexRound = false
        game.pendingHexLevel = 0
        game.grantBriefGrace()
      } else game.choose(pick)
      // 单卡隔离对照：选卡后重新按固定派生种子重置随机流，避免单卡提早 1 帧杀怪引发整局随机漂移假噪音
      if (force) seedRandom((seed ^ 0x9e3779b9) >>> 0)
    }
    let danger, dangerDistance = Infinity
    for (const e of game.guests.items) {
      if (e.life <= 0 || e.leave > 0 || e.kind >= 9) continue
      const d = Math.hypot(e.x - game.player.x, e.y - game.player.y)
      if (d < dangerDistance) { dangerDistance = d; danger = e }
    }
    const target = game.loot.items.find((q) => q.life > 0 && (q.kind === 0 || q.kind === 1 || q.kind === 5) && Math.hypot(q.x - game.player.x, q.y - game.player.y) < 240)
    const away = danger && dangerDistance < 260
    const outX = away ? game.player.x - danger.x : 0
    const outY = away ? game.player.y - danger.y : 0
    const tangentX = away ? -outY : 0
    const tangentY = away ? outX : 0
    let dx = away ? outX * 0.75 + tangentX * 0.66 : (target ? target.x : 0) - game.player.x
    let dy = away ? outY * 0.75 + tangentY * 0.66 : (target ? target.y : 0) - game.player.y
    // 对照组沿用原走位；躲圈组在看到预警 0.3 秒后向空地走，来不及时再颠勺。
    const camera = audit?.dodge && game.cameraShot
    const shot = camera && (camera.mode !== 'sweep' || audit.sweep) && camera
    let evade = false
    if (shot && shot.delay - shot.remaining >= 0.3) {
      const x = game.player.x, y = game.player.y
      const moved = Math.hypot(x - shot.x, y - shot.y)
      if (shot.mode === 'sweep') {
        // 只依据画面已显示的扇面和扫动方向，找最近出口。来不及走出时迎着亮线颠勺。
        const bearing = Math.atan2(y - shot.y, x - shot.x)
        const center = shot.start + shot.arc / 2
        const half = Math.abs(shot.arc) / 2
        if (moved < shot.r + 25 && angleDiff(bearing, center) < half + 0.15 && !shot.crossed) {
          let best = -Infinity
          for (let step = 0; step < 12; step++) {
            const a = step * Math.PI / 6
            const tx = Math.max(-ARENA_HALF_W, Math.min(ARENA_HALF_W, x + 210 * Math.cos(a)))
            const ty = Math.max(ARENA_MIN_Y, Math.min(ARENA_MAX_Y, y + 210 * Math.sin(a)))
            const range = Math.hypot(tx - shot.x, ty - shot.y)
            const offset = angleDiff(Math.atan2(ty - shot.y, tx - shot.x), center)
            const score = Math.max(range - shot.r, (offset - half) * range) +
              (danger ? 0.25 * Math.hypot(tx - danger.x, ty - danger.y) : 0)
            if (score > best) { best = score; dx = tx - x; dy = ty - y }
          }
          const eta = Math.max(0, shot.remaining) + angleDiff(sweepAngle(shot), bearing) * shot.duration / Math.abs(shot.arc)
          evade = eta < 0.2 && moved < shot.r
          if (evade) {
            dx = Math.sign(shot.arc) * Math.sin(bearing)
            dy = -Math.sign(shot.arc) * Math.cos(bearing)
          }
        }
      } else if (moved < shot.r + 25) {
        let best = -Infinity
        for (let step = 0; step < 12; step++) {
          const a = step * Math.PI / 6
          const tx = Math.max(-ARENA_HALF_W, Math.min(ARENA_HALF_W, x + 180 * Math.cos(a)))
          const ty = Math.max(ARENA_MIN_Y, Math.min(ARENA_MAX_Y, y + 180 * Math.sin(a)))
          const score = Math.hypot(tx - shot.x, ty - shot.y) + (danger ? 0.25 * Math.hypot(tx - danger.x, ty - danger.y) : 0)
          if (score > best) { best = score; dx = tx - x; dy = ty - y }
        }
        evade = shot.remaining < 0.22 && moved < shot.r
      }
    }
    let ring = false
    if (style && !shot) {
      if (characterId === 2 && dangerDistance > 155 && (!target || game.boss) &&
          !game.enemyBullets.some(b => b.life > 0 && Math.hypot(b.x - game.player.x,b.y - game.player.y) < 140)) dx = dy = 0
      if (characterId === 5) {
        const buff = game.loot.items.find(q => q.life > 0 && q.kind === 5 && Math.hypot(q.x-game.player.x,q.y-game.player.y) < 280)
        if (buff && (dangerDistance > 80 || game.dashCd <= 0)) {
          dx = buff.x - game.player.x
          dy = buff.y - game.player.y
          ring = Math.hypot(dx,dy) > 70
        }
      }
      if (characterId === 0 && game.dashCd <= 0 && danger && dangerDistance < 155 && danger.kind !== 7) {
        dx = -outX
        dy = -outY
      }
    }
    const length = Math.max(1, Math.hypot(dx, dy))
    if (game.dashCd <= 0 && (shot ? evade : ring || (dangerDistance < 220 && (dx !== 0 || dy !== 0 || !style)))) {
      game.dash(dx / length, dy / length)
    }
    if (game.teaActive) stationary++
    const before = game.buffPicked
    game.tick(1 / 30, dx / length, dy / length)
    if (game.bellTimer > 0 && game.buffPicked > before) bellPicks += game.buffPicked - before
    if (!bossAt && game.boss && game.boss.life > 0) {
      bossAt = game.clock
      bossLevel = game.level
    }
    if (bossAt && game.result === '夜市销冠') bossKill = game.overtime
    if (endless && game.canContinue) {
      banked = JSON.stringify(save)
      game = game.continueNight()
    }
  }
  if (endless) {
    if (banked && banked !== JSON.stringify(save)) throw Error('续局修改了常规存档')
    if (!Number.isFinite(game.hp + game.fed + game.clock)) throw Error('续局数值异常')
    return {cityId, starterWeapon, seed, continued: !!banked, cleared: game.nightBest,
      strategies, seconds: Math.floor(game.clock), fed: game.fed, result: game.result || '到达模拟时限'}
  }
  if (audit?.force != null && !injected) throw Error('没到指定对照轮次')
  return { ...(audit && {p: game.passives, branches: game.weaponBranch, stationary, bellPicks, shape: game.waveShape, combo: game.firstCombo, log: offers, lv: game.level, fed: game.fed, hp: game.hp, minPreBossHp: Math.round(minPreBossHp), w: game.weapons}), unfinished: !game.result, win: game.result === '夜市销冠', bossAt, bossLevel, bossKill, coins: game.coins, buffs: Object.values(buffDrops).reduce((a, b) => a + b, 0), buffSources: buffDrops, time: game.clock }
}

function percentile(values, p) {
  if (!values.length) return 0
  const sorted = [...values].sort((a, b) => a - b)
  return sorted[Math.min(sorted.length - 1, Math.floor((sorted.length - 1) * p))]
}

function summarize(rows) {
  const entered = rows.filter((r) => r.bossAt > 0)
  const killed = entered.filter((r) => r.win)
  const levels = entered.map((r) => r.bossLevel)
  const wins = rows.filter((r) => r.win)
  const buffSources = {}
  for (const row of rows) for (const [source, count] of Object.entries(row.buffSources)) buffSources[source] = (buffSources[source] || 0) + count
  return {
    bossRate: `${Math.round((entered.length / rows.length) * 100)}%`,
    bossKills: killed.length,
    bossTime: killed.length ? { p50: percentile(killed.map((r) => r.bossKill), 0.5), p90: percentile(killed.map((r) => r.bossKill), 0.9), min: Math.min(...killed.map((r) => r.bossKill)), max: Math.max(...killed.map((r) => r.bossKill)) } : null,
    bossLevelAvg: levels.length ? +(levels.reduce((a, b) => a + b, 0) / levels.length).toFixed(2) : 0,
    clearCoinsAvg: wins.length ? +(wins.reduce((a, r) => a + r.coins, 0) / wins.length).toFixed(1) : 0,
    buffsAvg: +(rows.reduce((a, r) => a + r.buffs, 0) / rows.length).toFixed(2),
    buffSourcesAvg: Object.fromEntries(Object.entries(buffSources).map(([source, count]) => [source, +(count / rows.length).toFixed(2)])),
  }
}

const batch = (difficulty, characterId, starterWeapon, count, seedBase) => Array.from({ length: count }, (_, i) => runOne(difficulty, characterId, starterWeapon, (seedBase + i) >>> 0))

// 同一批角色、主菜与随机种子对照。audit hex 为隔离实验，强制首轮指定卡，不估计自然选取率。
if (process.argv[2] === 'endless') {
  for (const city of ['chengdu','wuhan','hangzhou']) {
    for (const starter of [0, 1, 2, 3]) console.log(JSON.stringify(runOne(0, 0, starter, 100, 8, false, null, city)))
  }
} else if (process.argv[2] === 'cities') {
  const [growth = 8, repeats = 4] = process.argv.slice(3).map(Number)
  for (const difficulty of [0, 1, 2]) {
    for (const cityId of ['hangzhou', 'wuhan', 'chengdu']) {
      const rows = Array.from({ length: repeats * WEAPON_COUNT }, (_, i) =>
        runOne(difficulty, 0, i % WEAPON_COUNT, 100 + Math.floor(i / WEAPON_COUNT), growth, false, null, cityId))
      console.log(JSON.stringify({cityId, difficulty, growth, runs: rows.length,
        unfinished: rows.filter(r => r.unfinished).length, ...summarize(rows)}))
    }
  }
} else if (process.argv[2] === 'audit') {
  const [, , , mode, runs = '240', part = '0', workers = '1'] = process.argv
  const count = Number(runs), start = Number(part), step = Number(workers)
  const modes = ['swap', 'variant', 'adaptive', 'style', 'random', 'normal', 'spiceDodge', 'fresh', 'mid', 'adv', 'hard', 'dodge', 'counter', 'advCounter', 'branch', 'branchCounter', 'hex', 'hexDodge', 'pair']
  if (!modes.includes(mode) ||
    ![count, start, step].every(Number.isInteger) || start < 0 || start >= step || count <= 0) {
    throw Error(`用法：node tests/sim.mjs audit ${modes.join('|')} 每组局数 分片序号 分片总数`)
  }
  const g = mode === 'fresh' ? 0 : mode === 'mid' ? 4 : 8
  const diff = mode === 'adv' || mode === 'advCounter' ? 1 : g === 8 && mode !== 'normal' ? 2 : 0
  // pair 在后续选卡中避开这两张卡，防止对照组补拿或实验组互相叠加。
  const sweep = mode === 'adaptive' || mode === 'counter' || mode === 'advCounter' || mode === 'branchCounter'
  const paired = mode === 'pair'
  const allHexes = mode === 'hex' || mode === 'hexDodge'
  const spice = mode === 'spiceDodge'
  const random = mode === 'random'
  const dodge = sweep || mode === 'dodge' || mode === 'hexDodge' || spice || random || mode === 'style' || mode === 'variant' || mode === 'swap'
  const probes = spice ? [...spices.map((_,i) => 8+i), ...advancedSpices.map((_,i) => 60+i)] :
    allHexes ? HEX_AUGMENTS.map(h => h.id) : []
  const forced = paired ? [-1, ...pairedCards] : probes.length ? [-1,...probes] : mode === 'style' ? styles : mode === 'variant' ? variants : mode === 'swap' ? swaps : [null]
  const controls = new Map()
  for (const force of forced) {
    for (let i = start; i < count; i += step) {
      let style = Array.isArray(force) ? force : null
      const w0 = style ? style[2][0] : g ? i % 8 : [0, 1, 4][i % 3]
      const c = style ? style[1] : g ? (Math.floor(i / 8) + (paired || probes.length ? w0 : 0)) % 6 : Math.floor(i / 3) % 2
      const seed = 900000 + (i % 48 + Math.floor(i / 48) * 144 + (g === 8 ? 48 : g === 0 ? 96 : 0)) * 17117
      if (mode === 'adaptive') {
        // 与 counter 使用相同角色、起手和种子。优先挑包含起手菜的路线，缺少时用起手替换末位。
        const available = styles.filter(s => s[1] === c)
        const fit = available.filter(s => s[2].includes(w0))
        const pool = fit.length ? fit : available.filter(s => s[2].length > 1)
        const route = pool[Math.floor(i / 48) % pool.length]
        style = [...route]
        style[2] = [...new Set([w0, ...route[2]])].slice(0, route[2].length)
      }
      const args = { force: style ? null : force, style, spice, paired, sweep, dodge, random, second: mode === 'branch' || mode === 'branchCounter' }
      const row = runOne(diff, c, w0, seed, g, false, args)
      let reference
      if (probes.length && force === -1) controls.set(i, row)
      if (probes.length && force >= 0) {
        // 共用空过对照。仅当其后续拿到被测卡时，按原种子重跑并在选卡中避开该卡。
        const base = controls.get(i)
        const replay = base.log.some(entry => entry[4] === force)
        const ref = replay ? runOne(diff, c, w0, seed, g, false, { ...args, force: -1, avoid: force }) : base
        reference = { win: ref.win, fed: ref.fed, bossKill: ref.bossKill, replay }
      }
      console.log(JSON.stringify({ i, c, w0, g, diff, seed, force: style ? style[0] : force, reference, ...row }))
    }
  }
} else if (process.argv[2] === 'matrix') {
  // 每个起手使用同组种子，按角色分开运行。零成长只测初始开放组合。
  const [character = 0, difficulty = 0, growth = 8, count = 30, revive = 0] = process.argv.slice(3).map(Number)
  if (!growth && (character > 1 || difficulty)) throw Error('新存档仅开放前两位摊主与普通难度')
  for (const starter of growth ? Array.from({ length: WEAPON_COUNT }, (_, i) => i) : [0, 1, 4]) {
    const rows = Array.from({ length: count }, (_, i) => runOne(difficulty, character, starter, 100 + character * 10000 + i, growth, !!revive))
    console.log(JSON.stringify({ character, difficulty, growth, count, revive, starter,
      minute: rows.filter(r => r.time >= 60).length, entered: rows.filter(r => r.bossAt).length,
      unfinished: rows.filter(r => r.unfinished).length, maxCoins: Math.max(...rows.map(r => r.coins)), ...summarize(rows) }))
  }
} else if (process.argv[2] === 'focus') {
  console.log('固定种子专项：网红不夜城 Boss（200局，土哥/烤冷面固定构筑）')
  console.log(JSON.stringify(summarize(batch(2, 0, 4, 200, 0x72000000))))
  console.log('固定种子专项：蒸笼与烤冷面起手（每角色每起手30局，普通难度固定构筑）')
  for (let characterId = 0; characterId < CHARACTERS.length; characterId++) {
    const rows = []
    for (const starterWeapon of [1, 4]) rows.push([starterWeapon, batch(0, characterId, starterWeapon, 30, 0x73000000 + characterId * 1000 + starterWeapon * 100)])
    console.log(rows.map(([starter, sample]) => `${CHARACTERS[characterId].name}/菜${starter}:${JSON.stringify(summarize(sample))}`).join('\n'))
  }
} else {
  console.log('机器人基准（每档100局，土哥/烤冷面起手，自动构筑、走位与颠勺）')
  for (const difficulty of [0, 1, 2]) {
    const rows = batch(difficulty, 0, 4, 100, 0x4e4d4300 + difficulty * 1000)
    console.log(`难度${difficulty}:`, JSON.stringify(summarize(rows)))
  }

  console.log('角色/初始主菜固定构筑矩阵（普通难度，每组合20局，机器人基准）')
  for (let characterId = 0; characterId < CHARACTERS.length; characterId++) {
    const entries = []
    for (const starterWeapon of [0, 1, 4]) {
      const rows = batch(0, characterId, starterWeapon, 20, 0x6d617400 + characterId * 100 + starterWeapon * 20)
      entries.push(`${CHARACTERS[characterId].name}/菜${starterWeapon}:${Math.round((rows.filter((r) => r.win).length / rows.length) * 100)}%`)
    }
    console.log(entries.join(' · '))
  }
}
