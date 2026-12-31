export type Edition = 'wx' | 'tt' | 'web';
interface Release {
  date: string;
  revision: number;
  lines: string[];
}

// 每端按发布时间倒序排列。同日追加更新时递增 revision，旧包不会覆盖新版的已读状态。
export function releases(edition: Edition): Release[] {
  const chengdu = {
    date: '2027-01-01', revision: 3,
    lines: [
      '通关武汉后，点换城去成都锦里。串串香、钟水饺、冒菜和三大炮都能练成招牌。',
      '红锅添锅气，盖碗茶回耐心，两处共用 25 秒。班主变红脸要出圈，变青脸要进圈。',
      '胜利小票可续玩无尽模式。每轮选一次对策，按城市和难度记录本机最佳。无尽不计榜、不发金币。',
      '首页营业单可看赛季进度。每 28 天换季，任选三项目标拿满金币和当季小票章。',
    ],
  };
  const wuhan = {
    date: '2027-01-01', revision: 2,
    lines: [
      '杭州通关后，点首页站牌就能去武汉江汉路。以前通关过也算。',
      '武汉有热干面、面窝、藕汤、鸭脖、豆皮和蛋酒。凑齐热干面、面窝和豆皮，拌面能聚拢更远的食客。',
      '赶路人跑跑停停，晨练客会绕步靠近。热干面宗师挑面时，往亮线之间躲。',
      '两城分别解锁难度、收集印章。武汉普通、进阶、地狱通关额外获得 40、60、80 金币。',
      '武汉新增四枚勋章。每天在武汉喂饱 500 人再得 80 金币，原来三单送券照旧。',
    ],
  };
  const night = {
    date: '2026-12-31', revision: 4,
    lines: [
      '选菜时能看到搭配。凑齐两件或三件，成套的菜会一起亮相。',
      '遇到城管巡查、网红探店或暴雨，由你决定怎么摆摊。',
      '博主半血后会从两翼叫人。狂暴时，看准亮线间的空位躲弹幕。',
      '首次通关就能从小票继续通宵。保留菜单，原局奖励照拿，通宵金币仅当局有效，成绩不计榜。',
    ],
  };
  const highlights = {
    date: '2026-12-31', revision: 3,
    lines: [
      '每天可免费体验一位未解锁摊主一局。金币和进度照常结算，正式解锁后再来盖章。',
      '五项小吃车改造在四级、八级获得新效果，已升级的摊主自动生效。',
      '四种味觉反应有了不同的光效，博主登场时会换战曲。暂停可调音乐、音效和震动。',
      ...(edition === 'tt' ? ['收摊时可把自动剪好的高光发到抖音，剪辑不可用时可分享原录屏。'] : []),
    ],
  };
  const market = {
    date: '2026-12-31', revision: 2,
    lines: [
      '打烊后也有小费。每天完成三单委托能领重随券，新摊主还有七日开摊礼。',
      '夜市勋章增至 30 枚。点首页目标查看进度，稀有勋章还能盖在小票上。',
      '首局更早遇到辣油桶。选菜能看搭配，大胃王礼盒有机会连选三次。',
      '收摊小票记下王牌秘方和关键绝活，也能和这台设备上同档的往绩比一比。',
    ],
  };
  const carts = {
    date: '2026-12-31', revision: 1,
    lines: [
      '六位摊主都坐上了自己的小吃车。选人时能看到各自的拿手绝活和取舍，开局主菜依然自由搭配。',
      '八道主菜换了新特效，暴击、喂饱和招牌进化更醒目。决战时留意博主的红色光圈和易伤闪光。',
      '连续命中的数字会合并显示，多锅同时沸腾时更流畅。',
    ],
  };
  const xhsReward = {
    date: '2026-12-25', revision: 1,
    lines: [
      '小红书端新增官方赞赏入口，收摊小票页与首页底栏均可请摊主加个餐。',
    ],
  };
  const latest = {
    date: '2026-12-23', revision: 2,
    lines: [
      '土哥穿过三名食客就能开猛火，忱宝混搭辣菜触发反应也能攒锅气。',
      '郭帅在茶阵里边走边打，万顺专注两道硬菜并支持四级大师突破。',
      '翔叔的糖兽随最强主菜成长；橘猫摇铃可清弹幕，首领战还会掉招财能量点可捡起爆破回耐。',
      '绝活专场提前到第 2、7、12 级，每道主菜的双路线黄金配方按等级更高的搭档自动切换。',
      '平衡了六位摊主、八道主菜、弱势绝活与调料，进阶和地狱挑战更有层次。',
    ],
  };
  const lastNight = {
    date: '2026-12-22', revision: 4,
    lines: [
      '进阶和地狱会遇到不同队形的人潮。',
      '博主三连拍时别停步，扫拍时用颠勺穿过亮线，绕到身后能让他易伤。',
      '拍客举杆时会亮起闪光，差评变成红色小票。',
      '普通决战时，博主半血后一次发出五条差评。',
      '鲜甜护体每12秒补到8点护盾，有盾时投喂加18%。',
      '空锅赌徒投喂加55%，每10秒扣2点耐心，保留最后1点。',
      '第2、8、15级挑绝活，遇到进化会顺延。',
      '蒸笼打首领更强，修正了分身伤害和重复易伤。',
      '后半场食客更多，普通食客更容易喂饱。',
      '拖动颠勺可瞄准，暂停时可开启快划冲刺。',
      '首页可以回看更新，也能随时写下建议。',
    ],
  };
  const previous = {
    wx: {date: '2026-12-21', revision: 1, lines: ['销冠榜可以看全服排名，也能和好友比成绩。']},
    tt: {date: '2026-12-21', revision: 1, lines: ['可以分享本局录像，在抖音排行榜查看名次。']},
    web: {date: '2026-12-18', revision: 1, lines: ['在小红书里可以查看排行，分享收摊小票。']},
  };
  return edition === 'web'
    ? [chengdu, wuhan, night, highlights, market, carts, xhsReward, latest, lastNight, previous[edition]]
    : [chengdu, wuhan, night, highlights, market, carts, latest, lastNight, previous[edition]];
}

export function updateLog(edition: Edition) {
  const entries = releases(edition);
  const latest = entries[0];
  const version = Number(latest.date.replace(/-/g, '')) * 1000 + latest.revision;
  const key = 'night_market_chef_updates_' + edition;
  function unread() {
    try { return !(Number(localStorage.getItem(key)) >= version); }
    catch { return true; }
  }
  return {
    entries, unread,
    dismiss() {
      try { if (unread()) localStorage.setItem(key, String(version)); }
      catch { /* 存储不可用时仍能关闭 */ }
    },
  };
}
