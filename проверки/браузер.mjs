import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import fs from 'node:fs/promises';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { Script } from 'node:vm';
import { fileURLToPath } from 'node:url';

import { краткийИтог } from './итог.mjs';

await краткийИтог(async () => {
const корень = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const каталог = path.join(корень, 'проверки', 'доказательства');
const профиль = await fs.mkdtemp(path.join(tmpdir(), 'raaiprosystem-chrome-'));
const ожидать = мс => new Promise(готово => setTimeout(готово, мс));

const типы = new Map([
  ['.html', 'text/html; charset=utf-8'], ['.js', 'text/javascript; charset=utf-8'],
  ['.css', 'text/css; charset=utf-8'], ['.webmanifest', 'application/manifest+json'],
  ['.svg', 'image/svg+xml'], ['.png', 'image/png'],
]);
const файлы = new Set([
  'index.html', 'sw.js', 'оформление.css', 'разделы.js', 'хранение.js', 'manifest.webmanifest',
  'знак.svg', 'icon-192.png', 'icon-512.png',
]);
const сервер = createServer(async (запрос, ответ) => {
  try {
    const имя = decodeURIComponent(new URL(запрос.url, 'http://localhost').pathname.slice(1)) || 'index.html';
    if (!файлы.has(имя)) throw new Error('Файл недоступен');
    const тело = await fs.readFile(path.join(корень, имя));
    ответ.writeHead(200, {
      'Content-Type': типы.get(path.extname(имя)),
      'Cache-Control': 'no-store',
    });
    ответ.end(тело);
  } catch {
    ответ.writeHead(404).end();
  }
});
let хром;
let ws;
try {
  await fs.mkdir(каталог, { recursive: true });
  const индекс = await fs.readFile(path.join(корень, 'index.html'), 'utf8');
  for (const [, код] of индекс.matchAll(/<script>([\s\S]*?)<\/script>/g)) new Script(код);
  for (const имя of ['sw.js', 'разделы.js', 'хранение.js']) new Script(await fs.readFile(path.join(корень, имя), 'utf8'));

  await new Promise(готово => сервер.listen(0, '127.0.0.1', готово));
  const адрес = 'http://127.0.0.1:' + сервер.address().port + '/';
  const браузер = process.env.RAAI_CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe';
  await fs.access(браузер);
  хром = spawn(браузер, [
    '--headless=new', '--disable-background-networking', '--no-first-run',
    '--no-default-browser-check', '--remote-debugging-port=0', '--user-data-dir=' + профиль,
    'about:blank',
  ], { stdio: 'ignore', windowsHide: true });
  let порт;
  for (let попытка = 0; попытка < 40 && !порт; попытка++) {
    await ожидать(150);
    try {
      порт = Number((await fs.readFile(path.join(профиль, 'DevToolsActivePort'), 'utf8')).split('\n')[0]);
    } catch (ошибка) {
      if (ошибка.code !== 'ENOENT') throw ошибка;
    }
  }
  assert.ok(порт, 'Chrome не открыл DevTools');
  const страницы = await (await fetch('http://127.0.0.1:' + порт + '/json/list')).json();
  ws = new WebSocket(страницы.find(страница => страница.type === 'page').webSocketDebuggerUrl);
  await new Promise((готово, ошибка) => {
    ws.addEventListener('open', готово, { once: true });
    ws.addEventListener('error', ошибка, { once: true });
  });
  let номер = 0;
  const ответы = new Map();
  ws.addEventListener('message', событие => {
    const ответ = JSON.parse(событие.data);
    const обработчики = ответы.get(ответ.id);
    if (!обработчики) return;
    ответы.delete(ответ.id);
    clearTimeout(обработчики.таймер);
    if (ответ.error) обработчики.отклонить(new Error(ответ.error.message));
    else обработчики.выполнить(ответ.result);
  });
  function командаБраузера(method, params = {}) {
    return new Promise((выполнить, отклонить) => {
      const id = ++номер;
      const таймер = setTimeout(() => {
        ответы.delete(id);
        отклонить(new Error('Таймаут Chrome: ' + method));
      }, 7000);
      ответы.set(id, { выполнить, отклонить, таймер });
      ws.send(JSON.stringify({ id, method, params }));
    });
  }
  const вычислить = async expression => {
    const результат = await командаБраузера('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
    if (результат.exceptionDetails) throw new Error(результат.exceptionDetails.exception?.description);
    return результат.result.value;
  };
  const старыеКлючи = { 'raai-уроки-v1': '[0]', 'raai-code-dictionary': 'яблоко|apple|苹果' };
  await командаБраузера('Page.addScriptToEvaluateOnNewDocument', {
    source: 'if(location.origin!=="null"&&!localStorage.getItem("проверочный-набор")){const данные='+JSON.stringify(старыеКлючи)+';for(const [ключ,значение] of Object.entries(данные))localStorage.setItem(ключ,значение);localStorage.setItem("проверочный-набор","1")}',
  });
  await командаБраузера('Page.enable');
  await командаБраузера('Network.enable');
  await командаБраузера('Emulation.setDeviceMetricsOverride',{width:430,height:920,deviceScaleFactor:1,mobile:true});
  await командаБраузера('Page.navigate',{ url: адрес });
  await ожидать(700);
  const отчёт=[];
  function проверить(имя, значение) {
    отчёт.push({проверка:имя, результат:значение?'PASS':'FAIL'});
  }
  const код = выражение => вычислить(выражение);
  проверить('Исходные имена и привычный перевод', await код(`(()=>{const поле=document.getElementById('вводкода');поле.value='лимит = 2';document.getElementById('перевести').click();return document.getElementById('переводрез').textContent==='limit = 2'})()`));
  проверить('Прогресс базовой версии сохранился', await код(`localStorage.getItem('raai-уроки-v1')==='[0]'`));
  const снимок=async имя=>{
    const {contentSize}=await командаБраузера('Page.getLayoutMetrics');
    const {data}=await командаБраузера('Page.captureScreenshot',{captureBeyondViewport:true,clip:{x:0,y:0,width:430,height:Math.ceil(contentSize.height),scale:1}});
    await fs.writeFile(path.join(каталог,имя+'.png'),Buffer.from(data,'base64'));
  };
  const показано = имя => код(`document.querySelector('[aria-current="page"]').dataset.раздел===${JSON.stringify(имя)} && document.querySelectorAll('.экран:not([hidden])').length===1 && document.documentElement.scrollWidth===430`);
  проверить('Пользовательский словарь восстановлен', await код(`document.getElementById('свойсловарь').value==='яблоко|apple|苹果'`));
  проверить('Редактор без глобальной горизонтальной прокрутки',await показано('редактор'));
  await код(`document.getElementById('вводкода').value='def приветствие(имя: str) -> str:\\n    return f"Привет, {имя}!"'`);
  await код(`document.getElementById('перевести').click()`);
  await снимок('редактор');
  await код(`document.getElementById('вводкода').value='лимит = 2';document.getElementById('перевести').click()`);
  await код(`document.getElementById('переводрез').querySelector('span').click()`);
  проверить('Словарь открывается касанием токена',await показано('словарь'));
  проверить('Карточка открылась из кода',await код(`document.querySelector('#карточкаслова h3').textContent==='limit' && !document.getElementById('вернуться-к-коду').hidden`));
  await код(`document.getElementById('вернуться-к-коду').click()`);
  await ожидать(80);
  проверить('Возврат к редактору',await показано('редактор'));
  await код(`document.querySelector('[data-раздел="словарь"]').click()`);
  await ожидать(80);
  await код(`document.getElementById('всеслова').click();[...document.querySelectorAll('#списокслов button')].find(x=>x.textContent==='def').click();scrollTo(0,0)`);
  await снимок('словарь');
  await код(`document.querySelector('[data-раздел="обучение"]').click()`);
  await ожидать(80);
  проверить('Обучение доступно отдельным разделом',await показано('обучение'));
  проверить('Неверный ответ не засчитан',await код(`(()=>{const до=localStorage.getItem('raai-уроки-v1');document.getElementById('варианты').firstElementChild.click();return document.getElementById('ответ').textContent.includes('ещё')&&localStorage.getItem('raai-уроки-v1')===до})()`));
  await код(`scrollTo(0,0)`);
  await снимок('обучение');
  const переход = await код(`new Promise(готово => {
    const начало=performance.now();
    window.addEventListener('hashchange',()=>готово(performance.now()-начало),{once:true});
    document.querySelector('[data-раздел="редактор"]').click();
  })`);
  проверить('Смена раздела за 200 мс на тестовом ПК', переход < 200 && await показано('редактор'));
  await код(`history.back()`);
  await ожидать(80);
  проверить('История браузера возвращает к обучению', await показано('обучение'));
  await код(`location.hash='чужой-раздел'`);
  await ожидать(80);
  проверить('Неизвестный адрес сохраняет действующий раздел', await показано('обучение'));
  await код(`location.hash='обучение'`);

  await код(`document.querySelector('[data-язык="zh"]').click()`);
  await командаБраузера('Page.navigate',{ url: адрес });
  await ожидать(400);
  проверить('Раздел и язык восстановились после перезагрузки',await код(`document.querySelector('[aria-current="page"]').dataset.раздел==='обучение'&&document.getElementById('исходный').value==='zh'`));
  проверить('Включение и выключение звуков интерфейса',await код(`(()=>{const звук=document.getElementById('звук');звук.click();const включён=звук.getAttribute('aria-pressed')==='true';звук.click();return включён&&звук.getAttribute('aria-pressed')==='false'})()`));
  const данныеPWA=await код(`(async()=>{const манифест=await (await fetch('manifest.webmanifest')).json();const размеры=await Promise.all(манифест.icons.map(async иконка=>{const img=new Image();img.src=иконка.src;await img.decode();return img.naturalWidth+'x'+img.naturalHeight===иконка.sizes}));const регистрация=await navigator.serviceWorker.getRegistration();return {иконки:размеры.every(Boolean),воркер:регистрация?.active?.state==='activated',готовность:!!navigator.serviceWorker.controller}})()`);
  проверить('PNG соответствуют манифесту',данныеPWA.иконки);
  проверить('Сервис-воркер активен и управляет приложением',данныеPWA.воркер&&данныеPWA.готовность);
  await код(`(()=>{const поле=document.getElementById('вводкода');поле.value='名称 = "Привет"';поле.setSelectionRange(2, 5, 'backward');поле.dispatchEvent(new InputEvent('input'))})()`);
  await ожидать(200);
  await командаБраузера('Page.navigate',{ url: адрес });
  await ожидать(400);
  проверить('Код RU и 中文, диапазон и направление курсора восстановились', await код(`(()=>{const поле=document.getElementById('вводкода');return поле.value==='名称 = "Привет"'&&поле.selectionStart===2&&поле.selectionEnd===5&&поле.selectionDirection==='backward'})()`));
  await командаБраузера('Network.emulateNetworkConditions',{offline:true,latency:0,downloadThroughput:0,uploadThroughput:0});
  try {
    await командаБраузера('Page.navigate',{ url: адрес });
    await ожидать(400);
    проверить('Холодная загрузка страницы при отключённой сети',await показано('обучение'));
  } finally {
    await командаБраузера('Network.emulateNetworkConditions',{offline:false,latency:0,downloadThroughput:-1,uploadThroughput:-1});
  }
  await fs.writeFile(path.join(каталог,'браузер.json'),JSON.stringify(отчёт,null,2)+'\n');
  const сбои = отчёт.filter(строка => строка.результат === 'FAIL');
  return сбои.length ? сбои[0].проверка + ' · сбоев ' + сбои.length + ' · проверки/доказательства/браузер.json' : '';
} finally {
  ws?.close();
  хром?.kill();
  сервер.close();
}
});
