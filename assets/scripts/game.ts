export const WEAPON_COUNT = 8
export const MAX_SLOTS = 4

export const dishes = [
  '炭火烤串签',
  '小笼包蒸笼',
  '牛油火锅汤勺',
  '手打牛肉丸',
  '铁板烤冷面铲',
  '长嘴壶工夫茶',
  '臭豆腐螺蛳粉',
  '糖画转盘',
]

/** 局内招牌套餐（超武进化）名称 */
export const packageNames = [
  '烤串爆香套餐',
  '醋香蒸笼套餐',
  '九宫格沸腾套餐',
  '沙茶弹丸套餐',
  '东北满汉大冷面',
  '凤凰单丛茶瀑',
  '十里飘香核爆碗',
  '非遗金龙糖画',
]

export const packageEffects = [
  '满级后扇形烤串360度高频暴雨散射，命中附带小饼击退',
  '满级后蒸笼变为双环高速旋转，命中溅射汤汁减速 30%',
  '满级后红油池连成九宫格沸腾锅，持续高额投喂触发爆香',
  '满级后弹丸每次弹射递增伤害，第 5 次弹射爆金币并范围爆香',
  '巨型烤冷面皮全屏往返横扫清场，去程返程双倍穿透投喂',
  '3 道旋转高压茶瀑横扫全场，对精英与 Boss 额外 +40% 投喂',
  '超大范围香气冲击波强力击退食客，并附加 4 秒「真香」易伤',
  '召唤金色非遗糖龙高速游走寻敌，连环自动投喂甜党暴击',
]

export const packageLore = [
  '淄博小饼卷烤串，趁热一口咬下。',
  '陈醋提鲜，蟹黄汤包汤汁溅开满街香。',
  '重庆九宫格火锅越煮越香，锅气连成一片。',
  '潮汕牛肉丸配沙茶，弹到第五下就爆香。',
  '东北街头铁板滋啦作响，加蛋加肠刷酱卷成满汉大冷面。',
  '潮汕工夫茶一壶三杯高冲低斟，茶香随热雾漫过整条街。',
  '闻着上头吃着真香，老坛酸笋配现炸臭豆腐一口入魂。',
  '一勺热糖在石板飞舞成形，非遗金龙糖画是夜市最亮眼的绝活。',
]

export const spices = [
  '孜然辣椒面',
  '陈醋碟',
  '二荆条干辣椒',
  '秘制沙茶酱',
  '蒜蓉甜辣酱',
  '紫砂茶宠',
  '老坛酸笋',
  '琥珀麦芽糖',
]

export const effects = [
  '冷却缩短 8%',
  '投喂范围 +12%',
  '投喂量 +12%',
  '暴击 +8% · 弹速 +10%',
  '穿透弹射 +1 · 移速 +5%',
  '暴伤 +15% · 打Boss +15%',
  '锅气获取 +20% · 击退加强',
  '拾取范围 +18% · 升级回血 +8',
]

export const mods = ['炉灶火力', '防滑车轮', '叫卖大喇叭', '招牌稳固']
export const benefits = ['投喂量 +5%', '移速 +4%', '拾取范围 +15%', '耐心上限 +15']
export const MOD_COSTS = [30, 80, 150, 260, 400]

export type HexTier = 'silver' | 'gold' | 'prism'

export interface IHexAugment {
  id: number
  tier: HexTier
  name: string
  desc: string
}

export const HEX_AUGMENTS: IHexAugment[] = [
  // 白银海克斯 (27..30)
  { id: 27, tier: 'silver', name: '轻便小推车', desc: '移速 +15% · 拾取范围 +25%' },
  { id: 28, tier: 'silver', name: '加量不加价', desc: '全菜品投喂伤害 +18%' },
  { id: 29, tier: 'silver', name: '备用酸梅汤', desc: '耐心上限 +25 并回血 40' },
  { id: 30, tier: 'silver', name: '旺火煤气罐', desc: '锅气 +35% · 全攻速 +10%' },
  // 黄金海克斯 (31..34)
  { id: 31, tier: 'gold', name: '铁板重击', desc: '暴击率 +20% · 暴击击退顿帧' },
  { id: 32, tier: 'gold', name: '老顾客回头', desc: '每喂饱 12 人爆 15 金币红包' },
  { id: 33, tier: 'gold', name: '加辣不手软', desc: '辣味伤害 +35% · 井盖更持久' },
  { id: 34, tier: 'gold', name: '顺风大磁铁', desc: '每 12 秒自动全屏吸取经验' },
  // 棱彩海克斯 (35..38)
  { id: 35, tier: 'prism', name: '吃饱二次爆香', desc: '食客吃饱原地炸香投喂周围' },
  { id: 36, tier: 'prism', name: '飞签一分二', desc: '投射物命中分裂 2 根追击签' },
  { id: 37, tier: 'prism', name: '全街辣味传染', desc: '所有食客吃辣都有概率喷火乱撞' },
  { id: 38, tier: 'prism', name: '爆单永动机', desc: '锅气翻倍 · 爆单降落全屏金币雨' },
]

export const HEX_NAMES = HEX_AUGMENTS.map((h) => h.name)
export const HEX_DESCS = HEX_AUGMENTS.map((h) => h.desc)

const TAUNTS = ['老板快点！', '排这么久？', '就这手艺？', '好饿啊！', '多放点辣！', '先拍个照']
const PRAISES = ['真香！再来十串！', '绝了！五星好评！', '香迷糊了！', '老板加微信！']

export const lore = [
  '山东淄博的小饼卷上烤肉、葱段和蘸料，趁热一口咬下。',
  '江南的蟹黄汤包皮薄汤足，吃时先开小口，慢慢吸汤。',
  '重庆火锅用井字格分开食材，毛肚快烫，牛肉慢煮。',
  '潮汕师傅反复捶打鲜牛肉，做出的肉丸弹韧多汁。',
  '黑龙江密山发源的铁板烤冷面，酸甜咸辣交织是东北夜宵灵魂。',
  '广东潮汕工夫茶讲究高冲低斟与凤凰单丛回甘，越夜越提神。',
  '湖南臭豆腐与广西螺蛳粉强强联手，香气十里之外就勾住食客。',
  '川渝非遗糖画以铜勺作笔、糖浆作墨，片刻就能绘出金龙瑞兽。',
]

