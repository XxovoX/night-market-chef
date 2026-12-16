export const WEAPON_COUNT = 8
export const MAX_SLOTS = 4
export const MAX_WEAPON_LV = 5
export const MAX_MOD_LEVEL = 8
export const ARENA_HALF_W = 920
export const ARENA_HALF_H = 520
/** 西湖湖滨北侧为水面与汉白玉石栏杆，上边界精准收在栏杆前，避免角色踩进湖里 */
export const ARENA_MIN_Y = -280
export const ARENA_MAX_Y = 520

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

/** 方案 A：初始开放三大流派各 1 把主菜，其余 5 把靠局内趣味成就逐步解锁 */
export const DEFAULT_UNLOCKED_WEAPONS = [0, 1, 4]

export const WEAPON_UNLOCK_HINTS = [
  '初始开放',
  '初始开放',
  '单局触发 2 次锅气爆发解锁',
  '单局达成 30 连喂解锁',
  '初始开放',
  '单局喂饱 1 只深夜大胃王解锁',
  '累计喂饱 200 名食客解锁',
  '点亮任意 1 道招牌套餐图鉴解锁',
]

export const DIFF_UNLOCK_HINTS = [
  '初始开放',
  '通关「夜市试营业」解锁',
  '通关「周末黄金周」解锁',
]

/**
 * 文旅世界观：一城市 · 一图 · 一菜 · 一 Boss
 * 后续每新增一座城市，只需在 CITY_CHAPTERS 追加一条章节配置，并配套地图与关卡内容。
 */
export interface ICityChapter {
  id: string
  order: number
  station: string
  city: string
  mapName: string
  hashtag: string
  menuHook: string
  introLine: string
  dish: string
  dishEffect: string
  dishInterval: number
  dishHeal: number
  bossName: string
  bossIntroLine: string
  bossTauntStart: string
  bossTauntWave: string
  bossTauntSpawn: string
  bossTauntPhase2: string
  bossFeedPopup: string
  victoryTitle: string
  victorySub: string
  culture: string[]
  lore: string
}

export const CITY_CHAPTERS: ICityChapter[] = [
  {
    id: 'hangzhou',
    order: 1,
    station: '首站',
    city: '杭州',
    mapName: '西湖湖滨',
    hashtag: '#杭州美食荒漠#',
    menuHook: '网上说杭州是美食荒漠？食客正追着锅气跑！',
    introLine: '杭州站 · 西湖湖滨开市！食客已追着锅气来啦！',
    dish: '龙井虾仁',
    dishEffect: '每 18 秒茶香回甘 +1 耐心',
    dishInterval: 18,
    dishHeal: 1,
    bossName: '500万粉毒舌探店博主',
    bossIntroLine: '打烊前最后一单：500万粉毒舌博主来杭州直播打假了！',
    bossTauntStart: '听说杭州是美食荒漠？5 分钟后我来直播打假！',
    bossTauntWave: '直播间 50 万人蹲守：杭州到底有没有夜宵？',
    bossTauntSpawn: '镜头对准西湖湖滨了，端出你的招牌菜！',
    bossTauntPhase2: '直播间冲上 100 万，弹幕全在刷「美食荒漠」！',
    bossFeedPopup: '真香封神！杭州不是美食荒漠！',
    victoryTitle: '杭州站 · 今夜销冠！',
    victorySub: '500万粉毒舌博主当场真香 · 杭州不是美食荒漠！',
    culture: ['西湖湖滨', '断桥', '雷峰塔', '三潭印月', '龙井茶'],
    lore: '西湖湖滨的晚风裹着荷香，远处雷峰塔亮起暖金灯火。网上还在吵「杭州是不是美食荒漠」，摊车刚在断桥边支起锅，整条湖岸的游人已经循着锅气追了过来。',
  },
]

export const CURRENT_CITY = CITY_CHAPTERS[0]

/** 8 把主菜开局专属微型特质 */
export const starterTraits = [
  '起手锅气获取 +10%',
  '起手耐心上限 +15',
  '热辣井盖持续 +4 秒',
  '起手暴击率 +5%',
  '起手移速 +6%',
  '对精英/Boss 投喂 +8%',
  '起手击退力度 +20%',
  '起手重随次数 +1',
]

export type SynergyId = 'spicy' | 'fresh' | 'street'

export const SYNERGY_INFO: Record<
  SynergyId,
  { name: string; short: string; weapons: number[]; desc2: string; desc3: string }
> = {
  spicy: {
    name: '重辣川渝',
    short: '辣',
    weapons: [0, 2, 6],
    desc2: '微辣上头：5 层冒汗引爆 15% 最大生命麻辣爆香',
    desc3: '全街喷火：全食客吃辣 20% 喷火乱窜 · 井盖辣伤 +80%',
  },
  fresh: {
    name: '鲜香汤饮',
    short: '鲜',
    weapons: [1, 3, 5],
    desc2: '鲜嫩回甘：命中减速 20% · 每喂 10 人回 3 耐心',
    desc3: '好评护盾：溢出回复转五星护盾（有盾暴击 +15%）',
  },
  street: {
    name: '街头绝活',
    short: '绝',
    weapons: [4, 7, 0, 3],
    desc2: '手速拉满：移速 +10% · 弹速 +20% · 连喂容错 +50%',
    desc3: '巅峰出餐：每 25 连喂自动齐射免费糖画+烤冷面',
  },
}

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
  '12 根 360° 暴雨散射 + 4 根聚焦锁敌，命中附带小饼击退',
  '双环高速旋转，外圈溅汁减速 30%，每命中 8 次回复 1 点耐心',
  '九宫格连片沸腾锅，落地触发热油爆溅并持续高额灼烧',
  '单挑可在摊车与 Boss 间往返弹射，每第 5 弹爆香并掉金币',
  '4 张巨型面皮全屏往返横扫，返程投喂量 ×1.4 附带刷酱灼烧',
  '1 道死锁胃口最高的目标茶柱 + 2 道旋转清杂茶瀑，打 Boss +40%',
  '超大范围核爆香气击退，附带 35% 易伤与 3 秒残留毒雾圈',
  '3 条非遗金龙全图巡猎，游走留下 2 秒糖丝减速带并暴击甜党',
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
  '全菜冷却 -8%',
  '投喂范围 +12%',
  '全菜投喂 +12%',
  '暴击率 +8% · 弹速 +10%',
  '穿透 +1 · 移速 +5%',
  '暴伤 +15% · 对Boss +15%',
  '锅气 +20% · 击退 +18%',
  '拾取 +18% · 升级回 8 耐心',
]

export const spiceMaxEffects = [
  '命中几率回锅气',
  '对减速目标 +15% 投喂',
  '快饱食客一口喂满',
  '暴击溅射沙茶弹丸',
  '颠勺冷却 -20%',
  'Boss暴伤 +30%',
  '撞击追加 40 投喂',
  '拾取物品短暂提速',
]

export function spiceTotalEffect(idx: number, lv: number): string {
  const n = Math.max(1, Math.min(3, lv | 0))
  const base = [
    `全菜冷却 -${n * 8}%`,
    `投喂范围 +${n * 12}%`,
    `全菜投喂 +${n * 12}%`,
    `暴击率 +${n * 8}% · 弹速 +${n * 10}%`,
    `穿透 +${n} · 移速 +${n * 5}%`,
    `暴伤 +${n * 15}% · 对Boss +${n * 15}%`,
    `锅气 +${n * 20}% · 击退 +${n * 18}%`,
    `拾取 +${n * 18}% · 升级回 ${n * 8} 耐心`,
  ][idx] || effects[idx] || ''
  return n >= 3 && spiceMaxEffects[idx] ? `${base} · ${spiceMaxEffects[idx]}` : base
}

export const mods = ['炉灶火力', '防滑车轮', '叫卖大喇叭', '招牌稳固', '备菜效率', '旺火炉芯']
export const benefits = [
  '投喂量 +4%',
  '移速 +3%',
  '拾取范围 +12%',
  '耐心上限 +15',
  '经验 +8% · Lv.3/6/8重随+1',
  '爆发所需锅气 -3',
]
export const MOD_COSTS = [40, 80, 140, 240, 380, 560, 800, 1100]

export interface IDifficulty {
  id: number
  name: string
  desc: string
  hpMul: number
  spdMul: number
  coinMul: number
  badge: string
}

export const DIFFICULTIES: IDifficulty[] = [
  { id: 0, name: '夜市试营业', desc: '标准客流与难度 · 适合首局开荒', hpMul: 1.0, spdMul: 1.0, coinMul: 1.0, badge: '普通' },
  { id: 1, name: '周末黄金周', desc: '食客胃口 1.45x · 移速 1.15x · 金币 1.6x', hpMul: 1.45, spdMul: 1.15, coinMul: 1.6, badge: '进阶' },
  { id: 2, name: '网红不夜城', desc: '食客胃口 2.0x · 移速 1.25x · 金币 2.4x', hpMul: 2.0, spdMul: 1.25, coinMul: 2.4, badge: '地狱' },
]

export type OrderKind = 'feed' | 'barrel' | 'elite' | 'perfect'

export interface IOrderOffer {
  id: number
  kind: OrderKind
  name: string
  desc: string
  target: number
  timeLimit: number
  rewardCoins: number
  rewardHeat: number
  rewardBoxes: number
}

export interface IActiveOrder extends IOrderOffer {
  progress: number
  timeLeft: number
}

/** 短周期临时订单：每局三次二选一，让走位、构筑与锅气爆发有即时目标。 */
export const ORDER_OFFERS: IOrderOffer[] = [
  { id: 0, kind: 'feed', name: '街坊拼桌', desc: '限时喂饱 10 位普通食客', target: 10, timeLimit: 24, rewardCoins: 55, rewardHeat: 28, rewardBoxes: 0 },
  { id: 1, kind: 'barrel', name: '爆香回收', desc: '限时打爆 1 只辣油桶', target: 1, timeLimit: 20, rewardCoins: 45, rewardHeat: 55, rewardBoxes: 0 },
  { id: 2, kind: 'elite', name: '大胃王特席', desc: '限时喂饱 1 位深夜大胃王', target: 1, timeLimit: 48, rewardCoins: 90, rewardHeat: 0, rewardBoxes: 1 },
  { id: 3, kind: 'perfect', name: '完美出餐', desc: '限时完成 1 次完美颠勺', target: 1, timeLimit: 28, rewardCoins: 70, rewardHeat: 25, rewardBoxes: 0 },
]

export type HexTier = 'silver' | 'gold' | 'prism'

export interface IHexAugment {
  id: number
  tier: HexTier
  name: string
  desc: string
  requireTag?: SynergyId
}

export const HEX_AUGMENTS: IHexAugment[] = [
  // 白银海克斯 (27..30, 39)
  { id: 27, tier: 'silver', name: '轻便小推车', desc: '移速 +15% · 拾取范围 +25%' },
  { id: 28, tier: 'silver', name: '加量不加价', desc: '全菜投喂 +18%' },
  { id: 29, tier: 'silver', name: '备用酸梅汤', desc: '耐心上限 +25 · 回复 40 耐心' },
  { id: 30, tier: 'silver', name: '旺火煤气罐', desc: '锅气 +35% · 全攻速 +10%' },
  // 黄金海克斯 (31..34)
  { id: 31, tier: 'gold', name: '铁板重击', desc: '暴击率 +20% · 暴击重击击退' },
  { id: 32, tier: 'gold', name: '老顾客回头', desc: '每喂饱 25 人 · 爆 10 金币红包' },
  { id: 33, tier: 'gold', name: '加辣不手软', desc: '辣味投喂 +30% · 热气井盖更持久', requireTag: 'spicy' },
  { id: 34, tier: 'gold', name: '招财猫巡街', desc: '每 15 秒全屏吸物 · 经验金币 +20%' },
  // 棱彩海克斯 (35..38, 40)
  { id: 35, tier: 'prism', name: '吃饱二次爆香', desc: '食客吃饱原地 · 炸香投喂周围' },
  { id: 36, tier: 'prism', name: '飞签一分二', desc: '暴击或喂饱 · 分裂 2 根追踪签' },
  { id: 37, tier: 'prism', name: '全街辣味传染', desc: '食客吃辣几率 · 喷火乱撞周围', requireTag: 'spicy' },
  { id: 38, tier: 'prism', name: '锅气永动机', desc: '锅气获取翻倍 · 爆发落金币雨' },
  // 2.0 新增海克斯 (39..40)
  { id: 39, tier: 'silver', name: '铁锅热得快', desc: '颠勺冷却 -25% · 气浪范围 +30%' },
  { id: 40, tier: 'prism', name: '双灶并炒', desc: '全菜冷却 -20% · 耐心上限 -20%' },
]

