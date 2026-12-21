// 微信开放数据域独立入口。昵称和头像只绘制到共享画布。
import type { ICloudScore } from '../assets/scripts/platform';
declare const wx: any;
type Pair = { key: string; value: string };
type Friend = { nickname: string; avatarUrl: string; KVDataList: Pair[] };
let canvas: any;
let ctx: CanvasRenderingContext2D;
const keyList = ['best_record', 'max_fed'];
function score(list: Pair[]): Pick<ICloudScore, 'fed' | 'coins'> | null {
  const get = (key: string) => list?.find(p => p.key === key)?.value;
  let record;
  try { record = JSON.parse(get('best_record') || 'null'); } catch {}
  const max = Number(get('max_fed'));
  const fed = Math.max(Number.isFinite(record?.fed) ? record.fed : -1, Number.isFinite(max) ? max : -1);
  if (fed < 0) return null;
  return { fed, coins: record?.fed === fed && Number.isFinite(record.coins) ? record.coins : 0 };
}
type Score = NonNullable<ReturnType<typeof score>>;
const compare = (a: Score, b: Score) => b.fed - a.fed || b.coins - a.coins;
let pending: ICloudScore | undefined;
let writing = false;
function sync() {
  if (!pending || writing) return;
  writing = true;
  const finish = () => {
    writing = false;
    if (pending) sync();
    else if (visible) load();
  };
  const best = pending;
  pending = undefined;
  const fail = () => {
    writing = false;
    if (!pending || compare(best, pending) < 0) pending = best;
  };
  try {
    wx.getUserCloudStorage({ keyList, fail, success({ KVDataList }: { KVDataList: Pair[] }) {
      const previous = score(KVDataList);
      if (previous && compare(previous, best) <= 0) return finish();
      try {
        wx.setUserCloudStorage({ KVDataList: [
          { key: 'max_fed', value: String(best.fed) },
          { key: 'best_record', value: JSON.stringify(best) },
        ], success: finish, fail });
      } catch { fail(); }
    } });
  } catch { fail(); }
}

let visible = false;
let generation = 0;
let page = 0;
let rows: (Friend & Score)[] = [];
const images = new Map<string, any>();
function label(value: string, x: number, y: number, size: number, color: string, align: CanvasTextAlign = 'left') {
  ctx.font = 'bold ' + size + 'px sans-serif';
  ctx.fillStyle = color;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillText(value, x, y);
}
function draw(message = '') {
  const w = canvas.width, h = canvas.height;
  ctx.clearRect(0, 0, w, h);
  if (message || !rows.length) {
    label(message || '还没有好友上榜', w / 2, h / 2, 26, '#eadfd2', 'center');
    return;
  }
  const n = Math.max(1, Math.floor((h - 46) / 104));
  const pages = Math.ceil(rows.length / n);
  page = Math.min(pages - 1, Math.max(0, page));
  rows.slice(page * n, (page + 1) * n).forEach((row, i) => {
    const y = 52 + i * 104;
    const rank = page * n + i + 1;
    ctx.fillStyle = rank <= 3 ? 'rgba(255,214,90,0.10)' : 'rgba(255,255,255,0.04)';
    ctx.fillRect(0, y - 48, w, 96);
    label(String(rank), 40, y, 25, '#ffd65a', 'center');
    ctx.save();
    ctx.beginPath();
    ctx.arc(116, y, 34, 0, Math.PI * 2);
    ctx.clip();
    ctx.fillStyle = '#654531';
    ctx.fillRect(82, y - 34, 68, 68);
    const url = row.avatarUrl;
    const photo = images.get(url);
    if (photo?.width) ctx.drawImage(photo, 82, y - 34, 68, 68);
    else {
      label('摊', 116, y, 26, '#ffd65a', 'center');
      if (url && !images.has(url)) {
        const img = wx.createImage();
        images.set(url, img);
        const token = generation;
        img.onload = () => { if (visible && token === generation) draw(); };
        img.onerror = () => { if (token === generation) images.set(url, null); };
        img.src = url;
      }
    }
    ctx.restore();
    const name = Array.from(row.nickname || '微信玩家');
    label(name.slice(0, 8).join('') + (name.length > 8 ? '…' : ''), 170, y, 26, '#fff4df');
    label('喂饱 ' + row.fed + ' 人', w - 16, y - 16, 25, '#fff4df', 'right');
    label(row.coins + ' 金币', w - 16, y + 18, 21, '#ffd65a', 'right');
  });
  if (pages > 1) label('上页      ' + (page + 1) + ' / ' + pages + '      下页', w / 2, h - 22, 24, '#ffd65a', 'center');
}
function load() {
  const token = ++generation;
  rows = [];
  images.clear();
  draw('正在读取好友成绩');
  const fail = () => { if (token === generation) draw('好友榜暂不可用，请检查微信好友信息授权'); };
  try {
    wx.getFriendCloudStorage({ keyList, fail, success({ data }: { data: Friend[] }) {
      if (token !== generation) return;
      for (const f of data || []) {
        const record = score(f.KVDataList);
        if (record) rows.push({ ...f, ...record });
      }
      rows.sort(compare);
      draw();
    } });
  } catch { fail(); }
}
wx.onMessage((msg: {type: string; best?: ICloudScore; delta?: number}) => {
  if (msg.type === 'score' && msg.best) {
    if (!pending || compare(msg.best, pending) < 0) pending = msg.best;
    sync();
  } else if (msg.type === 'show') {
    canvas = wx.getSharedCanvas();
    ctx = canvas.getContext('2d');
    visible = true;
    page = 0;
    load();
    sync();
  } else if (msg.type === 'page' && visible && rows.length) {
    page += msg.delta || 0;
    draw();
  } else if (msg.type === 'hide') {
    visible = false;
    generation++;
    rows = [];
    images.clear();
    ctx?.clearRect(0, 0, canvas.width, canvas.height);
  }
});
