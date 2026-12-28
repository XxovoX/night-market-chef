import type { Save } from '../core/types'

export const XP_PICKUP_PER_LEVEL = 3
export const ITEM_PICKUP_PER_LEVEL = 12

export function formatPickupLine(level: number) {
  return `经验球范围 +${level * XP_PICKUP_PER_LEVEL}% · 其他拾取范围 +${level * ITEM_PICKUP_PER_LEVEL}%`
}

export const mods = ['炉灶火力', '防滑车轮', '叫卖大喇叭', '招牌稳固', '备菜效率', '旺火炉芯']
export const benefits = [
  '基础投喂 +2% · 局内成长最高 +16%',
  '移速 +3%',
  formatPickupLine(1),
  '耐心上限 +15',
  '经验 +8% · Lv.3/6/8重随+1',
  '爆发所需锅气 -3',
]
export const MOD_COSTS = [50, 110, 210, 360, 580, 900, 1400, 2100]

export const DIFF_UNLOCK_HINTS = ['初始开放', '通关「夜市试营业」解锁', '通关「周末黄金周」解锁']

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
  { id: 1, name: '周末黄金周', desc: '食客胃口 1.25x · 移速 1.08x · 金币 1.35x', hpMul: 1.25, spdMul: 1.08, coinMul: 1.35, badge: '进阶' },
  { id: 2, name: '网红不夜城', desc: '食客胃口 1.55x · 移速 1.15x · 金币 1.8x', hpMul: 1.55, spdMul: 1.15, coinMul: 1.8, badge: '地狱' },
]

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
