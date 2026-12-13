import './vendor/shoelace-tree.js';
import { base as mozgushaBase, storageKey as mozgushaInviteKey } from "./мозгуша/клиент.js";
import { база, состояние, черновикГотов, получитьЧерновик } from './хранение.js';

const byId = id => document.getElementById(id);
const input = byId('файл-редактора');
const field = byId('вводкода');
const saveCopy = byId('сохранить-копию-редактора');
const systemFiles = byId('проводник-редактора');
const systemFilesStatus = byId('состояние-проводника');
const closeFile = byId('закрыть-файл-редактора');
const studyOpened = byId('разобрать-файл-редактора');
const panel = byId('пространства-редактора');
const fileButton = byId('кнопка-файла-редактора');
const upload = byId('загрузить-файлы-редактора');
const githubButton = byId('показать-github-редактора');
const localButton = byId('показать-локальные-файлы');
const tree = byId('дерево-пространства');
const status = byId('состояние-файла-редактора');
const download = byId('скачать-файл-редактора');
const actions = byId('выбранный-локальный-файл');
const chosenPath = byId('путь-локального-файла');
const edit = byId('открыть-локальный-файл');
const study = byId('разобрать-локальный-файл');
const spaceKey = id => ['пространство', id];
const fileKey = (id, path) => ['файл-пространства', id, path];
const spaces = new Map();
const localize = message => window.ЯзыкШколы.t(message);
let draft;
let active;
let opened;
let picked;
let picking = 0;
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

function makeItem(name) {
  const item = document.createElement('sl-tree-item');
  item.textContent = name;
  item.setAttribute('data-оригинал', '');
  return item;
}

function renderTree() {
  tree.replaceChildren();
  byId('пустой-проводник').hidden = spaces.size > 0;
  byId('вернуться-в-черновик').hidden = !active && !получитьЧерновик();
  for (const space of spaces.values()) {
    const root = makeItem(space.name);
    root.dataset.тип = 'папка';
    root.title = space.name;
    const projectIsOpen = space.id === (picked?.id ?? active?.id);
    const currentPath = picked?.file.path ?? opened?.path;
    const build = () => {
      const branches = new Map([['', root]]);
      const paths = [...(space.folders || []), ...space.paths];
      for (const path of paths) {
        const parts = path.split('/');
        const name = parts.pop();
        let prefix = '';
        for (const folder of parts) {
          const parent = branches.get(prefix);
          prefix += folder + '/';
          if (branches.has(prefix)) continue;
          const item = makeItem(folder);
          item.dataset.тип = 'папка';
          item.expanded = projectIsOpen && Boolean(currentPath?.startsWith(prefix));
          parent.append(item);
          branches.set(prefix, item);
        }
        if (!name) continue;
        const item = makeItem(name);
        item.dataset.тип = 'файл';
        item.title = path;
        item.dataset.путь = path;
        item.dataset.проект = space.id;
        item.selected = projectIsOpen && currentPath === path;
        branches.get(prefix).append(item);
      }
    };
    if (projectIsOpen) {
      build();
      root.expanded = true;
    } else {
      root.lazy = true;
      root.addEventListener('sl-lazy-load', () => {
        build();
        root.lazy = false;
        root.expanded = true;
      }, { once: true });
    }
    tree.append(root);
  }
}

tree.addEventListener('sl-selection-change', async event => {
  const [item] = event.detail.selection;
  if (!item || item.dataset.тип !== 'файл') return;
  const { проект, путь } = item.dataset;
  if (picked?.id === проект && picked.file.path === путь) {
    chosenPath.scrollIntoView({ block: 'nearest' });
    return;
  }
  try {
    await selectLocal(проект, путь);
    chosenPath.scrollIntoView({ block: 'nearest' });
  } catch {
    reportFailure();
  }
});

async function selectLocal(id, path, record) {
  const request = ++picking;
  const file = record ?? await storage('readonly', store => store.get(fileKey(id, path)));
  if (request !== picking || !file) return;
  picked = { id, file };
  actions.hidden = false;
  chosenPath.textContent = file.path;
  edit.hidden = file.format === 'двоичный';
  study.hidden = edit.hidden || !window.ПросмотрКода.canStudy(file.blob.size);
  report(study.hidden ? localize(edit.hidden ? 'Этот формат можно скачать. Для урока выберите файл с кодом.' :
    'Этот файл можно открыть в редакторе. Для урока выберите текстовый файл до 512 КБ.') : '');
}

