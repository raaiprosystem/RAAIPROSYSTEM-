const префикс = 'raaiprosystem-';
const версия = префикс + 'v24';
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
  './уроки-из-файлов.js',
  './проверка-python.js',
  './анализатор-python/lezer-python.js',
  './хранение.js',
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
  событие.waitUntil(caches.open(версия).then(кэш => кэш.addAll(файлы)));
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

  if (запрос.mode === 'navigate') {
    событие.respondWith(caches.open(версия).then(async кэш => {
      return (await кэш.match(оболочка)) || fetch(запрос);
    }));
  } else if (ресурсы.has(запрос.url)) {
    событие.respondWith(caches.open(версия).then(async кэш => {
      return (await кэш.match(запрос)) || fetch(запрос);
    }));
  }
});
