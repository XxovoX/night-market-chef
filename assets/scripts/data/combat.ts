import { BOSS_MAX_HP, BOSS_SPAWN_TIME } from './constants'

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

export const TAUNTS = ['老板快点！', '排这么久？', '就这手艺？', '好饿啊！', '多放点辣！', '先拍个照']
export const PRAISES = ['真香！再来十串！', '绝了！五星好评！', '香迷糊了！', '老板加微信！']
export const BOSS_DANMAKU = [
  '直播间破100万人了！！',
  '这摊主颠勺好帅！',
  '隔着屏幕都闻到香了',
  '打假失败笑死我了',
  '老板把定位发一下！',
  '前面那个辣油桶快打爆！',
]

// [hp, speed, touchDmg, xp, coin, radius]
export const ENEMY_STATS = [
  [48, 84, 7, 3, 1, 24],
  [38, 124, 6, 4, 1, 22],
  [96, 68, 9, 7, 2, 26],
  [70, 92, 7, 5, 2, 24],
  [84, 185, 13, 8, 3, 25],
  [960, 78, 18, 45, 12, 39],
  [55, 92, 0, 0, 0, 21],
  [BOSS_MAX_HP, 102, 24, 0, 0, 54],
  [58, 0, 0, 0, 0, 26],
  [620, 175, 0, 35, 35, 28],
]

/** 分钟级波次配额表：中后期拉升成团补怪配额与同屏上限，同时用严格单批上限锁死清屏雪球与性能红线 */
export const WAVE_TABLE = [
  { until: 35, min: 8, cap: 24, interval: 0.88, batch: 3 },
  { until: 80, min: 16, cap: 46, interval: 0.72, batch: 4 },
  { until: 140, min: 28, cap: 76, interval: 0.56, batch: 6 },
  { until: 210, min: 44, cap: 108, interval: 0.44, batch: 8 },
  { until: BOSS_SPAWN_TIME, min: 62, cap: 138, interval: 0.36, batch: 11 },
  { until: Infinity, min: 14, cap: 38, interval: 0.85, batch: 2 },
]

export const SELFIE = { range: 155, halfAngle: 0.62, hold: 1.4, windup: 0.65 } as const

// 定点追拍先锁定当前位置。预警期间可走出圈，或用颠勺无敌躲过快门。
export const CAMERA_ATTACKS = [
  null,
  { delay: 1.15, radius: 168, damage: 39, interval: 3.7 },
  { delay: 1.08, radius: 176, damage: 42, interval: 3.25 },
] as const

export const BOSS_PRESSURE = [
  { volley: 4.2, bullet: 16, lightSpeed: 148, lightDamage: 7 },
  { volley: 3.5, bullet: 19, lightSpeed: 152, lightDamage: 7 },
  { volley: 3.05, bullet: 21, lightSpeed: 155, lightDamage: 7 },
] as const

// 跟拍逐次重新锁定。扫拍只在亮线扫过时判定，扇形底色只作预警。
export const SWEEP_HALF_WIDTH = 0.07
export const CAMERA_MOVES = [
  null,
  { burstDelay: 0.9, burstRadii: [92, 110, 126], windup: 1.0, sweepTime: 1.42, arc: 1.78 },
  { burstDelay: 0.83, burstRadii: [96, 115, 135], windup: 0.92, sweepTime: 1.27, arc: 1.98 },
] as const

export type CameraShot = {
  x: number; y: number; r: number; delay: number; remaining: number
} & (
  | { mode: 'spot' }
  | { mode: 'burst'; index: number }
  | { mode: 'sweep'; start: number; arc: number; duration: number; crossed: boolean }
)

export function sweepAngle(shot: Extract<CameraShot, { mode: 'sweep' }>, remaining = shot.remaining) {
  return shot.start + shot.arc * Math.max(0, Math.min(1, -remaining / shot.duration))
}

// 复用选卡暂停和防误触。每项第一张都是照常经营，第二张才改变局势。
export const PATROL_SECONDS = 10
export const STREAM_SECONDS = 12
export const STREAM_TARGET = 25
export const RAIN_TIME = 255
export const NIGHT_EVENTS = [
  { at: 75, title: '城管巡查', cards: [
    { id: 105, action: 'stay', title: '守好摊位', icon: 'cart', badge: '照常营业', desc: '按原计划出餐\n客流不变' },
    { id: 106, action: 'patrol', title: '疏通车道', icon: 'wheel', badge: '骑手穿街', desc: `${PATROL_SECONDS}秒不掉耐心\n收回全场\n经验和金币` },
  ] },
  { at: 120, title: '网红探店', cards: [
    { id: 107, action: 'decline', title: '婉拒直播', icon: 'book', badge: '照常营业', desc: '只做堂食\n客流不变' },
    { id: 108, action: 'live', title: '开播加桌', icon: 'fire', badge: '粉丝涌入', desc: `${STREAM_SECONDS}秒喂饱${STREAM_TARGET}人\n触发锅气爆发` },
  ] },
  { at: RAIN_TIME, title: '暴雨收摊', cards: [
    { id: 109, action: 'continue', title: '撑伞留摊', icon: 'fire', badge: '继续营业', desc: `再守${BOSS_SPAWN_TIME - RAIN_TIME}秒\n迎战探店博主` },
    { id: 110, action: 'close', title: '现在收摊', icon: 'coin', badge: '提前打烊', desc: '保留本局收入\n不算通关' },
  ] },
] as const

// 无尽每轮先看客流再选对策，使用独立编号，避免进入普通发牌池。
export const ENDLESS_EVENTS = [
  { title: '无尽 · 长龙夜', cards: [
    { id: 111, action: 'guard', title: '扎稳摊位', icon: 'cart', badge: '护住摊车', desc: '护盾 +20\n最高 50' },
    { id: 112, action: 'crowd', title: '敞开接单', icon: 'fire', badge: '再来一队', desc: '加一队长龙\n立刻锅气爆发' },
  ] },
  { title: '无尽 · 骑手夜', cards: [
    { id: 113, action: 'rest', title: '歇脚喝茶', icon: 'book', badge: '休整', desc: '回复 18 耐心' },
    { id: 114, action: 'dash', title: '穿街送餐', icon: 'wheel', badge: '走位', desc: '颠勺立即可用\n本轮冷却缩短 25%' },
  ] },
  { title: '无尽 · 评审夜', cards: [
    { id: 115, action: 'collect', title: '收齐小费', icon: 'coin', badge: '清场', desc: '收回全场\n经验和金币' },
    { id: 116, action: 'taste', title: '加开试吃', icon: 'fire', badge: '再请评审', desc: '加一组评审\n本轮投喂 +20%' },
  ] },
] as const
