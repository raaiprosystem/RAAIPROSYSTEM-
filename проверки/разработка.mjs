import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createContext, runInContext } from 'node:vm';

try {
  const sandbox = createContext({ window: {} });
  const load = path => runInContext(readFileSync(new URL('../' + path, import.meta.url), 'utf8'), sandbox);
  load('анализатор-python/lezer-python.js');
  sandbox.window.RaaiPython = sandbox.RaaiPython;
  load('проверка-python.js');

  const analyze = sandbox.window.РазобратьPython;
  const code = 'from decimal import Decimal\n\ndef пример(имя):\n    сумма = Decimal("1.2")\n    return сумма\n';
  const analysis = analyze(code);
  assert.equal(analysis.diagnostics.length, 0, 'корректный Python');
  const colors = sandbox.window.ЦветаСтрокPython(code, analysis);
  assert.ok(colors.get(0).some(range => range.color === 'цвет-кода-import'), 'цвет импорта');
  assert.ok(analysis.words.some(word => word.text === 'пример' && word.functionName), 'имя функции');
  assert.ok(analysis.words.some(word => word.text === 'сумма' && word.declared), 'переменная');
  const broken = 'if True\n    print(1)\n';
  const issue = analyze(broken).diagnostics[0];
  assert.equal(issue.line, 1, 'строка диагностики');
  assert.equal(issue.fix?.value, ':', 'правка двоеточия');
  assert.equal(analyze(broken.slice(0, issue.fix.from) + issue.fix.value + broken.slice(issue.fix.to)).diagnostics.length, 0, 'исправленный код');
  process.stdout.write('OK\n');
} catch (error) {
  process.stderr.write('FAIL ' + String(error.code === 'ERR_ASSERTION' ? error.message.split('\n')[0] : error.name).slice(0, 120) + '\n');
  process.exitCode = 1;
}
