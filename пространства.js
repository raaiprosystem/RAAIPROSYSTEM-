import { база, состояние, черновикГотов } from './хранение.js';

const byId = id => document.getElementById(id);
const input = byId('файл-редактора');
const field = byId('вводкода');
const panel = byId('пространства-редактора');
const select = byId('выбор-пространства');
const tree = byId('дерево-пространства');
const status = byId('состояние-файла-редактора');
const download = byId('скачать-файл-редактора');
const activeKey = 'школа-кода:пространство';
const spaceKey = id => ['пространство', id];
const fileKey = (id, path) => ['файл-пространства', id, path];
const spaces = new Map();
const localize = message => window.ЯзыкШколы.t(message);
let draft;
let active;
let opened;
let loading = false;
let navigation = 0;

async function storage(mode, action) {
  const db = await база;
  const transaction = db.transaction('файлы', mode);
  return new Promise((resolve, reject) => {
    const request = action(transaction.objectStore('файлы'));
    transaction.oncomplete = () => resolve(request?.result);
    transaction.onabort = () => reject(transaction.error);
  });
}

function report(message = '') {
  status.textContent = message;
  status.hidden = !message;
}

function reportFailure() {
  report(localize('Не удалось прочитать или сохранить файлы на этом устройстве.'));
}

function label(id, value) {
  const node = byId(id);
  node.textContent = value;
}

