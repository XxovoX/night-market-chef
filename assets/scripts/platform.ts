/**
 * 微信小游戏与纯离线 Web 统一平台适配层（零外链，严格兼容离线打包红线）
 * - 微信环境自动对接：右上角胶囊安全区避让、激励视频、好友排行上报、主动转发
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
  vibrateShort?: (opts: { type: 'heavy' | 'medium' | 'light' }) => void;
  getMenuButtonBoundingClientRect?: () => { top: number; bottom: number; left: number; right: number; width: number; height: number };
  getSystemInfoSync?: () => { windowWidth: number; windowHeight: number; statusBarHeight?: number };
  shareAppMessage?: (opts: { title: string; query?: string; imageUrl?: string }) => void;
  showShareMenu?: (opts: { withShareTicket?: boolean; menus?: string[] }) => void;
  getOpenDataContext?: () => { postMessage(message: unknown): void };
  createRewardedVideoAd?: (opts: { adUnitId: string }) => {
    load: () => Promise<void>;
    show: () => Promise<void>;
    onClose: (cb: (res?: { isEnded?: boolean }) => void) => void;
    offClose?: (cb: (res?: { isEnded?: boolean }) => void) => void;
    onError: (cb: () => void) => void;
    offError?: (cb: () => void) => void;
  };
}

/** 小红书小工具容器注入的排行榜能力（客户端 9.51+，内测） */
interface XhsRankEntry {
  rank: number;
  score: number;
  nickname: string;
}
interface XhsMyRank {
  status: 'EXACT' | 'OVER_LIMIT' | 'NO_SCORE' | 'NOT_PARTICIPATING';
  rank: number | null;
  score: number | null;
}
interface XhsWindowRect { top: number; bottom: number; left: number; right: number; width: number; height: number }
interface XhsWindowInfo {
  pixelRatio?: number;
  windowWidth?: number;
  windowHeight?: number;
  safeArea?: { top: number; bottom: number; left: number; right: number };
  menuButtons?: { capsule?: XhsWindowRect | null };
}
interface XhsLaunchOptions {
  miniToolEnv?: {
    buildVersion?: string | number;
    userDataPath?: string;
  };
}
interface XhsMiniToolLike {
  submitScore?: (opts: { board?: number; score: number }) => Promise<{ score: number }>;
  getRankList?: (opts: { board?: number; period?: 'all' | 'month' | 'week' | 'day' }) => Promise<{ data: XhsRankEntry[] }>;
  getMyRank?: (opts: { board?: number; period?: 'all' | 'month' | 'week' | 'day' }) => Promise<XhsMyRank>;
  getWindowInfo?: () => Promise<XhsWindowInfo>;
  getLaunchOptions?: () => Promise<XhsLaunchOptions>;
  /** 调起当前小工具的赞赏流程（客户端 9.53.3+） */
  rewardAuthor?: () => Promise<{ errMsg?: string }>;
  /** 分享小工具卡片或指定图片（9.53+，仅全屏容器） */
  share?: (opts: { type: 'card' | 'image'; image_resource?: string }) => Promise<void>;
  /** 屏幕常亮（9.55+） */
  setKeepScreenOn?: (opts: { keepScreenOn: boolean }) => Promise<void>;
  /** 发布笔记，带入图文（mediaInfo.image_resources 支持 base64/本地路径） */
  postNote?: (opts: {
    title?: string;
    content?: string;
    pageType?: 'photo_publish' | 'video_publish' | 'slides_edit';
    mediaInfo: { image_resources?: { url: string }[] };
  }) => Promise<void>;
  /** 短振动反馈（9.50+，type=heavy/medium/light） */
  vibrateShort?: (opts: { type: 'heavy' | 'medium' | 'light' }) => Promise<void>;
}
interface XhsLike {
  miniTool?: XhsMiniToolLike;
  launchOptions?: XhsLaunchOptions;
}

/** 小红书赞赏接口最低客户端版本（9.53.3 -> 9533） */
export const XHS_REWARD_MIN_VERSION = 9533;

/** 解析小红书 buildVersion（末三位为编译序号），如 9533001 -> 9533 */
export function parseXhsClientVersion(buildVersion: unknown): number {
  const n = Number(buildVersion);
  if (!Number.isFinite(n) || n <= 0) return 0;
  return Math.floor(n / 1000);
}

