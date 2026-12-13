export const base = 'https://raaiprosystem-mozgusha.duckdns.org:28443';
export const storageKey = 'школа-кода:мозгуша:приглашение';
let importedSource;

export function setImportedSource(readSource) {
  importedSource = readSource;
  document.dispatchEvent(new Event('raai:lesson-context'));
}

function button(label, action) {
  const item = document.createElement('button');
  item.type = 'button';
  item.textContent = label;
  item.addEventListener('click', action);
  return item;
}

function showDiagnostics(target, diagnostics) {
  const rows = diagnostics.map(diagnostic => {
    const row = document.createElement('li');
    const heading = document.createElement('strong');
    heading.textContent = 'Строка ' + diagnostic.line + ' · ' + diagnostic.code;
    row.append(heading, ' — ' + diagnostic.message);
    if (diagnostic.explanation && diagnostic.explanation !== diagnostic.message) {
      const explanation = document.createElement('p');
      explanation.lang = 'en';
      explanation.textContent = diagnostic.explanation;
      row.append(explanation);
    }
    return row;
  });
  const result = document.createElement('ul');
  result.append(...rows);
  target.replaceChildren(rows.length ? result : 'Замечаний нет.');
}

function explainSource(source,target) {
  const snapshot=window.РазобратьPython?.(source);
  const parser=window.RaaiPython?.parser;
  const lines=source.split(/\r?\n/);
  const ends=[];
  for(const match of source.matchAll(/\n/g)) ends.push(match.index);
  let currentLine=0;
  const list=document.createElement('ol');
  const descriptions={
    FunctionDefinition:'Объявляет функцию. Скобки содержат параметры, а команды внутри функции идут с отступом.',
    ClassDefinition:'Объявляет класс. Внутри описываются данные и действия объектов этого класса.',
    IfStatement:'Проверяет условие и выбирает, какой блок выполнить.',
    ForStatement:'Выполняет команды с отступом для каждого элемента.',
    WhileStatement:'Повторяет команды с отступом, пока условие истинно.',
    ReturnStatement:'Завершает функцию и передаёт результат в место её вызова.',
    AssignStatement:'Присваивает имени значение справа от знака равенства.',
    ImportStatement:'Подключает модуль или отдельные имена из него.',
    ExpressionStatement:'Вычисляет выражение. Если здесь есть вызов, Python выполняет эту функцию.',
    TryStatement:'Выполняет блок и обрабатывает предусмотренные исключения.',
    WithStatement:'Открывает контекст и завершает его при выходе из блока.'
  };
  function add(line,description) {
    const row=document.createElement('li');
    const heading=document.createElement('strong');
    heading.textContent='Строка '+line;
    const excerpt=document.createElement('code');
    excerpt.textContent=lines[line-1]?.trim()||'';
    const reason=document.createElement('p');
    reason.textContent=description;
    row.append(heading,' ',excerpt,reason);
    list.append(row);
  }
  target.replaceChildren();
  if(!snapshot||!parser) {
    target.textContent='Локальный разбор этого файла недоступен.';
    return;
  }
  snapshot.diagnostics.slice(0,12).forEach(item=>add(item.line||1,item.message));
  let truncated=snapshot.diagnostics.length>12;
  const flagged=new Set(snapshot.diagnostics.map(item=>item.line));
  parser.parse(source).iterate({enter(node){
    const reason=descriptions[node.name];
    if(!reason) return;
    while(currentLine<ends.length&&ends[currentLine]<node.from) currentLine++;
    if(flagged.has(currentLine+1)) return;
    if(list.childElementCount>=24) { truncated=true; return false; }
    add(currentLine+1,reason);
  }});
  const summary=document.createElement('p');
  summary.textContent=list.childElementCount ? 'Пошаговый разбор кода Python' : 'В этом фрагменте нет команд для разбора.';
  target.append(summary,list);
  if(truncated) {
    const note=document.createElement('p');
    note.textContent='Показаны первые шаги. Для подробного разбора выберите меньший фрагмент.';
    target.append(note);
  }
}

