import type { Save } from '../core/types'
import type { CityId } from './chapters'
import { names, BOSS_DANMAKU } from './combat'
import { BRANCH_DESC, BRANCH_NAME, GOLDEN_PERKS } from './recipes'
import {
  dishes,
  lore,
  packageEffects,
  packageNames,
  starterTraits,
  SYNERGY_INFO,
  WEAPON_TASTE,
  type TasteId,
} from './weapons'

// 槽位保留原有发牌权重、搭档和禁选关系。局内固定取开局城市，切城不会改写另一局。
const base = {
  dishes,
  lore,
  packageEffects,
  packageNames,
  starterTraits,
  guests: names,
  comments: BOSS_DANMAKU,
  bonds: SYNERGY_INFO,
  tastes: WEAPON_TASTE,
  branches: BRANCH_NAME,
  descriptions: BRANCH_DESC,
  perks: GOLDEN_PERKS as readonly (readonly string[])[],
}

function local<T>(source: readonly T[], ...six: [T, T, T, T, T, T]) {
  return [...six, ...source.slice(6)]
}

const wuhan: typeof base = {
  dishes: local(dishes, '热干面', '面窝', '藕汤', '鸭脖', '豆皮', '蛋酒'),
  packageNames: local(
    packageNames,
    '芝麻酱热干面',
    '双圈芝麻面窝',
    '排骨煨藕汤',
    '麻辣卤鸭脖',
    '三鲜豆皮',
    '桂花甜蛋酒',
  ),
  packageEffects: local(
    packageEffects,
    '面束环射，聚焦首领，缠住沿途食客',
    '双环护体，命中回复耐心，外圈推得更远',
    '九罐齐沸，落点减速，持续投喂',
    '第三击起附易伤，第五弹爆香，非决战时掉金币',
    '四张豆皮来回横扫，回程减速并加重投喂',
    '三道酒花锁敌，命中减速，首领投喂 +20%',
  ),
  lore: local(
    lore,
    '碱水面在滚水里一烫，淋上芝麻酱，趁热挑散才拌得匀。',
    '一勺米浆，中心刮薄，炸出一圈松软、一口酥脆。',
    '吊子里煨着粉藕和排骨，掰开的藕块还能牵出细丝。',
    '卤味浸进骨缝，啃完一节，舌尖才尝到后劲。',
    '蛋皮裹住糯米和鲜馅，翻面煎香，趁热切成方块。',
    '米酒滚开，冲出细细蛋花，撒一撮桂花就能端走。',
  ),
  starterTraits,
  comments: [
    '宗师又挑了一筷子！',
    '多放点萝卜丁！',
    '芝麻酱要趁热拌！',
    '面窝再来一对！',
    '江滩晨练队也来了！',
    '留神！先打爆辣油桶！',
  ],
  guests: names.map((s, i) => (i === 0 ? '过早赶路人' : i === 1 ? '江滩晨练客' : i === 7 ? '热干面宗师' : s)),
  tastes: local<TasteId>(WEAPON_TASTE, 'spicy', 'fresh', 'fresh', 'spicy', 'spicy', 'sweet'),
  bonds: {
    spicy: { ...SYNERGY_INFO.spicy, name: '江城香辣', weapons: [0, 3, 4, 6] },
    fresh: { ...SYNERGY_INFO.fresh, name: '煨汤回甘', weapons: [1, 2, 5] },
    street: {
      ...SYNERGY_INFO.street,
      name: '过早三样',
      weapons: [0, 1, 4],
      desc3: '趁热拌：每 25 连喂送豆皮和糖画，拌面波多聚一圈食客',
    },
  },
  branches: local<[string, string]>(
    BRANCH_NAME,
    ['宽扇挑面', '一筷到底'],
    ['酥边飞溅', '油旋面窝'],
    ['双罐慢煨', '莲藕开花'],
    ['碎卤分香', '越啃越辣'],
    ['加厚糯米', '双铲翻面'],
    ['酒花漫街', '米香追客'],
  ),
  descriptions: local<[string, string]>(
    BRANCH_DESC,
    ['扇面加宽 · 多两束面\n轻推普通食客', '直射穿透 +2\n对精英和首领 +25%'],
    ['酥屑溅射\n小范围减速', '面窝转速 +40%\n环绕暴击 +15%'],
    ['两种汤底交替\n半径 +25% · 白汤减速', '半径缩小 10%\n落地爆溅增强'],
    ['每弹射 3 次\n分出一节鸭脖', '弹射投喂逐次 +15%\n最多叠 4 层'],
    ['豆皮加宽 +40%\n返程留灼烧酱痕', BRANCH_DESC[4][1]],
    ['酒花加宽慢扫\n命中减速 2 秒', BRANCH_DESC[5][1]],
  ),
  perks: local<readonly string[]>(
    GOLDEN_PERKS,
    ['多挑两束面', '增益中多四束面'],
    GOLDEN_PERKS[1],
    ['落汤爆溅更猛', '藕汤范围加大'],
    GOLDEN_PERKS[3],
    GOLDEN_PERKS[4],
    ['锁定酒花更猛', '异常增伤10%'],
  ),
}

