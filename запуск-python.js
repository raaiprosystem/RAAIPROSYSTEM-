'use strict';
(() => {
  function element(tag, label) {
    const el = document.createElement(tag);
    if (label) el.textContent = label;
    return el;
  }
  function button(label, action) {
    const el = element('button', label);
    el.type = 'button';
    el.onclick = action;
    return el;
  }

  function mount(anchor, readSource) {
    const panel = element('section');
    panel.className = 'запуск-python';
    const run = button('Запустить Python', start);
    run.className = 'primary';
    const stop = button('Остановить', () => finish('stopped'));
    const explain = button('Объяснить Мозгушей', explainResult);
    const actions = element('div');
    actions.className = 'действия-запуска-python';
    const settings = element('details');
    const inputLabel = element('label', 'Каждый ответ для input() с новой строки');
    const input = element('textarea');
    input.rows = 2;
    input.spellcheck = false;
    input.maxLength = 10000;
    inputLabel.append(input);
    settings.append(element('summary', 'Ввод для программы'), inputLabel);
    const status = element('p');
    status.setAttribute('role', 'status');
    const output = element('div');
    const help = element('section');
    actions.append(run, stop, explain);
    panel.append(actions, settings, status, output, help);
    anchor.after(panel);

    const messages = {
      loading: 'Загружается Python…',
      running: 'Код выполняется…',
      success: 'Программа завершилась.',
      error: 'Python остановился на ошибке.',
      unavailable: 'Не удалось загрузить Python. Проверьте подключение и повторите запуск.',
      stopped: 'Запуск остановлен.',
      timeout: 'Программа остановлена по лимиту времени (8 секунд).',
      empty: 'Добавьте код для запуска.',
      large: 'Для запуска выберите фрагмент до 200 000 символов.',
    };
    let documentId;
    let job;
    let report;
    let explanationVersion = 0;
    let explanationRequest;
    stop.hidden = explain.hidden = true;

    function clear() {
      explanationVersion++;
      explanationRequest?.abort();
      report = undefined;
      output.replaceChildren();
      help.replaceChildren();
      explain.hidden = true;
      status.textContent = '';
    }

    function closeJob() {
      if (!job) return;
      clearTimeout(job.timer);
      job.channel.port1.close();
      job.channel.port2.close();
      job.frame.remove();
      job = undefined;
      run.disabled = false;
      stop.hidden = true;
    }

    function refresh() {
      const source = readSource();
      panel.hidden = !source;
      if (documentId !== source?.id) {
        closeJob();
        clear();
        input.value = '';
        documentId = source?.id;
      }
    }

    function start() {
      const source = readSource();
      if (!source || job) return;
      refresh();
      clear();
      const code = source.code;
      if (!code.trim()) { status.textContent = messages.empty; return; }
      if (code.length > 200000) { status.textContent = messages.large; return; }
      const frame = element('iframe');
      frame.hidden = true;
      frame.setAttribute('sandbox', 'allow-scripts');
      frame.setAttribute('title', 'Изолированное выполнение Python');
      frame.src = new URL('./среда-python.html', document.baseURI).href;
      const channel = new MessageChannel();
      const task = { frame, channel, source: code, input: input.value, timer: setTimeout(() => finish('unavailable'), 75000) };
      job = task;
      run.disabled = true;
      stop.hidden = false;
      status.textContent = messages.loading;
      channel.port1.onmessage = ({ data }) => {
        if (job !== task || !data) return;
        if (data.state === 'ready') {
          channel.port1.postMessage({ code: task.source, input: task.input });
        } else if (data.state === 'running') {
          clearTimeout(task.timer);
          task.timer = setTimeout(() => finish('timeout'), 8000);
          status.textContent = messages.running;
        } else if (['success', 'error', 'unavailable'].includes(data.state)) {
          finish(data.state, data);
        }
      };
      frame.addEventListener('load', () => {
        if (job === task) frame.contentWindow.postMessage('python-runner', '*', [channel.port2]);
      }, { once: true });
      panel.append(frame);
    }

    function finish(state, data = {}) {
      if (!job) return;
      const source = job.source;
      closeJob();
      status.textContent = messages[state];
      if (!['success', 'error', 'timeout'].includes(state)) return;
      report = {
        source, state,
        stdout: typeof data.stdout === 'string' ? data.stdout.slice(0, 24000) : '',
        stderr: typeof data.stderr === 'string' ? data.stderr.slice(0, 24000) : '',
        error: typeof data.error === 'string' ? data.error.slice(0, 6000) : '',
        trimmed: data.trimmed === true,
        line: typeof data.line === 'string' ? data.line : '',
      };
      function block(label, text) {
        if (text) output.append(element('h3', label), element('pre', text));
      }
      block('Вывод программы', report.stdout);
      block('Диагностика программы', report.stderr);
      if (report.line) {
        const line = element('p');
        line.append(element('span', 'Строка ошибки'), ' ', report.line);
        output.append(line);
      }
      block('Ошибка выполнения', report.error);
      if (state === 'success' && !report.stdout && !report.stderr) output.append(element('p', 'Программа ничего не вывела.'));
      if (report.trimmed) output.append(element('p', 'Длинный вывод сокращён.'));
      explain.hidden = false;
    }

    async function explainResult() {
      if (!report) return;
      const version = ++explanationVersion;
      explanationRequest?.abort();
      const request = new AbortController();
      explanationRequest = request;
      help.textContent = 'Мозгуша разбирает запуск…';
      try {
        const { explainExecution } = await import('./мозгуша/клиент.js?v=57');
        if (version === explanationVersion) explainExecution(report, help, request.signal);
      } catch {
        if (version === explanationVersion) help.textContent = 'Мозгуша пока недоступна.';
      }
    }
    refresh();
    return { refresh };
  }
  window.ЗапускPython = { mount };
})();