export function mountMozgusha(host) {
  let currentRequest;
  const invite = document.createElement('input');
  invite.type = 'password';
  invite.autocomplete = 'off';
  invite.placeholder = 'Код приглашения';
  invite.setAttribute('aria-label', 'Код приглашения Мозгуши');
  const status = document.createElement('p');
  status.setAttribute('role', 'status');
  const result = document.createElement('div');
  const walkthrough = document.createElement('section');

  async function request(route, payload, contextLabel) {
    const code = invite.value.trim() || sessionStorage.getItem(storageKey);
    if (!code) {
      status.textContent = 'Введите свой код приглашения.';
      invite.focus();
      return;
    }
    currentRequest?.abort();
    const controller = new AbortController();
    currentRequest = controller;
    status.textContent = 'Мозгуша отвечает…';
    result.replaceChildren();
    try {
      const response = await fetch(base + route, {
        method: payload ? 'POST' : 'GET',
        headers: {
          Authorization: 'Bearer ' + code,
          ...(payload && { 'Content-Type': 'application/json' }),
        },
        body: payload ? JSON.stringify(payload) : undefined,
        signal: controller.signal,
        cache: 'no-store',
      });
      if (response.status === 401) {
        sessionStorage.removeItem(storageKey);
        status.textContent = 'Проверьте код приглашения.';
        return;
      }
      if (!response.ok) {
        status.textContent = response.status === 413 ? 'Файл слишком большой для разбора.'
          : response.status === 429 ? 'Мозгуша занята. Попробуйте чуть позже.'
          : 'Разбор пока недоступен.';
        return;
      }
      const data = await response.json();
      if (controller.signal.aborted) return;
      sessionStorage.setItem(storageKey, code);
      invite.value = '';
      if (payload?.mode === 'lesson') {
        status.textContent = '';
        const scope = document.createElement('strong');
        scope.textContent = contextLabel;
        const answer = document.createElement('p');
        answer.style.whiteSpace = 'pre-wrap';
        answer.textContent = data.explanation;
        result.append(scope, answer);
        return;
      }
      status.textContent = payload ? 'Разбор сохранён в Вашей истории.' : '';
      if (payload) {
        showDiagnostics(result, data.diagnostics);
      } else {
        for (const entry of data.history) {
          const record = document.createElement('details');
          const header = document.createElement('summary');
          header.textContent = new Date(entry.created.replace(' ', 'T') + 'Z').toLocaleString(window.ЯзыкШколы.locale());
          const content = document.createElement('div');
          showDiagnostics(content, entry.diagnostics);
          record.append(header, content);
          result.append(record);
        }
        if (!data.history.length) status.textContent = 'В истории пока нет разборов.';
      }
    } catch (error) {
      if (error.name !== 'AbortError') status.textContent = 'Мозгуша пока недоступна.';
    }
  }

  const prompt = document.createElement('form');
  const promptContext = document.createElement('p');
  const promptLabel = document.createElement('label');
  promptLabel.textContent = 'Вопрос о коде';
  const promptInput = document.createElement('input');
  promptInput.type = 'text';
  promptInput.maxLength = 400;
  promptInput.placeholder = 'Например, что возвращает эта функция?';
  promptLabel.append(promptInput);
  const ask = document.createElement('button');
  ask.type = 'submit';
  ask.textContent = 'Спросить Мозгушу';
  const contextLine = context => {
    const language = context.codeLanguage === 'python' ? 'Python'
      : /^(ts|tsx|mts|cts)$/.test(context.codeLanguage) ? 'TypeScript'
      : /^(js|jsx|mjs|cjs)$/.test(context.codeLanguage) ? 'JavaScript'
      : context.codeLanguage === 'json' ? 'JSON' : 'текст';
    return context.name + ' · ' + language + (context.partial ? ' · фрагмент со строки ' + context.firstLine : ' · весь файл')
      + (context.column ? ', позиция ' + context.column : '') + (context.clipped ? ' · первые 7200 символов' : '');
  };
  const refreshContext = () => {
    const context = importedSource?.();
    prompt.hidden = !context;
    if (context) promptContext.textContent = contextLine(context);
  };
  function askAbout(context, question) {
    walkthrough.replaceChildren();
    void request('/explain-runtime', {
      mode: 'lesson', source: context.source, first_line: context.firstLine, column: context.column || 1,
      code_language: context.codeLanguage, question,
      language: window.ЯзыкШколы?.current() || 'ru',
    }, contextLine(context));
  }
  prompt.addEventListener('submit', event => {
    event.preventDefault();
    const context = importedSource?.();
    const question = promptInput.value.trim();
    if (context?.source.trim() && question) askAbout(context, question);
  });
  prompt.append(promptContext, promptLabel, ask);
  document.addEventListener('raai:lesson-context', refreshContext);
  window.addEventListener('hashchange', refreshContext);
  refreshContext();

  host.append(invite, button('Разобрать код', () => {
    const learning = !document.getElementById('обучение').hidden;
    const fileSource = learning ? importedSource?.() : undefined;
    if (fileSource && fileSource.codeLanguage !== 'python') {
      askAbout(fileSource, 'Объясните, что делает этот фрагмент. Покажите основные действия и их результат.');
      return;
    }
    if (!learning && ['текст', 'двоичный'].includes(document.getElementById('вводкода').dataset.формат)) {
      status.textContent = 'Для разбора выберите файл Python.';
      return;
    }
    const source = learning
      ? fileSource?.source ?? document.getElementById('код').textContent
      : document.getElementById('вводкода').value;
    currentRequest?.abort();
    walkthrough.replaceChildren();
    result.replaceChildren();
    status.textContent = '';
    if (!source.trim()) {
      status.textContent = 'Добавьте код для разбора.';
      return;
    }
    explainSource(source, walkthrough);
    let saved = '';
    try { saved = sessionStorage.getItem(storageKey); } catch {}
    if (invite.value.trim() || saved) request('/analyze', { source });
  }), button('Моя история', () => request('/history')), prompt, walkthrough, status, result);
}

