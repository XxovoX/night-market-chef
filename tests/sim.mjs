import { build } from 'esbuild'

const built = await build({ entryPoints: ['assets/scripts/game.ts'], bundle: true, write: false, format: 'esm', target: ['es2020'] })
const code = built.outputFiles[0].text
const { Game, restore, WEAPON_COUNT, CHARACTERS } = await import(`data:text/javascript;base64,${Buffer.from(code).toString('base64')}`)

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

function chooseCard(game, desiredWeapons) {
  const wanted = new Set(desiredWeapons)
  const score = (id) => {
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
    if (id >= 27 && id <= 93) return id === 83 || id === 84 || id === 85 ? 40 : 320
    if (id >= 24 && id <= 26) return 260
    return 100
  }
  return game.choices.reduce((best, id) => (score(id) > score(best) ? id : best), game.choices[0])
}

function runOne(difficulty, characterId, starterWeapon, seed, growth = 8, revive = true) {
  seedRandom(seed)
  const save = restore(null)
  // 默认满成长，部分成长开放全部组合但不点图鉴，零成长使用初始存档。
  if (growth > 0) {
    save.unlocked.fill(true)
    save.chefs.fill(true)
    save.mods.fill(growth)
    if (growth === 8) save.book.fill(true)
  }
  const game = new Game(save, () => {}, () => {}, () => {}, starterWeapon, difficulty, characterId)
  game.enableRevivePrompt = revive
  const desiredWeapons = fixedWeapons(characterId, starterWeapon)
  const buffDrops = { first_barrel: 0, barrel: 0, elite: 0, reviewer: 0, rider_barrel: 0, trash: 0, unknown: 0 }
  const spawnBuff = game.effects.spawn.bind(game.effects)
  game.effects.spawn = (...args) => {
    const item = spawnBuff(...args)
    if (item) buffDrops[item.source] = (buffDrops[item.source] || 0) + 1
    return item
  }
  let bossLevel = 0
  let bossAt = 0
  let bossKill = 0
  for (let frame = 0; frame < 24000 && !game.result; frame++) {
    if (game.pendingRevive) {
      game.revive()
      continue
    }
    if (game.choices.length) game.choose(chooseCard(game, desiredWeapons))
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
    const dx = away ? outX * 0.75 + tangentX * 0.66 : (target ? target.x : 0) - game.player.x
    const dy = away ? outY * 0.75 + tangentY * 0.66 : (target ? target.y : 0) - game.player.y
    const length = Math.max(1, Math.hypot(dx, dy))
    if (game.dashCd <= 0 && dangerDistance < 220) {
      game.dash(dx / length, dy / length)
    }
    game.tick(1 / 30, dx / length, dy / length)
    if (!bossAt && game.boss && game.boss.life > 0) {
      bossAt = game.clock
      bossLevel = game.level
    }
    if (bossAt && game.result === '夜市销冠') bossKill = game.overtime
  }
  return { unfinished: !game.result, win: game.result === '夜市销冠', bossAt, bossLevel, bossKill, coins: game.coins, buffs: Object.values(buffDrops).reduce((a, b) => a + b, 0), buffSources: buffDrops, time: game.clock }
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

// 每个起手使用同组种子，按角色分开运行，便于并行复核。零成长只测初始开放组合。
if (process.argv[2] === 'matrix') {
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
