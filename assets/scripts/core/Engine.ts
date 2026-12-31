import { WuhanMarket } from './WuhanMarket'
import {
  HEX_AUGMENTS,
  EMPTY_POT,
  SWEET_SHIELD,
  HEX_INDEX,
  HEX_ROUND_LEVELS,
  assembleHexOffer,
  chestHex,
  promoteHexTier,
  rollHexTier,
  type HexOfferContext,
  type HexTier,
} from '../data/augments'
import { dailyChef, refreshDay, settleMarket } from '../save/market'
import { isCharacterUnlocked } from '../data/characters'
import { pairReaction, type ReactionId } from '../data/reactions'
import { gambleHexesOpen, isAdvancedSpiceUnlocked, mechanismHexesOpen, nextRunHook, stampId, unlockKeys } from '../data/unlocks'
import { PATROL_SECONDS, STREAM_SECONDS, STREAM_TARGET, NIGHT_EVENTS, ENDLESS_EVENTS, BOSS_PRESSURE, CAMERA_ATTACKS, CAMERA_MOVES, type CameraShot, SELFIE, SWEEP_HALF_WIDTH, sweepAngle, ENEMY_STATS, PRAISES, TAUNTS, WAVE_TABLE } from '../data/combat'
import { ARENA_HALF_W, ARENA_MAX_Y, ARENA_MIN_Y, BOSS_MAX_HP, BOSS_SPAWN_TIME, MAX_SLOTS, MAX_WEAPON_LV, TAU, WEAPON_COUNT } from '../data/constants'
import { selectedCity, cityClears, type ICityChapter } from '../data/chapters'
import { BARREL_BUFF_CHANCE, BUFF_PICKUP_RATIO, LOOT_BUFF, RIDER_BARREL_BUFF_COUNT } from '../data/buffDrops'
import { DIFFICULTIES, cityDifficulty, ITEM_PICKUP_PER_LEVEL, XP_PICKUP_PER_LEVEL, type IDifficulty } from '../data/meta'
import { CHARACTERS, syncCharacterUnlocks } from '../data/characters'
import { ADV_SPICE_BASE, BRANCH_BASE, MASTERY_BASE } from '../data/recipes'
import { cityMenu, cityBook } from '../data/cityMenu'
import { type SynergyId, type TasteId } from '../data/weapons'
import { EffectBus } from './EffectBus'
import { fireBonusWeaponVolley, stepWeapons } from './WeaponEngine'
import {
  BOSS_ELASTIC_RATIO,
  DASH_PERFECT_CD_MIN,
  FRESH_SWEET_HEAL_CD,
  MAX_SHIELD,
  applyBossElastic,
  bookFeedBonus,
  capInRunCoinBonus,
  clampDashCd,
  clampMoveMul,
  composeDamage,
  layeredHpScale,
  stoveFeedBonus,
  gingerHurtGrace,
  weaponCdDiv,
} from './StatPipeline'
import {
  Pool,
  SpatialGrid,
  Thing,
  aim,
  angleDiff,
  dist,
  move,
  pointSegDistSq,
  rand,
  type EffectKind,
  type IDamageReportItem,
  type IEnemyBullet,
  type ISpotlight,
  type Point,
  type Save,
  type SoundEvent,
} from './types'
import { isWeaponUnlocked } from '../save/migration'

type Hazard = {
  kind: 'tofu' | 'sugar' | 'chili' | 'tea' | 'sauce'
  x: number
  y: number
  r: number
  life: number
  tick: number
  power?: number
}

// 不用末尾换位，保持下一帧命中顺序。倒序更新期间也允许提前结束本帧。
function recycleAt<T>(items: T[], index: number, free: T[]) {
  free.push(items[index])
  for (let i = index + 1; i < items.length; i++) items[i - 1] = items[i]
  items.pop()
}

export class Game {
  player = { x: 0, y: 0 }
  facing = 0
  height = 1334
  time = 0
  overtime = 0
  clock = 0
  level = 1
  xp = 0
  coins = 0
  heat = 0
  fever = 0
  bursts = 0
  cat = 0
  fed = 0
  hp: number
  max: number
  shield = 0
  gotCat = false
  result = ''
  choices: number[] = []
  nightEvent?: (typeof NIGHT_EVENTS)[number] | (typeof ENDLESS_EVENTS)[number]
  private challenge?: { type: 'patrol' | 'live'; until: number; start: number }
  private pendingEvent?: Game['nightEvent']
  private bonds: { label: string; dishes: number[] }[] = []
  bondTime = 0
  get bond() { return this.bonds[0] }

  // 选卡预告和成型演出共用一次判定。已有主菜升级及第四件不重复庆祝。
  newBonds(id: number) {
    const gained: { tag: SynergyId; level: number }[] = []
    if (id < 0 || id >= WEAPON_COUNT || this.weapons[id]) return gained
    for (const tag of ['spicy', 'fresh', 'street'] as const) {
      if (!this.menu.bonds[tag].weapons.includes(id)) continue
      const level = this.synergyCount(tag) + 1
      if (level === 2 || level === 3) gained.push({ tag, level })
    }
    return gained
  }

  get battleNews() {
    if (this.bond && !this.evolutionTime) return this.bond.label
    const c = this.challenge
    if (!c) return ''
    const left = Math.max(1, Math.ceil(c.until - this.clock))
    return c.type === 'patrol' ? `巡查 · 保持无伤 ${left}秒` : `直播 · 喂饱 ${this.fed - c.start}/${STREAM_TARGET} 人 · ${left}秒`
  }

  private resolveEvent(id: number) {
    const action = this.nightEvent?.cards.find(card => card.id === id)?.action
    if (!action) return
    this.choices = []
    this.nightEvent = undefined
    if (this.endlessRound) {
      if (action === 'guard') this.shield = Math.min(MAX_SHIELD, this.shield + 20)
      if (action === 'crowd') { this.spawnQueue(); this.ignite() }
      if (action === 'rest') this.heal(18)
      if (action === 'dash') { this.dashCd = 0; this.nightPerk = action }
      if (action === 'collect') this.collectMagnet()
      if (action === 'taste') { this.nightPerk = action; this.spawnReviewers() }
    } else if (action === 'patrol') {
      this.spawn(4, this.facing)
      this.challenge = { type: 'patrol', until: this.clock + PATROL_SECONDS, start: this.damageSerial }
    } else if (action === 'live') {
      this.spawnQueue()
      this.challenge = { type: 'live', until: this.clock + STREAM_SECONDS, start: this.fed }
    } else if (action === 'close') {
      this.finish('提前打烊')
      return
    }
    this.offer()
  }

  private stepEvent() {
    const c = this.challenge
    if (c) {
      const patrol = c.type === 'patrol'
      const failed = patrol && this.damageSerial !== c.start
      const success = patrol ? !failed && this.clock >= c.until : this.fed - c.start >= STREAM_TARGET
      if (failed || success || this.clock >= c.until) {
        this.challenge = undefined
        if (success && patrol) this.collectMagnet()
        else if (success) this.ignite()
        else this.say(patrol ? '巡查结束 · 未能保持无伤' : '直播结束 · 没赶上出餐')
      }
    }
    if (!this.pendingEvent || this.result || this.pendingRevive || this.choices.length) return
    this.nightEvent = this.pendingEvent
    this.pendingEvent = undefined
    this.chest = this.freeDishRound = this.hexRound = false
    this.choices = this.nightEvent.cards.map(card => card.id)
    this.sound('hex_reveal_gold')
  }

  private nightPerk?: 'dash' | 'taste'
  get nightIndex() { return (this.endlessRound - 1) % ENDLESS_EVENTS.length }
  get nightScale() {
    const extra = Math.max(0, this.endlessRound - 1)
    return 1 + extra * 0.12 + extra * extra * 0.015
  }
  nightBest = 0
  onNightRecord?: (cleared: number) => void
  endlessRound = 0
  endlessLeft = 60
  get duration() { return this.endlessRound ? this.clock : this.time + this.overtime }
  get marketTime() { return this.endlessRound ? BOSS_SPAWN_TIME + this.clock : this.time }
  get incomeText() { return this.endlessRound ? '无尽金币不入账' : `${this.coins} 金币` }

  get nightHint() {
    return this.canContinue ? '保留菜单 · 无尽金币不入账' + (this.nightBest ? ' · 最佳' + this.nightBest + '轮' : ' · 不计榜') : ''
  }

  get canContinue() {
    return !this.endlessRound && this.result === '夜市销冠'
  }

  // 胜利已经入账。另起战场，只带走构筑，不复用结算对象、存档引用、激励或成绩。
  continueNight(): Game | undefined {
    if (!this.canContinue) return
    const snapshot: Save = JSON.parse(JSON.stringify(this.save))
    snapshot.cityId = this.cityId
    snapshot.market.tickets = 0
    const run = new Game(snapshot, this.sound, () => {}, this.onEffect, this.starterWeapon, this.difficulty, this.characterId)
    run.characterId = this.characterId
    run.panelBonus = this.panelBonus
    run.height = this.height
    run.max = run.hp = this.max
    run.level = this.level
    run.xp = this.xp
    run.heat = this.heat
    run.coins = this.doubleClaimed ? this.coins / 2 : this.coins
    run.frostSteps = this.frostSteps
    run.weapons = this.weapons.slice()
    run.weaponBranch = this.weaponBranch.slice()
    run.weaponMastery = this.weaponMastery.slice()
    run.passives = this.passives.slice()
    run.partner = this.partner.slice()
    run.golden = this.golden.slice()
    run.hexes = this.hexes.slice()
    run.seenHexes = new Set(this.seenHexes)
    run.pendingHexLevel = this.pendingHexLevel
    run.vipCoinBonus = this.vipCoinBonus
    run.rerolls = this.rerolls
    run.adRerollsLeft = run.revivesLeft = 0
    run.doubleClaimed = true
    run.startedService = true
    run.time = BOSS_SPAWN_TIME
    run.endlessRound = 1
    run.nightBest = this.nightBest
    run.onNightRecord = this.onNightRecord
    run.say('无尽第1轮 · 长龙夜 · 金币仅当局')
    return run
  }

  private nextNightRound() {
    if (this.endlessRound > this.nightBest) {
      this.nightBest = this.endlessRound
      this.onNightRecord?.(this.nightBest)
    }
    this.nightPerk = undefined
    this.endlessRound++
    this.endlessLeft = 60
    this.boss = undefined
    this.spotlights.length = this.enemyBullets.length = 0
    this.cameraShot = this.volleyAim = undefined
    this.face = undefined
    this.redNext = true
    this.enraged = false
    this.cameraCd = 2
    this.volleySide = this.sweepSign = 1
    this.bossPhase = 1
    this.bossOilNext = 52
    this.overtime = this.cameraTurn = this.bossInvuln = this.bossSecDmg = 0
    this.bossPopDmg = this.bossSpicyHits = this.spotlightDmgCd = 0
    this.say(ENDLESS_EVENTS[this.nightIndex].title + ' · 第' + this.endlessRound + '轮')
  }

  private nightWave(dt: number) {
    if (this.boss) return
    const before = this.endlessLeft
    this.endlessLeft = Math.max(0, before - dt)
    if (this.endlessLeft <= 0) {
      this.spawn(7)
      this.say(this.rivalName + '返场！')
      return
    }
    // 每轮沿用最后一分钟的客流。中场双精英，后续轮次逐步叠加既有编队。
    if (before > 30 && this.endlessLeft <= 30) {
      this.spawn(5, 0)
      this.spawn(5, Math.PI)
      this.say('双份大胃王来了！')
    }
    // 第四轮起每轮多五秒夜宵高峰，上限为整段人潮。沿用原有高峰的刷新和同屏上限。
    if (before === 60 && this.endlessRound > 3) {
      this.rush = Math.min(60, (this.endlessRound - 3) * 5)
    }
    if (before > 52 && this.endlessLeft <= 52) this.pendingEvent = ENDLESS_EVENTS[this.nightIndex]
    if (before > 40 && this.endlessLeft <= 40) {
      if (this.nightIndex === 0) this.spawnQueue()
      if (this.nightIndex === 1) for (const a of [0, Math.PI]) if (this.countKind(4) < 4) this.spawn(4, a)
      if (this.nightIndex === 2 && !this.reviewLeft) this.spawnReviewers()
    }
    if (this.endlessRound >= 4 && before > 15 && this.endlessLeft <= 15) {
      if (this.nightIndex === 0 && !this.reviewLeft) this.spawnReviewers()
      else this.spawnQueue()
    }
  }

  firstRun = false
  guideBarrel?: Thing
  pulseUntil = 0
  private queuedHints = 0
  private hintLeft = 0
  hintText = ''
  riderHits = 0
  cameraHits = 0
  cleanElite = false
  private damageSerial = 0
  flavours = new Set<ReactionId>()
  percentile = ''
  revived = false
  giftCount = 0
  giftIndex = 0
  giftSerial = 0
  private openingTier?: HexTier
  private startedService = false
  boxes = 0
  chest = false
  notice = ''
  messageTime = 0
  tauntBanner = ''
  tauntTime = 0
  combo = 0
  comboTimer = 0
  maxCombo = 0
  rerolls = 2
  private nextMagnetFed = 100
  private nextMagnetTime = 0
  magnet = 0
  rush = 0
  seeded = false
  autoMag = 15
  hitstop = 0
  impactPulse = 0
  impactPower = 0
  private lastImpact = -1
  evolutionDish = -1
  evolutionTime = 0
  levelFlash = 0
  comboFlash = 0
  get comboDuration() {
    return this.synergyLevel('street') >= 2 ? 4.8 : 3.2
  }

  advanceFeedback(dt: number) {
    if (this.bond && !this.evolutionTime) {
      this.bondTime -= dt
      if (this.bondTime <= 0) {
        this.bonds.shift()
        this.bondTime = this.bond ? 1.6 : 0
      }
    }
    this.levelFlash = Math.max(0, this.levelFlash - dt)
    this.comboFlash = Math.max(0, this.comboFlash - dt)
    this.impactPulse = Math.max(0, this.impactPulse - dt)
    this.evolutionTime = Math.max(0, this.evolutionTime - dt)
    // 收摊后战斗时钟停止，胜利演出仍需结束定格与闪白。
    if (!this.result) return
    for (const e of this.guests.items) {
      e.impact = Math.max(0, e.impact - dt)
      e.flash = Math.max(0, e.flash - dt)
      e.squish = Math.max(0, e.squish - dt)
      if (e.leave > 0.3) e.leave = Math.max(0.3, e.leave - dt)
    }
  }

  get impactAmplitude() {
    return this.impactPower * (this.impactPulse / 0.105) ** 2
  }

  private pulse(power: number) {
    // 同帧群攻只保留最重的一下，连续暴击不会使镜头持续抖动。
    if (this.clock - this.lastImpact < 0.24 && power <= this.impactPower) return
    this.impactPulse = 0.105
    this.impactPower = power
    this.lastImpact = this.clock
  }
  nextBarrel = 15
  /** 角色通用面板。土哥为 0；忱宝 0.10、万顺 0.15。 */
  panelBonus = 0
  characterId = 0
  weaponBranch = [0, 0, 0, 0, 0, 0, 0, 0]
  weaponMastery = [0, 0, 0, 0, 0, 0, 0, 0]
  golden = [false, false, false, false, false, false, false, false]
  private partner = Array<number>(WEAPON_COUNT).fill(0)
  teaCarry = 0
  spicyReaction = 0
  flipTime = 0
  cuminCd = 0
  bellFedCount = 0
  bellOrbCd = 0
  bossSpicyHits = 0
  bossPopDmg = 0
  potToggle = 0
  hexPromotedThisReroll = false
  stillTime = 0
  stillShieldCd = 1.5
  afuShield = 0
  bellTimer = 0
  bellBank = 0
  dashHaste = 0
  gingerCd = 15
  garlicCd = 0
  frostSteps = 0
  frostCd = 0
  maltCd = 0
  effects = new EffectBus()
  // 2.0 主动技：颠勺滑步
  dashCd = 0
  dashInvuln = 0
  dashTrail = 0
  dashStart = { x: 0, y: 0 }
  perfectBuff = 0
  perfectCount = 0
  // 2.0 临时状态
  blindTimer = 0
  pickupSpeedBuff = 0
  vipCoinBonus = 0
  steamerHits = 0
  splitCd = 0
  satayCd = 0
  meatballCoinCd = 0
  sparkCd = 0
  dashFury = 0
  vacuumFury = 0
  sweetShieldCd = SWEET_SHIELD.interval
  airdropCd = 16
  clonePos = { x: -48, y: 12 }
  cloneCd = 1.2
  freeDishBoxes = 0
  freeDishRound = false
  seenHexes = new Set<number>()
  starterWeapon = 0
  difficulty = 0
  // Boss 二阶段
  cameraShot?: CameraShot
  readonly waveShape: 'flank' | 'arc'
  readonly firstCombo: 'burst' | 'sweep'
  private cameraTurn = 0
  private sweepSign = 1
  private cameraCd = 2
  bossPhase = 1
  enraged = false
  volleyAim?: number
  private volleySide = 1
  get phaseLabel() {
    if (this.cityId === 'chengdu') return this.face ? this.face.red ? '红脸出圈' : '青脸入圈' : this.bossPhase === 2 ? '二阶段变脸' : '一阶段试戏'
    if (this.cityId === 'wuhan') return this.enraged ? '飞面连发' : this.bossPhase === 2 ? '二阶段挑面' : '一阶段试味'
    return this.enraged ? '狂暴连拍' : this.bossPhase === 2 ? '二阶段追光' : '一阶段挑刺'
  }

  // 保留每轮人数、冲锋预警和拍客上限。半血后改为两侧夹击，高档位加入有预警的骑手。
  private summonFans(boss: Thing) {
    const pinch = this.bossPhase === 2
    let riders = pinch ? Math.min(this.difficulty, Math.max(0, (this.difficulty === 2 ? 4 : 3) - this.countKind(4))) : 0
    for (let j = 0; j < 4; j++) {
      const rider = riders > 0
      if (rider) riders--
      const kind = rider ? 4 : this.countKind(2) < 3 ? 2 : 1
      const angle = pinch ? boss.angle + (j % 2 ? -1 : 1) * Math.PI / 2 + (j < 2 ? -0.23 : 0.23) : j * TAU / 4
      this.spawn(kind, angle)
    }
    if (pinch) this.say('两翼夹击！躲开冲锋')
  }

  get volleySpread() { return this.difficulty === 2 && this.bossPhase === 2 ? 0.46 : this.cityId === 'wuhan' ? 0.34 : 0.26 }
  bossInvuln = 0
  bossSecDmg = 0
  bossBulletCd = 4.5
  bossBarrelCd = 10
  bossOilNext = 52
  spotlights: ISpotlight[] = []
  enemyBullets: IEnemyBullet[] = []
  spotlightDmgCd = 0
  bulletHurtCd = 0
  flashGlobalCd = 0 // 远程拍客全局开火节拍令牌（参考土豆兄弟/哈迪斯：防多只远程同帧齐射封路）
  // 2.0 地面残留（臭豆腐毒雾 / 糖丝减速带 / 红油火带 / 茶阵 / 冷面灼烧酱痕）
  hazards: Hazard[] = []
  private readonly freeHazards: Hazard[] = []
  private readonly freeBullets: IEnemyBullet[] = []
  canPerfectDash = false
  evoFlash = 0
  moveVx = 0
  moveVy = 0
  // 2.6 微信生态激励与渐进解锁状态
  enableRevivePrompt = false
  pendingRevive = false
  revivesLeft = 1
  adRerollsLeft = 2
  doubleClaimed = false
  elitesFed = 0
  newlyUnlocked: number[] = []