export function explainExecution(report, target, signal) {
  const hints = {
    SyntaxError: 'Проверьте двоеточие, кавычки и парность скобок в указанной строке и строке выше.',
    IndentationError: 'После строки с двоеточием строки внутри блока обычно сдвигают на четыре пробела относительно заголовка блока.',
    TabError: 'Замените табуляцию пробелами и выровняйте команды одного блока на одном уровне.',
    NameError: 'Сверьте написание имени и проверьте, определено ли оно до использования. Регистр букв важен.',
    ZeroDivisionError: 'В этой операции делитель оказался равен нулю. Проверьте значение делителя перед делением.',
    TypeError: 'Проверьте типы значений в этой операции. Например, строку и число нельзя сложить напрямую.',
    ValueError: 'Тип значения подходит, но Python не может использовать само значение. Например, int() не преобразует строку «abc» в число.',
    IndexError: 'Проверьте длину списка и индекс. Первый элемент находится под индексом 0.',
    KeyError: 'Проверьте, есть ли такой ключ в словаре, прежде чем брать по нему значение.',
    ModuleNotFoundError: 'Проверьте название модуля и доступность импорта в браузерном Python.',
    ImportError: 'Проверьте название модуля и доступность импорта в браузерном Python.',
    AttributeError: 'Проверьте, поддерживает ли объект указанное свойство или метод.',
    EOFError: 'Откройте «Ввод для программы» и добавьте по одной строке на каждый вызов input().',
    FileNotFoundError: 'Проверьте путь. Запуск видит файлы своей среды Python.',
    RecursionError: 'Проверьте, когда рекурсивный вызов заканчивается и приближаются ли аргументы к этому условию.',
  };
  const make = (tag, text) => {
    const node = document.createElement(tag);
    node.textContent = text;
    return node;
  };
  target.replaceChildren(make('h3', 'Мозгуша о запуске'));
  const line = report.line;
  if (line) {
    const number = make('p', '');
    number.append(make('span', 'Строка ошибки'), ' ', line);
    target.append(number, make('pre', report.source.split(/\r?\n/)[Number(line) - 1] || ''));
  }
  const exception = report.error.match(/^([A-Za-z_]\w*)(?=:|$)/gm)?.at(-1);
  let advice;
  if (report.state === 'timeout') {
    advice = 'Посмотрите, меняется ли условие выхода из цикла. Для большого объёма данных попробуйте запустить короткий пример.';
  } else if (report.state === 'error') {
    advice = hints[exception] || 'Начните с указанной строки и проверьте значения, которые она использует.';
  } else {
    advice = report.stdout
      ? 'Код завершился без исключения. Посмотрите, какие команды в коде сформировали вывод.'
      : 'Код завершился без исключения. Добавьте print(), если хотите увидеть значение на экране.';
  }
  target.append(make('p', advice));
  const walkthrough = document.createElement('details');
  const content = document.createElement('div');
  walkthrough.append(make('summary', 'Разбор кода'), content);
  walkthrough.addEventListener('toggle', () => {
    if (walkthrough.open && !content.hasChildNodes()) explainSource(report.source, content);
  });
  target.append(walkthrough);
  if (['success', 'error', 'timeout'].includes(report.state) && report.source.trim()) {
    addModelExplanation(report, target, signal);
  }
}

