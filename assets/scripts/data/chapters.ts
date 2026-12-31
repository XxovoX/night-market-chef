/**
 * 文旅世界观：一城市 · 一图 · 一菜 · 一 Boss
 * 后续每新增一座城市，只需在 CITY_CHAPTERS 追加一条章节配置，并配套地图与关卡内容。
 */
import type { Save } from '../core/types'

export type CityId = 'hangzhou' | 'wuhan' | 'chengdu'
export interface ICityChapter {
  id: CityId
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
    menuHook: '谁说杭州是美食荒漠？食客正追着美食跑',
    introLine: '杭州站 · 西湖湖滨开市！食客已追着锅气来啦！',
    dish: '龙井虾仁',
    dishEffect: '每 18 秒茶香回甘 +1 耐心',
    dishInterval: 18,
    dishHeal: 1,
    bossName: '500万粉毒舌探店博主',
    bossIntroLine: '打烊前最后一单：500万粉毒舌博主来杭州直播打假了！',
    bossTauntStart: '5 分钟后直播打假！',
    bossTauntWave: '直播间 50 万人蹲守：杭州到底有没有夜宵？',
    bossTauntSpawn: '镜头对准西湖湖滨了，端出你的招牌菜！',
    bossTauntPhase2: '直播间冲上 100 万，弹幕全在刷「美食荒漠」！',
    bossFeedPopup: '真香封神！杭州不是美食荒漠！',
    victoryTitle: '杭州站 · 今夜销冠！',
    victorySub: '500万粉毒舌博主当场真香 · 杭州不是美食荒漠！',
    culture: ['西湖湖滨', '断桥', '雷峰塔', '三潭印月', '龙井茶'],
    lore: '西湖湖滨的晚风裹着荷香，远处雷峰塔亮起暖金灯火。网上还在吵「杭州是不是美食荒漠」，摊车刚在断桥边支起锅，整条湖岸的游人已经循着锅气追了过来。',
  },
  {
    id: 'wuhan',
    order: 2,
    station: '第二站',
    city: '武汉',
    mapName: '江汉路',
    hashtag: '#武汉过早#',
    menuHook: '谁说过早只能趁早？江汉路的面摊刚刚开火。',
    introLine: '武汉站 · 江汉路开市！第一碗热干面，趁热拌！',
    dish: '热干面',
    dishEffect: '每18秒聚拢减速，耐心 +1',
    dishInterval: 18,
    dishHeal: 1,
    bossName: '热干面宗师',
    bossIntroLine: '热干面宗师来江汉路比拌面！',
    bossTauntStart: '五分钟后，我来挑面！',
    bossTauntWave: '这么晚了，谁还排队过早？',
    bossTauntSpawn: '挑面看手劲，芝麻酱拌匀了没？',
    bossTauntPhase2: '再来一碗！这次多放萝卜丁！',
    bossFeedPopup: '真香！夜里也能过早！',
    victoryTitle: '武汉站 · 今夜销冠！',
    victorySub: '宗师端着空碗，又排到了队尾。',
    culture: ['江汉路', '户部巷', '黄鹤楼', '长江大桥', '汉口江滩'],
    lore: '江风吹进江汉路，面摊边的竹篓上下翻飞。芝麻酱刚浇下去，等着搭末班渡轮的人也停了脚。有人问，这算宵夜，还是明天第一顿过早？',
  },
  {
    id: 'chengdu', order: 3, station: '第三站', city: '成都', mapName: '锦里戏台',
    hashtag: '#成都夜宵#', menuHook: '戏台上锣鼓一响，台下的串串就得起锅。',
    introLine: '锦里开市！到红锅攒锅气，去茶座回耐心',
    dish: '钵钵鸡', dishEffect: '每18秒清弹，川味三样扩大范围',
    dishInterval: 18, dishHeal: 0, bossName: '变脸班主',
    bossIntroLine: '压轴好戏！变脸班主来吃夜宵了！',
    bossTauntStart: '唱完这出戏，我来尝尝！', bossTauntWave: '台下的，给我留把串串！',
    bossTauntSpawn: '锣鼓响了，看清我的脸！', bossTauntPhase2: '红脸躲远，青脸贴近！',
    bossFeedPopup: '巴适！再给我烫一把！', victoryTitle: '成都站 · 今夜销冠！',
    victorySub: '班主卸了妆，还在数碗里的竹签。',
    culture: ['锦里', '武侯祠', '盖碗茶', '川剧变脸'],
    lore: '锣鼓点从檐下传过来，茶客把盖碗往旁边挪了挪，给刚出锅的串串让座。红锅和茶座每次只能选一处，等下一轮再来。班主变红脸时躲出圈，变青脸时贴近他。',
  },
]

export const CURRENT_CITY = CITY_CHAPTERS[0]

export function isCityUnlocked(s: Save, id: unknown): boolean {
  return id === 'hangzhou' || (s.clears.some(Boolean) && (id === 'wuhan' || (id === 'chengdu' && s.wuhanClears.some(Boolean))))
}

export function selectedCity(s: Save): ICityChapter {
  return CITY_CHAPTERS.find(c => c.id === s.cityId && isCityUnlocked(s, c.id)) ?? CURRENT_CITY
}

export function selectCity(s: Save, id: CityId) {
  if (!isCityUnlocked(s, id)) return false
  s.cityId = id
  return true
}

export function cityClears(s: Save, id = s.cityId) {
  return id === 'chengdu' ? s.chengduClears : id === 'wuhan' ? s.wuhanClears : s.clears
}