export const names = [
  '下班打工人',
  '大学生特种兵',
  '打卡拍客',
  '怕辣星人',
  '催单骑手',
  '深夜大胃王',
  '流浪橘猫',
  '毒舌探店博主',
  '爆香辣油桶',
]

export const BOSS_MAX_HP = 6500

export interface IMilestone {
  id: number
  title: string
  reward: number
  target: number
  progress: (s: Save) => number
}

export const MILESTONES: IMilestone[] = [
  { id: 0, title: '累计喂饱 50 名食客', reward: 50, target: 50, progress: (s) => s.totalFed },
  { id: 1, title: '累计触发 2 次满街飘香', reward: 80, target: 2, progress: (s) => s.totalBursts },
  { id: 2, title: '合成点亮 1 道招牌套餐', reward: 120, target: 1, progress: (s) => s.book.filter(Boolean).length },
  { id: 3, title: '喂服 500 万粉毒舌博主', reward: 200, target: 1, progress: (s) => s.wins },
]

const stats = [
  [24, 80, 6, 10, 2, 24],
  [18, 120, 5, 12, 3, 22],
  [55, 62, 8, 20, 5, 26],
  [38, 88, 6, 18, 4, 24],
  [44, 178, 12, 25, 6, 25],
  [460, 72, 15, 100, 30, 39],
  [40, 90, 0, 0, 0, 21],
  [BOSS_MAX_HP, 95, 20, 0, 0, 54],
  [32, 0, 0, 0, 0, 26],
]

export const TAU = Math.PI * 2
const rand = (n: number) => Math.random() * n
export type Point = { x: number; y: number }
export const dist = (a: Point, b: Point) => (a.x - b.x) ** 2 + (a.y - b.y) ** 2
const aim = (a: Point, b: Point) => Math.atan2(b.y - a.y, b.x - a.x)
function move(p: Point, a: number, d: number) {
  p.x += Math.cos(a) * d
  p.y += Math.sin(a) * d
}

function pointSegDistSq(px: number, py: number, ax: number, ay: number, bx: number, by: number) {
  const vx = bx - ax
  const vy = by - ay
  const lenSq = vx * vx + vy * vy || 1
  const t = Math.max(0, Math.min(1, ((px - ax) * vx + (py - ay) * vy) / lenSq))
  const dx = px - (ax + vx * t)
  const dy = py - (ay + vy * t)
  return dx * dx + dy * dy
}

class Thing {
  x = 0
  y = 0
  kind = 0
  hp = 0
  r = 0
  life = 0
  age = 0
  angle = 0
  wait = 0
  fire = 0
  slow = 0
  fragile = 0
  flash = 0
  next = 0
  dash = 0
  hits = new Set<Thing>()
  label = ''
  taunt = ''
  color = ''
  power = 0
  id = 0
}

class Pool {
  items: Thing[] = []
  free: Thing[] = []
  serial = 0
  add(kind: number, x: number, y: number, life = 999) {
    const p = this.free.pop() ?? new Thing()
    p.id = ++this.serial
    p.kind = kind
    p.x = x
    p.y = y
    p.life = life
    p.hp = p.r = p.age = p.angle = p.wait = p.fire = p.slow = p.fragile = p.flash = p.next = p.dash = p.power = 0
    p.hits.clear()
    p.label = ''
    p.taunt = ''
    this.items.push(p)
    return p
  }
  sweep() {
    let n = 0
    for (const p of this.items) if (p.life > 0) this.items[n++] = p
    else this.free.push(p)
    this.items.length = n
  }
}

class SpatialGrid {
  cells = new Map<number, Thing[]>()
  spare: Thing[][] = []
  rebuild(list: Thing[]) {
    for (const a of this.cells.values()) {
      a.length = 0
      this.spare.push(a)
    }
    this.cells.clear()
    for (const p of list) {
      const k = Math.floor(p.x / 120) + Math.floor(p.y / 120) * 10000
      let a = this.cells.get(k)
      if (!a) this.cells.set(k, (a = this.spare.pop() ?? []))
      a.push(p)
    }
  }
  around(p: Point, r: number, fn: (e: Thing) => void) {
    const b = r + 55
    for (let y = Math.floor((p.y - b) / 120); y <= Math.floor((p.y + b) / 120); y++)
      for (let x = Math.floor((p.x - b) / 120); x <= Math.floor((p.x + b) / 120); x++) {
        const a = this.cells.get(y * 10000 + x)
        if (a) for (const e of a) if (e.life > 0 && dist(p, e) <= (r + e.r) ** 2) fn(e)
      }
  }
}

export function restore(raw: string | null) {
  let data: Record<string, unknown> = {}
  try {
    const parsed = JSON.parse(raw || '{}')
    if (parsed && typeof parsed === 'object') data = parsed
  } catch {}
  const modsData = Array.isArray(data.mods) ? data.mods : []
  const bookData = Array.isArray(data.book) ? data.book : []
  const claimedData = Array.isArray(data.claimed) ? data.claimed : []
  const num = (v: unknown) => (typeof v === 'number' && Number.isSafeInteger(v) && v > 0 ? v : 0)
  return {
    coins: num(data.coins),
    wins: num(data.wins),
    totalFed: num(data.totalFed),
    totalBursts: num(data.totalBursts),
    mods: [0, 1, 2, 3].map((i) => Math.min(5, Math.max(0, Number(modsData[i]) | 0))),
    book: Array.from({ length: WEAPON_COUNT }, (_, i) => bookData[i] === true),
    claimed: [0, 1, 2, 3].map((i) => claimedData[i] === true),
  }
}

