import { button, centeredBox, modalFrame, para, toast, ui } from './ui';

type Decision = 'agree' | 'disagree' | 'exposureAuthorization';
type Resolve = (choice: {event: Decision}) => void;
let pending: Resolve | undefined;
let exposed = false;
let purpose = '';
let contract = '《真香幸存者隐私保护指引》';

export function bindPrivacy(client: any, savingReceipt: () => boolean) {
  client.onNeedPrivacyAuthorization?.((resolve: Resolve, info?: {referrer: string}) => {
    if (pending) { resolve({event: 'disagree'}); return; }
    pending = resolve;
    exposed = false;
    purpose = savingReceipt() || info?.referrer?.includes('saveImage')
      ? '保存战绩小票需要使用相册写入权限。'
      : '好友榜会在微信内展示同玩好友的昵称、头像和成绩。游戏不会把好友资料存到本机。';
    client.getPrivacySetting?.({ success: (r: {privacyContractName?: string}) => {
      if (r.privacyContractName) contract = r.privacyContractName;
    }});
  });
}

export function privacyVisible() { return !!pending; }

export function renderPrivacy() {
  const resolve = pending;
  if (!resolve) return;
  // 阻止底层的点击和滚动事件穿过授权面板。
  ui.hot.length = 0;
  ui.scrollViews = {};
  ui.ctx.fillStyle = 'rgba(0,0,0,0.78)';
  ui.ctx.fillRect(0, 0, 750, ui.H);
  const decide = (event: 'agree' | 'disagree') => {
    if (pending !== resolve) return;
    pending = undefined;
    resolve({event});
  };
  const box = centeredBox(680, 580);
  const c = modalFrame({...box, title: '隐私保护提示', onClose: () => decide('disagree')});
  para(purpose + ' 你可以先阅读隐私保护指引，暂不同意也能继续游戏。', c.x, c.y, c.w, {size:26, lineH:40});
  button({x:c.x,y:box.y+332,w:c.w,h:78,label:contract,kind:'secondary',size:24,onTap:()=>{
    const fail = () => toast('暂时无法打开隐私保护指引，请稍后重试');
    try { (globalThis as any).wx.openPrivacyContract({fail}); } catch { fail(); }
  }});
  const w = (c.w - 16) / 2;
  button({x:c.x,y:box.y+458,w,h:80,label:'暂不同意',kind:'secondary',size:27,onTap:()=>decide('disagree')});
  button({x:c.x+w+16,y:box.y+458,w,h:80,label:'同意并继续',kind:'primary',size:27,onTap:()=>decide('agree')});
  if (!exposed) {
    exposed = true;
    resolve({event:'exposureAuthorization'});
  }
}
