(function(rows) {
  const names={ru:'ru-RU',en:'en-US',zh:'zh-CN'};
  const entries = new Map(rows);
  const variants = rows.filter(([key])=>key.includes('{0}')).map(([key, values])=>[
    new RegExp('^'+key.split(/\{\d+\}/).map(part=>part.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')).join('(.+?)')+'$','s'), values
  ]);
  let current='ru';
  try { const saved=localStorage.getItem('raai-interface-language'); if(Object.hasOwn(names,saved)) current=saved; } catch {}
  const sourceText=new WeakMap(), sourceAttrs=new WeakMap();
  const skip='pre,code,textarea,script,style,.cm-editor,[data-оригинал]';
  const attrs=['title','aria-label','placeholder','alt'];
  function t(value) {
    if(current==='ru'||typeof value!=='string'||!/[А-Яа-яЁё]/.test(value)) return value;
    const trimmed=value.trim(), i=current==='en'?0:1;
    let out=entries.get(trimmed)?.[i];
    if(!out) for(const [pattern,values] of variants) {
      const match=trimmed.match(pattern);
      if(match) { out=values[i].replace(/\{(\d+)\}/g,(_,n)=>match[Number(n)+1]); break; }
    }
    return out ? value.replace(trimmed,()=>out) : value;
  }
  function visit(node) {
    if(node.nodeType===3) {
      if(node.parentElement?.closest(skip)) return;
      const previous=sourceText.get(node);
      const source=previous?.rendered===node.data? previous.source : node.data;
      if(!/[А-Яа-яЁё]/.test(source)) return;
      const rendered=t(source);
      sourceText.set(node,{source,rendered});
      if(node.data!==rendered) node.data=rendered;
      return;
    }
    if(![1,9,11].includes(node.nodeType)||node.closest?.(skip)) return;
    if(node.nodeType===1) {
      const saved=sourceAttrs.get(node)||{};
      for(const attr of attrs) {
        const value=node.getAttribute(attr);
        if(value===null) continue;
        const source=saved[attr]?.rendered===value?saved[attr].source:value;
        const rendered=t(source);
        saved[attr]={source,rendered};
        if(value!==rendered) node.setAttribute(attr,rendered);
      }
      sourceAttrs.set(node,saved);
    }
    for(const child of node.childNodes) visit(child);
  }
  function set(language) {
    if(!Object.hasOwn(names,language)) return;
    current=language;
    document.documentElement.lang=language==='zh'?'zh-CN':language;
    try{localStorage.setItem('raai-interface-language',language);}catch{}
    visit(document.body);
    document.dispatchEvent(new CustomEvent('raai:locale',{detail:language}));
  }
  document.documentElement.lang=current==='zh'?'zh-CN':current;
  window.ЯзыкШколы={current:()=>current,locale:()=>names[current],t,set};
  document.addEventListener('DOMContentLoaded',()=>{
    visit(document.body);
    new MutationObserver(records=>{
      for(const record of records) {
        if(record.type!=='childList') { visit(record.target); continue; }
        for(const node of record.addedNodes) visit(node);
      }
    }).observe(document.body,{subtree:true,childList:true,characterData:true,attributes:true,attributeFilter:attrs});
  });
  const explanations={
    def:'Объявляет функцию. После имени идут параметры, а тело функции пишется с отступом.',
    return:'Завершает функцию и возвращает значение туда, где её вызвали.',
    if:'Выполняет блок, если условие истинно.',
    print:'Выводит переданные значения на экран.',
    import:'Подключает модуль, чтобы пользоваться его функциями и другими именами.',
    for:'Перебирает элементы по одному и выполняет тело цикла для каждого.',
    True:'Логическое значение «истина».',
    False:'Логическое значение «ложь».'
  };
  const cards = new WeakMap();
  document.addEventListener('raai:locale', () => {
    for (const target of document.querySelectorAll('[data-карточка-термина]')) cards.get(target)?.();
  });
  window.КарточкаТермина=(word,entry,target,speak,options={})=>{
    if(!target) return;
    target.setAttribute('data-карточка-термина','');
    cards.set(target,() => window.КарточкаТермина(word,entry,target,speak,{...options,озвучить:false}));
    const original=String(word||'');
    const language=/[\u3400-\u9fff]/u.test(original)?'zh':/[А-Яа-яЁё]/.test(original)?'ru':'en';
    const pronunciation=language==='en'?entry?.ipa:'';
    const meaning=entry?.[current];
    const reason=explanations[original] || ({
      function:'Имя функции. По этому имени можно вызвать её из другого места.',
      import:'Имя модуля или объекта, подключённого из библиотеки.',
      own:'Имя, которое разработчик выбрал для своего кода.',
      python:'Имя или ключевое слово Python.'
    })[options.role];
    function element(tag,className,value,keep=false) {
      const node=document.createElement(tag);
      node.className=className; node.textContent=value;
      if(keep) node.setAttribute('data-оригинал','');
      return node;
    }
    target.replaceChildren(element('strong','термин-кода',original,true));
    if(meaning&&meaning!==original) target.append(element('strong','значение-термина',meaning,true));
    if(reason) target.append(element('p','объяснение-термина',reason));
    if(pronunciation) target.append(element('span','транскрипция-термина',pronunciation,true));
    if(typeof speak==='function'&&original) {
      const play=element('button','кнопка-термина','Озвучить оригинал');
      play.type='button';
      const utter=()=>speak(original,names[language]);
      play.addEventListener('click',utter);
      target.append(play);
      if(options.озвучить) utter();
    }
    if(options.закрыть) target.append(options.закрыть);
  };
})([
  ["Звуки интерфейса",["Interface sounds","界面音效"]],
  ["Разделы приложения",["App sections","应用栏目"]],
  ["Редактор",["Editor","编辑器"]],
  ["Словарь",["Dictionary","词典"]],
  ["Обучение",["Learning","学习"]],
  ["Панель подокон",["Tools","工具栏"]],
  ["Язык приложения",["App language","应用语言"]],
  ["Цвета кода",["Code colors","代码配色"]],
  ["Мозгуша",["Mozgusha","莫兹古莎"]],
  ["Русский",["Russian","俄语"]],
  ["Английский",["English","英语"]],
  ["Китайский",["Chinese","中文"]],
  ["Открыть цвета кода",["Open code colors","打开代码配色"]],
  ["Развернуть редактор",["Expand editor","展开编辑器"]],
  ["Свернуть редактор",["Restore editor","还原编辑器"]],
  ["Развернуть код урока",["Expand lesson code","展开课程代码"]],
  ["Свернуть код урока",["Restore lesson code","还原课程代码"]],
  ["Исходный код",["Source code","源代码"]],
  ["Сохранить копию",["Save a copy","保存副本"]],
  ["Закрыть файл",["Close file","关闭文件"]],
  ["Введите или откройте код для проверки.",["Enter or open code to check it.","输入或打开代码以进行检查。"]],
  ["Введите или откройте код для перевода.",["Enter or open code to translate it.","输入或打开代码以进行翻译。"]],
  ["Перевод имён доступен для кода Python.",["Identifier translation is available for Python code.","名称翻译适用于 Python 代码。"]],
  ["Перевести код",["Translate code","翻译代码"]],
  ["Язык результата",["Target language","目标语言"]],
  ["Результат перевода",["Translation result","翻译结果"]],
  ["Нажмите «Перевести код» и выберите язык результата.",["Select Translate code and choose a target language.","点击“翻译代码”并选择目标语言。"]],
  ["Переведённый код",["Translated code","翻译后的代码"]],
  ["Копировать результат",["Copy result","复制结果"]],
  ["История переводов",["Translation history","翻译历史"]],
  ["Результат → исходный код",["Use result as source","将结果用作源代码"]],
  ["Код из урока",["Code from lesson","课程代码"]],
  ["Переводить простые строки и комментарии (может менять поведение программы)",["Translate simple strings and comments (may change program behavior)","翻译简单字符串和注释（可能改变程序行为）"]],
  ["Автономный расширяемый словарь. Неизвестные слова сохраняются и перечисляются. Имена внешних библиотек, атрибуты и сложные строки требуют ручной проверки. Код не исполняется и не отправляется внешнему сервису этим файлом.",["The dictionary works offline and can be extended. Unknown words are kept and listed. Review external library names, attributes and complex strings manually. This file neither runs nor sends the code to a service.","词典可离线使用并可扩充。未知词会保留并列出。外部库名称、属性和复杂字符串需要人工检查。此文件不会执行代码或将其发送至服务。"]],
  ["Словарь кода",["Code dictionary","代码词典"]],
  ["Словарь программирования · Цвета кода",["Programming dictionary · Code colors","编程词典 · 代码配色"]],
  ["Вернуться к коду",["Back to code","返回代码"]],
  ["Нажмите на слово в результате перевода или уроке, либо найдите его в словаре.",["Select a word in a translation or lesson, or look it up here.","点击翻译结果或课程中的词，也可以在这里查找。"]],
  ["Поиск на любом языке",["Search in any language","使用任意语言搜索"]],
  ["Поиск слова",["Find a word","查找词语"]],
  ["Слова моего кода",["Words in my code","我的代码用词"]],
  ["Весь словарь",["Entire dictionary","完整词典"]],
  ["Свой словарь: русский | English | 中文",["Custom dictionary: Russian | English | Chinese","自定义词典：俄语 | 英语 | 中文"]],
  ["По одной тройке на строку. Для новых имён добавьте соответствия здесь.",["One triple per line. Add translations for new names here.","每行一组三语词条。新名称的译文可在此添加。"]],
  ["Обучение Python",["Learn Python","学习 Python"]],
  ["Синий — Python",["Blue — Python","蓝色：Python"]],
  ["Зелёный — разработчик",["Green — developer names","绿色：开发者命名"]],
  ["Файлы из GitHub",["GitHub files","GitHub 文件"]],
  ["Откройте публичный репозиторий. Выберите файл в дереве, чтобы прочитать исходник или разобрать его в уроке.",["Open a public repository. Choose a file to read its source or study it in a lesson.","打开公开仓库。在目录树中选择文件，以阅读源代码或在课程中学习。"]],
  ["Репозиторий",["Repository","仓库"]],
  ["Ветка",["Branch","分支"]],
  ["По умолчанию",["Default","默认"]],
  ["Открыть файлы GitHub",["Open GitHub files","打开 GitHub 文件"]],
  ["Дерево репозитория",["Repository tree","仓库目录树"]],
  ["Файлы и папки из GitHub",["Files and folders from GitHub","GitHub 文件和文件夹"]],
  ["Выберите файл",["Select a file","选择文件"]],
  ["Открыть на GitHub ↗",["Open on GitHub ↗","在 GitHub 上打开 ↗"]],
  ["Весь файл в редактор",["Open entire file in editor","在编辑器中打开整个文件"]],
  ["Разобрать весь файл",["Study entire file","分析整个文件"]],
  ["Выделенное в редактор",["Open selection in editor","在编辑器中打开所选代码"]],
  ["Разобрать выделенное",["Study selection","分析所选代码"]],
  ["Выделенный код",["Selected code","所选代码"]],
  ["В выделенных строках нет отдельного шага разбора. Можно расширить выделение до целой конструкции.",["There is no lesson step for these lines. Expand the selection to include the whole statement.","所选行没有独立的讲解步骤。可扩大选择范围以包含完整语句。"]],
  ["Чтение EN",["Read EN","英语拼读"]],
  ["Как читать по-английски",["How to read English words","英语单词拼读"]],
  ["Все группы правил видны сразу. Найдите букву или сочетание в списке. Нажмите на слово, чтобы услышать его. /…/ — запись звука, ∅ — буква не произносится. Примеры даны в американском произношении.",["All rule groups are visible. Find a letter or spelling pattern and tap a word to hear it. /…/ shows the sound and ∅ marks a silent letter. Examples use American pronunciation.","所有规则分组均直接显示。找到字母或字母组合，点击单词收听发音。/…/ 表示音标，∅ 表示字母不发音。示例采用美式发音。"]],
  ["Голос устройства недоступен. Откройте Cambridge и нажмите на значок звука.",["The device voice is unavailable. Open Cambridge and tap the speaker icon.","设备语音不可用。请打开剑桥词典并点击扬声器图标。"]],
  ["Источники",["Sources","参考资料"]],
  ["Прослушать",["Listen to","收听"]],
  ["Открыть в редакторе",["Open in editor","在编辑器中打开"]],
  ["Мой прогресс",["My progress","我的进度"]],
  ["Выбрать другой файл для урока",["Choose another lesson file","为课程选择其他文件"]],
  ["Разобрать в уроке",["Study in lesson","在课程中分析"]],
  ["Исходный файл из GitHub",["GitHub source file","GitHub 源文件"]],
  ["Структура Python-проекта",["Python project structure","Python 项目结构"]],
  ["Показать предложенную структуру",["Show suggested structure","显示建议的结构"]],
  ["Предложенная структура проекта",["Suggested project structure","建议的项目结构"]],
  ["Урок по своим файлам",["Lesson with your files","用自己的文件学习"]],
  ["Выберите код или ZIP-архив проекта. Разбор покажет, где читать настройки, импорты и функции.",["Select code files or a project ZIP. The walkthrough shows where to find settings, imports and functions.","选择代码文件或项目 ZIP。分析会指出设置、导入和函数的位置。"]],
  ["Загрузить файлы",["Upload files","上传文件"]],
  ["Открыть пример",["Open example","打开示例"]],
  ["Python, JavaScript, TypeScript, JSON или ZIP",["Python, JavaScript, TypeScript, JSON or ZIP","Python、JavaScript、TypeScript、JSON 或 ZIP"]],
  ["Файл",["File","文件"]],
  ["Источники файлов",["File sources","文件来源"]],
  ["Загрузить файл",["Upload file","上传文件"]],
  ["Мои файлы",["My files","我的文件"]],
  ["Закрыть файлы",["Close files","关闭文件"]],
  ["Загрузить файлы",["Upload files","上传文件"]],
  ["Код без проекта",["Code outside a project","独立代码"]],
  ["Загрузите файлы или ZIP, чтобы увидеть папки и файлы.",["Upload files or a ZIP archive to see files and folders.","上传文件或 ZIP 压缩包即可查看文件和文件夹。"]],
  ["Папки и файлы",["Folders and files","文件夹和文件"]],
  ["Открыть файлы",["Open files","打开文件"]],
  ["Рабочее пространство",["Workspace","工作区"]],
  ["Проект",["Project","项目"]],
  ["Черновик",["Draft","草稿"]],
  ["Загрузить файл или ZIP",["Upload file or ZIP","上传文件或 ZIP"]],
  ["Выбрать файл",["Choose a file","选择文件"]],
  ["Разобрать в уроке",["Study in a lesson","在课程中解析"]],
  ["Оставить в «Моих файлах»",["Keep in My Files","保留在我的文件中"]],
  ["Сохранить в «Моих файлах»",["Save to My Files","保存到我的文件"]],
  ["Файлы сохранены в «Моих файлах» на этом устройстве.",["Files saved to My Files on this device.","文件已保存在此设备的我的文件中。"]],
  ["Этот формат можно скачать. Для урока выберите файл с кодом.",["You can download this format. Choose a code file for a lesson.","可以下载此格式的文件。请选择代码文件进行课程解析。"]],
  ["Скачать исходный файл",["Download original file","下载原始文件"]],
  ["Этот файл можно открыть в редакторе. Для урока выберите текстовый файл до 512 КБ.",["You can open this file in the editor. For a lesson, choose a text file up to 512 KB.","可在编辑器中打开此文件。课程请选择不超过 512 KB 的文本文件。"]],
  ["Для урока выберите текстовый файл до 512 КБ.",["For a lesson, choose a text file up to 512 KB.","课程请选择不超过 512 KB 的文本文件。"]],
  ["Связанный файл недоступен для урока.",["The related file is unavailable for this lesson.","此课程无法打开关联文件。"]],
  ["Скачать файл",["Download file","下载文件"]],
  ["Загружаем файлы…",["Importing files…","正在导入文件…"]],
  ["Не удалось прочитать или сохранить файлы на этом устройстве.",["Could not read or save files on this device.","无法在此设备上读取或保存文件。"]],
  ["Исходные байты сохранены. Файл можно скачать.",["Original file saved. You can download it.","原始文件已保存，可以下载。"]],
  ["Пропущено файлов",["Files skipped","已跳过的文件"]],
  ["Для этого формата нет подсветки синтаксиса. Файл открыт как обычный текст.",["Syntax highlighting is unavailable for this format. The file is open as plain text.","此格式不支持语法高亮，文件已按纯文本打开。"]],
  ["Проверка синтаксиса доступна для файлов Python.",["Syntax checks are available for Python files.","语法检查适用于 Python 文件。"]],
  ["Открыть файл Python",["Open a Python file","打开 Python 文件"]],
  ["Выберите файл Python (.py, .pyw или .pyi).",["Choose a Python file (.py, .pyw or .pyi).","请选择 Python 文件（.py、.pyw 或 .pyi）。"]],
  ["Откройте файл Python в кодировке UTF-8.",["Open a Python file encoded as UTF-8.","请打开 UTF-8 编码的 Python 文件。"]],
  ["Выберите текстовый файл Python.",["Choose a Python source file.","请选择 Python 源代码文本文件。"]],
  ["Не удалось прочитать файл.",["Could not read the file.","无法读取文件。"]],
  ["Заменить текущий код содержимым выбранного файла?",["Replace the current code with the contents of the selected file?","用所选文件的内容替换当前代码？"]],
  ["К строке",["Go to line","跳转到行"]],
  ["Диагностика Python",["Python diagnostics","Python 诊断"]],
  ["Фрагмент исходного кода",["Source code excerpt","源代码片段"]],
  ["Перевод слов из фрагмента",["Term translations in this excerpt","片段中的术语翻译"]],
  ["Перевести имена в коде",["Translate names in code","翻译代码中的名称"]],
  ["Язык перевода",["Target language","翻译语言"]],
  ["Назад",["Back","返回"]],
  ["Следующий шаг разбора",["Next walkthrough step","下一步分析"]],
  ["Карта проекта",["Project map","项目地图"]],
  ["Идентификатор проекта",["Project ID","项目标识"]],
  ["Найти по имени или назначению",["Find by name or purpose","按名称或用途查找"]],
  ["Например, отступ",["For example, indentation","例如：缩进"]],
  ["Цель изменения",["Goal of the change","修改目标"]],
  ["Основной файл",["Main file","主文件"]],
  ["Составить план правки",["Plan the change","制定修改计划"]],
  ["Открыть урок «Карта проекта и порядок правки»",["Open the project map and editing lesson","打开“项目地图与编辑流程”课程"]],
  ["Следующий урок",["Next lesson","下一课"]],
  ["Произнести термин",["Pronounce term","朗读术语"]],
  ["Пошаговое чтение",["Step-by-step reading","逐步阅读"]],
  ["Следующая строка / действие",["Next line or action","下一行或操作"]],
  ["Сбросить учебный прогресс",["Reset learning progress","重置学习进度"]],
  ["Прогресс сохраняется локально, если браузер разрешает. Это тренажёр чтения, не исполнитель Python.",["Progress is saved on this device when the browser permits it. Lessons teach code reading.","浏览器允许时，进度会保存在本机。课程用于练习阅读代码。"]],
  ["Озвучить оригинал",["Pronounce original","朗读原词"]],
  ["Объявляет функцию. После имени идут параметры, а тело функции пишется с отступом.",["Defines a function. Its name is followed by parameters, and its body is indented.","定义函数。函数名后面是参数，函数体需要缩进。"]],
  ["Завершает функцию и возвращает значение туда, где её вызвали.",["Ends the function and returns a value to the caller.","结束函数并将结果返回给调用方。"]],
  ["Выполняет блок, если условие истинно.",["Runs a block if its condition is true.","条件为真时执行代码块。"]],
  ["Выводит переданные значения на экран.",["Displays the values passed to it.","在屏幕上显示传入的值。"]],
  ["Подключает модуль, чтобы пользоваться его функциями и другими именами.",["Loads a module so you can use its functions and other names.","导入模块，以便使用其中的函数和其他名称。"]],
  ["Перебирает элементы по одному и выполняет тело цикла для каждого.",["Goes through items one at a time and executes the loop body for each.","逐个遍历元素，并对每个元素执行循环体。"]],
  ["Логическое значение «истина».",["The Boolean value true.","布尔值“真”。"]],
  ["Логическое значение «ложь».",["The Boolean value false.","布尔值“假”。"]],
  ["Имя функции. По этому имени можно вызвать её из другого места.",["A function name. Use it to call the function from elsewhere.","函数名。可用此名称从别处调用函数。"]],
  ["Имя модуля или объекта, подключённого из библиотеки.",["The name of a module or object imported from a library.","从库中导入的模块或对象名称。"]],
  ["Имя, которое разработчик выбрал для своего кода.",["A name chosen by the developer for their code.","开发者为自己的代码选择的名称。"]],
  ["Имя или ключевое слово Python.",["A Python name or keyword.","Python 名称或关键字。"]],
  ["Разобрать код",["Explain code","分析代码"]],
  ["Мои разборы",["My walkthroughs","我的分析"]],
  ["Исправить",["Fix","修复"]],
  ["Ошибка",["Error","错误"]],
  ["Строка {0}",["Line {0}","第 {0} 行"]],
  ["Скопировано",["Copied","已复制"]],
  ["Цвета",["Colors","配色"]],
  ["Операторы, ключевые слова и встроенные имена Python",["Python operators, keywords and built-in names","Python 运算符、关键字和内置名称"]],
  ["Python задаёт эти слова и знаки. Например,",["Python defines these words and symbols. For example,","这些词和符号由 Python 定义。例如，"]],
  ["проверяет условие,",["tests a condition,","检查条件，"]],
  ["сравнивает значения, а",["compares values, and","比较数值，而"]],
  ["выводит текст.",["displays text.","输出文本。"]],
  ["Имена функций",["Function names","函数名"]],
  ["Функция объединяет команды под именем. Например,",["A function groups commands under one name. For example,","函数将多条命令归在一个名称下。例如，"]],
  ["объявляет функцию, а",["defines the function, and","定义函数，而"]],
  ["вызывает её.",["calls it.","调用它。"]],
  ["Переменные и параметры автора",["Developer-defined variables and parameters","开发者定义的变量和参数"]],
  ["Автор сам выбирает эти имена. В",["The developer chooses these names. In","开发者选择这些名称。在"]],
  ["имя",["the name","名称"]],
  ["хранит число 2. В",["holds the number 2. In","保存数字 2。在"]],
  ["параметр",["the parameter","参数"]],
  ["получает значение при вызове.",["receives a value when the function is called.","在函数调用时接收值。"]],
  ["Импорты библиотек",["Library imports","库导入"]],
  ["Импорт даёт доступ к коду из другого модуля. После",["An import gives access to another module's code. After","导入可以使用另一个模块的代码。执行"]],
  ["можно вызвать",["you can call","后可以调用"]],
  ["Ошибка синтаксиса",["Syntax error","语法错误"]],
  ["Python не может прочитать эту часть кода. Нажмите на подчёркнутое место, чтобы увидеть причину и доступное исправление.",["Python cannot read this part of the code. Select the underlined area to see the cause and any available fix.","Python 无法读取这部分代码。点击下划线区域可查看原因和可用的修复方法。"]],
  ["Возможная опечатка",["Possible typo","可能的拼写错误"]],
  ["Редактор нашёл похожее имя. Сравните его с тем, которое вы объявили в коде.",["The editor found a similar name. Compare it with the one you defined.","编辑器找到了一个相似的名称。请与代码中定义的名称进行比较。"]],
  ["Языки совпадают.",["The languages are the same.","源语言与目标语言相同。"]],
  ["Результат скопирован.",["Result copied.","已复制结果。"]],
  ["Выделите и скопируйте результат вручную.",["Select and copy the result manually.","请手动选择并复制结果。"]],
  ["Обнаружены динамические имена или сложные строки. Код оставлен без изменений для безопасности.",["Dynamic names or unsupported string expressions were found. The original code was kept.","发现动态名称或不支持的字符串表达式，已保留源代码。"]],
  ["Переведено имён: {0}. Не переведено: {1}. Добавьте слова в словарь. Внешние имена и атрибуты сохранены. Проверьте результат перед запуском.",["Names translated: {0}. Untranslated: {1}. Add these words to the dictionary. External names and attributes were preserved. Review the result before running it.","已翻译名称：{0}。未翻译：{1}。请将词语添加到词典。外部名称和属性已保留。运行前请检查结果。"]],
  ["Переведено имён: {0}. Все распознанные собственные имена обработаны. Внешние имена и атрибуты сохранены. Проверьте результат перед запуском.",["Names translated: {0}. All recognized developer-defined names were processed. External names and attributes were preserved. Review the result before running it.","已翻译名称：{0}。识别出的自定义名称均已处理。外部名称和属性已保留。运行前请检查结果。"]],
  ["Ошибка: {0}",["Error: {0}","错误：{0}"]],
  ["Слова не найдены.",["No terms found.","未找到词语。"]],
  ["Авто",["Auto","自动"]],
  ["Авто → {0} · {1}",["Auto → {0} · {1}","自动 → {0} · {1}"]],
  ["Освоено: {0} из {1}",["Completed: {0} of {1}","已完成：{0}/{1}"]],
  ["Урок {0} / {1}",["Lesson {0} / {1}","第 {0} 课，共 {1} 课"]],
  ["Нажмите кнопку, чтобы разобрать выполнение.",["Select the button to step through the code.","点击按钮逐步了解代码执行过程。"]],
  ["Верно.",["Correct.","正确。"]],
  ["Попробуйте ещё раз.",["Try again.","请再试一次。"]],
  ["Озвучивание не поддерживается браузером.",["Your browser does not support speech playback.","浏览器不支持语音播放。"]],
  ["Сбросить только прогресс этого тренажёра?",["Reset this course's progress?","重置此课程的学习进度？"]],
  ["Браузер запретил сохранение. Прогресс доступен только до закрытия страницы.",["The browser blocked storage. Progress is available until the page closes.","浏览器阻止了存储。进度只保留到页面关闭。"]],
  ["Переменная",["Variable","变量"]],
  ["Условие",["Condition","条件"]],
  ["Функция",["Function","函数"]],
  ["Импорт",["Import","导入"]],
  ["Класс",["Class","类"]],
  ["Какое имя придумал разработчик?",["Which name did the developer choose?","哪个名称由开发者命名？"]],
  ["оба",["Both","两者"]],
  ["лимит — свободное имя. Знак = присваивает значение.",["The developer chose the name лимит. The = sign assigns a value.","лимит 是开发者定义的名称。等号 = 用于赋值。"]],
  ["Создаётся имя лимит.",["The name лимит is created.","创建名称 лимит。"]],
  ["Ему присваивается число 2.",["It is assigned the number 2.","给它赋值 2。"]],
  ["Что означает if?",["What does if mean?","if 是什么意思？"]],
  ["Повторить",["Repeat","重复"]],
  ["Если",["If","如果"]],
  ["Вернуть",["Return","返回"]],
  ["if (иф) — если. При вызовах = 2 условие истинно.",["if introduces a condition. With вызовы equal to 2, the condition is true.","if 引入条件。当 вызовы 等于 2 时，条件成立。"]],
  ["Предположим, вызовы = 2.",["Suppose вызовы = 2.","假设 вызовы = 2。"]],
  ["Проверяем: 2 больше или равно 2.",["Check whether 2 is greater than or equal to 2.","检查 2 是否大于或等于 2。"]],
  ["Выводим: Запрещено.",["Display the text Запрещено.","输出文本 Запрещено。"]],
  ["Что нельзя переименовать как ключевое слово?",["Which name is a keyword and cannot be renamed?","哪个名称是不能重命名的关键字？"]],
  ["return (ритёрн) — возвращает результат функции.",["return sends the result back to the caller.","return 将函数结果返回给调用方。"]],
  ["Объявляем функцию проверить.",["Define the function проверить.","定义函数 проверить。"]],
  ["Предположим, вызываем её с расходом 80.",["Suppose we call the function with an argument of 80.","假设调用函数时传入参数 80。"]],
  ["80 меньше 100 — возвращается True.",["80 is less than 100, so the function returns True.","80 小于 100，因此函数返回 True。"]],
  ["Что хранится под ключом лимит?",["What is stored under the key лимит?","键 лимит 对应的值是什么？"]],
  ["Словарь связывает ключ с соответствующим значением.",["A dictionary associates a key with its value.","字典将键与对应的值关联起来。"]],
  ["Создаём словарь правила.",["Create the dictionary правила.","创建字典 правила。"]],
  ["Находим значение по ключу лимит.",["Look up the value for the key лимит.","按键 лимит 查找值。"]],
  ["Выводим 2.",["Display 2.","输出 2。"]],
  ["Кто выбирает название собственного модуля движок?",["Who chooses the name движок for a custom module?","谁为自定义模块 движок 命名？"]],
  ["Разработчик",["Developer","开发者"]],
  ["import (и́мпорт) подключает модуль. Имя собственного модуля выбирает разработчик.",["import loads a module. The developer chooses the name of their own module.","import 导入模块。自定义模块由开发者命名。"]],
  ["Python ищет модуль движок.",["Python looks for the module движок.","Python 查找模块 движок。"]],
  ["Если он существует и доступен, загружает его.",["If the module exists and is accessible, Python loads it.","如果模块存在且可访问，Python 就加载它。"]],
  ["Какое слово объявляет класс?",["Which word defines the class?","哪个词定义类？"]],
  ["class (класс) — объявляет класс. pass — пустая операция.",["class defines a class. pass does nothing.","class 定义类。pass 表示空操作。"]],
  ["Объявляем класс Движок.",["Define the class Движок.","定义类 Движок。"]],
  ["Внутри пока нет рабочих методов.",["The class has no implemented methods yet.","这个类暂时没有实现的方法。"]],
  ["Обсуждение и выполнение задачи",["Discussing and executing a task","讨论和执行任务"]],
  ["Человек сказал «да, делай» про конкретную задачу. Что произойдёт дальше?",["The user approved a specific task. What happens next?","用户批准了一项具体任务。接下来会发生什么？"]],
  ["Сразу читать всё подряд",["Start reading everything","立即读取所有内容"]],
  ["Перейти к выполнению и открыть нужный навык, если он ещё не загружен",["Start work and load the relevant skill if needed","开始执行，并在需要时加载相应的技能"]],
  ["Продолжить обсуждение",["Continue the discussion","继续讨论"]],
  ["До подтверждения модель может только отвечать текстом. После подтверждения инструменты доступны в пределах задачи и выбранного навыка.",["Before approval the model can only reply in text. After approval, tools are available within the scope of the task and selected skill.","获得批准前，模型只能用文本回复。批准后，可在任务和所选技能的范围内使用工具。"]],
  ["По умолчанию активен режим обсуждения. Используйте уже переданный контекст. Поиск, чтение файлов, загрузка навыков и любые другие вызовы инструментов закрыты.",["Discussion mode is active by default. Use the context already provided. Search, file reads, skill loading and other tool calls are disabled.","默认启用讨论模式。使用已提供的上下文。搜索、读取文件、加载技能和其他工具调用均不可用。"]],
  ["Человек утверждает конкретную задачу. Приложение сохраняет её границы и переводит эту задачу в режим выполнения.",["The user approves a specific task. The app records the scope and switches that task to execution mode.","用户批准具体任务。应用记录任务范围并将其切换到执行模式。"]],
  ["При входе выберите подходящий навык. Если его нет среди загруженных, откройте его. Если он уже загружен, выполняйте задачу по нему.",["Choose the relevant skill when work begins. Load it if needed, then follow it.","开始执行时选择适当的技能。如尚未加载，则加载并按照它执行。"]],
  ["Проверку вызовов разместите в приложении перед диспетчером инструментов. Каждый вызов сверяйте с утверждённой задачей и её границами.",["Put the check before the tool dispatcher. Check each call against the approved task and its scope.","在工具调度器之前添加校验。每次调用都要符合已批准的任务及其范围。"]],
  ["После завершения или отмены сбросьте утверждённую задачу. Следующий разговор начинается в режиме обсуждения.",["Clear the approved task when it finishes or is cancelled. The next conversation starts in discussion mode.","任务完成或取消后，清除已批准的任务。下一次对话从讨论模式开始。"]],
  ["Карта проекта и порядок правки",["Project map and editing workflow","项目地图与编辑流程"]],
  ["Нужно уточнить подсказку для ошибки отступа. С чего начать?",["You need to improve the indentation error hint. Where should you start?","需要改进缩进错误提示。应从哪里开始？"]],
  ["Создать новый файл с проверкой",["Create a new checker file","创建新的检查文件"]],
  ["Найти по карте существующую проверку Python",["Find the existing Python checker in the project map","在项目地图中找到现有的 Python 检查器"]],
  ["Скопировать проверку в уроки",["Copy the checker into the lessons","将检查器复制到课程中"]],
  ["Найдите файл, который уже отвечает за диагностику. Измените подсказку там, где она формируется, и сверяйте только связанные части.",["Find the existing diagnostics file. Update the hint at its source and review the related parts.","找到现有的诊断文件。在生成提示的地方修改，并核对相关部分。"]],
  ["Откройте «Карта проекта» и найдите файл по слову «отступ».",["Open Project map and search for indentation.","打开“项目地图”并搜索缩进。"]],
  ["Назначьте основной файл и укажите цель правки. Карта покажет, какие связанные файлы надо сверить.",["Select the main file and describe the change. The map shows which related files to review.","选择主文件并说明修改目标。项目地图会显示需要核对的相关文件。"]],
  ["Вносите изменение туда, где уже хранится соответствующая логика или данные. Интерфейс использует этот же источник.",["Make the change where the logic or data already lives. The interface uses that same source.","在现有逻辑或数据所在的位置修改。界面使用同一来源。"]],
  ["При добавлении или переносе файла обновите путь в карте и в местах подключения в том же изменении.",["When adding or moving a file, update the map and its references in the same change.","新增或移动文件时，在同一次修改中更新项目地图和引用路径。"]],
  ["Отправьте согласованную правку в GitHub и дождитесь появления версии на телефоне.",["Push the approved change to GitHub and wait for it to appear on the phone.","将已批准的更改推送到 GitHub，等待手机上的版本更新。"]],
  ["Пошаговый разбор кода Python",["Python code walkthrough","Python 代码逐步分析"]],
  ["Объявляет функцию. Скобки содержат параметры, а команды внутри функции идут с отступом.",["Defines a function. Its parameters are in parentheses, and its body is indented.","定义函数。括号内是参数，函数体需要缩进。"]],
  ["Объявляет класс. Внутри описываются данные и действия объектов этого класса.",["Defines a class. Its body describes the data and actions of its objects.","定义类。类体描述对象的数据和行为。"]],
  ["Проверяет условие и выбирает, какой блок выполнить.",["Checks a condition and decides which block to run.","检查条件并决定执行哪个代码块。"]],
  ["Выполняет команды с отступом для каждого элемента.",["Runs the indented commands for each item.","为每个元素执行缩进的命令。"]],
  ["Повторяет команды с отступом, пока условие истинно.",["Repeats the indented commands while the condition is true.","条件为真时重复执行缩进的命令。"]],
  ["Завершает функцию и передаёт результат в место её вызова.",["Finishes the function and returns its result to the caller.","结束函数并将结果返回给调用方。"]],
  ["Присваивает имени значение справа от знака равенства.",["Assigns the value on the right of the equals sign to a name.","将等号右边的值赋给一个名称。"]],
  ["Подключает модуль или отдельные имена из него.",["Imports a module or selected names from it.","导入模块或其中指定的名称。"]],
  ["Вычисляет выражение. Если здесь есть вызов, Python выполняет эту функцию.",["Evaluates an expression. If it contains a call, Python runs that function.","求表达式的值。如果其中有调用，Python 就执行该函数。"]],
  ["Выполняет блок и обрабатывает предусмотренные исключения.",["Runs a block and handles specified exceptions.","执行代码块并处理指定的异常。"]],
  ["Открывает контекст и завершает его при выходе из блока.",["Enters a context and closes it when the block ends.","进入上下文，并在退出代码块时结束它。"]],
  ["Локальный разбор этого файла недоступен.",["Local analysis is unavailable for this file.","无法在本机分析此文件。"]],
  ["В этом фрагменте нет команд для разбора.",["This excerpt has no statements to explain.","此片段中没有要解释的语句。"]],
  ["Показаны первые шаги. Для подробного разбора выберите меньший фрагмент.",["The first steps are shown. Select a smaller excerpt for a detailed walkthrough.","这里只显示开头的步骤。请选择较短的片段查看详细分析。"]],
  ["Код приглашения",["Invitation code","邀请码"]],
  ["Код приглашения Мозгуши",["Mozgusha invitation code","莫兹古莎邀请码"]],
  ["Введите свой код приглашения.",["Enter your invitation code.","请输入邀请码。"]],
  ["Мозгуша отвечает…",["Mozgusha is responding…","莫兹古莎正在回复…"]],
  ["Проверьте код приглашения.",["Check your invitation code.","请检查邀请码。"]],
  ["Файл слишком большой для разбора.",["The file is too large to analyze.","文件太大，无法分析。"]],
  ["Мозгуша занята. Попробуйте чуть позже.",["Mozgusha is busy. Try again shortly.","莫兹古莎正忙，请稍后再试。"]],
  ["Разбор пока недоступен.",["Analysis is currently unavailable.","暂时无法分析。"]],
  ["Разбор сохранён в Вашей истории.",["The analysis was saved to your history.","分析结果已保存到您的历史记录。"]],
  ["В истории пока нет разборов.",["Your analysis history is empty.","暂无分析历史。"]],
  ["Мозгуша пока недоступна.",["Mozgusha is currently unavailable.","莫兹古莎暂不可用。"]],
  ["Для разбора выберите файл Python.",["Select a Python file to analyze.","请选择要分析的 Python 文件。"]],
  ["Добавьте код для разбора.",["Add some code to analyze.","请添加要分析的代码。"]],
  ["Моя история",["My history","我的历史"]],
  ["Замечаний нет.",["No issues found.","未发现问题。"]],
  ["Исправить отступ",["Fix indentation","修复缩进"]],
  ["Исправить · {0}",["Fix · {0}","修复 · {0}"]],
  ["Закрыть",["Close","关闭"]],
  ["Строка {0} · {1}",["Line {0} · {1}","第 {0} 行 · {1}"]],
  ["После строки с двоеточием начинается блок. Перед первой командой должно быть пробелов: {0} (на четыре больше, чем перед заголовком).",["A colon starts a block. Indent its first statement with {0} spaces, four more than the header.","冒号后开始一个代码块。第一条语句前应有 {0} 个空格，比块标题多四个。"]],
  ["Проверьте выражение, закрывающий знак и отступ. Команды одного блока выравниваются, а вложенный блок обычно сдвигается на четыре пробела.",["Check the expression, closing symbol and indentation. Align statements in the same block and usually indent nested blocks by four spaces.","检查表达式、结束符号和缩进。同一代码块中的语句要对齐，嵌套块通常缩进四个空格。"]],
  ["Возможная опечатка. В этом коде подходит похожее имя «{0}».",["Possible typo. The similar name “{0}” appears in this code.","可能有拼写错误。此代码中有相似的名称“{0}”。"]],
  ["Интерактивная проверка доступна для кода до 100 000 символов.",["Interactive diagnostics are available for code up to 100,000 characters.","最多支持对 100,000 个字符的代码进行交互式诊断。"]],
  ["Синтаксис · ошибки: {0}",["Syntax · errors: {0}","语法 · {0} 个错误"]],
  ["Возможные опечатки: {0}",["Possible typos: {0}","可能的拼写错误：{0}"]],
  ["Синтаксис · ошибок не найдено",["Syntax · no errors found","语法 · 未发现错误"]],
  ["Вставьте ссылку на репозиторий GitHub, например https://github.com/owner/project.",["Paste a GitHub repository URL, such as https://github.com/owner/project.","请粘贴 GitHub 仓库链接，例如 https://github.com/owner/project。"]],
  ["Проверьте имя владельца и репозитория в ссылке.",["Check the owner and repository names in the URL.","请检查链接中的所有者和仓库名称。"]],
  ["GitHub не нашёл публичный репозиторий, ветку или файл. Проверьте ссылку и ветку.",["GitHub could not find the public repository, branch or file. Check the URL and branch.","GitHub 未找到公开仓库、分支或文件。请检查链接和分支。"]],
  ["GitHub ограничил запросы. Попробуйте позже или откройте репозиторий на GitHub.",["GitHub limited requests. Try again later or open the repository on GitHub.","GitHub 限制了请求。请稍后再试，或在 GitHub 上打开仓库。"]],
  ["В репозитории пока нет файлов.",["The repository has no files yet.","仓库中暂无文件。"]],
  ["GitHub вернул ошибку {0}.",["GitHub returned error {0}.","GitHub 返回了错误 {0}。"]],
  ["Открываем {0}…",["Opening {0}…","正在打开 {0}…"]],
  ["Эту ссылку можно открыть в репозитории на GitHub.",["Open this link in the GitHub repository.","可在 GitHub 仓库中打开此链接。"]],
  ["Файл больше 512 КБ. Откройте его на GitHub.",["This file exceeds 512 KB. Open it on GitHub.","文件超过 512 KB。请在 GitHub 上打开。"]],
  ["GitHub вернул неверный идентификатор файла.",["GitHub returned an invalid file ID.","GitHub 返回了无效的文件标识。"]],
  ["Предпросмотр недоступен. Откройте файл на GitHub.",["Preview is unavailable. Open the file on GitHub.","无法预览。请在 GitHub 上打开文件。"]],
  ["Предпросмотр доступен для текста UTF-8. Откройте этот файл на GitHub.",["Preview supports UTF-8 text. Open this file on GitHub.","预览仅支持 UTF-8 文本。请在 GitHub 上打开此文件。"]],
  ["Открыт файл {0}.",["Opened {0}.","已打开文件 {0}。"]],
  ["GitHub вернул неверный идентификатор папки.",["GitHub returned an invalid folder ID.","GitHub 返回了无效的文件夹标识。"]],
  ["Список этой папки слишком велик. Откройте её на GitHub.",["This folder is too large to list. Open it on GitHub.","此文件夹内容过多，无法列出。请在 GitHub 上打开。"]],
  ["GitHub отдаёт этот репозиторий по папкам. Для плана компоновки нужно полное дерево.",["GitHub serves this repository one folder at a time. A layout plan requires the full tree.","GitHub 按文件夹提供此仓库。生成布局方案需要完整的目录树。"]],
  ["В дереве нет файлов Python или конфигурации Python-проекта.",["The tree contains no Python files or Python project configuration.","目录树中没有 Python 文件或 Python 项目配置。"]],
  ["Рекомендации рассчитаны по именам и путям файлов. Они показывают, что и зачем менять.",["These recommendations use file names and paths and explain what to change and why.","建议根据文件名和路径生成，并说明修改内容与原因。"]],
  ["Загружаем дерево GitHub…",["Loading the GitHub tree…","正在加载 GitHub 目录树…"]],
  ["Введите полную ссылку на репозиторий GitHub.",["Enter the full GitHub repository URL.","请输入完整的 GitHub 仓库链接。"]],
  ["GitHub вернул неверный идентификатор дерева.",["GitHub returned an invalid tree ID.","GitHub 返回了无效的目录树标识。"]],
  ["Корневых файлов слишком много для GitHub API. Откройте репозиторий на GitHub.",["There are too many root files for the GitHub API. Open the repository on GitHub.","根目录文件过多，超出 GitHub API 的限制。请在 GitHub 上打开仓库。"]],
  ["Озвучить {0}",["Pronounce {0}","朗读 {0}"]],
  ["Для слов в этом фрагменте нет перевода в локальном словаре.",["The local dictionary has no translations for the words in this excerpt.","本地词典中没有此片段内词语的译文。"]],
  ["Проверка Python доступна для исходников до 100 000 символов.",["Python diagnostics support up to 100,000 characters.","Python 诊断最多支持 100,000 个字符。"]],
  ["К объявлению · строка {0}",["Go to declaration · line {0}","转到声明 · 第 {0} 行"]],
  ["Открыть {0}",["Open {0}","打开 {0}"]],
  ["Посмотрите на выделенную строку и попробуйте ещё раз.",["Look at the highlighted line and try again.","查看高亮行并重试。"]],
  ["Разбираю файлы…",["Analyzing files…","正在分析文件…"]],
  ["В выбранных файлах нет кода, который можно открыть.",["The selected files contain no code that can be opened.","所选文件中没有可打开的代码。"]],
  ["Файлов в разборе: {0}.",["Files analyzed: {0}.","已分析文件：{0}。"]],
  ["Файл из GitHub: {0}",["GitHub file: {0}","GitHub 文件：{0}"]],
  ["Не удалось сохранить код на этом устройстве. Проверьте доступ браузера к хранилищу.",["Could not save your code on this device. Check the browser's storage access.","无法在本设备上保存代码。请检查浏览器的存储权限。"]],
  ["История переводов недоступна на этом устройстве.",["Translation history is unavailable on this device.","此设备无法使用翻译历史。"]],
  ["Пропущен знак «{0}».",["The symbol “{0}” is missing.","缺少符号“{0}”。"]],
  ["Здесь ожидается «{0}».",["Expected “{0}” here.","此处应为“{0}”。"]],
  ["Условие и цикл",["Conditions and loops","条件与循环"]],
  ["Результаты",["Results","结果"]],
  ["Загрузка по папкам",["Loading by folder","按文件夹加载"]],
  ["Зависимости",["Dependencies","依赖"]],
  ["Импорт даёт этому файлу доступ к коду из другого модуля.",["An import lets this file use code from another module.","导入让此文件可以使用其他模块中的代码。"]],
  ["Что делает эта строка?",["What does this line do?","这行代码有什么作用？"]],
  ["Подключает зависимость",["Imports a dependency","导入依赖"]],
  ["Возвращает результат функции",["Returns the result of a function","返回函数结果"]],
  ["Объявляет условие",["Declares a condition","声明条件"]],
  ["Класс объединяет данные и методы. Найдите методы внутри этого блока и посмотрите, какие данные они используют.",["A class groups data and methods. Find the methods in this block and see which data they use.","类把数据和方法组织在一起。找出这个代码块中的方法，看看它们使用哪些数据。"]],
  ["Что объявлено здесь?",["What is declared here?","这里声明了什么？"]],
  ["Заголовок задаёт имя и параметры. Дальше посмотрите вызовы и return в её теле, чтобы проследить, что она принимает и возвращает.",["The header defines the function name and parameters. Follow calls and return in the body to see what the function takes and gives back.","函数头定义名称和参数。阅读函数体中的调用和 return，了解函数接收和返回什么。"]],
  ["Что задаёт объявление?",["What does this declaration define?","这个声明定义了什么？"]],
  ["Функцию",["A function","函数"]],
  ["Зависимость",["A dependency","依赖"]],
  ["Вычисляется выражение в условии. От его значения зависит, какая ветка будет выполнена.",["Python evaluates the condition. Its value determines which branch runs.","Python 会求出条件表达式的值，并据此决定执行哪个分支。"]],
  ["Что определяет условие?",["What does the condition determine?","条件决定什么？"]],
  ["Будет ли выполнена ветка",["Whether the branch runs","是否执行该分支"]],
  ["Имя импортируемого файла",["The name of the imported file","导入文件的名称"]],
  ["Количество параметров функции",["The number of function parameters","函数参数的数量"]],
  ["Повторение",["Repetition","重复"]],
  ["Цикл повторяет действия из своего тела. Посмотрите, по чему он проходит или какое условие проверяет.",["A loop repeats the actions in its body. Look at what it iterates over or which condition it checks.","循环重复执行循环体中的操作。看看它遍历什么，或检查什么条件。"]],
  ["Зачем здесь цикл?",["Why is there a loop here?","这里为什么使用循环？"]],
  ["Чтобы повторить действия",["To repeat actions","重复执行操作"]],
  ["Чтобы объявить класс",["To declare a class","声明类"]],
  ["Чтобы подключить модуль",["To import a module","导入模块"]],
  ["Возвращаемое значение",["Return value","返回值"]],
  ["return завершает текущий вызов и отдаёт указанное значение вызывающему коду.",["The return statement ends the current call and gives the specified value back to the caller.","return 结束当前调用，并把指定值返回给调用方。"]],
  ["Куда попадёт значение после return?",["Where does the value go after return?","return 之后，值会传到哪里？"]],
  ["В вызывающий код",["To the caller","调用方"]],
  ["В список импортов",["To the list of imports","导入列表"]],
  ["В комментарий",["To a comment","注释"]],
  ["Экспорт",["Export","导出"]],
  ["Этот файл отдаёт другим модулям часть своего кода. Сопоставьте экспорт с импортами в других файлах проекта.",["This file exposes some of its code to other modules. Match the export to imports in other project files.","此文件向其他模块公开部分代码。对照项目中其他文件的导入找到对应的导出。"]],
  ["Кому доступен экспорт?",["Who can use the export?","谁可以使用这个导出？"]],
  ["Модулям, которые его подключают",["Modules that import it","导入它的模块"]],
  ["Только комментарию рядом",["Only the nearby comment","仅旁边的注释"]],
  ["Только циклу в этой строке",["Only the loop on this line","仅这一行的循环"]],
  ["Точка входа Python",["Python entry point","Python 入口点"]],
  ["Блок __main__ отрабатывает при прямом запуске файла. Посмотрите, какой вызов стоит первым внутри блока.",["The __main__ block runs when you run the file directly. Find the first call inside it.","直接运行文件时会执行 __main__ 代码块。找出这段代码中的第一个调用。"]],
  ["Когда срабатывает этот блок?",["When does this block run?","这个代码块什么时候执行？"]],
  ["При прямом запуске файла",["When the file is run directly","直接运行文件时"]],
  ["При любом импорте",["On every import","每次导入时"]],
  ["Когда читают комментарий",["When a comment is read","读取注释时"]],
  ["Вызов",["Call","调用"]],
  ["Скобки содержат аргументы вызова. Найдите объявление по имени и сопоставьте аргументы с его параметрами.",["The parentheses contain the call arguments. Find the declaration by name and match the arguments to its parameters.","括号中是调用的实参。按名称找到声明，并把实参与形参对应起来。"]],
  ["Что передаётся при вызове?",["What is passed in the call?","调用时传入什么？"]],
  ["Аргументы",["Arguments","实参"]],
  ["Имена всех модулей проекта",["Names of all the project modules","所有项目模块的名称"]],
  ["Комментарии",["Comments","注释"]],
  ["Присваивание",["Assignment","赋值"]],
  ["Выражение справа вычисляется, и результат связывается с именем слева. Проследите, где это имя читается дальше.",["The expression on the right is evaluated and its result is assigned to the name on the left. Look for later uses of that name.","先计算右侧的表达式，再将结果赋给左侧的名称。看看后续在哪里使用该名称。"]],
  ["С какой стороны находится присваиваемое выражение?",["Which side contains the expression being assigned?","被赋值的表达式在哪一边？"]],
  ["Справа",["On the right","右侧"]],
  ["Слева",["On the left","左侧"]],
  ["Оно всегда на следующей строке",["Always on the next line","总在下一行"]],
  ["Чтение файла",["Reading the file","阅读文件"]],
  ["Разбор не распознал здесь знакомых конструкций. Выберите строку в поле «К строке», чтобы прочитать нужный фрагмент.",["No familiar constructs were recognized here. Use Go to line to read the section you need.","此处未识别出已知结构。使用“跳转到行”阅读所需的代码。"]],
  ["Заголовок в файле:",["Header in the file:","文件中的函数头："]],
  ["Действия в теле по порядку строк:",["Actions in the body in line order:","函数体中的操作，按行排列："]],
  ["(строка {0})",["(line {0})","（第 {0} 行）"]],
  ["В этой строке подключается {0}.",["This line imports {0}.","此行导入 {0}。"]],
  ["В этом файле есть объявление с тем же именем.",["This file has a declaration with the same name.","此文件中有同名声明。"]],
  ["Поле main указывает основной модуль пакета.",["The main field identifies the package’s main module.","main 字段指定包的主模块。"]],
  ["Поле module обычно указывает модульную сборку пакета.",["The module field usually points to the package’s module build.","module 字段通常指向包的模块化构建产物。"]],
  ["Поле exports задаёт доступные извне точки входа пакета.",["The exports field defines the package entry points available to other modules.","exports 字段定义包向外提供的入口。"]],
  ["Поле scripts перечисляет команды, которые можно запускать через менеджер пакетов.",["The scripts field lists commands you can run through the package manager.","scripts 字段列出可通过包管理器运行的命令。"]],
  ["Поле dependencies перечисляет пакеты, необходимые во время работы.",["The dependencies field lists the packages needed at runtime.","dependencies 字段列出运行时依赖的包。"]],
  ["Поле devDependencies перечисляет зависимости разработки и сборки.",["The devDependencies field lists dependencies used for development and builds.","devDependencies 字段列出开发和构建所需的依赖。"]],
  ["Поле hooks настраивает обработчики или команды для событий плагина.",["The hooks field configures handlers or commands for plugin events.","hooks 字段配置插件事件的处理器或命令。"]],
  ["Поле mcpServers перечисляет подключаемые MCP-серверы и параметры их запуска.",["The mcpServers field lists MCP servers to connect to and their launch settings.","mcpServers 字段列出要连接的 MCP 服务器及其启动设置。"]],
  ["Поле конфигурации {0}.",["Configuration field {0}.","配置字段 {0}。"]],
  ["В файле указано: {0}.",["Value in the file: {0}.","文件中的值：{0}。"]]
]);