export type Save = ReturnType<typeof restore>
export function claimMilestone(s: Save, i: number) {
  const m = MILESTONES[i]
  if (!m || s.claimed[i] || m.progress(s) < m.target) return false
  s.claimed[i] = true
  s.coins += m.reward
  return true
}
export function modCost(lv: number) {
  return MOD_COSTS[Math.min(MOD_COSTS.length - 1, Math.max(0, lv))]
}
export function buy(s: Save, i: number) {
  const cost = modCost(s.mods[i])
  if (s.mods[i] >= 5 || s.coins < cost) return false
  s.coins -= cost
  s.mods[i]++
  return true
}

export type EffectKind = 'hit' | 'crit' | 'fed' | 'fever' | 'boom' | 'hurt' | 'evo'
export type SoundEvent =
  | 'hit_0'
  | 'hit_1'
  | 'hit_2'
  | 'hit_3'
  | 'hit_4'
  | 'hit_5'
  | 'hit_6'
  | 'hit_7'
  | 'crit'
  | 'fed'
  | 'pickup_xp'
  | 'pickup_coin'
  | 'pickup_chest'
  | 'pickup_magnet'
  | 'hex_reveal_silver'
  | 'hex_reveal_gold'
  | 'hex_reveal_prism'
  | 'hex_select_silver'
  | 'hex_select_gold'
  | 'hex_select_prism'
  | 'hex_reroll'
  | 'fever'
  | 'boom'
  | 'hurt'
  | 'finish'

export class Game {
  player = { x: 0, y: 0 }
  height = 1334
  time = 0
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
  gotCat = false
  result = ''
  choices: number[] = []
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
  magnet = 0
  rush = 0
  seeded = false
  autoMag = 12
  hitstop = 0
  dashCd = 0
  dashTime = 0
  dashAngle = 0
  nextBarrel = 14
  hexes = Array.from({ length: 12 }, () => false)
  weapons = [1, 0, 0, 0, 0, 0, 0, 0]
  passives = [0, 0, 0, 0, 0, 0, 0, 0]
  output = [0, 0, 0, 0, 0, 0, 0, 0]
  cool = [0, 0, 0, 0, 0, 0, 0, 0]
  guests = new Pool()
  shots = new Pool()
  loot = new Pool()
  texts = new Pool()
  grid = new SpatialGrid()
  vents: Point[] = []
  hot = false
  spin = 0
  spawnIn = 0
  nextCat = 120
  wave = 0
  boss?: Thing
  hurt = 0

  constructor(
    public save: Save,
    public sound = (_id: number | SoundEvent) => {},
    public persist = () => {},
    public onEffect = (_kind: EffectKind, _x: number, _y: number, _weaponIdx?: number) => {},
    starterWeapon = 0
  ) {
    this.max = this.hp = 100 + 15 * save.mods[3]
    const sw = Math.max(0, Math.min(WEAPON_COUNT - 1, starterWeapon | 0))
    this.weapons = Array.from({ length: WEAPON_COUNT }, (_, i) => (i === sw ? 1 : 0))
  }

  tierOf(cid: number): HexTier {
    if (cid < WEAPON_COUNT) return 'gold'
    if (cid < WEAPON_COUNT * 2) return 'silver'
    if (cid < WEAPON_COUNT * 3) return 'prism'
    if (cid === WEAPON_COUNT * 3) return 'silver'
    if (cid === WEAPON_COUNT * 3 + 1) return 'gold'
    if (cid === WEAPON_COUNT * 3 + 2) return 'prism'
    return HEX_AUGMENTS[cid - 27]?.tier ?? 'silver'
  }

  get need() {
    return 22 + 12 * (this.level - 1)
  }
  get range() {
    return 1 + 0.12 * this.passives[1]
  }
  get equippedWeapons() {
    return this.weapons.filter((lv) => lv > 0).length
  }
  get equippedPassives() {
    return this.passives.filter((lv) => lv > 0).length
  }
  get ace() {
    const i = this.output.indexOf(Math.max(...this.output))
    return this.weapons[i] > 5 ? packageNames[i] : dishes[i]
  }
  get title() {
    if (this.result === '夜市销冠' && this.gotCat) return '猫猫守护神'
    const spicyOut = this.output[0] + this.output[2] + this.output[6]
    const totalOut = this.output.reduce((a, b) => a + b, 0)
    if (spicyOut > totalOut * 0.6 && this.fed >= 20) return '川渝辣椒终结者'
    if (this.output[7] > totalOut * 0.45 && this.fed >= 20) return '非遗糖画传人'
    if (this.bursts >= 3) return '满街爆单王'
    if (this.gotCat) return '橘猫御用厨神'
    if (this.result === '夜市销冠') return '今夜夜市销冠'
    if (this.fed >= 120) return '深夜颠勺大师'
    return '夜市新锐摊主'
  }

  say(s: string) {
    this.notice = s
    this.messageTime = 2.4
  }
  rivalSay(s: string) {
    this.tauntBanner = s
    this.tauntTime = 4.2
  }
  popup(p: Point, s: string, color = '#ffdd68', kind = -1) {
    const t = this.texts.add(kind, p.x, p.y, 0.75)
    t.label = s
    t.color = color
  }

