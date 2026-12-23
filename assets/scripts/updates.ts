export type Edition = 'wx' | 'tt' | 'web';
interface Release {
  date: string;
  revision: number;
  lines: string[];
}

// 每端按发布时间倒序排列。同日追加更新时递增 revision，旧包不会覆盖新版的已读状态。
export function releases(edition: Edition): Release[] {
  const latest = {
    date: '2026-12-23', revision: 1,
    lines: [
      '土哥穿过三名食客就能开猛火。忱宝混搭辣菜，触发反应也能攒锅气。',
      '郭帅在茶阵里边走边打，万顺只练一道菜时出菜更快。',
      '翔叔的糖兽跟着最强主菜成长。橘猫摇铃后捡增益，能炸开人群。',
      '每道主菜都有两种黄金配方，先拿到的搭档决定效果。选调料时就能看到区别。',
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
  return [latest, lastNight, previous[edition]];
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