export const HEX_NAMES = HEX_AUGMENTS.map((h) => h.name)
export const HEX_DESCS = HEX_AUGMENTS.map((h) => h.desc)

const TAUNTS = ['老板快点！', '排这么久？', '就这手艺？', '好饿啊！', '多放点辣！', '先拍个照']
const PRAISES = ['真香！再来十串！', '绝了！五星好评！', '香迷糊了！', '老板加微信！']
export const BOSS_DANMAKU = [
  '直播间破100万人了！！',
  '这摊主颠勺好帅！',
  '隔着屏幕都闻到香了',
  '打假失败笑死我了',
  '老板把定位发一下！',
  '前面那个辣油桶快打爆！',
]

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
  '神秘美食探子',
]

export const BOSS_MAX_HP = 18000
export const BOSS_SPAWN_TIME = 300

export interface IMilestone {
  id: number
  title: string
  reward: number
  target: number
  progress: (s: Save) => number
}

export const MILESTONES: IMilestone[] = [
  { id: 0, title: '累计喂饱 50 名食客', reward: 50, target: 50, progress: (s) => s.totalFed },
  { id: 1, title: '累计触发 2 次锅气爆发', reward: 80, target: 2, progress: (s) => s.totalBursts },
  { id: 2, title: '合成点亮 1 道招牌套餐', reward: 120, target: 1, progress: (s) => s.book.filter(Boolean).length },
  { id: 3, title: '喂服 500 万粉毒舌博主', reward: 200, target: 1, progress: (s) => s.wins },
]

// [hp, speed, touchDmg, xp, coin, radius]
const stats = [
  [48, 84, 7, 3, 1, 24], // 0 下班打工人（48 HP：确保任何 Lv.1 武器都需 2~3 下喂饱，绝不 1 击秒杀）
  [38, 124, 6, 4, 1, 22], // 1 大学生特种兵（38 HP：即便对味增伤也绝不 Lv.1 一击秒杀）
  [96, 68, 9, 7, 2, 26], // 2 打卡拍客
  [70, 92, 7, 5, 2, 24], // 3 怕辣星人
  [84, 185, 13, 8, 3, 25], // 4 催单骑手
  [960, 78, 18, 45, 18, 39], // 5 深夜大胃王
  [55, 92, 0, 0, 0, 21], // 6 流浪橘猫
  [BOSS_MAX_HP, 102, 24, 0, 0, 54], // 7 毒舌探店博主
  [58, 0, 0, 0, 0, 26], // 8 爆香辣油桶
  [620, 175, 0, 35, 35, 28], // 9 神秘美食探子（VIP）
]

/** 分钟级波次配额表：带严格单批补怪上限(batch)，既保证绝不空场找怪，又彻底锁死清屏武器触发无限刷怪雪球 */
const WAVE_TABLE = [
  { until: 35, min: 7, cap: 22, interval: 0.9, batch: 2 },
  { until: 80, min: 14, cap: 42, interval: 0.78, batch: 3 },
  { until: 140, min: 22, cap: 65, interval: 0.68, batch: 4 },
  { until: 210, min: 32, cap: 90, interval: 0.58, batch: 4 },
  { until: BOSS_SPAWN_TIME, min: 44, cap: 115, interval: 0.5, batch: 5 },
  { until: Infinity, min: 14, cap: 38, interval: 0.85, batch: 2 }, // Boss 加时阶段保留适量小怪供吸血/刷锅气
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

function angleDiff(a: number, b: number) {
  let d = (a - b) % TAU
  if (d > Math.PI) d -= TAU
  if (d < -Math.PI) d += TAU
  return Math.abs(d)
}

export class Thing {
  x = 0
  y = 0
  sx = 0
  sy = 0
  tx = 0
  ty = 0
  kind = 0
  hp = 0
  maxHp = 0
  r = 0
  life = 0
  age = 0
  angle = 0
  wait = 0
  fire = 0
  slow = 0
  fragile = 0
  fragileMul = 0
  flash = 0
  next = 0
  dash = 0
  sweat = 0
  burnTick = 0
  burnCount = 0
  squish = 0
  kbx = 0
  kby = 0
  kbCrash = false
  cutTimer = 0
  chemCd = 0
  vx = 0
  vy = 0
  pullDelay = 0
  returning = false
  lockTarget?: Thing
  hits = new Set<Thing>()
  label = ''
  taunt = ''
  color = ''
  power = 0
  id = 0
  /** 吃饱离场剩余秒数：>0 表示已喂饱、正开心地走向场外，不再受击/碰撞/伤害玩家 */
  leave = 0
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
    p.sx = x
    p.sy = y
    p.tx = x
    p.ty = y
    p.life = life
    p.hp =
      p.maxHp =
      p.r =
      p.age =
      p.angle =
      p.wait =
      p.fire =
      p.slow =
      p.fragile =
      p.fragileMul =
      p.flash =
      p.next =
      p.dash =
      p.sweat =
      p.burnTick =
      p.burnCount =
      p.squish =
      p.kbx =
      p.kby =
      p.cutTimer =
      p.chemCd =
      p.vx =
      p.vy =
      p.pullDelay =
      p.power =
        0
    p.returning = false
    p.kbCrash = false
    p.leave = 0
    p.lockTarget = undefined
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
        if (a) for (const e of a) if (e.life > 0 && e.leave <= 0 && dist(p, e) <= (r + e.r) ** 2) fn(e)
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
  const clearsData = Array.isArray(data.clears) ? data.clears : []
  const unlockedData = Array.isArray(data.unlocked) ? data.unlocked : []
  const num = (v: unknown) => (typeof v === 'number' && Number.isSafeInteger(v) && v > 0 ? v : 0)
  const totalFed = num(data.totalFed)
  const book = Array.from({ length: WEAPON_COUNT }, (_, i) => bookData[i] === true)
  const unlocked = Array.from(
    { length: WEAPON_COUNT },
    (_, i) =>
      DEFAULT_UNLOCKED_WEAPONS.includes(i) ||
      unlockedData[i] === true ||
      book[i] === true ||
      (i === 6 && totalFed >= 200) ||
      (i === 7 && book.some(Boolean))
  )
  return {
    coins: num(data.coins),
    wins: num(data.wins),
    totalFed,
    totalBursts: num(data.totalBursts),
    mods: Array.from({ length: mods.length }, (_, i) => Math.min(MAX_MOD_LEVEL, Math.max(0, Number(modsData[i]) | 0))),
    book,
    unlocked,
    claimed: [0, 1, 2, 3].map((i) => claimedData[i] === true),
    clears: [0, 1, 2].map((i) => clearsData[i] === true),
  }
}

export type Save = ReturnType<typeof restore>
export function isWeaponUnlocked(s: Save, i: number): boolean {
  return DEFAULT_UNLOCKED_WEAPONS.includes(i) || s.unlocked[i] === true || s.book[i] === true
}
export function isDifficultyUnlocked(s: Save, diffId: number): boolean {
  if (diffId <= 0) return true
  if (diffId === 1) return s.clears[0] === true
  return s.clears[1] === true
}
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
  if (i < 0 || i >= mods.length || s.mods[i] >= MAX_MOD_LEVEL || s.coins < cost) return false
  s.coins -= cost
  s.mods[i]++
  return true
}
export function spentModCoins(s: Save): number {
  let total = 0
  for (let i = 0; i < mods.length; i++) {
    const lv = Math.min(MAX_MOD_LEVEL, Math.max(0, s.mods[i] || 0))
    for (let k = 0; k < lv; k++) total += modCost(k)
  }
  return total
}
export function refundMods(s: Save): number {
  const total = spentModCoins(s)
  if (total <= 0) return 0
  s.coins += total
  for (let i = 0; i < mods.length; i++) s.mods[i] = 0
  return total
}

export type EffectKind = 'hit' | 'crit' | 'fed' | 'fever' | 'boom' | 'hurt' | 'evo' | 'dash' | 'pickup_xp' | 'pickup_coin'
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
  | 'level_up'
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
  | 'victory'
  | 'firework'
  | 'dash'

export interface IDamageReportItem {
  id: number
  name: string
  lv: number
  isEvo: boolean
  damage: number
  share: number
  isAce: boolean
}

export interface IBanquetEvent {
  x: number
  y: number
  r: number
  timeLeft: number
  progress: number
  need: number
}

export interface ISpotlight {
  x: number
  y: number
  r: number
}

export interface IEnemyBullet {
  x: number
  y: number
  vx: number
  vy: number
  r: number
  life: number
  dmg: number
  kind: 'boss' | 'flash'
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
  autoMag = 15
  hitstop = 0
  nextBarrel = 22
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
  starterWeapon = 0
  difficulty = 0
  // 2.0 突发大单 & Boss 二阶段
  banquet: IBanquetEvent | null = null
  bossPhase = 1
  bossInvuln = 0
  bossSecDmg = 0
  bossBulletCd = 4.5
  bossBarrelCd = 10
  spotlights: ISpotlight[] = []
  enemyBullets: IEnemyBullet[] = []
  spotlightDmgCd = 0
  flashGlobalCd = 0 // 远程拍客全局开火节拍令牌（参考土豆兄弟/哈迪斯：防多只远程同帧齐射封路）
  // 2.0 地面残留（臭豆腐毒雾 / 糖丝减速带）
  hazards: { kind: 'tofu' | 'sugar'; x: number; y: number; r: number; life: number; tick: number }[] = []
  canPerfectDash = false
  camZoomPulse = 0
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
  // 2.7 临时订单：不暂停战斗，给玩家持续的短周期目标与取舍
  orderChoices: number[] = []
  orderOfferTimer = 0
  activeOrder: IActiveOrder | null = null
  ordersCompleted = 0
  orderFlash = 0

  hexes = Array.from({ length: HEX_AUGMENTS.length }, () => false)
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
  /** 城市限定招牌菜的倒计时（秒）：首站杭州为龙井虾仁茶香回甘 */
  cityDishCd = 7

  constructor(
    public save: Save,
    public sound = (_id: number | SoundEvent) => {},
    public persist = () => {},
    public onEffect = (_kind: EffectKind, _x: number, _y: number, _weaponIdx?: number) => {},
    starterWeapon = 0,
    difficulty = 0
  ) {
    const sw = Math.max(0, Math.min(WEAPON_COUNT - 1, starterWeapon | 0))
    this.starterWeapon = sw
    this.difficulty = Math.max(0, Math.min(DIFFICULTIES.length - 1, difficulty | 0))
    this.max = this.hp = 100 + 15 * (save.mods[3] || 0) + (sw === 1 ? 15 : 0)
    const prepLv = save.mods[4] || 0
    const bonusRerolls = (prepLv >= 3 ? 1 : 0) + (prepLv >= 6 ? 1 : 0) + (prepLv >= 8 ? 1 : 0)
    this.rerolls = 2 + bonusRerolls + (sw === 7 ? 1 : 0)
    this.weapons = Array.from({ length: WEAPON_COUNT }, (_, i) => (i === sw ? 1 : 0))
    this.say(CURRENT_CITY.introLine)
  }

  get diffCfg(): IDifficulty {
    return DIFFICULTIES[this.difficulty] ?? DIFFICULTIES[0]
  }

  get heatThreshold(): number {
    return Math.max(76, 100 - 3 * (this.save.mods[5] || 0))
  }

