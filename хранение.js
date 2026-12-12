const поле = document.getElementById('вводкода');
const имяФайла = document.getElementById('имя-файла-редактора');
const сообщение = document.getElementById('хранение-кода');
const файл = 'main.py';
const таблица = 'файлы';
const стартовыйКод = поле.value;
let сохранённыйЧерновик;
let черновикИзменён = false;
let последняяЗапись;

export const база = new Promise((готово, сбой) => {
  const запрос = indexedDB.open('raaiprosystem', 1);
  запрос.onupgradeneeded = () => {
    запрос.result.createObjectStore(таблица);
  };
  запрос.onsuccess = () => {
    const подключение = запрос.result;
    подключение.onversionchange = () => подключение.close();
    готово(подключение);
  };
  запрос.onerror = () => сбой(запрос.error);
  запрос.onblocked = () => сбой(new Error('Открыта другая версия приложения'));
});

export function состояние() {
  return {
    код: поле.value,
    имя: имяФайла.textContent,
    начало: поле.selectionStart,
    конец: поле.selectionEnd,
    направление: поле.selectionDirection,
  };
}

function сбойХранения() {
  сообщение.textContent = 'Не удалось сохранить код на этом устройстве. Проверьте доступ браузера к хранилищу.';
}

async function восстановить() {
  const подключение = await база;
  const запрос = подключение.transaction(таблица).objectStore(таблица).get(файл);
  const записано = await new Promise((готово, сбой) => {
    запрос.onsuccess = () => готово(запрос.result);
    запрос.onerror = () => сбой(запрос.error);
  });
  if (!черновикИзменён && typeof записано?.код === 'string') сохранённыйЧерновик = записано;
}

async function записать(снимок) {
  const подключение = await база;
  const операция = подключение.transaction(таблица, 'readwrite');
  await new Promise((готово, сбой) => {
    операция.oncomplete = готово;
    операция.onabort = () => сбой(операция.error);
    операция.objectStore(таблица).put(снимок, файл);
  });
}

function сохранить() {
  if (поле.dataset.пространство) return;
  if (!черновикИзменён && поле.value === стартовыйКод) return;
  черновикИзменён = true;
  const снимок = состояние();
  const подпись = JSON.stringify(снимок);
  if (подпись === последняяЗапись) return;
  последняяЗапись = подпись;
  записать(снимок).then(() => {
    сохранённыйЧерновик = снимок;
    if (последняяЗапись === подпись) сообщение.textContent = '';
  }, () => {
    if (последняяЗапись !== подпись) return;
    последняяЗапись = undefined;
    сбойХранения();
  });
}

for (const событие of ['input', 'select', 'keyup', 'pointerup', 'compositionend']) {
  поле.addEventListener(событие, сохранить);
}
for (const кнопка of ['обратно', 'изурока']) {
  document.getElementById(кнопка).addEventListener('click', сохранить);
}
export const черновикГотов = восстановить().catch(сбойХранения);
export function получитьЧерновик() { return сохранённыйЧерновик; }

const историяКлюч = 'переводы';
const историяПанель = document.getElementById('история-переводов');
const историяСписок = document.getElementById('список-переводов');
const форматы = { auto: 'Авто', ru: 'RU', en: 'EN', zh: '中文' };
const датаПеревода = new Intl.DateTimeFormat('ru', { dateStyle: 'short', timeStyle: 'short' });
let версияПеревода = 0;

function показатьИсторию(записи) {
  историяПанель.hidden = !записи.length;
  историяСписок.replaceChildren(...записи.map(перевод => {
    const кнопка = document.createElement('button');
    кнопка.type = 'button';
    кнопка.textContent = форматы[перевод.source] + ' → ' + форматы[перевод.target] + ' · ' + датаПеревода.format(перевод.date);
    кнопка.title = перевод.code.split('\n').find(строка => строка.trim())?.slice(0, 100) || '';
    кнопка.addEventListener('click', () => window.ВосстановитьПереводКода(перевод));
    const строка = document.createElement('li');
    строка.append(кнопка);
    return строка;
  }));
}

async function обновитьИсторию(перевод, показатьПоследний = true) {
  const версия = версияПеревода;
  const { пространство, файл } = поле.dataset;
  const ключ = пространство ? [историяКлюч, пространство, файл] : историяКлюч;
  const подключение = await база;
  const операция = подключение.transaction(таблица, перевод ? 'readwrite' : 'readonly');
  const хранилище = операция.objectStore(таблица);
  const запрос = хранилище.get(ключ);
  const записи = await new Promise((готово, сбой) => {
    let история = [];
    запрос.onsuccess = () => {
      история = Array.isArray(запрос.result) ? запрос.result : [];
      if (перевод) {
        история = [перевод, ...история.filter(запись => запись.code !== перевод.code ||
          запись.source !== перевод.source || запись.target !== перевод.target)].slice(0, 10);
        хранилище.put(история, ключ);
      }
    };
    операция.oncomplete = () => готово(история);
    операция.onabort = () => сбой(операция.error);
  });
  if (версия !== версияПеревода) return;
  показатьИсторию(записи);
  if (показатьПоследний && !перевод && записи[0]) window.ВосстановитьПереводКода(записи[0]);
}

function сбойИстории() {
  const статус = document.getElementById('состояниеперевода');
  статус.textContent = 'История переводов недоступна на этом устройстве.';
}

window.addEventListener('raaiprosystem:перевод', событие => {
  версияПеревода++;
  if (событие.detail.code) обновитьИсторию(событие.detail).catch(сбойИстории);
});
window.addEventListener('raaiprosystem:файл-редактора', () => {
  версияПеревода++;
  показатьИсторию([]);
  обновитьИсторию().catch(сбойИстории);
});
обновитьИсторию(undefined, false).catch(сбойИстории);
