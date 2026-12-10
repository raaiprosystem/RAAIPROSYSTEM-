const поле = document.getElementById('вводкода');
const сообщение = document.getElementById('хранение-кода');
const файл = 'main.py';
const таблица = 'файлы';
let взаимодействие = false;
let последняяЗапись;

const база = new Promise((готово, сбой) => {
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

function состояние() {
  return {
    код: поле.value,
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
  if (взаимодействие || !записано || typeof записано.код !== 'string') return;
  поле.value = записано.код;
  поле.setSelectionRange(записано.начало, записано.конец, записано.направление);
  поле.dispatchEvent(new Event('input'));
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
  взаимодействие = true;
  const снимок = состояние();
  const подпись = JSON.stringify(снимок);
  if (подпись === последняяЗапись) return;
  последняяЗапись = подпись;
  записать(снимок).then(() => {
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
восстановить().catch(сбойХранения);
