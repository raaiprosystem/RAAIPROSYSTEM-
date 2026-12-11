(() => {
  const panel = document.getElementById('уроки-github');
  const form = panel.querySelector('form');
  const status = panel.querySelector('[data-github-status]');
  const workspace = panel.querySelector('[data-github-workspace]');
  const tree = panel.querySelector('[data-github-tree]');
  const repositorySettings = panel.querySelector('[data-github-repository]');
  const previewArea = panel.querySelector('[data-github-preview]');
  const path = panel.querySelector('[data-github-path]');
  const preview = panel.querySelector('pre');
  const raw = preview.querySelector('code');
  const lesson = panel.querySelector('[data-github-lesson]');
  const edit = panel.querySelector('[data-github-edit]');
  const save = panel.querySelector('[data-github-save]');
  const external = panel.querySelector('[data-github-source]');
  const editSelection = panel.querySelector('[data-github-edit-selection]');
  const lessonSelection = panel.querySelector('[data-github-lesson-selection]');
  const selectionReader = window.ПросмотрКода.watchSelection(raw, selected => {
    editSelection.hidden = !selected || edit.hidden;
    lessonSelection.hidden = !selected || lesson.hidden;
  });
  const advice = panel.querySelector('[data-github-advice]');
  const proposed = panel.querySelector('[data-github-proposed]');
  const maxBytes = 512 * 1024;
  const shaPattern = /^[a-f0-9]{40}$/i;
  const canStudy = (name, bytes, contents) => window.ПросмотрКода.canStudy(name, bytes, contents);
  let active;
  let started = false;

  function parseRepository(value) {
    const url = new URL(value.trim());
    const parts = url.pathname.split('/').filter(Boolean);
    if (url.origin !== 'https://github.com' || url.username || url.password || parts.length !== 2) {
      throw new Error('Вставьте ссылку на репозиторий GitHub, например https://github.com/owner/project.');
    }
    parts[1] = parts[1].replace(/\.git$/i, '');
    if (parts.some(part => !/^[\w.-]+$/.test(part) || part === '.' || part === '..')) {
      throw new Error('Проверьте имя владельца и репозитория в ссылке.');
    }
    return parts.join('/');
  }

  async function github(state, endpoint) {
    const response = await fetch('https://api.github.com/repos/' + state.repository + endpoint, {
      signal: state.controller.signal,
      headers: { Accept: 'application/vnd.github+json' }
    });
    if (response.status === 404) throw new Error('GitHub не нашёл публичный репозиторий, ветку или файл. Проверьте ссылку и ветку.');
    if (response.status === 403 || response.status === 429) throw new Error('GitHub ограничил запросы. Попробуйте позже или откройте репозиторий на GitHub.');
    if (response.status === 409) throw new Error('В репозитории пока нет файлов.');
    if (!response.ok) throw new Error('GitHub вернул ошибку ' + response.status + '.');
    return response.json();
  }

  function indexTree(entries) {
    const folders = new Map();
    for (const entry of entries) {
      const slash = entry.path.lastIndexOf('/');
      const parent = entry.path.slice(0, Math.max(0, slash));
      if (!folders.has(parent)) folders.set(parent, []);
      folders.get(parent).push(entry);
    }
    for (const children of folders.values()) {
      children.sort((a, b) => Number(b.type === 'tree') - Number(a.type === 'tree') ||
        a.path.localeCompare(b.path, undefined, { numeric: true }));
    }
    return folders;
  }

  function sourceURL(state, file, kind) {
    return 'https://github.com/' + state.repository + '/' + kind + '/' +
      encodeURIComponent(state.ref) + '/' + file.split('/').map(encodeURIComponent).join('/');
  }

  async function selectFile(state, entry, button, openInLesson = false) {
    if (active !== state) return;
    const selection = ++state.selection;
    state.selected?.removeAttribute('aria-current');
    state.selected = button;
    button?.setAttribute('aria-current', 'true');
    const name = entry.originalPath || entry.path;
    path.textContent = name;
    previewArea.hidden = false;
    if (button) path.focus();
    preview.hidden = true;
    raw.textContent = '';
    lesson.hidden = true;
    edit.hidden = save.hidden = true;
    selectionReader.reset();
    external.href = entry.type === 'commit'
      ? sourceURL(state, name.split('/').slice(0, -1).join('/'), 'tree')
      : sourceURL(state, name, 'blob');
    external.hidden = false;
    status.textContent = 'Открываем ' + name + '…';
    try {
      if (entry.type !== 'blob' || entry.mode === '120000') {
        throw new Error('Эту ссылку можно открыть в репозитории на GitHub.');
      }
      if (entry.size > maxBytes) throw new Error('Файл больше 512 КБ. Откройте его на GitHub.');
      let file = state.files.get(name);
      if (!file) {
        if (!shaPattern.test(entry.sha)) throw new Error('GitHub вернул неверный идентификатор файла.');
        const blob = await github(state, '/git/blobs/' + entry.sha);
        if (blob.encoding !== 'base64' || blob.size > maxBytes) {
          throw new Error('Предпросмотр недоступен. Откройте файл на GitHub.');
        }
        try {
          const bytes = Uint8Array.from(atob(blob.content), character => character.charCodeAt(0));
          const contents = new TextDecoder('utf-8', { fatal: true }).decode(bytes);
          if (contents.includes('\0')) throw new Error();
          file = { contents, blob: new Blob([bytes]) };
        } catch {
          throw new Error('Предпросмотр доступен для текста UTF-8. Откройте этот файл на GitHub.');
        }
        if (state.files.size >= 16) state.files.delete(state.files.keys().next().value);
        state.files.set(name, file);
      }
      if (active !== state || state.selection !== selection) return;
      const { contents, blob } = file;
      window.ПросмотрКода.show(raw, name, contents);
      edit.hidden = false;
      const openEditor = async fragment => {
        const { openGitHubCopy } = await import('./пространства.js');
        await openGitHubCopy(state.repository, state.ref, name, contents, blob, fragment, entry.sha);
        panel.closest('dialog').close();
        if (document.getElementById('редактор').hidden) location.hash = 'редактор';
      };
      const activateEditor = async (button, fragment) => {
        button.disabled = true;
        try {
          await openEditor(fragment);
        } catch {
          status.textContent = window.ЯзыкШколы.t('Не удалось прочитать или сохранить файлы на этом устройстве.');
        } finally {
          button.disabled = false;
        }
      };
      edit.onclick = () => void activateEditor(edit);
      save.hidden = false;
      save.onclick = async () => {
        save.disabled = true;
        try {
          const { openGitHubCopy } = await import('./пространства.js');
          await openGitHubCopy(state.repository, state.ref, name, contents, blob, undefined, entry.sha, false);
          if (active === state && state.selection === selection) {
            status.textContent = window.ЯзыкШколы.t('Файлы сохранены в «Моих файлах» на этом устройстве.');
          }
        } catch {
          if (active === state && state.selection === selection) {
            status.textContent = window.ЯзыкШколы.t('Не удалось прочитать или сохранить файлы на этом устройстве.');
          }
        } finally {
          save.disabled = false;
        }
      };
      editSelection.onclick = () => {
        const fragment = selectionReader.get();
        if (fragment) void activateEditor(editSelection, fragment);
      };
      preview.hidden = false;
      status.textContent = 'Открыт файл ' + name + '.';
      if (canStudy(name, blob.size, contents)) {
        const showLesson = fragment => window.ПросмотрКода.study({
          name, contents, session: state, fragment, openEditor,
          catalog: [...state.entries.values()].filter(item => item.type === 'blob'
            && canStudy(item.path, item.size ?? 0, item.path === name ? contents : undefined)),
          open: file => {
            const target = state.entries.get(file);
            if (target) selectFile(state, target, undefined, true);
          },
        });
        lesson.hidden = false;
        const activateLesson = fragment => {
          panel.closest('dialog').close();
          showLesson(fragment);
        };
        lesson.onclick = () => activateLesson();
        lessonSelection.onclick = () => {
          const fragment = selectionReader.get();
          if (fragment) activateLesson(fragment);
        };
        if (openInLesson) showLesson();
      }
    } catch (error) {
      if (active === state && state.selection === selection) status.textContent = error.message;
    }
  }

  function renderTree(state, target, folders, parent = '') {
    target.replaceChildren();
    for (const entry of folders.get(parent) || []) {
      const item = document.createElement('li');
      const name = entry.path.split('/').at(-1);
      if (entry.type === 'tree') {
        const details = document.createElement('details');
        const label = document.createElement('summary');
        const children = document.createElement('ul');
        label.textContent = name;
        label.title = entry.path;
        let loaded = false;
        details.addEventListener('toggle', async () => {
          if (!details.open || loaded || active !== state) return;
          loaded = true;
          try {
            if (state.truncated && !folders.has(entry.path)) {
              if (!shaPattern.test(entry.sha)) throw new Error('GitHub вернул неверный идентификатор папки.');
              const response = await github(state, '/git/trees/' + entry.sha);
              if (response.truncated) throw new Error('Список этой папки слишком велик. Откройте её на GitHub.');
              const nested = response.tree.map(child => ({ ...child, path: entry.path + '/' + child.path }));
              folders.set(entry.path, indexTree(nested).get(entry.path) || []);
              for (const child of nested) state.entries.set(child.path, child);
            }
            if (active === state) renderTree(state, children, folders, entry.path);
          } catch (error) {
            if (active !== state) return;
            loaded = false;
            const message = document.createElement('li');
            message.textContent = error.message;
            children.replaceChildren(message);
          }
        });
        details.append(label, children);
        item.append(details);
      } else {
        const button = document.createElement('button');
        button.type = 'button';
        button.textContent = name;
        button.title = entry.path;
        button.onclick = () => selectFile(state, entry, button);
        item.append(button);
      }
      target.append(item);
    }
  }

  function describeStructure(state, entries) {
    const list = advice.querySelector('ul');
    const summary = advice.querySelector('p');
    proposed.hidden = true;
    proposed.open = false;
    proposed.querySelector('ul').replaceChildren();
    advice.hidden = false;
    list.replaceChildren();
    const add = text => {
      const item = document.createElement('li');
      item.textContent = text;
      list.append(item);
    };
    if (state.truncated) {
      summary.textContent = 'GitHub отдаёт этот репозиторий по папкам. Для плана компоновки нужно полное дерево.';
      return;
    }
    const names = new Set(entries.map(entry => entry.path));
    if (!entries.some(entry => /\.pyi?$/.test(entry.path)) &&
        !names.has('pyproject.toml') && !names.has('setup.py')) {
      summary.textContent = 'В дереве нет файлов Python или конфигурации Python-проекта.';
      return;
    }
    summary.textContent = 'Рекомендации рассчитаны по именам и путям файлов. Они показывают, что и зачем менять.';
    const packaging = names.has('pyproject.toml') || names.has('setup.py') || names.has('setup.cfg');
    if (names.has('pyproject.toml')) add('pyproject.toml в корне — здесь задают метаданные проекта и настройки сборки.');
    else if (packaging) add('Для конфигурации сборки используйте pyproject.toml в корне. Перенос настроек зависит от инструмента сборки.');
    else add('Если проект нужно устанавливать как пакет, начните с pyproject.toml. Для отдельного скрипта это необязательно.');
    if (!entries.some(entry => /^readme(?:\.[^/]+)?$/i.test(entry.path))) {
      add('Добавьте в корень README с назначением проекта и командами запуска.');
    }
    const generated = /(?:^|\/)(?:__pycache__|\.venv)(?:\/|$)|\.py[co]$/;
    const ignored = entries.filter(entry => generated.test(entry.path));
    if (ignored.length) add('Уберите из Git окружение и кэш Python. Добавьте .venv/, __pycache__/ и *.pyc в .gitignore.');
    const candidates = entries.filter(entry => /^[A-Za-z_]\w*\/__init__\.py$/.test(entry.path))
      .map(entry => entry.path.split('/')[0])
      .filter(name => !['test', 'tests', 'docs', 'examples', 'scripts'].includes(name));
    const nestedProjects = entries.some(entry => /\/(?:pyproject\.toml|setup\.py|setup\.cfg)$/.test(entry.path));
    const move = packaging && candidates.length === 1 && !names.has('src') && !nestedProjects ? candidates[0] : '';
    if (move) add('Вариант src layout: ' + move + '/ → src/' + move + '/. После переноса настройте поиск пакета в инструменте сборки и установите проект.');
    else if (entries.some(entry => /^src\/[^/]+\/.*\.pyi?$/.test(entry.path))) {
      add('Код пакета лежит в src/. Установка проекта делает такой пакет доступным для импорта.');
    } else {
      add('Для этой структуры автоматический перенос пакета не предлагается.');
    }
    if (move || ignored.length) {
      const planned = entries.filter(entry => !generated.test(entry.path)).map(entry =>
        move && (entry.path === move || entry.path.startsWith(move + '/'))
          ? { ...entry, path: 'src/' + entry.path, originalPath: entry.path }
          : entry
      );
      if (move) planned.push({ path: 'src', type: 'tree' });
      proposed.hidden = false;
      renderTree(state, proposed.querySelector('ul'), indexTree(planned));
    }
  }

  async function openRepository() {
    started = true;
    active?.controller.abort();
    active = undefined;
    workspace.hidden = true;
    status.textContent = 'Загружаем дерево GitHub…';
    let state;
    try {
      let repository;
      try {
        repository = parseRepository(form.elements.repository.value);
      } catch (error) {
        if (error instanceof TypeError) throw new Error('Введите полную ссылку на репозиторий GitHub.');
        throw error;
      }
      state = { repository, controller: new AbortController(), selection: 0, files: new Map() };
      active = state;
      const ref = form.elements.ref.value.trim() || (await github(state, '')).default_branch;
      const endpoint = '/git/trees/' + encodeURIComponent(ref);
      let result = await github(state, endpoint + '?recursive=1');
      state.ref = ref;
      state.truncated = result.truncated;
      if (state.truncated) {
        if (!shaPattern.test(result.sha)) throw new Error('GitHub вернул неверный идентификатор дерева.');
        result = await github(state, '/git/trees/' + result.sha);
        if (result.truncated) throw new Error('Корневых файлов слишком много для GitHub API. Откройте репозиторий на GitHub.');
      }
      if (active !== state) return;
      state.entries = new Map(result.tree.map(entry => [entry.path, entry]));
      renderTree(state, tree, indexTree(result.tree));
      repositorySettings.open = false;
      previewArea.hidden = true;
      preview.hidden = true;
      lesson.hidden = true;
      edit.hidden = save.hidden = true;
      selectionReader.reset();
      external.hidden = true;
      describeStructure(state, result.tree);
      workspace.hidden = false;
      status.textContent = repository + ' · ' + ref + (state.truncated ? ' · загрузка по папкам' :
        ' · файлов: ' + result.tree.filter(entry => entry.type !== 'tree').length);
    } catch (error) {
      if (active === state) status.textContent = error.message;
    }
  }

  form.addEventListener('submit', event => {
    event.preventDefault();
    openRepository();
  });
  if ('IntersectionObserver' in window) {
    const observer = new IntersectionObserver(records => {
      if (!records.some(record => record.isIntersecting)) return;
      observer.disconnect();
      if (!started) openRepository();
    });
    observer.observe(panel);
  }
})();