function runtimeContext(report) {
  const clip = (value, limit, tail = false) => {
    const chars = Array.from(value);
    return (tail ? chars.slice(-limit) : chars.slice(0, limit)).join('');
  };
  const lines = report.source.split(/\r?\n/);
  const line = Number(report.line) || 0;
  let start = 0;
  let source = report.source;
  if (source.length > 7200 && line) {
    start = Math.min(line - 1, lines.length - 1);
    source = clip(lines[start], 5000);
    for (let previous = start - 1; previous >= 0; previous--) {
      if (lines[previous].length + source.length + 1 > 5800) break;
      source = lines[previous] + '\n' + source;
      start = previous;
    }
    const after = lines.slice(line, line + 40).join('\n');
    if (after) source += '\n' + clip(after, 7200 - source.length - 1);
  }
  return {
    source: clip(source, 7200), first_line: start + 1, line, state: report.state,
    stdout: clip(report.stdout, 700), stderr: clip(report.stderr, 400, true),
    error: clip(report.error, 1100, true), language: window.ЯзыкШколы?.current() || 'ru',
  };
}

function addModelExplanation(report, target, signal) {
  const panel = document.createElement('section');
  const status = document.createElement('p');
  status.setAttribute('role', 'status');
  const answer = document.createElement('div');
  const form = document.createElement('form');
  const invite = document.createElement('input');
  invite.type = 'password';
  invite.autocomplete = 'off';
  invite.required = true;
  invite.maxLength = 153;
  invite.placeholder = 'Код приглашения';
  invite.setAttribute('aria-label', 'Код приглашения Мозгуши');
  const submit = document.createElement('button');
  submit.type = 'submit';
  submit.textContent = 'Получить пояснение модели';
  form.append(invite, submit);
  form.onsubmit = event => {
    event.preventDefault();
    const code = invite.value.trim();
    if (code) ask(code);
  };
  panel.append(status, answer, form);
  target.append(panel);
  let saved;
  try { saved = sessionStorage.getItem(storageKey); } catch {}
  if (saved) ask(saved);
  else status.textContent = 'Введите код приглашения для пояснения модели.';

  async function ask(code) {
    if (signal?.aborted || submit.disabled) return;
    form.hidden = true;
    submit.disabled = true;
    status.textContent = 'Мозгуша готовит пояснение модели…';
    try {
      const response = await fetch(base + '/explain-runtime', {
        method: 'POST',
        headers: { Authorization: 'Bearer ' + code, 'Content-Type': 'application/json' },
        body: JSON.stringify(runtimeContext(report)),
        signal, cache: 'no-store',
      });
      if (signal?.aborted) return;
      if (response.status === 401) {
        try { sessionStorage.removeItem(storageKey); } catch {}
        status.textContent = 'Проверьте код приглашения.';
        form.hidden = false;
        return;
      }
      if (!response.ok) {
        status.textContent = response.status === 429
          ? 'Мозгуша занята. Попробуйте чуть позже.'
          : 'Пояснение модели пока недоступно.';
        return;
      }
      const { explanation } = await response.json();
      if (signal?.aborted) return;
      const title = document.createElement('h3');
      title.textContent = 'Пояснение модели';
      const text = document.createElement('p');
      text.dataset.оригинал = '';
      text.style.whiteSpace = 'pre-wrap';
      text.textContent = explanation;
      answer.replaceChildren(title, text);
      try { sessionStorage.setItem(storageKey, code); } catch {}
      invite.value = '';
      status.textContent = '';
    } catch (error) {
      if (error.name !== 'AbortError') status.textContent = 'Пояснение модели пока недоступно.';
    } finally {
      submit.disabled = false;
    }
  }
}

