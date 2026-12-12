'use strict';
(() => {
  const reference = [
    "Сравнения§Comparisons§比较",
    "<§Меньше§Less than§小于§2 < 3",
    ">§Больше§Greater than§大于§3 > 2",
    "<=§Меньше или равно§Less than or equal to§小于或等于§возраст <= 18",
    ">=§Больше или равно§Greater than or equal to§大于或等于§возраст >= 18  # При возрасте 18 условие тоже истинно.",
    "==§Проверить равенство§Test equality§判断是否相等§2 == 2  # True",
    "!=§Проверить, что значения различаются§Test inequality§判断是否不等§2 != 3  # True",
    "is§Проверить, что это один и тот же объект§Test object identity§判断是否为同一个对象§x is None",
    "is not§Проверить, что это разные объекты§Test that objects differ§判断是否为不同对象§x is not None",
    "in§Проверить вхождение или указать источник в цикле§Test membership or specify a loop source§判断成员关系或指定循环来源§2 in [1, 2, 3]",
    "not in§Проверить отсутствие элемента§Test non-membership§判断元素是否不存在§4 not in [1, 2, 3]",
    "",
    "Вычисления§Arithmetic§算术",
    "+§Сложить числа или соединить строки§Add numbers or join strings§数字相加或连接字符串§2 + 3",
    "-§Вычесть число или изменить его знак§Subtract or negate§减法或取负§5 - 2",
    "*§Умножить или распаковать последовательность§Multiply or unpack a sequence§乘法或解包序列§3 * 4",
    "**§Возвести в степень или распаковать именованные аргументы§Raise to a power or unpack keyword arguments§乘方或解包关键字参数§2 ** 3  # 8",
    "/§Выполнить обычное деление§Divide§普通除法§7 / 2  # 3.5",
    "//§Разделить с округлением вниз§Divide and round down§向下取整除法§7 // 2  # 3",
    "%§Найти остаток от деления§Find the remainder§求余数§7 % 2  # 1",
    "@§Умножить матрицы или объявить декоратор§Multiply matrices or mark a decorator§矩阵乘法或标记装饰器§@staticmethod\\ndef demo():\\n    return 1",
    "<<§Сдвинуть биты влево§Shift bits left§按位左移§1 << 2  # 4",
    ">>§Сдвинуть биты вправо§Shift bits right§按位右移§8 >> 1  # 4",
    "&§Побитовое И, для множеств — пересечение§Bitwise AND or set intersection§按位与或集合交集§{1, 2} & {2, 3}",
    "|§Побитовое ИЛИ, для множеств — объединение§Bitwise OR or set union§按位或或集合并集§{1} | {2}",
    "^§Побитовое исключающее ИЛИ§Bitwise exclusive OR§按位异或§5 ^ 3",
    "~§Инвертировать биты целого числа§Invert an integer’s bits§按位取反§~2  # -3",
    "",
    "Присваивание§Assignment§赋值",
    "=§Присвоить значение имени§Assign a value to a name§给名称赋值§x = 5",
    ":=§Присвоить значение внутри выражения§Assign a value inside an expression§在表达式中赋值§if (size := len(items)) > 0:\\n    print(size)",
    "+=§Прибавить и записать результат§Add and assign§加后赋值§x += 2",
    "-=§Вычесть и записать результат§Subtract and assign§减后赋值§x -= 2",
    "*=§Умножить и записать результат§Multiply and assign§乘后赋值§x *= 2",
    "**=§Возвести в степень и записать результат§Raise to a power and assign§乘方后赋值§x **= 2",
    "/=§Разделить и записать результат§Divide and assign§除后赋值§x /= 2",
    "//=§Разделить с округлением вниз и записать§Floor-divide and assign§整除后赋值§x //= 2",
    "%=§Записать остаток от деления§Assign the remainder§求余后赋值§x %= 2",
    "@=§Записать результат матричного умножения§Matrix-multiply and assign§矩阵乘法后赋值§matrix @= other",
    "<<=§Сдвинуть биты влево и записать§Shift bits left and assign§左移后赋值§x <<= 1",
    ">>=§Сдвинуть биты вправо и записать§Shift bits right and assign§右移后赋值§x >>= 1",
    "&=§Применить побитовое И и записать§Apply bitwise AND and assign§按位与后赋值§x &= 3",
    "|=§Применить побитовое ИЛИ и записать§Apply bitwise OR and assign§按位或后赋值§x |= 3",
    "^=§Применить побитовое исключающее ИЛИ и записать§Apply bitwise XOR and assign§按位异或后赋值§x ^= 3",
    "",
    "Скобки, строки и отступы§Brackets, strings and indentation§括号、字符串和缩进",
    "()§Вызвать функцию или сгруппировать выражение§Call a function or group an expression§调用函数或给表达式分组§print(2 * (3 + 4))",
    "[]§Создать список или взять элемент по индексу§Make a list or access an item§创建列表或按索引取值§[10, 20][0]",
    "{}§Создать словарь или множество. Пустые {} создают словарь.§Make a dictionary or set. Empty braces make a dictionary.§创建字典或集合。空花括号创建字典。§{\"age\": 18}",
    "\"\"§Ограничить строку двойными кавычками§Enclose a string in double quotes§用双引号包围字符串§\"hello\"",
    "''§Ограничить строку одинарными кавычками§Enclose a string in single quotes§用单引号包围字符串§'hello'",
    "\"\"\"§Ограничить строку, которая может занимать несколько строк§Enclose a string that may span lines§包围可以跨行的字符串§\"\"\"first line\\nsecond line\"\"\"",
    "'''§Записать многострочный текст в тройных одинарных кавычках§Write a multiline string with triple single quotes§用三重单引号书写多行字符串§'''first line\\nsecond line'''",
    ":§Начать блок, разделить границы среза или ключ и значение§Start a block or separate slice bounds or a key and value§开始代码块，或分隔切片边界、键和值§if x > 0:\\n    print(x)",
    ",§Разделить элементы или аргументы§Separate items or arguments§分隔元素或参数§print(1, 2)",
    ".§Обратиться к атрибуту или записать дробное число§Access an attribute or write a decimal number§访问属性或书写小数§math.pi",
    ";§Разделить простые инструкции на одной строке§Separate simple statements on one line§在一行中分隔简单语句§x = 1; y = 2",
    "...§Значение Ellipsis, которое можно оставить как заглушку§The Ellipsis value, usable as a placeholder§可用作占位符的省略号值§def draft():\\n    ...",
    "->§Указать ожидаемый тип результата функции§Annotate a function’s return type§标注函数的返回类型§def count() -> int:\\n    return 1",
    "#§Начать комментарий до конца строки§Start a comment that runs to the end of the line§开始持续到行末的注释§x = 1  # comment",
    "\\§Начать спецпоследовательность в строке или продолжить строку кода§Start a string escape or continue a code line§开始转义序列或续接代码行§print(\"first\\nsecond\")",
    "!§В f-строке выбирает способ представления: !s, !r или !a§Choose a conversion in an f-string: !s, !r or !a§在 f 字符串中选择转换方式：!s、!r 或 !a§f\"{value!r}\"",
    "indent§Добавить четыре пробела в начале строки блока§Add four spaces at the start of a block line§在代码块行首增加四个空格§if True:\\n    print(\"ok\")",
    "outdent§Убрать один уровень отступа§Remove one level of indentation§减少一级缩进§if True:\\n    print(\"inside\")\\nprint(\"outside\")",
    "",
    "Ключевые слова§Keywords§关键字",
    "False§Ложное логическое значение§The false Boolean value§布尔假值§ready = False",
    "None§Специальное значение «ничего»§The special value for absence§表示无值的特殊值§result = None",
    "True§Истинное логическое значение§The true Boolean value§布尔真值§ready = True",
    "and§Проверить, истинны ли оба условия§Require both conditions to be true§要求两个条件都为真§x > 0 and x < 10",
    "as§Дать имя импорту, ресурсу или исключению§Name an import, resource or exception§为导入、资源或异常命名§import math as m",
    "assert§Проверить утверждение при отладке§Check an assertion while debugging§调试时检查断言§assert x >= 0",
    "async§Определить асинхронную функцию или конструкцию§Define an asynchronous function or construct§定义异步函数或结构§async def run():\\n    await work()",
    "await§Дождаться результата асинхронной операции§Wait for an asynchronous result§等待异步操作的结果§await work()",
    "break§Прервать ближайший цикл§Exit the nearest loop§退出最近的循环§while True:\\n    break",
    "class§Определить класс§Define a class§定义类§class Dog:\\n    pass",
    "continue§Перейти к следующей итерации цикла§Skip to the next loop iteration§进入下一次循环§for x in values:\\n    if x < 0:\\n        continue",
    "def§Определить функцию§Define a function§定义函数§def greet():\\n    return \"Hi\"",
    "del§Удалить привязку имени или элемент§Delete a name binding or item§删除名称绑定或元素§del items[0]",
    "elif§Проверить следующее условие, если предыдущие не подошли§Test the next condition if earlier ones did not match§前面条件不满足时检查下一个条件§if x == 0:\\n    print(\"zero\")\\nelif x == 1:\\n    print(\"one\")",
    "else§Ветвь по умолчанию. В цикле выполняется, если цикл завершился без break.§Default branch. For loops, runs when no break occurred.§默认分支；在循环中，没有执行 break 时运行。§if ready:\\n    start()\\nelse:\\n    wait()",
    "except§Обработать исключение§Handle an exception§处理异常§try:\\n    int(text)\\nexcept ValueError:\\n    print(\"Invalid number\")",
    "finally§Выполнить завершающий блок даже при исключении§Run cleanup even if an exception occurs§即使发生异常也执行清理§try:\\n    work()\\nfinally:\\n    clean_up()",
    "for§Перебрать элементы§Loop over items§遍历元素§for item in items:\\n    print(item)",
    "from§Указать модуль при импорте или источник в yield from§Name the module for an import or the source in yield from§指定导入模块或 yield from 的来源§from math import sqrt",
    "global§Указать, что присваивание относится к имени на уровне модуля§Declare that an assignment targets a module-level name§声明赋值指向模块级名称§def reset():\\n    global total\\n    total = 0",
    "if§Выполнить блок, когда условие истинно§Run a block when its condition is true§条件为真时执行代码块§if x >= 18:\\n    print(x)",
    "import§Подключить модуль или его имена§Import a module or its names§导入模块或其中的名称§import math",
    "lambda§Создать короткую функцию из одного выражения§Create a function from one expression§用一个表达式创建函数§double = lambda x: x * 2",
    "nonlocal§Разрешить присваивание имени из внешней функции§Assign to a name in an enclosing function§给外层函数中的名称赋值§def outer():\\n    x = 0\\n    def inner():\\n        nonlocal x\\n        x = 1",
    "not§Обратить истинность условия§Negate a condition§取反条件§not ready",
    "or§Проверить, истинно ли хотя бы одно условие§Require at least one true condition§要求至少一个条件为真§ready or waiting",
    "pass§Оставить пустой блок§Write an intentionally empty block§编写空代码块§def draft():\\n    pass",
    "raise§Вызвать исключение§Raise an exception§抛出异常§raise ValueError(\"Invalid input\")",
    "return§Вернуть результат и завершить функцию§Return a value and exit the function§返回值并退出函数§def double(x):\\n    return x * 2",
    "try§Начать блок, в котором можно обработать исключения§Start a block with exception handling§开始可处理异常的代码块§try:\\n    work()\\nexcept ValueError:\\n    pass",
    "while§Повторять блок, пока условие истинно§Repeat while a condition is true§条件为真时重复执行§while x < 3:\\n    x += 1",
    "with§Открыть контекст, который сам завершает работу с ресурсом§Enter a context that manages a resource§进入自动管理资源的上下文§with open(\"notes.txt\") as file:\\n    text = file.read()",
    "yield§Выдать значение генератора и приостановить выполнение§Produce a generator value and pause§生成一个值并暂停生成器§def numbers():\\n    yield 1",
    "",
    "Контекстные слова§Soft keywords§软关键字",
    "match§Сравнить значение с несколькими шаблонами§Compare a value with patterns§将值与多个模式匹配§match value:\\n    case 0:\\n        print(\"zero\")",
    "case§Описать один шаблон внутри match§Define one pattern inside match§在 match 中定义一个模式§match value:\\n    case 1:\\n        print(\"one\")",
    "_§В шаблоне case подходит любому значению и не создаёт переменную§In a case pattern, match any value without binding a name§在 case 模式中匹配任意值且不绑定名称§match value:\\n    case _:\\n        print(\"other\")",
    "type§Объявить отдельное имя для типа, начиная с Python 3.12§Declare a type alias in Python 3.12 and later§在 Python 3.12 及以上版本中声明类型别名§type UserId = int",
  ].join('\n');

  const pairs = new Map([
    ['()', ['(', ')']], ['[]', ['[', ']']], ['{}', ['{', '}']],
    ['""', ['"', '"']], ["''", ["'", "'"]],
    ['"""', ['"""', '"""']], ["'''", ["'''", "'''"]],
  ]);
  const aliases = new Map([
    ['(', '()'], [')', '()'], ['[', '[]'], [']', '[]'], ['{', '{}'], ['}', '{}'],
    ['"', '""'], ["'", "''"],
  ]);
  const groups = reference.trim().split('\n\n').map(section => {
    const [label, ...lines] = section.split('\n');
    return { label: label.split('§'), entries: lines.map(line => {
      const [key, ru, en, zh, example] = line.split('§');
      return { key, labels: [ru, en, zh], example: key === '\\' ? example : example.replaceAll('\\n', '\n') };
    }) };
  });
  const entries = new Map(groups.flatMap(group => group.entries.map(entry => [entry.key, entry])));
  const quick = ['()', '[]', '{}', '""', "''", ':', '=', '==', '!=', '>=', '<=', '.', ',', 'indent'];
  const labels = {
    keyboard: ['Клавиатура Python', 'Python keyboard', 'Python 键盘'],
    signs: ['Знаки', 'Symbols', '符号'], words: ['Слова', 'Keywords', '关键字'],
    guide: ['Справочник клавиатуры', 'Keyboard reference', '键盘参考'],
    close: ['Закрыть', 'Close', '关闭'],
    indent: ['Отступ', 'Indent', '增加缩进'], outdent: ['Снять отступ', 'Outdent', '减少缩进'],
    note: ['Даже при возрасте 18 условие истинно.', 'The condition is true even at age 18.', '年龄恰好为 18 时，条件也为真。'],
    example: ['Пример', 'Example', '示例'],
    practice: ['Рабочая копия для упражнения', 'Practice copy', '练习副本'],
    back: ['Вернуться к исходному коду', 'Back to the original code', '返回原始代码'],
    source: ['Исходный код', 'Source code', '源代码'],
  };
  const locale = () => ({ en: 1, zh: 2 }[window.ЯзыкШколы?.current()] ?? 0);
  const local = values => values[locale()];
  function element(tag, value) {
    const node = document.createElement(tag);
    if (value !== undefined) node.textContent = value;
    return node;
  }
  function literal(node) {
    node.dataset.оригинал = '';
    return node;
  }
  function button(value, click) {
    const result = literal(element('button', value));
    result.type = 'button';
    result.addEventListener('click', click);
    return result;
  }
  function keyLabel(key) { return labels[key] ? local(labels[key]) : key; }
  function find(key) { return entries.get(aliases.get(key) || key); }

  function showCard(card, entry, close, shownKey = entry.key) {
    const heading = literal(element('h3', keyLabel(shownKey)));
    const meaning = literal(element('p', local(entry.labels)));
    const example = literal(element('pre'));
    const code = element('code', entry.example);
    if (entry.key === '>=') code.textContent = ['возраст', 'age', '年龄'][locale()] + ' >= 18';
    example.append(code);
    const parts = [heading, meaning, literal(element('strong', local(labels.example))), example];
    if (entry.key === '>=') parts.push(literal(element('p', local(labels.note))));
    if (close) parts.push(button(local(labels.close), close));
    card.replaceChildren(...parts);
    card.hidden = false;
  }

  function mount(anchor, write) {
    const toolbar = element('div');
    toolbar.className = 'клавиатура-python';
    toolbar.setAttribute('role', 'group');
    const main = element('div');
    const extra = element('div');
    extra.hidden = true;
    const guide = element('dialog');
    guide.className = 'панель справочник-клавиатуры';
    const guideTitle = literal(element('h2'));
    const guideContent = element('div');
    const guideCard = element('section');
    guideCard.className = 'панель карточка-клавиатуры';
    guideCard.hidden = true;
    const closeGuide = button('', () => guide.close());
    guide.append(guideTitle, closeGuide, guideCard, guideContent);
    toolbar.append(main, extra, guide);
    anchor.after(toolbar);

    let activeGroup;
    let activeEntry;
    const signs = button('', () => toggle('signs'));
    const words = button('', () => toggle('words'));
    const help = button('?', () => {
      extra.hidden = true;
      activeGroup = undefined;
      buttonsState();
      guide.showModal();
    });
    guide.addEventListener('close', event => { event.stopPropagation(); help.focus({ preventScroll: true }); });
    const keys = new Map();
    function key(key) {
      const control = button('', () => write(key));
      control.addEventListener('mousedown', event => event.preventDefault());
      const instances = keys.get(key) || [];
      instances.push(control);
      keys.set(key, instances);
      return control;
    }
    function buttonsState() {
      signs.setAttribute('aria-expanded', String(activeGroup === 'signs'));
      words.setAttribute('aria-expanded', String(activeGroup === 'words'));
    }
    function toggle(group) {
      activeGroup = activeGroup === group ? undefined : group;
      extra.hidden = !activeGroup;
      for (const section of sections) section.hidden = section.dataset.group !== activeGroup;
      buttonsState();
    }
    main.append(...quick.map(key), signs, words, help);
    const sections = [];
    const groupsUI = groups.map((group, index) => {
      const section = element('section');
      const heading = literal(element('h3'));
      section.dataset.group = index < 4 ? 'signs' : 'words';
      section.hidden = true;
      section.append(heading);
      const buttons = element('div');
      buttons.append(...group.entries.filter(entry => !quick.includes(entry.key)).map(entry => key(entry.key)));
      section.append(buttons);
      extra.append(section);
      sections.push(section);
      const guideHeading = literal(element('h3'));
      const guideGroup = element('section');
      const guideButtons = group.entries.map(entry => button('', () => {
        activeEntry = entry;
        showCard(guideCard, entry);
        guideCard.tabIndex = -1;
        guideCard.focus({ preventScroll: true });
        guideCard.scrollIntoView({ block: 'nearest' });
      }));
      guideGroup.append(guideHeading, ...guideButtons);
      guideContent.append(guideGroup);
      return { group, heading, guideHeading, guideButtons };
    });
    // Preserve the insertion position when the user expands a row.
    for (const control of [signs, words]) control.addEventListener('mousedown', event => event.preventDefault());
    function updateLabels() {
      toolbar.setAttribute('aria-label', local(labels.keyboard));
      signs.textContent = local(labels.signs);
      words.textContent = local(labels.words);
      help.setAttribute('aria-label', local(labels.guide));
      guide.setAttribute('aria-label', local(labels.guide));
      guideTitle.textContent = local(labels.guide);
      closeGuide.textContent = local(labels.close);
      for (const [value, instances] of keys) {
        for (const control of instances) control.textContent = keyLabel(value);
      }
      for (const { group, heading, guideHeading, guideButtons } of groupsUI) {
        heading.textContent = guideHeading.textContent = local(group.label);
        group.entries.forEach((entry, index) => { guideButtons[index].textContent = keyLabel(entry.key); });
      }
      if (activeEntry) showCard(guideCard, activeEntry);
    }
    updateLabels();
    buttonsState();
    document.addEventListener('raai:locale', updateLabels);
    return toolbar;
  }

  function insert(field, editor, key) {
    if (field.readOnly || field.disabled) return;
    if (key === 'indent' || key === 'outdent') {
      if (editor) editor.indent(key === 'outdent');
      else {
        const { selectionStart, selectionEnd, value } = field;
        const start = selectionStart ? value.lastIndexOf('\n', selectionStart - 1) + 1 : 0;
        const end = selectionEnd > start && value[selectionEnd - 1] === '\n' ? selectionEnd - 1 : selectionEnd;
        const source = value.slice(start, end);
        const indented = source.split('\n').map(line =>
          key === 'indent' ? '    ' + line : line.replace(/^(?: {1,4}|\t)/, '')
        ).join('\n');
        field.setRangeText(indented, start, end, selectionStart === selectionEnd ? 'end' : 'select');
        field.dispatchEvent(new Event('input', { bubbles: true }));
        field.focus({ preventScroll: true });
      }
      return;
    }
    const { selectionStart: from, selectionEnd: to, value } = field;
    const [opening, closing] = pairs.get(key) || [key, ''];
    const selected = closing ? value.slice(from, to) : '';
    const word = /^[a-z][a-z ]*$/i.test(key);
    const left = word && /[\p{ID_Continue}]/u.test(value[from - 1] || '') ? ' ' : '';
    const right = word && /[\p{ID_Continue}]/u.test(value[to] || '') ? ' ' : '';
    const text = left + opening + selected + closing + right;
    const caret = from + (closing ? opening.length + selected.length : text.length);
    if (editor) editor.replace(from, to, text, caret);
    else {
      field.setRangeText(text, from, to, 'end');
      field.setSelectionRange(caret, caret);
      field.dispatchEvent(new Event('input', { bubbles: true }));
      field.focus({ preventScroll: true });
    }
  }

  function tokenAt(code, index, analysis) {
    if (!analysis) return;
    const spans = analysis.words.filter(token => token.from <= index && index < token.to);
    const syntax = spans.find(token => token.syntax && find(token.text));
    const text = spans.find(token => token.pythonText);
    const colorOnly = spans.some(token => token.colorOnly && !token.pythonText);
    if (text && !syntax) {
      if (code[text.from] === '#') return index === text.from ? '#' : undefined;
      if (text.format && code[index] === '!' && /^[sra](?=[}:])/.test(code.slice(index + 1))) return '!';
      const backslash = code[index] === '\\' ? index : code[index - 1] === '\\' ? index - 1 : -1;
      if (backslash >= text.from) {
        let start = backslash;
        while (start > text.from && code[start - 1] === '\\') start--;
        return (backslash - start) % 2 === 0 ? '\\' : undefined;
      }
      return;
    }
    if (colorOnly && !syntax) return;
    const lineStart = index ? code.lastIndexOf('\n', index - 1) + 1 : 0;
    const lineEnd = code.indexOf('\n', index);
    const line = code.slice(lineStart, lineEnd < 0 ? undefined : lineEnd);
    const offset = index - lineStart;
    const joined = [...line.matchAll(/(?<![\p{ID_Continue}])(?:is[ \t]+not|not[ \t]+in)(?![\p{ID_Continue}])/gu)]
      .find(match => match.index <= offset && offset < match.index + match[0].length);
    if (joined && spans.some(token => token.operator || ['is', 'not', 'in'].includes(token.text))) return joined[0].replace(/[ \t]+/g, ' ');
    const match = [...line.matchAll(/\*\*=|\/\/=|<<=|>>=|:=|->|==|!=|>=|<=|\+=|-=|\*=|\/=|%=|@=|&=|\|=|\^=|\*\*|\/\/|<<|>>|\.\.\.|[+\-*\/%@&|^~<>=:,.()[\]{};\\!]/g)]
      .find(token => token.index <= offset && offset < token.index + token[0].length);
    return text ? syntax?.text : match?.[0] || syntax?.text;
  }

  window.КлавиатураPython = { mount, insert, tokenAt, find, showCard, labels, local };
})();