const chengdu: typeof base = {
  ...base,
  dishes: ['串串香', '钟水饺', '冒菜', '三大炮', ...dishes.slice(4)],
  packageNames: ['藤椒钵钵鸡', '双盘红油钟水饺', '沸腾牛肉冒菜', '擂鼓三大炮', ...packageNames.slice(4)],
  packageEffects: [
    '竹签环射聚焦首领，穿过普通食客时短暂麻痹减速',
    '双盘环绕，溅汁减速，每命中 8 次回复 1 点耐心',
    '九碗齐沸，落地爆溅并留下红油',
    '每第三弹震退周围食客，第五弹爆香掉金币', ...packageEffects.slice(4),
  ],
  lore: [
    '竹签串起荤素，藤椒油浮在红汤上，一把捞起才过瘾。',
    '薄皮裹着猪肉馅，碗底一勺复制酱油，拌入红油和蒜泥。',
    '一篓菜在滚汤里冒熟，倒进大碗，再浇一勺热油。',
    '糯米团摔在案上砰砰砰，滚过黄豆面，淋上红糖汁。', ...lore.slice(4),
  ],
  guests: names.map((s, i) => i === 7 ? '变脸班主' : s),
  comments: ['再来把串串！', '班主要变脸了！', '盖碗茶续上！', '锣鼓敲起来！', '好巴适！', '打爆辣油桶！'],
  bonds: { ...SYNERGY_INFO, street: { ...SYNERGY_INFO.street, name: '川味三样', weapons: [0, 1, 2, 3],
    desc3: '每 25 连喂送串串和三大炮，钵钵鸡清弹范围扩大' } },
  branches: [['藤椒满把', '竹签穿云'], ['红油溅香', '双盘疾转'], ['鸳鸯冒菜', '热油爆溅'], ['豆粉飞花', '连环擂鼓'], ...BRANCH_NAME.slice(4)],
  descriptions: [BRANCH_DESC[0], [BRANCH_DESC[1][0], '水饺转速 +40%\n环绕暴击 +15%'], BRANCH_DESC[2],
    ['每弹射 3 次\n分出一颗糯米团', BRANCH_DESC[3][1]], ...BRANCH_DESC.slice(4)],
}

export function cityMenu({ cityId }: { cityId: CityId }) {
  return cityId === 'chengdu' ? chengdu : cityId === 'wuhan' ? wuhan : base
}
export function cityBook(s: Save, id = s.cityId) {
  return id === 'chengdu' ? s.chengduBook : id === 'wuhan' ? s.wuhanBook : s.book
}

// 勋章和摊主认已学会的菜，通用菜只算一次。单局投喂加成只取当前城。
export function learnedRecipes(s: Save) {
  return s.book.filter(Boolean).length +
    s.wuhanBook.filter((lit, i) => lit && (i < 6 || !s.book[i])).length +
    s.chengduBook.filter((lit, i) => lit && (i < 4 || (!s.book[i] && (i < 6 || !s.wuhanBook[i])))).length
}
