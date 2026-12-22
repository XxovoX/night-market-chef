import { updateLog } from '../assets/scripts/updates';

export function setupUpdates() {
  const log = updateLog('web');
  const notes = document.querySelector<HTMLDialogElement>('#updates')!;
  const feedback = document.querySelector<HTMLDialogElement>('#feedback')!;
  const history = notes.querySelector('.modal-body')!;
  for (const entry of log.entries) {
    const date = document.createElement('time');
    date.textContent = entry.date;
    history.append(date);
    for (const line of entry.lines) {
      const p = document.createElement('p');
      p.textContent = line;
      history.append(p);
    }
  }
  function show() {
    notes.showModal();
    history.scrollTop = 0;
  }
  document.getElementById('btn-updates')!.onclick = show;
  notes.onclose = log.dismiss;
  const draft = feedback.querySelector('textarea')!;
  const copy = feedback.querySelector<HTMLButtonElement>('#copy-feedback')!;
  const hint = feedback.querySelector('output')!;
  const count = feedback.querySelector('small')!;
  const sync = () => {
    count.textContent = draft.value.length + '/500';
    copy.disabled = !draft.value.trim();
    hint.textContent = '请勿填写联系方式。复制后请发给游戏作者。';
  };
  draft.oninput = sync;
  copy.onclick = async () => {
    try {
      await navigator.clipboard.writeText(draft.value.trim());
      hint.textContent = '已复制，请粘贴到给作者的私信中发送。';
    } catch {
      draft.focus();
      draft.select();
      hint.textContent = '请手动复制选中的内容，再私信发给作者。';
    }
  };
  document.querySelectorAll<HTMLButtonElement>('[data-feedback]').forEach(btn => {
    btn.onclick = () => { sync(); feedback.showModal(); draft.focus(); };
  });
  const closeDialog = (dialog: HTMLDialogElement) => {
    if (dialog === notes) log.dismiss();
    dialog.close();
  };
  for (const dialog of [notes, feedback]) {
    dialog.querySelectorAll<HTMLButtonElement>('[data-close]').forEach(btn => btn.onclick = () => closeDialog(dialog));
    dialog.onclick = e => { if (e.target === dialog) closeDialog(dialog); };
  }
  if (log.unread()) show();
  return () => notes.open || feedback.open;
}
