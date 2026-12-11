const ссылки = [...document.querySelectorAll('[data-раздел]')];
const язык = document.getElementById('исходный');
const языки = [...document.querySelectorAll('[data-язык]')];
const кнопкаЯзыка = document.getElementById('кнопка-языка');
const кнопкаЦветов = document.getElementById('кнопка-цветов');
const подокна = [...document.querySelectorAll('[data-подокно]')];
const возврат = document.getElementById('вернуться-к-коду');
const звук = document.getElementById('звук');
let аудио;

function открытьПодокно(выбранная) {
  for (const кнопка of подокна) {
    const открыто = кнопка === выбранная;
    кнопка.setAttribute('aria-expanded', открыто);
    document.getElementById(кнопка.getAttribute('aria-controls')).hidden = !открыто;
  }
}

function настройка(ключ, значение) {
  try {
    if (значение === undefined) return localStorage.getItem(ключ);
    localStorage.setItem(ключ, значение);
  } catch {
    // Переключение работает и при запрете локального хранилища.
  }
}

function показатьРаздел() {
  const запрошенный = ссылки.find(ссылка => ссылка.hash === location.hash)?.dataset.раздел;
  const сохранённый = настройка('raai-раздел-v1');
  const раздел = ссылки.find(ссылка => ссылка.dataset.раздел === запрошенный)
    || ссылки.find(ссылка => ссылка.dataset.раздел === сохранённый)
    || ссылки[0];
  for (const ссылка of ссылки) {
    const активна = ссылка === раздел;
    document.getElementById(ссылка.dataset.раздел).hidden = !активна;
    if (активна) ссылка.setAttribute('aria-current', 'page');
    else ссылка.removeAttribute('aria-current');
  }
  настройка('raai-раздел-v1', раздел.dataset.раздел);
  if (кнопкаЦветов.getAttribute('aria-expanded') === 'true') открытьПодокно();
  кнопкаЦветов.hidden = раздел.dataset.раздел !== 'редактор';
  if (раздел.dataset.раздел !== 'словарь') возврат.hidden = true;
}

function показатьЯзык() {
  for (const кнопка of языки) {
    const выбрана = кнопка.dataset.язык === язык.value;
    кнопка.setAttribute('aria-pressed', выбрана);
    if (выбрана) {
      кнопкаЯзыка.textContent = кнопка.textContent;
      кнопкаЯзыка.setAttribute('aria-label', 'Исходный язык · ' + кнопка.getAttribute('aria-label'));
    }
  }
  настройка('raai-язык-v1', язык.value);
}

async function сигнал() {
  if (звук.getAttribute('aria-pressed') !== 'true' || !window.AudioContext) return;
  try {
    аудио ??= new AudioContext();
    if (аудио.state === 'suspended') await аудио.resume();
    const начало = аудио.currentTime;
    const тон = аудио.createOscillator();
    const громкость = аудио.createGain();
    тон.frequency.setValueAtTime(660, начало);
    тон.frequency.exponentialRampToValueAtTime(440, начало + 0.075);
    громкость.gain.setValueAtTime(0.055, начало);
    громкость.gain.exponentialRampToValueAtTime(0.001, начало + 0.095);
    тон.connect(громкость).connect(аудио.destination);
    тон.start(начало);
    тон.stop(начало + 0.1);
  } catch {
    // Недоступное аудиоустройство не блокирует управление приложением.
  }
}

звук.setAttribute('aria-pressed', настройка('raai-звук-v1') === 'true');
звук.addEventListener('click', () => {
  const включён = звук.getAttribute('aria-pressed') !== 'true';
  звук.setAttribute('aria-pressed', включён);
  настройка('raai-звук-v1', включён);
});
document.addEventListener('click', событие => {
  if (событие.target.closest('.разделы a, .подокна button, #звук')) void сигнал();
});
for (const кнопка of подокна) {
  кнопка.addEventListener('click', () => {
    открытьПодокно(кнопка.getAttribute('aria-expanded') === 'true' ? undefined : кнопка);
  });
}
document.querySelector('.подокна').addEventListener('keydown', событие => {
  if (событие.key !== 'Escape') return;
  const открытая = подокна.find(кнопка => кнопка.getAttribute('aria-expanded') === 'true');
  if (!открытая) return;
  событие.stopPropagation();
  открытьПодокно();
  открытая.focus();
});
for (const кнопка of языки) {
  кнопка.addEventListener('click', () => {
    язык.value = кнопка.dataset.язык;
    язык.dispatchEvent(new Event('change', { bubbles: true }));
    открытьПодокно();
    кнопкаЯзыка.focus();
  });
}
язык.addEventListener('change', показатьЯзык);
const сохранённыйЯзык = настройка('raai-язык-v1');
if (языки.some(кнопка => кнопка.dataset.язык === сохранённыйЯзык)) язык.value = сохранённыйЯзык;
window.addEventListener('hashchange', показатьРаздел);
показатьЯзык();
показатьРаздел();

const подокноМозгуши = document.getElementById('мозгуша-подокно');
import('./мозгуша/клиент.js')
  .then(({ mountMozgusha }) => mountMozgusha(подокноМозгуши))
  .catch(() => { подокноМозгуши.textContent = 'Мозгуша пока недоступна.'; });

for (const имя of ['код', 'переводрез']) {
  document.getElementById(имя).addEventListener('click', событие => {
    const фрагмент = событие.target.closest('span');
    if (!фрагмент || !/[\p{ID_Start}_]/u.test(фрагмент.textContent)) return;
    возврат.href = имя === 'код' ? '#обучение' : '#редактор';
    возврат.hidden = false;
    location.hash = 'словарь';
    показатьРаздел();
    возврат.focus();
  });
}

возврат.addEventListener('click', () => {
  const поле = возврат.hash === new URL('#обучение', location.href).hash ? 'код' : 'вводкода';
  requestAnimationFrame(() => {
    показатьРаздел();
    document.getElementById(поле).focus();
  });
});
