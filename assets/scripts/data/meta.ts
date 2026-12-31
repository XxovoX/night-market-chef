import { learnedRecipes } from './cityMenu'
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
export const modNodes = [
  ['反应冷却减 0.15 秒', '进化震退并回15耐心'],
  ['颠勺距离 +10%', '完美颠勺掉 1 颗经验球'],
  ['增益拾取范围 +20%', '捡磁铁移速+15% 持续2秒'],
  ['首次致命留1耐心，无敌1.2秒', '每分钟获得 10 护盾'],
  [],
  ['开局自带 20% 锅气', '锅气爆发延长 1 秒'],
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

// 武汉普通介于杭州普通、进阶之间，其余两档延续相近的绝对增幅。
export const WUHAN_DIFFICULTIES = DIFFICULTIES.map((base, i) => {
  const hpMul = [1.12, 1.38, 1.68][i]
  const spdMul = [1.04, 1.11, 1.17][i]
  const bonus = [40, 60, 80][i]
  return { ...base, hpMul, spdMul, bonus, desc: `胃口×${hpMul} · 移速×${spdMul} · 通关另奖 ${bonus} 金币` }
})

export const CHENGDU_DIFFICULTIES = DIFFICULTIES.map((base, i) => {
  const hpMul = [1.21, 1.48, 1.78][i]
  const spdMul = [1.06, 1.13, 1.19][i]
  const bonus = [60, 80, 100][i]
  return { ...base, hpMul, spdMul, bonus, desc: `胃口×${hpMul} · 移速×${spdMul} · 通关另奖 ${bonus} 金币` }
})

export const cityDifficulty = { hangzhou: DIFFICULTIES, wuhan: WUHAN_DIFFICULTIES, chengdu: CHENGDU_DIFFICULTIES }

export const MEDAL_BUDGET = 800
export const medalGroups = ['新手开摊','经营成长','操作影帝','风味宗师','武汉夜市']
export interface IMilestone {
  stamp?: string
  stampCity?: import('./chapters').CityId
  id: number
  title: string
  reward: number
  target: number
  progress: (s: Save) => number
}

export const MILESTONES: IMilestone[] = [
  { id: 0, title: '累计喂饱 50 名食客', reward: 50, target: 50, progress: (s) => s.totalFed },
  { id: 1, title: '累计触发 2 次锅气爆发', reward: 80, target: 2, progress: (s) => s.totalBursts },
  { id: 2, title: '合成点亮 1 道招牌套餐', reward: 120, target: 1, progress: (s) => learnedRecipes(s) },
  { id: 3, title: '喂服 500 万粉毒舌博主', reward: 200, target: 1, progress: (s) => s.wins },
  { id: 4, title: '累计喂饱 500 人', target: 500, reward: 80, progress: (s) => s.totalFed },
  { id: 5, title: '累计喂饱 2000 人', target: 2000, reward: 100, progress: (s) => s.totalFed },
  { id: 6, title: '累计喂饱 10000 人', target: 10000, reward: 150, progress: (s) => s.totalFed },
  { id: 7, title: '累计锅气爆发 10 次', target: 10, reward: 100, progress: (s) => s.totalBursts },
  { id: 8, title: '累计锅气爆发 30 次', target: 30, reward: 100, progress: (s) => s.totalBursts },
  { id: 9, title: '点亮 4 道招牌套餐', target: 4, reward: 120, progress: (s) => learnedRecipes(s) },
  { id: 10, title: '点亮 8 道招牌套餐', target: 8, reward: 120, progress: (s) => learnedRecipes(s) },
  { id: 11, title: '解锁 6 位摊主', target: 6, reward: 120, progress: (s) => s.chefs.filter(Boolean).length },
  { id: 12, title: '通关进阶档', target: 1, reward: 180, progress: (s) => +(s.clears[1] || s.wuhanClears[1] || s.chengduClears[1]) },
  { id: 13, title: '通关地狱档', target: 1, reward: 240, progress: (s) => +(s.clears[2] || s.wuhanClears[2] || s.chengduClears[2]), stamp: '不夜城销冠' },
  { id: 14, title: '单局完美颠勺 5 次', target: 5, reward: 100, progress: (s) => s.market.best[0] },
  { id: 15, title: '单局骑手撞桶 3 次', target: 3, reward: 200, progress: (s) => s.market.best[1], stamp: '骑手克星' },
  { id: 16, title: '单局诱使首领入镜 2 次', target: 2, reward: 180, progress: (s) => s.market.best[2], stamp: '镜头大师' },
  { id: 17, title: '单局 150 连喂', target: 150, reward: 100, progress: (s) => s.market.best[3] },
  { id: 18, title: '大胃王出场至喂饱无伤', target: 1, reward: 150, progress: (s) => s.market.best[4] },
  { id: 19, title: '单局 500 连喂', target: 500, reward: 150, progress: (s) => s.market.best[3] },
  { id: 20, title: '单局完美颠勺 10 次', target: 10, reward: 180, progress: (s) => s.market.best[0], stamp: '颠勺影帝' },
  { id: 21, title: '骑手撞桶 1 次', target: 1, reward: 80, progress: (s) => s.market.best[1] },
  { id: 22, title: '单局触发 3 种反应', target: 3, reward: 140, progress: (s) => s.market.best[5] },
  { id: 23, title: '单局进化 3 道招牌', target: 3, reward: 160, progress: (s) => s.market.best[6], stamp: '西湖满汉全席', stampCity: 'hangzhou' },
  { id: 24, title: '单局点亮 2 个黄金配方', target: 2, reward: 160, progress: (s) => s.market.best[7], stamp: '黄金大厨' },
  { id: 25, title: '用 2 位摊主通关杭州', target: 2, reward: 100, progress: (s) => s.stamps.filter(x => x.endsWith('@hangzhou')).length },
  { id: 26, title: '用 4 位摊主通关杭州', target: 4, reward: 200, progress: (s) => s.stamps.filter(x => x.endsWith('@hangzhou')).length },
  { id: 27, title: '用 6 位摊主通关杭州', target: 6, reward: 300, progress: (s) => s.stamps.filter(x => x.endsWith('@hangzhou')).length, stamp: '六味传奇', stampCity: 'hangzhou' },
  { id: 28, title: '累计触发 100 次反应', target: 100, reward: 120, progress: (s) => s.tasteReactions },
  { id: 29, title: '累计触发 1000 次反应', target: 1000, reward: 120, progress: (s) => s.tasteReactions },
  { id: 30, title: '首次通关武汉', target: 1, reward: 120, progress: s => +s.wuhanClears[0] },
  { id: 31, title: '用 3 位摊主通关武汉', target: 3, reward: 180, progress: s => s.stamps.filter(x => x.endsWith('@wuhan')).length },
  { id: 32, title: '用 6 位摊主通关武汉', target: 6, reward: 300, progress: s => s.stamps.filter(x => x.endsWith('@wuhan')).length, stamp: '江城六味', stampCity: 'wuhan' },
  { id: 33, title: '通关武汉地狱档', target: 1, reward: 240, progress: s => +s.wuhanClears[2], stamp: '江汉路销冠', stampCity: 'wuhan' },
]

export function closestMedal(s: Save) {
  let best = -1, ratio = -1
  for (const m of MILESTONES) {
    if (s.claimed[m.id]) continue
    const value = Math.min(1,m.progress(s)/m.target)
    if (value > ratio) { best = m.id; ratio = value }
  }
  return best
}
