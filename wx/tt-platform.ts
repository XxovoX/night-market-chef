/**
 * 抖音小游戏原生能力适配：
 * - 录屏与发抖音分享（tt.getGameRecorderManager，含 Android 500ms 停录防连调锁、3 秒最短时长校验）
 * - 侧边栏复访入口（tt.checkScene / tt.navigateToScene / launch_from 检测）
 * - 官方托管排行榜（tt.login 前置 + tt.setImRankData + tt.getImRankList，零服务器成本）
 */

function getTt(): any {
  const g = globalThis as any;
  return g.tt && typeof g.tt === 'object' ? g.tt : null;
}

const MIN_VIDEO_MS = 3000;
const STOP_COOLDOWN_MS = 500;

let initialized = false;
let recorder: any = null;
let recording = false;
let startedAt = 0;
let stoppedAt = 0;
let lastVideoPath = '';
let lastDurationMs = 0;

let sidebarAvailable = false;
let fromSidebar = false;

let loginPromise: Promise<boolean> | null = null;
let loggedIn = false;

function checkLaunchSidebar(opts: any): boolean {
  if (!opts || typeof opts !== 'object') return false;
  return opts.launch_from === 'homepage' && opts.location === 'sidebar_card';
}

export function ttInit(onSidebarEnter?: () => void) {
  const tt = getTt();
  if (!tt || initialized) return;
  initialized = true;

  // 1. 录屏管理器
  try {
    if (typeof tt.getGameRecorderManager === 'function') {
      recorder = tt.getGameRecorderManager();
      recorder?.onStart?.(() => {
        recording = true;
        startedAt = Date.now();
        lastVideoPath = '';
        lastDurationMs = 0;
      });
      recorder?.onStop?.((res?: { videoPath?: string }) => {
        recording = false;
        stoppedAt = Date.now();
        lastDurationMs = startedAt > 0 ? Math.max(0, stoppedAt - startedAt) : 0;
        lastVideoPath = lastDurationMs >= MIN_VIDEO_MS && res?.videoPath ? res.videoPath : '';
      });
      recorder?.onError?.(() => {
        recording = false;
        stoppedAt = Date.now();
      });
    }
  } catch {
    recorder = null;
  }

  // 2. 侧边栏复访检测
  try {
    if (typeof tt.getLaunchOptionsSync === 'function' && checkLaunchSidebar(tt.getLaunchOptionsSync())) {
      fromSidebar = true;
      onSidebarEnter?.();
    }
  } catch {}
  try {
    tt.onShow?.((res: any) => {
      if (checkLaunchSidebar(res)) {
        fromSidebar = true;
        onSidebarEnter?.();
      }
    });
  } catch {}
  try {
    if (typeof tt.checkScene === 'function') {
      tt.checkScene({
        scene: 'sidebar',
        success: (res?: { isExist?: boolean }) => {
          sidebarAvailable = res?.isExist !== false;
        },
        fail: () => {
          sidebarAvailable = false;
        },
      });
    }
  } catch {
    sidebarAvailable = false;
  }
}

export function ttStartRecording(): boolean {
  if (!recorder || recording) return false;
  // Android 连续 stop 后立刻 start 容易丢片，保留 500ms 冷却锁
  if (stoppedAt > 0 && Date.now() - stoppedAt < STOP_COOLDOWN_MS) return false;
  try {
    lastVideoPath = '';
    lastDurationMs = 0;
    recorder.start({ duration: 300 });
    return true;
  } catch {
    recording = false;
    return false;
  }
}

export function ttStopRecording() {
  if (!recorder || !recording) return;
  try {
    recorder.stop();
  } catch {
    recording = false;
    stoppedAt = Date.now();
  }
}

export function ttIsRecording(): boolean {
  return recording;
}

export function ttCanShareVideo(): boolean {
  return !!lastVideoPath && lastDurationMs >= MIN_VIDEO_MS;
}

