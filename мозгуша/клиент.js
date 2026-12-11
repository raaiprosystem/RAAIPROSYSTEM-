const base = 'https://raaiprosystem-mozgusha.duckdns.org:28443';
const storageKey = 'школа-кода:мозгуша:приглашение';
const mounted = new WeakMap();

function button(label, action) {
  const item = document.createElement('button');
  item.type = 'button';
  item.textContent = label;
  item.addEventListener('click', action);
  return item;
}

function showDiagnostics(target, diagnostics) {
  const rows = diagnostics.map(diagnostic => {
    const row = document.createElement('li');
    const heading = document.createElement('strong');
    heading.textContent = 'Строка ' + diagnostic.line + ' · ' + diagnostic.code;
    row.append(heading, ' — ' + diagnostic.message);
    if (diagnostic.explanation && diagnostic.explanation !== diagnostic.message) {
      const explanation = document.createElement('p');
      explanation.lang = 'en';
      explanation.textContent = diagnostic.explanation;
      row.append(explanation);
    }
    return row;
  });
  const result = document.createElement('ul');
  result.append(...rows);
  target.replaceChildren(rows.length ? result : 'Замечаний нет.');
}

export function mountMozgusha(host, source, key = host) {
  if (mounted.has(host)) {
    const current = mounted.get(host);
    if (current.key === key) return;
    current.key = key;
    current.source = source;
    current.result.replaceChildren();
    current.status.textContent = '';
    current.request?.abort();
    return;
  }
  const panel = document.createElement('details');
  const label = document.createElement('summary');
  label.textContent = 'Мозгуша';
  const invite = document.createElement('input');
  invite.type = 'password';
  invite.autocomplete = 'off';
  invite.placeholder = 'Код приглашения';
  invite.setAttribute('aria-label', 'Код приглашения Мозгуши');
  const status = document.createElement('p');
  status.setAttribute('role', 'status');
  const result = document.createElement('div');
  const state = { key, source, status, result, request: null };
  mounted.set(host, state);

  async function request(route, payload) {
    const code = invite.value.trim() || sessionStorage.getItem(storageKey);
    if (!code) {
      status.textContent = 'Введите свой код приглашения.';
      invite.focus();
      return;
    }
    state.request?.abort();
    const controller = new AbortController();
    state.request = controller;
    status.textContent = 'Мозгуша отвечает…';
    result.replaceChildren();
    try {
      const response = await fetch(base + route, {
        method: payload ? 'POST' : 'GET',
        headers: {
          Authorization: 'Bearer ' + code,
          ...(payload && { 'Content-Type': 'application/json' }),
        },
        body: payload ? JSON.stringify(payload) : undefined,
        signal: controller.signal,
        cache: 'no-store',
      });
      if (response.status === 401) {
        sessionStorage.removeItem(storageKey);
        status.textContent = 'Проверьте код приглашения.';
        return;
      }
      if (!response.ok) {
        status.textContent = response.status === 413 ? 'Файл слишком большой для разбора.'
          : response.status === 429 ? 'Мозгуша занята. Попробуйте чуть позже.'
          : 'Разбор пока недоступен.';
        return;
      }
      const data = await response.json();
      if (controller.signal.aborted) return;
      sessionStorage.setItem(storageKey, code);
      invite.value = '';
      status.textContent = payload ? 'Разбор сохранён в Вашей истории.' : '';
      if (payload) {
        showDiagnostics(result, data.diagnostics);
      } else {
        for (const entry of data.history) {
          const record = document.createElement('details');
          const header = document.createElement('summary');
          header.textContent = new Date(entry.created.replace(' ', 'T') + 'Z').toLocaleString('ru');
          const content = document.createElement('div');
          showDiagnostics(content, entry.diagnostics);
          record.append(header, content);
          result.append(record);
        }
        if (!data.history.length) status.textContent = 'В истории пока нет разборов.';
      }
    } catch (error) {
      if (error.name !== 'AbortError') status.textContent = 'Мозгуша пока недоступна.';
    }
  }

  panel.append(label, invite, button('Разобрать код', () => {
    const source = state.source();
    if (source.trim()) request('/analyze', { source });
    else status.textContent = 'Добавьте код для разбора.';
  }), button('Моя история', () => request('/history')), status, result);
  host.append(panel);
}
