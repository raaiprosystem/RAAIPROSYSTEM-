(() => {
  const keyword = /^[\p{ID_Start}_][\p{ID_Continue}]*$/u;
  const builtins = new Set(('False None True and as assert async await break class continue def del elif else except finally for from global if import in is lambda nonlocal not or pass raise return try while with yield abs all any ascii bin bool breakpoint bytearray bytes callable chr classmethod compile complex delattr dict dir divmod enumerate eval exec filter float format frozenset getattr globals hasattr hash help hex id input int isinstance issubclass iter len list locals map max memoryview min next object oct open ord pow print property range repr reversed round set setattr slice sorted staticmethod str super tuple type vars zip __import__').split(' '));
  const alternatives = {
    def: ['определить', 'функция', 'define'],
    if: ['если'], elif: ['иначе_если'], else: ['иначе'], return: ['вернуть', 'возврат', 'возвратить'],
    for: ['для'], while: ['пока'], import: ['импорт', 'импортировать'], from: ['из'],
    class: ['класс'], True: ['истина', 'true'], False: ['ложь', 'false'], None: ['ничего', 'null'],
    print: ['печать', 'вывести'],
  };
  const equivalent = new Map(Object.entries(alternatives).flatMap(([word, names]) => names.map(name => [name, word])));
  const nearWords = ['def', 'if', 'elif', 'else', 'return', 'for', 'while', 'import', 'from', 'class', 'print', 'True', 'False', 'None', 'raise', 'pass', 'break', 'continue'];

  function oneEdit(a, b) {
    if (a === b) return false;
    const one = Array.from(a);
    const two = Array.from(b);
    if (Math.abs(one.length - two.length) > 1) return false;
    let i = 0;
    while (i < one.length && one[i] === two[i]) i++;
    if (one.length !== two.length) {
      const [shorter, longer] = one.length < two.length ? [one, two] : [two, one];
      return shorter.slice(i).join('') === longer.slice(i + 1).join('');
    }
    return one.slice(i + 1).join('') === two.slice(i + 1).join('')
      || one[i] === two[i + 1] && one[i + 1] === two[i] && one.slice(i + 2).join('') === two.slice(i + 2).join('');
  }

  function grammarErrors(tree) {
    const errors = [];
    tree.iterate({ enter(node) {
      if (node.type.isError) errors.push({ from: node.from, to: node.to });
    } });
    return errors;
  }

  function correctionFor(code, parser, errors, start, end, words) {
    const line = code.slice(start, end);
    const body = line.split('#')[0].trimEnd();
    const corrections = [];
    const previous = code.slice(0, Math.max(0, start - 1)).split('\n').reverse()
      .find(row => row.trim() && !row.trimStart().startsWith('#'));
    const block = /^([ ]*)(?:async\s+)?(?:def|class|if|elif|else|for|while|try|except|finally|with|match|case)\b[^#]*:\s*(?:#.*)?$/u.exec(previous || '');
    const leading = /^[ ]*/u.exec(line)[0];
    if (start && block && /^\S/u.test(line.slice(leading.length)) && leading.length <= block[1].length) {
      corrections.push({ from: start, to: start + leading.length, value: block[1] + '    ', kind: 'indent' });
    }
    if (/^\s*(?:async\s+)?(?:def|class|if|elif|else|for|while|try|except|finally|with|match|case)\b/u.test(body) && !body.endsWith(':')) {
      corrections.push({ from: start + body.length, to: start + body.length, value: ':' });
    }
    const annotation = /^\s*(?:async\s+)?def\s+[\p{ID_Continue}]+\s*\(([^)]*)\)/u.exec(body);
    if (annotation) {
      const parameters = annotation[1];
      const missing = /(?:^|,)\s*([\p{ID_Start}_][\p{ID_Continue}]*)\s+(?=[\p{ID_Start}_][\p{ID_Continue}]*\s*(?:,|$))/u.exec(parameters);
      if (missing) {
        const offset = start + body.indexOf('(') + 1 + missing.index + missing[0].indexOf(missing[1]) + missing[1].length;
        corrections.push({ from: offset, to: offset, value: ':' });
      }
    }
    const first = words.find(word => word.from >= start && word.to <= end);
    if (first) {
      const matches = equivalent.has(first.text) ? [equivalent.get(first.text)] : nearWords.filter(name => oneEdit(first.text, name));
      for (const value of matches) corrections.push({ from: first.from, to: first.to, value });
    }
    const originalLocal = errors.filter(error => error.from >= start && error.from <= end).length;
    const confirmed = corrections.filter(edit => {
      const changed = code.slice(0, edit.from) + edit.value + code.slice(edit.to);
      const next = grammarErrors(parser.parse(changed));
      const newEnd = end + edit.value.length - (edit.to - edit.from);
      return next.length < errors.length && next.filter(error => error.from >= start && error.from <= newEnd).length < originalLocal;
    });
    return confirmed.length === 1 ? confirmed[0] : null;
  }

  const operatorNodes = new Set(['AssignOp', 'UpdateOp', 'ArithOp', 'BitOp', 'CompareOp', 'LogicOp', '@', '*', '**']);

  function analyze(code, parser, check = true) {
    const tree = parser.parse(code);
    const errors = check ? grammarErrors(tree) : [];
    const words = [];
    const syntax = [];
    const hidden = [];
    const declarations = new Set();
    const functions = new Set();
    tree.iterate({ enter(ref) {
      const node = ref.node;
      if (['String', 'FormatString', 'Comment'].includes(ref.name)) {
        hidden.push({ from: ref.from, to: ref.to, format: ref.name === 'FormatString' });
        if (ref.name !== 'FormatString') return false;
      }
      const operator = operatorNodes.has(ref.name);
      if (operator || ref.name === 'match' || ref.name === 'case') {
        syntax.push({ from: ref.from, to: ref.to, text: code.slice(ref.from, ref.to), operator, syntax: true });
        return false;
      }
      if (ref.name !== 'VariableName' && ref.name !== 'PropertyName') return;
      const text = code.slice(ref.from, ref.to);
      const parent = node.parent;
      const previous = code.slice(parent?.from ?? ref.from, ref.from);
      const structural = parent?.name || '';
      const imported = structural === 'ImportStatement' && !/\bas\s*$/u.test(previous);
      const declared = structural === 'ImportStatement'
        || ['FunctionDefinition', 'ClassDefinition', 'ParamList', 'LambdaExpression'].includes(structural) && !/[=:]/u.test(previous.split(',').at(-1))
        || ['AssignStatement', 'NamedExpression'].includes(structural) && /^\s*[\p{ID_Start}_][\p{ID_Continue}]*(?:\s*:[^=]+)?\s*(?::=|=(?!=))/u.test(code.slice(ref.from, parent.to)) && !previous.includes('=')
        || structural === 'ForStatement' && /^\s*(?:async\s+)?for(?:\s+[\p{ID_Continue}_]+,)*\s*$/u.test(previous);
      const definition = structural === 'FunctionDefinition' && /^\s*(?:async\s+)?def\s*$/u.test(previous);
      const callee = structural === 'CallExpression' && parent.firstChild?.from === ref.from
        || structural === 'MemberExpression' && ref.name === 'PropertyName' && parent.parent?.name === 'CallExpression' && parent.parent.firstChild?.from === parent.from;
      if (declared) declarations.add(text.normalize('NFKC'));
      if (definition) functions.add(text.normalize('NFKC'));
      words.push({ from: ref.from, to: ref.to, text, imported, declared, functionName: definition || callee, property: ref.name === 'PropertyName', fixed: builtins.has(text) });
    } });
    const ranges = new Map(words.map(word => [word.from, word]));
    const derived = [];
    let ignore = 0;
    let nextSyntax = 0;
    for (const match of code.matchAll(/[\p{ID_Start}_][\p{ID_Continue}]*/gu)) {
      while (hidden[ignore]?.to <= match.index) ignore++;
      while (syntax[nextSyntax]?.to <= match.index) nextSyntax++;
      if (syntax[nextSyntax]?.from <= match.index) continue;
      const parsed = ranges.get(match.index);
      const inside = hidden[ignore]?.from <= match.index && hidden[ignore]?.to > match.index;
      if (parsed) derived.push(parsed);
      else if (!inside && builtins.has(match[0])) derived.push({
        from: match.index, to: match.index + match[0].length, text: match[0], fixed: true,
      });
    }
    for (const word of derived) if (!word.property && functions.has(word.text.normalize('NFKC'))) word.functionName = true;
    for (const token of syntax) derived.push(token);
    derived.sort((left, right) => left.from - right.from);
    const diagnostics = [];
    if (!check) return { words: derived, diagnostics, declarations };
    const diagnosedLines = new Set();
    for (const error of errors) {
      const start = error.from === 0 ? 0 : code.lastIndexOf('\n', error.from - 1) + 1;
      const delimiter = code.indexOf('\n', error.from);
      const end = delimiter === -1 ? code.length : delimiter;
      if (diagnosedLines.has(start)) continue;
      diagnosedLines.add(start);
      const fix = diagnosedLines.size <= 12 ? correctionFor(code, parser, errors, start, end, words) : null;
      const at = fix?.from ?? error.from;
      const word = derived.find(item => item.from <= at && at < item.to);
      const from = word?.from ?? (at === end && at > start ? at - 1 : at);
      const to = word?.to ?? Math.max(from + 1, error.to, fix?.to || 0);
      const message = fix?.kind === 'indent'
        ? 'После строки с двоеточием начинается блок. Перед первой командой должно быть пробелов: ' + fix.value.length + ' (на четыре больше, чем перед заголовком).'
        : fix ? (fix.from === fix.to ? 'Пропущен знак «' + fix.value + '».' : 'Здесь ожидается «' + fix.value + '».')
          : 'Проверьте выражение, закрывающий знак и отступ. Команды одного блока выравниваются, а вложенный блок обычно сдвигается на четыре пробела.';
      diagnostics.push({ from, to: Math.min(code.length, to), word: word?.text || '', fix, message });
      if (diagnostics.length >= 30) break;
    }
    if (!errors.length && declarations.size < 350) {
      for (const word of words) {
        if (word.fixed || word.declared || word.imported || word.property || declarations.has(word.text.normalize('NFKC'))) continue;
        const lineStart = code.lastIndexOf('\n', word.from - 1) + 1;
        if (/^\s*(?:from|import)\b/u.test(code.slice(lineStart, word.from))) continue;
        const call = /^\s*\(/u.test(code.slice(word.to));
        const pool = [...declarations, ...(call ? ['print', 'input', 'range', 'len', 'list', 'dict', 'str', 'int'] : [])];
        const explicit = call && equivalent.get(word.text) === 'print' ? 'print' : '';
        const similar = explicit ? [explicit] : [...new Set(pool)].filter(name => word.text.length >= 3 && oneEdit(word.text, name));
        if (similar.length !== 1) continue;
        diagnostics.push({
          from: word.from, to: word.to, word: word.text, hint: true,
          message: 'Возможная опечатка. В этом коде подходит похожее имя «' + similar[0] + '».',
          fix: { from: word.from, to: word.to, value: similar[0] },
        });
        if (diagnostics.length >= 30) break;
      }
    }
    let line = 1;
    let newline = code.indexOf('\n');
    diagnostics.sort((left, right) => left.from - right.from);
    for (const item of diagnostics) {
      while (newline !== -1 && newline < item.from) {
        line++;
        newline = code.indexOf('\n', newline + 1);
      }
      item.line = line;
    }
    return { words: derived, diagnostics, declarations };
  }


  function pythonColor(word, declarations) {
    if (word.syntax) return 'py';
    if (word.imported) return 'цвет-кода-import';
    if (word.fixed && !declarations.has(word.text.normalize('NFKC'))) return 'py';
    if (word.functionName) return 'цвет-кода-function';
    if (!word.property || declarations.has(word.text.normalize('NFKC'))) return 'own';
    return '';
  }

  function analyzeSource(code) {
    const parser = window.RaaiPython?.parser;
    return parser && code.length <= 100000 ? analyze(code, parser) : null;
  }

  function paintPython(code, target) {
    const parser = window.RaaiPython?.parser;
    if (!parser || code.length > 100000) {
      target.textContent = code;
      return;
    }
    const { words, declarations } = analyze(code, parser, false);
    const fragment = document.createDocumentFragment();
    let offset = 0;
    for (const word of words) {
      fragment.append(code.slice(offset, word.from));
      offset = word.to;
      const color = pythonColor(word, declarations);
      if (!color) { fragment.append(word.text); continue; }
      const span = document.createElement('span');
      span.className = color;
      span.textContent = word.text;
      fragment.append(span);
    }
    fragment.append(code.slice(offset));
    target.replaceChildren(fragment);
  }

  function mount({ field, overlay, panel, dictionary, speak, sync, editor }) {
    if (!window.RaaiPython?.parser) return;
    const list = panel.querySelector('[data-python-errors]');
    const summary = panel.querySelector('[data-python-status]');
    const card = panel.querySelector('[data-python-word]');
    const visual = panel.querySelector('.слои-исходника');
    const parser = window.RaaiPython.parser;
    let version = null;
    let snapshot = { words: [], diagnostics: [], declarations: new Set() };
    function button(text, fn) {
      const item = document.createElement('button');
      item.type = 'button';
      item.textContent = text;
      item.onclick = fn;
      return item;
    }
    function open(word, diagnostic, moveFocus = false) {
      const code = field.value;
      card.hidden = false;
      card.replaceChildren();
      const close = button('Закрыть', () => { card.hidden = true; if (editor) editor.focus(); else field.focus(); });
      if (diagnostic) {
        const message = document.createElement('p');
        const heading = document.createElement('h3');
        heading.textContent = 'Строка ' + diagnostic.line;
        message.textContent = diagnostic.message;
        card.removeAttribute('data-карточка-термина');
        card.append(heading, close, message);
        if (diagnostic.fix) {
          const { from, to, value } = diagnostic.fix;
          card.append(button(diagnostic.fix.kind === 'indent' ? 'Исправить отступ' : 'Исправить · ' + value, () => {
            if (field.value !== code) return;
            if (editor) { editor.replace(from, to, value); return; }
            field.setRangeText(value, from, to, 'end');
            field.focus();
            field.dispatchEvent(new Event('input', { bubbles: true }));
          }));
        }
      } else {
        const token = snapshot.words.find(item => item.text === word);
        const role = token?.fixed ? 'python' : token?.imported ? 'import' : token?.functionName ? 'function' : token ? 'own' : '';
        window.КарточкаТермина(word, dictionary(word), card, speak, { role, озвучить: true, закрыть: close });
      }
      if (moveFocus) card.scrollIntoView({ block: 'nearest' });
    }
    function draw(code) {
      const { words, diagnostics, declarations } = snapshot;
      const points = new Set([0, code.length]);
      for (const item of [...words, ...diagnostics]) { points.add(item.from); points.add(item.to); }
      const positions = [...points].sort((a, b) => a - b);
      let wordIndex = 0;
      let errorIndex = 0;
      const errors = diagnostics.slice().sort((a, b) => a.from - b.from);
      const fragment = document.createDocumentFragment();
      const decorations = [];
      for (let i = 0; i + 1 < positions.length; i++) {
        const from = positions[i], to = positions[i + 1];
        while (wordIndex < words.length && words[wordIndex].to <= from) wordIndex++;
        while (errorIndex < errors.length && errors[errorIndex].to <= from) errorIndex++;
        const word = words[wordIndex]?.from <= from ? words[wordIndex] : null;
        const error = errors[errorIndex]?.from <= from ? errors[errorIndex] : null;
        const classes = [];
        const color = word && pythonColor(word, declarations);
        if (color) classes.push(color);
        if (error) classes.push(error.hint ? 'python-опечатка' : 'python-ошибка');
        if (editor) {
          if (classes.length) decorations.push({ from, to, classes: classes.join(' ') });
          continue;
        }
        const part = code.slice(from, to);
        if (!classes.length) { fragment.append(part); continue; }
        const span = document.createElement('span');
        span.className = classes.join(' ');
        span.textContent = part;
        fragment.append(span);
      }
      if (editor) editor.colors(decorations);
      else overlay.replaceChildren(fragment, '\n');
    }
    let lastFormat;
    let lastFile;
    function refresh() {
      editor?.sync();
      const code = field.value;
      const format = field.dataset.формат || 'python';
      const file = field.dataset.файл;
      if (version === code && lastFormat === format && lastFile === file) { sync(); return; }
      lastFormat = format;
      lastFile = file;
      version = code;
      card.hidden = true;
      if (format !== 'python' || code.length > 100000) {
        snapshot = { words: [], diagnostics: [], declarations: new Set() };
        const colors = format === 'текст'
          ? window.ПросмотрКода?.colors(file, code.replace(/\r\n?/g, '\n')) || []
          : [];
        if (editor) editor.colors(colors);
        else {
          const normalized = code.replace(/\r\n?/g, '\n');
          overlay.replaceChildren();
          let offset = 0;
          for (const { from, to, classes } of colors) {
            overlay.append(normalized.slice(offset, from));
            const part = document.createElement('span');
            part.className = classes;
            part.textContent = normalized.slice(from, to);
            overlay.append(part);
            offset = to;
          }
          overlay.append(normalized.slice(offset) + '\n');
        }
        summary.textContent = format === 'python'
          ? 'Интерактивная проверка доступна для кода до 100 000 символов.'
          : format === 'текст' ? 'Проверка синтаксиса доступна для файлов Python.' : '';
        list.replaceChildren();
        sync();
        return;
      }
      snapshot = analyzeSource(code);
      draw(code);
      const { diagnostics } = snapshot;
      const count = diagnostics.filter(item => !item.hint).length;
      summary.textContent = count ? 'Синтаксис · ошибки: ' + count : diagnostics.length ? 'Возможные опечатки: ' + diagnostics.length : 'Синтаксис · ошибок не найдено';
      list.replaceChildren(...diagnostics.map(item => {
        const { line } = item;
        return button('Строка ' + line + (item.word ? ' · ' + item.word : ''), () => {
          if (editor) editor.focus(item.from);
          open(item.word, item, !editor);
        });
      }));
      sync();
    }
    function inspect(index, moveFocus) {
      const error = snapshot.diagnostics.find(item => item.from <= index && index < item.to)
        || snapshot.diagnostics.find(item => item.to === index);
      const word = snapshot.words.find(item => !item.operator && item.from <= index && index < item.to)
        || snapshot.words.find(item => !item.operator && item.to === index);
      if (error || word) open(error?.word || word?.text, error, moveFocus);
    }
    if (editor) { editor.inspect(inspect); return refresh; }
    visual.addEventListener('click', event => {
      if (event.target !== field || field.selectionStart !== field.selectionEnd) return;
      if (snapshot.diagnostics.length || snapshot.words.length) inspect(field.selectionStart, false);
    });
    field.addEventListener('keydown', event => {
      if (event.altKey && event.key === 'Enter') { event.preventDefault(); inspect(field.selectionStart, true); }
    });
    return refresh;
  }

  window.ПодсветитьPython = paintPython;
  window.РазобратьPython = analyzeSource;
  window.ЦветаСтрокPython = function(code, snapshot) {
    const parser = window.RaaiPython?.parser;
    if (!parser) return null;
    const { words, declarations } = snapshot || analyze(code, parser, false);
    const rows = new Map();
    let line = 0;
    let start = 0;
    let end = code.indexOf('\n');
    for (const word of words) {
      while (end !== -1 && word.from > end) {
        start = end + 1;
        end = code.indexOf('\n', start);
        line++;
      }
      const color = pythonColor(word, declarations);
      if (!color) continue;
      if (!rows.has(line)) rows.set(line, []);
      rows.get(line).push({ from: word.from - start, to: word.to - start, color });
    }
    return rows;
  };
  window.УстановитьПроверкуPython = mount;
})();
