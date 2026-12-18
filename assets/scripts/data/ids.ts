/** 运行时仍用数字下标驱动现有武器/改造数组；落盘时写成这些稳定字符串 ID。 */
export const WEAPON_IDS = [
  'dish_skewer',
  'dish_xiaolongbao',
  'dish_hotpot',
  'dish_beefball',
  'dish_coldnoodle',
  'dish_tea',
  'dish_stinky',
  'dish_sugar',
] as const

export const MOD_IDS = ['mod_stove', 'mod_wheels', 'mod_horn', 'mod_sign', 'mod_prep', 'mod_core'] as const

export const DIFF_IDS = ['diff_trial', 'diff_weekend', 'diff_viral'] as const

export const MILESTONE_IDS = ['ms_fed_50', 'ms_burst_2', 'ms_book_1', 'ms_win_1'] as const

export const CHARACTER_IDS = ['chef_zhang', 'chef_jiao', 'chef_afu', 'chef_tie', 'chef_tang', 'chef_cat'] as const

export type WeaponId = (typeof WEAPON_IDS)[number]
export type ModId = (typeof MOD_IDS)[number]
export type DifficultyId = (typeof DIFF_IDS)[number]
export type MilestoneId = (typeof MILESTONE_IDS)[number]
