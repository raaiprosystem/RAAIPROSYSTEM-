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

  const operatorNodes = new Set(['AssignOp', 'UpdateOp', 'ArithOp', 'BitOp', 'CompareOp', 'LogicOp', 'and', 'or', 'not', '@', '*', '**']);

  const literalNodes = new Set(['String', 'Number', 'Boolean', 'None', 'Ellipsis']);
  const punctuationNodes = new Set(['(', ')', '[', ']', '{', '}', ':', ',', '.', ';', 'At', '->']);

  const bindingScopes = new Set(['FunctionDefinition', 'ClassDefinition', 'LambdaExpression']);

  function bindPythonName(scope, name, from, type) {
    const key = name.normalize('NFKC');
    if (!scope.bindings.has(key)) scope.bindings.set(key, []);
    scope.bindings.get(key).push({ from, type });
  }

  function registerPythonImports(node, scope, code) {
    const keyword = node.getChild('import');
    if (!keyword) return;
    const type = node.getChild('from') ? 'import' : 'module';
    let boundName = null;
    let alias = false;
    const finish = () => {
      if (boundName) {
        bindPythonName(scope, code.slice(boundName.from, boundName.to), boundName.from, type);
      }
      boundName = null;
      alias = false;
    };
    for (let part = keyword.nextSibling; part; part = part.nextSibling) {
      if (part.name === ',') finish();
      else if (part.name === 'as') alias = true;
      else if (part.name === 'VariableName' && (!boundName || alias)) {
        boundName = part;
        alias = false;
      }
    }
    finish();
  }

  function pythonBinding(scope, name, from) {
    const key = name.normalize('NFKC');
    for (let current = scope; current; current = current.parent) {
      const entries = current.bindings.get(key);
      if (!entries) continue;
      for (let index = entries.length - 1; index >= 0; index--) {
        if (entries[index].from <= from) return entries[index].type;
      }
    }
  }

  function moduleReceiver(member, code) {
    let receiver = member.firstChild;
    while (receiver?.name === 'MemberExpression' && receiver.lastChild?.name === 'PropertyName') {
      receiver = receiver.firstChild;
    }
    return receiver?.name === 'VariableName' ? code.slice(receiver.from, receiver.to) : '';
  }

  function analyze(code, parser, check = true) {
    const tree = parser.parse(code);
    const errors = check ? grammarErrors(tree) : [];
    const suggest = check && code.length <= 100000;
    const words = [];
    const syntax = [];
    const hidden = [];
    const declarations = new Set();
    let scope = { bindings: new Map(), parent: null };
    tree.iterate({ enter(ref) {
      const node = ref.node;
      if (bindingScopes.has(ref.name)) {
        scope = {
          bindings: new Map(),
          parent: scope,
        };
      }
      if (ref.name === 'ImportStatement') registerPythonImports(node, scope, code);
      if (ref.name === 'String' || ref.name === 'FormatString' || ref.name === 'Comment') {
        hidden.push({ from: ref.from, to: ref.to, format: ref.name === 'FormatString' });
        syntax.push({ from: ref.from, to: ref.to, text: '', pythonText: true, format: ref.name === 'FormatString', colorOnly: true });
        if (ref.name !== 'Comment') {
          const value = code.slice(ref.from, ref.to);
          const opening = /^[a-z]*("""|'''|"|')/i.exec(value);
          if (opening) {
            const quote = opening[1];
            const start = ref.from + opening[0].length - quote.length;
            syntax.push({ from: start, to: start + quote.length, text: quote, syntax: true, colorOnly: true });
            if (value.length >= opening[0].length + quote.length && value.endsWith(quote)) {
              syntax.push({ from: ref.to - quote.length, to: ref.to, text: quote, syntax: true, colorOnly: true });
            }
          }
        }
        if (ref.name !== 'FormatString') return false;
      }
      const operator = operatorNodes.has(ref.name);
      if (operator || literalNodes.has(ref.name) || punctuationNodes.has(ref.name) || ref.name === 'match' || ref.name === 'case') {
        syntax.push({
          from: ref.from, to: ref.to, text: code.slice(ref.from, ref.to), operator, syntax: true,
          colorOnly: punctuationNodes.has(ref.name) || (literalNodes.has(ref.name) && !builtins.has(code.slice(ref.from, ref.to))),
        });
        return false;
      }
      if (ref.name !== 'VariableName' && ref.name !== 'PropertyName') return;
      const text = code.slice(ref.from, ref.to);
      const parent = node.parent;
      const previous = code.slice(parent?.from ?? ref.from, ref.from);
      const structural = parent?.name || '';
      let container = parent;
      while (container?.name === 'MemberExpression') container = container.parent;
      const imported = container?.name === 'ImportStatement';
      const declared = structural === 'ImportStatement'
        || ['FunctionDefinition', 'ClassDefinition', 'ParamList', 'LambdaExpression'].includes(structural) && !/[=:]/u.test(previous.split(',').at(-1))
        || ['AssignStatement', 'NamedExpression'].includes(structural) && /^\s*[\p{ID_Start}_][\p{ID_Continue}]*(?:\s*:[^=]+)?\s*(?::=|=(?!=))/u.test(code.slice(ref.from, parent.to)) && !previous.includes('=')
        || structural === 'ForStatement' && /^\s*(?:async\s+)?for(?:\s+[\p{ID_Continue}_]+,)*\s*$/u.test(previous);
      const definition = structural === 'FunctionDefinition' && /^\s*(?:async\s+)?def\s*$/u.test(previous);
      const callee = structural === 'CallExpression' && parent.firstChild?.from === ref.from
        || structural === 'MemberExpression' && ref.name === 'PropertyName' && parent.parent?.name === 'CallExpression' && parent.parent.firstChild?.from === parent.from;
      const property = ref.name === 'PropertyName';
      const declarationScope = ['ClassDefinition', 'FunctionDefinition'].includes(structural) && declared ? scope.parent : scope;
      if (declared) {
        declarations.add(text.normalize('NFKC'));
        if (!imported && !property) bindPythonName(declarationScope, text, ref.from, 'local');
      }
      const receiver = property && structural === 'MemberExpression' ? moduleReceiver(parent, code) : '';
      words.push({
        from: ref.from, to: ref.to, text, imported, declared, functionName: definition || callee,
        property, receiver, scope, fixed: !property && builtins.has(text),
      });
    }, leave(ref) {
      if (bindingScopes.has(ref.name)) scope = scope.parent;
    } });
    for (const word of words) {
      if (!word.imported && !word.declared) {
        const binding = word.receiver ? pythonBinding(word.scope, word.receiver, word.from)
          : !word.property && pythonBinding(word.scope, word.text, word.from);
        word.importReference = word.property ? binding === 'module' : binding === 'module' || binding === 'import';
      }
      delete word.scope;
      delete word.receiver;
    }
    const ranges = new Map(words.map(word => [word.from, word]));
    syntax.sort((left, right) => left.from - right.from);
    const derived = [...words, ...syntax];
    let ignore = 0;
    let nextSyntax = 0;
    for (const match of code.matchAll(/[\p{ID_Start}_][\p{ID_Continue}]*/gu)) {
      while (hidden[ignore]?.to <= match.index) ignore++;
      while (syntax[nextSyntax]?.to <= match.index) nextSyntax++;
      if (syntax[nextSyntax]?.from <= match.index || ranges.has(match.index)) continue;
      const inside = hidden[ignore]?.from <= match.index && hidden[ignore]?.to > match.index;
      if (!inside && builtins.has(match[0])) derived.push({
        from: match.index, to: match.index + match[0].length, text: match[0], fixed: true,
      });
    }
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
      const fix = suggest && diagnosedLines.size <= 12 ? correctionFor(code, parser, errors, start, end, words) : null;
      const at = fix?.from ?? error.from;
      const word = derived.find(item => !item.colorOnly && item.from <= at && at < item.to);
      let from = word?.from ?? (at === end && at > start ? at - 1 : at);
      if (from === code.length && from > 0) {
        while (from > 0 && /\s/u.test(code[from - 1])) from--;
        if (from > 0) from--;
      }
      const to = word?.to ?? Math.max(from + 1, error.to, fix?.to || 0);
      const message = fix?.kind === 'indent'
        ? 'После строки с двоеточием начинается блок. Перед первой командой должно быть пробелов: ' + fix.value.length + ' (на четыре больше, чем перед заголовком).'
        : fix ? (fix.from === fix.to ? 'Пропущен знак «' + fix.value + '».' : 'Здесь ожидается «' + fix.value + '».')
          : 'Проверьте выражение, закрывающий знак и отступ. Команды одного блока выравниваются, а вложенный блок обычно сдвигается на четыре пробела.';
      diagnostics.push({ from, to: Math.min(code.length, to), linePosition: error.from, word: word?.text || '', fix, message });
      if (diagnostics.length >= 30) break;
    }
    if (suggest && diagnostics.length < 30 && declarations.size < 350) {
      const guesses = new Map();
      const callable = new Set(['print', 'input', 'range', 'len', 'list', 'dict', 'str', 'int', ...declarations]);
      for (const word of words) {
        if (word.fixed || word.declared || word.imported || word.importReference || word.property || declarations.has(word.text.normalize('NFKC'))) continue;
        const lineStart = code.lastIndexOf('\n', word.from - 1) + 1;
        if (diagnosedLines.has(lineStart) || /^\s*(?:from|import)\b/u.test(code.slice(lineStart, word.from))) continue;
        const call = word.functionName;
        if (word.text.length < 3) continue;
        const key = Number(call) + word.text;
        let similar = guesses.get(key);
        if (!similar) {
          const pool = call ? callable : declarations;
          similar = call && equivalent.get(word.text) === 'print' ? ['print'] : [...pool].filter(name => oneEdit(word.text, name));
          guesses.set(key, similar);
        }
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
    const position = item => item.linePosition ?? item.from;
    diagnostics.sort((left, right) => position(left) - position(right));
    for (const item of diagnostics) {
      while (newline !== -1 && newline < position(item)) {
        line++;
        newline = code.indexOf('\n', newline + 1);
      }
      item.line = line;
    }
    return { words: derived, diagnostics, declarations };
  }


  function pythonColor(word, declarations) {
    if (word.pythonText) return 'python-текст';
    if (word.syntax) return 'py';
    if (word.imported) return 'цвет-кода-import';
    if (word.importReference) return word.functionName ? 'цвет-кода-function' : 'цвет-кода-import';
    if (word.fixed && !declarations.has(word.text.normalize('NFKC'))) return 'py';
    if (word.functionName) return 'цвет-кода-function';
    return 'own';
  }

  function analyzeSource(code) {
    const parser = window.RaaiPython?.parser;
    return parser ? analyze(code, parser) : null;
  }

  function pythonRanges(snapshot) {
    const { words, declarations, diagnostics } = snapshot;
    const parts = [];
    for (const word of words) {
      if (word.from < word.to) parts.push({ from: word.from, to: word.to, classes: pythonColor(word, declarations) });
    }
    for (const item of diagnostics) {
      if (item.from < item.to) parts.push({
        from: item.from, to: item.to, classes: item.hint ? 'python-опечатка' : 'python-ошибка',
      });
    }
    return parts;
  }

  function termAt(code, index, snapshot) {
    if (snapshot) {
      const words = snapshot.words;
      const isTerm = item => !item.colorOnly && !item.operator;
      const token = words.find(item => isTerm(item) && item.from <= index && index < item.to)
        || words.find(item => isTerm(item) && item.to === index);
      if (!token) return;
      const color = pythonColor(token, snapshot.declarations);
      const role = color === 'py' ? 'python' : color === 'цвет-кода-import' ? 'import'
        : color === 'цвет-кода-function' ? 'function' : 'own';
      return { text: token.text, role };
    }
    const start = code.lastIndexOf('\n', index - 1) + 1;
    const end = code.indexOf('\n', index);
    const line = code.slice(start, end < 0 ? code.length : end);
    const word = [...line.matchAll(/[\p{ID_Start}_$][\p{ID_Continue}$]*/gu)].find(
      item => start + item.index <= index && index <= start + item.index + item[0].length
    );
    if (word) return { text: word[0], role: '' };
  }

  function paintRanges(target, code, ranges, tail = '') {
    const fragment = document.createDocumentFragment();
    const boundaries = [];
    for (const { from, to, classes } of ranges) {
      if (from >= to) continue;
      boundaries.push({ at: from, classes, change: 1 }, { at: to, classes, change: -1 });
    }
    boundaries.sort((a, b) => a.at - b.at);
    const active = new Map();
    let offset = 0;
    for (const { at, classes, change } of boundaries) {
      if (at > offset) {
        const text = code.slice(offset, at);
        if (active.size) {
          const span = document.createElement('span');
          span.className = [...active.keys()].join(' ');
          span.textContent = text;
          fragment.append(span);
        } else fragment.append(text);
        offset = at;
      }
      const count = (active.get(classes) || 0) + change;
      if (count) active.set(classes, count);
      else active.delete(classes);
    }
    fragment.append(code.slice(offset), tail);
    target.replaceChildren(fragment);
  }

  function paintPython(code, target) {
    const parser = window.RaaiPython?.parser;
    target.toggleAttribute('data-раскраска', Boolean(parser));
    const ranges = parser ? pythonRanges(analyze(code, parser, false)) : [];
    paintRanges(target, code, ranges);
  }

  function mount({ field, overlay, panel, dictionary, speak, sync, editor }) {
    if (!window.RaaiPython?.parser) return;
    const list = panel.querySelector('[data-python-errors]');
    const summary = panel.querySelector('[data-python-status]');
    const card = panel.querySelector('[data-python-word]');
    const visual = panel.querySelector('.слои-исходника');
    const parser = window.RaaiPython.parser;
    let version = null;
    let sourceAnalysis;
    let snapshot = { words: [], diagnostics: [], declarations: new Set() };
    function button(text, fn) {
      const item = document.createElement('button');
      item.type = 'button';
      item.textContent = text;
      item.onclick = fn;
      return item;
    }
    function open(word, diagnostic, moveFocus = false, role = '') {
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
        window.КарточкаТермина(word, dictionary(word), card, speak, { role, озвучить: true, закрыть: close });
      }
      if (moveFocus) card.scrollIntoView({ block: 'nearest' });
    }
    function draw(code, decorations) {
      if (editor) editor.sync(decorations);
      else paintRanges(overlay, code, decorations, '\n');
    }
    let lastFormat;
    let lastFile;
    function refresh(check = true) {
      const code = field.value;
      const format = field.dataset.формат || 'python';
      const file = field.dataset.файл || (format === 'python' ? 'main.py' : '');
      if (check && version === code && lastFormat === format && lastFile === file) { sync(); return; }
      card.hidden = true;
      const palette = window.ЦветаКода;
      const language = format === 'двоичный' ? '' : format === 'python' ? 'py' : palette.language(file, code);
      const python = palette.pythonFile(language);
      const keyboard = visual.nextElementSibling;
      if (keyboard?.classList.contains('клавиатура-python')) keyboard.hidden = !python;
      if (language) field.parentElement.dataset.раскраска = language;
      else field.parentElement.removeAttribute('data-раскраска');
      const analysis = python ? analyze(code, parser, check) : null;
      sourceAnalysis = analysis;
      const decorations = palette.sourceRanges(file, code, language, analysis);
      draw(code, decorations);
      if (!check) {
        snapshot = analysis || { words: [], diagnostics: [], declarations: new Set() };
        summary.textContent = 'Подсветка доступна. Проверку синтаксиса завершить не удалось.';
        list.replaceChildren();
        sync();
        return;
      }
      lastFormat = format;
      lastFile = file;
      version = code;
      if (!analysis) {
        snapshot = { words: [], diagnostics: [], declarations: new Set() };
        summary.textContent = format !== 'двоичный' && !language && code.trim() ? palette.plainTextStatus : '';
        list.replaceChildren();
        sync();
        return;
      }
      snapshot = analysis;
      const { diagnostics } = snapshot;
      const count = diagnostics.filter(item => !item.hint).length;
      summary.textContent = !code.trim() ? 'Введите или откройте код для проверки.' : count ? 'Синтаксис · ошибки: ' + count : diagnostics.length ? 'Возможные опечатки: ' + diagnostics.length : 'Синтаксис · ошибок не найдено';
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
      const keyboard = window.КлавиатураPython;
      const sign = keyboard?.tokenAt(field.value, index, sourceAnalysis);
      const entry = sign && keyboard.find(sign);
      if (entry) {
        keyboard.showCard(card, entry, () => {
          card.hidden = true;
          if (editor) editor.focus();
          else field.focus();
        }, sign);
        if (moveFocus) card.querySelector('button').focus();
        card.scrollIntoView({ block: 'nearest' });
        return;
      }
      const error = snapshot.diagnostics.find(item => item.from <= index && index < item.to)
        || snapshot.diagnostics.find(item => item.to === index);
      const word = field.dataset.формат === 'двоичный' ? undefined : termAt(field.value, index, sourceAnalysis);
      if (error || word) open(error?.word || word?.text, error, moveFocus, word?.role);
    }
    if (editor) { editor.inspect(inspect); return refresh; }
    visual.addEventListener('click', event => {
      if (event.target !== field || field.selectionStart !== field.selectionEnd) return;
      inspect(field.selectionStart, false);
    });
    field.addEventListener('keydown', event => {
      if (event.altKey && event.key === 'Enter') { event.preventDefault(); inspect(field.selectionStart, true); }
    });
    return refresh;
  }

  window.ПодсветитьPython = paintPython;
  window.РазобратьPython = analyzeSource;
  if (!window.ЦветаКода) return;
  window.ЦветаКода.pythonRanges = (code, snapshot) =>
    pythonRanges(snapshot || analyze(code, window.RaaiPython.parser, code.length <= 100000));
  const palette = window.ЦветаКода;
  palette.sourceRanges = (name, code, language = palette.language(name, code), snapshot) =>
    palette.pythonFile(language) ? palette.pythonRanges(code, snapshot) : palette.ranges(name, code, language);
  palette.plainTextStatus = 'Для этого формата нет подсветки синтаксиса. Файл открыт как обычный текст.';
  palette.paint = paintRanges;
  palette.termAt = termAt;
  window.УстановитьПроверкуPython = mount;
})();
