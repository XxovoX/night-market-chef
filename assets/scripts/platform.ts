/**
 * 微信小游戏与纯离线 Web 统一平台适配层（零外链，严格兼容离线打包红线）
 * - 微信环境自动对接：右上角胶囊安全区避让、激励视频/分享换奖励、好友排行上报、主动转发
 * - 离线 Web 环境自动降级为本地演示闭环，不依赖任何外部网络
 */

export type RewardScene = 'revive' | 'double_coins' | 'reroll';

export interface ICloudScore {
  fed: number;
  coins: number;
  grade: string;
  difficulty: number;
  title: string;
  at: number;
}

interface WxMiniGameLike {
  getMenuButtonBoundingClientRect?: () => { top: number; bottom: number; left: number; right: number; width: number; height: number };
  getSystemInfoSync?: () => { windowWidth: number; windowHeight: number; statusBarHeight?: number };
  shareAppMessage?: (opts: { title: string; query?: string }) => void;
  showShareMenu?: (opts: { withShareTicket?: boolean; menus?: string[] }) => void;
  setUserCloudStorage?: (opts: { KVDataList: { key: string; value: string }[] }) => void;
  createRewardedVideoAd?: (opts: { adUnitId: string }) => {
    load: () => Promise<void>;
    show: () => Promise<void>;
    onClose: (cb: (res?: { isEnded?: boolean }) => void) => void;
    offClose?: (cb: (res?: { isEnded?: boolean }) => void) => void;
    onError: (cb: () => void) => void;
  };
}

const RANK_STORAGE_KEY = 'night_market_chef_rank_v1';

/** 微信真机上线前填入广告位 ID 即可自动切换激励视频，留空则默认走分享换奖励 */
export const WX_AD_UNIT_IDS: Partial<Record<RewardScene, string>> = {};

function getWx(): WxMiniGameLike | null {
  const g = globalThis as unknown as { wx?: WxMiniGameLike };
  return g.wx && typeof g.wx === 'object' ? g.wx : null;
}

export const platform = {
  isWechat(): boolean {
    return getWx() !== null;
  },

  /** 按当前运行环境判断激励路径：激励视频 / 微信分享 / 离线直领 */
  rewardMode(scene: RewardScene): 'ad' | 'share' | 'offline' {
    const wx = getWx();
    if (wx?.createRewardedVideoAd && WX_AD_UNIT_IDS[scene]) return 'ad';
    if (wx?.shareAppMessage) return 'share';
    return 'offline';
  },

  init() {
    const wx = getWx();
    if (wx?.showShareMenu) {
      try {
        wx.showShareMenu({ withShareTicket: true, menus: ['shareAppMessage', 'shareTimeline'] });
      } catch {}
    }
  },

  /** 计算顶部微信胶囊按钮安全避让高度（px） */
  getCapsuleInsets(): { top: number; right: number } {
    const wx = getWx();
    if (wx?.getMenuButtonBoundingClientRect) {
      try {
        const rect = wx.getMenuButtonBoundingClientRect();
        const sys = wx.getSystemInfoSync?.();
        const winW = sys?.windowWidth || 375;
        return {
          top: Math.max(0, Math.round(rect.bottom + 8)),
          right: Math.max(0, Math.round(winW - rect.left + 8)),
        };
      } catch {}
    }
    return { top: 0, right: 0 };
  },

  /** 激励视频 / 好友分享换奖励统一入口 */
  requestReward(scene: RewardScene, shareTitle: string, onGrant: () => void, onCancel?: () => void) {
    const wx = getWx();
    const adUnitId = WX_AD_UNIT_IDS[scene];

    // 1. 微信真机且已填广告位 ID：拉起激励视频
    if (wx?.createRewardedVideoAd && adUnitId) {
      try {
        const ad = wx.createRewardedVideoAd({ adUnitId });
        const handleClose = (res?: { isEnded?: boolean }) => {
          ad.offClose?.(handleClose);
          if (!res || res.isEnded !== false) onGrant();
          else onCancel?.();
        };
        ad.onClose(handleClose);
        ad.onError(() => {
          // 广告拉取失败时自动降级为分享激励
          wx.shareAppMessage?.({ title: shareTitle });
          setTimeout(onGrant, 500);
        });
        ad.show().catch(() => {
          ad.load()
            .then(() => ad.show())
            .catch(() => {
              wx.shareAppMessage?.({ title: shareTitle });
              setTimeout(onGrant, 500);
            });
        });
        return;
      } catch {}
    }

    // 2. 微信真机未配广告位：拉起微信分享换奖励
    if (wx?.shareAppMessage) {
      try {
        wx.shareAppMessage({ title: shareTitle });
        setTimeout(onGrant, 600);
        return;
      } catch {}
    }

    // 3. 离线 Web / 本地预览：快速模拟激励回执，完整验证局内闭环
    setTimeout(onGrant, 320);
  },

  /** 转发晒单 */
  shareResult(title: string) {
    const wx = getWx();
    if (wx?.shareAppMessage) {
      try {
        wx.shareAppMessage({ title });
        return true;
      } catch {}
    }
    return false;
  },

  /** 上报微信开放数据域好友排行 + 同步写入本地销冠榜 */
  reportScore(entry: Omit<ICloudScore, 'at'>) {
    const record: ICloudScore = { ...entry, at: Date.now() };
    const wx = getWx();
    if (wx?.setUserCloudStorage) {
      try {
        wx.setUserCloudStorage({
          KVDataList: [
            { key: 'max_fed', value: String(record.fed) },
            { key: 'best_record', value: JSON.stringify(record) },
          ],
        });
      } catch {}
    }
    try {
      const list = this.loadLocalRank();
      list.push(record);
      list.sort((a, b) => b.fed - a.fed || b.coins - a.coins);
      window.localStorage.setItem(RANK_STORAGE_KEY, JSON.stringify(list.slice(0, 8)));
    } catch {}
  },

  loadLocalRank(): ICloudScore[] {
    try {
      const raw = window.localStorage.getItem(RANK_STORAGE_KEY);
      const parsed = JSON.parse(raw || '[]');
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  },
};
