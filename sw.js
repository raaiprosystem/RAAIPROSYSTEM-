const префикс = 'raaiprosystem-';
const версия = префикс + 'v56';
const файлы = [
  './index.html',
  './озвучка/return.wav',
  './озвучка/if.wav',
  './озвучка/dict.wav',
  './озвучка/import.wav',
  './озвучка/class.wav',
  './стекло.css',
  './шрифт-логотипа.woff2',
  './оформление.css',
  './разделы.js',
  './чтение-английского.js',
  './язык.js',
  './карта-проекта.js',
  './уроки-из-файлов.js',
  './файлы-github.js',
  './клавиатура-python.js',
  './проверка-python.js?v=55',
  './мозгуша/клиент.js',
  './мозгуша/клиент.js?v=56',
  './запуск-python.js',
  './среда-python.html',
  './codemirror/bundle.js?v=55',
  './хранение.js',
  './пространства.js',
  './vendor/shoelace-tree.js',
  './zip.js',
  './manifest.webmanifest',
  './знак.svg',
  './знак-шапки.svg',
  './icon-192.png',
  './icon-512.png',
];
const оболочка = new URL('./index.html', self.location).href;
const ресурсы = new Set(файлы.map(файл => new URL(файл, self.location).href));

self.addEventListener('install', событие => {
  self.skipWaiting();
  const запросы = файлы.map(файл => new Request(new URL(файл, self.location), { cache: 'reload' }));
  событие.waitUntil(caches.open(версия).then(кэш => кэш.addAll(запросы)));
});

self.addEventListener('activate', событие => {
  событие.waitUntil((async () => {
    const имена = await caches.keys();
    await Promise.all(имена
      .filter(имя => имя.startsWith(префикс) && имя !== версия)
      .map(имя => caches.delete(имя)));
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', событие => {
  const запрос = событие.request;
  if (запрос.method !== 'GET' || !запрос.url.startsWith(self.registration.scope)) return;

  const навигация = запрос.mode === 'navigate';
  const адрес = new URL(запрос.url);
  const главная = адрес.pathname === new URL(self.registration.scope).pathname
    || адрес.pathname === new URL(оболочка).pathname;
  if (навигация ? !главная : !ресурсы.has(запрос.url)) return;

  событие.respondWith((async () => {
    try {
      const ответ = await fetch(запрос, { cache: 'no-cache' });
      if (ответ.status < 500) return ответ;
      return (await caches.match(навигация ? оболочка : запрос, { cacheName: версия })) || ответ;
    } catch (ошибка) {
      const сохранённое = await caches.match(навигация ? оболочка : запрос, { cacheName: версия });
      if (сохранённое) return сохранённое;
      throw ошибка;
    }
  })());
});