  get bookDamageMul(): number {
    const lit = this.save.book.filter(Boolean).length
    return 1 + 0.02 * lit
  }

  synergyCount(tag: SynergyId): number {
    return SYNERGY_INFO[tag].weapons.filter((w) => this.weapons[w] > 0).length
  }

  synergyLevel(tag: SynergyId): 0 | 2 | 3 {
    const c = this.synergyCount(tag)
    return c >= 3 ? 3 : c >= 2 ? 2 : 0
  }

  get comboTier(): 0 | 1 | 2 | 3 {
    return this.combo >= 100 ? 3 : this.combo >= 50 ? 2 : this.combo >= 25 ? 1 : 0
  }

  get dashMaxCd(): number {
    let cd = 4.0
    if (this.passives[4] >= 3) cd *= 0.8
    if (this.hexes[12]) cd *= 0.75 // 铁锅热得快 (id 39 -> idx 12)
    return cd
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
    if (cid < WEAPON_COUNT) return 'gold'
    if (cid < WEAPON_COUNT * 2) return 'silver'
    if (cid < WEAPON_COUNT * 3) return 'prism'
    if (cid === WEAPON_COUNT * 3) return 'silver'
    if (cid === WEAPON_COUNT * 3 + 1) return 'gold'
    if (cid === WEAPON_COUNT * 3 + 2) return 'prism'
    return HEX_AUGMENTS.find((h) => h.id === cid)?.tier ?? 'silver'
  }

  get need() {
    const lv = this.level - 1
    const late = lv > 10 ? (lv - 10) * (lv - 10) * 22 : 0
    return Math.round(48 + 34 * lv + 8.5 * lv * lv + late)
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
          name: lv > 5 ? packageNames[i] : dishes[i],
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
    const spicyOut = this.output[0] + this.output[2] + this.output[6]
    const totalOut = this.output.reduce((a, b) => a + b, 0)
    if (spicyOut > totalOut * 0.6 && this.fed >= 20) return '川渝辣椒终结者'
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

  private offerOrder() {
    if (this.result || this.activeOrder || this.orderChoices.length) return
    const pool = ORDER_OFFERS.filter((o) => !(o.kind === 'elite' && this.time < 70))
    const shuffled = [...pool]
    for (let i = shuffled.length - 1; i > 0; i--) {
      const j = Math.floor(rand(i + 1))
      ;[shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]]
    }
    this.orderChoices = shuffled.slice(0, 2).map((o) => o.id)
    this.orderOfferTimer = 8
    this.orderFlash = 1.2
    this.sound('hex_reveal_gold')
    this.say('街坊临时订单来了！选一单赚外快')
  }

  acceptOrder(id: number): boolean {
    if (!this.orderChoices.includes(id) || this.activeOrder || this.result) return false
    const offer = ORDER_OFFERS.find((o) => o.id === id)
    if (!offer) return false
    this.orderChoices = []
    this.orderOfferTimer = 0
    this.activeOrder = { ...offer, progress: 0, timeLeft: offer.timeLimit }
    this.orderFlash = 0.8
    this.sound('hex_select_gold')
    this.say(`已接单：${offer.name} · ${offer.timeLimit} 秒内完成`)
    return true
  }

  private finishOrder() {
    const order = this.activeOrder
    if (!order) return
    const coins = Math.round(order.rewardCoins * this.diffCfg.coinMul)
    this.coins += coins
    if (order.rewardHeat > 0) this.addHeat(order.rewardHeat)
    if (order.rewardBoxes > 0) this.boxes += order.rewardBoxes
    this.ordersCompleted++
    this.orderFlash = 1.4
    this.activeOrder = null
    this.sound('pickup_chest')
    this.onEffect('evo', this.player.x, this.player.y)
    const extras = [coins ? `+${coins} 金币` : '', order.rewardBoxes ? `+${order.rewardBoxes} 赏菜` : ''].filter(Boolean).join(' · ')
    this.say(`订单完成！${order.name} · ${extras}`)
  }

  private failOrder() {
    const order = this.activeOrder
    if (!order) return
    this.activeOrder = null
    this.orderFlash = 0.55
    this.say(`订单超时：${order.name}`)
  }

  private progressOrder(kind: OrderKind, amount = 1) {
    const order = this.activeOrder
    if (!order || order.kind !== kind || amount <= 0) return
    order.progress = Math.min(order.target, order.progress + amount)
    if (order.progress >= order.target) this.finishOrder()
  }

  popup(p: Point, s: string, color = '#ffdd68', kind = -1, force = false) {
    // 后期高密度战斗飘字硬上限：避免上百条文字同屏造成 Canvas 文本描边瓶颈
    if (!force && this.texts.items.length >= 40) return
    const t = this.texts.add(kind, p.x, p.y, 0.78)
    t.label = s
    t.color = color
  }

  heal(amount: number) {
    if (amount <= 0) return
    const before = this.hp
    this.hp = Math.min(this.max, this.hp + amount)
    const overflow = amount - (this.hp - before)
    if (overflow > 0 && this.synergyLevel('fresh') >= 3) {
      this.shield = Math.min(45, this.shield + overflow)
    }
  }

  /** 2.0 主动技：颠勺滑步（Wok Dash） */
  dash(ix = 0, iy = 0): boolean {
    if (this.result || this.choices.length || this.dashCd > 0) return false
    const a = ix !== 0 || iy !== 0 ? Math.atan2(iy, ix) : this.facing
    this.facing = a
    this.dashCd = this.dashMaxCd
    this.dashInvuln = 0.25
    this.dashTrail = 0.26
    this.dashStart = { x: this.player.x, y: this.player.y }

    // 1. 先计算突进落点并检测「完美颠勺（Perfect Toss）」（避免起跳气浪先打爆油桶导致漏判）
    const nx = Math.max(-ARENA_HALF_W, Math.min(ARENA_HALF_W, this.player.x + Math.cos(a) * 150))
    const ny = Math.max(ARENA_MIN_Y, Math.min(ARENA_MAX_Y, this.player.y + Math.sin(a) * 150))

    let perfect = false
    for (const e of this.guests.items) {
      if (e.life <= 0 || e.leave > 0) continue
      const isDanger =
        (e.kind === 4 && e.wait <= 0) ||
        (e.kind === 7 && e.dash > 0) ||
        e.kind === 8
      if (!isDanger) continue
      if (pointSegDistSq(e.x, e.y, this.dashStart.x, this.dashStart.y, nx, ny) <= (e.r + 75) ** 2) {
        perfect = true
        break
      }
    }
    if (!perfect) {
      for (const b of this.enemyBullets) {
        if (pointSegDistSq(b.x, b.y, this.dashStart.x, this.dashStart.y, nx, ny) <= (b.r + 65) ** 2) {
          perfect = true
          b.life = 0
          break
        }
      }
    }

    // 2. 起跳点释放「颠勺锅气浪」（同时震碎周围敌方弹幕，防止被弹幕封死）
    const waveR = 130 * (this.hexes[12] ? 1.3 : 1)
    this.sound('dash')
    this.onEffect('dash', this.player.x, this.player.y)
    const wave = this.shots.add(8, this.player.x, this.player.y, 0.28)
    wave.r = waveR
    for (const b of this.enemyBullets) {
      if (dist(b, this.dashStart) <= (waveR + 24) ** 2) b.life = 0
    }
    this.grid.around(this.player, waveR, (e) => {
      if (e.life <= 0) return
      const push = e.kind === 7 ? 20 : 80
      this.hit(e, this.starterWeapon, 60)
      if (e.life > 0) this.knockback(e, aim(this.dashStart, e), push)
    })

    // 3. 瞬间突进到落点
    this.player.x = nx
    this.player.y = ny

    if (perfect) {
      this.perfectCount++
      this.progressOrder('perfect')
      this.dashCd *= 0.5
      this.perfectBuff = 2.0
      this.camZoomPulse = 0.065
      this.hitstop = Math.max(this.hitstop, 0.05)
      this.addHeat(18)
      this.sound('crit')
      this.onEffect('evo', nx, ny)
      this.popup({ x: nx, y: ny - 28 }, '漂亮！完美颠勺！', '#ffe066', -3)
    }
    return true
  }

  private knockback(e: Thing, angle: number, distPx: number) {
    // 丝滑物理冲量击退（严格限速防多源叠加飞出屏幕）：v0 = min(460, distPx * 8.5)，约 0.22s 自然滑行刹停
    const clampedDist = Math.min(85, Math.max(0, distPx))
    const v0 = clampedDist * 8.5
    let nx = e.kbx + Math.cos(angle) * v0
    let ny = e.kby + Math.sin(angle) * v0
    const spd = Math.hypot(nx, ny)
    if (spd > 460) {
      nx = (nx / spd) * 460
      ny = (ny / spd) * 460
    }
    e.kbx = nx
    e.kby = ny
    e.squish = Math.max(e.squish, 0.22)
    if (this.passives[6] >= 3) e.kbCrash = true
  }

  private addHeat(amount: number) {
    if (this.fever > 0) return
    const comboHeatMul = this.comboTier === 3 ? 1.35 : this.comboTier === 2 ? 1.2 : this.comboTier === 1 ? 1.1 : 1
    const starterHeatMul = this.starterWeapon === 0 ? 1.1 : 1
    const gain =
      amount *
      comboHeatMul *
      starterHeatMul *
      (1 + 0.2 * this.passives[6] + (this.hexes[3] ? 0.35 : 0)) *
      (this.hexes[11] ? 2 : 1)
    this.heat += gain
    if (this.heat >= this.heatThreshold) this.ignite()
  }