  private rollChoices(exclude: number[] = []) {
    const wSlots = this.equippedWeapons
    const pSlots = this.equippedPassives
    const out: number[] = []

    // 1. 必出已满足条件的招牌套餐超武进化
    for (let i = 0; i < WEAPON_COUNT; i++) {
      if (this.weapons[i] === 5 && this.passives[i]) out.push(i + WEAPON_COUNT * 2)
    }

    // 2. 固定里程碑海克斯专场（模仿金铲铲 2-1 / 3-2 / 4-2：Lv.2 白银、Lv.5 黄金、Lv.8 棱彩，不稀释普通升级）
    const pickHexTier = (tier: HexTier) =>
      HEX_AUGMENTS.filter((h, idx) => h.tier === tier && !this.hexes[idx] && !exclude.includes(h.id)).map((h) => h.id)
    if (!this.chest && out.length === 0 && (this.level === 2 || this.level === 5 || this.level === 8)) {
      const targetTier: HexTier = this.level === 2 ? 'silver' : this.level === 5 ? 'gold' : 'prism'
      const tierPool = pickHexTier(targetTier)
      const hexOut: number[] = []
      while (hexOut.length < 3 && tierPool.length) hexOut.push(...tierPool.splice(Math.floor(rand(tierPool.length)), 1))
      if (hexOut.length === 3) return hexOut
    }

    // 3. 普通升级与精英宝箱：智能构筑保底（优先推已装备主菜升级或对应搭档调料，防止卡池稀释）
    const priority: number[] = []
    const normal: number[] = []
    for (let i = 0; i < WEAPON_COUNT; i++) {
      if (this.weapons[i] > 0 && this.weapons[i] < 5) priority.push(i)
      else if (this.weapons[i] === 0 && wSlots < MAX_SLOTS) normal.push(i)

      const isPartner = this.weapons[i] > 0
      if (this.passives[i] > 0 && this.passives[i] < 3) priority.push(i + WEAPON_COUNT)
      else if (this.passives[i] === 0 && pSlots < MAX_SLOTS) (isPartner ? priority : normal).push(i + WEAPON_COUNT)
    }

    // 精英宝箱额外混入 1 张棱彩/黄金海克斯
    if (this.chest && out.length < 3) {
      const hPool = [...pickHexTier('prism'), ...pickHexTier('gold')]
      if (hPool.length) out.push(hPool[Math.floor(rand(hPool.length))])
    }

    // 至少保底 1 张已有主菜升级或搭档调料
    const freshPrio = priority.filter((x) => !exclude.includes(x) && !out.includes(x))
    if (out.length < 3 && freshPrio.length) {
      out.push(...freshPrio.splice(Math.floor(rand(freshPrio.length)), 1))
    }

    // 其余卡位按 2.5 倍权重优先从已构筑池抽取
    const weighted: number[] = [...freshPrio, ...freshPrio, ...normal.filter((x) => !exclude.includes(x) && !out.includes(x))]
    const fallback = [...priority, ...normal].filter((x) => !out.includes(x))
    const takeUnique = (src: number[]) => {
      while (out.length < 3 && src.length) {
        const pick = src.splice(Math.floor(rand(src.length)), 1)[0]
        if (!out.includes(pick)) out.push(pick)
      }
    }
    takeUnique(weighted)
    takeUnique(fallback)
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
    if (this.result || this.choices.length || (!this.boxes && this.xp < this.need)) return
    this.chest = this.boxes > 0
    if (this.chest) this.boxes--
    else {
      this.xp -= this.need
      this.level++
      if (this.passives[7] > 0) this.hp = Math.min(this.max, this.hp + 8 * this.passives[7])
    }
    this.choices = this.rollChoices()
    this.playRevealSound()
  }

  reroll() {
    if (!this.choices.length || this.rerolls <= 0) return false
    this.rerolls--
    this.choices = this.rollChoices(this.choices)
    this.sound('hex_reroll')
    return true
  }

  choose(i: number) {
    if (!this.choices.includes(i)) return
    const tier = this.tierOf(i)
    this.sound(tier === 'prism' ? 'hex_select_prism' : tier === 'gold' ? 'hex_select_gold' : 'hex_select_silver')
    if (i < WEAPON_COUNT) this.weapons[i]++
    else if (i < WEAPON_COUNT * 2) this.passives[i - WEAPON_COUNT]++
    else if (i < WEAPON_COUNT * 3) {
      const idx = i - WEAPON_COUNT * 2
      this.weapons[idx] = 6
      this.save.book[idx] = true
      this.persist()
      this.onEffect('evo', this.player.x, this.player.y)
      this.say('招牌套餐：' + packageNames[idx] + '！')
    } else if (i === WEAPON_COUNT * 3) this.hp = Math.min(this.max, this.hp + 35)
    else if (i === WEAPON_COUNT * 3 + 1) this.coins += 50
    else if (i === WEAPON_COUNT * 3 + 2) this.ignite()
    else if (i >= 27 && i < 27 + HEX_AUGMENTS.length) {
      const h = i - 27
      this.hexes[h] = true
      if (h === 2) {
        this.max += 25
        this.hp = Math.min(this.max, this.hp + 40)
      }
      this.onEffect(tier === 'prism' ? 'evo' : 'crit', this.player.x, this.player.y)
      this.say(`获得强化：${HEX_AUGMENTS[h].name}！`)
    }
    this.choices = []
    this.offer()
  }

  ignite() {
    this.heat = 0
    this.fever = 8
    this.bursts++
    this.sound('fever')
    this.onEffect('fever', this.player.x, this.player.y)
    if (this.hexes[11]) {
      for (let i = 0; i < 12; i++) {
        const a = (TAU * i) / 12
        const c = this.loot.add(1, this.player.x + Math.cos(a) * 140, this.player.y + Math.sin(a) * 140)
        c.power = 4
      }
    }
    this.say('满街飘香！')
  }

  dash(ix = 0, iy = 0) {
    if (this.result || this.choices.length || this.dashCd > 0) return false
    this.dashCd = 5
    this.dashTime = 0.28
    this.hurt = Math.max(this.hurt, 0.36)
    if (ix !== 0 || iy !== 0) this.dashAngle = Math.atan2(iy, ix)
    this.sound('fever')
    this.onEffect('boom', this.player.x, this.player.y, 0)
    // 沿冲刺起点留下一滩猛火红油灼烧周围
    const fire = this.shots.add(2, this.player.x, this.player.y, 2.2)
    fire.r = 78 * this.range
    this.grid.around(this.player, 115, (e) => {
      if (e.life > 0) this.hit(e, 0, 32)
    })
    return true
  }

  finish(reason: string) {
    if (this.result) return
    this.result = reason
    this.save.coins += this.coins
    this.save.totalFed += this.fed
    this.save.totalBursts += this.bursts
    if (reason === '夜市销冠') this.save.wins++
    this.persist()
    this.sound('finish')
  }

