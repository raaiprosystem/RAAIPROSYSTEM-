(() => {
  const panel = document.getElementById('уроки-из-файлов');
  const importer = panel.querySelector('[data-lesson-import]');
  const input = importer.querySelector('input[type=file]');
  const status = panel.querySelector('[role=status]');
  const workspace = panel.querySelector('[data-workspace]');
  const files = panel.querySelector('[data-files]');
  const title = panel.querySelector('h3');
  const explanation = panel.querySelector('[data-explanation]');
  const source = panel.querySelector('code');
  const diagnosticsPanel = panel.querySelector('[data-lesson-diagnostics]');
  const diagnosticsSummary = diagnosticsPanel.querySelector('summary');
  const diagnosticsItems = diagnosticsPanel.querySelector('ul');
  const question = panel.querySelector('[data-question]');
  const choices = panel.querySelector('[data-choices]');
  const feedback = panel.querySelector('[data-feedback]');
  const previous = panel.querySelector('[data-previous]');
  const next = panel.querySelector('[data-next]');
  const languages = new Set(['py', 'js', 'mjs', 'cjs', 'jsx', 'ts', 'mts', 'cts', 'tsx', 'json']);
  const ignored = /(^|\/)(?:\.git|__MACOSX|node_modules|\.venv|__pycache__|dist|build)(?:\/|$)/;
  const maxFile = 512 * 1024;
  const maxTotal = 6 * 1024 * 1024;
  const maxFiles = 100;
  const utf8 = new TextDecoder('utf-8', { fatal: true });
  const extension = name => name.split('.').at(-1).toLowerCase();
  const supported = name => !ignored.test(name) && languages.has(extension(name));
  const filename = name => name.split('/').at(-1);
  const number = value => String(value);
  let project = [];
  let githubProject;
  let fileIndex = 0;
  let stepIndex = 0;
  let loadId = 0;
  import('./мозгуша/клиент.js').then(({ setImportedSource }) => {
    setImportedSource(() => {
      const file = project[fileIndex];
      if (!file) return undefined;
      return extension(file.name) === 'py' ? file.lines.join('\n') : null;
    });
  }).catch(() => {});

  const concept = {
    import: ['Зависимости', 'Импорт даёт этому файлу доступ к коду из другого модуля.', 'Что делает эта строка?', ['Подключает зависимость', 'Возвращает результат функции', 'Объявляет условие']],
    class: ['Класс', 'Класс объединяет данные и методы. Найдите методы внутри этого блока и посмотрите, какие данные они используют.', 'Что объявлено здесь?', ['Класс', 'Цикл', 'Импорт']],
    function: ['Функция', 'Заголовок задаёт имя и параметры. Дальше посмотрите вызовы и return в её теле, чтобы проследить, что она принимает и возвращает.', 'Что задаёт объявление?', ['Функцию', 'Зависимость', 'Условие']],
    condition: ['Условие', 'Вычисляется выражение в условии. От его значения зависит, какая ветка будет выполнена.', 'Что определяет условие?', ['Будет ли выполнена ветка', 'Имя импортируемого файла', 'Количество параметров функции']],
    loop: ['Повторение', 'Цикл повторяет действия из своего тела. Посмотрите, по чему он проходит или какое условие проверяет.', 'Зачем здесь цикл?', ['Чтобы повторить действия', 'Чтобы объявить класс', 'Чтобы подключить модуль']],
    result: ['Возвращаемое значение', 'return завершает текущий вызов и отдаёт указанное значение вызывающему коду.', 'Куда попадёт значение после return?', ['В вызывающий код', 'В список импортов', 'В комментарий']],
    export: ['Экспорт', 'Этот файл отдаёт другим модулям часть своего кода. Сопоставьте экспорт с импортами в других файлах проекта.', 'Кому доступен экспорт?', ['Модулям, которые его подключают', 'Только комментарию рядом', 'Только циклу в этой строке']],
    entry: ['Точка входа Python', 'Блок __main__ отрабатывает при прямом запуске файла. Посмотрите, какой вызов стоит первым внутри блока.', 'Когда срабатывает этот блок?', ['При прямом запуске файла', 'При любом импорте', 'Когда читают комментарий']],
    call: ['Вызов', 'Скобки содержат аргументы вызова. Найдите объявление по имени и сопоставьте аргументы с его параметрами.', 'Что передаётся при вызове?', ['Аргументы', 'Имена всех модулей проекта', 'Комментарии']],
    value: ['Присваивание', 'Выражение справа вычисляется, и результат связывается с именем слева. Проследите, где это имя читается дальше.', 'С какой стороны находится присваиваемое выражение?', ['Справа', 'Слева', 'Оно всегда на следующей строке']],
  };
  const names = '[\\p{L}_$][\\p{L}\\p{M}\\p{N}_$]*';
  const patterns = [
    ['entry', /^if\s+__name__\s*==\s*['"]__main__['"]\s*:/u],
    ['import', /^(?:import\b|from\s+[\w.]+\s+import\b|(?:const|let|var)\b.+\brequire\s*\()/u],
    ['class', new RegExp('^(?:(?:export|default|abstract)\\s+)*class\\s+(' + names + ')', 'u')],
    ['function', new RegExp('^(?:(?:export|default|async|declare)\\s+)*(?:def|function\\s*\\*?)\\s*(' + names + ')\\s*(?:<[^>]*>\\s*)?\\(', 'u')],
    ['function', new RegExp('^(?:export\\s+)?(?:const|let|var)\\s+(' + names + ')(?:\\s*:[^=]+)?\\s*=\\s*(?:async\\s+)?(?:\\([^)]*\\)|' + names + ')\\s*(?::[^=]+)?\\s*=>', 'u')],
    ['export', /^(?:export\b|module\.exports\b|exports\.)/u],
    ['condition', /^(?:if|elif|else\s+if|switch)\b/u],
    ['loop', /^(?:for|while)\b/u],
    ['result', /^return(?:\s|;|$)/u],
    ['value', new RegExp('^(?:(?:const|let|var)\\s+)?(' + names + ')(?:\\s*:[^=]+)?\\s*=(?!=|>)', 'u')],
    ['call', new RegExp('^(?:await\\s+)?(' + names + '(?:\\.' + names + ')*)\\s*\\(', 'u')],
  ];
  const priority = ['entry', 'import', 'export', 'class', 'function', 'condition', 'loop', 'result', 'call', 'value'];

  function redactComments(line, state, python) {
    let snippet = '';
    for (let i = 0; i < line.length; i++) {
      const current = line[i];
      if (state.quote) {
        if (current === '\\' && state.quote !== '*/') { snippet += line.slice(i, i + 2); i++; continue; }
        if (line.startsWith(state.quote, i)) {
          i += state.quote.length - 1;
          state.quote = '';
          snippet += current;
        } else {
          snippet += state.quote === '*/' ? ' ' : current;
        }
        continue;
      }
      if (python && current === '#' || !python && line.startsWith('//', i)) break;
      if (!python && line.startsWith('/*', i)) { state.quote = '*/'; i++; snippet += ' '; continue; }
      if (python && (line.startsWith("'''", i) || line.startsWith('"""', i))) {
        state.quote = line.slice(i, i + 3);
        snippet += state.quote;
        i += 2;
        continue;
      }
      if (current === "'" || current === '"' || !python && current === '\x60') state.quote = current;
      snippet += current;
    }
    if (state.quote === "'" || state.quote === '"') state.quote = '';
    return snippet.trim();
  }

  function buildFile(name, text, range) {
    const included = line => !range || (line >= range.first - 1 && line < range.last);
    const lines = text.split(/\r\n?|\n/);
    const steps = [];
    const lineContext = [];
    const ext = extension(name);
    if (ext === 'json') {
      let data;
      try { data = JSON.parse(text); } catch { data = null; }
      if (data && typeof data === 'object' && !Array.isArray(data)) {
        const meanings = {
          main: 'Поле main указывает основной модуль пакета.',
          module: 'Поле module обычно указывает модульную сборку пакета.',
          exports: 'Поле exports задаёт доступные извне точки входа пакета.',
          scripts: 'Поле scripts перечисляет команды, которые можно запускать через менеджер пакетов.',
          dependencies: 'Поле dependencies перечисляет пакеты, необходимые во время работы.',
          devDependencies: 'Поле devDependencies перечисляет зависимости разработки и сборки.',
          hooks: 'Поле hooks настраивает обработчики или команды для событий плагина.',
          mcpServers: 'Поле mcpServers перечисляет подключаемые MCP-серверы и параметры их запуска.',
        };
        for (const [key, value] of Object.entries(data).slice(0, 40)) {
          const line = lines.findIndex(row => row.includes(JSON.stringify(key) + ':') || row.includes(JSON.stringify(key) + ' :'));
          if (!included(Math.max(0, line))) continue;
          const detail = value && typeof value === 'object' ? Object.keys(value).slice(0, 8).join(', ') : JSON.stringify(value);
          steps.push({ title: key, line: Math.max(0, line), explanation: meanings[key] || 'Поле конфигурации ' + key + '.', detail: detail?.slice(0, 220), key, value, kind: 'config' });
        }
      }
    } else {
      const state = { quote: '' };
      const counts = new Map();
      for (const [line, raw] of lines.entries()) {
        lineContext.push(state.quote);
        const insideLiteral = state.quote && state.quote !== '*/';
        const snippet = redactComments(raw, state, ext === 'py');
        if (!included(line) || insideLiteral || !snippet) continue;
        const candidate = patterns.find(([, pattern]) => pattern.test(snippet));
        if (!candidate) continue;
        let [kind, pattern] = candidate;
        const match = snippet.match(pattern);
        if (kind === 'call' && ext !== 'py' && /\)\s*(?::[^{}]+)?\s*\{\s*$/.test(snippet)) kind = 'function';
        const used = counts.get(kind) || 0;
        if (used >= 18) continue;
        counts.set(kind, used + 1);
        const [label, explanation, question, answers] = concept[kind];
        steps.push({ kind, label, title: label + (match[1] ? ' · ' + match[1] : ''), line, explanation, question, answers, name: match[1], snippet });
      }
      steps.sort((a, b) => priority.indexOf(a.kind) - priority.indexOf(b.kind) || a.line - b.line);
    }
    if (!steps.length) {
      steps.push(range
        ? { title: 'Выделенный код', line: range.first - 1, explanation: 'В выделенных строках нет отдельного шага разбора. Можно расширить выделение до целой конструкции.' }
        : { title: 'Чтение файла', line: 0, explanation: 'Разбор не распознал здесь знакомых конструкций. Вы можете выделить нужные строки в исходном коде.' });
    }
    return { name, lines, steps, lineContext };
  }

  function findModule(current, specifier) {
    if (!specifier) return null;
    const python = extension(current.name) === 'py';
    if (!python && !specifier.startsWith('.')) return null;
    const folder = current.name.split('/').slice(0, -1);
    const parts = python ? specifier.replace(/^\.+/, '').split('.') : specifier.split('/');
    const relative = specifier.startsWith('.');
    const path = relative ? folder.slice() : [];
    if (python && relative) path.splice(Math.max(0, path.length - (specifier.match(/^\.+/)[0].length - 1)));
    for (const part of parts) {
      if (part === '..') path.pop();
      else if (part && part !== '.') path.push(part);
    }
    const stem = path.join('/');
    if (!stem) return null;
    const candidates = (githubProject?.catalog || project).filter(item => {
      const stripped = item.name.replace(/\.[^.\/]+$/, '');
      const suffixes = [stem, stem + '/index', stem + '/__init__'];
      if (item.name === stem || suffixes.includes(stripped)) return true;
      if (!python || relative) return false;
      return suffixes.some(suffix => stripped.endsWith('/' + suffix));
    });
    if (candidates.length !== 1) return null;
    return project.find(item => item.name === candidates[0].name) || candidates[0];
  }


  function describeFunction(file, step) {
    const header = file.lines[step.line].trim().slice(0, 180);
    const signature = document.createElement('code');
    signature.textContent = header;
    const explanation = ['Заголовок в файле: ', signature, '. '];
    if (extension(file.name) !== 'py') return [...explanation, step.explanation];
    const indent = line => line.match(/^[\t ]*/)[0].replaceAll('\t', '        ').length;
    const level = indent(file.lines[step.line]);
    const body = new Set();
    for (let i = step.line + 1; i < file.lines.length; i++) {
      const row = file.lines[i].trim();
      if (!row || row.startsWith('#')) continue;
      if (indent(file.lines[i]) <= level) break;
      body.add(i);
    }
    const actions = file.steps.filter(item => body.has(item.line) && ['condition', 'loop', 'result', 'call'].includes(item.kind))
      .sort((a, b) => a.line - b.line).slice(0, 5);
    if (actions.length) {
      explanation.push('Действия в теле по порядку строк: ');
      actions.forEach((item, index) => {
        explanation.push(item.label, ' (строка ' + (item.line + 1) + ')', index === actions.length - 1 ? '. ' : ', ');
      });
    }
    return [...explanation, step.explanation];
  }

  function contextFor(file, step) {
    if (step.kind === 'import') {
      const module = extension(file.name) === 'py'
        ? step.snippet.match(/^(?:from|import)\s+([\p{L}\p{N}_.]+)/u)?.[1]
        : step.snippet.match(/(?:\bfrom\s*|\brequire\s*\(\s*|^import\s*)['"]([^'"]+)['"]/u)?.[1];
      if (module) return { text: ' В этой строке подключается ' + module + '.', target: findModule(file, module) };
    }
    if (step.kind === 'config' && ['main', 'module'].includes(step.key) && typeof step.value === 'string') {
      const relative = step.value.startsWith('.') ? step.value : './' + step.value;
      return { text: '', target: findModule(file, relative) };
    }
    if (step.kind === 'call' && step.name && !step.name.includes('.')) {
      const declaration = file.steps.find(item => item.kind === 'function' && item.name === step.name && /^\s*(?:(?:export|default|async)\s+)*(?:def|function|const|let|var)\b/.test(file.lines[item.line]));
      if (declaration) return { text: ' В этом файле есть объявление с тем же именем.', target: file, step: declaration };
    }
    return { text: '' };
  }

  const keywords = new Set(('False None True and as assert async await break case catch class const continue debugger def default del delete do else elif enum except export extends finally for from function get global if implements import in instanceof interface is lambda let match new nonlocal not null of or pass private protected public raise return set static super switch this throw true try type typeof undefined var void while with yield false satisfies keyof readonly declare abstract').split(' '));
  const codeTokens = /(?<comment>\/\/.*|#.*|\/\*.*?(?:\*\/|$))|(?<literal>"""[\s\S]*?(?:"""|$)|'''[\s\S]*?(?:'''|$)|"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|\x60(?:\\.|[^\x60\\])*\x60)|(?<name>[\p{L}_$][\p{L}\p{M}\p{N}_$]*)|(?<other>[^\s])/gu;

  function colorLine(row, file, index, line) {
    if (extension(file.name) === 'py' && window.ЦветаСтрокPython) {
      if (file.pythonColors === undefined) file.pythonColors = window.ЦветаСтрокPython(file.lines.join('\n'), file.pythonAnalysis);
      if (file.pythonColors) {
        let at = 0;
        for (const part of file.pythonColors.get(index) || []) {
          if (part.from >= line.length) break;
          row.append(line.slice(at, part.from));
          const span = document.createElement('span');
          span.className = part.color;
          span.textContent = line.slice(part.from, part.to);
          row.append(span);
          at = part.to;
        }
        row.append(line.slice(at));
        return;
      }
    }

    if (extension(file.name) === 'json') {
      row.append(line);
      return;
    }
    const python = extension(file.name) === 'py';
    const quote = file.lineContext[index];
    let cursor = 0;
    if (quote) {
      const closing = line.indexOf(quote);
      cursor = closing === -1 ? line.length : closing + quote.length;
      row.append(line.slice(0, cursor));
    }
    const start = cursor;
    const tokens = [...line.slice(start).matchAll(codeTokens)];
    const clean = line.trim();
    const importing = /^(?:import\b|from\s+\S+\s+import\b)/u.test(clean)
      || !python && /\brequire\s*\(/u.test(clean)
      || !python && /^export\b.*\bfrom\b/u.test(clean);
    const functionName = clean.match(patterns[3][1])?.[1] || clean.match(patterns[4][1])?.[1];
    let inImport = importing && !/^(?:const|let|var)\b/u.test(clean);
    let afterRequire = false;
    for (const [i, token] of tokens.entries()) {
      const text = token[0];
      const at = token.index + start;
      row.append(line.slice(cursor, at));
      cursor = at + text.length;
      if (token.groups.comment) {
        row.append(text);
        if (!text.startsWith('/*')) break;
        continue;
      }
      const languageToken = token.groups.name && keywords.has(text) && tokens[i - 1]?.[0] !== '.';
      const operator = token.groups.other && /[=<>!+*\/%&|^~?:-]/u.test(text);
      let color = languageToken || operator ? 'syntax' : '';
      if (text === ';') inImport = false;
      if (!python && text === 'require' && tokens[i + 1]?.[0] === '(') afterRequire = true;
      if (token.groups.literal && (inImport || afterRequire)) {
        color = 'import';
        afterRequire = false;
      }
      if (token.groups.name && !keywords.has(text)) {
        if (inImport || afterRequire) color = 'import';
        else if (text === functionName || tokens[i + 1]?.[0] === '(') color = 'function';
        else if (tokens[i - 1]?.[0] !== '.') color = 'variable';
      }
      if (color) {
        const part = document.createElement('span');
        part.className = color === 'syntax' ? 'py' : 'цвет-кода-' + color;
        part.textContent = text;
        row.append(part);
      } else {
        row.append(text);
      }
    }
    row.append(line.slice(cursor));
  }


  function sourceFile(name, text) {
    const lines = text.split(/\r\n?|\n/);
    const lineContext = [];
    const ext = extension(name);
    if (languages.has(ext) && ext !== 'json') {
      const state = { quote: '' };
      for (const line of lines) {
        lineContext.push(state.quote);
        redactComments(line, state, ext === 'py');
      }
    }
    return { name, lines, lineContext };
  }

  const visibleFile = new WeakMap();
  function showSource(reader, file, current) {
    if (visibleFile.get(reader) !== file) {
      const output = document.createDocumentFragment();
      const digits = String(file.lines.length).length;
      reader.style.setProperty('--разряды-строк', digits);
      for (const [index, line] of file.lines.entries()) {
        const row = document.createElement('span');
        row.className = 'строка-исходника';
        row.dataset.line = index + 1;
        if (languages.has(extension(file.name))) colorLine(row, file, index, line);
        else row.textContent = line;
        output.append(row);
      }
      reader.replaceChildren(output);
      visibleFile.set(reader, file);
      reader.parentElement.scrollTo(0, 0);
    }
    reader.querySelector('[aria-current]')?.removeAttribute('aria-current');
    if (current !== undefined) reader.children[current]?.setAttribute('aria-current', 'true');
  }

  function watchSelection(reader, change) {
    let selected;
    const set = value => {
      selected = value;
      change(Boolean(value));
    };
    reader.addEventListener('pointerdown', () => set(undefined));
    document.addEventListener('selectionchange', () => {
      const selection = document.getSelection();
      if (!selection?.rangeCount || !reader.contains(selection.anchorNode) || !reader.contains(selection.focusNode)) return;
      if (selection.isCollapsed) return;
      const range = selection.getRangeAt(0);
      const row = node => (node.nodeType === Node.ELEMENT_NODE ? node : node.parentElement).closest('[data-line]');
      const start = row(range.startContainer);
      const end = row(range.endContainer);
      if (!start || !end) return;
      const prefix = range.cloneRange();
      prefix.setStart(end, 0);
      const first = Number(start.dataset.line);
      const last = Number(end.dataset.line) - (end !== start && !prefix.toString() ? 1 : 0);
      const file = visibleFile.get(reader);
      if (file) set({ first, last, text: file.lines.slice(first - 1, last).join('\n') });
    });
    return { get: () => selected, reset: () => set(undefined) };
  }

  function colors(name, code) {
    const ext = extension(name || '');
    if (!languages.has(ext) || ext === 'py' || ext === 'json') return [];
    const file = sourceFile(name, code);
    const parts = [];
    const row = document.createElement('span');
    let offset = 0;
    for (const [index, line] of file.lines.entries()) {
      row.replaceChildren();
      colorLine(row, file, index, line);
      for (const token of row.childNodes) {
        const end = offset + token.textContent.length;
        if (token.className) parts.push({ from: offset, to: end, classes: token.className });
        offset = end;
      }
      // CodeMirror uses a single document position per line break.
      offset++;
    }
    return parts;
  }

  window.ПросмотрКода = {
    show: (reader, name, text) => showSource(reader, sourceFile(name, text)),
    watchSelection,
    colors,
  };

  const sourceName = panel.querySelector('[data-lesson-filename]');
  const editWhole = panel.querySelector('[data-lesson-edit]');
  const editSelection = panel.querySelector('[data-lesson-edit-selection]');
  const studySelection = panel.querySelector('[data-lesson-focus-selection]');
  const studyWhole = panel.querySelector('[data-lesson-show-all]');
  const selectedLines = watchSelection(source, selected => {
    editSelection.hidden = studySelection.hidden = !selected;
  });

  function selectScope(file, range) {
    if (!file.allSteps) file.allSteps = file.steps;
    file.range = range;
    file.steps = range ? buildFile(file.name, file.lines.join('\n'), range).steps : file.allSteps;
    stepIndex = 0;
  }

  studySelection.onclick = () => {
    const range = selectedLines.get();
    if (!range) return;
    selectScope(project[fileIndex], range);
    render();
  };
  studyWhole.onclick = () => {
    selectScope(project[fileIndex]);
    render();
  };

  async function editSource(fragment) {
    const file = project[fileIndex];
    if (!file) return;
    try {
      if (file.openEditor) await file.openEditor(fragment);
      else {
        const { openLessonCopy } = await import('./пространства.js');
        await openLessonCopy(file.name, file.lines.join('\n'), fragment);
        if (document.getElementById('редактор').hidden) location.hash = 'редактор';
      }
    } catch {
      status.textContent = window.ЯзыкШколы.t('Не удалось прочитать или сохранить файлы на этом устройстве.');
    }
  }
  editWhole.onclick = () => void editSource();
  editSelection.onclick = () => {
    const range = selectedLines.get();
    if (range) void editSource(range);
  };

  function showDiagnostics(file) {
    diagnosticsItems.replaceChildren();
    diagnosticsPanel.hidden = extension(file.name) !== 'py';
    if (diagnosticsPanel.hidden) return;
    const analysis = file.pythonAnalysis ??= window.РазобратьPython(file.lines.join('\n'));
    if (!analysis) {
      diagnosticsSummary.textContent = 'Проверка Python доступна для исходников до 100 000 символов.';
      return;
    }
    const items = analysis.diagnostics;
    diagnosticsSummary.textContent = items.length
      ? 'Диагностика Python · ' + items.length
      : 'Диагностика Python · замечаний нет';
    for (const diagnostic of items) {
      const row = document.createElement('li');
      const jumpToError = document.createElement('button');
      jumpToError.type = 'button';
      jumpToError.textContent = 'Строка ' + diagnostic.line;
      jumpToError.onclick = () => {
        showSource(source, file, diagnostic.line - 1);
        revealLine(diagnostic.line - 1);
        source.parentElement.focus();
      };
      row.append(jumpToError, ' ' + diagnostic.message);
      diagnosticsItems.append(row);
    }
  }

  function revealLine(index) {
    const row = source.children[index];
    if (row) source.parentElement.scrollTop = row.offsetTop - source.firstElementChild.offsetTop;
  }

  function render() {
    const file = project[fileIndex];
    const step = file.steps[stepIndex];
    files.value = number(fileIndex);
    files.closest('label').hidden = project.length < 2;
    sourceName.textContent = file.name;
    studyWhole.hidden = !file.range;
    if (visibleFile.get(source) !== file) selectedLines.reset();
    showDiagnostics(file);
    showSource(source, file, step.line);
    const stepLabel = step.label || step.title;
    title.replaceChildren((stepIndex + 1) + ' / ' + file.steps.length + ' · ', stepLabel);
    if (stepLabel !== step.title) {
      const name = document.createElement('span');
      name.setAttribute('data-оригинал', '');
      name.textContent = step.title.slice(stepLabel.length);
      title.append(name);
    }
    const context = contextFor(file, step);
    const details = step.detail ? ' В файле указано: ' + step.detail + '.' : '';
    const explanationParts = step.kind === 'function' ? describeFunction(file, step) : [step.explanation];
    explanation.replaceChildren(...explanationParts, details, context.text);
    if (context.target) {
      const link = document.createElement('button');
      link.type = 'button';
      link.textContent = context.step ? 'К объявлению · строка ' + (context.step.line + 1) : 'Открыть ' + context.target.name;
      link.onclick = () => {
        if (!project.includes(context.target) && githubProject) {
          githubProject.open(context.target.name);
          return;
        }
        fileIndex = project.indexOf(context.target);
        stepIndex = context.step ? context.target.steps.indexOf(context.step) : 0;
        render();
        revealLine(context.target.steps[stepIndex].line);
        title.focus();
      };
      explanation.append(' ', link);
    }
    question.textContent = step.question || '';
    choices.replaceChildren();
    feedback.textContent = '';
    for (let i = 0; i < (step.answers?.length || 0); i++) {
      const answerIndex = (i + stepIndex + 1) % step.answers.length;
      const button = document.createElement('button');
      button.type = 'button';
      button.textContent = step.answers[answerIndex];
      button.onclick = () => {
        if (answerIndex === 0) feedback.replaceChildren('Верно. ', step.explanation);
        else feedback.textContent = 'Посмотрите на выделенную строку и попробуйте ещё раз.';
      };
      choices.append(button);
    }
    previous.disabled = fileIndex === 0 && stepIndex === 0;
    next.disabled = fileIndex === project.length - 1 && stepIndex === file.steps.length - 1;
  }

  function move(direction) {
    const newStep = stepIndex + direction;
    if (newStep >= 0 && newStep < project[fileIndex].steps.length) {
      stepIndex = newStep;
    } else {
      fileIndex += direction;
      stepIndex = direction > 0 ? 0 : project[fileIndex].steps.length - 1;
    }
    render();
    revealLine(project[fileIndex].steps[stepIndex].line);
    title.focus();
  }

  async function load(selected) {
    if (!selected.length) return;
    const request = ++loadId;
    status.textContent = 'Разбираю файлы…';
    const loaded = [];
    const skipped = [];
    let total = 0;
    const skip = (name, reason) => skipped.push(filename(name) + ' — ' + reason);
    async function add(name, size, read) {
      if (request !== loadId) return;
      if (size > maxFile || total + size > maxTotal || loaded.length >= maxFiles) {
        skip(name, 'превышен лимит загрузки');
        return;
      }
      try {
        const text = await read();
        if (text.includes('\0')) throw Error('двоичный файл');
        const file = buildFile(name, text);
        loaded.push(file);
        total += size;
      } catch (error) {
        skip(name, error instanceof TypeError ? 'нужен текст в UTF-8' : error.message);
      }
    }
    for (const file of selected) {
      if (request !== loadId) return;
      if (extension(file.name) === 'zip') {
        try {
          const { unpack } = await import('./zip.js');
          await unpack(file, (name, size, read) => add(name, size, async () => utf8.decode(await read())), skip, supported);
        }
        catch (error) { skip(file.name, error.message || 'не удалось прочитать ZIP'); }
      } else if (supported(file.name)) {
        await add(file.name, file.size, async () => utf8.decode(await file.arrayBuffer()));
      } else {
        skip(file.name, 'формат не поддерживается');
      }
    }
    if (request !== loadId) return;
    const warnings = skipped.length ? ' Пропущено: ' + skipped.length + '. ' + skipped.slice(0, 3).join('; ') + '.' : '';
    if (!loaded.length) {
      status.textContent = 'В выбранных файлах нет кода, который можно открыть.' + warnings;
      return;
    }
    const entryPriority = file => /^(?:package|plugin|manifest|hooks)\.json$/i.test(filename(file.name)) ? 0
      : /^(?:__main__|main|index|plugin|extension)\./i.test(filename(file.name)) ? 1 : 2;
    githubProject = undefined;
    project = loaded.sort((a, b) => entryPriority(a) - entryPriority(b) || a.name.localeCompare(b.name));
    files.replaceChildren(...project.map((file, index) => new Option(file.name, number(index))));
    fileIndex = 0;
    stepIndex = 0;
    workspace.hidden = false;
    render();
    status.textContent = 'Файлов в разборе: ' + project.length + '.' + warnings;
  }
  input.addEventListener('change', () => {
    const selected = [...input.files];
    input.value = '';
    void load(selected);
  });

  panel.querySelector('[data-upload]').onclick = () => input.click();
  function openExample() {
    const example = [
      { name: 'пример/main.py', content: 'from limits import лимит\n\n\ndef проверить_бюджет(расход):\n    if расход > лимит:\n        return False\n    return True\n\n\nпроверить_бюджет(150)' },
      { name: 'пример/limits.py', content: 'лимит = 100' },
    ];
    void load(example.map(({name, content}) => new File([content], name)));
  }
  panel.addEventListener('raaiprosystem:github-file', event => {
    const { name, contents, session, catalog, open, fragment, openEditor } = event.detail;
    ++loadId;
    if (githubProject?.session !== session) project = [];
    githubProject = { session, catalog: catalog.map(entry => ({ name: entry.path })), open };
    fileIndex = project.findIndex(file => file.name === name);
    if (fileIndex < 0) {
      fileIndex = project.length;
      project.push(buildFile(name, contents));
      files.replaceChildren(...project.map((file, index) => new Option(file.name, number(index))));
    }
    const file = project[fileIndex];
    file.openEditor = openEditor;
    selectScope(file, fragment);
    importer.open = false;
    status.textContent = '';
    workspace.hidden = false;
    render();
    if (fragment) revealLine(fragment.first - 1);
    source.parentElement.focus({ preventScroll: true });
    sourceName.scrollIntoView({ block: 'nearest' });
  });
  panel.querySelector('[data-example]').onclick = openExample;
  if (new URL(location.href).searchParams.get('пример') === '1') openExample();

  files.onchange = () => { fileIndex = Number(files.value); stepIndex = 0; render(); };
  previous.onclick = () => move(-1);
  next.onclick = () => move(1);
})();
