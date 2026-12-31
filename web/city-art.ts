import { requestImage } from './battle-assets';
import type { CityId } from '../assets/scripts/game';

type Host = { loadSubpackage?: (options: { name: string; success(): void; fail(): void }) => void };
const homes = { hangzhou: './sprites/home_bg.jpg', wuhan: './wuhan/home.jpg', chengdu: './sprites/cd_home.png' };

export function cityArt(create: () => HTMLImageElement, host?: Host, notify?: (message: string) => void, ready?: () => void) {
  let selected: CityId = 'hangzhou';
  let generation = 0, loading = false;
  let art: { home: HTMLImageElement; market: HTMLImageElement } | undefined;
  let pending: (() => void) | undefined;
  const load = (src: string) => new Promise<HTMLImageElement>((resolve, reject) => {
    requestImage(create(), src, resolve, reject);
  });
  async function preload() {
    if (loading || art || selected === 'hangzhou') return;
    const token = generation, id = selected;
    loading = true;
    try {
      if (id === 'wuhan' && host?.loadSubpackage) {
        await new Promise<void>((resolve, reject) => host.loadSubpackage!({ name: id, success: resolve, fail: reject }));
      }
      if (token !== generation) return;
      const [home, market] = await Promise.all([load(homes[id]), load(id === 'wuhan' ? './wuhan/market.jpg' : './sprites/cd_stage.png')]);
      if (token !== generation) return;
      art = { home, market };
      ready?.();
    } catch {
      if (token === generation) notify?.('地图加载失败，点开摊重试');
    } finally {
      if (token === generation) {
        loading = false;
        const start = pending;
        pending = undefined;
        if (art) start?.();
      }
    }
  }
  return {
    select(id: CityId) {
      if (id === selected) return;
      generation++;
      selected = id;
      art = pending = undefined;
      loading = false;
      void preload();
    },
    get path() { return homes[selected]; },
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