export function ttShareVideo(title: string, onResult?: (ok: boolean, reason?: string) => void): 'shared' | 'too_short' | 'unavailable' {
  const tt = getTt();
  if (!tt?.shareAppMessage) {
    onResult?.(false, '当前环境不支持发抖音分享');
    return 'unavailable';
  }
  if (!ttCanShareVideo()) {
    onResult?.(false, '本局录屏不足 3 秒，再多玩一会儿就能发视频啦');
    return 'too_short';
  }
  try {
    tt.shareAppMessage({
      channel: 'video',
      title,
      extra: {
        videoPath: lastVideoPath,
        videoTopics: ['真香幸存者', '抖音小游戏'],
        hashtag_list: ['真香幸存者', '抖音小游戏'],
      },
      success: () => onResult?.(true),
      fail: () => onResult?.(false, '已取消发布'),
    });
    return 'shared';
  } catch {
    onResult?.(false, '视频分享暂时不可用');
    return 'unavailable';
  }
}

export function ttSidebarAvailable(): boolean {
  return sidebarAvailable;
}

export function ttFromSidebar(): boolean {
  return fromSidebar;
}

export function ttOpenSidebar(onResult?: (ok: boolean) => void): boolean {
  const tt = getTt();
  if (!tt?.navigateToScene) {
    onResult?.(false);
    return false;
  }
  try {
    tt.navigateToScene({
      scene: 'sidebar',
      success: () => onResult?.(true),
      fail: () => onResult?.(false),
    });
    return true;
  } catch {
    onResult?.(false);
    return false;
  }
}

export function ttEnsureLogin(): Promise<boolean> {
  if (loggedIn) return Promise.resolve(true);
  if (loginPromise) return loginPromise;
  const tt = getTt();
  if (!tt?.login) return Promise.resolve(false);
  loginPromise = new Promise<boolean>((resolve) => {
    try {
      tt.login({
        force: false,
        success: () => {
          loggedIn = true;
          resolve(true);
        },
        fail: () => resolve(false),
      });
    } catch {
      resolve(false);
    }
  }).finally(() => {
    loginPromise = null;
  });
  return loginPromise;
}

export async function ttSubmitRank(fed: number, coins: number): Promise<boolean> {
  const tt = getTt();
  const cleanFed = Math.floor(fed);
  const cleanCoins = Math.max(0, Math.floor(coins));
  if (!tt?.setImRankData || cleanFed < 1) return false;
  const ok = await ttEnsureLogin();
  if (!ok) return false;
  const score = cleanFed * 1000 + Math.min(999, cleanCoins);
  return new Promise<boolean>((resolve) => {
    try {
      tt.setImRankData({
        dataType: 0,
        value: String(score),
        extra: `喂饱 ${cleanFed} 人`,
        zoneId: 'default',
        success: () => resolve(true),
        fail: () => resolve(false),
      });
    } catch {
      resolve(false);
    }
  });
}

export async function ttOpenRank(onStatus?: (msg: string) => void): Promise<boolean> {
  const tt = getTt();
  if (!tt?.getImRankList) {
    onStatus?.('当前版本暂不支持抖音排行榜，请升级抖音客户端');
    return false;
  }
  const ok = await ttEnsureLogin();
  if (!ok) {
    onStatus?.('请先登录抖音账号以查看销冠榜');
    return false;
  }
  return new Promise<boolean>((resolve) => {
    try {
      tt.getImRankList({
        relationType: 'all',
        dataType: 0,
        rankType: 'all',
        suffix: '分',
        rankTitle: '真香幸存者销冠榜',
        zoneId: 'default',
        success: () => {
          onStatus?.('已打开抖音官方销冠榜');
          resolve(true);
        },
        fail: () => {
          onStatus?.('排行榜暂时不可用，请稍后重试');
          resolve(false);
        },
      });
    } catch {
      onStatus?.('排行榜暂时不可用，请稍后重试');
      resolve(false);
    }
  });
}

/** 仅供单测重置内部状态 */
export function __resetTtStateForTest() {
  initialized = false;
  recorder = null;
  recording = false;
  startedAt = 0;
  stoppedAt = 0;
  lastVideoPath = '';
  lastDurationMs = 0;
  sidebarAvailable = false;
  fromSidebar = false;
  loginPromise = null;
  loggedIn = false;
}
