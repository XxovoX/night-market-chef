import { requestImage } from './battle-assets';
import type { CityId } from '../assets/scripts/game';

type Host = { loadSubpackage?: (options: { name: string; success(): void; fail(): void }) => void };
const homes = { hangzhou: './sprites/home_bg.jpg', wuhan: './wuhan/home.jpg', chengdu: './sprites/cd_home.png' };

export function cityArt(create: () => HTMLImageElement, host?: Host, notify?: (message: string) => void, ready?: () => void) {
  let selected: CityId = 'hangzhou';
  let loading: { timer: ReturnType<typeof setTimeout> } | undefined;
  let art: { home: HTMLImageElement; market: HTMLImageElement } | undefined;
  let pending: (() => void) | undefined;
  const load = (src: string) => new Promise<HTMLImageElement>((resolve, reject) => {
    requestImage(create(), src, resolve, reject);
  });
  function preload() {
    if (loading !== undefined || art || selected === 'hangzhou') return;
    const id = selected;
    // 宿主或图片可能既不成功也不报错。超时释放本轮，旧回调不能消费下一轮的开摊请求。
    const attempt = { timer: setTimeout(failed, 15000) };
    loading = attempt;
    function failed() {
      if (loading !== attempt) return;
      clearTimeout(attempt.timer);
      loading = pending = undefined;
      notify?.('地图加载失败，点开摊重试');
    }
    new Promise<void>((resolve, reject) => {
      if (id !== 'wuhan' || !host?.loadSubpackage) return resolve();
      host.loadSubpackage({ name: 'wuhan', success: () => resolve(), fail: () => reject() });
    }).then(() => {
      if (loading === attempt) return Promise.all([load(homes[id]), load(id === 'wuhan' ? './wuhan/market.jpg' : './sprites/cd_stage.png')]);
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
    select(id: CityId) {
      if (selected !== id) {
        if (loading) clearTimeout(loading.timer);
        loading = art = pending = undefined;
        selected = id;
      }
      preload();
    },
    get path() { return homes[selected]; },
    cancelStart() { pending = undefined; },
    get home() { return art?.home; },
    get market() { return art?.market; },
    waitForMap(start: () => void) {
      if (selected === 'hangzhou' || art) return false;
      if (!pending) notify?.('正在加载夜市…');
      pending = start;
      void preload();
      return true;
    },
  };
}
