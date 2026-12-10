import { mkdtemp, readFile, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { краткийИтог } from './итог.mjs';
import { createHash } from 'node:crypto';
import { dirname, isAbsolute, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

await краткийИтог(async () => {
const корень = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const условия = [
  'архитектура', 'синтаксис', 'логика', 'функциональность', 'зависимости',
  'безопасность', 'регрессии', 'визуализация', 'производительность', 'откат',
];
const эталон = Array.from({ length: 23 }, (_, индекс) => 'Б' + String(индекс + 1).padStart(2, '0'));
const матрица = await прочитатьJSON('требования/матрица.json');

if (матрица.map(блок => блок.id).join() !== эталон.join()) {
  throw new Error('В матрице ожидаются ровно Б01–Б23 в исходном порядке');
}

const параметры = process.argv.slice(2);
const выбранный = параметры.find(значение => значение !== '--журнал');
if (выбранный && !эталон.includes(выбранный)) throw new Error('Неизвестный блок: ' + выбранный);
const очередь = выбранный ? матрица.filter(блок => блок.id === выбранный) : матрица;
const результат = [];
for (const блок of очередь) {
  const причины = await сверитьБлок(блок);
  результат.push({ блок: блок.id, статус: причины.length ? 'BLOCKED' : 'PASS', причины });
}
const сбои = результат.filter(блок => блок.статус !== 'PASS');
if (параметры.includes('--журнал')) {
  const каталог = await mkdtemp(resolve(tmpdir(), 'raaiprosystem-priemka-'));
  const журнал = resolve(каталог, 'приёмка.json');
  await writeFile(журнал, JSON.stringify(результат, null, 2) + '\n');
  if (сбои.length) return сбои[0].блок + ' · блоков с замечаниями ' + сбои.length + ' · ' + журнал;
}
return сбои.length ? сбои[0].блок + ' · ' + сбои[0].причины[0] : '';

async function сверитьБлок(блок) {
  if (!блок.доказательство) return ['В матрице отсутствует доказательство'];
  let запись;
  try {
    запись = await прочитатьJSON(блок.доказательство);
  } catch (ошибка) {
    return ['Доказательство недоступно: ' + ошибка.message];
  }
  const причины = [];
  if (запись.блок !== блок.id) причины.push('Доказательство относится к другому блоку');
  if (!/^[\da-f]{40}$/i.test(запись.основа)) причины.push('Не зафиксирован исходный SHA');
  await сверитьФайлы(запись.реализация, 'реализация', причины);
  for (const условие of условия) {
    const проверка = запись.проверки?.[условие];
    if (проверка?.статус === 'неприменимо' && typeof проверка.причина === 'string' && проверка.причина.trim()) continue;
    if (проверка?.статус !== 'PASS' || typeof проверка.команда !== 'string' || !проверка.команда.trim()) {
      причины.push(условие + ': отсутствует успешный запуск');
      continue;
    }
    await сверитьФайлы(проверка.артефакты, условие, причины);
    await сверитьЗапуск(проверка, условие, причины);
  }
  return причины;
}

async function сверитьЗапуск(проверка, условие, причины) {
  try {
    if (!Array.isArray(проверка.утверждения) || !проверка.утверждения.length) {
      throw new Error('Не указаны проверяемые утверждения');
    }
    if (!проверка.артефакты?.some(файл => файл.путь === проверка.журнал)) {
      throw new Error('Журнал запуска должен иметь контрольную сумму');
    }
    const журнал = await прочитатьJSON(проверка.журнал);
    for (const имя of проверка.утверждения) {
      const строки = журнал.filter(строка => строка.проверка === имя);
      if (строки.length !== 1 || строки[0].результат !== 'PASS') {
        причины.push(условие + ': не пройден тест «' + имя + '»');
      }
    }
  } catch (ошибка) {
    причины.push(условие + ': ' + ошибка.message);
  }
}

async function сверитьФайлы(файлы, область, причины) {
  if (!Array.isArray(файлы) || !файлы.length) {
    причины.push(область + ': отсутствуют файлы с контрольными суммами');
    return;
  }
  for (const файл of файлы) {
    try {
      const содержимое = await readFile(локальныйПуть(файл.путь));
      const сумма = createHash('sha256').update(содержимое).digest('hex');
      if (сумма !== файл.sha256) причины.push(область + ': изменилась контрольная сумма ' + файл.путь);
    } catch (ошибка) {
      причины.push(область + ': ' + ошибка.message);
    }
  }
}

async function прочитатьJSON(путь) {
  return JSON.parse(await readFile(локальныйПуть(путь), 'utf8'));
}

function локальныйПуть(путь) {
  if (typeof путь !== 'string' || isAbsolute(путь)) throw new Error('Ожидается относительный путь к файлу');
  const полный = resolve(корень, путь);
  const отКорня = relative(корень, полный);
  if (!отКорня || отКорня === '..' || отКорня.startsWith('..' + sep) || isAbsolute(отКорня)) {
    throw new Error('Путь за пределами проекта');
  }
  return полный;
}
});
