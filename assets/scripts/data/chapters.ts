/**
 * 文旅世界观：一城市 · 一图 · 一菜 · 一 Boss
 * 后续每新增一座城市，只需在 CITY_CHAPTERS 追加一条章节配置，并配套地图与关卡内容。
 * 多城市章节本身留到 Phase 4，这里只保留首站杭州。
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
    menuHook: '谁说杭州是美食荒漠？食客正追着美食跑',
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
