import { requestImage } from './battle-assets';

type Host = { loadSubpackage?: (options: { name: string; success(): void; fail(): void }) => void };

// 网页和同构预览自带图片。小游戏只在选中武汉后下载，连点开摊复用同一次加载。
export function cityArt(create: () => HTMLImageElement, host?: Host, notify?: (message: string) => void, ready?: () => void) {
  let selected = false;
  let loading: { timer: ReturnType<typeof setTimeout> } | undefined;
  let art: { home: HTMLImageElement; market: HTMLImageElement } | undefined;
  let pending: (() => void) | undefined;
  const load = (src: string) => new Promise<HTMLImageElement>((resolve, reject) => {
    requestImage(create(), src, resolve, reject);
  });
  function preload() {
    if (loading !== undefined || art) return;
    // 宿主或图片可能既不成功也不报错。超时释放本轮，旧回调不能消费下一轮的开摊请求。
    const attempt = { timer: setTimeout(failed, 15000) };
    loading = attempt;
    function failed() {
      if (loading !== attempt) return;
      clearTimeout(attempt.timer);
      loading = pending = undefined;
      notify?.('武汉地图加载失败，点开摊重试');
    }
    new Promise<void>((resolve, reject) => {
      if (!host?.loadSubpackage) return resolve();
      host.loadSubpackage({ name: 'wuhan', success: () => resolve(), fail: () => reject() });
    }).then(() => {
      if (loading === attempt) return Promise.all([load('./wuhan/home.jpg'), load('./wuhan/market.jpg')]);
    }).then(images => {
      if (!images || loading !== attempt) return;
      clearTimeout(attempt.timer);
      loading = undefined;
      art = { home: images[0], market: images[1] };
      const start = pending;
      pending = undefined;
      ready?.();
      start?.();
    }, failed);
  }
  return {
    select(wuhan: boolean) {
      selected = wuhan;
      if (wuhan) preload();
      else {
        if (loading !== undefined) clearTimeout(loading.timer);
        loading = art = pending = undefined;
      }
    },
    cancelStart() { pending = undefined; },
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