export function goToEditor() {
  if (panel.open) panel.close();
  const revealCode = () => byId('панель-исходника').scrollIntoView({ block: 'start' });
  if (byId('редактор').hidden) {
    window.addEventListener('hashchange', revealCode, { once: true });
    location.hash = 'редактор';
  } else {
    revealCode();
  }
}

edit.addEventListener('click', async () => {
  if (!picked) return;
  try {
    await openSpace(picked.id, picked.file.path);
    goToEditor();
  } catch { reportFailure(); }
});

async function studyLocal(id, path, source) {
  const space = spaces.get(id);
  const file = await storage('readonly', store => store.get(fileKey(id, path)));
  if (!file || file.format === 'двоичный' || !window.ПросмотрКода.canStudy(file.blob.size)) {
    throw new Error('Файл недоступен для урока');
  }
  const contents = source ?? file.snapshot?.код ?? file.text;
  if (source !== undefined && !window.ПросмотрКода.canStudy(new Blob([contents]).size)) {
    throw new Error('Для урока выберите текстовый файл до 512 КБ.');
  }
  window.ПросмотрКода.study({
    name: path,
    contents,
    session: id,
    catalog: space.paths.map(path => ({ path })),
    open: name => studyLocal(id, name),
    openEditor: async fragment => {
      if (fragment) await openLessonCopy(path, contents, fragment);
      else await openSpace(id, path);
      goToEditor();
    },
  });
}

study.addEventListener('click', async () => {
  if (!picked) return;
  try {
    await studyLocal(picked.id, picked.file.path);
    if (panel.open) panel.close();
  } catch { reportFailure(); }
});

byId('сохранить-локальный-файл').addEventListener('click', () => panel.close());

function show(next, file) {
  if (!active && next) draft = состояние();
  const previousFile = active?.id + '/' + opened?.path;
  active = next;
  opened = file;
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
    systemFiles.hidden = !opened;
    systemFilesStatus.hidden = true;
    closeFile.hidden = !opened;
    studyOpened.hidden = !opened || field.dataset.формат === 'двоичный'
      || !window.ПросмотрКода.canStudy(opened.blob.size);
    byId('перевести').disabled = field.dataset.формат === 'двоичный';
    byId('изурока').disabled = Boolean(active);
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
  fileRevisions.delete(space.id);
  fileChanges.set(space.id, (fileChanges.get(space.id) ?? 0) + 1);
  spaces.set(space.id, space);
  scheduleFileSync();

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
  const space = { id: crypto.randomUUID(), name, paths, folders: [...folders], selected, syncOwner: syncProfile?.owner };
  await storage('readwrite', store => {
    store.put(space, spaceKey(space.id));
    for (const [path, record] of records) store.put(record, fileKey(space.id, path));
  });
  addSpace(space);
  if (selected) await selectLocal(space.id, selected, records.get(selected));
  renderTree();
  if (selected) chosenPath.scrollIntoView({ block: 'nearest' });
  if (skipped) warnings.push(localize('Пропущено файлов') + ' · ' + skipped);
  report([localize('Файлы сохранены в «Моих файлах» на этом устройстве.'), status.textContent, ...warnings].filter(Boolean).join(' · '));
}

const ready = (async () => {
  await черновикГотов;
  const keys = IDBKeyRange.bound(['пространство'], ['пространство', []]);
  for (const space of await storage('readonly', store => store.getAll(keys))) addSpace(space);
  renderTree();
})();
ready.catch(reportFailure);

export async function openGitHubCopy(repository, ref, path, text, blob, fragment, revision, activate = true) {
  const id = 'github:' + repository.toLowerCase() + ':' + ref;
  const name = repository + ' · ' + ref;
  if (!fragment) return openReadCopy(id, name, path, text, blob, activate);
  return openFragment(id, name, path, fragment, revision);
}

export async function openLessonCopy(path, text, fragment) {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  const revision = Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, '0')).join('');
  if (fragment) return openFragment('lesson', 'Файлы из урока', path, fragment, revision);
  return openReadCopy('lesson:' + revision, 'Файлы из урока', path, text, new Blob([text]));
}

