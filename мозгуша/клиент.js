export const base = 'https://raaiprosystem-mozgusha.duckdns.org:28443';
export const storageKey = 'школа-кода:мозгуша:приглашение';
let importedSource;

export function setImportedSource(readSource) {
  importedSource = readSource;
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

  async function request(route, payload) {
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

  host.append(invite, button('Разобрать код', () => {
    const learning = !document.getElementById('обучение').hidden;
    const fileSource = learning ? importedSource?.() : undefined;
    if (fileSource === null || (!learning && ['текст', 'двоичный'].includes(document.getElementById('вводкода').dataset.формат))) {
      status.textContent = 'Для разбора выберите файл Python.';
      return;
    }
    const source = learning
      ? fileSource ?? document.getElementById('код').textContent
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
  }), button('Моя история', () => request('/history')), walkthrough, status, result);
}