const RANK_STORAGE_KEY = 'night_market_chef_rank_v1';
const XHS_RANK_BOARD = 1;
/** 榜单结果本地缓存 30~60s，避免密集调用触发 150 QPS 限频 */
const XHS_RANK_CACHE_MS = 45_000;
let xhsRankCache: { at: number; list: XhsRankEntry[] } | null = null;
let xhsMyRankCache: { at: number; mine: XhsMyRank } | null = null;
/** 小红书容器胶囊避让缓存，由 applyCapsuleInsets 异步写入 */
let xhsCapsuleInsets: { top: number; right: number } = { top: 0, right: 0 };
/** 按容器实例缓存赞赏版本探测结果，避免重复调用 getLaunchOptions */
const xhsRewardSupportCache = new WeakMap<XhsMiniToolLike, Promise<boolean>>();
let pendingXhsReward = false;

function getXhsRoot(): XhsLike | null {
  const g = globalThis as unknown as { xhs?: XhsLike };
  return g.xhs && typeof g.xhs === 'object' ? g.xhs : null;
}

function getXhsMiniTool(): XhsMiniToolLike | null {
  const root = getXhsRoot();
  return root && root.miniTool && typeof root.miniTool === 'object'
    ? root.miniTool
    : null;
}

declare const __WX_ADS__: Partial<Record<RewardScene, string>>;
declare const __TT_ADS__: Partial<Record<RewardScene, string>>;
export const WX_AD_UNIT_IDS = typeof __WX_ADS__ === 'undefined' ? {} as Partial<Record<RewardScene, string>> : __WX_ADS__;
export const TT_AD_UNIT_IDS = typeof __TT_ADS__ === 'undefined' ? {} as Partial<Record<RewardScene, string>> : __TT_ADS__;
let pendingAd = false;

function getTt(): WxMiniGameLike | null {
  const g = globalThis as unknown as { tt?: WxMiniGameLike & { createCanvas?: unknown } };
  return g.tt && typeof g.tt === 'object' && typeof g.tt.createCanvas === 'function' ? g.tt : null;
}

function getWx(): WxMiniGameLike | null {
  if (getTt()) return null;
  const g = globalThis as unknown as { wx?: WxMiniGameLike };
  return g.wx && typeof g.wx === 'object' ? g.wx : null;
}

function getMiniHost(): WxMiniGameLike | null {
  return getTt() || getWx();
}

let lastHaptic = -Infinity;
const vibration = { perfect: 'medium', blast: 'heavy', evolution: 'medium', prism: 'medium', hurt: 'light', victory: 'heavy' } as const;