function openFragment(id, name, path, fragment, revision) {
  const lines = fragment.first + '–' + fragment.last;
  const key = JSON.stringify([id, path, revision, fragment.first, fragment.last]);
  return openReadCopy('fragment:' + key, name + ' · ' + path + ' · ' + lines, path, fragment.text, new Blob([fragment.text]));
}

async function openReadCopy(id, name, path, text, blob, activate = true) {
  await ready;
  const record = {
    path,
    blob,
    text,
    format: /\.(?:py|pyw|pyi)$/i.test(path) ? 'python' : 'текст',
  };
  let space;
  await storage('readwrite', store => {
    const request = store.get(spaceKey(id));
    request.onsuccess = () => {
      space = request.result || { id, name, paths: [], folders: [], syncOwner: syncProfile?.owner };
      if (activate || !space.selected) space.selected = path;
      if (!space.paths.includes(path)) {
        space.paths.push(path);
        space.paths.sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
        store.add(record, fileKey(id, path));
      }
      store.put(space, spaceKey(id));
    };
  });
  addSpace(space);
  if (activate) await openSpace(id, path);
  else renderTree();
}


fileButton.addEventListener('click', () => {
  panel.showModal();
  fileButton.setAttribute('aria-expanded', 'true');
  if (!picked && active && opened) selectLocal(active.id, opened.path, opened).catch(reportFailure);
});
panel.addEventListener('close', () => fileButton.setAttribute('aria-expanded', 'false'));
function showSource(github) {
  byId('уроки-github').hidden = !github;
  byId('локальные-файлы-редактора').hidden = github;
  githubButton.setAttribute('aria-expanded', String(github));
  localButton.setAttribute('aria-expanded', String(!github));
}

githubButton.addEventListener('click', () => showSource(true));
localButton.addEventListener('click', () => showSource(false));
upload.addEventListener('click', () => input.click());
byId('вернуться-в-черновик').addEventListener('click', async () => {
  if (!active) draft = получитьЧерновик() || draft;
  await openSpace('');
  panel.close();
});
input.addEventListener('change', async () => {
  const files = [...input.files];
  input.value = '';
  if (!files.length) return;
  showSource(false);
  report(localize('Загружаем файлы…'));
  upload.disabled = true;
  try {
    await ready;
    await importFiles(files);
  } catch {
    reportFailure();
  } finally {
    upload.disabled = false;
  }
});
field.addEventListener('input', () => {
  if (loading || !opened || opened.format === 'двоичный') return;
  const id = active.id;
  const file = opened;
  file.snapshot = состояние();
  const key = fileKey(id, file.path);
  storage('readwrite', store => store.put(file, key)).then(() => {
    fileRevisions.delete(id);
    fileChanges.set(id, (fileChanges.get(id) ?? 0) + 1);
    scheduleFileSync();
  }).catch(reportFailure);
});
const syncForm = byId("подключить-файлы");
const syncStatus = byId("синхронизация-файлов");
const syncCode = syncForm.elements.code;
const fileRevisions = new Map();
const fileChanges = new Map();
let syncProfile;
let syncBusy = false;
let syncAgain = false;
let syncTimer;
const fileSyncLimit = 100 * 1024 * 1024;
const fileSyncSession = "школа-кода:синхронизация-файлов";