  spawn(k: number, a = rand(TAU), offset = 0) {
    const p = this.player
    const e = this.guests.add(k, p.x, p.y)
    move(e, a, Math.min(410 / Math.abs(Math.cos(a)), (this.height / 2 + 40) / Math.abs(Math.sin(a))))
    move(e, a + Math.PI / 2, offset)
    const timeScale = k === 7 || k === 6 ? 1 : 1 + 0.12 * (this.time / 60)
    e.hp = Math.round(stats[k][0] * timeScale)
    e.r = stats[k][5]
    e.angle = aim(e, p)
    if (k < 5 && rand(1) < 0.25) e.taunt = TAUNTS[Math.floor(rand(TAUNTS.length))]
    if (k === 4) e.wait = 1
    if (k === 7) {
      this.boss = e
      e.next = 8
    }
    return e
  }

  schedule(dt: number) {
    const t = this.time
    const at = (s: number) => t >= s && t - dt < s
    this.wave = t < 60 ? 0 : t < 150 ? 1 : t < 240 ? 2 : t < 330 ? 3 : 4
    const cap = [35, 55, 80, 110, 60][this.wave]
    if (at(2)) this.rivalSay('听说这条街很难吃？5 分钟后我来直播打假！')
    if (at(90) || at(270)) {
      this.spawn(5)
      if (t > 200) this.spawn(5)
      this.say('深夜大胃王来了！')
    }
    if (at(this.nextCat)) {
      this.spawn(6)
      this.say('喂饱橘猫，帮你捡金币')
      this.nextCat += 100 + rand(40)
    }
    if (at(180)) {
      this.say('网红打卡潮 · 20 秒')
      this.rivalSay('直播间 50 万人在看，今天谁能接住我的流量？')
    }
    if (at(330)) {
      this.spawn(7)
      this.say('500 万粉探店博主来了！')
      this.rivalSay('镜头对准了，端出你的招牌菜！')
    }
    if (at(this.nextBarrel)) {
      this.nextBarrel += 18
      const ba = rand(TAU)
      const b = this.guests.add(8, this.player.x + Math.cos(ba) * 260, this.player.y + Math.sin(ba) * 260)
      b.hp = stats[8][0]
      b.r = stats[8][5]
    }
    if (Math.floor(t / 45) > Math.floor((t - dt) / 45)) {
      const a = rand(TAU)
      this.vents = [a, a + Math.PI].map((angle) => {
        const v = { ...this.player }
        move(v, angle, 135 + rand(145))
        return v
      })
      this.rush = 10
      this.say('爆单客流潮！踩井盖辣味翻倍！')
    }
    if (t % 45 >= (this.hexes[6] ? 28 : 15)) this.vents = []
    this.hot = this.vents.some((v) => dist(v, this.player) <= 78 ** 2)
    this.spawnIn -= dt
    if (this.spawnIn <= 0) {
      const rushMul = this.rush > 0 || (t >= 180 && t < 200) ? 0.55 : 1
      this.spawnIn += [0.56, 0.48, 0.42, 0.34, 1.15][this.wave] * rushMul
      const n = rand(1)
      const k = t < 60 ? (n < 0.72 ? 0 : 1) : n < 0.32 ? 0 : n < 0.54 ? 1 : n < 0.69 ? 2 : n < 0.84 || t < 150 ? 3 : 4
      const a = rand(TAU)
      const count = k === 1 ? 3 : k === 0 ? 2 : 1
      for (let j = 0; j < count && this.guests.items.length < cap; j++) this.spawn(k, a, (j - (count - 1) / 2) * 48)
    }
  }

  hit(e: Thing, i: number, value: number) {
    if (e.life <= 0 || this.result) return
    const spicy = i === 0 || i === 2 || i === 6
    const sweet = i === 7
    const match = (spicy && (e.kind === 1 || e.kind === 5)) || (sweet && e.kind === 2)
    const critChance = 0.08 * this.passives[3] + (this.hexes[4] ? 0.2 : 0)
    const crit = match || rand(1) < critChance
    const eliteBonus = e.kind === 5 || e.kind === 7 ? 1 + 0.15 * this.passives[5] + (i === 5 && this.weapons[5] === 6 ? 0.4 : 0) : 1
    const fragileBonus = e.fragile > 0 ? 1.3 : 1
    const critMul = crit ? 2 + 0.15 * this.passives[5] : 1
    const dmg =
      value *
      critMul *
      (spicy && this.hot ? 1.5 : 1) *
      (spicy && this.hexes[6] ? 1.35 : 1) *
      (this.hexes[1] ? 1.18 : 1) *
      eliteBonus *
      fragileBonus *
      (1 + 0.12 * this.passives[2]) *
      (1 + 0.05 * this.save.mods[0])
    this.output[i] += Math.min(e.hp, dmg)
    e.hp -= dmg
    e.flash = 0.09
    this.sound((`hit_${i}` as SoundEvent))
    if (crit) {
      this.sound('crit')
      if (this.hexes[4] || e.kind === 5 || e.kind === 7) this.hitstop = Math.max(this.hitstop, 0.028)
      if (this.hexes[4] && e.kind !== 7) move(e, aim(this.player, e), 24)
    }
    this.onEffect(crit ? 'crit' : 'hit', e.x, e.y, i)
    // 弹跳伤害数字（暴击金字放大，普通白字利落）
    if (this.texts.items.length < 48) {
      this.popup(
        { x: e.x + (rand(20) - 10), y: e.y - e.r * 0.5 },
        crit ? `${Math.round(dmg)}!` : `${Math.round(dmg)}`,
        crit ? '#ffe066' : '#ffffff',
        crit ? -3 : -2
      )
    }
    if (match) this.popup(e, '对味！')
    if (e.hp > 0) {
      if ((e.kind === 3 || this.hexes[10]) && spicy && rand(1) < 0.35) {
        e.fire = 1.5
        e.angle = rand(TAU)
        e.hits.clear()
      }
      return
    }
    e.life = 0
    if (e.kind === 8) {
      // 爆香辣油桶爆炸清屏 + 必掉补给（磁铁 / 回血酸梅汤 / 金币大奖）
      this.sound('boom')
      this.hitstop = Math.max(this.hitstop, 0.045)
      this.onEffect('boom', e.x, e.y, 2)
      this.popup(e, '辣油爆燃！', '#ff8a3d')
      this.grid.around(e, 195, (b) => {
        if (b !== e && b.life > 0) this.hit(b, 2, 120)
      })
      const roll = rand(1)
      if (roll < 0.4) this.loot.add(3, e.x, e.y)
      else if (roll < 0.72) this.loot.add(4, e.x, e.y).power = 28
      else this.loot.add(1, e.x, e.y).power = 18
      return
    }
    this.sound('fed')
    this.onEffect('fed', e.x, e.y, i)
    if (e.kind === 6) {
      this.gotCat = true
      this.cat = 20
      this.say('橘猫帮你收摊啦！')
      return
    }
    this.fed++
    this.combo++
    this.comboTimer = 3.2
    if (this.combo > this.maxCombo) this.maxCombo = this.combo
    if (this.combo === 10 || this.combo === 25 || this.combo === 50 || this.combo === 100) {
      this.popup(this.player, `${this.combo} 连喂！`, '#ffd65a')
    }
    this.popup(e, PRAISES[this.fed % PRAISES.length], '#ff99ae', e.kind)
    if (this.hexes[5] && this.fed % 12 === 0) {
      this.loot.add(1, e.x, e.y - 16).power = 15
    }
    if (this.hexes[8] && e.kind !== 7) {
      this.sound('boom')
      this.onEffect('boom', e.x, e.y, i)
      this.grid.around(e, 110, (b) => {
        if (b !== e && b.life > 0) this.hit(b, i, 18)
      })
    }
    if (e.kind === 7) {
      this.finish('夜市销冠')
      return
    }
    const drop = this.loot.add(0, e.x - 10, e.y)
    drop.power = stats[e.kind][3]
    this.loot.add(1, e.x + 10, e.y).power = stats[e.kind][4] * (this.fever > 0 ? 2 : 1)
    if (e.kind === 5) this.loot.add(2, e.x, e.y - 32)
    else if (this.fed % 24 === 0) this.loot.add(3, e.x, e.y - 24)
    if (this.fever <= 0) {
      const heatGain =
        (e.kind === 5 ? 15 : 2) *
        (1 + 0.2 * this.passives[6] + (this.hexes[3] ? 0.35 : 0)) *
        (this.hexes[11] ? 2 : 1)
      this.heat += heatGain
      if (this.heat >= 100) this.ignite()
    }
  }

