export interface RankedChef {
  rank: number;
  score: number;
  chef: number;
  alias: string;
  mine: boolean;
}
export interface Board { list: RankedChef[]; mine: RankedChef | null }
type Result = { fed: number; coins: number; chef: number };
declare const __WX_CLOUD_ENV__: string;
let initialized: any;
let cache: {at:number; board:Board} | undefined;
let pending: Result | undefined;
let upload: Promise<void> | undefined;
let revision = 0;

async function call(data: object) {
  const cloud = (globalThis as any).wx?.cloud;
  if (!cloud?.callFunction) throw Error('微信云开发不可用');
  if (initialized !== cloud) {
    const env = typeof __WX_CLOUD_ENV__ === 'string' ? __WX_CLOUD_ENV__ : '';
    await cloud.init(env ? {env} : {});
    initialized = cloud;
  }
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    const response: any = await Promise.race([
      cloud.callFunction({name:'chefRank', data}),
      new Promise((_, reject) => { timer = setTimeout(() => reject(Error('全服榜连接超时')), 9000); }),
    ]);
    return response?.result;
  } finally { clearTimeout(timer); }
}

function flush(): Promise<void> {
  if (upload) return upload;
  if (!pending) return Promise.resolve();
  const best = pending;
  upload = call({action:'submit', ...best}).then(result => {
    if (!result?.ok) throw Error('成绩未保存');
    if (pending === best) pending = undefined;
    cache = undefined;
    revision++;
  }).finally(() => { upload = undefined; });
  return upload.then(() => pending ? flush() : undefined);
}
export function submitGlobal(result: Result) {
  const fed = Math.floor(result.fed);
  const coins = Math.max(0, Math.floor(result.coins));
  const chef = Math.floor(result.chef);
  if (fed < 1 || !(globalThis as any).wx?.cloud) return;
  const clean = { fed, coins, chef };
  const score = (r: Result) => r.fed * 1000 + Math.min(999, r.coins);
  if (!pending || score(clean) > score(pending)) pending = clean;
  void flush().catch(() => {}); // 下次打开榜单时重试，绝不阻塞结算
}
export async function globalBoard(): Promise<Board> {
  try { while (pending) await flush(); } catch { /* 保留待传成绩，仍允许查看已有榜单 */ }
  if (cache && Date.now() - cache.at < 45000) return cache.board;
  const version = revision;
  const board = await call({action:'list'});
  if (!Array.isArray(board?.list)) throw Error('全服榜不可用');
  if (version === revision) cache = {at:Date.now(), board};
  return board;
}
