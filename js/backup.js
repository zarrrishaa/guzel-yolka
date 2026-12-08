(() => {
  const fileInput = document.querySelector('#backup-file');
  const status = document.querySelector('#backup-status');
  const actions = document.querySelector('#restore-actions');
  let pending = null;

  function reset() {
    pending = null;
    fileInput.value = '';
    actions.hidden = true;
    status.textContent = '';
  }

  document.querySelector('#download').addEventListener('click', () => {
    const data = JSON.stringify({version: 1, lists, lit: allCompleted(lists)});
    const url = URL.createObjectURL(new Blob([data], {type: 'application/json'}));
    const link = document.createElement('a');
    link.href = url;
    link.download = 'Надо и хочу.json';
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 60000);
  });

  document.querySelector('#choose').addEventListener('click', () => {
    reset();
    fileInput.click();
  });

  fileInput.addEventListener('change', async () => {
    const file = fileInput.files[0];
    if (!file) return;
    try {
      if (file.size > 256 * 1024) throw new Error('size');
      const state = JSON.parse(await file.text());
      if (file !== fileInput.files[0]) return;
      validate(state);
      pending = state.lists.map(list => list.map(({title, date, slot}) => ({title, date, slot})));
      status.textContent = 'Дел в копии — ' + pending[0].length + ', желаний — ' + pending[1].length
        + '. Восстановить этот список вместо текущего?';
      actions.hidden = false;
    } catch {
      if (file !== fileInput.files[0]) return;
      reset();
      status.textContent = 'Не удалось прочитать копию. Выбери файл, скачанный из планера.';
    }
  });

  document.querySelector('#keep').addEventListener('click', reset);
  document.querySelector('#restore').addEventListener('click', async () => {
    if (!pending) return;
    if (await commit(pending)) {
      reset();
      status.textContent = 'Список восстановлен.';
    } else {
      status.textContent = footer.textContent;
    }
  });
})();
