import { updateLog } from '../assets/scripts/updates';
import { getMetrics, IS_TT, IS_MINIGAME, miniHost, VIEW_W } from './env';
import { beginScroll, button, C, centeredBox, endScroll, fillRR, fillRect, hot, modalFrame, para, text, toast, ui, W } from './ui';
import type { Api } from './api';

declare const __TT_BUILD__: boolean;
export const log = updateLog(IS_TT || (typeof __TT_BUILD__ !== 'undefined' && __TT_BUILD__) ? 'tt' : 'wx');

let draft = '';
function writeFeedback() {
  if (!IS_MINIGAME) {
    draft = window.prompt('意见反馈（预览不会发送）', draft) ?? draft;
    return;
  }
  const guide = '请在右上角菜单中选择反馈，粘贴内容后提交。';
  const help = () => miniHost.showModal({title:'意见反馈', content:'请在右上角菜单中选择反馈，填写内容后提交。', showCancel:false});
  if (!miniHost.showKeyboard || !miniHost.onKeyboardConfirm || !miniHost.setClipboardData) return help();
  const input = ({value}: {value:string}) => { draft = value; };
  function cleanup() {
    miniHost.offKeyboardInput?.(input);
    miniHost.offKeyboardConfirm?.(confirm);
    miniHost.offKeyboardComplete?.(cleanup);
  }
  function confirm({value}: {value:string}) {
    cleanup();
    draft = value.trim();
    if (!draft) return;
    miniHost.showModal({
      title:'复制反馈？', content:guide, confirmText:'复制',
      success: (r:any) => {
        if (r.confirm) miniHost.setClipboardData({data:draft,
          success:()=>toast('已复制，请从右上角菜单提交反馈'),
          fail:()=>toast('复制失败，草稿已保留')});
      },
    });
  }
  miniHost.onKeyboardInput?.(input);
  miniHost.onKeyboardConfirm(confirm);
  miniHost.onKeyboardComplete?.(cleanup);
  miniHost.showKeyboard({defaultValue:draft,maxLength:500,multiple:true,confirmHold:false,confirmType:'done',fail:()=>{ cleanup(); help(); }});
}

// 原生按钮位于画布上方，只在当前可见的入口保留一个，避免拦截其他页面的触摸。
let target: number[] | undefined;
let nativeButton: any;
let last = '';
export function feedbackArea(x:number,y:number,w:number,h:number) {
  target = [x,y,w,h];
  hot(x,y,w,h,()=>{ if (!nativeButton) writeFeedback(); });
}
export function syncFeedback(visible:boolean) {
  const area = target;
  target = undefined;
  if (!miniHost?.createFeedbackButton) return;
  const scale = getMetrics().windowWidth / VIEW_W;
  const key = visible && area ? area.join(',') + ':' + scale : '';
  if (last === key) return;
  nativeButton?.destroy();
  nativeButton = undefined;
  last = key;
  if (!key || !area) return;
  const [left,top,width,height] = area.map(n=>Math.round(n*scale));
  try {
    nativeButton = miniHost.createFeedbackButton({type:'text',text:'反馈',
      style:{left,top,width,height,lineHeight:height,color:'rgba(0,0,0,0)',backgroundColor:'rgba(0,0,0,0)',borderWidth:0}});
    nativeButton?.show();
  } catch { nativeButton = undefined; }
}

export function renderUpdates(a:Api) {
  const close = () => a.closeModal();
  const box = centeredBox(670, 832);
  fillRect(0,0,W,ui.H,C.dim);
  hot(0,0,W,ui.H,close);
  const c = modalFrame({...box,title:'更新日志',onClose:close});
  beginScroll('updates',c.x,c.y,c.w,c.h-12);
  let y = c.y;
  for (const entry of log.entries) {
    if (y > c.y) {
      fillRect(c.x,y+6,c.w-16,2,C.border);
      y += 32;
    }
    text(entry.date,c.x,y+18,{color:C.gold,size:26,weight:700});
    y += 48;
    for (const line of entry.lines) {
      fillRR(c.x+2,y+16,10,10,5,C.gold);
      y += para(line,c.x+30,y,c.w-48,{size:27,lineH:41,color:C.ink})+16;
    }
  }
  endScroll('updates',y-c.y);
  const by = box.y+box.h-112;
  const w = (c.w-16)/2;
  button({x:c.x,y:by,w,h:84,label:'意见反馈',kind:'secondary',size:29});
  feedbackArea(c.x,by,w,84);
  button({x:c.x+w+16,y:by,w,h:84,label:'知道了',size:30,onTap:close});
}
