(() => {
  const panel = document.getElementById('уроки-из-файлов');
  const importer = panel.querySelector('[data-lesson-import]');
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
  const dependencies = panel.querySelector('[data-lesson-dependencies]');
  const finish = panel.querySelector('[data-lesson-finish]');
  const completion = panel.querySelector('[data-lesson-complete]');
  const ignored = /(^|\/)(?:\.git|__MACOSX|node_modules|\.venv|__pycache__|dist|build)(?:\/|$)/;
  const maxFile = 512 * 1024;
  const maxTotal = 6 * 1024 * 1024;
  const maxFiles = 100;
  const utf8 = new TextDecoder('utf-8', { fatal: true });
  const canLoad = name => !ignored.test(name);
  const isPython = file => window.ЦветаКода.pythonFile(file.language);
  const filename = name => name.split('/').at(-1);
  const number = value => String(value);
  let project = [];
  let githubProject;
  let fileIndex = 0;
  let stepIndex = 0;
  let loadId = 0;
  function lessonContext() {
    const file = project[fileIndex];
    if (!file || document.getElementById('обучение').hidden) return;
    const selected = selectedLines.get() || file.range;
    const step = file.steps[stepIndex];
    const whole = file.sourceText ??= file.lines.join('\n');
    const useStep = !selected && whole.length > 7200 && step.from !== undefined;
    const fragment = selected?.exact || selected?.text || (useStep ? whole.slice(step.from, step.to) : whole);
    return {
      name: file.name,
      codeLanguage: isPython(file) ? 'python' : file.language || 'text',
      source: fragment.slice(0, 7200),
      firstLine: selected?.first ?? (useStep ? step.line + 1 : 1),
      column: selected?.column ?? (useStep ? step.column : undefined),
      partial: Boolean(selected || useStep || fragment.length > 7200),
      clipped: fragment.length > 7200,
    };
  }
  import('./мозгуша/клиент.js').then(({ setImportedSource }) => {
    setImportedSource(lessonContext);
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
  const astKinds = {
    ImportStatement: 'import', ImportDeclaration: 'import', DynamicImport: 'import',
    ExportDeclaration: 'export', ClassDefinition: 'class', ClassDeclaration: 'class',
    FunctionDefinition: 'function', FunctionDeclaration: 'function', MethodDeclaration: 'function',
    IfStatement: 'condition', SwitchStatement: 'condition',
    ForStatement: 'loop', WhileStatement: 'loop', DoStatement: 'loop',
    ReturnStatement: 'result', AssignStatement: 'value', VariableDeclaration: 'value',
    AssignmentExpression: 'value', CallExpression: 'call',
  };
  const priority = ['entry', 'import', 'export', 'class', 'function', 'condition', 'loop', 'result', 'call', 'value'];

  function syntaxSteps(name, code, lines, language, included) {
    const tree = window.ЦветаКода.lessonTree(name, code, language);
    if (!tree) return { steps: [], dependencies: [] };
    const offsets = [0];
    for (const line of lines) offsets.push(offsets.at(-1) + line.length + 1);
    const lineOf = position => {
      let start = 0, end = lines.length;
      while (end - start > 1) {
        const middle = Math.floor((start + end) / 2);
        if (offsets[middle] <= position) start = middle;
        else end = middle;
      }
      return start;
    };
    const excerpt = (node, limit = 100) => {
      if (!node) return '';
      return code.slice(node.from, Math.min(node.to, node.from + limit)).replace(/\s+/g, ' ').trim()
        + (node.to - node.from > limit ? '…' : '');
    };
    const labelOf = node => excerpt(node?.getChild('VariableName') ?? node?.getChild('VariableDefinition') ?? node?.getChild('PropertyDefinition') ?? node?.getChild('PropertyName'));
    const functionTypes = new Set(['FunctionExpression', 'ArrowFunction', 'FunctionDeclaration', 'FunctionDefinition', 'MethodDeclaration']);
    const unparen = node => {
      while (node?.name === 'ParenthesizedExpression') node = node.firstChild?.nextSibling;
      return node;
    };
    const calls = new Map();
    const counts = new Map();
    const steps = [];
    tree.iterate({ enter(ref) {
      const node = ref.node;
      let kind = astKinds[node.name];
      if (!kind) return;
      const line = lineOf(node.from);
      const column = node.from - offsets[line] + 1;
      const printed = excerpt(node, 170);
      let symbol = labelOf(node);
      let declared = kind === 'function' ? node : null;
      let target, actions, result, summary, modules = [];
      let immediatelyCalled = false;
      if (kind === 'value') {
        const initializer = node.getChild('CallExpression');
        const candidate = unparen(initializer?.firstChild);
        if (candidate && functionTypes.has(candidate.name)) {
          kind = 'function';
          declared = candidate;
          immediatelyCalled = true;
        } else {
          declared = node.getChild('ArrowFunction') ?? node.getChild('FunctionExpression');
          if (declared) kind = 'function';
        }
        if (/^(?:module\.exports\b|exports\.)/.test(printed)) kind = 'export';
      }
      if (kind === 'condition' && /^if\s+__name__\s*==\s*['"]__main__['"]/.test(printed)) kind = 'entry';
      if (kind === 'call') {
        symbol = excerpt(node.firstChild);
        if (symbol === 'require' || symbol === 'import') kind = 'import';
      }
      if (kind === 'import') {
        if (node.name === 'ImportStatement') {
          const pythonImport = code.slice(node.from, node.to);
          const from = pythonImport.match(/^from\s+([\p{L}\p{N}_.]+)/u);
          modules = from ? [from[1]] : pythonImport.replace(/^import\s+/, '').split(',').map(part => part.trim().match(/^[\p{L}\p{N}_.]+/u)?.[0]).filter(Boolean);
        } else {
          const literal = node.getChild('String') ?? node.getChild('ArgList')?.getChild('String');
          if (literal) modules = [code.slice(literal.from + 1, literal.to - 1)];
        }
        for (const module of modules) {
          if (!calls.has(module)) calls.set(module, { module, printed, line });
        }
        if (modules.length) summary = 'Подключает «' + modules.join('», «') + '».';
      }
      if (!included(line) || (counts.get(kind) || 0) >= 18) return;
      if (declared) {
        const params = declared.getChild('ParamList');
        const inputs = params ? (params.firstChild?.nextSibling?.name === ')' ? '' : excerpt(params)) : declared.name === 'ArrowFunction' ? excerpt(declared.getChild('VariableDefinition')) : '';
        const body = declared.getChild('Body') ?? declared.getChild('Block');
        const actual = [];
        const returns = [];
        if (body) body.cursor().iterate(child => {
          if (functionTypes.has(child.name) || child.name === 'ClassDefinition' || child.name === 'ClassDeclaration') return false;
          if (child.name === 'ReturnStatement' && returns.length < 3) {
            returns.push(excerpt(child.node.firstChild?.nextSibling) || 'без значения');
          } else if (['CallExpression', 'IfStatement', 'ForStatement', 'WhileStatement'].includes(child.name) && actual.length < 3) {
            const item = excerpt(child.name === 'CallExpression' ? child.node.firstChild : child.node, 65);
            if (item && !actual.includes(item)) actual.push(item);
          }
          if (actual.length >= 3 && returns.length >= 3) return false;
        });
        if (!body && declared.name === 'ArrowFunction') {
          const expression = declared.getChild('Arrow')?.nextSibling;
          if (expression) returns.push(excerpt(expression));
        }
        actions = actual.length ? 'В теле встречаются: ' + actual.join(' · ') + '.' : '';
        result = returns.length ? 'Возвращает: ' + returns.join(' / ') + '.'
          : 'Явного возврата в этой функции нет.';
        summary = immediatelyCalled
          ? 'Функция вызывается сразу. Её результат записывается в ' + (symbol || 'переменную') + '.'
          : 'Объявляет функцию' + (symbol ? ' ' + symbol : '') + '.';
        summary += ' Параметры: ' + (inputs || 'нет') + '.';
      } else if (kind === 'condition' || kind === 'entry') {
        const test = node.getChild('ParenthesizedExpression') ?? node.firstChild?.nextSibling;
        if (test) summary = 'Проверяет «' + excerpt(test) + '». ' + concept[kind][1];
      } else if (kind === 'loop') {
        const header = node.getChild('ForSpec') ?? node.getChild('ParenthesizedExpression');
        const body = node.getChild('Body') ?? node.getChild('Block');
        const end = body?.from ?? Math.min(node.to, node.from + 80);
        summary = 'Начало цикла: «' + (excerpt(header) || code.slice(node.from, Math.min(end, node.from + 80)).trim()) + '». ' + concept.loop[1];
      } else if (kind === 'result') {
        result = 'Передаёт вызывающему коду: ' + (excerpt(node.firstChild?.nextSibling) || 'пустой результат') + '.';
      } else if (kind === 'call') {
        target = excerpt(node.getChild('ArgList'));
        summary = (symbol ? 'Вызывает ' + symbol + '.' : 'Выполняет вызов.') + (target ? ' Аргументы: ' + target + '.' : '');
      }
      counts.set(kind, (counts.get(kind) || 0) + 1);
      const [label, explanation, question, answers] = concept[kind];
      const returnQuestion = declared && !immediatelyCalled && result.startsWith('Возвращает:');
      const returnExpression = returnQuestion ? result.slice('Возвращает: '.length, -1) : '';
      const moduleQuestion = kind === 'import' && modules.length;
      steps.push({ kind, label, title: label + (symbol ? ' · ' + symbol : ''), line, column, from: node.from, to: node.to,
        explanation, summary, actions, result, name: symbol, printed, modules,
        question: immediatelyCalled ? 'Откуда берётся значение ' + (symbol || 'переменной') + '?' : returnQuestion ? 'Что отдаёт функция ' + (symbol || 'в этом фрагменте') + '?'
          : moduleQuestion ? 'Что подключает этот фрагмент?' : question,
        answers: immediatelyCalled ? ['Из результата вызова функции', 'Из списка импортов', 'Из комментария']
          : returnQuestion ? [returnExpression, 'Все входные параметры', 'Текст заголовка функции']
          : moduleQuestion ? [modules.join(', '), 'Результат функции', 'Условие цикла'] : answers,
        immediatelyCalled });
    } });
    steps.sort((a, b) => Number(Boolean(b.immediatelyCalled && b.line === 0)) - Number(Boolean(a.immediatelyCalled && a.line === 0))
      || priority.indexOf(a.kind) - priority.indexOf(b.kind) || a.from - b.from);
    return { steps, dependencies: Array.from(calls.values()) };
  }

  function buildFile(name, text, range) {
    const included = line => !range || (line >= range.first - 1 && line < range.last);
    const lines = text.split(/\r\n?|\n/);
    const steps = [];
    const palette = window.ЦветаКода;
    const language = palette.language(name, text);
    let dependencies = [];
    if (language === 'json') {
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
    } else if (language) {
      const parsed = syntaxSteps(name, lines.join('\n'), lines, language, included);
      steps.push(...parsed.steps);
      dependencies = parsed.dependencies;
    }
    if (!steps.length) {
      steps.push(range
        ? { title: 'Выделенный код', line: range.first - 1, explanation: 'В выделенных строках нет отдельного шага разбора. Можно расширить выделение до целой конструкции.' }
        : { title: 'Чтение файла', line: 0, explanation: 'Разбор не распознал здесь знакомых конструкций. Вы можете выделить нужные строки в исходном коде.' });
    }
    return { name, lines, steps, language, dependencies };
  }

  function findModule(current, specifier) {
    if (!specifier) return null;
    const python = isPython(current);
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


  function contextLink(context, text) {
    const link = document.createElement('button');
    link.type = 'button';
    link.textContent = text;
    link.onclick = () => {
      if (!project.includes(context.target) && githubProject) {
        Promise.resolve(githubProject.open(context.target.name)).catch(() => {
          status.textContent = window.ЯзыкШколы.t('Связанный файл недоступен для урока.');
        });
        return;
      }
      fileIndex = project.indexOf(context.target);
      stepIndex = context.step ? context.target.steps.indexOf(context.step) : 0;
      render();
      revealLine(context.target.steps[stepIndex].line);
      title.focus();
    };
    return link;
  }

  function showDependencies(file) {
    if (dependencies.dataset.file === file.name && dependencies.source === file) return;
    dependencies.dataset.file = file.name;
    dependencies.source = file;
    const list = dependencies.querySelector('ul');
    list.replaceChildren();
    dependencies.hidden = !file.dependencies?.length;
    for (const { module, printed, line } of file.dependencies || []) {
      const row = document.createElement('li');
      const code = document.createElement('code');
      code.textContent = printed;
      row.append(module + ' · строка ' + (line + 1) + '. Подключение: ', code);
      const target = findModule(file, module);
      if (target) row.append(' ', contextLink({ target }, 'Открыть ' + target.name));
      list.append(row);
    }
  }

  function contextFor(file, step) {
    if (step.kind === 'config' && ['main', 'module'].includes(step.key) && typeof step.value === 'string') {
      const relative = step.value.startsWith('.') ? step.value : './' + step.value;
      return { text: '', target: findModule(file, relative) };
    }
    if (step.kind === 'call' && step.name && !step.name.includes('.')) {
      const declaration = file.steps.find(item => item.kind === 'function' && item.name === step.name);
      if (declaration) return { text: ' В этом файле есть объявление с тем же именем.', target: file, step: declaration };
    }
    return { text: '' };
  }

  function sourceFile(name, text) {
    return { name, lines: text.split(/\r\n?|\n/) };
  }

  const visibleFile = new WeakMap();
  const termCards = new WeakMap();
  const lastSourcePoint = new WeakMap();
  function sourceOffset(reader, node, offset) {
    const row = (node?.nodeType === Node.ELEMENT_NODE ? node : node?.parentElement)?.closest('[data-offset]');
    if (!row || !reader.contains(row)) return;
    const prefix = document.createRange();
    prefix.setStart(row, 0);
    prefix.setEnd(node, offset);
    return Number(row.dataset.offset) + prefix.toString().length;
  }
  function showSource(reader, file, current) {
    if (visibleFile.get(reader) !== file) {
      lastSourcePoint.delete(reader);
      const output = document.createDocumentFragment();
      const palette = window.ЦветаКода;
      const code = file.lines.join('\n');
      file.sourceText = code;
      const card = termCards.get(reader);
      if (card) card.hidden = true;
      const language = palette.language(file.name, code);
      if (palette.pythonFile(language)) file.pythonAnalysis ??= window.РазобратьPython(code);
      const ranges = palette.sourceRanges(file.name, code, language, file.pythonAnalysis).sort((a, b) => a.from - b.from);
      if (language) reader.dataset.раскраска = language;
      else reader.removeAttribute('data-раскраска');
      const status = (card || reader.parentElement).previousElementSibling;
      if (status?.hasAttribute('data-язык-исходника')) {
        status.hidden = Boolean(language) || !code.trim();
        status.textContent = status.hidden ? '' : palette.plainTextStatus;
      }
      let offset = 0;
      let nextRange = 0;
      let active = [];
      const digits = String(file.lines.length).length;
      reader.style.setProperty('--разряды-строк', digits);
      for (const [index, line] of file.lines.entries()) {
        const row = document.createElement('span');
        row.className = 'строка-исходника';
        row.dataset.line = index + 1;
        row.dataset.offset = offset;
        const end = offset + line.length;
        active = active.filter(part => part.to > offset);
        while (nextRange < ranges.length && ranges[nextRange].from < end) active.push(ranges[nextRange++]);
        palette.paint(row, line, active.map(({ from, to, classes }) => ({
          from: Math.max(0, from - offset), to: Math.min(line.length, to - offset), classes,
        })));
        offset = end + 1;
        output.append(row);
      }
      reader.replaceChildren(output);
      visibleFile.set(reader, file);
      reader.parentElement.scrollTo(0, 0);
    }
    reader.querySelector('[aria-current]')?.removeAttribute('aria-current');
    if (current !== undefined) reader.children[current]?.setAttribute('aria-current', 'true');
  }

  function showTerm(reader, event) {
    const selection = document.getSelection();
    if (selection && !selection.isCollapsed) return;
    const file = visibleFile.get(reader);
    const row = event.target.closest('[data-offset]');
    if (!file || !row || !reader.contains(row)) return;
    const position = document.caretPositionFromPoint?.(event.clientX, event.clientY);
    const range = position ? undefined : document.caretRangeFromPoint?.(event.clientX, event.clientY);
    const node = position?.offsetNode ?? range?.startContainer;
    const offset = position?.offset ?? range?.startOffset;
    if (!node || !row.contains(node)) return;
    let index = sourceOffset(reader, node, offset);
    if (index === undefined) return;
    lastSourcePoint.set(reader, index);
    if (node.nodeType === Node.TEXT_NODE && offset > 0) {
      const previous = document.createRange();
      previous.setStart(node, offset - 1);
      previous.setEnd(node, offset);
      const rect = previous.getBoundingClientRect();
      if (event.clientX >= rect.left && event.clientX < rect.right
          && event.clientY >= rect.top && event.clientY < rect.bottom) index--;
    }
    const keyboard = window.КлавиатураPython;
    const sign = keyboard?.tokenAt(file.sourceText, index, file.pythonAnalysis);
    const entry = sign && keyboard.find(sign);
    const term = !entry && window.ЦветаКода.termAt(file.sourceText, index, file.pythonAnalysis);
    if (!entry && !term) return;

    let card = termCards.get(reader);
    if (!card) {
      card = document.createElement('div');
      card.className = 'панель карточка-проверки-python';
      reader.parentElement.before(card);
      termCards.set(reader, card);
    }
    if (entry) keyboard.showCard(card, entry, () => { card.hidden = true; }, sign);
    else window.КарточкаТермина(term.text, window.СловарьДляКода(term.text), card, window.ПроизнестиСловоКода, {
      role: term.role,
      озвучить: true,
      закрыть: () => { card.hidden = true; },
    });
    card.hidden = false;
    card.scrollIntoView({ block: 'nearest' });
  }

  function watchSelection(reader, change) {
    reader.addEventListener('click', event => showTerm(reader, event));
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
      if (file) {
        const from = sourceOffset(reader, range.startContainer, range.startOffset);
        const to = sourceOffset(reader, range.endContainer, range.endOffset);
        const exact = from === undefined || to === undefined ? range.toString() : file.sourceText.slice(from, to);
        const column = from === undefined ? undefined : from - Number(start.dataset.offset) + 1;
        set({ first, last, text: file.lines.slice(first - 1, last).join('\n'), exact, column });
      }
    });
    return { get: () => selected, reset() {
      set(undefined);
      const card = termCards.get(reader);
      if (card) card.hidden = true;
    } };
  }

  window.ПросмотрКода = {
    show: (reader, name, text) => showSource(reader, sourceFile(name, text)),
    watchSelection,
    canStudy: bytes => bytes <= maxFile,
    study(detail) {
      const show = () => panel.dispatchEvent(new CustomEvent('raaiprosystem:study-file', { detail }));
      if (document.getElementById('обучение').hidden) {
        window.addEventListener('hashchange', show, { once: true });
        location.hash = 'обучение';
      } else {
        show();
      }
    },
  };

  const sourceName = panel.querySelector('[data-lesson-filename]');
  const codePanel = source.closest('.код-урока');
  const keyboard = window.КлавиатураPython;
  const practice = codePanel.querySelector('[data-python-practice]');
  const practiceCode = practice.querySelector('[data-practice-code]');
  const practiceColors = practice.querySelector('[data-practice-colors]');
  const practiceTitle = practice.querySelector('[data-practice-title]');
  const practiceBack = practice.querySelector('[data-practice-back]');
  const sourceViewport = source.parentElement;
  const sourceActions = codePanel.querySelector('.действия-файла');
  const drafts = new WeakMap();
  let practiceFile;
  let practiceEditor;
  let checkPractice;
  let practiceTimer;
  function labelPractice() {
    practiceTitle.textContent = keyboard.local(keyboard.labels.practice);
    practiceBack.textContent = keyboard.local(keyboard.labels.back);
    practiceCode.setAttribute('aria-label', keyboard.local(keyboard.labels.source));
  }
  labelPractice();
  document.addEventListener('raai:locale', labelPractice);
  function closePractice() {
    if (!practiceFile) return;
    clearTimeout(practiceTimer);
    drafts.set(practiceFile, {
      text: practiceCode.value, from: practiceCode.selectionStart, to: practiceCode.selectionEnd,
    });
    practiceFile = undefined;
    practice.hidden = true;
    sourceViewport.hidden = sourceActions.hidden = false;
  }
  practiceBack.onclick = () => { closePractice(); sourceViewport.focus(); };
  practiceCode.addEventListener('input', () => {
    clearTimeout(practiceTimer);
    if (practiceFile) practiceTimer = setTimeout(() => checkPractice?.(), 100);
  });
  const practiceKeyboard = keyboard.mount(practice, key => {
    const file = visibleFile.get(source);
    if (!file?.pythonAnalysis) return;
    if (!practiceFile) {
      const selection = document.getSelection();
      const range = selection?.rangeCount ? selection.getRangeAt(0) : undefined;
      const point = lastSourcePoint.get(source) ?? file.sourceText.length;
      const draft = drafts.get(file) || {
        text: file.sourceText,
        from: sourceOffset(source, range?.startContainer, range?.startOffset) ?? point,
        to: sourceOffset(source, range?.endContainer, range?.endOffset) ?? point,
      };
      practiceFile = file;
      practiceCode.value = draft.text;
      practiceCode.setSelectionRange(draft.from, draft.to);
      practiceCode.dataset.формат = 'python';
      practiceCode.dataset.файл = file.name;
      practice.hidden = false;
      sourceViewport.hidden = sourceActions.hidden = true;
      const termCard = termCards.get(source);
      if (termCard) termCard.hidden = true;
      if (!checkPractice) {
        practiceEditor = window.РедакторPython.mount(practiceCode, practiceColors, window.записи || (() => []));
        checkPractice = window.УстановитьПроверкуPython({
          field: practiceCode, overlay: practiceColors, panel: practice,
          dictionary: window.СловарьДляКода, speak: window.ПроизнестиСловоКода,
          sync() {}, editor: practiceEditor,
        });
      }
      checkPractice();
    }
    keyboard.insert(practiceCode, practiceEditor, key);
  });
  const lessonRun = window.ЗапускPython?.mount(practiceKeyboard, () => {
    const file = visibleFile.get(source);
    if (!file?.pythonAnalysis) return null;
    const code = practiceFile === file ? practiceCode.value : file.sourceText;
    return {id: file, code};
  });
  const expand = panel.querySelector('[data-lesson-expand]');
  const expandedCode = document.createElement('dialog');
  expandedCode.className = 'полный-код-урока';
  document.body.append(expandedCode);
  const applyExpandedLabel = open => {
    const label = window.ЯзыкШколы.t(open ? 'Свернуть код урока' : 'Развернуть код урока');
    expand.setAttribute('aria-pressed', String(open));
    expand.setAttribute('aria-label', label);
    expand.title = label;
  };
  function moveCode(destination) {
    const viewport = source.parentElement;
    const { scrollTop, scrollLeft } = viewport;
    destination.prepend(codePanel);
    viewport.scrollTo(scrollLeft, scrollTop);
  }
  expand.addEventListener('click', () => {
    if (expandedCode.open) {
      expandedCode.close();
      return;
    }
    expandedCode.showModal();
    moveCode(expandedCode);
    applyExpandedLabel(true);
    expand.focus();
  });
  expandedCode.addEventListener('close', () => {
    moveCode(workspace);
    applyExpandedLabel(false);
    if (!document.getElementById('обучение').hidden) expand.focus({ preventScroll: true });
  });
  applyExpandedLabel(false);
  document.addEventListener('raai:locale', () => applyExpandedLabel(expandedCode.open));
  const editSelection = panel.querySelector('[data-lesson-edit-selection]');
  const studySelection = panel.querySelector('[data-lesson-focus-selection]');
  const studyWhole = panel.querySelector('[data-lesson-show-all]');
  const selectedLines = watchSelection(source, selected => {
    editSelection.hidden = studySelection.hidden = !selected;
    document.dispatchEvent(new Event('raai:lesson-context'));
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
        const { openLessonCopy, goToEditor } = await import('./пространства.js');
        await openLessonCopy(file.name, file.lines.join('\n'), fragment);
        goToEditor();
      }
      if (expandedCode.open) expandedCode.close();
    } catch {
      status.textContent = window.ЯзыкШколы.t('Не удалось прочитать или сохранить файлы на этом устройстве.');
    }
  }
  editSelection.onclick = () => {
    const range = selectedLines.get();
    if (range) void editSource(range);
  };

  function showDiagnostics(file) {
    diagnosticsItems.replaceChildren();
    const code = file.lines.join('\n');
    diagnosticsPanel.hidden = !isPython(file);
    if (diagnosticsPanel.hidden) return;
    const analysis = file.pythonAnalysis ??= window.РазобратьPython(code);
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
    if (practiceFile !== file) closePractice();
    showSource(source, file, step.line);
    practiceKeyboard.hidden = !file.pythonAnalysis;
    lessonRun?.refresh();
    showDiagnostics(file);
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
    const excerpt = document.createElement('code');
    excerpt.setAttribute('data-оригинал', '');
    excerpt.textContent = step.printed || '';
    excerpt.style.overflowWrap = 'anywhere';
    const location = step.column ? 'Строка ' + (step.line + 1) + ', позиция ' + step.column + '. ' : '';
    const intro = file.lines.length <= 2 && file.lines.some(line => line.length > 600)
      ? 'Код собран в длинные строки. Шаги ниже идут по отдельным конструкциям внутри них. ' : '';
    const description = [step.summary || step.explanation, step.actions, step.result].filter(Boolean).join(' ');
    explanation.replaceChildren(stepIndex === 0 ? intro : '', location, excerpt, ' ', description, details, context.text);
    if (context.target) explanation.append(' ', contextLink(context, context.step
      ? 'К объявлению · строка ' + (context.step.line + 1) : 'Открыть ' + context.target.name));
    showDependencies(file);
    question.textContent = step.question || '';
    choices.replaceChildren();
    feedback.textContent = '';
    for (let i = 0; i < (step.answers?.length || 0); i++) {
      const answerIndex = (i + stepIndex + 1) % step.answers.length;
      const button = document.createElement('button');
      button.type = 'button';
      button.textContent = step.answers[answerIndex];
      button.onclick = () => {
        const reason = step.immediatelyCalled ? step.summary : step.result || step.summary || step.explanation;
        feedback.textContent = answerIndex === 0
          ? 'Верно. ' + reason
          : '«' + step.answers[answerIndex] + '» здесь не подходит. ' + reason + ' Попробуйте ещё раз.';
      };
      choices.append(button);
    }
    previous.disabled = fileIndex === 0 && stepIndex === 0;
    const last = fileIndex === project.length - 1 && stepIndex === file.steps.length - 1;
    next.hidden = last;
    finish.hidden = !last;
    completion.hidden = true;
    document.dispatchEvent(new Event('raai:lesson-context'));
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
      if (/\.zip$/i.test(file.name)) {
        try {
          const { unpack } = await import('./zip.js');
          await unpack(file, (name, size, read) => add(name, size, async () => utf8.decode(await read())), skip, canLoad);
        }
        catch (error) { skip(file.name, error.message || 'не удалось прочитать ZIP'); }
      } else {
        await add(file.name, file.size, async () => utf8.decode(await file.arrayBuffer()));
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
  panel.querySelector('[data-upload]').onclick = () => document.getElementById('кнопка-файла-редактора').click();
  function openExample() {
    const example = [
      { name: 'пример/main.py', content: 'from limits import лимит\n\n\ndef проверить_бюджет(расход):\n    if расход > лимит:\n        return False\n    return True\n\n\nпроверить_бюджет(150)' },
      { name: 'пример/limits.py', content: 'лимит = 100' },
    ];
    void load(example.map(({name, content}) => new File([content], name)));
  }
  panel.addEventListener('raaiprosystem:study-file', event => {
    const { name, contents, session, catalog, open, fragment, openEditor } = event.detail;
    ++loadId;
    if (githubProject?.session !== session) project = [];
    githubProject = { session, catalog: catalog.map(entry => ({ name: entry.path })), open };
    fileIndex = project.findIndex(file => file.name === name);
    if (fileIndex < 0) {
      fileIndex = project.length;
      project.push({ ...buildFile(name, contents), input: contents });
      files.replaceChildren(...project.map((file, index) => new Option(file.name, number(index))));
    }
    if (project[fileIndex].input !== contents) project[fileIndex] = buildFile(name, contents);
    const file = project[fileIndex];
    file.input = contents;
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
  finish.onclick = () => {
    completion.hidden = false;
    completion.focus();
    finish.hidden = true;
  };
})();