async function makeFile(path, blob) {
  let text = null;
  if (blob.size <= 10 * 1024 * 1024 && !/\.zip$/i.test(path)) {
    const bytes = new Uint8Array(await blob.arrayBuffer());
    let encoding = 'utf-8';
    if (bytes[0] === 255 && bytes[1] === 254) encoding = 'utf-16le';
    if (bytes[0] === 254 && bytes[1] === 255) encoding = 'utf-16be';
    if (/\.py(?:w|i)?$/i.test(path) && encoding === 'utf-8') {
      const header = new TextDecoder().decode(bytes.subarray(0, 512)).split('\n', 2);
      const cookie = header.map(line => line.match(/^[ \t\f]*#.*?coding[:=][ \t]*([-\w.]+)/i)?.[1]).find(Boolean);
      if (cookie) encoding = /^(?:cp1251|windows-1251)$/i.test(cookie) ? 'windows-1251' : cookie;
    }
    try {
      const decoded = new TextDecoder(encoding, { fatal: true }).decode(bytes);
      if (!/[\x00-\x08\x0e-\x1f]/.test(decoded)) text = decoded;
    } catch {
      // Неизвестная кодировка. Сохраняем исходные байты.
    }
  }
  return {
    path,
    blob,
    text,
    format: text === null ? 'двоичный' : /\.(?:py|pyw|pyi)$/i.test(path) ? 'python' : 'текст',
  };
}

function renderTree() {
  tree.replaceChildren();
  if (!active) return;
  const branches = new Map([['', tree]]);
  for (const path of [...(active.folders || []), ...active.paths]) {
    const parts = path.split('/');
    const name = parts.pop();
    let prefix = '';
    for (const folder of parts) {
      const list = branches.get(prefix);
      prefix += folder + '/';
      if (branches.has(prefix)) continue;
      const item = document.createElement('li');
      const details = document.createElement('details');
      details.open = Boolean(opened?.path.startsWith(prefix));
      const summary = document.createElement('summary');
      summary.textContent = folder + '/';
      summary.setAttribute('data-оригинал', '');
      const children = document.createElement('ul');
      details.append(summary, children);
      item.append(details);
      list.append(item);
      branches.set(prefix, children);
    }
    if (!name) continue;
    const item = document.createElement('li');
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = name;
    button.title = path;
    button.setAttribute('data-оригинал', '');
    if (path === opened?.path) button.setAttribute('aria-current', 'true');
    button.addEventListener('click', () => openSpace(active.id, path).catch(reportFailure));
    item.append(button);
    branches.get(prefix).append(item);
  }
}

function show(next, file) {
  if (!active && next) draft = состояние();
  const previousFile = active?.id + '/' + opened?.path;
  active = next;
  opened = file;
  select.value = active?.id || '';
  try { localStorage.setItem(activeKey, select.value); } catch {}
  loading = true;
  try {
    const snapshot = active
      ? file?.snapshot || { код: file?.text || '', имя: file?.path || active.name }
      : draft || состояние();
    field.dataset.пространство = active?.id || '';
    field.dataset.формат = file?.format || 'python';
    field.dataset.файл = file?.path || '';
    byId('панель-исходника').dataset.формат = field.dataset.формат;
    label('имя-файла-редактора', snapshot.имя);
    field.readOnly = file?.format === 'двоичный';
    field.value = snapshot.код;
    field.setSelectionRange(snapshot.начало ?? 0, snapshot.конец ?? 0, snapshot.направление);
    field.scrollTop = 0;
    field.scrollLeft = 0;
    field.dispatchEvent(new Event('input'));
    if (previousFile !== active?.id + '/' + opened?.path) {
      window.dispatchEvent(new Event('raaiprosystem:файл-редактора'));
    }
    byId('перевести').disabled = field.dataset.формат !== 'python';
    byId('изурока').disabled = Boolean(active);
    download.hidden = file?.format !== 'двоичный';
    report(file?.format === 'двоичный' ? localize('Исходные байты сохранены. Файл можно скачать.') : '');
    renderTree();
  } finally {
    loading = false;
  }
}

async function openSpace(id, path) {
  const request = ++navigation;
  const space = spaces.get(id);
  const selected = path || space?.selected;
  const file = selected && await storage('readonly', store => store.get(fileKey(id, selected)));
  if (request !== navigation) return;
  show(space, file);
  if (space && selected && space.selected !== selected) {
    space.selected = selected;
    await storage('readwrite', store => store.put(space, spaceKey(id)));
  }
}

function addSpace(space) {
  spaces.set(space.id, space);
  const option = new Option(space.name, space.id);
  option.setAttribute('data-оригинал', '');
  select.add(option);
}

async function importFiles(files) {
  const records = new Map();
  const warnings = [];
  const folders = new Set();
  let expanded = 0;
  let skipped = 0;
  async function add(path, blob) {
    let unique = path;
    let suffix = 2;
    while (records.has(unique)) {
      const slash = path.lastIndexOf('/') + 1;
      unique = path.slice(0, slash) + suffix++ + '/' + path.slice(slash);
    }
    records.set(unique, await makeFile(unique, blob));
  }

  for (const file of files) {
    if (!/\.zip$/i.test(file.name)) {
      await add(file.name, file);
      continue;
    }
    const prefix = files.length > 1 ? file.name + '/' : '';
    try {
      const { unpack } = await import('./zip.js');
      await unpack(file, async (path, size, read) => {
        if (expanded + size > 64 * 1024 * 1024 || records.size >= 3000) {
          throw new Error('достигнут предел распаковки');
        }
        expanded += size;
        try {
          await add(prefix + path, new Blob([await read()]));
        } catch {
          skipped++;
        }
      }, () => skipped++, path => {
        const directory = path.endsWith('/');
        const safe = !path.includes('\0') && !/^[a-z]:/i.test(path) &&
          (directory ? path.slice(0, -1) : path).split('/').every(part => part && part !== '.' && part !== '..');
        if (!safe) skipped++;
        if (safe && directory) folders.add(prefix + path);
        return safe && !directory;
      });
    } catch (error) {
      warnings.push(file.name + ' · ' + error.message);
    }
    await add(file.name, file);
  }

  const paths = [...records.keys()].sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
  const selected = paths.find(path => records.get(path).format === 'python') ||
    paths.find(path => records.get(path).format === 'текст') || paths[0];
  const name = files.length > 1 ? files[0].name + ' +' + (files.length - 1) : files[0].name.replace(/\.zip$/i, '') || files[0].name;
  const space = { id: crypto.randomUUID(), name, paths, folders: [...folders], selected };
  await storage('readwrite', store => {
    store.put(space, spaceKey(space.id));
    for (const [path, record] of records) store.put(record, fileKey(space.id, path));
  });
  addSpace(space);
  await openSpace(space.id);
  if (skipped) warnings.push(localize('Пропущено файлов') + ' · ' + skipped);
  if (warnings.length) report(warnings.join(' · '));
}

const ready = (async () => {
  await черновикГотов;
  const keys = IDBKeyRange.bound(['пространство'], ['пространство', []]);
  for (const space of await storage('readonly', store => store.getAll(keys))) addSpace(space);
  let id;
  try { id = localStorage.getItem(activeKey); } catch {}
  if (spaces.has(id)) {
    panel.open = true;
    await openSpace(id);
  }
})();
ready.catch(reportFailure);

byId('кнопка-файла-редактора').addEventListener('click', () => input.click());
input.addEventListener('change', async () => {
  const files = [...input.files];
  input.value = '';
  if (!files.length) return;
  panel.open = true;
  report(localize('Загружаем файлы…'));
  byId('кнопка-файла-редактора').disabled = true;
  try {
    await ready;
    await importFiles(files);
  } catch {
    reportFailure();
  } finally {
    byId('кнопка-файла-редактора').disabled = false;
  }
});
select.addEventListener('change', () => openSpace(select.value).catch(reportFailure));
field.addEventListener('input', () => {
  if (loading || !opened || opened.format === 'двоичный') return;
  const id = active.id;
  const file = opened;
  file.snapshot = состояние();
  const key = fileKey(id, file.path);
  storage('readwrite', store => store.put(file, key)).catch(reportFailure);
});
download.addEventListener('click', () => {
  if (!opened) return;
  const url = URL.createObjectURL(opened.blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = opened.path.split('/').pop();
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 30000);
});