  private rollChoices(exclude: number[] = []) {
    const wSlots = this.equippedWeapons
    const pSlots = this.equippedPassives
    const out: number[] = []

    // 1. 必出已满足条件的招牌套餐超武进化（Lv.4 满级即进化，前移质变节点！）
    for (let i = 0; i < WEAPON_COUNT; i++) {
      if (this.weapons[i] === MAX_WEAPON_LV && this.passives[i]) out.push(i + WEAPON_COUNT * 2)
    }

    // 2. 固定里程碑海克斯专场（Lv.2 白银、Lv.5 黄金、Lv.8 棱彩）+ 智能标签过滤（去废卡）
    const pickHexTier = (tier: HexTier) =>
      HEX_AUGMENTS.filter((h, idx) => {
        if (h.tier !== tier || this.hexes[idx] || exclude.includes(h.id)) return false
        if (h.requireTag && this.synergyCount(h.requireTag) === 0) return false
        return true
      }).map((h) => h.id)

    if (!this.chest && out.length === 0 && (this.level === 2 || this.level === 5 || this.level === 8)) {
      const targetTier: HexTier = this.level === 2 ? 'silver' : this.level === 5 ? 'gold' : 'prism'
      const tierPool = pickHexTier(targetTier)
      const hexOut: number[] = []
      while (hexOut.length < 3 && tierPool.length) hexOut.push(...tierPool.splice(Math.floor(rand(tierPool.length)), 1))
      if (hexOut.length === 3) return hexOut
    }

    // 3. 普通升级与精英宝箱：智能构筑保底（方案 A：仅从未锁定主菜池中抽新菜，防止刷出未解锁武器）
    const priority: number[] = []
    const normal: number[] = []
    for (let i = 0; i < WEAPON_COUNT; i++) {
      const unlocked = isWeaponUnlocked(this.save, i)
      if (this.weapons[i] > 0 && this.weapons[i] < MAX_WEAPON_LV) priority.push(i)
      else if (this.weapons[i] === 0 && unlocked && wSlots < MAX_SLOTS) normal.push(i)

      const isPartner = this.weapons[i] > 0
      if (this.passives[i] > 0 && this.passives[i] < 3) priority.push(i + WEAPON_COUNT)
      else if (this.passives[i] === 0 && unlocked && pSlots < MAX_SLOTS) (isPartner ? priority : normal).push(i + WEAPON_COUNT)
    }

    if (this.chest && out.length < 3) {
      const hPool = [...pickHexTier('prism'), ...pickHexTier('gold')]
      if (hPool.length) out.push(hPool[Math.floor(rand(hPool.length))])
    }

    const freshPrio = priority.filter((x) => !exclude.includes(x) && !out.includes(x))
    if (out.length < 3 && freshPrio.length) {
      out.push(...freshPrio.splice(Math.floor(rand(freshPrio.length)), 1))
    }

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
      if (this.passives[7] > 0) this.heal(8 * this.passives[7])
      this.sound('level_up')
    }
    this.choices = this.rollChoices()
    this.playRevealSound()
  }

  private unlockWeapon(w: number) {
    if (isWeaponUnlocked(this.save, w)) return
    this.save.unlocked[w] = true
    this.newlyUnlocked.push(w)
    this.persist()
    this.sound('hex_reveal_gold')
    this.onEffect('evo', this.player.x, this.player.y)
    this.say(`解锁新主菜：${dishes[w]}！（已加入卡池）`)
  }

  checkWeaponUnlocks() {
    if (this.bursts >= 2) this.unlockWeapon(2) // 牛油火锅汤勺
    if (this.maxCombo >= 30) this.unlockWeapon(3) // 手打牛肉丸
    if (this.elitesFed >= 1) this.unlockWeapon(5) // 长嘴壶工夫茶
    if (this.save.totalFed + this.fed >= 200) this.unlockWeapon(6) // 臭豆腐螺蛳粉
    if (this.save.book.some(Boolean)) this.unlockWeapon(7) // 糖画转盘
  }

  grantAdReroll(): boolean {
    if (!this.choices.length || this.adRerollsLeft <= 0) return false
    this.adRerollsLeft--
    this.rerolls++
    return this.reroll()
  }

  revive(): boolean {
    if (!this.pendingRevive || this.revivesLeft <= 0) return false
    this.pendingRevive = false
    this.revivesLeft--
    this.hp = this.max
    this.dashInvuln = 3.0
    this.hurt = 0.5
    this.enemyBullets.length = 0
    this.camZoomPulse = 0.08
    this.evoFlash = 0.4
    this.sound('fever')
    this.onEffect('evo', this.player.x, this.player.y)
    // 强力震飞周围 260px 内所有食客，给足安全空间
    this.grid.around(this.player, 260, (e) => {
      if (e.life > 0 && e.kind !== 8) {
        this.knockback(e, aim(this.player, e), e.kind === 7 ? 35 : 85)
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

  bankRunProgress(): number {
    if (this.result) return 0
    const earned = this.coins
    if (earned > 0 || this.fed > 0 || this.bursts > 0) {
      this.save.coins += earned
      this.save.totalFed += this.fed
      this.save.totalBursts += this.bursts
      this.coins = 0
      this.fed = 0
      this.bursts = 0
      this.persist()
    }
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
      this.checkWeaponUnlocks()
      this.persist()
      this.evoFlash = 0.45
      this.camZoomPulse = 0.08
      this.onEffect('evo', this.player.x, this.player.y)
      this.say('招牌套餐：' + packageNames[idx] + '！')
    } else if (i === WEAPON_COUNT * 3) this.heal(35)
    else if (i === WEAPON_COUNT * 3 + 1) this.coins += 30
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
        }
        this.onEffect(tier === 'prism' ? 'evo' : 'crit', this.player.x, this.player.y)
        this.say(`获得强化：${HEX_AUGMENTS[h].name}！`)
      }
    }
    this.choices = []
    this.offer()
    if (!this.choices.length) this.grantBriefGrace(0.4)
  }

  ignite(duration = 8) {
    this.heat = 0
    this.fever = Math.max(this.fever, duration)
    this.bursts++
    this.checkWeaponUnlocks()
    this.sound('fever')
    this.onEffect('fever', this.player.x, this.player.y)
    if (this.hexes[11]) {
      for (let i = 0; i < 6; i++) {
        const a = (TAU * i) / 6
        const c = this.loot.add(1, this.player.x + Math.cos(a) * 140, this.player.y + Math.sin(a) * 140)
        c.power = 2
      }
    }
    this.say('锅气爆发！')
  }

  finish(reason: string) {
    if (this.result) return
    this.result = reason
    this.texts.items.length = 0
    this.save.coins += this.coins
    this.save.totalFed += this.fed
    this.save.totalBursts += this.bursts
    if (reason === '夜市销冠') {
      this.save.wins++
      this.save.clears[this.difficulty] = true
    }
    this.persist()
    this.sound('finish')
  }

  private placeOnViewportRing(e: Point, a: number, offset = 0) {
    const p = this.player
    const rx = 395
    const ry = Math.min(450, this.height * 0.35 + 55)
    let x = p.x + Math.cos(a) * rx + Math.cos(a + Math.PI / 2) * offset
    let y = p.y + Math.sin(a) * ry + Math.sin(a + Math.PI / 2) * offset
    // 若落在广场边界外导致离玩家过近，自动镜像到开阔一侧（北侧为西湖水面，绝不刷入水中）
    if (x < -ARENA_HALF_W - 20 || x > ARENA_HALF_W + 20) x = p.x - Math.cos(a) * rx
    if (y < ARENA_MIN_Y - 10 || y > ARENA_MAX_Y + 20) y = p.y - Math.sin(a) * ry
    e.x = Math.max(-ARENA_HALF_W - 30, Math.min(ARENA_HALF_W + 30, x))
    e.y = Math.max(ARENA_MIN_Y - 10, Math.min(ARENA_MAX_Y + 30, y))
  }

  spawn(k: number, a = rand(TAU), offset = 0) {
    const p = this.player
    const e = this.guests.add(k, p.x, p.y)
    this.placeOnViewportRing(e, a, offset)
    const mins = this.time / 60
    const timeScale = k === 7 || k === 6 || k === 8 || k === 9 ? 1 : 1 + 0.45 * mins + 0.22 * mins * mins
    const diffHp = k === 6 || k === 8 ? 1 : this.diffCfg.hpMul
    e.hp = e.maxHp = Math.round(stats[k][0] * timeScale * diffHp)
    e.r = stats[k][5]
    e.angle = aim(e, p)
    if (k < 5 && rand(1) < 0.2) e.taunt = TAUNTS[Math.floor(rand(TAUNTS.length))]
    if (k === 4) e.wait = 1
    if (k === 9) e.life = 18
    if (k === 7) {
      this.boss = e
      this.bossPhase = 1
      this.bossBulletCd = 4.0
      this.bossBarrelCd = 10
      e.next = 7
    }
    return e
  }

  private spawnRingSwarm(k: number, count: number, cap: number) {
    const baseA = rand(TAU)
    for (let j = 0; j < count && this.guests.items.length < cap + 16; j++) {
      this.spawn(k, baseA + (TAU * j) / count)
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
    else if (t < 110) k = n < 0.36 ? 0 : n < 0.62 ? 1 : n < 0.76 ? 2 : n < 0.9 ? 3 : 4
    else k = n < 0.32 ? 0 : n < 0.56 ? 1 : n < 0.7 ? 2 : n < 0.86 ? 3 : 4

    // 安全阀 1（参考土豆兄弟/弹壳特攻队）：远程拍客与冲锋骑手独立同屏上限，超上限自动降级为近战杂兵保证割草爽感
    const maxSelfie = t < 90 ? 2 : t < 180 ? 3 : 4
    const maxRider = t < 150 ? 2 : 3
    if (k === 2 && this.countKind(2) >= maxSelfie) return n < 0.5 ? 0 : 1
    if (k === 4 && this.countKind(4) >= maxRider) return n < 0.5 ? 1 : 3
    return k
  }

  private startBanquet() {
    const a = rand(TAU)
    const x = Math.max(-ARENA_HALF_W + 210, Math.min(ARENA_HALF_W - 210, this.player.x + Math.cos(a) * 260))
    const y = Math.max(ARENA_MIN_Y + 180, Math.min(ARENA_MAX_Y - 180, this.player.y + Math.sin(a) * 220))
    this.banquet = { x, y, r: 180, timeLeft: 25, progress: 0, need: 12 }
    this.say('团建大圆桌！守 12 秒赢礼盒')
  }

  schedule(dt: number) {
    const t = this.time
    const at = (s: number) => t >= s && t - dt < s
    const wIdx = this.boss && this.boss.life > 0 ? WAVE_TABLE.length - 1 : WAVE_TABLE.findIndex((w) => t < w.until)
    this.wave = wIdx >= 0 ? wIdx : WAVE_TABLE.length - 1
    const cfg = WAVE_TABLE[this.wave]
    const inRush = this.rush > 0 || (t >= 180 && t < 200)
    const minQuota = Math.round(cfg.min * (inRush ? 1.35 : 1))
    const cap = cfg.cap

    if (at(2)) this.rivalSay(CURRENT_CITY.bossTauntStart)
    // 前 45 秒脚本化微型高潮：15s 提前喷井盖 → 22s 首次打爆辣油桶 → 30s 两翼下班潮 → 38s 首颗吸金磁铁瀑布收割
    if (at(15)) {
      const a = rand(TAU)
      const v = { ...this.player }
      move(v, a, 165)
      v.x = Math.max(-ARENA_HALF_W + 90, Math.min(ARENA_HALF_W - 90, v.x))
      v.y = Math.max(ARENA_MIN_Y + 70, Math.min(ARENA_MAX_Y - 90, v.y))
      this.vents = [v]
      this.say('蒸汽井盖喷气！踩上增伤提速')
    }
    if (at(30)) {
      for (let j = 0; j < 7; j++) {
        this.spawn(0, 0, (j - 3) * 44)
        this.spawn(0, Math.PI, (j - 3) * 44)
      }
      this.say('下班人潮两翼涌来！')
    }
    if (at(38)) {
      const ma = rand(TAU)
      const mx = Math.max(-ARENA_HALF_W + 80, Math.min(ARENA_HALF_W - 80, this.player.x + Math.cos(ma) * 135))
      const my = Math.max(ARENA_MIN_Y + 70, Math.min(ARENA_MAX_Y - 80, this.player.y + Math.sin(ma) * 135))
      const mag = this.loot.add(3, mx, my, 24)
      mag.power = 1
      this.say('吸金磁铁出现了！')
    }
    if (at(42) || at(150) || at(240)) this.offerOrder()
    if (at(60)) {
      this.spawnRingSwarm(1, 14, cap)
      this.say('大学生夜宵团来袭！')
    }
    if (at(135) || at(225)) {
      // 避开 90s 首只大胃王与井盖潮重叠，阶梯合围（135s 12人 / 225s 16人）
      this.spawnRingSwarm(t >= 200 ? 1 : 0, t >= 200 ? 16 : 12, cap)
      this.say('食客合围！颠勺滑步突围')
    }
    if (at(75) || at(240) || (this.difficulty >= 1 && at(135))) {
      this.startBanquet()
    }
    if (at(90) || at(270)) {
      this.spawn(5)
      if (t > 200) this.spawn(5)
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
    if (at(180)) {
      this.spawnRingSwarm(1, 16, cap)
      this.say('网红打卡潮 · 20 秒人海来袭')
      this.rivalSay(CURRENT_CITY.bossTauntWave)
      if (this.difficulty === 2) {
        this.spawn(5)
        this.say('地狱加码：探店副手进场！')
      }
    }
    if (!this.boss && at(BOSS_SPAWN_TIME)) {
      this.spawn(7)
      this.say(CURRENT_CITY.bossIntroLine)
      this.rivalSay(CURRENT_CITY.bossTauntSpawn)
    }
    if (at(this.nextBarrel)) {
      const isFirstBarrel = this.nextBarrel <= 22
      this.nextBarrel += 24
      const ba = rand(TAU)
      const bx = Math.max(-ARENA_HALF_W + 80, Math.min(ARENA_HALF_W - 80, this.player.x + Math.cos(ba) * (isFirstBarrel ? 210 : 280)))
      const by = Math.max(ARENA_MIN_Y + 70, Math.min(ARENA_MAX_Y - 80, this.player.y + Math.sin(ba) * (isFirstBarrel ? 210 : 280)))
      const b = this.guests.add(8, bx, by)
      b.hp = b.maxHp = stats[8][0]
      b.r = stats[8][5]
      if (isFirstBarrel) this.say('辣油桶出现！打爆清场掉金币')
    }
    if (Math.floor(t / 45) > Math.floor((t - dt) / 45)) {
      const a = rand(TAU)
      this.vents = [a, a + Math.PI].map((angle) => {
        const v = { ...this.player }
        move(v, angle, 135 + rand(145))
        v.x = Math.max(-ARENA_HALF_W + 90, Math.min(ARENA_HALF_W - 90, v.x))
        v.y = Math.max(ARENA_MIN_Y + 70, Math.min(ARENA_MAX_Y - 90, v.y))
        return v
      })
      this.rush = 10
      this.say('夜宵高峰！踩井盖火力飙升')
    }
    const ventDur = (this.hexes[6] ? 28 : 15) + (this.starterWeapon === 2 ? 4 : 0)
    if (t >= 30 && t < 45) this.vents = []
    else if (t >= 45 && t % 45 >= ventDur) this.vents = []
    this.hot = this.vents.some((v) => dist(v, this.player) <= 78 ** 2)

    // 核心刷怪循环：最低同屏配额（Minimum Quota）强制补怪 + 常规波次涌入
    this.spawnIn -= dt
    if (this.spawnIn <= 0) {
      this.spawnIn += cfg.interval * (inRush ? 0.65 : 1)
      let activeMobs = 0
      for (const e of this.guests.items) if (e.life > 0 && e.leave <= 0 && e.kind < 5) activeMobs++

      if (activeMobs < minQuota) {
        // 低于最低同屏底线：按本波次 batch 上限平滑补齐，既绝不空场找怪，又不因清屏过快引发无限刷怪雪球
        const deficit = Math.min(cfg.batch, minQuota - activeMobs)
        const baseA = rand(TAU)
        for (let j = 0; j < deficit && this.guests.items.length < cap; j++) {
          const k = this.pickMobKind(t)
          this.spawn(k, baseA + (TAU * j) / deficit + (rand(0.25) - 0.125))
        }
      } else if (this.guests.items.length < cap) {
        const k = this.pickMobKind(t)
        const a = rand(TAU)
        const count = k === 1 ? 2 : 1
        for (let j = 0; j < count && this.guests.items.length < cap; j++) {
          this.spawn(k, a, (j - (count - 1) / 2) * 44)
        }
      }
    }
  }

  private detonateBarrel(e: Thing, superBlast = false) {
    e.life = 0
    this.progressOrder('barrel')
    const r = superBlast ? 390 : 195
    const dmg = superBlast ? 240 : 120
    this.sound('boom')
    this.hitstop = Math.max(this.hitstop, superBlast ? 0.06 : 0.045)
    this.onEffect('boom', e.x, e.y, 2)
    this.popup(e, superBlast ? '骑手撞桶！超级爆燃！' : '辣油爆燃！', '#ff8a3d', -3)
    this.grid.around(e, r, (b) => {
      if (b !== e && b.life > 0) this.hit(b, 2, dmg, true)
    })
    if (superBlast) {
      this.loot.add(1, e.x, e.y).power = Math.round(36 * this.diffCfg.coinMul)
      return
    }
    const roll = rand(1)
    if (roll < 0.25) this.loot.add(3, e.x, e.y)
    else if (roll < 0.65) this.loot.add(4, e.x, e.y).power = 28
    else this.loot.add(1, e.x, e.y).power = 18
  }

  private spawnSplitSkewers(origin: Point, skip: Thing) {
    if (this.splitCd > 0) return
    this.splitCd = 0.15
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
    this.popup(p, '街头绝活·巅峰出餐！', '#ffe066')
  }

  hit(e: Thing, i: number, value: number, isSecondary = false) {
    if (e.life <= 0 || e.leave > 0 || this.result) return
    if (e.kind === 7 && this.bossInvuln > 0) return
    const spicy = i === 0 || i === 2 || i === 6
    const fresh = i === 1 || i === 3 || i === 5
    const sweet = i === 7
    const match = (spicy && (e.kind === 1 || e.kind === 5)) || (sweet && e.kind === 2)
    const comboCrit = this.comboTier === 3 ? 0.1 : this.comboTier === 2 ? 0.05 : 0
    const shieldCrit = this.shield > 0 && this.synergyLevel('fresh') >= 3 ? 0.15 : 0
    const critChance =
      0.08 * this.passives[3] +
      (this.hexes[4] ? 0.2 : 0) +
      comboCrit +
      shieldCrit +
      (this.starterWeapon === 3 ? 0.05 : 0)
    const crit = rand(1) < critChance
    const isBossOrElite = e.kind === 5 || e.kind === 7
    const eliteBonus = isBossOrElite
      ? 1 +
        0.15 * this.passives[5] +
        (i === 5 && this.weapons[5] === 6 ? 0.4 : 0) +
        (this.starterWeapon === 5 ? 0.08 : 0)
      : 1
    const fragileBonus = e.fragile > 0 ? 1 + (e.fragileMul || 0.15) : 1
    // 暴击 1.65x（可由紫砂茶宠成长）；口味对味为独立 1.35x（不再开局白送 2.0x 免费秒怪！）
    const critMul = crit ? 1.65 + 0.15 * this.passives[5] + (isBossOrElite && this.passives[5] >= 3 ? 0.3 : 0) : 1
    const matchMul = match ? 1.35 : 1

    // 加法归并通用增伤池（参考土豆兄弟/暗黑：防止 7 个独立乘区连乘导致 2 分钟数值雪崩无敌）
    const litBook = this.save.book.filter(Boolean).length
    const addDmgPool =
      1 +
      0.12 * this.passives[2] +
      0.04 * (this.save.mods[0] || 0) +
      0.02 * litBook +
      (this.hexes[1] ? 0.18 : 0) +
      (spicy && this.hexes[6] ? 0.3 : 0) +
      (spicy && this.hot ? (this.synergyLevel('spicy') >= 3 ? 0.55 : 0.35) : 0) +
      (e.slow > 0 && this.passives[1] >= 3 ? 0.15 : 0)

    let dmg = value * addDmgPool * critMul * matchMul * eliteBonus * fragileBonus

    // 二荆条干辣椒满级：辣味命中残血（<25% HP，非 Boss/油桶）直接一口喂饱
    if (spicy && this.passives[2] >= 3 && e.kind !== 7 && e.kind !== 8 && e.maxHp > 0 && e.hp / e.maxHp < 0.25) {
      dmg = Math.max(dmg, e.hp + 1)
    }

    // Boss 防秒杀软上限：近 1 秒累计承伤超过 500 后，超出部分按 40% 结算
    if (e.kind === 7) {
      if (this.bossSecDmg > 500) {
        dmg *= 0.4
      } else if (this.bossSecDmg + dmg > 500) {
        const under = 500 - this.bossSecDmg
        dmg = under + (dmg - under) * 0.4
      }
      this.bossSecDmg += dmg
    }

    this.output[i] += Math.min(e.hp, dmg)
    e.hp -= dmg
    e.flash = 0.12
    e.squish = 0.16
    // 普攻默认 0 击退，将击退保留为稀缺构筑属性（臭豆腐/老坛酸笋/烤串超武/铁板重击/颠勺滑步）
    this.sound(`hit_${i}` as SoundEvent)

    // 2.5 菜品交叉化学反应（收敛冷却与伤害，既有爽感不秒屏）
    if (i === 4) e.cutTimer = Math.max(e.cutTimer, 2.5)
    if (!isSecondary && e.chemCd <= 0 && e.kind !== 8) {
      // 反应 1：麻辣毒爆（烤串/火锅命中臭豆腐易伤食客）
      if ((i === 0 || i === 2) && e.fragile > 0) {
        e.chemCd = 1.8
        this.sound('boom')
        this.onEffect('boom', e.x, e.y, 2)
        this.popup(e, '麻辣毒爆！', '#f472b6', -3)
        this.grid.around(e, 130, (b) => {
          if (b.life > 0 && b.kind !== 8) this.hit(b, 2, 45, true)
        })
      }
      // 反应 2：铁板弹飞（牛肉丸命中刚被烤冷面切过的食客）
      else if (i === 3 && e.cutTimer > 0) {
        e.chemCd = 1.8
        e.cutTimer = 0
        this.sound('crit')
        this.onEffect('crit', e.x, e.y, 4)
        this.popup(e, '铁板弹飞！', '#ffe066', -3)
        this.hit(e, 4, 42, true)
      }
    }

    // 孜然辣椒面满级：15% 概率焦香暴击回 1 锅气
    if (!isSecondary && this.passives[0] >= 3 && rand(1) < 0.15) {
      this.addHeat(1)
    }
    // 鲜香汤饮 2 件套：鲜香武器命中减速 20%（2s）
    if (fresh && this.synergyLevel('fresh') >= 2) {
      e.slow = Math.max(e.slow, 2.0)
    }

    if (crit) {
      this.sound('crit')
      if (this.hexes[4] || isBossOrElite) this.hitstop = Math.max(this.hitstop, 0.025)
      if (this.hexes[4] && e.kind !== 7) this.knockback(e, aim(this.player, e), 24)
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
      if (!isSecondary && this.hexes[9]) this.spawnSplitSkewers(e, e)
    }

    this.onEffect(crit ? 'crit' : 'hit', e.x, e.y, i)
    if (this.texts.items.length < 32) {
      this.popup(
        { x: e.x + (rand(20) - 10), y: e.y - e.r * 0.5 },
        crit ? `${Math.round(dmg)}!` : `${Math.round(dmg)}`,
        crit ? '#ffe066' : '#ffffff',
        crit ? -3 : -2
      )
    }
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

    if (e.hp > 0) {
      const fireChance = e.kind === 3 || this.hexes[10] ? 0.35 : this.synergyLevel('spicy') >= 3 ? 0.2 : 0
      if (fireChance > 0 && spicy && e.kind !== 7 && e.kind !== 8 && rand(1) < fireChance) {
        e.fire = 1.5
        e.angle = rand(TAU)
        e.hits.clear()
      }
      return
    }

    if (e.kind === 8) {
      e.life = 0
      this.detonateBarrel(e, false)
      return
    }

    // 喂饱食客：不再原地“死亡消散”，而是保持吃饱状态开心蹦跳离场（离场途中免疫攻击/碰撞/伤害）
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

    this.sound('fed')
    this.onEffect('fed', e.x, e.y, i)
    if (e.kind === 6) {
      this.gotCat = true
      this.cat = 20
      this.say('橘猫帮你收摊啦！')
      return
    }
    if (e.kind === 9) {
      // 神秘美食探子被喂饱
      this.vipCoinBonus += 0.25
      this.ignite(12)
      this.say('探子盛赞！12 秒超级爆发 · 金币 +25%')
      this.loot.add(1, e.x, e.y).power = Math.round(60 * this.diffCfg.coinMul)
      return
    }

    this.fed++
    if (e.kind === 5) this.elitesFed++
    if (e.kind === 5) this.progressOrder('elite')
    else this.progressOrder('feed')
    this.combo++
    this.comboTimer = this.synergyLevel('street') >= 2 ? 4.8 : 3.2
    if (this.combo > this.maxCombo) this.maxCombo = this.combo
    this.checkWeaponUnlocks()
    if (this.combo === 10 || this.combo === 25 || this.combo === 50 || this.combo === 100) {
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
    // 棱彩「飞签一分二」2.0 喂饱触发
    if (!isSecondary && this.hexes[9]) this.spawnSplitSkewers(e, e)

    this.popup(e, PRAISES[this.fed % PRAISES.length], '#ffe28a', e.kind)
    if (this.hexes[5] && this.fed % 25 === 0) {
      this.loot.add(1, e.x, e.y - 16).power = 10
    }
    if (!isSecondary && this.hexes[8] && e.kind !== 7) {
      this.sound('boom')
      this.onEffect('boom', e.x, e.y, i)
      this.grid.around(e, 110, (b) => {
        if (b !== e && b.life > 0) this.hit(b, i, 20, true)
      })
    }
    if (e.kind === 7) {
      this.finish('夜市销冠')
      return
    }

    const xpVal = stats[e.kind][3]
    const coinMul = this.diffCfg.coinMul * (1 + this.vipCoinBonus) * (this.fever > 0 ? 1.5 : 1)
    const coinVal = Math.max(1, Math.round(stats[e.kind][4] * coinMul))
    // 精英怪爆出礼花式经验与金币雨
    if (e.kind === 5) {
      this.camZoomPulse = Math.max(this.camZoomPulse, 0.05)
      for (let k = 0; k < 5; k++) {
        const a = (TAU * k) / 5 + rand(0.3)
        const sp = 140 + rand(80)
        const xd = this.loot.add(0, e.x, e.y)
        xd.power = Math.max(2, Math.round(xpVal / 5))
        xd.vx = Math.cos(a) * sp
        xd.vy = Math.sin(a) * sp
      }
      for (let k = 0; k < 6; k++) {
        const a = (TAU * k) / 6 + rand(0.25)
        const sp = 155 + rand(85)
        const cd = this.loot.add(1, e.x, e.y)
        cd.power = Math.max(2, Math.round(coinVal / 6))
        cd.vx = Math.cos(a) * sp
        cd.vy = Math.sin(a) * sp
      }
    } else if (this.loot.items.length >= 220) {
      const existingXp = this.loot.items.find((l) => l.life > 0 && l.kind === 0)
      if (existingXp) existingXp.power += xpVal
      if (rand(1) < 0.25) {
        const existingCoin = this.loot.items.find((l) => l.life > 0 && l.kind === 1)
        if (existingCoin) existingCoin.power += coinVal
      }
    } else {
      const a1 = rand(TAU)
      const drop = this.loot.add(0, e.x - 6, e.y)
      drop.power = xpVal
      drop.vx = Math.cos(a1) * 85
      drop.vy = Math.sin(a1) * 85
      // 普通食客 25% 概率掉金币（配合高密度人海控制单局金币在健康区间）
      if (rand(1) < 0.25) {
        const cDrop = this.loot.add(1, e.x + 6, e.y)
        cDrop.power = coinVal
        cDrop.vx = Math.cos(a1 + Math.PI) * 95
        cDrop.vy = Math.sin(a1 + Math.PI) * 95
      }
    }
    if (e.kind === 5) this.loot.add(2, e.x, e.y - 32)
    else if (this.fed % 60 === 0) this.loot.add(3, e.x, e.y - 24)

    this.addHeat(e.kind === 5 ? 8 : 0.85)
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

  private randomActiveGuest(): Thing | undefined {
    let count = 0
    let pick: Thing | undefined
    for (const e of this.guests.items) {
      if (e.life <= 0 || e.leave > 0) continue
      count++
      if (rand(1) < 1 / count) pick = e
    }
    return pick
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

  orbit(fn: (p: Point, outer: boolean) => void) {
    const l = this.weapons[1]
    if (!l) return
    const total = l === 6 ? 10 : Math.min(5, l + 1)
    for (let j = 0; j < total; j++) {
      const outer = j >= 5
      const a = (outer ? -this.spin : this.spin) + (TAU * j) / Math.min(5, l + 1)
      const r = (outer ? 148 : 92) * this.range
      fn({ x: this.player.x + Math.cos(a) * r, y: this.player.y + Math.sin(a) * r }, outer)
    }
  }

  attack(dt: number) {
    const cdDiv = Math.max(0.45, (1 - 0.08 * this.passives[0]) * (this.hexes[13] ? 0.8 : 1))
    const speed =
      ((this.fever > 0 ? 1.6 : 1) * (this.hot ? 1.2 : 1) * (this.hexes[3] ? 1.1 : 1) * (this.perfectBuff > 0 ? 1.4 : 1)) / cdDiv
    const p = this.player
    this.spin += dt * speed * (2.0 + this.weapons[1] * 0.55)

    // 1. 小笼包蒸笼环绕（AOE护身折价：清脆皮+续航，单挑输出温和）
    this.orbit((o, outer) =>
      this.grid.around(o, 22 + this.weapons[1] * 1.4, (e) => {
        if (e.power > this.clock) return
        const up = this.weapons[1] === 6
        e.power = this.clock + (up ? 0.25 : 0.3) / speed
        const base = up ? 28 : 8 + (this.weapons[1] - 1) * 2.5
        this.hit(e, 1, base)
        if (up) {
          this.steamerHits++
          if (this.steamerHits % 8 === 0) this.heal(1)
          if (outer || e.life > 0) {
            this.grid.around(e, 64, (b) => {
              b.slow = Math.max(b.slow, 2.5)
              if (b !== e) this.hit(b, 1, 10, true)
            })
          }
        }
      })
    )

    // 2. 发射各类主动武器
    for (let i = 0; i < WEAPON_COUNT; i++) {
      const l = this.weapons[i]
      const up = l === 6
      if (!l || i === 1 || (this.cool[i] -= dt * speed) > 0) continue
      const target = this.nearest(p)
      if (!target && i !== 6) continue

      const lvCdMul = up ? 1 : Math.max(0.7, 1 - 0.07 * (l - 1))
      const cooldowns = [
        up ? 0.45 : 0.8, // 0 烤串（单体/穿透）
        0, // 1 蒸笼（AOE护身）
        up ? 2.2 : 2.35, // 2 火锅（AOE阵地）
        up ? 1.0 : 1.05, // 3 牛肉丸（弹射）
        up ? 1.15 : 1.35, // 4 烤冷面（直线穿透）
        up ? 1.35 : 1.55, // 5 工夫茶（Boss狙击）
        up ? 1.55 : 2.05, // 6 臭豆腐（AOE易伤+控场）
        up ? 1.55 : 1.65, // 7 糖画（自动巡猎）
      ]
      this.cool[i] = cooldowns[i] * lvCdMul

      if (i === 6) {
        // 臭豆腐螺蛳粉：真实向外扩散的冲击波（随波圈由内向外依次扫中并丝滑推飞，音画 100% 同步）
        const r = (up ? 210 : 112 + l * 18) * this.range
        const wave = this.shots.add(6, p.x, p.y, 0.38)
        wave.r = r
        wave.power = up ? 1 : 0
        if (up) {
          this.hazards.push({ kind: 'tofu', x: p.x, y: p.y, r: r * 0.68, life: 3.0, tick: 0.5 })
        }
        continue
      }

      if (i === 7) {
        // 糖画转盘：同屏上限 [2,2,3,3,4]，超武 3 条金龙
        const maxActive = up ? 3 : [2, 2, 3, 3, 4][Math.min(4, l - 1)]
        const activeDragons = this.shots.items.filter((s) => s.kind === 7 && s.life > 0)
        const canSpawn = Math.max(0, maxActive - activeDragons.length)
        const baseAngle = target ? aim(p, target) : rand(TAU)
        if (canSpawn === 0 && activeDragons.length > 0) {
          activeDragons[0].life = up ? 3.4 : 2.6 + l * 0.2
        }
        for (let j = 0; j < canSpawn; j++) {
          const q = this.shots.add(7, p.x, p.y, up ? 3.4 : 2.6 + l * 0.2)
          q.angle = baseAngle + (j - (canSpawn - 1) / 2) * 0.7
          q.r = (up ? 28 : 20 + l * 1.5) * this.range
          q.hp = 99
        }
        continue
      }

      const count =
        i === 0
          ? up
            ? 16 // 12 散射 + 4 聚焦锁定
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

      const bossOrMax = i === 5 && up ? this.highestHpTarget() ?? target : target

      for (let j = 0; j < count; j++) {
        const life =
          i === 2
            ? 2.6 + l * 0.4
            : i === 3
            ? 4.4 * this.range
            : i === 4
            ? 1.65
            : i === 5
            ? up
              ? 0.95
              : 0.42 + l * 0.04
            : 1.35 * this.range
        const q = this.shots.add(i, p.x, p.y, life)
        const baseAngle = target ? aim(p, target) : rand(TAU)
        if (i === 0) {
          if (up) {
            if (j < 12) q.angle = baseAngle + (TAU * j) / 12
            else q.angle = baseAngle + (j - 13.5) * 0.12 // 4 根聚焦锁定最近目标
          } else {
            q.angle = baseAngle + (j - (count - 1) / 2) * 0.22
          }
        } else if (i === 3) q.angle = baseAngle + (j - (count - 1) / 2) * (up ? 0.12 : 0.22)
        else if (i === 4) q.angle = baseAngle + (j - (count - 1) / 2) * 0.25
        else if (i === 5) {
          if (up && j === 0 && bossOrMax) {
            q.lockTarget = bossOrMax
            q.angle = aim(p, bossOrMax)
          } else {
            q.angle = baseAngle + (up ? (TAU * j) / 2 : (j - (count - 1) / 2) * 0.34)
          }
        } else q.angle = baseAngle

        q.r =
          i === 2
            ? (54 + l * 10) * this.range
            : i === 4
            ? (up ? 52 : 24 + l * 4) * this.range
            : i === 5
            ? (up ? 480 : 370 + l * 28) * this.range
            : (14 + l * 1.2) * this.range

        if (i === 2) {
          const b = up ? p : j === 0 && target ? target : this.randomActiveGuest() ?? target ?? p
          q.sx = p.x
          q.sy = p.y
          q.tx = b.x + (up ? ((j % 3) - 1) * 155 : j === 0 ? 0 : rand(90) - 45)
          q.ty = b.y + (up ? (Math.floor(j / 3) - 1) * 155 : j === 0 ? 0 : rand(90) - 45)
          q.x = p.x
          q.y = p.y
        }
        q.hp =
          i === 3
            ? (up ? 6 : Math.min(6, l + 2)) + this.passives[4]
            : i === 0
            ? (up ? 8 : 2 + Math.floor(l / 2)) + this.passives[4]
            : up
            ? 8
            : Math.ceil((l + 1) / 2) + this.passives[4]
      }
    }

    // 3. 更新所有投射物/召唤物
    const projSpeedMul = (1 + 0.1 * this.passives[3]) * (this.synergyLevel('street') >= 2 ? 1.2 : 1)
    for (const q of this.shots.items) {
      q.life -= dt
      q.age += dt
      const i = q.kind
      if (i === 8) {
        q.x = this.dashStart.x
        q.y = this.dashStart.y
        continue
      }
      const l = this.weapons[i]
      const up = l === 6

      if (i === 2) {
        const flyDur = 0.34
        if (q.age < flyDur) {
          const u = q.age / flyDur
          q.x = q.sx + (q.tx - q.sx) * u
          q.y = q.sy + (q.ty - q.sy) * u
          continue
        }
        if (!q.power) {
          q.power = 1
          q.x = q.tx
          q.y = q.ty
          this.sound('hit_2')
          this.onEffect('crit', q.x, q.y, 2)
          // 落地热油爆溅（AOE 折价：绝不 1 级瞬秒，逼出阵地持续拉扯）
          const splashDmg = up ? 26 : 7 + l * 2.5
          this.grid.around(q, q.r, (e) => this.hit(e, 2, splashDmg))
        }
        if ((q.wait -= dt) <= 0) {
          q.wait = 0.5 / speed
          const burnDmg = up ? 25 : 5 + (l - 1) * 1.6
          this.grid.around(q, q.r, (e) => {
            if (this.clock - e.burnTick > 0.34) {
              e.burnTick = this.clock
              e.burnCount = 0
            }
            if (e.burnCount >= 2) return
            e.burnCount++
            this.hit(e, 2, burnDmg)
          })
        }
        continue
      }
      if (i === 6) {
        q.x = p.x
        q.y = p.y
        const prog = Math.min(1, q.age / 0.38)
        const curR = q.r * (0.25 + 0.75 * prog)
        const basePush = (up ? 76 : 36 + l * 6) * (1 + 0.18 * this.passives[6] + (this.starterWeapon === 6 ? 0.2 : 0))
        this.grid.around(p, curR, (e) => {
          if (q.hits.has(e) || e.life <= 0) return
          q.hits.add(e)
          this.hit(e, 6, up ? 52 : 15 + (l - 1) * 7.5)
          if (e.life > 0) {
            // 近处推得更猛、边缘推得柔和，手感有层次不生硬
            const dRatio = Math.min(1, Math.sqrt(dist(p, e)) / Math.max(1, q.r))
            const falloff = 1.1 - dRatio * 0.45
            const push = (e.kind === 7 ? basePush * 0.2 : basePush) * falloff
            this.knockback(e, aim(p, e), push)
            e.fragile = Math.max(e.fragile, up ? 4.0 : 2.5)
            e.fragileMul = Math.max(e.fragileMul, up ? 0.35 : 0.15)
          }
        })
        continue
      }
      if (i === 4) {
        const spd = (up ? 580 : 490) * projSpeedMul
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
          const baseDmg = up ? 30 * (q.power ? 1.4 : 1) : 14 + (l - 1) * 2.0
          this.hit(e, 4, baseDmg)
          if (up && q.power && e.life > 0) e.slow = Math.max(e.slow, 1.5)
        })
        continue
      }
      if (i === 5) {
        q.x = p.x
        q.y = p.y
        if (up) {
          if (q.lockTarget && q.lockTarget.life > 0) q.angle = aim(p, q.lockTarget)
          else if (q.lockTarget) q.lockTarget = this.highestHpTarget()
          else q.angle += dt * 2.4
        }
        if ((q.wait -= dt) <= 0) {
          q.wait = 0.16
          const ex = p.x + Math.cos(q.angle) * q.r
          const ey = p.y + Math.sin(q.angle) * q.r
          const halfW = up ? 28 : 19
          for (const e of this.guests.items) {
            if (e.life <= 0 || e.leave > 0) continue
            if (pointSegDistSq(e.x, e.y, p.x, p.y, ex, ey) <= (halfW + e.r) ** 2) {
              this.hit(e, 5, up ? 34 : 12 + (l - 1) * 4.2)
            }
          }
          // 2.5 菜品化学反应 3：滚烫蒸汽爆（工夫茶高压水柱扫过已落地的红油池）
          for (const pot of this.shots.items) {
            if (pot.kind !== 2 || !pot.power || pot.chemCd > 0 || pot.life <= 0) continue
            if (pointSegDistSq(pot.x, pot.y, p.x, p.y, ex, ey) <= (halfW + pot.r * 0.65) ** 2) {
              pot.chemCd = 1.4
              this.sound('boom')
              this.onEffect('dash', pot.x, pot.y, 5)
              this.popup(pot, '滚烫蒸汽！', '#e0f2fe', -3)
              this.grid.around(pot, 150, (b) => {
                if (b.life > 0 && b.kind !== 8) {
                  this.hit(b, 5, 65, true)
                  b.slow = Math.max(b.slow, 2.5)
                  this.knockback(b, aim(pot, b), 45)
                }
              })
            }
          }
        }
        continue
      }
      if (i === 7) {
        const tgt = this.nearest(q)
        if (tgt) q.angle = aim(q, tgt)
        move(q, q.angle, dt * (up ? 440 : 320 + l * 18) * projSpeedMul)
        // 超武金龙游走留下糖丝减速带
        if (up && Math.floor(q.age * 2.5) > Math.floor((q.age - dt) * 2.5) && this.hazards.length < 18) {
          this.hazards.push({ kind: 'sugar', x: q.x, y: q.y, r: 46, life: 2.0, tick: 0 })
        }
        if ((q.wait -= dt) <= 0) {
          let touched = false
          this.grid.around(q, q.r + 12, (e) => {
            this.hit(e, 7, up ? 24 : 11 + (l - 1) * 1.6)
            touched = true
          })
          if (touched) q.wait = up ? 0.3 : 0.38
        }
        continue
      }

      // 0 烤串 & 3 牛肉丸
      if (i === 3 && q.returning) {
        q.angle = aim(q, p)
        move(q, q.angle, dt * (440 + 55 * l) * projSpeedMul)
        if (dist(q, p) < 62 ** 2) {
          q.returning = false
          q.hits.clear()
          const next = this.nearest(p)
          if (next) q.angle = aim(q, next)
        }
        continue
      }

      move(q, q.angle, dt * (i === 3 ? 430 + 55 * l : 580) * projSpeedMul)
      this.grid.around(q, q.r, (e) => {
        if (q.life <= 0 || q.hits.has(e) || q.wait > this.clock) return
        q.hits.add(e)
        const isSplit = i === 0 && q.power >= 100
        const isSataySub = i === 3 && q.power >= 50
        const baseHit = isSplit
          ? 16 + (q.power - 100)
          : isSataySub
          ? 20
          : i === 0
          ? up
            ? 19
            : 16 + (l - 1) * 2.2
          : up
          ? 20 * 1.1 ** (q.power % 5)
          : 12 + (l - 1) * 1.2
        this.hit(e, i, baseHit, isSplit || isSataySub)
        if (i === 0 && up && e.life > 0) this.knockback(e, q.angle, 24)
        if (i === 3 && e.life > 0 && e.kind !== 7 && e.kind !== 8) this.knockback(e, q.angle, 18)
        if (i === 3 && !isSataySub) {
          q.power++
          if (up && q.power % 5 === 0) {
            this.sound('boom')
            this.hitstop = Math.max(this.hitstop, 0.04)
            this.grid.around(q, 132, (b) => this.hit(b, 3, 90, true))
            this.loot.add(1, q.x, q.y).power = Math.round(6 * this.diffCfg.coinMul * (this.fever > 0 ? 2 : 1))
            this.onEffect('boom', q.x, q.y, 3)
            this.popup(q, '五弹爆香！')
          }
          const next = this.nearest(q, e)
          if (next) {
            q.angle = aim(q, next)
            q.hits.clear()
            q.hits.add(e)
          } else {
            // 2.0 单挑 Boss 时自动往返摊车弹射（单挑回弹额外消耗 1 点耐久防无限乒乓失衡）
            q.returning = true
            q.hp--
            q.angle = aim(q, p)
          }
          q.wait = this.clock + 0.04
        }
        if (--q.hp <= 0) q.life = 0
      })
    }
  }

  private damagePlayer(amount: number) {
    if (this.dashInvuln > 0 || amount <= 0) return
    let left = amount
    if (this.shield > 0) {
      const absorb = Math.min(this.shield, left)
      this.shield -= absorb
      left -= absorb
    }
    if (left > 0) {
      this.hp -= left
      this.sound('hurt')
      this.onEffect('hurt', this.player.x, this.player.y)
      if (this.hp <= 0) {
        this.hp = 0
        if (this.enableRevivePrompt && this.revivesLeft > 0) {
          this.pendingRevive = true
        } else {
          this.finish('忙不过来')
        }
      }
    }
  }

  tick(dt: number, x = 0, y = 0) {
    if (this.result) return
    if (this.orderChoices.length) {
      this.orderOfferTimer -= dt
      if (this.orderOfferTimer <= 0) this.acceptOrder(this.orderChoices[0])
    }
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
        e.hp = e.maxHp = Math.round(stats[e.kind][0] * this.diffCfg.hpMul)
        e.r = stats[e.kind][5]
        e.angle = aim(e, this.player)
        if (j % 3 === 0) e.taunt = TAUNTS[j % TAUNTS.length]
      }
    }

    // 2.0 Boss 登场后暂停营业倒计时，进入加时决战
    this.clock += dt
    if (this.boss && this.boss.life > 0) this.overtime += dt
    else this.time += dt

    this.fever = Math.max(0, this.fever - dt)
    this.cat -= dt
    this.magnet -= dt
    this.rush = Math.max(0, this.rush - dt)
    this.messageTime -= dt
    this.tauntTime -= dt
    this.hurt -= dt
    this.dashCd = Math.max(0, this.dashCd - dt)
    this.dashInvuln = Math.max(0, this.dashInvuln - dt)
    this.dashTrail = Math.max(0, this.dashTrail - dt)
    this.perfectBuff = Math.max(0, this.perfectBuff - dt)
    this.blindTimer = Math.max(0, this.blindTimer - dt)
    this.pickupSpeedBuff = Math.max(0, this.pickupSpeedBuff - dt)
    this.splitCd = Math.max(0, this.splitCd - dt)
    this.satayCd = Math.max(0, this.satayCd - dt)
    this.orderFlash = Math.max(0, this.orderFlash - dt)
    if (this.activeOrder) {
      this.activeOrder.timeLeft -= dt
      if (this.activeOrder.timeLeft <= 0) this.failOrder()
    }
    this.spotlightDmgCd = Math.max(0, this.spotlightDmgCd - dt)
    this.flashGlobalCd = Math.max(0, this.flashGlobalCd - dt)
    this.bossInvuln = Math.max(0, this.bossInvuln - dt)
    this.bossSecDmg = Math.max(0, this.bossSecDmg - 500 * dt)
    this.camZoomPulse = Math.max(0, this.camZoomPulse - dt * 0.28)
    this.evoFlash = Math.max(0, this.evoFlash - dt)
    // 首站城市限定招牌菜（杭州 · 龙井虾仁）：茶香回甘，定时回复耐心
    this.cityDishCd -= dt
    if (this.cityDishCd <= 0) {
      this.cityDishCd = CURRENT_CITY.dishInterval
      if (this.hp < this.max) {
        this.heal(CURRENT_CITY.dishHeal)
        this.popup(this.player, `${CURRENT_CITY.dish} · 回甘 +${CURRENT_CITY.dishHeal}`, '#86efac')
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

    if (this.hexes[7]) {
      this.autoMag -= dt
      if (this.autoMag <= 0) {
        this.autoMag = 15
        this.magnet = Math.max(this.magnet, 1.4)
        this.sound('pickup_magnet')
      }
    }

    const p = this.player
    if (x !== 0 || y !== 0) this.facing = Math.atan2(y, x)

    const comboSpd = this.comboTier === 3 ? 0.15 : this.comboTier === 2 ? 0.1 : this.comboTier === 1 ? 0.05 : 0
    const streetSpd = this.synergyLevel('street') >= 2 ? 0.1 : 0
    const s =
      (215 *
        dt *
        (1 +
          0.03 * (this.save.mods[1] || 0) +
          0.05 * this.passives[4] +
          (this.hexes[0] ? 0.15 : 0) +
          comboSpd +
          streetSpd +
          (this.starterWeapon === 4 ? 0.06 : 0) +
          (this.pickupSpeedBuff > 0 ? 0.12 : 0)) *
        (this.hot ? 1.3 : 1) *
        (this.fever > 0 ? 1.2 : 1) *
        (this.blindTimer > 0 ? 0.65 : 1)) /
      Math.max(1, Math.hypot(x, y))
    p.x = Math.max(-ARENA_HALF_W, Math.min(ARENA_HALF_W, p.x + x * s))
    p.y = Math.max(ARENA_MIN_Y, Math.min(ARENA_MAX_Y, p.y + y * s))
    const mLen = Math.hypot(x, y) || 1
    this.moveVx = x !== 0 || y !== 0 ? x / mLen : 0
    this.moveVy = x !== 0 || y !== 0 ? y / mLen : 0

    // 突发大单：公司团建包场更新
    if (this.banquet) {
      this.banquet.timeLeft -= dt
      if (dist(p, this.banquet) <= this.banquet.r ** 2) {
        this.banquet.progress += dt
        if (this.banquet.progress >= this.banquet.need) {
          this.loot.add(2, this.banquet.x, this.banquet.y)
          this.coins += Math.round(120 * this.diffCfg.coinMul)
          this.heal(30)
          this.sound('pickup_chest')
          this.onEffect('evo', p.x, p.y)
          this.say('团建达成！礼盒 +120 金币 +30 耐心')
          this.banquet = null
        }
      }
      if (this.banquet && this.banquet.timeLeft <= 0) {
        this.banquet = null
        this.say('团建客人散场了')
      }
    }

    this.grid.rebuild(this.guests.items)

    // 地面残留（臭豆腐毒雾 / 糖丝减速带）
    for (let idx = this.hazards.length - 1; idx >= 0; idx--) {
      const hz = this.hazards[idx]
      hz.life -= dt
      if (hz.life <= 0) {
        this.hazards.splice(idx, 1)
        continue
      }
      if (hz.kind === 'tofu') {
        hz.tick -= dt
        if (hz.tick <= 0) {
          hz.tick = 0.5
          this.grid.around(hz, hz.r, (e) => {
            if (e.life > 0 && e.kind !== 8) this.hit(e, 6, 15, true)
          })
        }
      } else {
        this.grid.around(hz, hz.r, (e) => {
          if (e.life > 0 && e.kind !== 8) e.slow = Math.max(e.slow, 0.4)
        })
      }
    }

    // 2.0 敌我移速随波次递增（每分钟 +8%，上限 +32%）；开局前 10 秒柔和缓冲，给新手看界面和摸摇杆的反应时间
    const openingSpeedScale = this.time < 10 ? 0.56 + 0.44 * (this.time / 10) : 1
    const waveSpeedScale = (1 + Math.min(0.32, Math.floor(this.time / 60) * 0.08)) * this.diffCfg.spdMul * openingSpeedScale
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
      e.slow -= dt
      e.fragile -= dt
      e.flash -= dt
      e.wait -= dt
      if (e.squish > 0) e.squish = Math.max(0, e.squish - dt)
      if (e.cutTimer > 0) e.cutTimer = Math.max(0, e.cutTimer - dt)
      if (e.chemCd > 0) e.chemCd = Math.max(0, e.chemCd - dt)
      let kbSliding = false
      if (e.kbx !== 0 || e.kby !== 0) {
        const kbSpd = Math.hypot(e.kbx, e.kby)
        if (kbSpd > 460) {
          e.kbx = (e.kbx / kbSpd) * 460
          e.kby = (e.kby / kbSpd) * 460
        }
        const nextX = e.x + e.kbx * dt
        const nextY = e.y + e.kby * dt
        const clampedX = Math.max(-ARENA_HALF_W - 20, Math.min(ARENA_HALF_W + 20, nextX))
        const clampedY = Math.max(ARENA_MIN_Y - 10, Math.min(ARENA_MAX_Y + 20, nextY))
        const hitWall = clampedX !== nextX || clampedY !== nextY
        e.x = clampedX
        e.y = clampedY
        if (kbSpd > 85) {
          kbSliding = true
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
        }
      }
      if (k === 8) continue
      // 2.5 群体软碰撞推挤分离（Crowd Separation：食客不再叠成纸片，人海真正活起来！）
      if (k < 6) {
        let sepX = 0
        let sepY = 0
        let neighbors = 0
        this.grid.around(e, e.r * 0.95, (other) => {
          if (other === e || other.kind === 8 || neighbors >= 5) return
          const dx = e.x - other.x
          const dy = e.y - other.y
          const dSq = dx * dx + dy * dy
          const minD = (e.r + other.r) * 0.82
          if (dSq > 0.01 && dSq < minD * minD) {
            const inv = 1 / Math.sqrt(dSq)
            sepX += dx * inv
            sepY += dy * inv
            neighbors++
          }
        })
        if (neighbors > 0) {
          e.x = Math.max(-ARENA_HALF_W - 20, Math.min(ARENA_HALF_W + 20, e.x + sepX * dt * 82))
          e.y = Math.max(ARENA_MIN_Y - 10, Math.min(ARENA_MAX_Y + 20, e.y + sepY * dt * 82))
        }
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
        move(e, tangent, dt * stats[9][1])
        e.x = Math.max(-ARENA_HALF_W + 40, Math.min(ARENA_HALF_W - 40, e.x))
        e.y = Math.max(ARENA_MIN_Y + 30, Math.min(ARENA_MAX_Y - 40, e.y))
        continue
      }

      // Boss 2.0 双阶段逻辑
      if (k === 7) {
        if (this.bossPhase === 1 && e.hp <= e.maxHp * 0.5) {
          this.bossPhase = 2
          this.bossInvuln = 1.5 // 1.5 秒狂暴转场无敌保护，防止高爆发直接蒸发跳过二阶段演出
          this.camZoomPulse = 0.08
          this.rivalSay(CURRENT_CITY.bossTauntPhase2)
          this.say('博主二阶段！躲聚光灯打辣油桶')
          this.spotlights = [
            { x: e.x - 160, y: e.y, r: 68 },
            { x: e.x + 160, y: e.y, r: 68 },
          ]
          this.bossBarrelCd = 2.0
        }
        // 冲锋 + 召唤随从（限制远程拍客总量不超过 3 只，避免 Boss 战弹幕塞满屏幕）
        if (e.age >= e.next) {
          e.next += this.bossPhase === 2 ? 6.0 : 7.0
          e.wait = 0.85
          e.dash = 0.8
          e.angle = aim(e, p)
          for (let j = 0; j < 4; j++) {
            const mobK = this.countKind(2) < 3 ? 2 : 1
            this.spawn(mobK, (j * TAU) / 4)
          }
        }
        // 差评三连弹幕
        this.bossBulletCd -= dt
        if (this.bossBulletCd <= 0) {
          this.bossBulletCd = this.bossPhase === 2 ? 3.8 : 4.8
          const ba = aim(e, p)
          for (const da of [-0.26, 0, 0.26]) {
            this.enemyBullets.push({
              x: e.x,
              y: e.y,
              vx: Math.cos(ba + da) * 230,
              vy: Math.sin(ba + da) * 230,
              r: 14,
              life: 3.2,
              dmg: 14,
              kind: 'boss',
            })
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
              barrel.hp = barrel.maxHp = stats[8][0]
              barrel.r = stats[8][5]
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
            this.enemyBullets.push({
              x: e.x,
              y: e.y,
              vx: Math.cos(ba + da) * 195,
              vy: Math.sin(ba + da) * 195,
              r: 12,
              life: 3.0,
              dmg: 11,
              kind: 'boss',
            })
          }
        }
      }

      // 打卡拍客（安全阀 2：全局开火节拍令牌 + 0.7s 举自拍杆蓄力预警 + 同屏闪光弹硬上限 4 颗）
      if (k === 2 && d <= 320 ** 2) {
        if (e.dash > 0) {
          e.dash -= dt
          if (e.dash <= 0) {
            const flashCount = this.enemyBullets.filter((b) => b.kind === 'flash').length
            if (flashCount < 4) {
              const spd = 205
              this.enemyBullets.push({
                x: e.x,
                y: e.y,
                vx: Math.cos(e.angle) * spd,
                vy: Math.sin(e.angle) * spd,
                r: 11,
                life: 2.5,
                dmg: 9,
                kind: 'flash',
              })
            }
          }
        } else if (e.age >= (e.next || 1.2) && this.flashGlobalCd <= 0) {
          const flashCount = this.enemyBullets.filter((b) => b.kind === 'flash').length
          if (flashCount < 4) {
            e.next = e.age + 4.5
            e.wait = 1.4
            e.dash = 0.65 // 先举杆蓄力 0.65 秒再发射，给玩家清晰走位反应时间
            e.angle = aim(e, p)
            this.flashGlobalCd = 1.6 // 全局开火节拍：同屏绝不齐射封路
          }
        }
      }
      if (k === 2 && e.wait > 0 && d <= 155 ** 2 && angleDiff(aim(e, p), e.angle) <= 0.62) {
        this.blindTimer = Math.max(this.blindTimer, 0.35)
      }

      if (e.fire > 0) {
        move(e, e.angle, dt * 340)
        this.grid.around(e, e.r, (b) => {
          if (e !== b && !e.hits.has(b) && b.kind !== 8) {
            e.hits.add(b)
            this.knockback(b, aim(e, b), 70)
            this.hit(b, 0, 14, true)
          }
        })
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
          move(e, aim(e, p), dt * stats[k][1] * waveSpeedScale * slowMul)
          if (d > 720 ** 2 && k !== 7) {
            // 远怪实时回收到当前视口边缘，绝不浪费怪池配额
            this.placeOnViewportRing(e, rand(TAU))
          }
        }
      }
      if (e.y < ARENA_MIN_Y - 10) e.y = ARENA_MIN_Y - 10
      if (dist(e, p) < (e.r + 33) ** 2) {
        const dmgScale = 1 + 0.15 * (this.time / 60)
        damage = Math.max(damage, stats[k][2] * dmgScale)
      }
    }

    // 更新 Boss 差评弹幕
    for (let idx = this.enemyBullets.length - 1; idx >= 0; idx--) {
      const b = this.enemyBullets[idx]
      b.life -= dt
      b.x += b.vx * dt
      b.y += b.vy * dt
      if (b.life <= 0) {
        this.enemyBullets.splice(idx, 1)
        continue
      }
      if (dist(b, p) < (b.r + 24) ** 2) {
        b.life = 0
        this.enemyBullets.splice(idx, 1)
        if (this.dashInvuln <= 0) {
          this.damagePlayer(b.dmg || 10)
          this.blindTimer = Math.max(this.blindTimer, b.kind === 'flash' ? 1.0 : 1.5)
          if (this.result) return
        }
      }
    }

    // 更新 Boss 二阶段追踪聚光灯
    for (const sp of this.spotlights) {
      const a = aim(sp, p)
      move(sp, a, dt * 118)
      if (dist(sp, p) <= sp.r ** 2 && this.spotlightDmgCd <= 0) {
        this.spotlightDmgCd = 0.4
        this.damagePlayer(6)
        if (this.result) return
      }
    }

    if (damage && this.hurt <= 0 && this.dashInvuln <= 0) {
      this.hurt = 0.25
      const openingDmgScale = this.time < 10 ? 0.55 : 1
      this.damagePlayer(damage * 0.34 * openingDmgScale)
      if (this.result) return
    }

    this.attack(dt)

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

    const pickupR = 145 * (1 + 0.12 * (this.save.mods[2] || 0) + 0.18 * this.passives[7] + (this.hexes[0] ? 0.25 : 0))
    const xpMul = (1 + 0.08 * (this.save.mods[4] || 0)) * (this.hexes[7] && this.magnet > 0 ? 1.2 : 1)
    const magCoinMul = this.hexes[7] && this.magnet > 0 ? 1.2 : 1

    for (const q of this.loot.items) {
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
      if (!q.wait && (this.cat > 0 || this.magnet > 0 || d < pickupR ** 2)) {
        q.wait = 1
        q.pullDelay = 0.11 // 《吸血鬼幸存者》经典预备动作：先反方向轻弹再高速回吸！
      }
      if (!q.wait) continue
      if (q.pullDelay > 0) {
        q.pullDelay -= dt
        move(q, aim(p, q), dt * 135)
        continue
      }
      if (d < 32 ** 2) {
        if (!q.kind) {
          this.xp += q.power * xpMul
          this.sound('pickup_xp')
          this.onEffect('pickup_xp', p.x, p.y)
          if (this.passives[7] >= 3) this.pickupSpeedBuff = 1.5
        } else if (q.kind === 1) {
          this.coins += Math.max(1, Math.round(q.power * magCoinMul))
          this.sound('pickup_coin')
          this.onEffect('pickup_coin', p.x, p.y)
          if (this.passives[7] >= 3) this.pickupSpeedBuff = 1.5
        } else if (q.kind === 2) {
          this.boxes++
          this.sound('pickup_chest')
        } else if (q.kind === 3) {
          this.magnet = 1.6
          this.sound('pickup_magnet')
          this.say('全屏吸金收摊！')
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
    for (const pool of [this.guests, this.shots, this.loot, this.texts]) pool.sweep()
    this.offer()
  }
}