  nearest(p: Point, skip?: Thing) {
    let d = Infinity
    let target: Thing | undefined
    for (const e of this.guests.items) {
      if (e === skip || e.life <= 0) continue
      const r = dist(p, e)
      if (r < d) {
        target = e
        d = r
      }
    }
    return target
  }

  orbit(fn: (p: Point) => void) {
    const l = this.weapons[1]
    if (!l) return
    for (let j = 0; j < (l === 6 ? 10 : Math.min(5, l + 1)); j++) {
      const a = (j >= 5 ? -this.spin : this.spin) + (TAU * j) / Math.min(5, l + 1)
      const r = (j >= 5 ? 148 : 92) * this.range
      fn({ x: this.player.x + Math.cos(a) * r, y: this.player.y + Math.sin(a) * r })
    }
  }

  attack(dt: number) {
    const speed = ((this.fever > 0 ? 1.6 : 1) * (this.hexes[3] ? 1.1 : 1)) / (1 - 0.08 * this.passives[0])
    const p = this.player
    this.spin += dt * speed * (2 + this.weapons[1] * 0.55)

    // 1. 小笼包蒸笼环绕（每级增加数量、转速与伤害）
    this.orbit((o) =>
      this.grid.around(o, 23 + this.weapons[1] * 1.5, (e) => {
        if ((e.next > this.time && e.kind !== 7) || e.power > this.time) return
        e.power = this.time + 0.28 / speed
        const base = this.weapons[1] === 6 ? 28 : 14 * (1 + 0.22 * (this.weapons[1] - 1))
        this.hit(e, 1, base)
        if (this.weapons[1] === 6)
          this.grid.around(e, 68, (b) => {
            b.slow = 2
            if (b !== e) this.hit(b, 1, 12)
          })
      })
    )

    // 2. 发射各类主动武器（每级肉眼可见数量、范围、冷却与伤害提升）
    for (let i = 0; i < WEAPON_COUNT; i++) {
      const l = this.weapons[i]
      const up = l === 6
      if (!l || i === 1 || (this.cool[i] -= dt * speed) > 0) continue
      const target = this.nearest(p)
      if (!target && i !== 6) continue

      const lvCdMul = up ? 1 : Math.max(0.68, 1 - 0.07 * (l - 1))
      const cooldowns = [up ? 0.38 : 0.9, 0, 2.5, 1.25, up ? 1.05 : 1.5, up ? 1.4 : 1.8, up ? 1.5 : 2.0, up ? 1.8 : 2.3]
      this.cool[i] = cooldowns[i] * lvCdMul

      if (i === 6) {
        // 臭豆腐螺蛳粉：贴身核爆香气冲击波（拉平秒伤基准）
        const r = (up ? 235 : 124 + l * 24) * this.range
        const wave = this.shots.add(6, p.x, p.y, 0.42)
        wave.r = r
        const push = (up ? 92 : 48 + l * 9) * (1 + 0.18 * this.passives[6])
        this.grid.around(p, r, (e) => {
          this.hit(e, 6, up ? 90 : 28 * (1 + 0.28 * (l - 1)))
          if (e.life > 0) {
            move(e, aim(p, e), e.kind === 7 ? push * 0.2 : push)
            if (up) e.fragile = 4
          }
        })
        continue
      }

      const count =
        i === 0
          ? up
            ? 16
            : l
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
            ? 3
            : Math.min(4, l)
          : i === 5
          ? up
            ? 3
            : l >= 5
            ? 3
            : l >= 3
            ? 2
            : 1
          : i === 7
          ? up
            ? 3
            : Math.min(4, l)
          : 1

      for (let j = 0; j < count; j++) {
        const life =
          i === 2
            ? 2.1 + l * 0.5
            : i === 3
            ? 4.2 * this.range
            : i === 4
            ? 1.6
            : i === 5
            ? up
              ? 0.9
              : 0.38 + l * 0.04
            : i === 7
            ? up
              ? 5.5
              : 3.4 + l * 0.35
            : 1.35 * this.range
        const q = this.shots.add(i, p.x, p.y, life)
        const baseAngle = target ? aim(p, target) : rand(TAU)
        if (i === 0) q.angle = baseAngle + (up ? (TAU * j) / count : (j - (count - 1) / 2) * 0.18)
        else if (i === 3) q.angle = baseAngle + (j - (count - 1) / 2) * 0.32
        else if (i === 4) q.angle = baseAngle + (j - (count - 1) / 2) * 0.28
        else if (i === 5) q.angle = baseAngle + (up ? (TAU * j) / 3 : (j - (count - 1) / 2) * 0.24)
        else if (i === 7) q.angle = baseAngle + (j - (count - 1) / 2) * 0.65
        else q.angle = baseAngle

        q.r =
          i === 2
            ? (68 + l * 16) * this.range
            : i === 4
            ? (up ? 54 : 24 + l * 4) * this.range
            : i === 5
            ? (up ? 470 : 360 + l * 28) * this.range
            : i === 7
            ? (up ? 28 : 18 + l * 1.5) * this.range
            : (14 + l * 1.2) * this.range

        if (i === 2) {
          // 火锅首锅优先砸向最近食客脚下，确保 1 级起手防身稳健
          const b = up ? p : j === 0 && target ? target : this.guests.items[Math.floor(rand(this.guests.items.length))]
          q.x = b.x + (up ? ((j % 3) - 1) * 215 : j === 0 ? 0 : rand(90) - 45)
          q.y = b.y + (up ? (Math.floor(j / 3) - 1) * 215 : j === 0 ? 0 : rand(90) - 45)
        }
        q.hp = i === 3 ? l + 3 + this.passives[4] : up ? 10 : Math.ceil((l + 1) / 2) + this.passives[4]
      }
    }

    // 3. 更新所有投射物/召唤物
    const projSpeedMul = 1 + 0.1 * this.passives[3]
    for (const q of this.shots.items) {
      q.life -= dt
      q.age += dt
      const i = q.kind
      const l = this.weapons[i]
      const up = l === 6

      if (i === 2) {
        if ((q.wait -= dt) <= 0) {
          q.wait = 0.4 / speed
          this.grid.around(q, q.r, (e) => this.hit(e, 2, up ? 28 : 10 * (1 + 0.22 * (l - 1))))
        }
        continue
      }
      if (i === 6) {
        q.x = p.x
        q.y = p.y
        continue
      }
      if (i === 4) {
        // 铁板烤冷面回旋镖：0.65s 后折返追随玩家
        const spd = (up ? 560 : 480) * projSpeedMul
        if (q.age < 0.65) {
          move(q, q.angle, dt * spd)
        } else {
          if (!q.power) {
            q.power = 1
            q.hits.clear()
          }
          q.angle = aim(q, p)
          move(q, q.angle, dt * spd * 1.15)
          if (dist(q, p) < 38 ** 2) q.life = 0
        }
        this.grid.around(q, q.r, (e) => {
          if (q.hits.has(e)) return
          q.hits.add(e)
          this.hit(e, 4, up ? 38 : 16 + l * 4)
        })
        continue
      }
      if (i === 5) {
        // 长嘴壶工夫茶高压水柱
        q.x = p.x
        q.y = p.y
        if (up) q.angle += dt * 2.4
        if ((q.wait -= dt) <= 0) {
          q.wait = 0.16
          const ex = p.x + Math.cos(q.angle) * q.r
          const ey = p.y + Math.sin(q.angle) * q.r
          const halfW = up ? 28 : 18
          for (const e of this.guests.items) {
            if (e.life <= 0) continue
            if (pointSegDistSq(e.x, e.y, p.x, p.y, ex, ey) <= (halfW + e.r) ** 2) {
              this.hit(e, 5, up ? 32 : 20 * (1 + 0.22 * (l - 1)))
            }
          }
        }
        continue
      }
      if (i === 7) {
        // 糖画小兽 / 非遗金龙自动寻敌
        const tgt = this.nearest(q)
        if (tgt) q.angle = aim(q, tgt)
        move(q, q.angle, dt * (up ? 440 : 310 + l * 18) * projSpeedMul)
        if ((q.wait -= dt) <= 0) {
          let touched = false
          this.grid.around(q, q.r, (e) => {
            this.hit(e, 7, up ? 30 : 14 + l * 3)
            touched = true
          })
          if (touched) q.wait = up ? 0.22 : 0.34
        }
        continue
      }

      // 0 烤串 & 3 牛肉丸
      move(q, q.angle, dt * (i === 3 ? 420 + 55 * l : 560) * projSpeedMul)
      this.grid.around(q, q.r, (e) => {
        if (q.life <= 0 || q.hits.has(e) || q.wait > this.time) return
        q.hits.add(e)
        const baseHit = i === 0 ? 18 * (1 + 0.2 * (l - 1)) : 20 * (1 + 0.18 * (l - 1)) * (up ? 1.15 ** q.power : 1)
        this.hit(e, i, baseHit)
        if (this.hexes[9] && q.power < 100) {
          for (const da of [-0.42, 0.42]) {
            const sub = this.shots.add(0, q.x, q.y, 0.55)
            sub.angle = q.angle + da
            sub.r = 12
            sub.hp = 1
            sub.power = 100
            sub.hits.add(e)
          }
        }
        if (i === 0 && up) move(e, q.angle, 24)
        if (i === 3) {
          q.power++
          if (up && q.power === 5) {
            this.sound('boom')
            this.hitstop = Math.max(this.hitstop, 0.045)
            this.grid.around(q, 128, (b) => this.hit(b, 3, 80))
            this.loot.add(1, q.x, q.y).power = 5 * (this.fever > 0 ? 2 : 1)
            this.onEffect('boom', q.x, q.y, 3)
            this.popup(q, '爆香！')
          }
          const next = this.nearest(q, e)
          if (next) q.angle = aim(q, next)
          else q.angle += Math.PI
          q.hits.clear()
          q.hits.add(e)
          q.wait = this.time + 0.035
        }
        if (--q.hp <= 0) q.life = 0
      })
    }
  }

