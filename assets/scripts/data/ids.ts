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

export const MILESTONE_IDS = [
  'ms_fed_50',
  'ms_burst_2',
  'ms_book_1',
  'ms_win_1',
  'ms_fed_500',
  'ms_fed_2000',
  'ms_fed_10000',
  'ms_burst_10',
  'ms_burst_30',
  'ms_book_4',
  'ms_book_8',
  'ms_chefs',
  'ms_clear_1',
  'ms_clear_2',
  'ms_dash',
  'ms_rider',
  'ms_camera',
  'ms_combo',
  'ms_elite',
  'ms_combo500',
  'ms_dash10',
  'ms_rider1',
  'ms_taste',
  'ms_evo',
  'ms_gold',
  'ms_stamps_2',
  'ms_stamps_4',
  'ms_stamps_6',
  'ms_taste_100',
  'ms_taste_1000',
  'ms_wuhan_first',
  'ms_wuhan_stamps_3',
  'ms_wuhan_stamps_6',
  'ms_wuhan_hell',
] as const

export const CHARACTER_IDS = ['chef_zhang', 'chef_jiao', 'chef_afu', 'chef_tie', 'chef_tang', 'chef_cat'] as const

export type WeaponId = (typeof WEAPON_IDS)[number]
export type ModId = (typeof MOD_IDS)[number]
export type DifficultyId = (typeof DIFF_IDS)[number]
export type MilestoneId = (typeof MILESTONE_IDS)[number]
