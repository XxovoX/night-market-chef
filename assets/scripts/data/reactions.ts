import type { TasteId } from './weapons'

export type ReactionId = 'nuke' | 'steam' | 'caramel' | 'relief'

const PAIRS: Record<string, ReactionId> = {
  'spicy+stinky': 'nuke',
  'fresh+spicy': 'steam',
  'spicy+sweet': 'caramel',
  'fresh+sweet': 'relief',
}

/** 两种不同口味在 1.5 秒内打到同一食客时对上的反应。没有组合则返回空。 */
export function pairReaction(a: TasteId | string, b: TasteId | string): ReactionId | '' {
  if (!a || !b || a === b) return ''
  const key = a < b ? `${a}+${b}` : `${b}+${a}`
  return PAIRS[key] || ''
}
