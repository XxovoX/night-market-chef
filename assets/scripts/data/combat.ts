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
  [960, 78, 18, 45, 18, 39],
  [55, 92, 0, 0, 0, 21],
  [BOSS_MAX_HP, 102, 24, 0, 0, 54],
  [58, 0, 0, 0, 0, 26],
  [620, 175, 0, 35, 35, 28],
]

/** 分钟级波次配额表：带严格单批补怪上限(batch)，既保证绝不空场找怪，又彻底锁死清屏武器触发无限刷怪雪球 */
export const WAVE_TABLE = [
  { until: 35, min: 7, cap: 22, interval: 0.9, batch: 2 },
  { until: 80, min: 14, cap: 42, interval: 0.78, batch: 3 },
  { until: 140, min: 22, cap: 65, interval: 0.68, batch: 4 },
  { until: 210, min: 32, cap: 90, interval: 0.58, batch: 4 },
  { until: BOSS_SPAWN_TIME, min: 44, cap: 115, interval: 0.5, batch: 5 },
  { until: Infinity, min: 14, cap: 38, interval: 0.85, batch: 2 },
]
