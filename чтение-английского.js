(() => {
  const panel = document.getElementById('чтение-английского');
  const topics = panel.querySelector('[data-english-topics]');
  const status = panel.querySelector('[role=status]');
  const content = [
    [
      ['1. Буквы и звуки', '1. Letters and sounds', '1. 字母与音素'],
      ['Название буквы и её звук в слове могут отличаться. Буква A называется /eɪ/, а в cat звучит /æ/. В cat буква a стоит в закрытом ударном слоге: после неё идёт согласная t. Звук /æ/ можно приблизительно передать как открытое «э»: рот шире, чем для русского «э». Между косыми чертами — МФА (IPA). Знак ˈ стоит перед ударным слогом. Слушайте слова и повторяйте за голосом.', 'Letter names and the sounds they spell can differ. The letter A is called /eɪ/, but it spells /æ/ in cat. Slashes enclose IPA. The mark ˈ comes before the stressed syllable. Listen and repeat.', '字母名称和它在单词中的读音可能不同。A 的名称是 /eɪ/，在 cat 中读 /æ/。斜线内是国际音标，ˈ 标在重读音节前。请听录音并跟读。'],
      'cat|kæt|кошка|cat|猫;class|klæs|класс|class|类;print|prɪnt|вывести на экран|print output|输出'
    ],
    [
      ['2. Краткие гласные в закрытом слоге', '2. Short vowels in closed syllables', '2. 闭音节的短元音'],
      ['В простом ударном слоге, который заканчивается согласной, a, e, i, o, u часто передают /æ/, /ɛ/, /ɪ/, /ɑ/, /ʌ/ в американском английском. Прочитайте map, set, bit, not, run. Сравните bit и beat: это разные гласные.', 'In a simple stressed syllable that ends in a consonant, a, e, i, o, u often spell /æ/, /ɛ/, /ɪ/, /ɑ/, /ʌ/ in American English. Read map, set, bit, not, run. Compare bit and beat: their vowels differ.', '在以辅音结尾的简单重读音节中，美式英语的 a、e、i、o、u 常读 /æ/、/ɛ/、/ɪ/、/ɑ/、/ʌ/。试读 map、set、bit、not、run，并比较 bit 和 beat。'],
      'map|mæp|сопоставлять|map values|映射;set|sɛt|множество|set|集合;bit|bɪt|бит|bit|比特;beat|bit|удар, ритм|beat|节拍;not|nɑt|отрицание|negation|否定;run|rʌn|запустить|run|运行'
    ],
    [
      ['3. Открытый слог и немая e', '3. Open syllables and silent e', '3. 开音节与不发音的 e'],
      ['Если ударный слог заканчивается гласной буквой, она часто произносится как в алфавите: go /ɡoʊ/. В сочетании «гласная + согласная + e» последняя e часто не звучит и меняет предыдущую гласную. Сравните bit и bite, затем проверьте исключения have и give.', 'A stressed syllable ending in a vowel letter often uses its letter-name sound: go /ɡoʊ/. In vowel + consonant + e, the final e is often silent and changes the preceding vowel. Compare bit and bite, then check the exceptions have and give.', '重读音节以元音字母结尾时，常读该字母的名称音，如 go /ɡoʊ/。在“元音字母 + 辅音字母 + e”中，末尾 e 常不发音并改变前面的元音。比较 bit 和 bite，再看例外 have、give。'],
      'go|ɡoʊ|идти|go|走;name|neɪm|имя|name|名称;file|faɪl|файл|file|文件;bite|baɪt|кусать|bite|咬;code|koʊd|код|code|代码;have|hæv|иметь|have|有;give|ɡɪv|давать|give|给'
    ],
    [
      ['4. OO и U: когда звучат по-разному', '4. The different sounds of OO and U', '4. OO 与 U 的不同读音'],
      ['В food и loop сочетание oo даёт /u/ (примерно «у»), в book и look — /ʊ/ (короткое расслабленное «у»), а в blood и flood — /ʌ/ (приблизительно «а»). В отдельных словах встречается и другой звук, например door /dɔr/. У буквы u тоже несколько чтений: run /rʌn/, put /pʊt/, rule /rul/, use /jus/ (существительное). Буквы вокруг помогают угадать, но надёжного правила для всех слов здесь нет. Сравнивайте пары и сверяйте новые слова по словарю.', 'In food and loop, oo spells /u/; in book and look, it spells /ʊ/; in blood and flood, /ʌ/. A few words have another sound, such as door /dɔr/. U also has several readings: run /rʌn/, put /pʊt/, rule /rul/, and the noun use /jus/. The letters around it offer clues, but no single rule covers these words. Compare pairs and check new words in a dictionary.', 'food 和 loop 的 oo 读 /u/，book 和 look 读 /ʊ/，blood 和 flood 读 /ʌ/，door 则读 /ɔr/。字母 u 也有不同读法，如 run /rʌn/、put /pʊt/、rule /rul/，以及名词 use /jus/。周围字母可以提供线索，遇到新词请查词典。'],
      'food|fud|еда|food|食物;loop|lup|цикл|loop|循环;book|bʊk|книга|book|书;look|lʊk|смотреть|look|看;blood|blʌd|кровь|blood|血;flood|flʌd|поток, затопление|flood|洪水;door|dɔr|дверь|door|门;cut|kʌt|резать|cut|切;put|pʊt|положить|put|放;rule|rul|правило|rule|规则;use|jus|использование (существительное)|use (noun)|使用（名词）'
    ],
    [
      ['5. Две гласные буквы и скользящие звуки', '5. Vowel teams and gliding sounds', '5. 元音字母组合与双元音'],
      ['Частые сочетания: ee в sleep → /i/, ai в wait → /eɪ/, oa в load → /oʊ/, oi/oy → /ɔɪ/. У ea, ou и ow вариантов больше: сравните read (читать) и head, out и group, now и show. В /aɪ/, /eɪ/, /oʊ/, /aʊ/, /ɔɪ/ артикуляция движется от одного положения к другому в пределах одного слога.', 'Common patterns include ee in sleep → /i/, ai in wait → /eɪ/, oa in load → /oʊ/, and oi/oy → /ɔɪ/. Ea, ou and ow vary more: compare read (present) with head, out with group, and now with show. In /aɪ/, /eɪ/, /oʊ/, /aʊ/ and /ɔɪ/, the mouth moves between two positions within one syllable.', '常见组合包括 sleep 的 ee → /i/、wait 的 ai → /eɪ/、load 的 oa → /oʊ/，以及 oi/oy → /ɔɪ/。ea、ou 和 ow 变化较多，请比较 read（原形）和 head、out 和 group、now 和 show。双元音在同一音节中从一个发音位置滑向另一个。'],
      'sleep|slip|спать, ждать|sleep or pause|休眠;wait|weɪt|ждать|wait|等待;load|loʊd|загрузить|load|加载;join|dʒɔɪn|соединить|join|连接;head|hɛd|начало, головная часть|head|头部;out|aʊt|наружу, вывод|out or output|输出;group|ɡrup|группа|group|组;now|naʊ|сейчас|now|现在;show|ʃoʊ|показать|show|显示'
    ],
    [
      ['6. Гласная перед R и в безударном слоге', '6. Vowels before R and in unstressed syllables', '6. R 前的元音与非重读音节'],
      ['В американском произношении r слышно в start, short и term. Сочетания er, ir, ur под ударением часто звучат /ɝ/. Без ударения разные гласные буквы могут давать слабый /ə/ (шва), как первая a в about. Слушайте, какой слог сильнее, прежде чем повторять слово.', 'In American pronunciation, r is heard in start, short and term. Stressed er, ir and ur often spell /ɝ/. In unstressed syllables, several vowel letters can reduce to /ə/ (schwa), as the first a in about. Listen for the strongest syllable before repeating the word.', '美式英语的 start、short、term 都能听到 r。重读的 er、ir、ur 常读 /ɝ/。在非重读音节中，不同元音字母可弱化为 /ə/，如 about 的第一个 a。跟读前先找重读音节。'],
      'start|stɑrt|начать|start|开始;short|ʃɔrt|короткий|short|短;term|tɝm|термин|term|术语;first|fɝst|первый|first|第一;return|rɪˈtɝn|вернуть результат|return a result|返回;about|əˈbaʊt|о чём-то|about|关于;support|səˈpɔrt|поддерживать|support|支持'
    ],
    [
      ['7. Согласные: пары, сочетания и группы', '7. Consonants: pairs, digraphs and clusters', '7. 辅音：清浊对、字母组合与辅音群'],
      ['Сравните /p–b/, /t–d/, /k–ɡ/, /f–v/, /s–z/, /ʃ–ʒ/: у второго звука пары голосовые связки вибрируют. sh обычно даёт /ʃ/, ch часто /tʃ/, а th бывает глухим /θ/ и звонким /ð/: кончик языка слегка между зубами. ng в string передаёт /ŋ/. В str и pr слышен каждый согласный; отдельную гласную между ними добавлять не нужно.', 'Compare /p–b/, /t–d/, /k–ɡ/, /f–v/, /s–z/, /ʃ–ʒ/: the vocal folds vibrate for the second member of each pair. Sh usually spells /ʃ/, ch often spells /tʃ/, and th can be voiceless /θ/ or voiced /ð/: put the tongue tip lightly between the teeth. Ng spells /ŋ/ in string. Each consonant in str and pr is pronounced without inserting a vowel.', '比较 /p–b/、/t–d/、/k–ɡ/、/f–v/、/s–z/、/ʃ–ʒ/，每对的第二个音有声带振动。sh 常读 /ʃ/，ch 常读 /tʃ/，th 可读清音 /θ/ 或浊音 /ð/，发音时舌尖轻放齿间。string 的 ng 读 /ŋ/。str 和 pr 中各辅音都发音，不插入元音。'],
      'pack|pæk|упаковать|pack|打包;back|bæk|назад|back|返回;shift|ʃɪft|сдвиг|shift|移位;check|tʃɛk|проверить|check|检查;path|pæθ|путь|path|路径;this|ðɪs|этот|this|这个;string|strɪŋ|строка|string|字符串;vision|ˈvɪʒən|зрение|vision|视觉'
    ],
    [
      ['8. C, G, Y, немые буквы и особые сочетания', '8. C, G, Y, silent letters and special patterns', '8. C、G、Y、不发音的字母与特殊组合'],
      ['Перед e, i, y буква c обычно читается /s/, а g часто /dʒ/, но есть get и give с /ɡ/. Буква y в начале yes даёт согласный /j/, а в конце try — гласный /aɪ/. В write начальная w не звучит, в phone ph даёт /f/, в enough gh тоже даёт /f/. Сочетание tion часто звучит /ʃən/.', 'Before e, i or y, c usually spells /s/ and g often spells /dʒ/, but get and give keep /ɡ/. Y spells the consonant /j/ at the beginning of yes and the vowel /aɪ/ at the end of try. The w in write is silent, ph in phone and gh in enough spell /f/. The spelling tion often represents /ʃən/.', '在 e、i、y 前，c 通常读 /s/，g 常读 /dʒ/，但 get、give 的 g 读 /ɡ/。yes 开头的 y 读辅音 /j/，try 结尾的 y 读元音 /aɪ/。write 的 w 不发音，phone 的 ph 和 enough 的 gh 都读 /f/，tion 常读 /ʃən/。'],
      'cell|sɛl|ячейка|cell|单元格;get|ɡɛt|получить|get|获取;merge|mɝdʒ|объединить|merge|合并;yes|jɛs|да|yes|是;try|traɪ|попробовать|try|尝试;write|raɪt|писать|write|写入;phone|foʊn|телефон|phone|电话;enough|ɪˈnʌf|достаточно|enough|足够;function|ˈfʌŋkʃən|функция|function|函数'
    ],
    [
      ['9. Как читать и писать имена в коде', '9. Reading and writing names in code', '9. 读写代码中的英文名称'],
      ['Разделите имя на знакомые слова: file_name → file + name. Произнесите, затем напишите по памяти и сравните с образцом. В Python нижнее подчёркивание связывает части имени, а регистр важен: True пишется с заглавной T. Слово True читается /tru/, а буквенная аббревиатура URL обычно произносится по буквам. В учебных примерах имена переменных описывают то, что в них хранится.', 'Split a name into familiar words: file_name → file + name. Say them, write the name from memory, and compare. In Python, underscores join parts of a name, and case matters: True starts with capital T. True is pronounced /tru/, and URL is usually read letter by letter. Variable names in these examples describe the value they hold.', '把名称拆成熟悉的单词，如 file_name → file + name。读出来，凭记忆写，再核对。Python 用下划线分隔名称各部分，区分大小写：True 以大写 T 开头。True 读 /tru/，URL 通常逐个读字母。示例中的变量名描述所存的值。'],
      'true|tru|истина (в Python пишется True)|true (written True in Python)|真（Python 中写作 True）;value|ˈvælju|значение|value|值;size|saɪz|размер|size|大小;count|kaʊnt|количество|count|计数;import|ɪmˈpɔrt|подключить модуль (глагол)|import a module (verb)|导入模块（动词）'
    ]
  ];

  const patterns = [
  "A → /eɪ/ (name); A → /æ/ (cat)",
  "A → /æ/ (cat, map); E → /ɛ/ (set); I → /ɪ/ (bit); O → /ɑ/ (not); U → /ʌ/ (run)",
  "A–E → /eɪ/ (cap → cape); I–E → /aɪ/ (bit → bite); O–E → /oʊ/ (hop → hope); U–E → /ju/ (cub → cube); GO → /ɡoʊ/; HAVE, GIVE → /hæv/, /ɡɪv/",
  "OO → /u/ (food, loop); OO → /ʊ/ (book, look); OO → /ʌ/ (blood, flood); OOR → /ɔr/ (door); U → /ʌ/ (run); U → /ʊ/ (put); U → /u/ (rule); U–E → /ju/ (use)",
  "AI / AY → /eɪ/ (wait, day); EE / EA → /i/ (sleep, read); EA → /ɛ/ (head); OA / OW → /oʊ/ (load, show); OW / OU → /aʊ/ (now, out); OU → /u/ (group); OI / OY → /ɔɪ/ (coin, boy); AU / AW → /ɔ/ (author, saw); IGH → /aɪ/ (night); EW → /u/ (grew)",
  "AR → /ɑr/ (start); OR → /ɔr/ (short); ER / IR / UR → /ɝ/ (term, bird, turn); A → /ə/ (about)",
  "SH → /ʃ/ (ship); CH / TCH → /tʃ/ (chip, catch); CH → /k/ (school); TH → /θ/ (thin); TH → /ð/ (this); NG → /ŋ/ (string); CK → /k/ (back); QU → /kw/ (quit); WH → /w/ (when); WH → /h/ (who); DGE → /dʒ/ (edge); STR / PR → /str/, /pr/ (string, print)",
  "C → /s/ (cell); C → /k/ (cat); G → /dʒ/ (merge); G → /ɡ/ (get); Y → /j/ (yes); Y → /aɪ/ (try); Y → /i/ (happy); PH → /f/ (phone); GH → /f/ (enough); GH → ∅ (night); KN → /n/ (know); WR → /r/ (write); MB → /m/ (lamb); TION → /ʃən/ (function); SION → /ʒən/ (vision); SION → /ʃən/ (mission)"
];
  const extraExamples = [
  "",
  "",
  "cap|kæp|кепка|cap|帽子;cape|keɪp|плащ|cape|斗篷;hop|hɑp|прыгать|hop|跳;hope|hoʊp|надеяться|hope|希望;cub|kʌb|детёныш|cub|幼兽;cube|kjub|куб|cube|立方体",
  "",
  "day|deɪ|день|day|天;author|ˈɔθɚ|автор|author|作者;saw|sɔ|пила|saw|锯;night|naɪt|ночь|night|夜晚;grew|ɡru|вырос|grew|成长了",
  "bird|bɝd|птица|bird|鸟;turn|tɝn|поворачивать|turn|转动",
  "catch|kætʃ|ловить|catch|抓住;school|skul|школа|school|学校;back|bæk|назад|back|返回;quit|kwɪt|выйти|quit|退出;when|wɛn|когда|when|何时;who|hu|кто|who|谁;edge|ɛdʒ|край|edge|边缘",
  "happy|ˈhæpi|счастливый|happy|快乐的;know|noʊ|знать|know|知道;lamb|læm|ягнёнок|lamb|小羊;vision|ˈvɪʒən|зрение|vision|视力;mission|ˈmɪʃən|миссия|mission|任务"
];
  const languageIndex = { ru: 0, en: 1, zh: 2 };
  const make = (tag, text) => {
    const node = document.createElement(tag);
    if (text) node.textContent = text;
    return node;
  };

  function render() {
    const index = languageIndex[window.ЯзыкШколы.current()];
    topics.replaceChildren(...content.map(([title, rule, examples], position) => {
      const topic = make('section');
      topic.className = 'группа-чтения';
      const patternsList = make('ul');
      patternsList.className = 'сочетания-чтения';
      for (const pattern of (patterns[position] || '').split('; ').filter(Boolean)) {
        patternsList.append(make('li', pattern));
      }
      const list = make('ul');
      const allExamples = [examples, extraExamples[position]].filter(Boolean).join(';');
      for (const example of allExamples.split(';')) {
        const [word, ipa, ...meanings] = example.split('|');
        const row = make('li');
        const audio = make('button', word);
        audio.type = 'button';
        audio.lang = 'en-US';
        audio.dataset.listen = word;
        audio.setAttribute('aria-label', window.ЯзыкШколы.t('Прослушать') + ' ' + word);
        const pronunciation = make('span', '/' + ipa + '/');
        const gloss = make('span', meanings[index]);
        const dictionary = make('a', 'Cambridge ↗');
        dictionary.href = 'https://dictionary.cambridge.org/dictionary/english/' + encodeURIComponent(word);
        dictionary.target = '_blank';
        dictionary.rel = 'noopener noreferrer';
        row.append(audio, pronunciation, gloss, dictionary);
        list.append(row);
      }
      topic.append(make('h3', title[index]), make('p', rule[index]));
      if (patternsList.childElementCount) topic.append(patternsList);
      topic.append(list);
      return topic;
    }));
  }

  topics.addEventListener('click', event => {
    const button = event.target.closest('[data-listen]');
    if (!button) return;
    status.textContent = '';
    const word = button.dataset.listen;
    const phrase = { import: 'import a module', use: 'the use of a tool' }[word] || word;
    window.произнестиТермин(phrase, 'en-US', status, window.ЯзыкШколы.t("Голос устройства недоступен. Откройте Cambridge и нажмите на значок звука."));
  });
  document.addEventListener('raai:locale', render);
  document.getElementById('кнопка-чтения-английского').addEventListener('click', () => {
    if (!topics.firstChild) render();
  });
})();
