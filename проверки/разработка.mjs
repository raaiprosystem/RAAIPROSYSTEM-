import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createContext, runInContext, Script } from 'node:vm';

import { краткийИтог } from './итог.mjs';

await краткийИтог(async () => {
  const read = path => readFileSync(new URL('../' + path, import.meta.url), 'utf8');
  const html = read('index.html');
  assert.match(html, /id="кнопка-чтения-английского" data-подокно aria-controls="чтение-английского"[^>]*>[^<]+<\/button>\s*<button[^>]+id="кнопка-мозгуши"/, 'кнопка чтения перед Мозгушей');
  assert.match(html, /<section id="чтение-английского"[^>]+hidden>[\s\S]+?<div data-english-topics>/, 'свёрнутое подокно чтения');
  assert.ok(html.includes('src="./чтение-английского.js"') && read('sw.js').includes("'./чтение-английского.js'"), 'подключение и кэш урока');
  const lesson = read('чтение-английского.js');
  new Script(lesson);
  assert.match(lesson, /food\|fud[^\n]*book\|bʊk[^\n]*blood\|blʌd/, 'три звука сочетания OO');
  const sandbox = createContext({ window: {} });
  const load = path => runInContext(read(path), sandbox);
  load('codemirror/bundle.js');
  load('проверка-python.js');

  const css = read('оформление.css');
  const colorNames = ['синтаксис', 'функция', 'переменная', 'импорт', 'ошибка'];
  const colorsInUse = colorNames.map(name => {
    const value = css.match(new RegExp('--код-' + name + ': (#[a-f0-9]{6});', 'i'))?.[1];
    assert.ok(value, 'цвет кода ' + name);
    assert.ok(css.includes('--цвет-образца: var(--код-' + name + ')'), 'образец цвета ' + name);
    return value;
  });
  assert.equal(new Set(colorsInUse).size, colorNames.length, 'различимые цвета кода');

  const markup = read('index.html');
  assert.equal((markup.match(/type="file"/g) || []).length, 1, 'единый выбор файлов');
  for (const action of ['открыть-локальный-файл', 'разобрать-локальный-файл', 'сохранить-локальный-файл']) {
    assert.ok(markup.includes('id="' + action + '"'), 'действие с локальным файлом ' + action);
  }
  for (const action of ['edit', 'lesson', 'save']) {
    assert.ok(markup.includes('data-github-' + action + ' '), 'действие с файлом GitHub ' + action);
  }

  const analyze = sandbox.window.РазобратьPython;
  const code = 'from decimal import Decimal\n\ndef пример(имя):\n    сумма = Decimal("1.2")\n    return сумма\n';
  const analysis = analyze(code);
  assert.equal(analysis.diagnostics.length, 0, 'корректный Python');
  const palette = sandbox.window.ЦветаКода;
  const hasColor = (source, ranges, text, color) =>
    ranges.some(({ from, to, classes }) => source.slice(from, to) === text && classes === color);
  const colors = palette.pythonRanges(code, analysis);
  assert.ok(hasColor(code, colors, 'decimal', 'цвет-кода-import'), 'цвет импорта Python');
  assert.ok(hasColor(code, colors, 'пример', 'цвет-кода-function'), 'цвет функции Python');
  assert.ok(hasColor(code, colors, 'сумма', 'own'), 'цвет переменной Python');

  const comparison = 'готово = сумма >= 1';
  assert.ok(hasColor(comparison, palette.pythonRanges(comparison), '>=', 'py'), 'цвет оператора >=');
  const typo = 'сумма = 1\nprint(суммa)';
  assert.ok(hasColor(typo, palette.pythonRanges(typo), 'суммa', 'python-опечатка'), 'цвет возможной опечатки');
  const js = 'import { readFile as read } from "node:fs"; const load = () => read("file");';
  const jsColors = palette.ranges('пример.js', js);
  assert.ok(hasColor(js, jsColors, 'read', 'цвет-кода-import'), 'цвет псевдонима импорта JavaScript');
  assert.ok(hasColor(js, jsColors, '"node:fs"', 'цвет-кода-import'), 'цвет пути модуля JavaScript');
  assert.ok(hasColor(js, jsColors, 'load', 'цвет-кода-function'), 'цвет функции JavaScript');
  assert.ok(!hasColor(js, jsColors, '"file"', 'цвет-кода-import'), 'строка вызова не является импортом');
  const ts = 'const задача: () => number = () => 1;';
  assert.ok(hasColor(ts, palette.ranges('пример.ts', ts), 'задача', 'цвет-кода-function'), 'цвет функции TypeScript');
  assert.ok(palette.ranges('пример.json', '{"значение": 1}').every(part => part.classes !== 'python-ошибка'), 'корректный JSON');
  assert.ok(palette.ranges('пример.json', '{"значение":}').some(part => part.classes === 'python-ошибка'), 'ошибка JSON');
  assert.equal(palette.supported('README.md'), false, 'обычный текст');

  const broken = 'if True\n    print(1)\n';
  const brokenAnalysis = analyze(broken);
  const issue = brokenAnalysis.diagnostics[0];
  assert.ok(palette.pythonRanges(broken, brokenAnalysis).some(part => part.classes === 'python-ошибка'), 'цвет ошибки Python');
  assert.equal(issue.line, 1, 'строка диагностики');
  assert.equal(issue.fix?.value, ':', 'правка двоеточия');
  assert.equal(analyze(broken.slice(0, issue.fix.from) + issue.fix.value + broken.slice(issue.fix.to)).diagnostics.length, 0, 'исправленный код');
});