async function digestText(text) {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, "0")).join("");
}
function encodeFile(blob) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result.split(",", 2)[1]);
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(blob);
  });
}
async function projectRequest(profile, id, body) {
  const address = new URL("/projects", mozgushaBase);
  if (id) address.searchParams.set("id", id);
  const headers = { Authorization: "Bearer " + profile.code };
  if (body) headers["Content-Type"] = "application/json";
  const response = await fetch(address, { method: body ? "POST" : "GET", headers, body,
    cache: "no-store", signal: AbortSignal.timeout(60000) });
  if (!response.ok) throw new Error(String(response.status));
  return response.json();
}
async function projectSnapshot(space) {
  const range = IDBKeyRange.bound(fileKey(space.id, ""), ["файл-пространства", space.id, []]);
  const records = await storage("readonly", store => store.getAll(range));
  let bytes = 0;
  const files = [];
  for (const { blob, ...record } of records) {
    bytes += blob.size;
    if (bytes > 70 * 1024 * 1024) throw new Error("413");
    const { snapshot, path, format } = record;
    files.push({ path, format, snapshot, type: blob.type, bytes: await encodeFile(blob) });
  }
  return { name: space.name, paths: files.map(file => file.path), folders: space.folders || [], files };
}
async function receiveProject(profile, id, space) {
  const { project, revision } = await projectRequest(profile, id);
  const target = space?.id ?? "cloud:" + profile.owner + ":" + id;
  const records = [];
  for (const { bytes, type, path, format, snapshot } of project.files) {
    const raw = Uint8Array.from(atob(bytes), char => char.charCodeAt(0));
    const record = await makeFile(path, new Blob([raw], { type }));
    record.format = format;
    record.snapshot = snapshot;
    records.push(record);
  }
  if (space && space.id === active?.id) return false;
  const linked = { id: target, name: project.name, paths: project.paths, folders: project.folders,
    selected: space?.selected ?? project.paths[0], syncOwner: profile.owner, cloudId: id, syncRevision: revision };
  await storage("readwrite", store => {
    for (const record of records) store.put(record, fileKey(target, record.path));
    store.put(linked, spaceKey(target));
  });
  addSpace(linked);
  fileRevisions.set(target, revision);
  return true;
}
async function linkProject(space, syncOwner, cloudId, syncRevision) {
  const link = { syncOwner, cloudId, syncRevision };
  await storage("readwrite", store => {
    const request = store.get(spaceKey(space.id));
    request.onsuccess = () => {
      if (request.result) store.put({ ...request.result, ...link }, spaceKey(space.id));
    };
  });
  Object.assign(spaces.get(space.id) ?? space, link);
}
async function syncProjects(profile) {
  await ready;
  const { projects } = await projectRequest(profile);
  let failure;
  let pending = false;
  for (const space of [...spaces.values()]) {
    if (space.syncOwner !== profile.owner && (space.syncOwner || !profile.includeExisting)) continue;
    try {
      const id = space.cloudId || await digestText(space.id);
      const remote = projects[id];
      let revision = fileRevisions.get(space.id);
      if (revision && revision === remote && space.syncOwner) {
        delete projects[id];
        continue;
      }
      const generation = fileChanges.get(space.id);
      const project = await projectSnapshot(space);
      revision = await digestText(JSON.stringify(project));
      if (generation === fileChanges.get(space.id)) fileRevisions.set(space.id, revision);
      if (remote && remote !== revision && revision === space.syncRevision) {
        if (!await receiveProject(profile, id, space)) pending = true;
      } else if (remote !== revision) {
        const body = JSON.stringify({ base: space.syncRevision ?? null, revision, project });
        if (new Blob([body]).size > fileSyncLimit) throw new Error("413");
        const saved = await projectRequest(profile, id, body);
        await linkProject(space, profile.owner, saved.id, saved.revision);
        if (saved.id !== id && remote) {
          delete projects[saved.id];
          await receiveProject(profile, id);
        }
      } else if (space.syncRevision !== revision || !space.syncOwner) {
        await linkProject(space, profile.owner, id, revision);
      }
      delete projects[id];
    } catch (error) {
      failure ??= error;
      if (error.message === "401") throw error;
    }
  }
  for (const id of Object.keys(projects)) {
    await receiveProject(profile, id);
  }
  renderTree();
  if (failure) throw failure;
  return pending;
}
function scheduleFileSync(delay = 1500) {
  if (!syncProfile) return;
  if (syncBusy) {
    syncAgain = true;
    return;
  }
  clearTimeout(syncTimer);
  syncTimer = setTimeout(runFileSync, delay);
}
async function runFileSync() {
  if (syncBusy || !syncProfile) return;
  const profile = syncProfile;
  syncBusy = true;
  byId("отключить-синхронизацию-файлов").disabled = true;
  syncStatus.textContent = localize("Синхронизация…");
  try {
    const pending = await syncProjects(profile);
    profile.includeExisting = false;
    sessionStorage.setItem(fileSyncSession, profile.code);
    syncStatus.textContent = localize(pending
      ? "На другом устройстве есть изменения. Закройте открытый файл для обновления."
      : "Файлы синхронизированы.");
  } catch (error) {
    if (error.message === "401") {
      syncProfile = undefined;
      sessionStorage.removeItem(fileSyncSession);
      syncStatus.textContent = localize("Проверьте код приглашения.");
    } else {
      syncStatus.textContent = localize(["413", "507"].includes(error.message)
        ? "Часть файлов осталась на устройстве: превышен лимит хранилища."
        : "Синхронизация недоступна. Локальные файлы сохранены.");
    }
  } finally {
    syncBusy = false;
    byId("отключить-синхронизацию-файлов").disabled = false;
    const delay = syncAgain ? 1500 : 45000;
    syncAgain = false;
    if (syncProfile && !document.hidden) scheduleFileSync(delay);
  }
}
syncForm.addEventListener("submit", async event => {
  event.preventDefault();
  if (syncBusy) return;
  const code = syncCode.value.trim() || sessionStorage.getItem(mozgushaInviteKey);
  if (!code) {
    syncStatus.textContent = localize("Введите свой код приглашения.");
    syncCode.focus();
    return;
  }
  syncProfile = { code, owner: await digestText(code), includeExisting: true };
  await runFileSync();
  if (syncProfile) syncCode.value = "";
});
byId("отключить-синхронизацию-файлов").addEventListener("click", () => {
  syncProfile = undefined;
  clearTimeout(syncTimer);
  sessionStorage.removeItem(fileSyncSession);
  syncStatus.textContent = localize("Синхронизация отключена.");
});
const savedFileCode = sessionStorage.getItem(fileSyncSession);
if (savedFileCode) {
  digestText(savedFileCode).then(owner => {
    if (!syncProfile) syncProfile = { code: savedFileCode, owner, includeExisting: false };
    scheduleFileSync(0);
  });
}
window.addEventListener("online", () => scheduleFileSync(0));
document.addEventListener("visibilitychange", () => {
  if (!document.hidden) scheduleFileSync(0);
});
async function downloadCopy(blob, path, onDownload) {
  const name = path.split('/').pop();
  if (typeof window.showSaveFilePicker === 'function') {
    let handle;
    try {
      handle = await window.showSaveFilePicker({ suggestedName: name });
    } catch (error) {
      if (error.name === 'AbortError') return;
      if (!['SecurityError', 'NotAllowedError'].includes(error.name)) {
        reportFailure();
        return;
      }
    }
    if (handle) {
      let writer;
      try {
        writer = await handle.createWritable();
        await writer.write(blob);
        await writer.close();
      } catch {
        await writer?.abort().catch(() => {});
        reportFailure();
      }
      return;
    }
  }
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = name;
  link.click();
  onDownload?.();
  setTimeout(() => URL.revokeObjectURL(url), 30000);
}
download.addEventListener('click', () => {
  if (picked) downloadCopy(picked.file.blob, picked.file.path);
});
function editorCopy() {
  const blob = opened?.format === 'двоичный' ? opened.blob : new Blob([field.value], { type: 'text/plain;charset=utf-8' });
  const path = opened?.path || byId('имя-файла-редактора').textContent || 'main.py';
  return { blob, path };
}
saveCopy.addEventListener('click', () => {
  const { blob, path } = editorCopy();
  downloadCopy(blob, path);
});
systemFiles.addEventListener('click', async () => {
  if (!opened) return;
  const { blob, path } = editorCopy();
  const file = new File([blob], path.split('/').pop(), { type: opened.blob.type || blob.type });
  const share = { files: [file] };
  systemFilesStatus.hidden = true;
  if (typeof window.showSaveFilePicker !== 'function' && typeof navigator.share === 'function' && navigator.canShare?.(share)) {
    try {
      await navigator.share(share);
      return;
    } catch (error) {
      if (error.name === 'AbortError') return;
    }
  }
  await downloadCopy(blob, path, () => {
    systemFilesStatus.textContent = localize('Откройте скачанную копию в «Загрузках» браузера.');
    systemFilesStatus.hidden = false;
  });
});
studyOpened.addEventListener('click', async () => {
  if (!active || !opened) return;
  studyOpened.disabled = true;
  try {
    await studyLocal(active.id, opened.path, field.value);
    studyOpened.closest('dialog')?.close();
  } catch (error) {
    report(localize(error.message));
  } finally {
    studyOpened.disabled = false;
  }
});
closeFile.addEventListener('click', () => {
  navigation++;
  show(undefined, undefined);
});