  tick(dt: number, x = 0, y = 0) {
    if (this.result || this.choices.length) return
    if (this.hitstop > 0) {
      this.hitstop = Math.max(0, this.hitstop - dt)
      return
    }
    if (!this.seeded && this.time === 0) {
      this.seeded = true
      for (let j = 0; j < 12; j++) {
        const a = (TAU * j) / 12 + rand(0.2)
        const r = 210 + (j % 2) * 55
        const e = this.guests.add(j % 3 === 0 ? 1 : 0, this.player.x + Math.cos(a) * r, this.player.y + Math.sin(a) * r)
        e.hp = 15
        e.r = stats[e.kind][5]
        e.angle = aim(e, this.player)
        if (j % 4 === 0) e.taunt = TAUNTS[j % TAUNTS.length]
      }
      // 开局附近放 1 只爆香辣油桶，引导玩家打爆体验爆炸爽感
      const b = this.guests.add(8, this.player.x + 175, this.player.y - 95)
      b.hp = 26
      b.r = stats[8][5]
    }
    this.time += dt
    this.fever = Math.max(0, this.fever - dt)
    this.cat -= dt
    this.magnet -= dt
    this.rush = Math.max(0, this.rush - dt)
    this.dashCd = Math.max(0, this.dashCd - dt)
    this.dashTime = Math.max(0, this.dashTime - dt)
    this.messageTime -= dt
    this.tauntTime -= dt
    this.hurt -= dt
    if (this.comboTimer > 0) {
      this.comboTimer -= dt
      if (this.comboTimer <= 0) this.combo = 0
    }
    this.schedule(dt)
    if (this.hexes[7]) {
      this.autoMag -= dt
      if (this.autoMag <= 0) {
        this.autoMag = 12
        this.magnet = Math.max(this.magnet, 1.2)
        this.sound('pickup_magnet')
      }
    }
    const p = this.player
    if (x !== 0 || y !== 0) this.dashAngle = Math.atan2(y, x)
    if (this.dashTime > 0) {
      move(p, this.dashAngle, 760 * dt)
    } else {
      const s =
        (215 *
          dt *
          (1 + 0.04 * this.save.mods[1] + 0.05 * this.passives[4] + (this.hexes[0] ? 0.15 : 0)) *
          (this.hot ? 1.3 : 1) *
          (this.fever ? 1.2 : 1)) /
        Math.max(1, Math.hypot(x, y))
      p.x += x * s
      p.y += y * s
    }
    this.grid.rebuild(this.guests.items)
    let damage = 0
    for (const e of this.guests.items) {
      if (e.life <= 0) continue
      const k = e.kind
      const d = dist(e, p)
      e.age += dt
      e.fire -= dt
      e.slow -= dt
      e.fragile -= dt
      e.flash -= dt
      e.wait -= dt
      if (k === 8) continue
      if (k === 7 && e.age >= e.next) {
        e.next += 8
        e.wait = 0.9
        e.dash = 0.8
        e.angle = aim(e, p)
        for (let i = 0; i < 6; i++) this.spawn(2, (i * TAU) / 6)
      }
      if (k === 2 && !e.next && d <= 220 ** 2) {
        e.next = 1
        e.wait = 2
      }
      if (e.fire > 0) {
        move(e, e.angle, dt * 340)
        this.grid.around(e, e.r, (b) => {
          if (e !== b && !e.hits.has(b)) {
            e.hits.add(b)
            move(b, aim(e, b), 70)
            this.hit(b, 0, 12)
          }
        })
      } else if (e.wait <= 0) {
        if (k === 4 || e.dash > 0) {
          move(e, e.angle, dt * (k === 4 ? 525 : 680))
          e.dash -= dt
          if (k === 4 && e.age > 4.8) e.life = 0
        } else {
          move(e, aim(e, p), dt * stats[k][1] * (e.slow > 0 ? 0.7 : 1))
          if (d > 1100 ** 2) {
            e.x = p.x
            e.y = p.y
            move(e, rand(TAU), Math.max(720, this.height * 0.55))
          }
        }
      }
      if (dist(e, p) < (e.r + 33) ** 2) damage = Math.max(damage, stats[k][2])
    }
    if (damage && this.hurt <= 0) {
      this.hp -= damage * 0.25
      this.hurt = 0.25
      this.sound('hurt')
      this.onEffect('hurt', p.x, p.y)
      if (this.hp <= 0) {
        this.hp = 0
        this.finish('爆单崩溃')
        return
      }
    }
    this.attack(dt)
    const pickupR = 145 * (1 + 0.15 * this.save.mods[2] + 0.18 * this.passives[7] + (this.hexes[0] ? 0.25 : 0))
    for (const q of this.loot.items) {
      const d = dist(q, p)
      if (this.cat > 0 || this.magnet > 0 || d < pickupR ** 2) q.wait = 1
      if (!q.wait) continue
      if (d < 30 ** 2) {
        if (!q.kind) {
          this.xp += q.power
          this.sound('pickup_xp')
        } else if (q.kind === 1) {
          this.coins += q.power
          this.sound('pickup_coin')
        } else if (q.kind === 2) {
          this.boxes++
          this.sound('pickup_chest')
        } else if (q.kind === 3) {
          this.magnet = 1.6
          this.sound('pickup_magnet')
          this.say('吸金大磁铁！全屏一键收摊！')
        } else {
          this.hp = Math.min(this.max, this.hp + q.power)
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
    for (const pool of [this.guests, this.shots, this.loot, this.texts]) pool.sweep()
    if (this.time >= 360) this.finish('到点打烊')
    this.offer()
  }
}