  hexes = Array.from({ length: HEX_AUGMENTS.length }, () => false)
  private pendingHexLevel = 0
  hexRound = false
  hexTier: HexTier = 'silver'
  hexPromoted = false
  reactions = 0
  buffPicked = 0
  reliefCount = 0
  reliefCoinCd = 0
  glassCd = EMPTY_POT.interval
  reviewLeft = 0
  goldenHour = false
  firstClearTag = ''
  seasonBonus = 0
  cityBonus = 0
  get settlementTags() {
    const tags = this.firstClearTag ? [this.firstClearTag] : []
    if (this.seasonBonus) tags.push(`赛季 +${this.seasonBonus} 金币`)
    if (this.cityBonus) tags.push(`${this.city.city}通关 +${this.cityBonus} 金币`)
    return tags
  }
  hookLine = ''
  private countersCommitted = false
  private unlockSnap = new Set<string>()
  weapons = [1, 0, 0, 0, 0, 0, 0, 0]
  passives = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]
  output = [0, 0, 0, 0, 0, 0, 0, 0]
  cool = [0, 0, 0, 0, 0, 0, 0, 0]
  guests = new Pool()
  shots = new Pool()
  readonly potVolley: Thing[] = []
  loot = new Pool()
  texts = new Pool()
  grid = new SpatialGrid()
  spin = 0
  spawnIn = 0
  nextCat = 120
  wave = 0
  boss?: Thing
  hurt = 0
  /** 城市限定招牌菜的倒计时（秒）：首站杭州为龙井虾仁茶香回甘 */
  cityDishCd = 7
  mixRadius = 0
  mixTime = 0
  readonly menu: ReturnType<typeof cityMenu>
  readonly city: ICityChapter
  get cityId() { return this.city.id }
  get rivalName() { return this.cityId !== 'hangzhou' ? this.city.bossName : '毒舌博主' }

  readonly dailyTrial: boolean
  private savedOnce = false
  readonly marketMap?: WuhanMarket
  readonly teaTables = [{ x: -212, y: 116, label: '红锅' }, { x: 212, y: 116, label: '盖碗茶' }]
  tableReady = 0
  private atTable = false
  face?: { x: number; y: number; r: number; red: boolean; left: number }
  private faceAt = 0
  private redNext = true

  private visitTable() {
    const staying = this.atTable
    this.atTable = false
    for (let i = 0; i < this.teaTables.length; i++) {
      if (dist(this.player, this.teaTables[i]) > 54 ** 2) continue
      this.atTable = true
      if (staying || this.clock < this.tableReady) return
      if (i === 0 ? this.fever > 0 : this.hp >= this.max) return
      if (i === 0) this.addHeat(24)
      else this.heal(12)
      this.tableReady = this.clock + 25
      this.popup(this.player, i ? '盖碗茶 · 回耐心' : '红锅 · 添锅气', '#ffd784')
      this.sound('pickup_coin')
      return
    }
  }

  // 红脸锁住脚下，青脸的安全区最多移向班主 210，避免贴边时无处可走。
  private changeFace(dt: number, boss: Thing) {
    if (!this.face && this.clock >= this.faceAt) {
      const red = this.redNext
      this.redNext = !red
      const p = this.player
      const ratio = red ? 0 : Math.min(1, 210 / Math.max(1, Math.sqrt(dist(p, boss))))
      this.face = { red, x: p.x + (boss.x - p.x) * ratio, y: p.y + (boss.y - p.y) * ratio,
        r: red ? 118 : 136, left: 1.6 }
      this.say(red ? '红脸！快跑出红圈' : '青脸！躲进青圈')
      this.sound('boss_phase')
    }
    const f = this.face
    if (!f || (f.left -= dt) > 0) return
    this.face = undefined
    this.faceAt = this.clock + (this.enraged ? 2 : 3)
    this.onEffect('boom', f.x, f.y, f.red ? 2 : 5)
    if ((dist(this.player, f) <= f.r ** 2) === f.red) this.damagePlayer(14 + 3 * this.difficulty)
    else this.addHeat(10)
  }
  private magnetHaste = 0
  onMoment?: (event: 'perfect' | 'blast' | 'evolution' | 'prism' | 'hurt' | 'victory' | 'golden') => void
  // 复用少量反应记录，目标离场后仍能画完，避免对象池复用时尾迹跳到新食客。
  readonly tasteFx = Array.from({ length: 12 }, () => ({
    at: -1, kind: 'steam' as ReactionId, x: 0, y: 0, target: undefined as Thing | undefined, id: 0,
  }))
  private tasteCursor = 0

  constructor(
    public save: Save,
    public sound = (_id: number | SoundEvent) => {},
    public persist = () => {},
    public onEffect = (_kind: EffectKind, _x: number, _y: number, _weaponIdx?: number) => {},
    starterWeapon = 0,
    difficulty = 0,
    characterId = -1
  ) {
    this.city = selectedCity(save)
    this.menu = cityMenu(this)
    const sw = Math.max(0, Math.min(WEAPON_COUNT - 1, starterWeapon | 0))
    this.starterWeapon = sw
    if (this.cityId === 'wuhan') this.marketMap = new WuhanMarket()
    this.difficulty = Math.max(0, Math.min(DIFFICULTIES.length - 1, difficulty | 0))
    // 普通不额外消耗随机数，保留同种子下的发牌、掉落与战斗节奏。
    this.waveShape = this.difficulty && rand(1) < 0.5 ? 'arc' : 'flank'
    this.firstCombo = this.difficulty && rand(1) < 0.5 ? 'sweep' : 'burst'
    const requested = characterId < 0 ? save.chef || 0 : characterId | 0
    this.dailyTrial = requested >= 2 && requested === dailyChef(save)
    const cid = this.dailyTrial || isCharacterUnlocked(save, requested) ? requested : 0
    if (save.mods[5] >= 4) this.heat = this.heatThreshold * 0.2
    this.characterId = Math.max(0, Math.min(CHARACTERS.length - 1, cid))
    this.max = this.hp = 100 + 15 * (save.mods[3] || 0) + (sw === 1 ? 30 : 0)
    const kit = CHARACTERS[this.characterId]
    this.panelBonus = kit.panel
    if (kit.hpMul !== 1) {
      this.max = Math.max(40, Math.round(this.max * kit.hpMul))
      this.hp = this.max
    }
    const prepLv = save.mods[4] || 0
    const bonusRerolls = (prepLv >= 3 ? 1 : 0) + (prepLv >= 6 ? 1 : 0) + (prepLv >= 8 ? 1 : 0)
    this.rerolls = 2 + bonusRerolls + (sw === 7 ? 1 : 0)
    this.weapons = Array.from({ length: WEAPON_COUNT }, (_, i) => (i === sw ? 1 : 0))
    this.unlockSnap = new Set(unlockKeys(this.save))
    this.say(this.city.introLine)
  }

  // 只有玩家确认出摊才消耗体验次数和新档首局，构建预览及数值模拟不消耗。
  beginService() {
    if (this.startedService) return
    this.startedService = true
    const m = this.save.market
    refreshDay(this.save)
    this.firstRun = this.cityId === 'hangzhou' && m.starter && !m.started && !this.save.totalFed && !this.difficulty
    if (this.firstRun) this.nextBarrel = 6
    m.started = true
    if (this.dailyTrial) {
      m.trialDay = m.day
      this.save.chef = 0
    } else if (this.characterId === 3 && !this.save.chefs[3] && m.trials) {
      if (!--m.trials) this.save.chef = 0
    }
    this.persist()
  }

  hint(bit: number) {
    if (!(this.save.tipsSeen & bit)) this.queuedHints |= bit
  }

  private stepHints(dt: number) {
    if (this.time < this.pulseUntil) return
    this.hintLeft -= dt
    if (this.hintLeft > 0) return
    this.hintText = ''
    if (!this.queuedHints || this.tauntTime > 0) return
    const bit = this.queuedHints & -this.queuedHints
    this.queuedHints ^= bit
    this.save.tipsSeen |= bit
    this.hintText =
      bit === 1
        ? '增益要走近捡，磁铁吸不到'
        : bit === 2
          ? '不同口味联手，触发味觉反应'
          : bit === 4
            ? '配同味调料，主菜满级可进化'
            : '引对手入镜，再躲开，投喂更强'
    this.hintLeft = 2.5
    this.persist()
  }

  get giftTitle() {
    return this.giftCount < 2
      ? '大胃王赏菜'
      : (this.giftCount === 3 ? '满汉全席' : '双黄蛋') + ' · ' + this.giftIndex + '/' + this.giftCount
  }

  hasHex(id: number): boolean {
    const idx = HEX_INDEX[id]
    return idx >= 0 && !!this.hexes[idx]
  }

  hasBranch(w: number, b: 1 | 2): boolean {
    return this.weaponBranch[w] === b || ((this.weapons[w] || 0) >= 3 && this.hasHex(99))
  }

  applySlow(e: Thing, sec: number) {
    if (e.life <= 0 || e.leave > 0 || e.kind === 8) return
    const dur = sec * (this.hasHex(77) ? 1.4 : 1)
    e.slow = Math.max(e.slow, dur)
  }

  applyFragile(e: Thing, sec: number, mul: number) {
    if (e.life <= 0 || e.leave > 0 || e.kind === 8) return
    const dur = sec * (this.hasHex(77) ? 1.4 : 1)
    if (e.fragile <= 0) e.fragileMul = 0
    e.fragile = Math.max(e.fragile, dur)
    e.fragileMul = Math.min(0.65, Math.max(e.fragileMul, mul))
  }

  onAirdropPickup() {
    this.sound('boom')
    this.onEffect('boom', this.player.x, this.player.y, 2)
    this.grid.around(this.player, 220, (e) => {
      if (e.life > 0 && e.leave <= 0 && e.kind !== 8) {
        this.hit(e, this.starterWeapon, 55, true)
        if (e.life > 0) this.knockback(e, aim(this.player, e), 68, true)
      }
    })
  }

  get linger() {
    return 1 + 0.15 * (this.passives[11] || 0) + (this.characterId === 4 ? 0.15 : 0)
  }

  get teaActive() {
    return this.characterId === 2 && this.stillTime > 0.7
  }

  get teaSpeed() {
    if (this.characterId !== 2) return 1
    if (this.teaActive) return 1.28
    const inside = this.hazards.some(h => h.kind === 'tea' && h.life > 0 && dist(this.player, h) <= h.r * h.r)
    return 1 + Math.max((this.teaCarry / 0.6) * 0.28, inside ? 0.14 : 0)
  }

  get diffCfg(): IDifficulty {
    return cityDifficulty[this.cityId][this.difficulty] ?? DIFFICULTIES[0]
  }

  get heatThreshold(): number {
    return Math.max(76, 100 - 3 * (this.save.mods[5] || 0))
  }

  private get bookCount() {
    let n = 0
    for (const unlocked of cityBook(this.save, this.cityId)) if (unlocked) n++
    return n
  }

  get bookDamageMul(): number {
    return 1 + bookFeedBonus(this.bookCount)
  }

  synergyCount(tag: SynergyId): number {
    let n = 0
    for (const w of this.menu.bonds[tag].weapons) if (this.weapons[w] > 0) n++
    return n
  }

  synergyLevel(tag: SynergyId): 0 | 2 | 3 {
    const c = this.synergyCount(tag)
    return c >= 3 ? 3 : c >= 2 ? 2 : 0
  }

  get comboTier(): 0 | 1 | 2 | 3 {
    return this.combo >= 100 ? 3 : this.combo >= 50 ? 2 : this.combo >= 25 ? 1 : 0
  }

  get dashMaxCd(): number {
    let cd = this.nightPerk === 'dash' ? 3 : 4
    if (this.passives[4] >= 3) cd *= 0.8
    if (this.hasHex(39)) cd *= 0.75 // 铁锅热得快
    if (this.hasHex(102)) cd *= 0.6 // 猛火颠锅大师
    const oil = this.passives[12] || 0
    if (oil > 0) cd *= 1 - 0.08 * oil
    return clampDashCd(cd, this.hasHex(102))
  }

  get weaponSlotMax(): number {
    return (this.characterId === 3 ? 2 : MAX_SLOTS) + (this.hasHex(98) ? 1 : 0)
  }

  heavyGunBonus(dish: number) {
    if (this.characterId !== 3) return 0
    let sum = 0
    for (let i = 0; i < WEAPON_COUNT; i++) {
      const lv = this.weapons[i]
      if (lv <= 1) continue
      sum += (lv - 1) * (i === dish ? 0.13 : 0.06)
      if (i === dish && lv === 6) sum += Math.min(4, this.weaponMastery[i] || 0) * 0.12
    }
    return sum
  }

  /** 动态取等级更高的搭档路线（同级保留先拿顺序），避免早期顺手拿 1 级调料把黄金配方锁死。 */
  private resolvePartnerRoute(i: number): number {
    const lv1 = this.passives[i] || 0
    const lv2 = this.passives[WEAPON_COUNT + i] || 0
    if (lv1 > lv2) return 1
    if (lv2 > lv1) return 2
    if (lv1 === 0) return 0
    return this.partner[i] || 1
  }

  goldenRoute(i: number) {
    return this.golden[i] ? this.resolvePartnerRoute(i) : 0
  }

  goldenText(i: number) {
    const route = this.resolvePartnerRoute(i)
    return route ? this.menu.perks[i][route - 1] : ''
  }

  isGoldenPartnerReady(i: number): boolean {
    return (this.passives[i] || 0) > 0 || (this.passives[WEAPON_COUNT + i] || 0) > 0
  }

  private syncGoldenRecipes(): number[] {
    const newlyLit: number[] = []
    for (let i = 0; i < WEAPON_COUNT; i++) {
      const resolved = this.resolvePartnerRoute(i)
      if (resolved) this.partner[i] = resolved
      const now = this.weapons[i] === 6 && resolved > 0
      if (now && !this.golden[i]) newlyLit.push(i)
      this.golden[i] = now
    }
    return newlyLit
  }

  garlicBurst(at: { x: number; y: number }, dish: number, power: number) {
    if (this.passives[11] < 3 || this.garlicCd > 0) return
    this.garlicCd = 0.5
    const lv = Math.min(6, Math.max(1, this.weapons[dish] || 1))
    const dmg = (18 + 6 * lv) * power
    this.grid.around(at, 82, e => {
      if (e.kind !== 8) this.hit(e, dish, dmg, true)
    })
  }

  splashBrush() {
    this.grid.around(this.player, 96, (e) => {
      if (e.life > 0 && e.leave <= 0 && e.kind !== 8) this.knockback(e, aim(this.player, e), 36, true)
    })
  }

  get grade(): 'S' | 'SS' | 'SSS' | 'A' | 'B' {
    if (this.result === '夜市销冠') {
      if (this.difficulty === 2) return 'SSS'
      if (this.difficulty === 1 || this.maxCombo >= 80 || this.perfectCount >= 3) return 'SS'
      return 'S'
    }
    if (this.fed >= 160) return 'A'
    return 'B'
  }

  tierOf(cid: number): HexTier {
    if (cid >= MASTERY_BASE && cid < MASTERY_BASE + WEAPON_COUNT) return 'prism'
    if (cid >= BRANCH_BASE && cid < BRANCH_BASE + WEAPON_COUNT * 2) return 'gold'
    if (cid >= ADV_SPICE_BASE && cid < ADV_SPICE_BASE + WEAPON_COUNT) return 'silver'
    if (cid < WEAPON_COUNT) return 'gold'
    if (cid < WEAPON_COUNT * 2) return 'silver'
    if (cid < WEAPON_COUNT * 3) return 'prism'
    if (cid === WEAPON_COUNT * 3) return 'silver'
    if (cid === WEAPON_COUNT * 3 + 1) return 'gold'
    if (cid === WEAPON_COUNT * 3 + 2) return 'prism'
    return HEX_AUGMENTS.find((h) => h.id === cid)?.tier ?? 'silver'
  }

  // 只收窄大喇叭对经验球的加成，局内调料和绝活始终按基础半径加算。
  private pickupRadius(base: number, perLevel: number) {
    const bonus = perLevel * (this.save.mods[2] || 0) + 18 * (this.passives[7] || 0) + (this.hasHex(27) ? 25 : 0)
    return base * (1 + bonus / 100) * (this.characterId === 4 ? 1.25 : 1)
  }

  get xpPickupRadius() {
    return this.pickupRadius(this.difficulty === 0 ? 72 : 62, XP_PICKUP_PER_LEVEL)
  }

  get need() {
    const lv = this.level - 1
    const late = lv > 10 ? (lv - 10) * (lv - 10) * 22 : 0
    return Math.round(48 + 34 * lv + 8.5 * lv * lv + late)
  }
  get range() {
    let base = 1 + 0.12 * (this.passives[1] || 0)
    if (this.hasHex(94)) base *= 1.15
    if (this.fever > 0 && this.hasHex(72)) base *= 1.2
    if (this.effects.has('buff_spice_pack')) base *= 1.2
    if (this.characterId === 2) base *= 1.18
    return base
  }

  inRunCoinBonus(): number {
    let bonus = this.vipCoinBonus
    if (this.fever > 0) bonus += 0.3
    if (this.characterId === 5) bonus += 0.25
    bonus += 0.1 * (this.passives[15] || 0)
    return capInRunCoinBonus(bonus)
  }

  scaleCoins(base: number): number {
    return Math.max(1, Math.round(base * this.diffCfg.coinMul * (1 + this.inRunCoinBonus())))
  }

  tryFreshSweetHeal(amount = 1): boolean {
    if (amount <= 0 || this.effects.freshSweetCd > 0) return false
    this.effects.freshSweetCd = FRESH_SWEET_HEAL_CD
    this.heal(amount)
    return true
  }

  shatterBullets(x: number, y: number, radius: number) {
    const r2 = radius * radius
    for (const b of this.enemyBullets) {
      if ((b.x - x) ** 2 + (b.y - y) ** 2 <= r2) b.life = 0
    }
  }

  private applyBlind(sec: number) {
    if (this.effects.has('buff_plum_juice')) return
    this.blindTimer = Math.max(this.blindTimer, sec)
  }
  get equippedWeapons() {
    return this.weapons.filter((lv) => lv > 0).length
  }
  get equippedPassives() {
    return this.passives.filter((lv) => lv > 0).length
  }
  get ace() {
    return this.getDamageReport()[0]?.name || this.menu.dishes[this.starterWeapon]
  }
  get totalDamage() {
    let sum = 0
    for (let i = 0; i < WEAPON_COUNT; i++) sum += Math.max(0, this.output[i] || 0)
    return Math.round(sum)
  }
  getDamageReport(): IDamageReportItem[] {
    const rows: { id: number; name: string; lv: number; isEvo: boolean; damage: number }[] = []
    let sum = 0
    for (let i = 0; i < WEAPON_COUNT; i++) {
      const dmg = Math.round(Math.max(0, this.output[i] || 0))
      const lv = this.weapons[i] || 0
      if (lv > 0 || dmg > 0) {
        sum += dmg
        rows.push({
          id: i,
          name: lv > 5 ? this.menu.packageNames[i] : this.menu.dishes[i],
          lv,
          isEvo: lv > 5,
          damage: dmg,
        })
      }
    }
    rows.sort((a, b) => b.damage - a.damage || a.id - b.id)
    return rows.map((r, idx) => ({
      ...r,
      share: sum > 0 ? Math.round((r.damage / sum) * 1000) / 10 : 0,
      isAce: idx === 0 && r.damage > 0,
    }))
  }
  get title() {
    if (this.result === '夜市销冠' && this.difficulty === 2) return '黑金夜市传奇'
    if (this.result === '夜市销冠' && this.difficulty === 1) return '黄金周销冠'
    if (this.result === '夜市销冠' && this.gotCat) return '猫猫守护神'
    if (this.perfectCount >= 5) return '极限颠勺影帝'
    const spicyOut = this.output[0] + this.output[this.cityId === 'wuhan' ? 3 : 2] + this.output[4] + this.output[6]
    const totalOut = this.output.reduce((a, b) => a + b, 0)
    if (spicyOut > totalOut * 0.6 && this.fed >= 20) return this.cityId === 'wuhan' ? '江城嗜辣王' : '川渝辣椒终结者'
    if (this.output[7] > totalOut * 0.45 && this.fed >= 20) return '非遗糖画传人'
    if (this.bursts >= 3) return '满街锅气王'
    if (this.gotCat) return '橘猫御用厨神'
    if (this.result === '夜市销冠') return '今夜夜市销冠'
    if (this.fed >= 120) return '深夜颠勺大师'
    return '夜市新锐摊主'
  }

  say(s: string) {
    this.notice = s
    this.messageTime = 2.6
  }
  rivalSay(s: string) {
    this.tauntBanner = s
    this.tauntTime = 4.2
  }

  popup(p: Point, s: string, color = '#ffdd68', kind = -1, force = false) {
    const items = this.texts.items
    if (!force && items.length >= (kind === -2 ? 26 : 38)) return
    if (items.length >= 40) {
      // 强制播报优先替换最早的普通数字，连续扣耐心也不能无限增长。
      const victim = items.find(t => t.damageTarget && t.kind === -2) ?? items[0]
      victim.life = 0
      this.texts.sweep()
    }
    const t = this.texts.add(kind, p.x, p.y, 0.78)
    t.label = s
    t.color = color
    return t
  }

  private damageText(e: Thing, dmg: number, crit: boolean) {
    const items = this.texts.items
    const kind = crit ? -3 : -2
    // 只合并同一食客、同一类型、首击后 90 毫秒内的数字，保留原始总量。
    for (let j = items.length - 1; j >= 0; j--) {
      const t = items[j]
      if (t.damageTarget !== e.id || t.kind !== kind || t.life < 0.69) continue
      t.power += dmg
      t.label = String(Math.round(t.power)) + (crit ? '!' : '')
      return
    }
    if (items.length >= (crit ? 32 : 26)) return
    const x = e.x + (crit ? 10 : -10) + (e.id % 5 - 2) * 2
    const t = this.popup({ x, y: e.y - e.r * 0.5 - (crit ? 15 : 0) },
      String(Math.round(dmg)) + (crit ? '!' : ''), crit ? '#ffe066' : '#ffffff', kind)
    if (t) {
      t.damageTarget = e.id
      t.power = dmg
    }
  }

  heal(amount: number) {
    if (amount <= 0) return
    const before = this.hp
    this.hp = Math.min(this.max, this.hp + amount)
    const overflow = amount - (this.hp - before)
    if (overflow > 0 && this.synergyLevel('fresh') >= 3) {
      this.shield = Math.min(MAX_SHIELD, this.shield + overflow)
    }
  }

  /** 2.0 主动技：颠勺滑步（Wok Dash） */
  dashTarget(ix: number, iy: number) {
    const a = ix !== 0 || iy !== 0 ? Math.atan2(iy, ix) : this.facing
    const base = this.characterId === 3 ? 250 : this.characterId === 2 ? 110 : this.characterId === 5 ? 130 : 150
    const reach = this.save.mods[1] >= 4 ? base * 1.1 : base
    return {
      x: Math.max(-ARENA_HALF_W, Math.min(ARENA_HALF_W, this.player.x + Math.cos(a) * reach)),
      y: Math.max(ARENA_MIN_Y, Math.min(ARENA_MAX_Y, this.player.y + Math.sin(a) * reach)),
      a,
    }
  }

  addHazard(kind: Hazard['kind'], x: number, y: number, r: number, life: number, tick: number, power?: number) {
    const h = this.freeHazards.pop()
    if (!h) {
      this.hazards.push({ kind, x, y, r, life, tick, power })
      return
    }
    h.kind = kind
    h.x = x
    h.y = y
    h.r = r
    h.life = life
    h.tick = tick
    h.power = power
    this.hazards.push(h)
  }

  private fireBullet(e: Point, angle: number, speed: number, r: number, life: number, dmg: number, kind: IEnemyBullet['kind']) {
    const vx = Math.cos(angle) * speed
    const vy = Math.sin(angle) * speed
    const b = this.freeBullets.pop()
    if (!b) {
      this.enemyBullets.push({ x: e.x, y: e.y, vx, vy, r, life, dmg, kind })
      return
    }
    b.x = e.x
    b.y = e.y
    b.vx = vx
    b.vy = vy
    b.r = r
    b.life = life
    b.dmg = dmg
    b.kind = kind
    this.enemyBullets.push(b)
  }

  dash(ix = 0, iy = 0): boolean {
    if (this.result || this.choices.length || this.dashCd > 0) return false
    const { x: nx, y: ny, a } = this.dashTarget(ix, iy)
    this.facing = a
    this.dashCd = this.dashMaxCd
    this.dashInvuln = Math.max(this.dashInvuln, this.characterId === 3 ? 0.34 : 0.25)
    this.dashTrail = 0.26
    this.dashStart = { x: this.player.x, y: this.player.y }
    if ((this.passives[12] || 0) >= 3) this.dashHaste = 2
    if (this.hasHex(82)) {
      this.dashFury = 3
      this.addHazard('chili', (this.player.x + nx) / 2, (this.player.y + ny) / 2, 56, 1.5, 0)
    }
    const perfectPad = 1 + 0.14 * (this.passives[12] || 0) + (this.hasHex(81) ? 0.15 : 0)

    if (this.goldenRoute(4) === 2) this.flipTime = 2
    let crossed = 0
    let perfect = false
    for (const e of this.guests.items) {
      if (e.life <= 0 || e.leave > 0) continue
      if (this.characterId === 0 && e.kind !== 8 && crossed < 3 &&
        pointSegDistSq(e.x, e.y, this.dashStart.x, this.dashStart.y, nx, ny) <= (e.r + 24) ** 2) crossed++
      const isDanger =
        (e.kind === 4 && e.wait <= 0) ||
        (e.kind === 7 && e.dash > 0) ||
        e.kind === 8
      if (!isDanger) continue
      if (pointSegDistSq(e.x, e.y, this.dashStart.x, this.dashStart.y, nx, ny) <= (e.r + 75 * perfectPad) ** 2) {
        perfect = true
        break
      }
    }
    if (!perfect) {
      for (const b of this.enemyBullets) {
        if (pointSegDistSq(b.x, b.y, this.dashStart.x, this.dashStart.y, nx, ny) <= (b.r + 65 * perfectPad) ** 2) {
          perfect = true
          b.life = 0
          break
        }
      }
    }

    // 2. 起跳点释放「颠勺锅气浪」（同时震碎周围敌方弹幕，防止被弹幕封死）
    const waveR = 130 * (this.hasHex(39) ? 1.3 : 1) * (this.hasHex(102) ? 1.2 : 1)
    this.sound('dash')
    this.onEffect('dash', this.player.x, this.player.y)
    const wave = this.shots.add(8, this.player.x, this.player.y, 0.28)
    wave.r = waveR
    for (const b of this.enemyBullets) {
      if (dist(b, this.dashStart) <= (waveR + 24) ** 2) b.life = 0
    }
    this.grid.around(this.player, waveR, (e) => {
      if (e.life <= 0) return
      this.hit(e, this.starterWeapon, 60)
      if (e.life > 0) this.knockback(e, aim(this.dashStart, e), 80, true)
    })

    // 3. 瞬间突进到落点
    this.player.x = nx
    this.player.y = ny
    if (this.characterId === 1) {
      for (let step = 1; step <= 3; step++) {
        const t = step / 3
        this.addHazard('chili', this.dashStart.x + (nx - this.dashStart.x) * t, this.dashStart.y + (ny - this.dashStart.y) * t, 64, 3, 0)
      }
    } else if (this.characterId === 2) {
      this.stillTime = 0
      this.stillShieldCd = 1.5
      this.addHazard('tea', nx, ny, 110, 3, 0)
    } else if (this.characterId === 3) {
      const mid = { x: (this.dashStart.x + nx) / 2, y: (this.dashStart.y + ny) / 2 }
      this.grid.around(mid, 86, (e) => {
        if (e.life > 0 && e.leave <= 0 && e.kind !== 8) this.knockback(e, a, 58, true)
      })
      const nearWall = Math.abs(nx) > ARENA_HALF_W - 48 || ny > ARENA_MAX_Y - 48 || ny < ARENA_MIN_Y + 48
      if (nearWall) {
        this.grid.around(this.player, 120, (e) => {
          if (e.life > 0 && e.kind !== 8) this.hit(e, this.starterWeapon, 86)
        })
      }
    } else if (this.characterId === 4) {
      for (let s = 0; s < 2; s++) {
        const beast = this.shots.add(7, nx, ny, 5.5 * this.linger)
        beast.mark = 1
        beast.angle = a + (s === 0 ? -0.6 : 0.6)
        beast.r = 22
        beast.hp = 99
      }
    } else if (this.characterId === 5) {
      this.magnet = Math.max(this.magnet, 1.5)
      this.bellTimer = 2.4
      this.bellBank = 0
      this.bellFedCount = 0
      this.shatterBullets(nx, ny, 155)
      // 首领战期间每次摇铃（3.8 秒内置冷却）在附近刷出 1 枚限时「招财能量点」（不掉金币，让橘猫在决战仍可捡取回耐并爆破）
      if (this.boss && this.boss.life > 0 && this.bellOrbCd <= 0 && !this.loot.items.some((q) => q.life > 0 && q.kind === LOOT_BUFF && q.label === 'cat_bell')) {
        this.bellOrbCd = 3.8
        const ba = a + (rand(1) < 0.5 ? 0.9 : -0.9)
        const bx = Math.max(-ARENA_HALF_W + 70, Math.min(ARENA_HALF_W - 70, nx + Math.cos(ba) * 125))
        const by = Math.max(ARENA_MIN_Y + 60, Math.min(ARENA_MAX_Y - 70, ny + Math.sin(ba) * 125))
        const orb = this.loot.add(LOOT_BUFF, bx, by, 7)
        orb.label = 'cat_bell'
        orb.source = 'cat_bell'
        orb.magnetic = false
        orb.next = 6
        orb.r = 18
        orb.wait = 0.2
      }
    }

    // 猛火颠锅大师（102）：颠勺缩减全菜剩余冷却 35% 并立刻齐射一轮主力菜
    if (this.hasHex(102)) {
      for (let wi = 0; wi < WEAPON_COUNT; wi++) this.cool[wi] *= 0.65
      fireBonusWeaponVolley(this, this.player, 1.0)
    }

    if (!perfect && crossed >= 3) {
      this.perfectBuff = Math.max(this.perfectBuff, 1.5)
      this.onEffect('crit', nx, ny, this.starterWeapon)
    }
    if (perfect) {
      this.perfectCount++
      this.onMoment?.('perfect')
      if (this.save.mods[1] >= 8) this.loot.add(0, nx, ny).power = 1
      this.dashCd = Math.max(DASH_PERFECT_CD_MIN, this.dashCd * 0.5)
      if (this.hasHex(81)) this.heal(6)
      if (this.characterId === 0) {
        this.perfectBuff = 3
        for (let wi = 0; wi < WEAPON_COUNT; wi++) this.cool[wi] *= 0.5
      }
      this.hitstop = Math.max(this.hitstop, 0.05)
      this.addHeat(18)
      this.sound('crit')
      this.onEffect('evo', nx, ny)
      this.popup({ x: nx, y: ny - 28 }, '漂亮！完美颠勺！', '#ffe066', -3)
    }
    return true
  }

  /** 精英、Boss、辣油桶不吃「喷火乱窜」，避免被辣得离开自己的走位。 */
  ignitePanic(e: Thing, seconds: number, scatter = false) {
    if (e.life <= 0 || e.leave > 0) return
    if (e.kind === 5 || e.kind === 7 || e.kind === 8) return
    e.fire = Math.max(e.fire, seconds)
    if (!scatter) return
    e.angle = rand(TAU)
    e.hits.clear()
  }

  /**
   * 分级击退与递减抗性（参考主流幸存者/动作游戏防无限连推规则）：
   * - Boss(7) 与辣油桶(8)：完全霸体免疫击退；
   * - 冲锋中骑手(4, wait<=0)：冲锋期间霸体；
   * - 精英大胃王(5) 与评审团(mark>=2)：免疫轻击退，仅受重击退 0.3x 微推并进入 1.1s 霸体，不打断行走；
   * - 普通食客：受击退后进入短冷却，连续 3 次递减（100% -> 65% -> 35% -> 短暂霸体防无限风筝）。
   */
  knockback(e: Thing, angle: number, distPx: number, heavy = false) {
    if (e.life <= 0 || e.leave > 0 || distPx <= 0) return
    if (e.kind === 7 || e.kind === 8) return
    if (e.kind === 4 && e.wait <= 0) return

    const isHeavyTarget = e.kind === 5 || e.mark >= 2
    if (isHeavyTarget) {
      if (!heavy || e.kbCd > 0) return
      const heavyDist = Math.min(28, distPx * 0.3)
      const v0 = heavyDist * 8.5
      e.kbx = Math.cos(angle) * v0
      e.kby = Math.sin(angle) * v0
      e.kbCd = 1.1
      e.squish = Math.max(e.squish, 0.16)
      return
    }

    if (e.kbCd > 0 && !heavy) return
    if (e.kbResist >= 3) {
      // 满 3 层递减后进入短暂霸体，防止高频多弹道永久推走；重击退仅允许微弱打断
      if (!heavy || e.kbCd > 0) return
    }
    const drScale = e.kbResist === 0 ? 1 : e.kbResist === 1 ? 0.65 : e.kbResist === 2 ? 0.35 : 0.25
    const clampedDist = Math.min(85, Math.max(0, distPx)) * drScale
    const v0 = clampedDist * 8.5
    let nx = (heavy ? e.kbx * 0.35 : e.kbx * 0.2) + Math.cos(angle) * v0
    let ny = (heavy ? e.kby * 0.35 : e.kby * 0.2) + Math.sin(angle) * v0
    const spd = Math.hypot(nx, ny)
    const cap = e.kbCap > 460 ? e.kbCap : 460
    if (spd > cap) {
      nx = (nx / spd) * cap
      ny = (ny / spd) * cap
    }
    e.kbx = nx
    e.kby = ny
    e.kbResist = Math.min(3, e.kbResist + 1)
    e.kbResistTimer = e.kbResist >= 3 ? 1.6 : 2.4
    e.kbCd = e.kbResist >= 3 ? 1.2 : heavy ? 0.24 : 0.48
    e.squish = Math.max(e.squish, 0.22)
    if (this.passives[6] >= 3 && heavy) e.kbCrash = true
  }

  private addHeat(amount: number) {
    if (this.fever > 0) return
    const comboHeatMul = this.comboTier === 3 ? 1.35 : this.comboTier === 2 ? 1.2 : this.comboTier === 1 ? 1.1 : 1
    const starterHeatMul = this.starterWeapon === 0 ? 1.1 : 1
    let spicyDishes = this.spicyReaction > 0 ? 1 : 0
    if (this.characterId === 1) {
      for (let i = 0; i < WEAPON_COUNT; i++) if (this.weapons[i] > 0 && this.menu.tastes[i] === 'spicy') spicyDishes++
    }
    const chefHeat = this.characterId === 1 ? 1 + 0.12 * Math.min(3, spicyDishes) : 1
    const gain =
      amount *
      comboHeatMul *
      starterHeatMul *
      chefHeat *
      (1 + 0.2 * this.passives[6] + (this.hasHex(30) ? 0.35 : 0)) *
      (this.hasHex(38) ? 2 : 1)
    this.heat += gain
    if (this.heat >= this.heatThreshold) this.ignite()
  }

  hasSpiceOfTaste(taste: string): boolean {
    for (let i = 0; i < WEAPON_COUNT; i++) {
      if (this.menu.tastes[i] !== taste) continue
      if ((this.passives[i] || 0) > 0 || (this.passives[WEAPON_COUNT + i] || 0) > 0) return true
    }
    return false
  }

  private evoReady(i: number): boolean {
    const reqLv = this.hasHex(100) ? 4 : MAX_WEAPON_LV
    const cur = this.weapons[i] || 0
    if (cur < reqLv || cur >= 6) return false
    const taste = this.menu.tastes[i]
    if (this.hasSpiceOfTaste(taste)) return true
    if (taste === 'stinky') return this.synergyLevel('spicy') >= 2
    if (taste === 'sweet') return this.synergyLevel('street') >= 2
    if (taste === 'spicy' || taste === 'fresh') return this.synergyLevel(taste) >= 2
    return false
  }

  hexContext(exclude: number[] = []): HexOfferContext {
    const tags = new Set<string>()
    const tastes = new Set<string>()
    for (const tag of ['spicy', 'fresh', 'street'] as SynergyId[]) {
      if (this.synergyCount(tag) > 0) tags.add(tag)
    }
    for (let i = 0; i < WEAPON_COUNT; i++) if (this.weapons[i] > 0) tastes.add(this.menu.tastes[i])
    return {
      exclude,
      owned: this.hexes,
      tags,
      tastes,
      weapons: this.weapons,
      passives: this.passives,
      characterId: this.characterId,
      alchemy: this.hasHex(103),
      canSlow: this.synergyLevel('fresh') >= 2 || this.hasBranch(1, 1) || this.weapons[1] === 6 ||
        this.hasBranch(2, 1) || this.hasBranch(5, 1) || this.weapons[4] === 6 || this.weapons[7] > 0 ||
        this.characterId === 2 || (this.hasHex(71) && [1, 2, 6, 7].some(i => this.weapons[i] > 0)),
      canCrit: this.passives[3] > 0 || this.hasHex(31) || this.hasHex(96) || this.starterWeapon === 3 ||
        this.hasBranch(1, 2) || this.hasBranch(7, 2) || this.comboTier >= 2 || this.effects.has('buff_spice_pack'),
      mechOpen: mechanismHexesOpen(this.save, this.reactions),
      gambleOpen: gambleHexesOpen(this.save),
      seenInRun: this.seenHexes,
      lastPrisms: this.save.lastPrisms || [],
    }
  }

  private buildHexOffer(tier: HexTier, exclude: number[]): number[] {
    const res = assembleHexOffer(this.hexContext(exclude), tier, (n) => Math.floor(rand(n)))
    for (const id of res) this.seenHexes.add(id)
    return res
  }

  private banned(id: number): boolean {
    return (this.save.bans || []).includes(id)
  }

  private rollChoices(exclude: number[] = []) {
    const wSlots = this.equippedWeapons
    const pSlots = this.equippedPassives
    const out: number[] = []
    this.hexRound = false

    // 0. 「多加一口灶」赠送的免费添菜轮：优先展示新主菜供玩家自由挑选，不塞随机废菜
    if (this.freeDishRound) {
      const freeNewDishes: number[] = []
      for (let i = 0; i < WEAPON_COUNT; i++) {
        if (this.weapons[i] === 0 && isWeaponUnlocked(this.save, i) && !this.banned(i) && !exclude.includes(i)) {
          freeNewDishes.push(i)
        }
      }
      while (out.length < 3 && freeNewDishes.length) {
        out.push(freeNewDishes.splice(Math.floor(rand(freeNewDishes.length)), 1)[0])
      }
    }

    // 1. 必出已满足条件的招牌套餐。同味调料，或对应羁绊 ≥ 2，即可进化。
    for (let i = 0; i < WEAPON_COUNT; i++) {
      if (this.evoReady(i) && !out.includes(i + WEAPON_COUNT * 2)) out.push(i + WEAPON_COUNT * 2)
    }

    // 进化优先；顺延的专场保留原等级概率，下一次升级必出，宝箱和换牌不占用。
    if (!this.chest && this.pendingHexLevel && (!out.length || this.pendingHexLevel < this.level)) {
      const targetTier = rollHexTier(this.pendingHexLevel, rand(1))
      const hexOut = this.buildHexOffer(targetTier, exclude)
      if (hexOut.length === 3) {
        this.hexRound = true
        this.hexTier = targetTier
        this.hexPromoted = false
        return hexOut
      }
    }

    // Lv.3 秘方跟在海克斯专场之后；拥有「秘方全开」(99) 时双分支自动共存，不再占用升级窗口。
    if (!this.hasHex(99)) {
      for (let i = 0; i < WEAPON_COUNT; i++) {
        if (this.weapons[i] === 2 && !this.weaponBranch[i]) {
          out.push(BRANCH_BASE + i * 2, BRANCH_BASE + i * 2 + 1)
          break
        }
      }
    }

    // 3. 普通升级与精英宝箱：智能构筑保底（方案 A：仅从未锁定主菜池中抽新菜，防止刷出未解锁武器）
    const priority: number[] = []
    const normal: number[] = []
    const maxNormalLv = this.hasHex(100) ? 4 : MAX_WEAPON_LV
    for (let i = 0; i < WEAPON_COUNT; i++) {
      const unlocked = isWeaponUnlocked(this.save, i)
      const pendingBranch = !this.hasHex(99) && this.weapons[i] === 2 && !this.weaponBranch[i]
      if (!this.banned(i)) {
        if (this.weapons[i] > 0 && this.weapons[i] < maxNormalLv && !pendingBranch && !this.evoReady(i)) priority.push(i)
        else if (this.weapons[i] === 0 && unlocked && wSlots < this.weaponSlotMax) normal.push(i)
        else if (this.characterId === 3 && this.weapons[i] === 6 && (this.weaponMastery[i] || 0) < 4) priority.push(MASTERY_BASE + i)
      }

      const classicId = i + WEAPON_COUNT
      const isPartner = this.weapons[i] > 0
      if (!this.banned(classicId)) {
        if ((this.passives[i] || 0) > 0 && (this.passives[i] || 0) < 3) priority.push(classicId)
        else if ((this.passives[i] || 0) === 0 && unlocked && pSlots < MAX_SLOTS) (isPartner ? priority : normal).push(classicId)
      }

      const adv = this.passives[WEAPON_COUNT + i] || 0
      const advId = ADV_SPICE_BASE + i
      const advOpen = isAdvancedSpiceUnlocked(this.save, i, this.buffPicked, this.reactions)
      if (!this.banned(advId) && advOpen) {
        if (adv > 0 && adv < 3) normal.push(advId)
        else if (adv === 0 && pSlots < MAX_SLOTS) normal.push(advId)
      }
    }

    // 精英宝箱附带 1 张海克斯（85% 黄金 / 15% 棱彩，保持棱彩的稀缺惊喜感）
    if (this.chest && !this.freeDishRound && out.length < 3) {
      const chestTier: HexTier = this.openingTier ?? (rand(1) < 0.15 ? 'prism' : 'gold')
      const id = chestHex(this.hexContext(exclude), chestTier, n => Math.floor(rand(n)))
      if (id !== undefined) {
        this.seenHexes.add(id)
        out.push(id)
      }
    }

    // 前三次普通升级优先给起手主菜，保留绝活、秘方、进化与换牌排除规则。
    if (!this.chest && this.level <= 6 && out.length < 3 && !out.includes(BRANCH_BASE + this.starterWeapon * 2)) {
      const starter = [this.starterWeapon, WEAPON_COUNT + this.starterWeapon].find(
        id => priority.includes(id) && !exclude.includes(id) && !out.includes(id)
      )
      if (starter !== undefined) out.push(starter)
    }
    // 已经进化且仍只有一道主菜时，优先提供可搭配的新菜。
    if (!this.chest && wSlots === 1 && this.weapons[this.starterWeapon] === 6 && out.length < 3) {
      const dishes = normal.filter(id => id < WEAPON_COUNT && !exclude.includes(id))
      if (dishes.length) out.push(dishes.splice(Math.floor(rand(dishes.length)), 1)[0])
      // 近身起手也能尽快补到远程。保留一个位置给仍想专精单菜的玩家。
      if (this.difficulty === 0 && this.characterId !== 3 && out.length === 1 && dishes.length) {
        const far = dishes.filter(i => i === 0 || i === 3 || i === 4 || i === 5)
        const options = far.length ? far : dishes
        out.push(options[Math.floor(rand(options.length))])
      }
    }
    const chef = CHARACTERS[this.characterId]
    const pool = [...priority, ...normal].filter(id => !exclude.includes(id) && !out.includes(id))
    const heldTastes = new Set<TasteId>()
    for (let i = 0; i < WEAPON_COUNT; i++) if (this.weapons[i]) heldTastes.add(this.menu.tastes[i])
    const upgrades: number[] = [], fits: number[] = [], pivots: number[] = []
    const ready: number[] = []
    const weighted: number[] = []
    for (const id of pool) {
      const mastery = id >= MASTERY_BASE
      const dish = id < WEAPON_COUNT
      const slot = id >= ADV_SPICE_BASE ? id - ADV_SPICE_BASE + WEAPON_COUNT : id - WEAPON_COUNT
      const idx = mastery ? id - MASTERY_BASE : dish ? id : slot % WEAPON_COUNT
      const held = mastery || (dish ? this.weapons[idx] > 0 : this.passives[slot] > 0)
      const partner = !dish && !mastery && this.weapons[idx] > 0 && !this.partner[idx]
      // 主菜满级却还缺进化条件时，至少给一条直达路线，避免连续发无关新菜。
      if (partner && this.weapons[idx] === maxNormalLv && !this.evoReady(idx)) ready.push(id)
      const preferred = dish ? chef.preferredDishes.includes(idx) : !mastery && chef.preferredSpices.includes(slot)
      const same = heldTastes.has(this.menu.tastes[idx])
      const weight = 1 + Number(held) + Number(same) + 2 * Number(partner) + 2 * Number(preferred)
      for (let k = 0; k < weight; k++) {
        weighted.push(id)
        if (held) upgrades.push(id)
        else if (partner || preferred || same) fits.push(id)
        if (!held && !partner && !same) pivots.push(id)
      }
    }
    const take = (choices: number[]) => {
      if (out.length >= 3) return
      const free = choices.filter(id => !out.includes(id))
      if (free.length) out.push(free[Math.floor(rand(free.length))])
    }
    if (!this.chest && !out.some(id => (id >= 16 && id < 24) || (id >= BRANCH_BASE && id < ADV_SPICE_BASE))) {
      take(ready)
      if (this.difficulty === 0 && !out.includes(this.starterWeapon)) take(upgrades.filter(id => id < WEAPON_COUNT))
      if (!out.includes(this.starterWeapon)) take(upgrades)
      if (!ready.length) take(fits)
      if (out.length === 2 && this.difficulty > 0) take(pivots)
      // 普通优先让第二道菜也能尽早成型，更高难度保留转向机会。
      if (this.difficulty === 0) take(upgrades.filter(id => id < WEAPON_COUNT))
    }
    while (out.length < 3 && weighted.some(id => !out.includes(id))) take(weighted)
    // 换牌后剩余候选不足时才回填，不能产生重复的选项。
    for (const id of [...priority, ...normal]) if (out.length < 3 && !out.includes(id)) out.push(id)
    for (let i = WEAPON_COUNT * 3; out.length < 3; i++) out.push(i)
    out.length = 3
    return out
  }

  private playRevealSound() {
    const tiers = this.choices.map((c) => this.tierOf(c))
    if (tiers.includes('prism')) this.sound('hex_reveal_prism')
    else if (tiers.includes('gold')) this.sound('hex_reveal_gold')
    else this.sound('hex_reveal_silver')
  }

  offer() {
    if (this.result || this.choices.length || (!this.boxes && !this.freeDishBoxes && this.xp < this.need)) return
    this.freeDishRound = this.freeDishBoxes > 0
    this.chest = this.freeDishRound || this.boxes > 0
    if (this.freeDishRound) this.freeDishBoxes--
    else if (this.boxes > 0) {
      this.boxes--
      if (this.giftIndex >= this.giftCount) {
        // 复用原有品阶抽签，在各档内等比例分配连开概率，单盖不多消耗一次随机数。
        const roll = rand(1)
        this.openingTier = roll < 0.15 ? 'prism' : 'gold'
        const fraction = roll < 0.15 ? roll / 0.15 : (roll - 0.15) / 0.85
        this.giftCount = fraction < 0.82 ? 1 : fraction < 0.97 ? 2 : 3
        this.boxes += this.giftCount - 1
        this.giftIndex = 0
        this.giftSerial++
        if (this.giftCount === 3) this.heal(25)
      }
      this.giftIndex++
    } else {
      this.xp -= this.need
      this.level++
      if (HEX_ROUND_LEVELS.some(lv => lv === this.level)) this.pendingHexLevel = this.level
      if (this.passives[7] > 0) this.heal(8 * this.passives[7])
      if (this.hasHex(95)) this.heal(8)
      this.levelFlash = 0.48
      this.sound('level_up')
    }
    this.choices = this.rollChoices()
    this.openingTier = undefined
    this.playRevealSound()
  }

  private unlockWeapon(w: number) {
    if (isWeaponUnlocked(this.save, w)) return
    this.save.unlocked[w] = true
    this.newlyUnlocked.push(w)
    this.persist()
    this.sound('hex_reveal_gold')
    this.onEffect('evo', this.player.x, this.player.y)
    this.say(`解锁新主菜：${this.menu.dishes[w]}！（已加入卡池）`)
  }

  checkWeaponUnlocks() {
    if (this.endlessRound) return
    if (this.bursts >= 2) this.unlockWeapon(2) // 牛油火锅汤勺
    if (this.maxCombo >= 30) this.unlockWeapon(3) // 手打牛肉丸
    if (this.elitesFed >= 1) this.unlockWeapon(5) // 长嘴壶工夫茶
    if (this.save.totalFed + this.fed >= 200) this.unlockWeapon(6) // 臭豆腐螺蛳粉
    if (this.save.book.some(Boolean) || this.save.wuhanBook.some(Boolean) || this.save.chengduBook.some(Boolean)) this.unlockWeapon(7) // 糖画转盘
  }

  grantAdReroll(): boolean {
    if (this.nightEvent || !this.choices.length || this.adRerollsLeft <= 0) return false
    this.adRerollsLeft--
    this.rerolls++
    return this.reroll()
  }

  revive(): boolean {
    if (!this.pendingRevive || this.revivesLeft <= 0) return false
    this.pendingRevive = false
    this.revivesLeft--
    this.revived = true
    this.hp = this.max
    this.dashInvuln = 3.0
    this.hurt = 0.5
    this.face = undefined
    this.faceAt = this.clock + 3
    this.cameraShot = undefined
    while (this.enemyBullets.length) this.freeBullets.push(this.enemyBullets.pop()!)
    this.evoFlash = 0.4
    this.sound('fever')
    this.onEffect('evo', this.player.x, this.player.y)
    // 强力震飞周围 260px 内普通食客，给足安全空间（Boss 霸体免疫，玩家已有 3 秒无敌护体）
    this.grid.around(this.player, 260, (e) => {
      if (e.life > 0 && e.kind !== 8) {
        this.knockback(e, aim(this.player, e), 85, true)
      }
    })
    this.say('耐心回满！3 秒无敌护体！')
    return true
  }

  declineRevive() {
    if (!this.pendingRevive) return
    this.pendingRevive = false
    this.finish('忙不过来')
  }

  grantBriefGrace(sec = 0.4) {
    this.dashInvuln = Math.max(this.dashInvuln, sec)
  }

  private commitRunCounters() {
    if (this.countersCommitted) return
    this.countersCommitted = true
    settleMarket(this)
    this.save.buffPicked = (this.save.buffPicked || 0) + this.buffPicked
    this.save.tasteReactions = (this.save.tasteReactions || 0) + this.reactions
    this.buffPicked = 0
    this.reactions = 0
  }

  private writeHook() {
    const now = unlockKeys(this.save)
    const fresh = now.filter((key) => !this.unlockSnap.has(key))
    this.hookLine = nextRunHook(this.save, fresh)
    this.unlockSnap = new Set(now)
  }

  bankRunProgress(): number {
    if (this.endlessRound || this.result) return 0
    const hadUnlockProgress = this.buffPicked > 0 || this.reactions > 0
    this.commitRunCounters()
    const earned = this.coins
    if (this.coins > (this.save.bestCoins || 0)) this.save.bestCoins = this.coins
    syncCharacterUnlocks(this.save)
    const banked = earned > 0 || this.fed > 0 || this.bursts > 0
    if (banked) {
      this.save.coins += earned
      this.save.totalFed += this.fed
      this.save.totalBursts += this.bursts
      this.coins = 0
      this.fed = 0
      this.bursts = 0
    }
    if (this.seasonBonus || banked || hadUnlockProgress || this.perfectCount || this.riderHits || this.cameraHits) this.persist()
    return earned
  }

  claimDoubleCoins(): boolean {
    if (!this.result || this.doubleClaimed || this.coins <= 0) return false
    this.doubleClaimed = true
    const bonus = this.coins
    this.coins += bonus
    this.save.coins += bonus
    this.persist()
    this.sound('pickup_chest')
    return true
  }

  reroll() {
    if (this.nightEvent || !this.choices.length) return false
    if (this.rerolls > 0) this.rerolls--
    else {
      refreshDay(this.save)
      if (!this.save.market.tickets) return false
      this.save.market.tickets--
      this.persist()
    }
    this.hexPromotedThisReroll = false
    if (this.hexRound) {
      const promoted = promoteHexTier(this.hexTier, rand(1), this.hexPromoted)
      if (promoted !== this.hexTier) {
        this.hexTier = promoted
        this.hexPromoted = true
        this.hexPromotedThisReroll = true
      }
      const offer = this.buildHexOffer(this.hexTier, this.choices)
      if (offer.length === 3) {
        this.choices = offer
        this.sound(this.hexPromotedThisReroll ? 'hex_reveal_prism' : 'hex_reroll')
        return true
      }
    }
    this.hexRound = false
    this.choices = this.rollChoices(this.choices)
    this.sound('hex_reroll')
    return true
  }

  choose(i: number) {
    if (!this.choices.includes(i) || this.result) return
    if (this.nightEvent) return this.resolveEvent(i)
    if (this.hexRound) this.pendingHexLevel = 0
    const tier = this.tierOf(i)
    if (tier === 'prism' && (i < 16 || i >= 24)) this.onMoment?.('prism')
    this.sound(tier === 'prism' ? 'hex_select_prism' : tier === 'gold' ? 'hex_select_gold' : 'hex_select_silver')
    if (i >= MASTERY_BASE && i < MASTERY_BASE + WEAPON_COUNT) {
      const idx = i - MASTERY_BASE
      this.weaponMastery[idx] = (this.weaponMastery[idx] || 0) + 1
      this.onEffect('evo', this.player.x, this.player.y, idx)
      this.say(`大师突破 · ${this.menu.packageNames[idx]} +15%！`)
    } else if (i >= BRANCH_BASE && i < BRANCH_BASE + WEAPON_COUNT * 2) {
      const local = i - BRANCH_BASE
      const w = Math.floor(local / 2)
      this.weaponBranch[w] = (local % 2) + 1
      if ((this.weapons[w] || 0) < 3) this.weapons[w] = 3
    } else if (i >= ADV_SPICE_BASE && i < ADV_SPICE_BASE + WEAPON_COUNT) {
      const slot = WEAPON_COUNT + (i - ADV_SPICE_BASE)
      this.passives[slot] = (this.passives[slot] || 0) + 1
      if (i === ADV_SPICE_BASE + 1) {
        this.max += 14
        this.hp += 14
      }
      const lit = this.syncGoldenRecipes()
      if (lit.length) this.say(`亮起黄金配方：${this.menu.packageNames[lit[0]]}！`)
    } else if (i < WEAPON_COUNT) {
      const gains = this.newBonds(i)
      // 「多加一口灶」赠送的新菜直接从 Lv.2 起步，不再拖慢全队进化节奏
      this.weapons[i] = this.freeDishRound && this.weapons[i] === 0 ? 2 : this.weapons[i] + 1
      for (const { tag, level } of gains) {
        const group = this.menu.bonds[tag]
        const effect = (level === 2 ? group.desc2 : group.desc3).split('：')[0]
        this.bonds.push({ label: `${group.name} ${level}件 · ${effect}`, dishes: group.weapons.filter(w => this.weapons[w]) })
      }
      if (gains.length) {
        this.bondTime = 1.6
        this.sound('firework')
      }
    } else if (i < WEAPON_COUNT * 2) {
      this.passives[i - WEAPON_COUNT]++
      const lit = this.syncGoldenRecipes()
      if (lit.length) this.say(`亮起黄金配方：${this.menu.packageNames[lit[0]]}！`)
    } else if (i < WEAPON_COUNT * 3) {
      const idx = i - WEAPON_COUNT * 2
      this.weapons[idx] = 6
      this.onMoment?.('evolution')
      if (this.save.mods[0] >= 8) {
        this.heal(15)
        for (const e of this.guests.items) {
          if (e.life > 0 && !e.leave && e.kind !== 8 && dist(e, this.player) <= 175 ** 2)
            this.knockback(e, aim(this.player, e), 58, true)
        }
      }
      this.syncGoldenRecipes()
      cityBook(this.save, this.cityId)[idx] = true
      this.checkWeaponUnlocks()
      this.persist()
      this.evoFlash = 0.45
      this.evolutionDish = idx
      this.evolutionTime = 0.74
      this.levelFlash = 0
      this.sound('evolve')
      this.pulse(2.1)
      this.onEffect('evo', this.player.x, this.player.y)
      this.say((this.golden[idx] ? '黄金配方 · 招牌套餐：' : '招牌套餐：') + this.menu.packageNames[idx] + '！')
    } else if (i === WEAPON_COUNT * 3) this.heal(35)
    else if (i === WEAPON_COUNT * 3 + 1) this.coins += 20
    else if (i === WEAPON_COUNT * 3 + 2) this.ignite()
    else {
      const h = HEX_AUGMENTS.findIndex((x) => x.id === i)
      if (h >= 0) {
        this.hexes[h] = true
        if (i === 29) {
          this.max += 25
          this.heal(40)
        } else if (i === 40) {
          this.max = Math.max(40, Math.round(this.max * 0.8))
          this.hp = Math.min(this.hp, this.max)
        } else if (i === 98) {
          this.freeDishBoxes++
        } else if (i === 101) {
          this.clonePos.x = this.player.x - 48
          this.clonePos.y = this.player.y + 12
          this.cloneCd = 0.6
        } else if (i === 104) {
          this.airdropCd = 4
        }
        this.onEffect(tier === 'prism' ? 'evo' : 'crit', this.player.x, this.player.y)
        this.say(`获得强化：${HEX_AUGMENTS[h].name}！`)
      }
    }
    if (i < WEAPON_COUNT && this.weapons[i] === 4 && !this.hasSpiceOfTaste(this.menu.tastes[i]) && !this.evoReady(i)) this.hint(4)
    this.freeDishRound = false
    this.choices = []
    this.offer()
    if (!this.choices.length) this.grantBriefGrace(0.4)
  }

  feverDuration = 8

  ignite(duration = this.save.mods[5] >= 8 ? 9 : 8) {
    if (duration >= this.fever) this.feverDuration = duration
    this.heat = 0
    this.fever = Math.max(this.fever, duration)
    this.bursts++
    this.checkWeaponUnlocks()
    this.sound('fever')
    this.onEffect('fever', this.player.x, this.player.y)
    if (this.hasHex(38)) {
      // 锅气永动机：爆发释放全屏烈焰冲击波（纯局内爽感，不干涉金币）
      this.sound('boom')
      this.onEffect('boom', this.player.x, this.player.y, 2)
      this.grid.around(this.player, 320, (e) => {
        if (e.life > 0 && e.leave <= 0 && e.kind !== 8) {
          this.hit(e, this.starterWeapon, 85, true)
          if (e.life > 0) this.knockback(e, aim(this.player, e), 64, true)
        }
      })
    }
    this.say('锅气爆发！')
  }

  finish(reason: string) {
    if (this.result) return
    this.result = reason
    if (this.endlessRound) {
      this.hookLine = `无尽通过 ${this.endlessRound - 1} 轮 · 本城同档最佳 ${this.nightBest} 轮`
      this.sound('finish')
      return
    }
    const history = this.save.market.history[this.difficulty + (this.city.order - 1) * DIFFICULTIES.length]
    if (history.length) {
      const lower = history.filter(n => n < this.fed).length
      this.percentile = '本机同档近 ' + history.length + ' 局 · 喂饱人数超越 ' + Math.floor(lower * 100 / history.length) + '%'
    }
    if (this.fed > 0) {
      history.push(this.fed)
      if (history.length > 30) history.shift()
    }
    this.texts.items.length = 0
    this.commitRunCounters()
    this.save.coins += this.coins
    this.save.totalFed += this.fed
    this.save.totalBursts += this.bursts
    if (this.coins > (this.save.bestCoins || 0)) this.save.bestCoins = this.coins
    const pickedPrisms: number[] = []
    for (let i = 0; i < HEX_AUGMENTS.length; i++) {
      if (this.hexes[i] && HEX_AUGMENTS[i].tier === 'prism') pickedPrisms.push(HEX_AUGMENTS[i].id)
    }
    this.save.lastPrisms = pickedPrisms.slice(0, 6)
    if (reason === '夜市销冠') {
      this.save.wins++
      const clears = cityClears(this.save, this.cityId)
      if (!clears[this.difficulty]) {
        const opensCity = !clears.some(Boolean) && (this.cityId === 'hangzhou' ? '武汉' : this.cityId === 'wuhan' ? '成都' : '')
        const next = DIFFICULTIES[this.difficulty + 1]
        this.firstClearTag = `首通${this.diffCfg.badge}` + (next ? ` · 已解锁${next.badge}` : '档')
        if (opensCity) this.firstClearTag += '和' + opensCity + '站'
        clears[this.difficulty] = true
      }
      const stamp = stampId(this.characterId, this.cityId)
      if (!this.dailyTrial && !(this.save.stamps || []).includes(stamp)) this.save.stamps = [...(this.save.stamps || []), stamp]
    }
    syncCharacterUnlocks(this.save)
    this.writeHook()
    this.persist()
    this.sound('finish')
  }

  private placeOnViewportRing(e: Point, a: number, offset = 0, radialOffset = 0) {
    const p = this.player
    const rx = 380 + radialOffset
    const ry = Math.min(435, this.height * 0.34 + 52) + radialOffset
    let x = p.x + Math.cos(a) * rx + Math.cos(a + Math.PI / 2) * offset
    let y = p.y + Math.sin(a) * ry + Math.sin(a + Math.PI / 2) * offset
    // 若落在广场边界外导致离玩家过近，自动镜像到开阔一侧（北侧为西湖水面，绝不刷入水中）
    if (x < -ARENA_HALF_W - 20 || x > ARENA_HALF_W + 20) x = p.x - Math.cos(a) * rx
    if (y < ARENA_MIN_Y - 10 || y > ARENA_MAX_Y + 20) y = p.y - Math.sin(a) * ry
    e.x = Math.max(-ARENA_HALF_W - 30, Math.min(ARENA_HALF_W + 30, x))
    e.y = Math.max(ARENA_MIN_Y - 10, Math.min(ARENA_MAX_Y + 30, y))
  }

  spawn(k: number, a = rand(TAU), offset = 0, radialOffset = 0) {
    const p = this.player
    const e = this.guests.add(k, p.x, p.y)
    this.placeOnViewportRing(e, a, offset, radialOffset)
    const diffHp = k === 6 || k === 8 ? 1 : this.diffCfg.hpMul * this.nightScale * (k === 7 && this.difficulty === 2 ? 1.08 : 1)
    e.hp = e.maxHp = Math.round(ENEMY_STATS[k][0] * layeredHpScale(this.time / 60, k) * diffHp)
    e.r = ENEMY_STATS[k][5]
    e.angle = aim(e, p)
    if (k < 5 && rand(1) < 0.2) e.taunt = TAUNTS[Math.floor(rand(TAUNTS.length))]
    if (this.cityId === 'wuhan' && e.taunt && k < 2) e.taunt = k ? '来碗鲜藕汤！' : '边走边吃！'
    if (k === 5) e.source = String(this.damageSerial)
    if (k === 4) e.wait = 1
    if (k === 9) e.life = 18
    if (k === 7) {
      this.boss = e
      this.sound(this.cityId === 'wuhan' ? 'wuhan_enter' : 'boss_enter')
      this.pulse(2.2)
      this.bossPhase = 1
      this.bossBulletCd = 4.0
      this.bossBarrelCd = 10
      e.next = 7
    }
    return e
  }

  private queueLeftMap(e: Thing): boolean {
    if (e.age < 2.2) return false
    return (
      e.x < -ARENA_HALF_W - 140 ||
      e.x > ARENA_HALF_W + 140 ||
      e.y < ARENA_MIN_Y - 100 ||
      e.y > ARENA_MAX_Y + 100
    )
  }

  private spawnQueue() {
    // 围绕玩家当前位置斜穿屏幕：无论玩家站在广场哪一侧，都能迎面遭遇整条 12 人网红排队长龙
    const fromLeft = this.player.x <= 240
    const angle = fromLeft ? 0.2 : Math.PI - 0.2
    const ox = Math.cos(angle)
    const oy = Math.sin(angle)
    const startX = this.player.x - ox * 410
    const startY = Math.max(ARENA_MIN_Y + 48, Math.min(ARENA_MAX_Y - 120, this.player.y - oy * 410))
    for (let j = 0; j < 12; j++) {
      const e = this.spawn(0, angle)
      e.mark = 1
      e.hp = e.maxHp = Math.max(1, Math.round(e.maxHp * 0.75))
      e.x = startX - ox * j * 42
      e.y = Math.max(ARENA_MIN_Y + 24, Math.min(ARENA_MAX_Y - 24, startY - oy * j * 42))
      e.angle = angle
      e.taunt = ''
    }
    this.say('网红排队长龙斜穿广场！')
  }

  private spawnReviewers() {
    const glut = ENEMY_STATS[5][0] * layeredHpScale(this.time / 60, 5) * this.diffCfg.hpMul * this.nightScale
    const hp = Math.max(40, Math.round(glut * 0.35))
    const specs = [
      { kind: 1, mark: 2 },
      { kind: 2, mark: 3 },
      { kind: 3, mark: 4 },
    ]
    this.reviewLeft = 3
    for (let i = 0; i < specs.length; i++) {
      const e = this.spawn(specs[i].kind, (TAU * i) / 3)
      e.mark = specs[i].mark
      e.hp = e.maxHp = hp
      e.r = 30
    }
    this.say('挑嘴评审团到了')
  }

  private spawnRingSwarm(k: number, count: number, cap: number) {
    const baseA = rand(TAU)
    for (let j = 0; j < count && this.guests.items.length < cap + 16; j++) {
      this.spawn(k, baseA + (TAU * j) / count)
    }
  }

  private spawnPack(count: number, cap: number, t: number, baseA = rand(TAU), forcedKind?: number) {
    for (let j = 0; j < count && this.guests.items.length < cap; j++) {
      const k = forcedKind !== undefined ? forcedKind : this.pickMobKind(t)
      const spreadA = baseA + (rand(0.5) - 0.25)
      const side = (j - (count - 1) / 2) * 26 + (rand(18) - 9)
      const depth = (j % 2 === 0 ? -1 : 1) * (12 + rand(24))
      this.spawn(k, spreadA, side, depth)
    }
  }

  private countKind(k: number): number {
    let n = 0
    for (const e of this.guests.items) if (e.life > 0 && e.leave <= 0 && e.kind === k) n++
    return n
  }

  private pickMobKind(t: number): number {
    const n = rand(1)
    let k = 0
    if (t < 35) k = n < 0.72 ? 0 : 1
    else if (t < 55) k = n < 0.48 ? 0 : n < 0.78 ? 1 : 2
    else if (t < 110) k = n < 0.38 ? 0 : n < 0.66 ? 1 : n < 0.78 ? 2 : n < 0.91 ? 3 : 4
    else if (t < 180) k = n < 0.36 ? 0 : n < 0.65 ? 1 : n < 0.76 ? 2 : n < 0.89 ? 3 : 4
    else k = n < 0.36 ? 0 : n < 0.68 ? 1 : n < 0.77 ? 2 : n < 0.9 ? 3 : 4

    // 安全阀 1（参考土豆兄弟/弹壳特攻队）：远程拍客与冲锋骑手独立同屏上限；进阶/地狱中后期适度提压，普通档不变
    const maxSelfie = t < 90 ? 2 : t < 180 ? 3 : this.difficulty >= 2 ? 5 : 4
    const maxRider = t < 150 ? 2 : this.difficulty >= 2 ? 4 : 3
    if (k === 2 && this.countKind(2) >= maxSelfie) return n < 0.5 ? 0 : 1
    if (k === 4 && this.countKind(4) >= maxRider) return n < 0.5 ? 1 : 3
    return k
  }

  // 沿用原来三波人潮的时间、人数与种类。两翼对冲时穿侧面，扇形包围时走缺口。
  private lateWave(count: number, cap: number, mixed = false) {
    const axis = rand(TAU)
    const flank = (this.waveShape === 'flank') !== mixed
    if (flank) {
      this.spawnPack(count / 2, cap + 16, this.time, axis, mixed ? 0 : 1)
      this.spawnPack(count / 2, cap + 16, this.time, axis + Math.PI, 1)
    } else {
      const arc = Math.PI * (this.difficulty === 2 ? 1.55 : 1.35)
      for (let i = 0; i < count && this.guests.items.length < cap + 16; i++) {
        this.spawn(mixed && i % 2 === 0 ? 0 : 1, axis + arc * i / (count - 1))
      }
    }
  }

  private takeCameraHit(damage: number) {
    if (this.dashInvuln > 0) return
    this.damagePlayer(damage)
    // 快门命中后给一次转向时间，避免同帧弹幕或贴身冲锋连续扣耐心。
    this.bulletHurtCd = Math.max(this.bulletHurtCd, 0.32)
    this.hurt = Math.max(this.hurt, 0.32)
    this.spotlightDmgCd = Math.max(this.spotlightDmgCd, 0.32)
  }

  private stepCamera(dt: number) {
    const cfg = CAMERA_ATTACKS[this.difficulty]
    const moves = CAMERA_MOVES[this.difficulty]
    const boss = this.boss
    if (!cfg || !moves || !boss || boss.life <= 0) return
    const shot = this.cameraShot
    if (shot) {
      shot.remaining -= dt
      if (shot.remaining > 0) return
      if (shot.mode === 'sweep') {
        // 覆盖本帧扫过的整段角度，低帧率下也不会漏判。穿过亮线后本次不再受击。
        const prev = sweepAngle(shot, shot.remaining + dt)
        const next = sweepAngle(shot)
        if (!shot.crossed && dist(shot, this.player) <= shot.r ** 2 &&
            angleDiff(aim(shot, this.player), (prev + next) / 2) <= Math.abs(next - prev) / 2 + SWEEP_HALF_WIDTH) {
          shot.crossed = true
          this.takeCameraHit(cfg.damage)
        }
        if (shot.remaining > -shot.duration) return
        this.cameraShot = undefined
        if (!this.result && !this.pendingRevive && angleDiff(aim(shot, this.player), shot.start + shot.arc / 2) > Math.PI / 2) {
          this.applyFragile(boss, 3, 0.35)
          this.popup(boss, '绕后成功 · 易伤')
        }
        return
      }
      if (dist(shot, this.player) <= shot.r ** 2 && this.dashInvuln <= 0) {
        this.takeCameraHit(cfg.damage)
      } else if (dist(shot, boss) <= (shot.r + boss.r) ** 2) {
        this.applyFragile(boss, 3, 0.35)
        this.cameraHits++
        this.popup(boss, '入镜 · 易伤')
      }
      if (shot.mode === 'burst' && shot.index < 3 && !this.result && !this.pendingRevive) {
        shot.r = moves.burstRadii[shot.index++]
        shot.x = this.player.x
        shot.y = this.player.y
        shot.remaining = shot.delay
      } else {
        this.cameraShot = undefined
        if (shot.mode === 'burst' && boss.dash <= 0) boss.wait = 0.65
      }
      return
    }
    this.cameraCd -= dt
    if (this.cameraCd > 0) return
    const other = this.firstCombo === 'burst' ? 'sweep' : 'burst'
    const turn = this.cameraTurn % (this.difficulty === 1 ? 2 : 3)
    const mode = turn === 0 ? 'spot' : turn === 1 ? this.firstCombo : other
    if (mode === 'sweep' && (boss.dash > 0 || boss.wait > 0)) return
    if (mode !== 'sweep') this.hint(8)
    this.cameraTurn++
    if (mode === 'spot') {
      this.cameraCd = cfg.interval - cfg.delay
      this.cameraShot = { mode, ...this.player, r: cfg.radius, remaining: cfg.delay, delay: cfg.delay }
    } else if (mode === 'burst') {
      this.cameraCd = cfg.interval - 3 * moves.burstDelay
      this.cameraShot = { mode, ...this.player, r: moves.burstRadii[0], remaining: moves.burstDelay, delay: moves.burstDelay, index: 1 }
      this.say('三连拍！别停步')
    } else {
      const arc = moves.arc * this.sweepSign
      this.sweepSign *= -1
      const start = aim(boss, this.player) - arc / 2
      const r = Math.min(590, Math.sqrt(dist(boss, this.player)) + 210)
      this.cameraCd = cfg.interval - moves.windup - moves.sweepTime
      this.cameraShot = { mode, x: boss.x, y: boss.y, r, start, arc, delay: moves.windup, remaining: moves.windup, duration: moves.sweepTime, crossed: false }
      boss.wait = moves.windup + moves.sweepTime
      this.say('全景扫拍！穿过亮线或绕后')
    }
  }

  private marketSchedule(t: number, dt: number, cap: number) {
    const at = (s: number) => t >= s && t - dt < s
    if (!this.boss) for (const event of NIGHT_EVENTS) if (at(event.at)) this.pendingEvent = event
    if (at(2)) this.rivalSay(this.city.bossTauntStart)
    if (at(30)) {
      for (let j = 0; j < 7; j++) {
        this.spawn(0, 0, (j - 3) * 44)
        this.spawn(0, Math.PI, (j - 3) * 44)
      }
      this.say('下班人潮两翼涌来！')
    }
    if (at(60)) {
      this.spawnRingSwarm(1, 14, cap)
      this.say('大学生夜宵团来袭！')
    }
    if (at(90) || at(270)) {
      this.spawn(5)
      if (t > 200) {
        this.spawn(5)
        if (this.difficulty) this.lateWave(14, cap)
        else this.spawnRingSwarm(1, 14, cap)
      }
      this.say('深夜大胃王来了！')
    }
    if (at(165)) {
      this.spawn(9)
      this.say('美食探子现身！18 秒内追上喂饱')
    }
    if (at(this.nextCat)) {
      this.spawn(6)
      this.say('橘座来了！喂饱帮你吸金')
      this.nextCat += 100 + rand(40)
    }
    if (at(135)) this.spawnQueue()
    if (this.difficulty >= 1 && at(150)) {
      this.spawn(5)
      this.spawn(4, rand(TAU))
      if (this.difficulty === 2) this.spawn(4, rand(TAU))
      this.say(this.difficulty === 2 ? '地狱中段加压：大胃王带骑手突袭！' : '大胃王带骑手突袭！')
    }
    if (at(180)) {
      if (this.difficulty) this.lateWave(18, cap)
      else this.spawnRingSwarm(1, 18, cap)
      this.say('夜市黄金档 · 20 秒人海来袭')
      this.sound('firework')
      this.rivalSay(this.city.bossTauntWave)
      if (this.difficulty === 2) {
        this.spawn(5)
        this.say('地狱加码：探店副手进场！')
      }
    }
    if (this.difficulty === 2 && at(210)) {
      this.spawn(5)
      this.lateWave(16, cap)
      this.say('地狱深夜围城！找缺口突围')
    }
    if (at(225)) this.spawnReviewers()
    if (at(240)) {
      if (this.difficulty) this.lateWave(22, cap, true)
      else {
        const flank = rand(TAU)
        this.spawnPack(11, cap + 16, t, flank, 0)
        this.spawnPack(11, cap + 16, t, flank + Math.PI, 1)
      }
      this.say(this.difficulty && this.waveShape === 'flank' ? '扇形人潮！找缺口' : '夜宵钳形人潮涌来！')
    }
    if (!this.boss && at(BOSS_SPAWN_TIME)) {
      this.spawn(7)
      this.say(this.city.bossIntroLine)
      this.rivalSay(this.difficulty ? '快躲红圈！我进圈就会易伤！' : this.city.bossTauntSpawn)
    }
    if (this.firstRun) {
      if (at(8) && this.guideBarrel && this.guideBarrel.life > 0) this.detonateBarrel(this.guideBarrel)
      if (at(12) && this.level === 1) this.xp = Math.max(this.xp, this.need)
      if (at(25)) {
        this.spawn(4, this.facing)
        this.pulseUntil = t + 2
      }
    }
    if (at(this.nextBarrel)) {
      const isFirstBarrel = this.nextBarrel <= 15
      const guided = this.firstRun && isFirstBarrel
      this.nextBarrel = guided ? 39 : this.nextBarrel + 24
      const ba = guided ? this.facing : rand(TAU)
      const reach = guided ? 170 : isFirstBarrel ? 210 : 280
      const bx = Math.max(-ARENA_HALF_W + 80, Math.min(ARENA_HALF_W - 80, this.player.x + Math.cos(ba) * reach))
      const by = Math.max(ARENA_MIN_Y + 70, Math.min(ARENA_MAX_Y - 80, this.player.y + Math.sin(ba) * reach))
      const b = this.guests.add(8, bx, by)
      if (guided) {
        this.guideBarrel = b
        for (let i = 0; i < 4; i++) {
          const a = i * Math.PI / 2
          const guest = this.spawn(0,a)
          guest.x = bx + Math.cos(a) * 54
          guest.y = by + Math.sin(a) * 54
        }
      }
      if (isFirstBarrel) b.label = 'first_barrel'
      b.hp = b.maxHp = ENEMY_STATS[8][0]
      b.r = ENEMY_STATS[8][5]
      if (isFirstBarrel) this.say('辣油桶出现！打爆就能捡增益')
    }
  }

  schedule(dt: number) {
    const t = this.time
    if (this.endlessRound) this.nightWave(dt)
    const wIdx = this.boss && this.boss.life > 0 ? WAVE_TABLE.length - 1 :
      this.endlessRound ? WAVE_TABLE.length - 2 : WAVE_TABLE.findIndex((w) => t < w.until)
    this.wave = wIdx >= 0 ? wIdx : WAVE_TABLE.length - 1
    const cfg = WAVE_TABLE[this.wave]
    const inRush = this.rush > 0 || (t >= 180 && t < 200)
    const minQuota = Math.round(cfg.min * (inRush ? 1.35 : 1))
    const cap = cfg.cap

    if (!this.endlessRound) this.marketSchedule(t, dt, cap)

    // Boss 加时 40 秒后停止普通杂兵刷新，改用定时辣油桶作为收尾机会。
    if (this.boss && this.boss.life > 0 && this.overtime > 40) {
      if (this.overtime >= this.bossOilNext) {
        this.bossOilNext += 12
        const ba = rand(TAU)
        const b = this.guests.add(8, this.player.x + Math.cos(ba) * 280, this.player.y + Math.sin(ba) * 280)
        b.hp = b.maxHp = ENEMY_STATS[8][0]
        b.r = ENEMY_STATS[8][5]
      }
      return
    }

    // 核心刷怪循环：成团编队补怪（告别 360° 均匀散怪，维持后期割草爽感与走位拉扯）
    this.spawnIn -= dt
    if (this.spawnIn <= 0) {
      this.spawnIn += cfg.interval * (inRush ? 0.65 : 1) * (this.hasHex(84) ? 0.74 : 1)
      let activeMobs = 0
      for (const e of this.guests.items) if (e.life > 0 && e.leave <= 0 && e.kind < 5) activeMobs++

      if (activeMobs < minQuota) {
        // 低于最低同屏底线：聚成 1~2 支紧凑编队压进；若成熟构筑清屏极快导致场内不足底线 55%，温和补足 1.4x 编队（弱构筑不会触发）
        const surgeBatch = activeMobs < minQuota * 0.55 ? Math.round(cfg.batch * 1.4) : cfg.batch
        const deficit = Math.min(surgeBatch, minQuota - activeMobs)
        const baseA = rand(TAU)
        if (deficit >= 6) {
          const left = Math.ceil(deficit / 2)
          const right = deficit - left
          this.spawnPack(left, cap, t, baseA)
          this.spawnPack(right, cap, t, baseA + Math.PI * (0.65 + rand(0.7)))
        } else {
          this.spawnPack(deficit, cap, t, baseA)
        }
      } else if (this.guests.items.length < cap) {
        const k = this.pickMobKind(t)
        const a = rand(TAU)
        const packCount = k <= 1 ? (t < 80 ? 2 : t < 180 ? 3 : 4) : k === 3 ? 2 : 1
        this.spawnPack(packCount, cap, t, a, k)
      }
    }
  }

  private detonateBarrel(e: Thing, superBlast = false) {
    e.life = 0
    if (e === this.guideBarrel) this.guideBarrel = undefined
    if (superBlast) this.riderHits++
    const r = superBlast ? 390 : 195
    const dmg = superBlast ? 240 : 120
    this.sound('boom')
    this.hitstop = Math.max(this.hitstop, superBlast ? 0.06 : 0.045)
    this.onEffect('boom', e.x, e.y, 2)
    if (superBlast) this.onMoment?.('blast')
    this.popup(e, superBlast ? '骑手撞桶！超级爆燃！' : '辣油爆燃！', '#ff8a3d', -3)
    this.grid.around(e, r, (b) => {
      if (b !== e && b.life > 0) this.hit(b, 2, dmg, true, undefined, false)
    })
    const inBossFight = !!(this.boss && this.boss.life > 0)
    if (superBlast) {
      if (!inBossFight) this.loot.add(1, e.x, e.y).power = 30
      this.effects.tryDrop(this, e.x, e.y, 1, RIDER_BARREL_BUFF_COUNT, 'rider_barrel')
      return
    }
    if (e.label === 'first_barrel') {
      if (!this.effects.spawn(this, e.x, e.y, 'buff_chili_oil', 'first_barrel')) {
        const old = this.loot.items.find((q) => q.life > 0 && q.kind === LOOT_BUFF)
        if (old) old.life = 0
        this.effects.spawn(this, e.x, e.y, 'buff_chili_oil', 'first_barrel')
      }
    } else if (!this.effects.tryDrop(this, e.x, e.y, BARREL_BUFF_CHANCE, 1, 'barrel') && !inBossFight) {
      this.loot.add(1, e.x, e.y).power = 8
    }
  }

  private spawnSplitSkewers(origin: Point, skip: Thing) {
    if (this.splitCd > 0) return
    this.splitCd = 0.22
    let maxLv = 1
    for (let w = 0; w < WEAPON_COUNT; w++) maxLv = Math.max(maxLv, this.weapons[w])
    const tgt = this.nearest(origin, skip)
    const baseA = tgt ? aim(origin, tgt) : rand(TAU)
    for (const da of [-0.32, 0.32]) {
      const sub = this.shots.add(0, origin.x, origin.y, 0.75)
      sub.angle = baseA + da
      sub.r = 13
      sub.hp = 1
      sub.power = 100 + maxLv * 4 // 标记分裂签 + 携带最高等级基伤
      sub.hits.add(skip)
    }
  }

  private triggerStreetVolley() {
    const p = this.player
    const tgt = this.nearest(p)
    const baseA = tgt ? aim(p, tgt) : this.facing
    if (this.cityId === 'chengdu') {
      for (let j = -2; j <= 2; j++) {
        const n = this.shots.add(j === 0 ? 3 : 0, p.x, p.y, 1.6)
        n.angle = baseA + j * 0.21
        n.r = 18 * this.range
        n.hp = 5
      }
      this.popup(p, '川味三样 · 擂鼓出餐！', '#ffe066')
      return
    }
    for (let j = 0; j < 2; j++) {
      const n = this.shots.add(4, p.x, p.y, 1.5)
      n.angle = baseA + (j === 0 ? -0.25 : 0.25)
      n.r = 38 * this.range
      n.hp = 8
    }
    const d = this.shots.add(7, p.x, p.y, 2.4)
    d.angle = baseA
    d.r = 24 * this.range
    d.hp = 99
    this.popup(p, this.cityId === 'wuhan' ? '过早三样 · 趁热拌！' : '街头绝活·巅峰出餐！', '#ffe066')
  }

  private noteTaste(e: Thing, taste: TasteId, weaponIdx = -1) {
    if (!taste || e.kind === 8) return
    const prev = e.taste
    const prevWeapon = e.lastWeapon
    const age = this.clock - e.tasteAt
    const alchemy = this.hasHex(103)
    const normalReady = !!prev && prev !== taste && age >= 0 && age < 1.5 && e.reactCd <= 0
    const alchemyReady = alchemy && prevWeapon >= 0 && weaponIdx >= 0 && prevWeapon !== weaponIdx && age >= 0 && age < 1.8 && e.reactCd <= 0
    e.taste = taste
    e.tasteAt = this.clock
    if (weaponIdx >= 0) e.lastWeapon = weaponIdx
    if (!normalReady && !alchemyReady) return
    let kind: ReactionId | '' = normalReady ? pairReaction(prev, taste) : ''
    if (kind && this.characterId === 1 && (prev === 'spicy' || taste === 'spicy')) this.spicyReaction = 3
    if (!kind && alchemyReady) {
      const allReactions: ReactionId[] = ['nuke', 'steam', 'caramel', 'relief']
      kind = allReactions[Math.floor(rand(allReactions.length))]
    }
    if (!kind) return
    const amp = (this.hasHex(76) ? 1.3 : 1) * (this.hasHex(80) ? 1.15 : 1)
    const pepperLv = this.passives[10] || 0
    const reactDmg =
      (1 + 0.22 * pepperLv) * (this.hasHex(78) ? 1.45 : 1) * (alchemy ? 1.55 : 1)
    const reactR = pepperLv >= 3 ? 1.3 : 1
    const baseReactCd = alchemy ? 0.7 : this.hasHex(76) ? 1.1 : 1.5
    e.reactCd = Math.max(0.55, baseReactCd - (pepperLv >= 3 ? 0.3 : 0) - (this.save.mods[0] >= 4 ? 0.15 : 0))
    const fx = this.tasteFx[this.tasteCursor++ % this.tasteFx.length]
    fx.at = this.clock
    fx.kind = kind
    fx.x = e.x
    fx.y = e.y
    fx.target = kind === 'caramel' ? e : undefined
    fx.id = e.id
    this.reactions++
    if (this.flavours.size < 4) this.flavours.add(kind)
    if (this.reactions === 1) this.hint(2)
    // 爆香麻椒油：对精英/首领触发任意味觉反应时额外造成高额单体爆伤，避免首领战乏力
    if (pepperLv > 0 && (e.kind === 5 || e.kind === 7) && e.life > 0) {
      this.hit(e, 2, (45 + 30 * pepperLv) * reactDmg, true)
    }
    if (kind === 'nuke') {
      const radius = (this.hasHex(80) ? 160 : 130) * amp * reactR
      const frag = this.hasHex(80) ? 0.35 : 0.2
      this.sound('boom')
      this.onEffect('boom', e.x, e.y, 6)
      this.popup(e, '重口核爆！', '#c4b5fd', -3)
      const scorch = (b: Thing, splash: boolean) => {
        if (b.life <= 0 || b.kind === 8) return
        this.applyFragile(b, 3, frag)
        if (splash) this.hit(b, 6, 42 * amp * reactDmg, true)
      }
      scorch(e, false)
      this.grid.around(e, radius, (b) => {
        if (b !== e) scorch(b, true)
      })
    } else if (kind === 'steam') {
      this.sound('dash')
      this.onEffect('dash', e.x, e.y, 5)
      this.popup(e, '滚烫蒸汽！', '#99f6e4', -3)
      const steam = (b: Thing) => {
        if (b.life <= 0 || b.kind === 8) return
        this.applySlow(b, 2.5)
        const away = b === e ? aim(this.player, e) : aim(e, b)
        this.knockback(b, away, 72, true)
        if (b !== e) this.hit(b, 5, 24 * amp * reactDmg, true)
      }
      steam(e)
      this.grid.around(e, 140 * amp * reactR, (b) => {
        if (b !== e) steam(b)
      })
    } else if (kind === 'caramel') {
      if (e.hp > 0) {
        this.sound('crit')
        this.onEffect('crit', e.x, e.y, 7)
        this.ignitePanic(e, 1.5 * (this.hasHex(77) ? 1.4 : 1), true)
        if (e.fire > 0) {
          this.popup(e, '焦糖爆燃！', '#fb923c', -3)
        } else {
          // 精英/Boss 不吃乱窜，改为原地焦糖灼烧爆发，保证混搭打 Boss 仍有收益
          this.popup(e, '焦糖灼烧！', '#fb923c', -3)
          this.hit(e, 7, 52 * amp * reactDmg, true)
        }
      }
    } else if (kind === 'relief') {
      this.reliefCount++
      if (this.reliefCount >= 2) {
        this.reliefCount = 0
        const healed = this.tryFreshSweetHeal(1)
        if (healed) {
          this.onEffect('pickup_coin', this.player.x, this.player.y, 7)
          this.popup(this.player, '爽口解腻 +1', '#86efac')
        }
        if (this.reliefCoinCd <= 0 && !(this.boss && this.boss.life > 0)) {
          this.reliefCoinCd = 5
          const coin = this.loot.add(1, e.x, e.y)
          coin.power = 1
        }
      }
    }
  }

  hit(e: Thing, i: number, value: number, isSecondary = false, tasteOverride?: TasteId, dishDamage = true) {
    if (e.life <= 0 || e.leave > 0 || this.result) return
    if (e.kind === 7 && this.bossInvuln > 0) return
    const taste: TasteId = tasteOverride ?? (i >= 0 && i < WEAPON_COUNT ? this.menu.tastes[i] : 'spicy')
    const spicy = taste === 'spicy'
    const fresh = taste === 'fresh'
    const sweet = taste === 'sweet'
    if (!isSecondary && i === 0 && this.hasBranch(0, 2) && (e.kind === 5 || e.kind === 7)) value *= 1.25
    if (!isSecondary && i >= 0 && i < WEAPON_COUNT && this.golden[i]) value *= 1.06
    const match =
      (spicy && ((this.cityId !== 'wuhan' && e.kind === 1) || e.kind === 5 || e.mark === 2)) ||
      (sweet && (e.kind === 2 || e.mark === 3)) ||
      (fresh && (e.mark === 4 || (this.cityId === 'wuhan' && e.kind === 1)))
    const comboCrit = this.comboTier === 3 ? 0.1 : this.comboTier === 2 ? 0.05 : 0
    const shieldCrit = this.shield > 0 && this.synergyLevel('fresh') >= 3 ? 0.15 : 0
    const critChance =
      0.08 * this.passives[3] +
      (this.hasHex(31) ? 0.18 : 0) +
      (this.hasHex(96) ? 0.1 : 0) +
      comboCrit +
      shieldCrit +
      (this.starterWeapon === 3 ? 0.05 : 0) +
      (this.effects.has('buff_spice_pack') ? 0.2 : 0) +
      (i === 1 && this.hasBranch(1, 2) ? 0.15 : 0) +
      (i === 7 && this.hasBranch(7, 2) ? 0.18 : 0) +
      (this.characterId === 4 ? -0.08 : 0)
    const crit = rand(1) < Math.max(0, critChance)
    const isBossOrElite = e.kind === 5 || e.kind === 7
    const eliteBonus = isBossOrElite
      ? 1 +
        0.15 * this.passives[5] +
        (i === 5 && this.weapons[5] === 6 ? 0.2 : 0) +
        (this.starterWeapon === 5 ? 0.08 : 0)
      : 1
    const fragileBonus = e.fragile > 0 ? 1 + Math.min(0.65, (e.fragileMul || 0.15) + (this.hasHex(74) ? 0.1 : 0)) : 1
    // 暴击 1.65x（可由紫砂茶宠成长）；口味对味为独立 1.35x（不再开局白送 2.0x 免费秒怪！）
    const critMul = crit
      ? 1.65 +
        0.15 * this.passives[5] +
        (this.hasHex(96) ? 0.15 : 0) +
        (isBossOrElite && this.passives[5] >= 3 ? 0.3 : 0) +
        (i === 3 && this.goldenRoute(3) === 1 && !isSecondary ? 0.32 : 0)
      : 1
    const matchMul = match ? 1.35 : 1

    const hpRatio = this.max > 0 ? this.hp / this.max : 1
    const gamblePanel = this.hasHex(83) ? EMPTY_POT.bonus / 100 : 0
    const lastStand = this.hasHex(85) ? (hpRatio < 0.4 ? 0.35 : hpRatio > 0.85 ? -0.1 : 0) : 0
    let evoBonus = 0
    if (this.hasHex(100)) {
      for (let w = 0; w < WEAPON_COUNT; w++) if (this.weapons[w] === 6) evoBonus += 0.1
    }
    const general =
      (this.nightPerk === 'taste' ? 0.2 : 0) +
      0.12 * this.passives[2] +
      stoveFeedBonus(this.save.mods[0] || 0, this.level) +
      bookFeedBonus(this.bookCount) +
      (this.hasHex(28) ? 0.12 : 0) +
      evoBonus +
      this.panelBonus +
      this.heavyGunBonus(i) +
      gamblePanel +
      lastStand
    const chen = this.passives[13] || 0
    let chenBonus = 0
    if (chen > 0) {
      let kinds = 0
      if (e.slow > 0) kinds++
      if (e.sweat > 0) kinds++
      if (e.fragile > 0) kinds++
      if (kinds > 0) chenBonus = 0.12 * chen + (chen >= 3 ? 0.1 * Math.max(0, kinds - 1) : 0)
    }
    const isAreaDish = i === 1 || i === 2 || i === 6 || i === 7
    const conditional =
      (spicy && this.hasHex(33) ? 0.3 : 0) +
      (spicy ? this.effects.spicyFeedBonus(this) : 0) +
      (e.slow > 0 && this.passives[1] >= 3 ? 0.15 : 0) +
      (e.slow > 0 && this.hasHex(74) ? 0.28 : 0) +
      (this.hasHex(32) ? Math.min(0.3, Math.floor(this.combo / 25) * 0.06) : 0) +
      (this.fever > 0 && this.hasHex(72) ? 0.3 : 0) +
      (isAreaDish && this.hasHex(73) ? 0.15 : 0) +
      (this.shield > 0 && this.hasHex(79) ? SWEET_SHIELD.bonus / 100 : 0) +
      chenBonus +
      (this.characterId === 5 ? Math.min(0.5, Math.floor(this.coins / 80) * 0.05) : 0)
    let dmg = composeDamage(value, general, conditional, critMul, matchMul * eliteBonus * fragileBonus)

    // 二荆条干辣椒满级：辣味命中残血（<25% HP，非 Boss/油桶）直接一口喂饱
    if (spicy && this.passives[2] >= 3 && e.kind !== 7 && e.kind !== 8 && e.maxHp > 0 && e.hp / e.maxHp < 0.25) {
      dmg = Math.max(dmg, e.hp + 1)
    }

    if (e.kind === 7) {
      const elastic = applyBossElastic(dmg, this.bossSecDmg, e.maxHp)
      dmg = elastic.dmg
      this.bossSecDmg = elastic.recent
    }

    // 辣油桶借用火锅的投喂公式，但不计入王牌菜品与秘方占比。
    if (dishDamage) this.output[i] += Math.min(e.hp, dmg)
    e.hp -= dmg
    // 只锁定渲染姿态。物理坐标、抗性和攻击时钟照常推进。
    const heavy = crit || e.hp <= 0
    if (e.hp <= 0 || e.impact <= 0.075 || (heavy && !e.impactHeavy)) {
      e.impactHeavy = heavy
      e.impact = 0.18
      e.impactX = e.x
      e.impactY = e.y
      e.impactAge = e.age
      // 普通、暴击、喂饱、精英与首领收尾。方向取命中时的方位，玩家绕行不会拉着目标转。
      const finish = e.hp <= 0
      e.impactHold = finish ? (e.kind === 7 ? 0.096 : e.kind === 5 || e.kind === 9 ? 0.076 : 0.056) : crit ? 0.04 : 0.019
      e.impactDish = dishDamage && i >= 0 && i < WEAPON_COUNT ? i : -1
      const dx = e.x - this.player.x, dy = e.y - this.player.y
      const len = Math.max(1, Math.hypot(dx, dy))
      e.impactDirX = dx / len
      e.impactDirY = dy / len
      e.flash = e.impactHold + (heavy ? 0.035 : 0.023)
      e.squish = 0.16
    }
    if (crit && !isSecondary) this.pulse(e.kind === 7 ? 2 : 1.2)
    // 普攻默认 0 击退，将击退保留为稀缺构筑属性（臭豆腐/老坛酸笋/烤串超武/铁板重击/颠勺滑步）
    this.sound(`hit_${i}` as SoundEvent)

    // 孜然辣椒面满级：15% 概率焦香暴击回 1 锅气
    if (!isSecondary && this.passives[0] >= 3 && this.cuminCd <= 0 && rand(1) < 0.15) {
      this.cuminCd = 0.12
      this.addHeat(1)
    }
    // 鲜香汤饮 2 件套：鲜香武器命中减速 20%（2s）
    if (fresh && this.synergyLevel('fresh') >= 2) {
      this.applySlow(e, 2.0)
    }
    // 白银「寒气锁鲜」(71)：范围与环绕主菜命中减速 1 秒
    if (!isSecondary && isAreaDish && this.hasHex(71)) {
      this.applySlow(e, 1.0)
    }

    if (crit) {
      this.sound('crit')
      if (this.hasHex(31) && e.kind < 4 && e.mark < 2) this.knockback(e, aim(this.player, e), 16)
      // 黄金「暴击火星链」(75)：暴击向附近 2 人溅射 65% 火花（非递归防卡顿）
      if (!isSecondary && this.hasHex(75) && this.sparkCd <= 0) {
        this.sparkCd = 0.08
        let hopped = 0
        const sparkBase = Math.max(8, value * 0.65)
        this.grid.around(e, 145, (other) => {
          if (hopped >= 2 || other === e || other.life <= 0 || other.leave > 0 || other.kind === 8) return
          hopped++
          this.onEffect('crit', other.x, other.y, i)
          this.hit(other, i, sparkBase, true)
        })
      }
      // 秘制沙茶酱满级：暴击时 30% 概率弹出小型沙茶弹丸
      if (!isSecondary && this.passives[3] >= 3 && this.satayCd <= 0 && rand(1) < 0.3) {
        this.satayCd = 0.25
        const sShot = this.shots.add(3, e.x, e.y, 1.2)
        const nxt = this.nearest(e, e)
        sShot.angle = nxt ? aim(e, nxt) : rand(TAU)
        sShot.r = 12
        sShot.hp = 2
        sShot.power = 50 // 标记小型沙茶弹
        sShot.hits.add(e)
      }
      // 棱彩「飞签一分二」2.0 全武器暴击生效
      if (!isSecondary && this.hasHex(36)) this.spawnSplitSkewers(e, e)
    }

    this.onEffect(crit ? 'crit' : 'hit', e.x, e.y, i)
    this.damageText(e, dmg, crit)
    if (match && this.texts.items.length < 22) this.popup(e, '对味！')

    // 重辣川渝 2 件套：叠满 5 层冒汗触发 15% 最大生命麻辣爆香（Boss 封顶 200）
    if (!isSecondary && spicy && this.synergyLevel('spicy') >= 2 && e.hp > 0 && e.kind !== 8) {
      e.sweat++
      if (e.sweat >= 5) {
        e.sweat = 0
        const burst = Math.min(e.kind === 7 ? 200 : 9999, Math.round(e.maxHp * 0.15))
        this.onEffect('boom', e.x, e.y, 2)
        this.popup(e, '麻辣爆香！', '#ff9666')
        this.grid.around(e, 115, (b) => {
          if (b.life > 0 && b.kind !== 8) this.hit(b, 2, burst, true)
        })
      }
    }

    if (!isSecondary && i >= 0 && i < WEAPON_COUNT) this.noteTaste(e, taste, i)

    // 棱彩「吃饱二次爆香」(35)：对首领每累计造成 1400 投喂也在原地触发一次爆香连震，决战不白板
    if (!isSecondary && this.hasHex(35) && e.kind === 7 && e.hp > 0) {
      this.bossPopDmg += dmg
      if (this.bossPopDmg >= 1400) {
        this.bossPopDmg -= 1400
        this.sound('boom')
        this.onEffect('boom', e.x, e.y, i)
        this.popup(e, '爆香连震！', '#ff9666', -3)
        this.hit(e, i, 160, true)
      }
    }

    // 连锁爆香可能已在内层完成通关结算或进入无尽下一轮。
    if (this.result || (this.endlessRound && e.kind === 7 && e.leave > 0)) return
    if (e.hp > 0) {
      // 棱彩「全街辣味传染」(37)：精英与首领吃辣每满 5 次引爆高额「辣火灼心」，解决决战白板
      if (!isSecondary && spicy && this.hasHex(37) && (e.kind === 5 || e.kind === 7)) {
        this.bossSpicyHits++
        if (this.bossSpicyHits >= 5) {
          this.bossSpicyHits = 0
          this.sound('boom')
          this.onEffect('boom', e.x, e.y, 2)
          this.popup(e, '辣火灼心！', '#fb923c', -3)
          this.hit(e, 2, e.kind === 7 ? 180 : 140, true)
        }
      }
      const fireChance = e.kind === 3 ? 0.35 : this.hasHex(37) ? 0.38 : this.synergyLevel('spicy') >= 3 ? 0.2 : 0
      if (fireChance > 0 && spicy && rand(1) < fireChance) this.ignitePanic(e, 1.5, true)
      return
    }

    if (e.kind === 8) {
      e.life = 0
      this.detonateBarrel(e, false)
      return
    }

    if ((this.passives[14] || 0) >= 3 && e.fragile > 0) {
      let left = 2
      const spreadMul = Math.min(0.6, 0.15 + 0.06 * (this.passives[14] || 0))
      for (const other of this.guests.items) {
        if (left <= 0) break
        if (other === e || other.life <= 0 || other.leave > 0 || other.kind === 8 || other.kind === 7) continue
        other.fragile = Math.max(other.fragile, 2.4)
        other.fragileMul = Math.max(other.fragileMul, spreadMul)
        left--
      }
    }

    // 喂饱食客：不再原地“死亡消散”，而是保持吃饱状态开心蹦跳离场（离场途中免疫攻击/碰撞/伤害）
    // 后期高频清屏时限制普通离场演出同屏 <= 28 人，避免数百个离场食客撑爆数组与渲染循环
    if (e.kind < 5) {
      let leaving = 0
      let oldest: Thing | undefined
      for (const g of this.guests.items) {
        if (g.life > 0 && g.leave > 0 && g.kind < 5) {
          leaving++
          if (!oldest || g.leave < oldest.leave) oldest = g
        }
      }
      if (leaving >= 28 && oldest) oldest.life = 0
    }
    e.leave = e.kind === 7 ? 1.6 : e.kind === 5 ? 1.05 : 0.95
    e.angle = aim(this.player, e)
    e.fire = 0
    e.slow = 0
    e.fragile = 0
    e.fragileMul = 0
    e.wait = 0
    e.dash = 0
    e.kbx = 0
    e.kby = 0
    e.taunt = ''

    if (e.kind === 5 || e.kind === 7 || e.kind === 9) {
      this.pulse(e.kind === 7 ? 4 : 2.8)
      this.sound(e.kind === 7 ? 'boss_finish' : 'finish_heavy')
    } else {
      if (e.kind !== 6 && (this.fed + 1) % 10 === 0) this.pulse(1.6)
      this.sound('fed')
    }
    this.onEffect('fed', e.x, e.y, i)
    if (e.kind === 6) {
      this.gotCat = true
      this.cat = 4
      this.say(`橘猫帮你吸取 ${this.cat} 秒！`)
      return
    }
    if (e.kind === 9) {
      // 神秘美食探子被喂饱
      this.vipCoinBonus += 0.25
      this.ignite(12)
      this.say('探子盛赞！12 秒超级爆发 · 金币 +25%')
      this.loot.add(1, e.x, e.y).power = 35
      this.effects.onEliteFed(this, e.x, e.y)
      return
    }

    this.fed++
    if (this.characterId === 5 && this.bellTimer > 0) {
      this.bellFedCount++
      if (this.bellFedCount >= 3) {
        this.bellFedCount = 0
        this.heal(3)
      }
    }
    if (this.characterId === 4 && this.maltCd <= 0 && rand(1) < 0.34) {
      this.maltCd = 2.5
      this.heal(2)
      this.popup(this.player, '麦芽糖 +2', '#ffd48a')
    }
    if (e.mark >= 2 && this.reviewLeft > 0) {
      this.reviewLeft--
      if (this.reviewLeft === 0) {
        this.dropMagnet(e, true)
        this.effects.tryDrop(this, e.x, e.y + 16, 0.75, 1, 'reviewer')
        const payouts = [8, 8, 9]
        for (let k = 0; k < payouts.length; k++) {
          const a = (TAU * k) / payouts.length + 0.35
          const coin = this.loot.add(1, e.x, e.y)
          coin.power = payouts[k]
          coin.vx = Math.cos(a) * 145
          coin.vy = Math.sin(a) * 145
        }
        this.say('评审团吃饱了')
      }
    }
    if (e.kind === 5) {
      this.elitesFed++
      if (e.source === String(this.damageSerial)) this.cleanElite = true
    }
    this.combo++
    this.comboTimer = this.comboDuration
    if (this.combo > this.maxCombo) this.maxCombo = this.combo
    this.checkWeaponUnlocks()
    if (this.combo === 10 || this.combo === 25 || this.combo === 50 || this.combo === 100) {
      this.comboFlash = 0.42
      this.sound(`combo_${this.comboTier}`)
      this.pulse(1.6 + this.comboTier * 0.28)
      this.popup(this.player, `${this.combo} 连喂！`, '#ffd65a', -3)
    }
    // 街头绝活 3 件套：每 25 连喂自动免费齐射
    if (this.synergyLevel('street') >= 3 && this.combo > 0 && this.combo % 25 === 0) {
      this.triggerStreetVolley()
    }
    // 鲜香汤饮 2 件套：每喂饱 10 人回复 3 点耐心
    if (this.synergyLevel('fresh') >= 2 && this.fed % 10 === 0) {
      this.heal(3)
    }
    // 棱彩「夜市爆满狂潮」(84)：每连喂 10 人原地触发锅气爆破
    if (this.hasHex(84) && this.combo > 0 && this.combo % 10 === 0) {
      this.sound('boom')
      this.onEffect('boom', this.player.x, this.player.y, 2)
      this.grid.around(this.player, 165, (b) => {
        if (b !== e && b.life > 0 && b.leave <= 0 && b.kind !== 8) this.hit(b, this.starterWeapon, 45, true)
      })
    }
    // 棱彩「飞签一分二」2.0 喂饱触发
    if (!isSecondary && this.hasHex(36)) this.spawnSplitSkewers(e, e)

    this.popup(e, PRAISES[this.fed % PRAISES.length], '#ffe28a', e.kind)
    const inBossFight = !!(this.boss && this.boss.life > 0 && e.kind !== 7)
    if (!isSecondary && this.hasHex(35) && e.kind !== 7) {
      this.sound('boom')
      this.onEffect('boom', e.x, e.y, i)
      const popDmg = 24 + Math.min(24, this.level * 1.5)
      this.grid.around(e, 125, (b) => {
        if (b !== e && b.life > 0) this.hit(b, i, popDmg, true)
      })
    }
    if (e.kind === 7) {
      if (this.endlessRound) {
        this.nextNightRound()
        return
      }
      // 喂服关底 Boss 发放通关营业额赏金（替代 Boss 战拖延刷小怪金币）
      if (this.cityId !== 'hangzhou') this.cityBonus = cityDifficulty[this.cityId][this.difficulty].bonus
      const clearBonus = this.scaleCoins(80) + this.cityBonus
      this.coins += clearBonus
      if (this.coins > (this.save.bestCoins || 0)) this.save.bestCoins = this.coins
      if (this.coins >= 350) this.save.chefs[5] = true
      this.onMoment?.('victory')
      this.finish('夜市销冠')
      return
    }

    const xpVal = e.mark === 1 ? Math.max(1, Math.round(ENEMY_STATS[e.kind][3] * 0.75)) : ENEMY_STATS[e.kind][3]
    const coinVal = Math.max(1, ENEMY_STATS[e.kind][4])
    // 精英怪爆出高面额经验晶石与大额金币（收敛颗粒数，保持总收益不变）
    if (e.kind === 5) {
      for (let k = 0; k < 3; k++) {
        const a = (TAU * k) / 3 + rand(0.3)
        const sp = 135 + rand(65)
        const xd = this.loot.add(0, e.x, e.y)
        xd.power = k === 0 ? Math.max(2, xpVal - Math.floor(xpVal / 3) * 2) : Math.max(2, Math.floor(xpVal / 3))
        xd.vx = Math.cos(a) * sp
        xd.vy = Math.sin(a) * sp
      }
      if (!inBossFight) {
        for (let k = 0; k < 3; k++) {
          const a = (TAU * k) / 3 + 0.55 + rand(0.25)
          const sp = 148 + rand(70)
          const cd = this.loot.add(1, e.x, e.y)
          cd.power = k === 0 ? Math.max(2, coinVal - Math.floor(coinVal / 3) * 2) : Math.max(2, Math.floor(coinVal / 3))
          cd.vx = Math.cos(a) * sp
          cd.vy = Math.sin(a) * sp
        }
      }
    } else {
      const a1 = rand(TAU)
      this.dropOrb(0, e.x - 6, e.y, xpVal, Math.cos(a1) * 82, Math.sin(a1) * 82)
      // 普通食客动态防通胀掉币：高击杀阶段柔和收敛掉率，且 Boss 战停掉杂兵金币防卡 Boss 刷钱
      if (!inBossFight) {
        const excess = Math.max(0, this.fed - 500)
        const coinChance = Math.max(0.015, 0.055 / (1 + excess / 900))
        if (rand(1) < coinChance) {
          this.dropOrb(1, e.x + 6, e.y, coinVal, Math.cos(a1 + Math.PI) * 90, Math.sin(a1 + Math.PI) * 90)
        }
      }
    }
    if (e.kind === 5) {
      this.loot.add(2, e.x, e.y - 32)
      this.effects.onEliteFed(this, e.x, e.y)
    } else if (this.fed >= this.nextMagnetFed && this.clock >= this.nextMagnetTime) this.dropMagnet(e, false)
    if (e.kind <= 4) this.effects.onTrashFed(this, e.x, e.y, e.kind)

    this.addHeat(e.kind === 5 ? 8 : 0.85)
  }

  private dropMagnet(e: Thing, reward: boolean) {
    const existing = this.loot.items.filter(q => q.kind === 3 && q.life > 0)
    if (!reward && existing.length >= 2) {
      this.nextMagnetTime = this.clock + 1
      return
    }
    // 近身击杀时把磁铁留在前方，避免刚掉落就触发，或两颗一起被吃掉。
    const a = aim(this.player, e)
    for (let i = 0; i < 8; i++) {
      const x = i ? this.player.x + Math.cos(a + (i - 1) * TAU / 7) * 155 : e.x
      const y = i ? this.player.y + Math.sin(a + (i - 1) * TAU / 7) * 155 : e.y - 24
      if (Math.abs(x) > ARENA_HALF_W || y < ARENA_MIN_Y || y > ARENA_MAX_Y) continue
      if ((x - this.player.x) ** 2 + (y - this.player.y) ** 2 < 120 ** 2) continue
      if (existing.some(q => (x - q.x) ** 2 + (y - q.y) ** 2 < 120 ** 2)) continue
      this.placeMagnet(x, y)
      return
    }
    // 地图角落两颗磁铁挡住近圈时，评审团奖励仍要落在场内。
    if (reward) {
      this.placeMagnet(this.player.x + (this.player.x > 0 ? -300 : 300), this.player.y)
    } else this.nextMagnetTime = this.clock + 1
  }

  private placeMagnet(x: number, y: number) {
    this.loot.add(3, x, y)
    this.nextMagnetFed = this.fed + 150
    this.nextMagnetTime = this.clock + 16
  }

  private collectMagnet() {
    if (this.save.mods[2] >= 8) this.magnetHaste = 2
    // 只锁定此刻在地上的经验和金币。近处先到，远处稍晚，保留连续回吸。
    for (const orb of this.loot.items) {
      if (orb.life <= 0 || orb.wait || !orb.magnetic || (orb.kind !== 0 && orb.kind !== 1)) continue
      orb.wait = 1
      orb.pullDelay = Math.min(0.22, Math.sqrt(dist(orb, this.player)) / 2500)
    }
    this.sound('pickup_magnet')
    this.say('收回全场经验和金币！')
  }

  /** 经验球/金币就近聚合掉落：优先并入附近未吸附同类珠升级面额，超过 90 颗时就近硬合并，保持地面清爽 */
  private dropOrb(kind: 0 | 1, x: number, y: number, power: number, vx: number, vy: number) {
    const mergeRadiusSq = 68 * 68
    let near: Thing | undefined
    let nearD = mergeRadiusSq
    let fallback: Thing | undefined
    let fallbackD = Infinity
    let activeOrbs = 0
    for (const l of this.loot.items) {
      if (l.life <= 0 || (l.kind !== 0 && l.kind !== 1)) continue
      activeOrbs++
      if (l.kind !== kind || l.wait) continue
      const dx = l.x - x
      const dy = l.y - y
      const d2 = dx * dx + dy * dy
      if (d2 < nearD) {
        nearD = d2
        near = l
      }
      if (d2 < fallbackD) {
        fallbackD = d2
        fallback = l
      }
    }
    const target = near || (activeOrbs >= 90 ? fallback : undefined)
    if (target) {
      target.power += power
      target.vy = Math.max(-95, target.vy - 28)
      return
    }
    const drop = this.loot.add(kind, x, y)
    drop.power = power
    drop.vx = vx
    drop.vy = vy
  }

  nearest(p: Point, skip?: Thing) {
    let d = Infinity
    let target: Thing | undefined
    for (const e of this.guests.items) {
      if (e === skip || e.life <= 0 || e.leave > 0) continue
      const r = dist(p, e)
      if (r < d) {
        target = e
        d = r
      }
    }
    return target
  }

  randomActiveGuest(): Thing | undefined {
    let count = 0
    let pick: Thing | undefined
    for (const e of this.guests.items) {
      if (e.life <= 0 || e.leave > 0) continue
      count++
      if (rand(1) < 1 / count) pick = e
    }
    return pick
  }

  priorityTarget(p: Point, skip?: Thing) {
    let bestPrio: Thing | undefined
    let bestPrioD = 440 ** 2
    for (const e of this.guests.items) {
      if (e === skip || e.life <= 0 || e.leave > 0 || e.kind === 8) continue
      const isPrio = e.kind === 5 || e.kind === 7 || e.kind === 2 || e.mark >= 2
      if (!isPrio) continue
      const r = dist(p, e)
      if (r < bestPrioD) {
        bestPrioD = r
        bestPrio = e
      }
    }
    return bestPrio ?? this.nearest(p, skip)
  }

  highestHpTarget(): Thing | undefined {
    let best: Thing | undefined
    let bestHp = -1
    for (const e of this.guests.items) {
      if (e.life <= 0 || e.leave > 0 || e.kind === 8) continue
      if (e.hp > bestHp) {
        bestHp = e.hp
        best = e
      }
    }
    return best
  }

  private readonly orbitPoints = Array.from({ length: 10 }, () => ({ x: 0, y: 0 }))

  // 坐标只在当前回调中使用，渲染与判定复用同一组点。
  orbit(fn: (p: Point, outer: boolean) => void) {
    const l = this.weapons[1]
    if (!l) return
    const total = l === 6 ? 10 : Math.min(5, l + 2)
    for (let j = 0; j < total; j++) {
      const outer = j >= 5
      const a = (outer ? -this.spin : this.spin) + (TAU * j) / Math.min(5, l + 2)
      const r = (outer ? 174 : 98) * this.range
      const point = this.orbitPoints[j]
      point.x = this.player.x + Math.cos(a) * r
      point.y = this.player.y + Math.sin(a) * r
      fn(point, outer)
    }
  }

  attack(dt: number) {
    stepWeapons(this, dt)
  }

  private damagePlayer(amount: number, voluntary = false) {
    if (this.dashInvuln > 0 || amount <= 0) return
    let left = amount
    if (this.shield > 0) {
      const absorb = Math.min(this.shield, left)
      this.shield -= absorb
      if (this.afuShield > 0) this.afuShield = Math.max(0, this.afuShield - absorb)
      left -= absorb
    }
    if (left > 0) {
      this.damageSerial++
      this.hp -= left
      if (!voluntary) this.onMoment?.('hurt')
      this.sound('hurt')
      this.onEffect('hurt', this.player.x, this.player.y)
      if (this.hp <= 0) {
        if (this.save.mods[3] >= 4 && !this.savedOnce) {
          this.savedOnce = true
          this.hp = 1
          this.dashInvuln = 1.2
          this.popup(this.player, '招牌稳住了！', '#ffe066')
          return
        }
        this.hp = 0
        if (this.enableRevivePrompt && this.revivesLeft > 0) {
          this.pendingRevive = true
        } else {
          this.finish('忙不过来')
        }
      }
    }
  }

  private flashCount() {
    let count = 0
    for (const b of this.enemyBullets) if (b.kind === 'flash') count++
    return count
  }

  tick(dt: number, x = 0, y = 0) {
    if (this.result) return
    if (this.choices.length || this.pendingRevive) return
    if (this.hitstop > 0) {
      this.hitstop = Math.max(0, this.hitstop - dt)
      return
    }
    if (!this.seeded && this.time === 0) {
      this.seeded = true
      for (let j = 0; j < 6; j++) {
        const a = (TAU * j) / 6 + rand(0.2)
        const r = 310 + (j % 2) * 60
        const e = this.guests.add(0, this.player.x + Math.cos(a) * r, this.player.y + Math.sin(a) * r)
        e.hp = e.maxHp = Math.round(ENEMY_STATS[e.kind][0] * layeredHpScale(0, e.kind) * this.diffCfg.hpMul)
        e.r = ENEMY_STATS[e.kind][5]
        e.angle = aim(e, this.player)
        if (j % 3 === 0) e.taunt = TAUNTS[j % TAUNTS.length]
      }
    }

    // 2.0 Boss 登场后暂停营业倒计时，进入加时决战
    const before = this.clock
    this.clock += dt
    if (this.save.mods[3] >= 8 && Math.floor(before / 60) !== Math.floor(this.clock / 60))
      this.shield = Math.min(MAX_SHIELD, this.shield + 10)
    if (!this.endlessRound && before < 180 && this.clock >= 180 && !this.boss) this.onMoment?.('golden')
    this.magnetHaste = Math.max(0, this.magnetHaste - dt)
    this.advanceFeedback(dt)
    if (this.boss && this.boss.life > 0) this.overtime += dt
    else if (!this.endlessRound) this.time += dt
    this.goldenHour = !this.boss && this.time >= 180 && this.time < 200
    this.reliefCoinCd = Math.max(0, this.reliefCoinCd - dt)
    if (this.hasHex(83)) {
      this.glassCd -= dt
      if (this.glassCd <= 0) {
        this.glassCd = EMPTY_POT.interval
        // 赌注先扣盾，至少保留 1 点耐心。
        this.damagePlayer(Math.min(EMPTY_POT.cost, this.shield + Math.max(0, this.hp - 1)), true)
      }
    }

    this.fever = Math.max(0, this.fever - dt)
    this.effects.tick(dt, this.fever)
    this.cat -= dt
    this.magnet -= dt
    this.rush = Math.max(0, this.rush - dt)
    this.messageTime -= dt
    if (this.hintText || this.queuedHints) this.stepHints(dt)
    this.tauntTime -= dt
    this.hurt = Math.max(0, this.hurt - dt)
    this.bulletHurtCd = Math.max(0, this.bulletHurtCd - dt)
    this.dashCd = Math.max(0, this.dashCd - dt)
    this.dashInvuln = Math.max(0, this.dashInvuln - dt)
    this.dashTrail = Math.max(0, this.dashTrail - dt)
    this.perfectBuff = Math.max(0, this.perfectBuff - dt)
    this.spicyReaction = Math.max(0, this.spicyReaction - dt)
    this.flipTime = Math.max(0, this.flipTime - dt)
    this.cuminCd = Math.max(0, this.cuminCd - dt)
    this.teaCarry = Math.max(0, this.teaCarry - dt)
    this.dashHaste = Math.max(0, this.dashHaste - dt)
    this.bellTimer = Math.max(0, this.bellTimer - dt)
    this.bellOrbCd = Math.max(0, this.bellOrbCd - dt)
    this.garlicCd = Math.max(0, this.garlicCd - dt)
    this.frostCd = Math.max(0, this.frostCd - dt)
    this.maltCd = Math.max(0, this.maltCd - dt)
    if ((this.passives[9] || 0) >= 3) {
      this.gingerCd -= dt
      if (this.gingerCd <= 0) {
        this.gingerCd = 15
        this.shield = Math.min(MAX_SHIELD, this.shield + 10)
      }
    }
    this.blindTimer = Math.max(0, this.blindTimer - dt)
    this.pickupSpeedBuff = Math.max(0, this.pickupSpeedBuff - dt)
    this.splitCd = Math.max(0, this.splitCd - dt)
    this.satayCd = Math.max(0, this.satayCd - dt)
    this.meatballCoinCd = Math.max(0, this.meatballCoinCd - dt)
    this.sparkCd = Math.max(0, this.sparkCd - dt)
    this.dashFury = Math.max(0, this.dashFury - dt)
    this.vacuumFury = Math.max(0, this.vacuumFury - dt)
    if (this.hasHex(79)) {
      this.sweetShieldCd -= dt
      if (this.sweetShieldCd <= 0) {
        this.sweetShieldCd = SWEET_SHIELD.interval
        this.shield = Math.max(this.shield, SWEET_SHIELD.floor)
      }
    }
    if (this.hasHex(104)) {
      this.airdropCd -= dt
      if (this.airdropCd <= 0) {
        this.airdropCd = 16
        const aa = rand(TAU)
        const ax = Math.max(-ARENA_HALF_W + 70, Math.min(ARENA_HALF_W - 70, this.player.x + Math.cos(aa) * 180))
        const ay = Math.max(ARENA_MIN_Y + 60, Math.min(ARENA_MAX_Y - 70, this.player.y + Math.sin(aa) * 180))
        if (this.effects.tryDrop(this, ax, ay, 1, 1, 'airdrop') > 0) {
          this.say('空投补给已送达！')
        }
      }
    }
    if (this.hasHex(101)) {
      const tx = this.player.x - Math.cos(this.facing) * 54
      const ty = this.player.y - Math.sin(this.facing) * 54
      const kFollow = Math.min(1, dt * 7)
      this.clonePos.x += (tx - this.clonePos.x) * kFollow
      this.clonePos.y += (ty - this.clonePos.y) * kFollow
      this.cloneCd -= dt
      if (this.cloneCd <= 0) {
        this.cloneCd = this.fever > 0 ? 0.72 : 1.05
        fireBonusWeaponVolley(this, this.clonePos, 0.5)
      }
    }
    this.spotlightDmgCd = Math.max(0, this.spotlightDmgCd - dt)
    this.flashGlobalCd = Math.max(0, this.flashGlobalCd - dt)
    this.bossInvuln = Math.max(0, this.bossInvuln - dt)
    const elasticLeak = (this.boss && this.boss.maxHp > 0 ? this.boss.maxHp : BOSS_MAX_HP) * BOSS_ELASTIC_RATIO
    this.bossSecDmg = Math.max(0, this.bossSecDmg - elasticLeak * dt)
    this.evoFlash = Math.max(0, this.evoFlash - dt)
    // 城市限定招牌菜
    if (this.mixTime > 0) this.mixTime = Math.max(0, this.mixTime - dt)
    this.cityDishCd -= dt
    if (this.cityDishCd <= 0) {
      this.cityDishCd = this.city.dishInterval
      if (this.cityId === 'wuhan') {
        const radius = this.synergyLevel('street') === 3 ? 320 : 230
        this.mixRadius = radius
        this.mixTime = 0.55
        this.sound('mix_noodles')
        this.heal(this.city.dishHeal)
        this.popup(this.player, '热干面 · 趁热拌！', '#ffd65a')
        // 把外圈普通食客聚到内圈，保留车身安全距离和骑手预警方向。
        for (const e of this.guests.items) {
          if (e.life <= 0 || e.leave > 0 || e.kind >= 4 || e.mark || e.fire > 0) continue
          const d = dist(e, this.player)
          if (d > radius * radius) continue
          this.applySlow(e, 1.5)
          if (d > 150 * 150) this.knockback(e, aim(e, this.player), 32)
        }
      } else if (this.cityId === 'chengdu') {
        this.mixRadius = this.synergyLevel('street') === 3 ? 360 : 210
        this.mixTime = 0.55
        for (let i = this.enemyBullets.length - 1; i >= 0; i--)
          if (dist(this.enemyBullets[i], this.player) <= this.mixRadius ** 2) recycleAt(this.enemyBullets, i, this.freeBullets)
        this.popup(this.player, '钵钵鸡 · 清弹！', '#ffcf62')
        this.sound('hit_0')
      } else if (this.hp < this.max) {
        this.heal(this.city.dishHeal)
        this.popup(this.player, `${this.city.dish} · 回甘 +${this.city.dishHeal}`, '#86efac')
      }
    }
    for (const q of this.shots.items) {
      if (q.chemCd > 0) q.chemCd -= dt
    }

    if (this.comboTimer > 0) {
      this.comboTimer -= dt
      if (this.comboTimer <= 0) this.combo = 0
    }

    this.schedule(dt)

    if (this.hasHex(34)) {
      this.autoMag -= dt
      if (this.autoMag <= 0) {
        this.autoMag = 15
        this.magnet = Math.max(this.magnet, 1.4)
        this.vacuumFury = 4
        this.sound('pickup_magnet')
      }
    }

    const p = this.player
    if (x !== 0 || y !== 0) this.facing = Math.atan2(y, x)

    const comboSpd = this.comboTier === 3 ? 0.15 : this.comboTier === 2 ? 0.1 : this.comboTier === 1 ? 0.05 : 0
    const streetSpd = this.synergyLevel('street') >= 2 ? 0.1 : 0
    if (x !== 0 || y !== 0) {
      this.stillTime = 0
      this.stillShieldCd = 1.5
    } else if (this.characterId === 2) {
      this.stillTime += dt
      if (this.teaActive) {
        this.teaCarry = 0.6
        this.stillShieldCd -= dt
        if (this.stillShieldCd <= 0) {
          this.stillShieldCd = 1.5
          if (this.afuShield < 25) {
            const gained = Math.min(2, 25 - this.afuShield)
            this.afuShield += gained
            this.shield = Math.min(MAX_SHIELD, this.shield + gained)
          }
        }
      }
    }
    const moveMul = clampMoveMul(
      (1 +
        0.03 * (this.save.mods[1] || 0) +
        0.05 * this.passives[4] +
        (this.hasHex(27) ? 0.15 : 0) +
        comboSpd +
        streetSpd +
        (this.marketMap?.tailwind(this, x) ?? 0) +
        (this.starterWeapon === 4 ? 0.06 : 0) +
        (this.pickupSpeedBuff > 0 ? 0.12 : 0) +
        CHARACTERS[this.characterId].moveAdd) *
        (this.effects.has('buff_chili_oil') ? 1.25 : 1) *
        (this.fever > 0 ? 1.2 : 1) *
        (this.characterId === 1 && this.fever > 0 ? 1.3 : 1) *
        (this.magnetHaste > 0 ? 1.15 : 1) *
        (this.dashHaste > 0 ? 1.2 : 1) *
        (this.blindTimer > 0 && !this.effects.has('buff_plum_juice') ? 0.65 : 1)
    )
    const s = ((this.difficulty === 0 ? 232 : 215) * dt * moveMul) / Math.max(1, Math.hypot(x, y))
    p.x = Math.max(-ARENA_HALF_W, Math.min(ARENA_HALF_W, p.x + x * s))
    p.y = Math.max(ARENA_MIN_Y, Math.min(ARENA_MAX_Y, p.y + y * s))
    this.marketMap?.visit(this)
    if (this.cityId === 'chengdu') this.visitTable()
    const mLen = Math.hypot(x, y) || 1
    this.moveVx = x !== 0 || y !== 0 ? x / mLen : 0
    this.moveVy = x !== 0 || y !== 0 ? y / mLen : 0

    this.grid.rebuild(this.guests.items)

    // 地面残留（臭豆腐毒雾 / 糖丝减速带）
    for (let idx = this.hazards.length - 1; idx >= 0; idx--) {
      const hz = this.hazards[idx]
      hz.life -= dt
      if (hz.life <= 0) {
        if (hz.kind === 'sauce' || hz.kind === 'tofu' || hz.kind === 'sugar') {
          this.garlicBurst(hz, hz.kind === 'sauce' ? 4 : hz.kind === 'tofu' ? 6 : 7, hz.power ?? 1)
        }
        recycleAt(this.hazards, idx, this.freeHazards)
        continue
      }
      if (hz.kind === 'tofu') {
        hz.tick -= dt
        if (hz.tick <= 0) {
          hz.tick = 0.5
          this.grid.around(hz, hz.r, (e) => {
            if (e.life > 0 && e.kind !== 8) {
              this.hit(e, 6, 24, true)
              this.applyFragile(e, 1.8, 0.22)
            }
          })
        }
      } else if (hz.kind === 'chili') {
        hz.tick -= dt
        if (hz.tick <= 0) {
          hz.tick = 0.12
          this.grid.around(hz, hz.r, (e) => {
            if (e.life > 0 && e.leave <= 0 && e.kind !== 8) {
              e.sweat = Math.max(e.sweat, 3)
              this.ignitePanic(e, 0.4)
            }
          })
        }
      } else if (hz.kind === 'sauce') {
        hz.tick -= dt
        if (hz.tick <= 0) {
          hz.tick = 0.4
          const lv = this.weapons[4] || 1
          const burn = lv >= 6 ? 38 : 9 + Math.max(0, lv - 1) * 3
          this.grid.around(hz, hz.r, (e) => {
            if (e.life > 0 && e.leave <= 0 && e.kind !== 8) this.hit(e, 4, burn * (hz.power ?? 1), true)
          })
        }
      } else if (hz.kind === 'tea') {
        hz.tick -= dt
        if (hz.tick <= 0) {
          hz.tick = 0.12
          this.grid.around(hz, hz.r, (e) => {
            if (e.life <= 0 || e.leave > 0 || e.kind === 8) return
            this.applySlow(e, 0.4)
            if (Math.hypot(e.kbx, e.kby) < 48) this.knockback(e, aim(hz, e), 16)
          })
        }
      } else {
        hz.tick -= dt
        if (hz.tick <= 0) {
          hz.tick = 0.12
          this.grid.around(hz, hz.r, (e) => {
            if (e.life > 0 && e.kind !== 8) this.applySlow(e, 0.4)
          })
        }
      }
    }

    // 2.0 敌我移速随波次递增（每分钟 +8%，上限 +32%）；开局前 10 秒柔和缓冲，给新手看界面和摸摇杆的反应时间
    const openingSpeedScale = this.time < 10 ? 0.56 + 0.44 * (this.time / 10) : 1
    const lateDiffSpd = this.time >= 150 ? (this.difficulty === 2 ? 1.08 : this.difficulty === 1 ? 1.04 : 1) : 1
    const waveSpeedScale =
      (1 + Math.min(0.32, Math.floor(this.time / 60) * 0.08)) *
      this.diffCfg.spdMul * (1 + Math.min(0.22, Math.max(0, this.endlessRound - 1) * 0.025)) *
      lateDiffSpd *
      openingSpeedScale *
      (this.hasHex(84) ? 1.15 : 1)
    let damage = 0

    for (const e of this.guests.items) {
      if (e.life <= 0) continue
      // 吃饱离场：不再像“阵亡”一样原地消失，而是心满意足地蹦跳离场，走出场外自然淡出
      if (e.leave > 0) {
        e.age += dt
        e.leave -= dt
        if (e.kind !== 7) {
          move(e, e.angle, dt * (e.kind === 9 ? 240 : 185))
          if (e.y < ARENA_MIN_Y - 10) e.y = ARENA_MIN_Y - 10
        }
        if (e.leave <= 0) e.life = 0
        continue
      }
      const k = e.kind
      const d = dist(e, p)
      e.age += dt
      e.fire -= dt
      if (e.fire > 0 && (e.kind === 5 || e.kind === 7 || e.kind === 8)) e.fire = 0
      e.slow -= dt
      e.fragile -= dt
      e.flash -= dt
      if (e.impact > 0) e.impact = Math.max(0, e.impact - dt)
      e.wait -= dt
      if (e.squish > 0) e.squish = Math.max(0, e.squish - dt)
      if (e.kbCd > 0) e.kbCd = Math.max(0, e.kbCd - dt)
      if (e.kbResistTimer > 0) {
        e.kbResistTimer -= dt
        if (e.kbResistTimer <= 0) e.kbResist = 0
      }
      if (e.cutTimer > 0) e.cutTimer = Math.max(0, e.cutTimer - dt)
      if (e.chemCd > 0) e.chemCd = Math.max(0, e.chemCd - dt)
      if (e.reactCd > 0) e.reactCd = Math.max(0, e.reactCd - dt)
      let kbSliding = false
      const inQueue = e.mark === 1
      if (e.kbx !== 0 || e.kby !== 0) {
        const kbSpd = Math.hypot(e.kbx, e.kby)
        const kbCap = e.kbCap > 460 ? e.kbCap : 460
        if (kbSpd > kbCap) {
          e.kbx = (e.kbx / kbSpd) * kbCap
          e.kby = (e.kby / kbSpd) * kbCap
        }
        const nextX = e.x + e.kbx * dt
        const nextY = e.y + e.kby * dt
        const clampedX = inQueue ? nextX : Math.max(-ARENA_HALF_W - 20, Math.min(ARENA_HALF_W + 20, nextX))
        const clampedY = inQueue ? nextY : Math.max(ARENA_MIN_Y - 10, Math.min(ARENA_MAX_Y + 20, nextY))
        const hitWall = clampedX !== nextX || clampedY !== nextY
        e.x = clampedX
        e.y = clampedY
        if (kbSpd > 110) {
          if (k < 5 && e.mark < 2) kbSliding = true
          // 老坛酸笋满级质变：击退滑行中撞墙或撞到其他食客触发 40 点碰撞伤害（不再互相叠加速度防链式飞出）
          if (e.kbCrash) {
            if (hitWall && e.life > 0) {
              e.kbCrash = false
              this.hit(e, 6, 40, true)
            } else {
              this.grid.around(e, e.r + 6, (other) => {
                if (!e.kbCrash || other === e || other.life <= 0 || other.kind === 8 || other.kind === 7) return
                e.kbCrash = false
                this.hit(other, 6, 40, true)
                if (e.life > 0) this.hit(e, 6, 40, true)
              })
            }
          }
        }
        const decay = Math.exp(-9.5 * dt)
        e.kbx *= decay
        e.kby *= decay
        if (kbSpd < 8) {
          e.kbx = e.kby = 0
          e.kbCrash = false
          e.kbCap = 0
        }
      }
      if (k === 8) continue
      // 2.5 群体软碰撞推挤分离（零闭包空间网格分离，消除后期每帧 90 次闭包 GC 抖动）
      if (k < 6 && !inQueue) {
        this.grid.separate(e, dt, ARENA_HALF_W, ARENA_MIN_Y, ARENA_MAX_Y)
      }

      // 神秘美食探子（VIP）：绕玩家外围环形跑，超时撤离
      if (k === 9) {
        e.life -= dt
        if (e.life <= 0) continue
        const toP = aim(p, e)
        const desiredR = 230
        const curR = Math.sqrt(d)
        const radial = curR < desiredR ? 0.55 : curR > desiredR + 60 ? -0.55 : 0
        const tangent = toP + Math.PI / 2 - radial
        move(e, tangent, dt * ENEMY_STATS[9][1])
        e.x = Math.max(-ARENA_HALF_W + 40, Math.min(ARENA_HALF_W - 40, e.x))
        e.y = Math.max(ARENA_MIN_Y + 30, Math.min(ARENA_MAX_Y - 40, e.y))
        continue
      }

      // Boss 2.0 双阶段逻辑
      if (k === 7) {
        if (this.bossPhase === 1 && e.hp <= e.maxHp * 0.5) {
          this.bossPhase = 2
          this.sound('boss_phase')
          this.pulse(3.2)
          this.bossInvuln = 1.5 // 1.5 秒狂暴转场无敌保护，防止高爆发直接蒸发跳过二阶段演出
          this.rivalSay(this.city.bossTauntPhase2)
          this.faceAt = this.clock + 0.9
          this.say(this.cityId === 'chengdu' ? '班主变脸！看准地上的圈' : this.cityId === 'wuhan' ? '挑面连拍！从亮线间穿过' : this.rivalName + '二阶段！躲聚光灯打辣油桶')
          this.spotlights = this.cityId === 'chengdu' ? [] : [
            { x: e.x - 160, y: e.y, r: 68 },
            { x: e.x + 160, y: e.y, r: 68 },
          ]
          this.bossBarrelCd = 2.0
        }
        // 冲锋 + 召唤随从（限制远程拍客总量不超过 3 只，避免 Boss 战弹幕塞满屏幕）
        if (e.age >= e.next && (!this.difficulty || (this.cameraShot?.mode !== 'sweep' && e.wait <= 0))) {
          e.next += this.bossPhase === 2 ? 6.0 : 7.0
          e.wait = 0.85
          e.dash = 0.8
          e.angle = aim(e, p)
          this.summonFans(e)
        }
        // 普通难度半血后才展开五连弹幕
        this.bossBulletCd -= dt
        if (!this.enraged && this.bossPhase === 2 && this.bossInvuln <= 0 && e.hp <= e.maxHp * 0.25) {
          this.enraged = true
          this.tauntTime = 0
          this.say(this.rivalName + '狂暴！从亮线之间穿过')
          this.sound('boss_phase')
        }
        // 最后一刻提前锁住扇面，左右错位轮换。已来不及给足预警的旧一轮仍按原瞄准发射。
        if ((this.enraged || (this.cityId === 'wuhan' && this.bossPhase === 2)) && this.volleyAim === undefined && this.bossBulletCd > 0.45 && this.bossBulletCd <= 0.65) {
          this.volleyAim = aim(e, p) + this.volleySide * this.volleySpread * 0.5
          this.volleySide *= -1
        }
        if (this.bossBulletCd <= 0) {
          const pressure = BOSS_PRESSURE[this.difficulty]
          this.bossBulletCd = pressure.volley - (this.bossPhase === 2 ? 1 : 0)
          const ba = this.volleyAim ?? aim(e, p)
          this.volleyAim = undefined
          const count = this.difficulty === 0 && this.bossPhase === 1 ? 1 : 2
          for (let lane = -count; lane <= count; lane++) {
            const da = lane * this.volleySpread
            this.fireBullet(e, ba + da, 230, 14, 3.2, pressure.bullet, 'boss')
          }
        }
        // 二阶段场边每 10 秒刷 2 个爆香辣油桶
        if (this.bossPhase === 2) {
          this.bossBarrelCd -= dt
          if (this.bossBarrelCd <= 0) {
            this.bossBarrelCd = 10
            for (let j = 0; j < 2; j++) {
              const ba = rand(TAU)
              const bx = Math.max(-ARENA_HALF_W + 90, Math.min(ARENA_HALF_W - 90, p.x + Math.cos(ba) * 240))
              const by = Math.max(ARENA_MIN_Y + 70, Math.min(ARENA_MAX_Y - 90, p.y + Math.sin(ba) * 240))
              const barrel = this.guests.add(8, bx, by)
              barrel.hp = barrel.maxHp = ENEMY_STATS[8][0]
              barrel.r = ENEMY_STATS[8][5]
            }
          }
        }
      }

      // 精英大胃王：每 4.8 秒发射 3 连慢速远程弹，禁止站桩白嫖精英
      if (k === 5 && e.age >= (e.next || 2.8) && d <= 420 ** 2) {
        e.next = e.age + 4.8
        const ba = aim(e, p)
        for (const da of [-0.24, 0, 0.24]) {
          if (this.enemyBullets.length < 36) {
            this.fireBullet(e, ba + da, 195, 12, 3.0, this.difficulty === 2 ? 15 : 11, 'boss')
          }
        }
      }

      // 打卡拍客（安全阀 2：全局开火节拍令牌 + 0.7s 举自拍杆蓄力预警 + 同屏闪光弹硬上限 4 颗）
      if (k === 2 && e.mark === 0 && d <= 320 ** 2) {
        if (e.dash > 0) {
          e.dash -= dt
          if (e.dash <= 0) {
            const flashCount = this.flashCount()
            if (flashCount < 4) {
              const spd = 205
              this.fireBullet(e, e.angle, spd, 11, 2.5, this.difficulty === 2 ? 13 : 9, 'flash')
            }
          }
        } else if (e.age >= (e.next || 1.2) && this.flashGlobalCd <= 0) {
          const flashCount = this.flashCount()
          if (flashCount < 4) {
            e.next = e.age + 4.5
            e.wait = SELFIE.hold
            e.dash = SELFIE.windup
            e.angle = aim(e, p)
            this.flashGlobalCd = 1.6 // 全局开火节拍：同屏绝不齐射封路
          }
        }
      }
      if (k === 2 && e.wait > 0 && d <= SELFIE.range ** 2 && angleDiff(aim(e, p), e.angle) <= SELFIE.halfAngle) {
        this.applyBlind(0.35)
      }

      if (e.mark === 1 && e.fire <= 0) {
        const slowMul = e.slow > 0 ? 0.72 : 1
        move(e, e.angle, dt * ENEMY_STATS[0][1] * waveSpeedScale * slowMul)
        if (this.queueLeftMap(e)) e.life = 0
        if (e.life > 0 && dist(e, p) < (e.r + 33) ** 2) {
          const dmgScale = 1 + 0.15 * (this.time / 60)
          damage = Math.max(damage, ENEMY_STATS[0][2] * dmgScale)
        }
        continue
      }
      if (e.fire > 0) {
        move(e, e.angle, dt * 340)
        this.grid.around(e, e.r, (b) => {
          if (e !== b && !e.hits.has(b) && b.kind !== 8) {
            e.hits.add(b)
            if (this.hasHex(78)) b.kbCap = Math.max(b.kbCap, 560)
            this.knockback(b, aim(e, b), this.hasHex(78) ? 85 : 70, true)
            this.hit(b, 0, this.hasHex(37) ? 22 : 14, true)
          }
        })
        if (e.mark === 1 && this.queueLeftMap(e)) e.life = 0
      } else if (e.wait <= 0) {
        if (k === 4 || (k === 7 && e.dash > 0)) {
          move(e, e.angle, dt * (k === 4 ? 525 : 680))
          e.dash -= dt
          if (k === 4) {
            // 2.0 催单骑手冲锋撞飞沿途食客，撞辣油桶触发 2 倍超级爆燃！
            this.grid.around(e, e.r + 12, (b) => {
              if (b === e || b.life <= 0) return
              if (b.kind === 8) {
                this.detonateBarrel(b, true)
                e.life = 0
              } else if (b.kind < 5 && !e.hits.has(b)) {
                e.hits.add(b)
                move(b, aim(e, b), 55)
                if (b.y < ARENA_MIN_Y - 10) b.y = ARENA_MIN_Y - 10
              }
            })
            if (e.age > 4.8) e.life = 0
          }
        } else if (!kbSliding) {
          const slowMul = e.slow > 0 ? 0.72 : 1
          let heading = aim(e, p)
          let pace = ENEMY_STATS[k][1]
          if (this.cityId === 'wuhan' && !e.mark) {
            // 赶路人边跑边停下吃面，晨练客绕扇步切入。排队长龙和评审团保持原路线。
            if (k === 0) pace *= e.age % 2.4 < 1.8 ? 1.2 : 0.4
            if (k === 1 && d > 100 ** 2) heading += (e.id % 2 ? 1 : -1) * (e.age % 2 < 1 ? 0.58 : -0.58)
          }
          move(e, heading, dt * pace * waveSpeedScale * slowMul)
          if (d > 720 ** 2 && k !== 7) {
            // 远怪实时回收到当前视口边缘，绝不浪费怪池配额
            this.placeOnViewportRing(e, rand(TAU))
          }
        }
      }
      if (e.y < ARENA_MIN_Y - 10) e.y = ARENA_MIN_Y - 10
      if (dist(e, p) < (e.r + 33) ** 2) {
        const dmgScale = (1 + 0.15 * (this.time / 60)) * (this.difficulty === 2 && this.time >= 150 ? 1.18 : 1)
        damage = Math.max(damage, ENEMY_STATS[k][2] * dmgScale)
      }
    }

    this.stepCamera(dt)
    if (this.result || this.pendingRevive) return

    // 更新 Boss 差评弹幕
    for (let idx = this.enemyBullets.length - 1; idx >= 0; idx--) {
      const b = this.enemyBullets[idx]
      b.life -= dt
      b.x += b.vx * dt
      b.y += b.vy * dt
      if (b.life <= 0) {
        recycleAt(this.enemyBullets, idx, this.freeBullets)
        continue
      }
      if (dist(b, p) < (b.r + 24) ** 2) {
        b.life = 0
        recycleAt(this.enemyBullets, idx, this.freeBullets)
        if (this.dashInvuln <= 0 && this.bulletHurtCd <= 0) {
          this.bulletHurtCd = this.difficulty === 0 ? 0.5 : 0.2
          this.damagePlayer(b.dmg || 10)
          this.applyBlind(b.kind === 'flash' ? 1.0 : 1.5)
          if (this.result) return
        }
      }
    }

    if (this.cityId === 'chengdu' && this.boss && this.bossPhase === 2) {
      this.changeFace(dt, this.boss)
      if (this.result || this.pendingRevive) return
    }
    // 更新 Boss 二阶段追踪聚光灯
    for (const sp of this.spotlights) {
      const a = aim(sp, p)
      const pressure = BOSS_PRESSURE[this.difficulty]
      move(sp, a, dt * pressure.lightSpeed)
      if (dist(sp, p) <= sp.r ** 2 && this.spotlightDmgCd <= 0) {
        this.spotlightDmgCd = this.difficulty === 0 ? 0.65 : 0.4
        this.damagePlayer(pressure.lightDamage)
        if (this.result) return
      }
    }

    if (damage && this.hurt <= 0 && this.dashInvuln <= 0) {
      this.hurt = gingerHurtGrace(this.passives[9] || 0) + (this.difficulty === 0 ? 0.15 : 0)
      const contactScale = this.time < 10 ? 0.55 : this.difficulty === 0 ? 0.85 : 1
      this.damagePlayer(damage * 0.34 * contactScale)
      if (this.result) return
    }

    this.attack(dt)
    if (this.result) return

    // 2.5 实时检测「完美颠勺」高光预警（让玩家自然捕捉完美颠勺时机）
    this.canPerfectDash = false
    if (this.dashCd <= 0) {
      for (const e of this.guests.items) {
        if (e.life <= 0 || e.leave > 0) continue
        const isDanger = (e.kind === 4 && e.wait <= 0) || (e.kind === 7 && e.dash > 0) || e.kind === 8
        if (isDanger && dist(e, p) <= 215 ** 2) {
          this.canPerfectDash = true
          break
        }
      }
      if (!this.canPerfectDash) {
        for (const b of this.enemyBullets) {
          if (dist(b, p) <= 185 ** 2) {
            this.canPerfectDash = true
            break
          }
        }
      }
    }

    const xpPickupR = this.xpPickupRadius
    const pickupR = this.pickupRadius(this.difficulty === 0 ? 206 : 164, ITEM_PICKUP_PER_LEVEL)
    const xpMul =
      (this.level < 11 ? (this.difficulty === 0 ? 1.45 : 1.15) : 1) *
      (1 + 0.08 * (this.save.mods[4] || 0)) *
      (this.hasHex(95) ? 1.18 : 1) *
      (1 + 0.07 * (this.passives[15] || 0)) *
      (this.goldenHour ? 1.35 : 1)

    for (const q of this.loot.items) {
      if (this.result) return
      // 无尽局不能永久积攒遗落在远处的宝箱、磁铁或增益。
      if (this.endlessRound && (q.age += dt) >= 60 && !q.wait) {
        q.life = 0
        continue
      }
      // 掉落物初始弹跳滑行衰减
      if (q.vx !== 0 || q.vy !== 0) {
        q.x += q.vx * dt
        q.y += q.vy * dt
        const dcy = Math.max(0, 1 - dt * 6.5)
        q.vx *= dcy
        q.vy *= dcy
        if (Math.abs(q.vx) + Math.abs(q.vy) < 6) q.vx = q.vy = 0
      }
      const d = dist(q, p)
      if (q.kind === LOOT_BUFF || !q.magnetic) {
        if (q.label === 'cat_bell') q.life -= dt
        q.next = Math.max(0, q.next - dt)
        if (q.wait > 0) q.wait = Math.max(0, q.wait - dt)
        const reach = pickupR * BUFF_PICKUP_RATIO * (q.label !== 'cat_bell' && this.save.mods[2] >= 4 ? 1.2 : 1)
        if (q.life > 0 && q.wait <= 0 && d < reach * reach) {
          if (q.label === 'cat_bell') {
            this.heal(5)
            this.pickupSpeedBuff = 1.5
            this.shatterBullets(p.x, p.y, 130)
            if (this.hasHex(97)) this.shield = Math.min(MAX_SHIELD, this.shield + 5)
            if ((this.passives[8] || 0) >= 3) this.splashBrush()
            this.sound('boom')
            this.onEffect('boom', p.x, p.y, this.starterWeapon)
            this.popup(p, '招财爆破 +5', '#ffe066')
            const blastDmg = 95 + 5 * Math.min(20, this.level)
            this.grid.around(p, 175, (e) => {
              if (e.kind === 8) return
              this.hit(e, this.starterWeapon, blastDmg, true)
              if (e.life > 0 && e.leave <= 0) this.knockback(e, aim(p, e), 58, true)
            })
          } else {
            this.effects.pickup(this, q.label)
            if (this.passives[7] >= 3) this.pickupSpeedBuff = 1.5
            if (this.characterId === 5 && this.bellTimer > 0) {
              this.heal(4)
              this.onEffect('dash', p.x, p.y, this.starterWeapon)
              this.grid.around(p, 155, e => {
                if (e.kind === 8) return
                this.hit(e, this.starterWeapon, 55 + 4 * Math.min(20, this.level), true)
                if (e.life > 0 && e.leave <= 0) this.knockback(e, aim(p, e), 55, true)
              })
            }
          }
          this.buffPicked++
          q.life = 0
        }
        continue
      }
      // 磁铁必须亲自靠近，不能被其他磁铁、橘猫或全屏技能代捡。
      if (q.kind === 3) {
        if (d < 56 ** 2) {
          q.life = 0
          this.collectMagnet()
        }
        continue
      }
      const pullR = q.kind === 0 ? xpPickupR : pickupR
      if (!q.wait && (this.cat > 0 || this.magnet > 0 || d < pullR ** 2)) {
        q.wait = 1
        q.pullDelay = 0.34 // 先弹出尸体再回吸，掉落在人群上能被看见
      }
      if (!q.wait) continue
      if (q.pullDelay > 0) {
        q.pullDelay -= dt
        move(q, aim(p, q), dt * 260)
        continue
      }
      if (d < 32 ** 2) {
        if (!q.kind) {
          this.xp += q.power * xpMul
          this.sound('pickup_xp')
          this.onEffect('pickup_xp', p.x, p.y)
          if (this.passives[7] >= 3) this.pickupSpeedBuff = 1.5
        } else if (q.kind === 1) {
          const gained = this.scaleCoins(q.power)
          this.coins += gained
          if (this.coins > (this.save.bestCoins || 0)) this.save.bestCoins = this.coins
          if (this.coins >= 350) this.save.chefs[5] = true
          const frost = this.passives[15] || 0
          if (frost >= 3 && this.frostCd <= 0) {
            const steps = Math.floor(this.coins / 80)
            if (steps > this.frostSteps) {
              this.frostSteps = steps
              this.frostCd = 3
              for (let wi = 0; wi < WEAPON_COUNT; wi++) this.cool[wi] = Math.max(0, this.cool[wi] - 0.5)
            }
          }
          this.sound('pickup_coin')
          this.onEffect('pickup_coin', p.x, p.y)
          if (this.passives[7] >= 3) this.pickupSpeedBuff = 1.5
        } else if (q.kind === 2) {
          this.boxes++
          this.sound('pickup_chest')
        } else {
          this.heal(q.power)
          this.sound('pickup_chest')
          this.popup(p, `+${q.power} 耐心`, '#4ade80')
        }
        q.life = 0
      } else move(q, aim(q, p), Math.min(Math.sqrt(d), dt * (700 + Math.sqrt(d) * 3)))
    }
    for (const t of this.texts.items) {
      t.life -= dt
      t.y -= dt * 80
    }
    this.guests.sweep()
    this.shots.sweep()
    this.loot.sweep()
    this.texts.sweep()
    if (!this.result && !this.pendingRevive && (this.challenge || this.pendingEvent)) this.stepEvent()
    if (!this.pendingRevive) this.offer()
  }
}
