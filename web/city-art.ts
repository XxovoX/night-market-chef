import { requestImage } from './battle-assets';

type Host = { loadSubpackage?: (options: { name: string; success(): void; fail(): void }) => void };

// 网页和同构预览自带图片。小游戏只在选中武汉后下载，连点开摊复用同一次加载。
export function cityArt(create: () => HTMLImageElement, host?: Host, notify?: (message: string) => void, ready?: () => void) {
  let selected = false;
  let loading: Promise<void> | undefined;
  let art: { home: HTMLImageElement; market: HTMLImageElement } | undefined;
  let pending: (() => void) | undefined;
  const load = (src: string) => new Promise<HTMLImageElement>((resolve, reject) => {
    requestImage(create(), src, resolve, reject);
  });
  function preload() {
    if (loading || art) return;
    loading = new Promise<void>((resolve, reject) => {
      if (!host?.loadSubpackage) return resolve();
      host.loadSubpackage({ name: 'wuhan', success: () => resolve(), fail: () => reject() });
    }).then(() => Promise.all([load('./wuhan/home.jpg'), load('./wuhan/market.jpg')]))
      .then(([home, market]) => {
        if (!selected) return;
        art = { home, market };
        ready?.();
      }).catch(() => {
        if (selected) notify?.('武汉地图加载失败，点开摊重试');
      }).then(() => {
        loading = undefined;
        const start = pending;
        pending = undefined;
        if (art) start?.();
      });
  }
  return {
    select(wuhan: boolean) {
      selected = wuhan;
      if (wuhan) preload();
      else art = pending = undefined;
    },
    get home() { return art?.home; },
    get market() { return art?.market; },
    waitForMap(start: () => void) {
      if (!selected || art) return false;
      if (!pending) notify?.('正在加载武汉夜市…');
      pending = start;
      preload();
      return true;
    },
  };
}