export const platform = {
  isWechat(): boolean {
    return getWx() !== null;
  },

  isDouyin(): boolean {
    return getTt() !== null;
  },

  isMiniGame(): boolean {
    return getMiniHost() !== null;
  },

  /** 是否运行在小红书小工具容器内（容器注入 window.xhs.miniTool） */
  isXhsMiniTool(): boolean {
    return getXhsMiniTool() !== null;
  },

  rewardMode(scene: RewardScene): 'ad' | 'unavailable' | 'offline' {
    const tt = getTt();
    const host = tt || getWx();
    if (!host) return 'offline';
    const adMap = tt ? TT_AD_UNIT_IDS : WX_AD_UNIT_IDS;
    return host.createRewardedVideoAd && adMap[scene] ? 'ad' : 'unavailable';
  },

  init() {
    const host = getMiniHost();
    if (host?.showShareMenu) {
      try {
        host.showShareMenu({ withShareTicket: true, menus: ['shareAppMessage', 'shareTimeline'] });
      } catch {}
    }
  },

  /** 计算顶部胶囊按钮安全避让高度（px）。微信/抖音同步读取；小红书读取异步缓存结果。 */
  getCapsuleInsets(): { top: number; right: number } {
    const host = getMiniHost();
    if (host?.getMenuButtonBoundingClientRect) {
      try {
        const rect = host.getMenuButtonBoundingClientRect();
        const sys = host.getSystemInfoSync?.();
        const winW = sys?.windowWidth || 375;
        return {
          top: Math.max(0, Math.round(rect.bottom + 8)),
          right: Math.max(0, Math.round(winW - rect.left + 8)),
        };
      } catch {}
    }
    // 小红书容器：异步 getWindowInfo 的结果缓存（见 applyCapsuleInsets）
    return xhsCapsuleInsets;
  },

  /**
   * 把胶囊避让写入 stage 的 CSS 变量。仅微信小游戏需要（其胶囊在右上且会遮挡顶部 HUD）。
   * 小红书容器的退出/分享胶囊同样在右上，但本作顶部可交互按钮已全部移到左上与底部，
   * 且注入 --wx-top/--wx-right 会挤压布局并使文字错位，故小红书容器不做任何 CSS 变量注入。
   */
  async applyCapsuleInsets(stage: HTMLElement): Promise<void> {
    const host = getMiniHost();
    if (host?.getMenuButtonBoundingClientRect) {
      const ins = this.getCapsuleInsets();
      if (ins.top > 0) stage.style.setProperty('--wx-top', `${ins.top}px`);
      if (ins.right > 0) stage.style.setProperty('--wx-right', `${ins.right}px`);
    }
    // 小红书容器：不注入 CSS 变量，由按钮位置本身避开胶囊
  },

  requestReward(scene: RewardScene, onGrant: () => void, onCancel?: (reason: 'closed' | 'failed') => void) {
    const tt = getTt();
    const host = tt || getWx();
    if (!host) { setTimeout(onGrant, 320); return; }
    if (pendingAd) return;
    const adUnitId = (tt ? TT_AD_UNIT_IDS : WX_AD_UNIT_IDS)[scene];
    if (!host.createRewardedVideoAd || !adUnitId) { onCancel?.('failed'); return; }
    pendingAd = true;
    let finished = false;
    let ad: ReturnType<NonNullable<WxMiniGameLike['createRewardedVideoAd']>> | undefined;
    const finish = (status: 'ended' | 'closed' | 'failed') => {
      if (finished) return;
      finished = true;
      pendingAd = false;
      clearTimeout(timer);
      try { ad?.offClose?.(close); ad?.offError?.(error); } catch {}
      if (status === 'ended') onGrant();
      else onCancel?.(status);
    };
    const close = (res?: { isEnded?: boolean }) => finish(res?.isEnded === true ? 'ended' : 'closed');
    const error = () => finish('failed');
    const timer = setTimeout(error, 120000);
    try {
      const video = ad = host.createRewardedVideoAd({ adUnitId });
      video.onClose(close);
      video.onError(error);
      video.show().catch(async () => {
        if (finished) return;
        await video.load();
        if (!finished) await video.show();
      }).catch(error);
    } catch { error(); }
  },

  /** 转发晒单 */
  shareResult(title: string, imageUrl?: string) {
    const host = getMiniHost();
    if (host?.shareAppMessage) {
      try {
        host.shareAppMessage(imageUrl ? { title, imageUrl } : { title });
        return true;
      } catch {}
    }
    return false;
  },

  /** 微信向开放数据域上报成绩，抖音由 tt-platform 上报官方托管榜，网页版保留历史记录 */
  reportScore(entry: Omit<ICloudScore, 'at'>) {
    const record: ICloudScore = { ...entry, at: Date.now() };
    if (getTt()) return;
    const wx = getWx();
    if (wx) {
      try { wx.getOpenDataContext?.().postMessage({ type: 'score', best: record }); } catch {}
      return;
    }
    try {
      const list = this.loadLocalRank();
      list.push(record);
      list.sort((a, b) => b.fed - a.fed || b.coins - a.coins);
      window.localStorage.setItem(RANK_STORAGE_KEY, JSON.stringify(list.slice(0, 8)));
    } catch {}


    // 小红书容器：向平台排行榜提交成绩；昵称由平台填充，不采集/存储用户资料。
    const mt = getXhsMiniTool();
    if (mt?.submitScore) {
      // 分数量级可控：喂饱人数为主、金币为辅，均为非负且远小于 1e6。
      const score = record.fed * 1000 + Math.min(999, record.coins);
      mt.submitScore({ board: XHS_RANK_BOARD, score })
        .then(() => {
          // 提交成功后让本地缓存失效，下次进入榜单拉取最新数据。
          xhsRankCache = null;
          xhsMyRankCache = null;
        })
        .catch(() => {
          // 未授权（1005/1006）、榜单未就绪或限频时静默降级为本地榜。
        });
    }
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

  /**
   * 读取小红书平台排行榜（前 100 名）。返回 null 表示不可用/未授权/未就绪，调用方降级本地榜。
   * 昵称由平台填充并仅在返回值中出现，不做任何本地持久化。
   */
  async loadXhsRank(force = false): Promise<XhsRankEntry[] | null> {
    const mt = getXhsMiniTool();
    if (!mt?.getRankList) return null;
    const now = Date.now();
    if (!force && xhsRankCache && now - xhsRankCache.at < XHS_RANK_CACHE_MS) {
      return xhsRankCache.list;
    }
    try {
      const res = await mt.getRankList({ board: XHS_RANK_BOARD, period: 'all' });
      const list = Array.isArray(res?.data) ? res.data : [];
      xhsRankCache = { at: now, list };
      return list;
    } catch {
      return null;
    }
  },

  /** 读取本人在小红书平台排行榜的名次。status 需先判断再消费 rank/score。 */
  async loadMyXhsRank(): Promise<XhsMyRank | null> {
    const mt = getXhsMiniTool();
    if (!mt?.getMyRank) return null;
    const now = Date.now();
    if (xhsMyRankCache && now - xhsMyRankCache.at < XHS_RANK_CACHE_MS) {
      return xhsMyRankCache.mine;
    }
    try {
      const mine = await mt.getMyRank({ board: XHS_RANK_BOARD, period: 'all' });
      if (!mine || !mine.status) return null;
      xhsMyRankCache = { at: now, mine };
      return mine;
    } catch {
      return null;
    }
  },

  // ===== 小红书容器 · 社交与体验能力（均做方法存在性检测，失败静默降级，不阻塞游戏） =====

  /** 分享小工具卡片（拉新）。返回是否由容器成功发起。 */
  async xhsShareCard(): Promise<boolean> {
    const mt = getXhsMiniTool();
    if (!mt?.share) return false;
    try {
      await mt.share({ type: 'card' });
      return true;
    } catch {
      return false;
    }
  },

  /** 分享指定图片（战绩小票 PNG，站内私信）。image_resource 为 data: base64。 */
  async xhsShareImage(dataUrl: string): Promise<boolean> {
    const mt = getXhsMiniTool();
    if (!mt?.share || !dataUrl) return false;
    try {
      await mt.share({ type: 'image', image_resource: dataUrl });
      return true;
    } catch {
      return false;
    }
  },

  /** 游戏期间屏幕常亮，结束传 false 撤销。 */
  async xhsKeepScreenOn(on: boolean): Promise<void> {
    const mt = getXhsMiniTool();
    if (!mt?.setKeepScreenOn) return;
    try {
      await mt.setKeepScreenOn({ keepScreenOn: !!on });
    } catch {
      // 旧客户端或调用失败不阻塞游戏
    }
  },

  /** 唤起笔记发布页并带入战绩图，用户可继续编辑或取消。 */
  async xhsPostNote(title: string, content: string, dataUrl: string): Promise<boolean> {
    const mt = getXhsMiniTool();
    if (!mt?.postNote || !dataUrl) return false;
    try {
      await mt.postNote({
        title,
        content,
        pageType: 'photo_publish',
        mediaInfo: { image_resources: [{ url: dataUrl }] },
      });
      return true;
    } catch {
      return false;
    }
  },

  haptic(event: keyof typeof vibration | 'golden') {
    if (event === 'golden') return;
    const host = getMiniHost() || getXhsMiniTool();
    const now = Date.now();
    if (!host?.vibrateShort || (now >= lastHaptic && now - lastHaptic < 120)) return;
    lastHaptic = now;
    try {
      Promise.resolve(host.vibrateShort({ type: vibration[event] })).catch(() => {});
    } catch {}
  },

  /** 是否具备官方分享能力（用于 UI 决定是否展示分享按钮）。 */
  hasXhsShare(): boolean {
    const mt = getXhsMiniTool();
    return !!(mt?.share || mt?.postNote);
  },

  /**
   * 检测当前小红书客户端是否支持官方赞赏（需存在 rewardAuthor 方法且客户端版本 >= 9.53.3）。
   * 同步优先读取 window.xhs.launchOptions，不可用时异步回退 getLaunchOptions。
   */
  canXhsRewardAuthor(): Promise<boolean> {
    const root = getXhsRoot();
    const mt = getXhsMiniTool();
    if (!root || !mt || typeof mt.rewardAuthor !== 'function') return Promise.resolve(false);
    const cached = xhsRewardSupportCache.get(mt);
    if (cached) return cached;
    const probe = (async () => {
      let bv: unknown = root.launchOptions?.miniToolEnv?.buildVersion;
      if (!parseXhsClientVersion(bv) && typeof mt.getLaunchOptions === 'function') {
        try {
          const opts = await mt.getLaunchOptions();
          bv = opts?.miniToolEnv?.buildVersion;
        } catch {
          return false;
        }
      }
      return parseXhsClientVersion(bv) >= XHS_REWARD_MIN_VERSION;
    })();
    xhsRewardSupportCache.set(mt, probe);
    return probe;
  },

  /**
   * 调起小红书小工具官方赞赏流程（仅由用户主动点击触发）。
   * 成功回调不含金额或支付状态，仅用于温和致谢，绝不作为解锁/付费凭证。
   */
  async xhsRewardAuthor(): Promise<'ok' | 'unsupported' | 'failed'> {
    if (pendingXhsReward) return 'failed';
    const supported = await this.canXhsRewardAuthor();
    const mt = getXhsMiniTool();
    if (!supported || !mt || typeof mt.rewardAuthor !== 'function') return 'unsupported';
    pendingXhsReward = true;
    try {
      const res = await mt.rewardAuthor();
      return !res || !res.errMsg || res.errMsg.includes(':ok') ? 'ok' : 'failed';
    } catch {
      return 'failed';
    } finally {
      pendingXhsReward = false;
    }
  },
};
